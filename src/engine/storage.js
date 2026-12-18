/**
 * LocalStorage persistence, v1 -> v2 schema migration, and compact hydration.
 * Saves compact card records { uid, shareCode, favorite, obtainedAt, isGift, origin, serviceRegion, trimZh, trimEn, packGrade }
 * and hydrates full card objects via decodeShareCode -> buildCard.
 */

import { decodeShareCode } from './shareCode.js?v=0.3.2';
import { buildCard } from './generator.js?v=0.3.2';
import { expForLevel } from './rankMath.js?v=0.3.2';
import { createRng, randomSeed } from './prng.js?v=0.3.2';
import {
  TIER_SSR_PACK_IDS,
  TIER_UR_PACK_ID,
  getUnlockedRegularPackIds,
  makePackStackKey,
  parsePackStackKey,
  ORIGIN_PACK_IDS,
  STREET_PACK_IDS,
} from '../data/packs.js?v=0.3.2';
import {
  defaultServiceRegionForOrigin,
  normalizeOriginCode,
  ORIGIN_MAP,
  SERVICE_REGION_MAP,
} from '../data/regions.js?v=0.3.2';

export const STATE_VERSION = 2;
const SAVE_KEY = 'cars3b_save_v1';

export function hasLocalSave() {
  try {
    return Boolean(localStorage.getItem(SAVE_KEY));
  } catch (_e) {
    return false;
  }
}

export function getTodayDateStr() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

export function defaultLang() {
  if (typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  }
  return 'zh';
}

/**
 * Starting stash for a brand-new player: 10 Global Packs plus 2 random *regular*
 * packs (one each, drawn from the 10 origin + 11 street packs). Specialty and
 * milestone packs are deliberately excluded — those stay earned.
 */
function rollStartingPacks() {
  const pool = [...ORIGIN_PACK_IDS, ...STREET_PACK_IDS].filter((id) => id !== 'basic');
  const inventory = { basic: 10 };
  for (let picked = 0; picked < 2 && pool.length > 0; picked++) {
    const idx = Math.floor(Math.random() * pool.length);
    const [packId] = pool.splice(idx, 1);
    inventory[packId] = (inventory[packId] || 0) + 1;
  }
  return inventory;
}

export function normalizeTheme(val) {
  return val === 'newsprint' ? 'newsprint' : 'atelier';
}

export function createInitialState() {
  return {
    version: STATE_VERSION,
    lang: defaultLang(),
    theme: 'atelier',
    soundEnabled: true,
    level: 1,
    exp: 0,
    chests: 0,
    openedPacks: 0,
    marketClaims: 0,
    shareCount: 0,
    giftsClaimedTotal: 0,
    unlockedFlags: {
      nav: false,
      market: false,
      gifts: false,
    },
    packInventory: rollStartingPacks(),
    activePackId: 'basic',
    cards: [],
    discoveredLegends: [],
    claimedTrophies: {},
    marketState: {
      basicNextAt: 0,
      goldenNextAt: 0,
      claimedSlotKeys: {},
    },
    giftState: {
      dateStr: getTodayDateStr(),
      countToday: 0,
      redeemedCodes: [],
    },
  };
}

function normalizeCardRecord(card, rawEntry = {}) {
  const origin = normalizeOriginCode(rawEntry.origin || card.origin || card.country);
  const originObj = ORIGIN_MAP[origin] || ORIGIN_MAP.DE;
  const serviceObjByRaw = rawEntry.serviceRegion ? SERVICE_REGION_MAP[rawEntry.serviceRegion] : null;
  const serviceRegion =
    (serviceObjByRaw && serviceObjByRaw.id) ||
    card.serviceRegion ||
    defaultServiceRegionForOrigin(origin);
  const serviceObj = SERVICE_REGION_MAP[serviceRegion] || SERVICE_REGION_MAP.EU;

  const trimZh = rawEntry.trimZh || (rawEntry.trim && rawEntry.trim.zh) || card.trimZh || '标准版';
  const trimEn = rawEntry.trimEn || (rawEntry.trim && rawEntry.trim.en) || card.trimEn || 'Standard';

  card.origin = origin;
  card.originShortZh = originObj.shortZh;
  card.originShortEn = originObj.shortEn;
  card.originNameZh = originObj.nameZh;
  card.originNameEn = originObj.nameEn;
  card.country = origin;
  card.countryNameZh = originObj.nameZh;
  card.countryNameEn = originObj.nameEn;

  card.serviceRegion = serviceObj.id;
  card.serviceRegionShortZh = serviceObj.shortZh;
  card.serviceRegionShortEn = serviceObj.shortEn;
  card.serviceRegionNameZh = serviceObj.nameZh;
  card.serviceRegionNameEn = serviceObj.nameEn;
  card.bgSceneId = serviceObj.bgSceneId;

  card.trimZh = trimZh;
  card.trimEn = trimEn;
  card.packGrade = rawEntry.packGrade || card.packGrade || 'standard';
  return card;
}

