/**
 * Deterministic Card Generator & Anti-Monoculture Pack Opener.
 * Supports dual geography (Origin -> Service Region), sublinear weight compression,
 * regional localFavorites + originMix normalization, 7% single-model probability cap,
 * intra-pack duplicate suppression, and R+ Deluxe ('rare') grade math.
 */

import { createRng, randomSeed } from './prng.js?v=0.3.2';
import {
  MAX_YEAR,
  formatSerial,
  productionWeightForRange,
  sampleYearAndSerial,
  serialForYear,
} from './productionCurve.js?v=0.3.2';
import {
  RARITIES,
  getDropRates,
  lifespanToGlobalRank,
  scoreToGlobalRank,
} from './rankMath.js?v=0.3.2';
import { encodeShareCode } from './shareCode.js?v=0.3.2';
import { getEraByYear } from '../data/eras.js?v=0.3.2';
import {
  ORIGIN_MAP,
  SERVICE_REGIONS,
  SERVICE_REGION_MAP,
  defaultServiceRegionForOrigin,
  normalizeOriginCode,
} from '../data/regions.js?v=0.3.2';
import { MODELS, MODELS_BY_ORIGIN, resolveCanvasBodyType } from '../data/models.js?v=0.3.2';
import { LEGEND_BY_INDEX, LEGEND_BY_MODEL_ID, LEGENDS } from '../data/legends.js?v=0.3.2';
import { TRAITS, TRAIT_MAP } from '../data/traits.js?v=0.3.2';
import { PACK_BY_ID, PACK_BY_INDEX, getPackEffectiveMinRarity, parsePackStackKey } from '../data/packs.js?v=0.3.2';

const STAT_KEYS = ['speed', 'handling', 'reliability', 'comfort', 'design', 'heritage'];

const RARITY_STAT_BONUS = {
  N: 0,
  R: 12,
  SR: 24,
  SSR: 34,
  UR: 44,
};

/**
 * Phase 4 — Curated legend draws.
 *
 * A legend card is a distinct collectible: it carries the legend's curated stats,
 * story, fixed traits and rank overrides, and it is the ONLY way to obtain the four
 * legend-only cars that have no counterpart in the 1,801-model library
 * (Bugatti Royale, Auto Union Type C, Ford GT40, Mazda 787B).
 *
 * The draw is skipped entirely for packs that cannot yield any eligible legend, so
 * those packs keep their previous RNG stream and result distribution untouched.
 */
export const LEGEND_ROLL_CHANCE = 0.004;

/**
 * Curated first-visit starter pools (verified dedicated real-car WebPs on packIndex=0 'basic').
 * Each entry is a genuine (rarityIndex, seed) recipe for buildCard(), preserving full shareCode
 * round-trips and save hydration while guaranteeing real vehicle art and fast preload on first visit.
 * NOTE: a seed only yields its modelId while the weighted street-pool intervals stay put, so
 * after any pool-weight change (fuel fixes, added models) re-check all 18 recipes and re-seed
 * any that drift — the three seeds below were re-derived after the 1,801 -> 1,803 powertrain
 * split, chosen so the draw lands near the middle of the model's interval.
 */
export const STARTER_TIER_RECIPES = [
  // Pack 1: Popular everyday N cars with real artwork
  [
    { modelId: 'vw_golf_mk3', rarityIndex: 0, seed: 6853 },
    { modelId: 'ford_focus_mk1', rarityIndex: 0, seed: 5481 },
    { modelId: 'honda_fit_cn', rarityIndex: 0, seed: 3997 },
    { modelId: 'honda_civic_cn', rarityIndex: 0, seed: 40677 },
    { modelId: 'byd_qin_plus', rarityIndex: 0, seed: 10297 },
    { modelId: 'peugeot_206', rarityIndex: 0, seed: 5551 },
  ],
  // Pack 2: Popular R cars with real artwork
  [
    { modelId: 'vw_golf_mk2', rarityIndex: 1, seed: 2037 },
    { modelId: 'bmw_3_f30', rarityIndex: 1, seed: 2695 },
    { modelId: 'suzuki_jimny_jb64', rarityIndex: 1, seed: 1022 },
    { modelId: 'vw_new_beetle', rarityIndex: 1, seed: 6797 },
    { modelId: 'tesla_model_3_cn', rarityIndex: 1, seed: 4487 },
    { modelId: 'tank_300', rarityIndex: 1, seed: 7119 },
  ],
  // Pack 3: Quality SR classics & sports cars with real artwork
  [
    { modelId: 'toyota_gt86', rarityIndex: 2, seed: 26381 },
    { modelId: 'bmw_m3_e46', rarityIndex: 2, seed: 1127 },
    { modelId: 'porsche_911_classic', rarityIndex: 2, seed: 86809 },
    { modelId: 'ford_mustang_s550', rarityIndex: 2, seed: 2408 },
    { modelId: 'mazda_mx5_nd', rarityIndex: 2, seed: 2219 },
    { modelId: 'lexus_ls400', rarityIndex: 2, seed: 1120 },
  ],
];

export function createStarterCardsForFirstVisit(rng = createRng(randomSeed())) {
  return STARTER_TIER_RECIPES.map((tierPool) => {
    const pick = rng.pick(tierPool) || tierPool[0];
    return buildCard({
      version: 2,
      packIndex: 0,
      grade: 'standard',
      rarityIndex: pick.rarityIndex,
      legendIndex: 0,
      seed: pick.seed,
    });
  });
}

let cachedModelsCount = -1;
const availableRaritiesCache = new Map();
const streetPoolCache = new Map();
const packPoolCache = new Map();

function ensureModelCachesFresh() {
  if (MODELS.length !== cachedModelsCount) {
    cachedModelsCount = MODELS.length;
    availableRaritiesCache.clear();
    streetPoolCache.clear();
    packPoolCache.clear();
  }
}

const ORDINARY_STORIES_ZH = [
  '刚下生产线时涂着崭新的原厂清漆，等待第一位车主来提走它。',
  '在郊区双车道公路上稳稳跑了十几个春秋，收音机里总放着晚间电台。',
  '风雪夜里一把点火成功，车灯划开乡村土路上的薄雾。',
  '副驾手套箱里塞满加油发票、折叠公路地图和两枚硬币。',
  '周末带着全家人的露营装备去海边，后备厢勉强还能塞下一只西瓜。',
  '经历过三次转手依然发动机干爽，老修理工拍拍机盖说它还能再跑十年。',
  '在车库帆布下静静沉睡了多年，灰尘下面藏着原厂出厂贴纸。',
  '穿过跨海大桥与凌晨的高架桥，里程表忠实地记下每一次出发。',
];

