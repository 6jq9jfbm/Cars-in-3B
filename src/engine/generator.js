/**
 * Deterministic Card Generator & Anti-Monoculture Pack Opener.
 * Supports dual geography (Origin -> Service Region), sublinear weight compression,
 * regional localFavorites + originMix normalization, 7% single-model probability cap,
 * intra-pack duplicate suppression, and R+ Deluxe ('rare') grade math.
 */

import { createRng, randomSeed } from './prng.js';
import {
  MAX_YEAR,
  formatSerial,
  productionWeightForRange,
  sampleYearAndSerial,
  serialForYear,
} from './productionCurve.js';
import {
  RARITIES,
  getDropRates,
  lifespanToGlobalRank,
  scoreToGlobalRank,
} from './rankMath.js';
import { encodeShareCode } from './shareCode.js';
import { getEraByYear } from '../data/eras.js';
import {
  ORIGIN_MAP,
  SERVICE_REGIONS,
  SERVICE_REGION_MAP,
  defaultServiceRegionForOrigin,
  normalizeOriginCode,
} from '../data/regions.js';
import { MODELS, MODELS_BY_ORIGIN, resolveCanvasBodyType } from '../data/models.js';
import { LEGEND_BY_INDEX, LEGEND_BY_MODEL_ID, LEGENDS } from '../data/legends.js';
import { TRAITS, TRAIT_MAP } from '../data/traits.js';
import { PACK_BY_ID, PACK_BY_INDEX, getPackEffectiveMinRarity, parsePackStackKey } from '../data/packs.js';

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
 */