export function hydrateCards(rawCards) {
  const result = [];
  if (!Array.isArray(rawCards)) return result;
  for (const entry of rawCards) {
    if (!entry || !entry.shareCode) continue;
    const recipe = decodeShareCode(entry.shareCode);
    if (!recipe) continue;
    const card = buildCard(recipe);
    card.uid = entry.uid || `${entry.shareCode}_${entry.obtainedAt || Date.now()}`;
    card.favorite = Boolean(entry.favorite);
    card.obtainedAt = entry.obtainedAt || Date.now();
    card.isGift = Boolean(entry.isGift);
    normalizeCardRecord(card, entry);
    result.push(card);
  }
  return result;
}

export function migratePackInventory(rawInventory) {
  const next = {};
  if (!rawInventory || typeof rawInventory !== 'object') return { basic: 5 };

  for (const [rawKey, rawVal] of Object.entries(rawInventory)) {
    let qty = 0;
    let explicitGrade = null;
    let explicitId = rawKey;
    if (typeof rawVal === 'number') {
      qty = rawVal;
    } else if (rawVal && typeof rawVal === 'object') {
      const rawQty = rawVal.qty != null ? rawVal.qty : (rawVal.count != null ? rawVal.count : 0);
      qty = Number(rawQty);
      if (rawVal.grade) explicitGrade = rawVal.grade;
      if (rawVal.packId) explicitId = rawVal.packId;
    }
    if (!Number.isFinite(qty) || qty <= 0) continue;

    const parsed = parsePackStackKey(explicitId);
    const finalGrade = explicitGrade === 'rare' ? 'rare' : parsed.grade;
    const stackKey = makePackStackKey(parsed.packId, finalGrade);
    next[stackKey] = (next[stackKey] || 0) + Math.floor(qty);
  }
  return next;
}

export function migrateState(parsed, options = {}) {
  const { hydrate = true } = options;
  const base = createInitialState();
  if (!parsed || typeof parsed !== 'object') return base;

  const packInventory = migratePackInventory(parsed.packInventory);
  const activeParsed = parsePackStackKey(parsed.activePackId || 'basic');
  const activePackId = packInventory[activeParsed.stackKey]
    ? activeParsed.stackKey
    : Object.keys(packInventory)[0] || activeParsed.stackKey;

  const rawCards = Array.isArray(parsed.cards) ? parsed.cards : [];

  const merged = {
    ...base,
    ...parsed,
    version: STATE_VERSION,
    theme: normalizeTheme(parsed.theme),
    soundEnabled: parsed.soundEnabled !== false,
    unlockedFlags: { ...base.unlockedFlags, ...(parsed.unlockedFlags || {}) },
    packInventory,
    activePackId,
    marketState: { ...base.marketState, ...(parsed.marketState || {}) },
    giftState: { ...base.giftState, ...(parsed.giftState || {}) },
    cards: hydrate ? hydrateCards(rawCards) : [],
    discoveredLegends: Array.isArray(parsed.discoveredLegends) ? parsed.discoveredLegends : [],
    claimedTrophies: parsed.claimedTrophies || {},
  };

  if (!hydrate) {
    Object.defineProperty(merged, '_rawCards', {
      value: rawCards,
      configurable: true,
      writable: true,
      enumerable: false,
    });
  }

  if (merged.level >= 2) {
    merged.unlockedFlags.market = true;
  }

  // Reset daily gift counter if new UTC day
  const today = getTodayDateStr();
  if (merged.giftState.dateStr !== today) {
    merged.giftState.dateStr = today;
    merged.giftState.countToday = 0;
  }

  return merged;
}