const ORDINARY_STORIES_EN = [
  'Fresh off the assembly line in factory gloss, waiting for its first owner to turn the key.',
  'Cruised quiet two-lane highways for over a decade with evening AM radio humming.',
  'Fired up on the first crank through freezing sleet, headlamps cutting across country mist.',
  'Its glovebox holds folded paper highway maps, fuel receipts, and spare toll coins.',
  'Carried family camping gear to the coast every summer without ever complaining.',
  'Passed through three caring owners with a dry block—its mechanic swears it has ten more years.',
  'Tucked beneath canvas in a dry barn for decades, preserving original factory chalk marks.',
  'Crossed coastal bridges and midnight overpasses, logging honest miles one journey at a time.',
];

function matchesSpecialtyOrOriginFilter(item, filter, isLegend = false) {
  if (!filter) return true;
  const origin = normalizeOriginCode(item.origin || item.country);
  if (filter.origin && origin !== filter.origin) return false;
  if (filter.countries && !filter.countries.includes(origin)) return false;
  if (filter.packTag && !(item.packTags || []).includes(filter.packTag)) return false;
  if (
    Array.isArray(filter.packTags) &&
    filter.packTags.length > 0 &&
    !filter.packTags.some((tag) => (item.packTags || []).includes(tag))
  ) {
    return false;
  }
  if (filter.bodyTypes && !filter.bodyTypes.includes(item.bodyType)) return false;

  const yMin = isLegend ? item.year : item.yearMin;
  const yMax = isLegend ? item.year : item.yearMax;
  if (filter.yearMin && yMax < filter.yearMin) return false;
  if (filter.yearMax && yMin > filter.yearMax) return false;
  return true;
}

function getEffectiveMinRarity(filter = {}, grade = 'standard', pack = null) {
  if (pack) {
    return getPackEffectiveMinRarity(pack, grade);
  }
  return getPackEffectiveMinRarity({ filter, supportsRareGrade: true }, grade);
}

function getWeightExponent(rarity, pack = null) {
  if (rarity === 'SSR' || rarity === 'UR' || (pack && pack.category === 'tier')) {
    return 0.25;
  }
  return 0.6;
}

function filterPoolByRarity(pool, targetRarity) {
  if (!targetRarity || !Array.isArray(pool) || pool.length === 0) return pool || [];
  const filtered = pool.filter((m) => m.rarity === targetRarity);
  return filtered.length > 0 ? filtered : pool;
}

export function getAvailableRaritiesForPack(pack) {
  ensureModelCachesFresh();
  const cacheKey = (pack && pack.id) || '';
  if (cacheKey && availableRaritiesCache.has(cacheKey)) {
    return availableRaritiesCache.get(cacheKey);
  }

  const filter = (pack && pack.filter) || {};
  let candidates;

  if (filter.origin) {
    const originCode = normalizeOriginCode(filter.origin);
    const originPool = MODELS_BY_ORIGIN[originCode] || [];
    candidates = originPool.length > 0 ? originPool : MODELS;
  } else if (filter.serviceRegion) {
    const sr = SERVICE_REGION_MAP[filter.serviceRegion] || SERVICE_REGION_MAP.EU;
    const mix = (sr && sr.originMix) || {};
    candidates = [];
    for (const [originCode, share] of Object.entries(mix)) {
      if (!share || share <= 0) continue;
      const list = MODELS_BY_ORIGIN[originCode] || [];
      candidates.push(...list);
    }
    if (candidates.length === 0) candidates = MODELS;
  } else if (filter.packTag) {
    candidates = MODELS.filter((m) => (m.packTags || []).includes(filter.packTag));
    if (candidates.length === 0) candidates = MODELS;
  } else if (
    (pack && pack.category === 'tier') ||
    (Array.isArray(filter.packTags) && filter.packTags.length > 0) ||
    filter.yearMax ||
    filter.yearMin
  ) {
    candidates = MODELS.filter((m) => matchesSpecialtyOrOriginFilter(m, filter, false));
    if (candidates.length === 0) candidates = MODELS;
  } else {
    candidates = MODELS;
  }

  const result = new Set(candidates.map((m) => m.rarity).filter(Boolean));
  if (cacheKey) {
    availableRaritiesCache.set(cacheKey, result);
  }
  return result;
}

function rollRarity(rng, level, filter = {}, grade = 'standard', pack = null, availableRarities = null) {
  const minRarity = getEffectiveMinRarity(filter, grade, pack);
  const rates = getDropRates(level, { minRarity, availableRarities });

  const entries = [];
  for (let i = 0; i < RARITIES.length; i++) {
    const r = RARITIES[i];
    const weight = Number(rates[r]) || 0;
    if (weight > 0) {
      entries.push({ rarity: r, index: i, weight });
    }
  }
  const picked = rng.weightedPick(entries, (e) => e.weight);
  return picked || entries[0] || { rarity: 'N', index: 0, weight: 1 };
}

/**
 * Checks whether a legend can legally appear in the given pack.
 * Origin packs lock the manufacturing country, street packs lock a region whose
 * originMix decides which countries actually show up there, specialty packs lock
 * a theme tag, and milestone packs filter by year window.
 */
function isLegendEligibleForPack(legend, pack) {
  const filter = (pack && pack.filter) || {};
  if (filter.origin) return legend.origin === filter.origin;
  if (filter.serviceRegion) {
    const sr = SERVICE_REGION_MAP[filter.serviceRegion];
    const mix = (sr && sr.originMix) || {};
    return Number(mix[legend.origin]) > 0;
  }
  if (filter.packTag) return (legend.packTags || []).includes(filter.packTag);
  if (Array.isArray(filter.packTags) && filter.packTags.length > 0) {
    return filter.packTags.some((tag) => (legend.packTags || []).includes(tag));
  }
  if (filter.yearMin && legend.year < filter.yearMin) return false;
  if (filter.yearMax && legend.year > filter.yearMax) return false;
  return true;
}

/**
 * Rolls a curated legend card for the given pack, or null when the pack cannot
 * produce legends or the dice do not land on one.
 */
function rollLegendForPack(pack, grade, rng, options = {}) {
  if (options.allowLegend === false) return null;
  const baseChance = pack && Number.isFinite(pack.legendChance) ? pack.legendChance : LEGEND_ROLL_CHANCE;
  const boost =
    pack &&
    pack.category === 'specialty' &&
    pack.filter &&
    Number.isFinite(pack.filter.legendBoost) &&
    pack.filter.legendBoost > 0
      ? pack.filter.legendBoost
      : 1;
  const chance = Math.min(1, baseChance * boost);
  if (chance <= 0) return null;

  const minIdx = RARITIES.indexOf(getEffectiveMinRarity((pack && pack.filter) || {}, grade, pack));
  const pool = LEGENDS.filter(
    (legend) =>
      RARITIES.indexOf(legend.rarity) >= minIdx && isLegendEligibleForPack(legend, pack)
  );
  if (pool.length === 0) return null;
  if (!rng.chance(chance)) return null;
  return rng.pick(pool) || null;
}