export const STARTER_TIER_RECIPES = [
  // Pack 1: Popular everyday N cars with real artwork
  [
    { modelId: 'vw_golf_mk3', rarityIndex: 0, seed: 6853 },
    { modelId: 'ford_focus_mk1', rarityIndex: 0, seed: 5481 },
    { modelId: 'honda_fit_cn', rarityIndex: 0, seed: 3997 },
    { modelId: 'honda_civic_cn', rarityIndex: 0, seed: 2380 },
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
    { modelId: 'toyota_gt86', rarityIndex: 2, seed: 1295 },
    { modelId: 'bmw_m3_e46', rarityIndex: 2, seed: 1127 },
    { modelId: 'porsche_911_classic', rarityIndex: 2, seed: 1715 },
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
  if (rarity === 'SSR' || rarity === 'UR' || pack?.category === 'tier') {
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
  const cacheKey = pack?.id || '';
  if (cacheKey && availableRaritiesCache.has(cacheKey)) {
    return availableRaritiesCache.get(cacheKey);
  }

  const filter = pack?.filter || {};
  let candidates;

  if (filter.origin) {
    const originCode = normalizeOriginCode(filter.origin);
    const originPool = MODELS_BY_ORIGIN[originCode] || [];
    candidates = originPool.length > 0 ? originPool : MODELS;
  } else if (filter.serviceRegion) {
    const sr = SERVICE_REGION_MAP[filter.serviceRegion] || SERVICE_REGION_MAP.EU;
    const mix = sr?.originMix || {};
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
    pack?.category === 'tier' ||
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
  const filter = pack?.filter || {};
  if (filter.origin) return legend.origin === filter.origin;
  if (filter.serviceRegion) {
    const sr = SERVICE_REGION_MAP[filter.serviceRegion];
    const mix = sr?.originMix || {};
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
  const baseChance = Number.isFinite(pack?.legendChance) ? pack.legendChance : LEGEND_ROLL_CHANCE;
  const boost =
    pack?.category === 'specialty' && Number.isFinite(pack?.filter?.legendBoost) && pack.filter.legendBoost > 0
      ? pack.filter.legendBoost
      : 1;
  const chance = Math.min(1, baseChance * boost);
  if (chance <= 0) return null;

  const minIdx = RARITIES.indexOf(getEffectiveMinRarity(pack?.filter || {}, grade, pack));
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
  if (!sr?.localFavorites) return 1;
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
    let w = Number(origin.exportWeights?.[sr.id]) || 0;
    if (packTag === 'wangan' && sr.id === 'JP') w *= 2.2;
    else if (packTag === 'muscle' && sr.id === 'NA') w *= 2.2;
    else if (packTag === 'rally' && (sr.id === 'EU' || sr.id === 'NORDIC')) w *= 1.6;
    else if (packTag === 'offroad' && (sr.id === 'AF' || sr.id === 'ME' || sr.id === 'OC')) w *= 1.5;
    return { id: sr.id, weight: w };
  }).filter((e) => e.weight > 0);

  const picked = rng.weightedPick(entries, (e) => e.weight);
  return picked?.id || defaultServiceRegionForOrigin(originCode);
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
  const cacheKey = `${pack?.id || ''}::${targetRarity || ''}`;
  if (pack?.id && packPoolCache.has(cacheKey)) {
    return packPoolCache.get(cacheKey);
  }
  const built = buildFn();
  if (pack?.id) {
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
    const model = picked?.model || capped[0]?.model || MODELS[0];
    const serviceRegion = pickServiceRegionForOrigin(rng, model.origin);
    return { model, serviceRegion };
  }

  // 2. Street Pack: lock serviceRegion, sample via originMix + targetRarity + 7% cap
  if (filter.serviceRegion) {
    const srId = filter.serviceRegion;
    const pool = buildStreetPoolForRegion(srId, targetRarity);
    const picked = rng.weightedPick(pool, (e) => e.weight);
    return { model: picked?.model || MODELS[0], serviceRegion: srId };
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
    const model = picked?.model || capped[0]?.model || MODELS[0];
    const serviceRegion = pickServiceRegionForOrigin(rng, model.origin, filter.packTag);
    return { model, serviceRegion };
  }

  // 3.5 Milestone Tier Pack (all 3 use 0.25 weight flattening) / multi-tag or year filter
  if (
    pack?.category === 'tier' ||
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
    const model = picked?.model || capped[0]?.model || MODELS[0];
    const serviceRegion = pickServiceRegionForOrigin(rng, model.origin, filter.packTags?.[0] || null);
    return { model, serviceRegion };
  }

  // 4. Global Random Pack ('basic'): pick serviceRegion by globalShare, then sample that street fleet within targetRarity
  const srPick = rng.weightedPick(SERVICE_REGIONS, (sr) => sr.globalShare || 1);
  const serviceRegion = srPick?.id || 'NA';
  const streetPool = buildStreetPoolForRegion(serviceRegion, targetRarity);
  const picked = rng.weightedPick(streetPool, (e) => e.weight);
  return { model: picked?.model || MODELS[0], serviceRegion };
}

function pickTrimForModel(rng, model, rarityIndex) {
  const trims = model?.trims;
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

function pickTraitsForCard(rng, rarity, baseTraits = [], originCode, serviceRegionId, year, fuel, packTags, isBarnFind) {
  const selected = [];
  const seen = new Set();

  for (const tid of baseTraits) {
    const tr = TRAIT_MAP[tid];
    if (tr && !seen.has(tr.id)) {
      seen.add(tr.id);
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
  const orig = ORIGIN_MAP[originCode];
  const srTraitSet = new Set(sr?.traitPool || []);
  const origTraitSet = new Set(orig?.traitTendencies || []);
  const tagSet = new Set(packTags || []);

  let candidates = TRAITS.filter((t) => {
    if (seen.has(t.id)) return false;
    if (!allowedRarities.includes(t.rarity)) return false;
    if (t.id === 'brass_headlamps' && year > 1922) return false;
    if (t.id === 'cassette_deck' && (year < 1970 || year > 2004)) return false;
    if (t.id === 'popup_headlights' && (year < 1965 || year > 2004)) return false;
    if (t.yearMin && year < t.yearMin) return false;
    if (t.yearMax && year > t.yearMax) return false;
    if (t.fuels && !t.fuels.includes(fuel)) return false;
    if (t.serviceRegions && !t.serviceRegions.includes(serviceRegionId) && !rng.chance(0.06)) return false;
    if (t.id === 'wuling_god' && originCode !== 'CN' && !rng.chance(0.08)) return false;
    return true;
  });

  if (isBarnFind && !seen.has('barn_patina') && rng.chance(0.55)) {
    const patinaTrait = TRAIT_MAP.barn_patina;
    if (patinaTrait) {
      seen.add(patinaTrait.id);
      selected.push(patinaTrait);
    }
  }

  while (selected.length < targetCount && candidates.length > 0) {
    const pick = rng.weightedPick(candidates, (t) => {
      let w = 1;
      if (t.rarity === rarity) w = 4.5;
      else if (t.rarity === 'N') w = 3.5;
      else if (t.rarity === 'R') w = 2.8;
      else if (t.rarity === 'SR') w = 1.4;
      else w = 0.6;

      if (srTraitSet.has(t.id) || t.serviceRegions?.includes(serviceRegionId)) w *= 3.4;
      if (origTraitSet.has(t.id) || t.origins?.includes(originCode)) w *= 2.0;
      if (t.packTags?.some((pt) => tagSet.has(pt))) w *= 2.8;
      return w;
    });
    if (!pick) break;
    seen.add(pick.id);
    selected.push(pick);
    candidates = candidates.filter((c) => c.id !== pick.id);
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
    factoryZh = cardSource.factoryZh || city?.zh || '';
    factoryEn = cardSource.factoryEn || city?.en || '';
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
  const regionLifeMult = legend ? 1.0 : serviceObj?.lifeMultiplier || 1.0;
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

  const isBarnFind = !legend && year < 1995 && ageAtDraw >= 18 && rng.chance(0.28);
  const traits = pickTraitsForCard(
    rng,
    rarity,
    legend?.fixedTraits || [],
    originCode,
    serviceObj.id,
    year,
    cardSource.fuel,
    cardSource.packTags,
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
  const trimBoost = trim?.tierBias ? trim.tierBias * 3 : 0;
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
    if (legend?.rankOverrides?.[key]) {
      statRanks[key] = {
        rank: legend.rankOverrides[key],
        percentile: Math.max(0.0001, (legend.rankOverrides[key] / 3_000_000_000) * 100),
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
  const bodyStyle = cardSource.bodyStyle || cardSource.bodyType || 'sedan_modern';
  const bodyType = resolveCanvasBodyType(cardSource.bodyType || bodyStyle);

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
    trimZh: trim?.zh || (legend ? '历史原型' : '标准版'),
    trimEn: trim?.en || (legend ? 'Historic Spec' : 'Standard'),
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