export function dehydrateState(state) {
  const compactCards = Array.isArray(state._rawCards)
    ? state._rawCards
    : (state.cards || []).map((c) => ({
        uid: c.uid,
        shareCode: c.shareCode,
        favorite: Boolean(c.favorite),
        obtainedAt: c.obtainedAt,
        isGift: Boolean(c.isGift),
        origin: c.origin,
        serviceRegion: c.serviceRegion,
        trimZh: c.trimZh,
        trimEn: c.trimEn,
        packGrade: c.packGrade || 'standard',
      }));

  return {
    version: STATE_VERSION,
    lang: state.lang,
    theme: normalizeTheme(state.theme),
    soundEnabled: state.soundEnabled !== false,
    level: state.level,
    exp: state.exp,
    chests: state.chests,
    openedPacks: state.openedPacks,
    marketClaims: state.marketClaims || 0,
    shareCount: state.shareCount || 0,
    giftsClaimedTotal: state.giftsClaimedTotal || 0,
    unlockedFlags: state.unlockedFlags,
    packInventory: state.packInventory,
    activePackId: state.activePackId,
    cards: compactCards,
    discoveredLegends: state.discoveredLegends,
    claimedTrophies: state.claimedTrophies,
    marketState: state.marketState,
    giftState: state.giftState,
  };
}

export function loadStateShell() {
  const base = createInitialState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return migrateState(parsed, { hydrate: false });
  } catch (err) {
    console.warn('Failed to load save shell, using fresh state:', err);
    return base;
  }
}

export function hydrateStateCards(state) {
  if (!state || !Array.isArray(state._rawCards)) {
    return (state && state.cards && state.cards.length) || 0;
  }
  state.cards = hydrateCards(state._rawCards);
  delete state._rawCards;
  return state.cards.length;
}

export function loadState() {
  const base = createInitialState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return migrateState(parsed, { hydrate: true });
  } catch (err) {
    console.warn('Failed to load save, using fresh state:', err);
    return base;
  }
}

export function saveState(state) {
  try {
    const compact = dehydrateState(state);
    localStorage.setItem(SAVE_KEY, JSON.stringify(compact));
    return true;
  } catch (err) {
    console.warn('Failed to save state:', err);
    return false;
  }
}

export function addExpAndCheckLevelUp(state, deltaExp, rng = createRng(randomSeed())) {
  if (!deltaExp || deltaExp <= 0) return [];
  const levelUps = [];
  state.exp += deltaExp;
  while (state.exp >= expForLevel(state.level)) {
    const req = expForLevel(state.level);
    state.exp -= req;
    const oldLevel = state.level;
    state.level += 1;
    state.chests += 1;
    if (state.level >= 2) {
      state.unlockedFlags.market = true;
    }

    // Milestone Tier Packs: every 20 levels -> tier_ssr1 or tier_ssr2; every 50 levels -> tier_ur
    const milestonePacks = [];
    if (state.level % 20 === 0) {
      const ssrId = rng.pick(TIER_SSR_PACK_IDS) || 'tier_ssr1';
      state.packInventory[ssrId] = (state.packInventory[ssrId] || 0) + 1;
      milestonePacks.push({
        packId: ssrId,
        grade: 'standard',
        stackKey: ssrId,
        milestone: 'lv20',
      });
    }
    if (state.level % 50 === 0) {
      state.packInventory[TIER_UR_PACK_ID] = (state.packInventory[TIER_UR_PACK_ID] || 0) + 1;
      milestonePacks.push({
        packId: TIER_UR_PACK_ID,
        grade: 'standard',
        stackKey: TIER_UR_PACK_ID,
        milestone: 'lv50',
      });
    }

    levelUps.push({
      oldLevel,
      newLevel: state.level,
      milestonePacks,
    });
  }
  return levelUps;
}

export function exportSaveJson(state, { compact = false } = {}) {
  return compact
    ? JSON.stringify(dehydrateState(state))
    : JSON.stringify(dehydrateState(state), null, 2);
}

export function importSaveJson(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.cards)) {
    throw new Error('Invalid save format');
  }
  const migrated = migrateState(parsed);
  localStorage.setItem(SAVE_KEY, JSON.stringify(dehydrateState(migrated)));
  return migrated;
}

export function clearSave() {
  localStorage.removeItem(SAVE_KEY);
  return createInitialState();
}