export function rollCardRecipe(packIdOrKey, level, rng = createRng(randomSeed()), options = {}) {
  const parsed = parsePackStackKey(packIdOrKey);
  const pack = PACK_BY_ID[parsed.packId] || PACK_BY_ID.basic;
  const requestedGrade = options.grade || parsed.grade || 'standard';
  const grade = requestedGrade === 'rare' && pack.supportsRareGrade ? 'rare' : 'standard';
  const filter = pack.filter || {};

  // Phase 4: a rare chance to draw a curated legend card instead of a pool model.
  const legendPick = rollLegendForPack(pack, grade, rng, options);
  if (legendPick) {
    return {
      version: 2,
      packIndex: pack.index,
      grade,
      rarityIndex: Math.max(0, RARITIES.indexOf(legendPick.rarity)),
      legendIndex: legendPick.index,
      seed: rng.int(1, 0x7fffffff),
    };
  }

  const availableRarities = getAvailableRaritiesForPack(pack);
  const { index: rarityIndex } = rollRarity(rng, level, filter, grade, pack, availableRarities);

  return {
    version: 2,
    packIndex: pack.index,
    grade,
    rarityIndex,
    legendIndex: 0,
    seed: rng.int(1, 0x7fffffff),
  };
}

/**
 * Iterative probability cap: ensures no single candidate model exceeds `maxProb` (default 7%)
 * when the pool has >= 15 models, redistributing excess proportionally across uncapped peers.
 */
export function applyProbabilityCap(entries, maxProb = 0.07) {
  if (!entries || entries.length === 0) return [];
  if (entries.length < 15 || maxProb <= 0 || maxProb >= 1) {
    return entries;
  }

  let total = 0;
  const probs = entries.map((e) => {
    const w = Math.max(0, Number(e.weight) || 0);
    total += w;
    return w;
  });

  if (total <= 0) return entries.map((e) => ({ ...e, weight: 1 }));
  for (let i = 0; i < probs.length; i++) probs[i] /= total;

  // Iterative water-filling clamp
  const capped = new Array(probs.length).fill(false);
  for (let iter = 0; iter < 8; iter++) {
    let excess = 0;
    let uncappedSum = 0;
    let changed = false;

    for (let i = 0; i < probs.length; i++) {
      if (capped[i]) continue;
      if (probs[i] > maxProb) {
        excess += probs[i] - maxProb;
        probs[i] = maxProb;
        capped[i] = true;
        changed = true;
      } else {
        uncappedSum += probs[i];
      }
    }
    if (!changed || excess <= 1e-9 || uncappedSum <= 1e-9) break;
    const factor = 1 + excess / uncappedSum;
    for (let i = 0; i < probs.length; i++) {
      if (!capped[i]) probs[i] *= factor;
    }
  }

  return entries.map((e, idx) => ({ ...e, weight: probs[idx] }));
}

function localFavoriteMultiplier(model, sr) {
  if (!sr || !sr.localFavorites) return 1;
  const fav = sr.localFavorites;
  let mult = 1;

  if (fav.bodyWeights && fav.bodyWeights[model.bodyType]) {
    mult *= fav.bodyWeights[model.bodyType];
  }
  if (fav.fuelWeights && fav.fuelWeights[model.fuel]) {
    mult *= fav.fuelWeights[model.fuel];
  }
  if (fav.yearBias) {
    const { min, max, weight } = fav.yearBias;
    if (model.yearMax >= min && model.yearMin <= max) {
      mult *= weight || 1.25;
    } else {
      mult *= 0.65;
    }
  }
  if (fav.favoriteMakes && fav.favoriteMakes.includes(model.make)) {
    mult *= 1.35;
  }
  if (fav.favoriteModelIds && fav.favoriteModelIds.includes(model.id)) {
    mult *= 1.45;
  }
  return mult;
}

function pickServiceRegionForOrigin(rng, originCode, packTag = null) {
  const origin = ORIGIN_MAP[originCode] || ORIGIN_MAP.DE;
  const entries = SERVICE_REGIONS.map((sr) => {
    let w = Number(origin.exportWeights && origin.exportWeights[sr.id]) || 0;
    if (packTag === 'wangan' && sr.id === 'JP') w *= 2.2;
    else if (packTag === 'muscle' && sr.id === 'NA') w *= 2.2;
    else if (packTag === 'rally' && (sr.id === 'EU' || sr.id === 'NORDIC')) w *= 1.6;
    else if (packTag === 'offroad' && (sr.id === 'AF' || sr.id === 'ME' || sr.id === 'OC')) w *= 1.5;
    return { id: sr.id, weight: w };
  }).filter((e) => e.weight > 0);

  const picked = rng.weightedPick(entries, (e) => e.weight);
  return (picked && picked.id) || defaultServiceRegionForOrigin(originCode);
}

function buildStreetPoolForRegion(serviceRegionId, targetRarity = null) {
  ensureModelCachesFresh();
  const cacheKey = `${serviceRegionId || ''}::${targetRarity || ''}`;
  if (streetPoolCache.has(cacheKey)) {
    return streetPoolCache.get(cacheKey);
  }

  const sr = SERVICE_REGION_MAP[serviceRegionId] || SERVICE_REGION_MAP.EU;
  const mix = sr.originMix || {};
  const weightExp = getWeightExponent(targetRarity);
  const combined = [];

  for (const [originCode, share] of Object.entries(mix)) {
    if (!share || share <= 0) continue;
    const originCandidates = MODELS_BY_ORIGIN[originCode] || [];
    const candidates = targetRarity
      ? originCandidates.filter((m) => m.rarity === targetRarity)
      : originCandidates;
    if (candidates.length === 0) continue;

    let originRawSum = 0;
    const scored = candidates.map((model) => {
      const sublinearBase = Math.pow(Math.max(1, model.weight || 35), weightExp);
      const favMult = weightExp === 0.25 ? 1 : localFavoriteMultiplier(model, sr);
      const raw = sublinearBase * favMult;
      originRawSum += raw;
      return { model, raw };
    });

    if (originRawSum <= 0) continue;
    for (const item of scored) {
      combined.push({
        model: item.model,
        weight: (item.raw / originRawSum) * share,
      });
    }
  }

  if (combined.length === 0) {
    const fallbackPool = filterPoolByRarity(MODELS, targetRarity);
    for (const model of fallbackPool) {
      combined.push({
        model,
        weight: Math.pow(Math.max(1, model.weight || 35), weightExp),
      });
    }
  }

  const capped = applyProbabilityCap(combined, 0.07);
  streetPoolCache.set(cacheKey, capped);
  return capped;
}

function getCachedPackPool(pack, targetRarity, buildFn) {
  ensureModelCachesFresh();
  const cacheKey = `${(pack && pack.id) || ''}::${targetRarity || ''}`;
  if (pack && pack.id && packPoolCache.has(cacheKey)) {
    return packPoolCache.get(cacheKey);
  }
  const built = buildFn();
  if (pack && pack.id) {
    packPoolCache.set(cacheKey, built);
  }
  return built;
}

function selectModelAndGeography(pack, rng, targetRarity = null) {
  const filter = pack.filter || {};
  const weightExp = getWeightExponent(targetRarity, pack);

  // 1. Origin Pack: lock origin, filter by targetRarity, pick model from origin shard, export to serviceRegion
  if (filter.origin) {
    const capped = getCachedPackPool(pack, targetRarity, () => {
      const originCode = normalizeOriginCode(filter.origin);
      const originPool = (MODELS_BY_ORIGIN[originCode] || []).length > 0 ? MODELS_BY_ORIGIN[originCode] : MODELS;
      const pool = filterPoolByRarity(originPool, targetRarity);
      const rawEntries = pool.map((model) => ({
        model,
        weight: Math.pow(Math.max(1, model.weight || 35), weightExp),
      }));
      return applyProbabilityCap(rawEntries, 0.07);
    });
    const picked = rng.weightedPick(capped, (e) => e.weight);
    const model = (picked && picked.model) || (capped[0] && capped[0].model) || MODELS[0];
    const serviceRegion = pickServiceRegionForOrigin(rng, model.origin);
    return { model, serviceRegion };
  }

  // 2. Street Pack: lock serviceRegion, sample via originMix + targetRarity + 7% cap
  if (filter.serviceRegion) {
    const srId = filter.serviceRegion;
    const pool = buildStreetPoolForRegion(srId, targetRarity);
    const picked = rng.weightedPick(pool, (e) => e.weight);
    return { model: (picked && picked.model) || MODELS[0], serviceRegion: srId };
  }

  // 3. Specialty Collector Pack: filter by packTag + targetRarity
  if (filter.packTag) {
    const capped = getCachedPackPool(pack, targetRarity, () => {
      let basePool = MODELS.filter((m) => (m.packTags || []).includes(filter.packTag));
      if (basePool.length === 0) basePool = MODELS;
      const pool = filterPoolByRarity(basePool, targetRarity);
      const rawEntries = pool.map((model) => ({
        model,
        weight: Math.pow(Math.max(1, model.weight || 25), weightExp),
      }));
      return applyProbabilityCap(rawEntries, 0.07);
    });
    const picked = rng.weightedPick(capped, (e) => e.weight);
    const model = (picked && picked.model) || (capped[0] && capped[0].model) || MODELS[0];
    const serviceRegion = pickServiceRegionForOrigin(rng, model.origin, filter.packTag);
    return { model, serviceRegion };
  }

  // 3.5 Milestone Tier Pack (all 3 use 0.25 weight flattening) / multi-tag or year filter
  if (
    (pack && pack.category === 'tier') ||
    (Array.isArray(filter.packTags) && filter.packTags.length > 0) ||
    filter.yearMax ||
    filter.yearMin
  ) {
    const capped = getCachedPackPool(pack, targetRarity, () => {
      let basePool = MODELS.filter((m) => matchesSpecialtyOrOriginFilter(m, filter, false));
      if (basePool.length === 0) basePool = MODELS;
      const pool = filterPoolByRarity(basePool, targetRarity);
      const rawEntries = pool.map((model) => ({
        model,
        weight: Math.pow(Math.max(1, model.weight || 25), weightExp),
      }));
      return applyProbabilityCap(rawEntries, 0.07);
    });
    const picked = rng.weightedPick(capped, (e) => e.weight);
    const model = (picked && picked.model) || (capped[0] && capped[0].model) || MODELS[0];
    const serviceRegion = pickServiceRegionForOrigin(rng, model.origin, (filter.packTags && filter.packTags[0]) || null);
    return { model, serviceRegion };
  }

  // 4. Global Random Pack ('basic'): pick serviceRegion by globalShare, then sample that street fleet within targetRarity
  const srPick = rng.weightedPick(SERVICE_REGIONS, (sr) => sr.globalShare || 1);
  const serviceRegion = (srPick && srPick.id) || 'NA';
  const streetPool = buildStreetPoolForRegion(serviceRegion, targetRarity);
  const picked = rng.weightedPick(streetPool, (e) => e.weight);
  return { model: (picked && picked.model) || MODELS[0], serviceRegion };
}

function pickTrimForModel(rng, model, rarityIndex) {
  const trims = model && model.trims;
  if (!Array.isArray(trims) || trims.length === 0) {
    return { zh: '标准版', en: 'Standard', weight: 100, tierBias: 0 };
  }

  let pool = trims;
  if (rarityIndex >= 3) {
    const targetRarity = rarityIndex === 4 ? 'UR' : 'SSR';
    const exactRare = trims.filter((tr) => tr.rarity === targetRarity);
    const anyRare = trims.filter((tr) => tr.rarity === 'SSR' || tr.rarity === 'UR');
    if (exactRare.length > 0) pool = exactRare;
    else if (anyRare.length > 0) pool = anyRare;
  } else {
    const standardPool = trims.filter((tr) => tr.rarity !== 'SSR' && tr.rarity !== 'UR');
    if (standardPool.length > 0) pool = standardPool;
  }

  return (
    rng.weightedPick(pool, (tr) => {
      const base = Math.max(1, Number(tr.weight) || 25);
      const bias = Number(tr.tierBias) || 0;
      let rarityMult = 1;
      if (rarityIndex === 0 && bias > 0) rarityMult = 0.45;
      else if (rarityIndex >= 2 && bias > 0) rarityMult = 1.65;
      else if (rarityIndex >= 2 && bias < 0) rarityMult = 0.55;
      return base * rarityMult;
    }) || pool[0]
  );
}

const LUXURY_EXOTIC_BRAND_RE = /ferrari|lamborghini|mclaren|pagani|bugatti|koenigsegg|rolls|bentley|maybach|aston|maserati|porsche|lotus|rimac|hennessey|ssc|noble|spyker|tvr|de\s*tomaso|yangwang|hongqi|hispan|delahaye|packard|duesenberg/i;
const EXOTIC_BRAND_RE = /ferrari|lamborghini|mclaren|pagani|bugatti|koenigsegg|rimac|hennessey|ssc|noble|spyker|tvr|de\s*tomaso|yangwang|aston|maserati/i;
const MOTORSPORT_ID_RE = /(^|_)(gt40|787b|type_c|917|stratos|037|delta_s4|quattro_s1|rs200|22b|evo|sti|wrc|dtm|lemans|gt3|gt2|r30_rs|group_b|f1)(_|$)/i;

const V12_GENERIC_MODEL_IDS = new Set([
  'bugatti_eb110', 'ferrari_250_gto', 'ferrari_365_daytona', 'ferrari_f50',
  'ferrari_enzo', 'ferrari_laferrari', 'ferrari_purosangue', 'lamborghini_miura',
  'lamborghini_countach', 'lamborghini_diablo', 'lamborghini_murcielago',
  'lamborghini_aventador', 'maserati_mc12', 'pagani_zonda', 'aston_db11',
  'aston_valkyrie', 'mclaren_f1',
]);

const V8_GENERIC_MODEL_IDS = new Set([
  'audi_r8_42', 'mb_slr_mclaren', 'mb_sls_amg', 'mb_amg_gt', 'porsche_918_spyder',
  'ferrari_288_gto', 'ferrari_f40', 'ferrari_360_modena', 'ferrari_458_italia',
  'ferrari_roma', 'lamborghini_urus', 'koenigsegg_ccx', 'koenigsegg_regera',
  'koenigsegg_jesko', 'mclaren_p1', 'mclaren_720s', 'hennessey_venom_f5',
  'saleen_s7', 'ssc_ultimate_aero', 'vector_w8',
]);

const MUTUAL_CONFLICT_PAIRS = {
  condition_mint: 'condition_worn',
  condition_worn: 'condition_mint',
};

export function deriveVehicleProfile(cardSource, bodyStyle, bodyType, originCode, year, ageAtDraw, isPreserved, isLegend) {
  const fuel = cardSource.fuel || 'petrol';
  const isEV = fuel === 'ev';
  const isHybrid = fuel === 'hybrid';
  const id = String(cardSource.id || '');
  const brand = String(cardSource.brand || cardSource.make || '');
  const engObj = cardSource.engine || {};
  const engText = `${cardSource.engineEn || ''} ${cardSource.engineZh || ''} ${engObj.en || ''} ${engObj.zh || ''}`;
  const tagSet = new Set(Array.isArray(cardSource.packTags) ? cardSource.packTags : []);
  const roles = new Set();

  if (bodyStyle === 'horseless_carriage' || bodyStyle === 'vintage_tourer' || year <= 1945) {
    roles.add('prewar');
  }
  if (
    bodyStyle === 'supercar_modern' ||
    bodyStyle === 'supercar_wedge' ||
    bodyType === 'lemans' ||
    bodyType === 'wedge' ||
    tagSet.has('hypercar') ||
    EXOTIC_BRAND_RE.test(brand)
  ) {
    roles.add('supercar');
  }
  if (
    bodyStyle === 'rally_homologation' ||
    bodyType === 'lemans' ||
    tagSet.has('rally') ||
    MOTORSPORT_ID_RE.test(id)
  ) {
    roles.add('motorsport');
  }
  if (
    bodyStyle === 'coupe_gt' ||
    bodyStyle === 'coupe_jdm' ||
    bodyStyle === 'coupe_muscle' ||
    bodyStyle === 'classic_roadster' ||
    bodyStyle === 'roadster_modern' ||
    bodyStyle === 'keicar_sport' ||
    bodyType === 'classic_gt' ||
    bodyType === 'muscle' ||
    bodyType === 'coupe' ||
    roles.has('supercar') ||
    roles.has('motorsport')
  ) {
    roles.add('sports');
  }
  if (bodyStyle === 'sedan_luxury' || LUXURY_EXOTIC_BRAND_RE.test(brand)) {
    roles.add('luxury');
  }
  if (bodyStyle === 'offroad_boxy' || bodyStyle === 'suv_90s' || bodyStyle === 'suv_modern' || bodyType === 'offroad') {
    roles.add('suv');
  }
  if (bodyStyle === 'offroad_boxy' || bodyStyle === 'suv_90s' || tagSet.has('offroad')) {
    roles.add('offroad');
  }
  if (bodyStyle === 'pickup_compact' || bodyStyle === 'pickup_fullsize' || bodyStyle === 'ute_coupe' || bodyType === 'pickup') {
    roles.add('pickup');
  }
  if (bodyStyle === 'van_commercial' || bodyStyle === 'van_micro' || bodyStyle === 'mpv_family' || bodyType === 'van') {
    roles.add('van');
  }
  if (bodyStyle === 'keicar_tall' || bodyStyle === 'keicar_hatch' || bodyStyle === 'keicar_sport' || bodyStyle === 'classic_bubble' || bodyType === 'kei') {
    roles.add('kei');
  }
  if (
    bodyStyle === 'hatch_80s' ||
    bodyStyle === 'hatch_90s' ||
    bodyStyle === 'hatch_modern' ||
    bodyStyle === 'rally_homologation' ||
    bodyType === 'hatch' ||
    roles.has('kei')
  ) {
    roles.add('compact');
  }
  if (
    bodyStyle.indexOf('sedan_') === 0 ||
    bodyStyle === 'classic_50s_fin' ||
    bodyType === 'sedan_box' ||
    bodyType === 'sedan_modern' ||
    bodyType === 'ev_fastback' ||
    bodyType === 'tailfin'
  ) {
    roles.add('sedan');
  }
  if (bodyStyle === 'wagon_boxy' || bodyStyle === 'wagon_modern') {
    roles.add('wagon');
  }
  if (bodyStyle === 'classic_roadster' || bodyStyle === 'roadster_modern') {
    roles.add('convertible');
  }
  if (year < 1985 && !roles.has('prewar')) {
    roles.add('classic');
  }
  if (
    (bodyStyle === 'van_commercial' ||
      bodyStyle === 'van_micro' ||
      bodyStyle === 'pickup_compact' ||
      bodyStyle === 'pickup_fullsize' ||
      bodyStyle === 'ute_coupe' ||
      bodyStyle === 'offroad_boxy') &&
    !roles.has('supercar') &&
    !roles.has('motorsport') &&
    !roles.has('luxury')
  ) {
    roles.add('workhorse');
  }
  if (
    (roles.has('compact') || roles.has('sedan') || roles.has('wagon') || roles.has('suv') || roles.has('van')) &&
    !roles.has('supercar') &&
    !roles.has('motorsport') &&
    !roles.has('luxury') &&
    !roles.has('sports')
  ) {
    roles.add('commuter');
  }

  const hasGenericV8V12 = engText.indexOf('V8/V12') !== -1;
  const engineFlags = {
    v12: !isEV && ((/\bV12\b/i.test(engText) && !hasGenericV8V12) || (hasGenericV8V12 && V12_GENERIC_MODEL_IDS.has(id))),
    v8: !isEV && ((/\bV8\b/i.test(engText) && !hasGenericV8V12) || V8_GENERIC_MODEL_IDS.has(id) || bodyStyle === 'coupe_muscle'),
    rotary: !isEV && (/rotary|wankel|quad-rotor|twin-rotor|转子/i.test(engText) || /(^|_)rx[378](_|$)|cosmo|ro80|787b/i.test(id)),
    flat6: !isEV && (/flat-?6|boxer.*6|水平对置六|\bh6\b/i.test(engText) || (/porsche/i.test(brand) && /(911|959|964|993|996|997|991|992|boxster|cayman|gt3|gt2)/i.test(id))),
    inline6_jp: !isEV && originCode === 'JP' && (/inline-?6|straight-?6|\bi6\b|\bl6\b|直六|直列六缸|2jz|rb26/i.test(engText) || (/(supra|skyline|chaser|mark_ii|soarer|240z|260z|280z|stagea|laurel|cresta|crown)/i.test(id) && !/skyline_v35/i.test(id))),
    turbo_era: !isEV && (/turbo|tsi|tdi|tfsi|涡轮/i.test(engText) || (year >= 1978 && year <= 2005 && (roles.has('supercar') || roles.has('sports') || roles.has('motorsport')))),
    manual_capable: !isEV && !isHybrid && !roles.has('prewar') && !(roles.has('supercar') && year >= 2014),
    awd_capable: /awd|4wd|4x4|quattro|all-wheel|four-wheel|四驱|双电机|四电机|dual-motor|quad-motor/i.test(engText) || roles.has('offroad') || roles.has('suv') || bodyStyle === 'rally_homologation' || bodyStyle === 'pickup_fullsize' || bodyStyle === 'pickup_compact' || tagSet.has('rally') || tagSet.has('offroad'),
    gullwing: /(300sl|sls_amg|dmc12|delorean|autozam_az1|bricklin|c111|huayra|model_x|hyper_ssr)/i.test(id),
    citroen_hydro: /citro/i.test(brand) && /_(ds|sm|cx|bx|xm|xantia|c5_1|c6|gs|gsa)(_|$)/i.test(id),
    coachbuilt: roles.has('luxury') || roles.has('supercar') || roles.has('prewar') || (roles.has('sports') && year < 1975),
    suicide_doors: (roles.has('luxury') && year < 1975) || /rolls|phantom|ghost|wraith|spectre|lincoln_continental|hongqi_ca72|ca770|mazda_rx8|bmw_i3|opel_meriva|royale/i.test(id),
    record_capable: roles.has('supercar') || roles.has('motorsport') || (Boolean(isLegend) && /record|787b|gt40|f1|veyron|jesko|918|f40|su7/i.test(id)),
  };

  return {
    fuel,
    year,
    ageAtDraw,
    originCode,
    isPreserved: Boolean(isPreserved),
    isLegend: Boolean(isLegend),
    tagSet,
    roles,
    engineFlags,
  };
}

export function isTraitEligibleForProfile(trait, profile, serviceRegionId) {
  if (!trait || !profile) return false;
  if (trait.yearMin && profile.year < trait.yearMin) return false;
  if (trait.yearMax && profile.year > trait.yearMax) return false;
  if (trait.minAge != null && profile.ageAtDraw < trait.minAge) return false;
  if (trait.maxAge != null && profile.ageAtDraw > trait.maxAge) return false;
  if (trait.fuels && !trait.fuels.includes(profile.fuel)) return false;
  if (trait.serviceRegions && !trait.serviceRegions.includes(serviceRegionId)) return false;
  if (trait.requiredOrigins && !trait.requiredOrigins.includes(profile.originCode)) return false;
  if (trait.requiredPackTags && !trait.requiredPackTags.some((pt) => profile.tagSet.has(pt))) return false;
  if (trait.noPreserved && (profile.isPreserved || profile.isLegend)) return false;
  if (trait.excludedRoles && trait.excludedRoles.some((r) => profile.roles.has(r))) return false;
  if (trait.allowedRoles && !trait.allowedRoles.some((r) => profile.roles.has(r))) return false;
  if (trait.engineRequires && !profile.engineFlags[trait.engineRequires]) return false;
  return true;
}

function hasTraitConflict(trait, usedGroups) {
  if (!trait || !Array.isArray(trait.conflictGroups)) return false;
  for (let i = 0; i < trait.conflictGroups.length; i++) {
    const g = trait.conflictGroups[i];
    if (usedGroups.has(g)) return true;
    const opp = MUTUAL_CONFLICT_PAIRS[g];
    if (opp && usedGroups.has(opp)) return true;
  }
  return false;
}

function registerConflictGroups(trait, usedGroups) {
  if (!trait || !Array.isArray(trait.conflictGroups)) return;
  for (let i = 0; i < trait.conflictGroups.length; i++) {
    usedGroups.add(trait.conflictGroups[i]);
  }
}

function pickTraitsForCard(rng, rarity, baseTraits = [], profile, serviceRegionId, isBarnFind) {
  const selected = [];
  const seen = new Set();
  const usedGroups = new Set();

  for (const tid of baseTraits) {
    const tr = TRAIT_MAP[tid];
    if (tr && !seen.has(tr.id)) {
      seen.add(tr.id);
      registerConflictGroups(tr, usedGroups);
      selected.push(tr);
    }
  }

  const targetCountByRarity = {
    N: rng.chance(0.35) ? 0 : rng.int(1, 2),
    R: rng.int(2, 3),
    SR: rng.int(3, 5),
    SSR: rng.int(4, 6),
    UR: rng.int(5, 6),
  };
  const targetCount = Math.max(selected.length, targetCountByRarity[rarity] || 1);

  const allowedRarities = {
    N: ['N', 'R'],
    R: ['N', 'R', 'SR'],
    SR: ['N', 'R', 'SR', 'SSR'],
    SSR: ['R', 'SR', 'SSR', 'UR'],
    UR: ['SR', 'SSR', 'UR'],
  }[rarity];

  const sr = SERVICE_REGION_MAP[serviceRegionId];
  const orig = ORIGIN_MAP[profile.originCode];
  const srTraitSet = new Set((sr && sr.traitPool) || []);
  const origTraitSet = new Set((orig && orig.traitTendencies) || []);

  if (isBarnFind && !seen.has('barn_patina')) {
    const patinaTrait = TRAIT_MAP.barn_patina;
    if (
      patinaTrait &&
      !hasTraitConflict(patinaTrait, usedGroups) &&
      isTraitEligibleForProfile(patinaTrait, profile, serviceRegionId) &&
      rng.chance(0.55)
    ) {
      seen.add(patinaTrait.id);
      registerConflictGroups(patinaTrait, usedGroups);
      selected.push(patinaTrait);
    }
  }

  let candidates = TRAITS.filter((t) => {
    if (seen.has(t.id)) return false;
    if (!allowedRarities.includes(t.rarity)) return false;
    if (!isTraitEligibleForProfile(t, profile, serviceRegionId)) return false;
    if (hasTraitConflict(t, usedGroups)) return false;
    return true;
  });

  while (selected.length < targetCount && candidates.length > 0) {
    const pick = rng.weightedPick(candidates, (t) => {
      let w = 1;
      if (t.rarity === rarity) w = 4.5;
      else if (t.rarity === 'N') w = 3.5;
      else if (t.rarity === 'R') w = 2.8;
      else if (t.rarity === 'SR') w = 1.4;
      else w = 0.6;

      if (srTraitSet.has(t.id) || (t.serviceRegions && t.serviceRegions.includes(serviceRegionId))) w *= 3.4;
      if (origTraitSet.has(t.id) || (t.origins && t.origins.includes(profile.originCode))) w *= 2.0;
      if (t.packTags && t.packTags.some((pt) => profile.tagSet.has(pt))) w *= 2.8;
      if (t.engineRequires && profile.engineFlags[t.engineRequires]) w *= 2.2;
      if (t.fuels && profile.fuel !== 'petrol' && t.fuels.includes(profile.fuel)) w *= 2.0;
      if (t.allowedRoles) w *= 1.5;
      return w;
    });
    if (!pick) break;
    seen.add(pick.id);
    registerConflictGroups(pick, usedGroups);
    selected.push(pick);
    candidates = candidates.filter((c) => c.id !== pick.id && !hasTraitConflict(c, usedGroups));
  }

  return selected;
}

export function buildCard(recipe) {
  const {
    version = 2,
    packIndex = 0,
    grade = 'standard',
    rarityIndex = 0,
    legendIndex = 0,
    seed = 1,
  } = recipe;
  const rng = createRng(seed);
  const pack = PACK_BY_INDEX[packIndex] || PACK_BY_ID.basic;
  const filter = pack.filter || {};
  const effectiveGrade = grade === 'rare' && pack.supportsRareGrade ? 'rare' : 'standard';
  const rarity = RARITIES[rarityIndex] || 'N';
  const legend = legendIndex > 0 ? LEGEND_BY_INDEX[legendIndex] : null;

  let cardSource;
  let legendOfCard = null;
  let serviceRegion;
  let year;
  let serial;
  let factoryZh;
  let factoryEn;
  let color;
  let livery = 'none';
  let trim = null;

  if (legend) {
    cardSource = legend;
    legendOfCard = legend;
    const originCode = normalizeOriginCode(legend.origin || legend.country);
    serviceRegion = filter.serviceRegion || pickServiceRegionForOrigin(rng, originCode, filter.packTag);
    year = legend.year;
    serial = legend.serialOverride || serialForYear(year, rng);
    factoryZh = legend.factoryZh;
    factoryEn = legend.factoryEn;
    color = legend.color;
    livery = legend.livery || 'none';
  } else {
    const picked = selectModelAndGeography(pack, rng, rarity);
    cardSource = picked.model;
    legendOfCard = LEGEND_BY_MODEL_ID.get(cardSource.id) || null;
    serviceRegion = picked.serviceRegion;

    const yMin = filter.yearMin ? Math.max(cardSource.yearMin, filter.yearMin) : cardSource.yearMin;
    const yMax = filter.yearMax ? Math.min(cardSource.yearMax, filter.yearMax) : cardSource.yearMax;
    const sampled =
      yMin <= yMax
        ? sampleYearAndSerial(rng, yMin, yMax)
        : sampleYearAndSerial(rng, cardSource.yearMin, cardSource.yearMax);
    year = sampled.year;
    serial = sampled.serial;

    const originObj = ORIGIN_MAP[normalizeOriginCode(cardSource.origin || cardSource.country)];
    const city = originObj ? rng.pick(originObj.cities) : null;
    factoryZh = cardSource.factoryZh || (city && city.zh) || '';
    factoryEn = cardSource.factoryEn || (city && city.en) || '';
    color = rng.pick(cardSource.colors || ['#2f455c']);
    if (cardSource.bodyType === 'lemans' || (cardSource.bodyType === 'muscle' && rng.chance(0.35))) {
      livery = rng.pick(['stripe', 'roundel', 'none']);
    }
    trim = pickTrimForModel(rng, cardSource, rarityIndex);
  }

  const era = getEraByYear(year);
  const originCode = normalizeOriginCode(cardSource.origin || cardSource.country);
  const originObj = ORIGIN_MAP[originCode] || ORIGIN_MAP.DE;
  const serviceObj = SERVICE_REGION_MAP[serviceRegion] || SERVICE_REGION_MAP[defaultServiceRegionForOrigin(originCode)];

  // Lifespan & mileage computation modulated by serviceRegion climate/wear
  const baseLife = legend ? (year < 1970 ? 68 : 42) : cardSource.baseLife || cardSource.avgLifeYears || 18;
  const rarityLifeMult = { N: 0.95, R: 1.15, SR: 1.35, SSR: 1.75, UR: 2.2 }[rarity];
  const regionLifeMult = legend ? 1.0 : (serviceObj && serviceObj.lifeMultiplier) || 1.0;
  const totalLifeYears = Math.max(
    4,
    Math.round(baseLife * rarityLifeMult * regionLifeMult * rng.float(0.68, 1.42))
  );
  const isPreserved = Boolean(legend) || (rarityIndex >= 2 && year < 1995 && rng.chance(0.45));
  const maxPossibleDrawn = Math.min(MAX_YEAR, year + totalLifeYears);
  const drawnYear = rng.int(year, maxPossibleDrawn);
  const ageAtDraw = Math.max(0, drawnYear - year);
  const yearsLeft = isPreserved ? null : Math.max(0, totalLifeYears - ageAtDraw);

  const avgKm = legend ? 4500 : cardSource.avgKmPerYear || 14000;
  const kmAtDraw = Math.max(12, Math.round(ageAtDraw * avgKm * rng.float(0.65, 1.35) + rng.int(5, 450)));
  const totalKm = isPreserved
    ? Math.round(kmAtDraw + rng.int(2000, 35000))
    : Math.max(kmAtDraw, Math.round(totalLifeYears * avgKm * rng.float(0.8, 1.25)));

  const bodyStyle = cardSource.bodyStyle || cardSource.bodyType || 'sedan_modern';
  const bodyType = resolveCanvasBodyType(cardSource.bodyType || bodyStyle);
  const isBarnFind = !legend && year < 1995 && ageAtDraw >= 18 && rng.chance(0.28);
  const profile = deriveVehicleProfile(
    cardSource,
    bodyStyle,
    bodyType,
    originCode,
    year,
    ageAtDraw,
    isPreserved,
    Boolean(legend)
  );
  const traits = pickTraitsForCard(
    rng,
    rarity,
    (legend && legend.fixedTraits) || [],
    profile,
    serviceObj.id,
    isBarnFind
  );

  let patinaLevel = 0;
  if (!legend) {
    if (isBarnFind || traits.some((t) => t.visualFlag === 'patina')) {
      patinaLevel = rng.float(0.5, 0.88);
    } else if (ageAtDraw >= 18) {
      patinaLevel = rng.float(0.15, 0.45);
    }
  }

  // Compute 6-axis stats cleanly (base + rarity + statsBias + trim bias + traits)
  const bonus = RARITY_STAT_BONUS[rarity] || 0;
  const statsBias = Array.isArray(cardSource.statsBias) ? cardSource.statsBias : [0, 0, 0, 0, 0, 0];
  const trimBoost = trim && trim.tierBias ? trim.tierBias * 3 : 0;
  const rawStats = [...cardSource.baseStats];
  for (let i = 0; i < 6; i++) {
    const jitter = legend ? rng.int(-3, 5) : Math.round(rng.normal(0, 8));
    rawStats[i] = Math.max(5, rawStats[i] + (statsBias[i] || 0) + trimBoost + Math.round(bonus * 0.45) + jitter);
  }
  for (const tr of traits) {
    for (let i = 0; i < 6; i++) {
      rawStats[i] += tr.statBoost[i] || 0;
    }
  }

  const stats = {};
  const statRanks = {};
  STAT_KEYS.forEach((key, i) => {
    const val = Math.max(1, Math.min(180, Math.round(rawStats[i])));
    stats[key] = val;
    const computed = scoreToGlobalRank(val, 68, 23);
    if (legend && legend.rankOverrides && legend.rankOverrides[key]) {
      statRanks[key] = {
        rank: legend.rankOverrides[key],
        percentile: Math.max(0.0001, (legend.rankOverrides[key] / 3000000000) * 100),
      };
    } else {
      statRanks[key] = computed;
    }
  });

  const overallScore = Math.round(
    (stats.speed + stats.handling + stats.reliability + stats.comfort + stats.design + stats.heritage) / 6
  );
  const lifespanRank = lifespanToGlobalRank(totalLifeYears, totalKm, isPreserved);

  const isExported = serviceObj.id !== defaultServiceRegionForOrigin(originCode);
  let storyZh;
  let storyEn;
  if (legend) {
    storyZh = legend.storyZh;
    storyEn = legend.storyEn;
  } else if (isBarnFind) {
    storyZh = `当年从${factoryZh}下线后远渡重洋来到${serviceObj.nameZh}，如今在老车库帆布下静静沉睡。`;
    storyEn = `Built in ${factoryEn} and shipped to ${serviceObj.nameEn}, resting quietly under canvas for decades.`;
  } else if (isExported && rng.chance(0.5)) {
    storyZh = `在${factoryZh}完成总装后漂洋过海服役于${serviceObj.nameZh}，用十几万公里写就跨国路途记忆。`;
    storyEn = `Assembled in ${factoryEn} and exported to ${serviceObj.nameEn}, logging honest miles far from home.`;
  } else {
    const idx = rng.int(0, ORDINARY_STORIES_ZH.length - 1);
    storyZh = ORDINARY_STORIES_ZH[idx];
    storyEn = ORDINARY_STORIES_EN[idx];
  }

  const shareCode = encodeShareCode({
    version: version === 1 ? 1 : 2,
    packIndex: pack.index,
    grade: effectiveGrade,
    rarityIndex,
    legendIndex,
    seed,
  });

  const fullNameZh = trim ? `${cardSource.nameZh} · ${trim.zh}` : cardSource.nameZh;
  const fullNameEn = trim ? `${cardSource.nameEn} · ${trim.en}` : cardSource.nameEn;

  return {
    id: cardSource.id,
    isLegend: Boolean(legend),
    legendIndex,
    legendId: legendOfCard ? legendOfCard.id : null,
    legendModelId: legendOfCard ? legendOfCard.modelId || null : null,
    rarity,
    rarityIndex,
    packId: pack.id,
    packIndex: pack.index,
    packGrade: effectiveGrade,
    seed,
    shareCode,
    serial,
    serialText: formatSerial(serial),
    year,
    drawnYear,
    ageAtDraw,
    yearsLeft,
    totalLifeYears,
    isPreserved,
    kmAtDraw,
    totalKm,
    eraId: era.id,
    eraNameZh: era.nameZh,
    eraNameEn: era.nameEn,
    origin: originCode,
    originShortZh: originObj.shortZh,
    originShortEn: originObj.shortEn,
    originNameZh: originObj.nameZh,
    originNameEn: originObj.nameEn,
    country: originCode,
    countryNameZh: originObj.nameZh,
    countryNameEn: originObj.nameEn,
    serviceRegion: serviceObj.id,
    serviceRegionShortZh: serviceObj.shortZh,
    serviceRegionShortEn: serviceObj.shortEn,
    serviceRegionNameZh: serviceObj.nameZh,
    serviceRegionNameEn: serviceObj.nameEn,
    bgSceneId: serviceObj.bgSceneId,
    factoryZh,
    factoryEn,
    make: cardSource.make,
    baseNameZh: cardSource.nameZh,
    baseNameEn: cardSource.nameEn,
    trimZh: (trim && trim.zh) || (legend ? '历史原型' : '标准版'),
    trimEn: (trim && trim.en) || (legend ? 'Historic Spec' : 'Standard'),
    nameZh: fullNameZh,
    nameEn: fullNameEn,
    bodyStyle,
    bodyType,
    image: cardSource.image || `assets/cars/${cardSource.id}.webp`,
    modelRarity: cardSource.rarity || rarity,
    rarity_score: Number.isFinite(Number(cardSource.rarity_score)) ? Number(cardSource.rarity_score) : null,
    sprite_tier: cardSource.sprite_tier || (legend ? 'top150_real' : 'template'),
    sprite_id: cardSource.sprite_id || '',
    fallback_tpl: cardSource.fallback_tpl || '',
    engineZh: cardSource.engineZh,
    engineEn: cardSource.engineEn,
    fuel: cardSource.fuel,
    paint: {
      hex: color,
      finish: rarity === 'UR' || rarity === 'SSR' ? 'metallic' : patinaLevel > 0.4 ? 'patina' : 'gloss',
      livery,
      patinaLevel,
    },
    stats,
    statRanks,
    lifespanRank,
    overallScore,
    traits,
    storyZh,
    storyEn,
  };
}

export function openPackCards(packIdOrKey, level, options = {}) {
  const parsed = parsePackStackKey(packIdOrKey);
  const pack = PACK_BY_ID[parsed.packId] || PACK_BY_ID.basic;
  const grade = options.grade || parsed.grade || 'standard';
  const excludeIds = options.excludeIds instanceof Set ? options.excludeIds : new Set();

  const cards = [];
  for (let i = 0; i < pack.cardCount; i++) {
    let bestCard = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      const recipe = rollCardRecipe(pack.id, level, createRng(randomSeed()), { grade });
      const candidate = buildCard(recipe);
      bestCard = candidate;
      if (!excludeIds.has(candidate.id) && !excludeIds.has(candidate.legendModelId)) {
        break;
      }
    }
    if (bestCard) {
      excludeIds.add(bestCard.id);
      if (bestCard.legendModelId) excludeIds.add(bestCard.legendModelId);
      cards.push(bestCard);
    }
  }
  return cards;
}
