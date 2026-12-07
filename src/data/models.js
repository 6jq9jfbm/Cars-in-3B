/**
 * Async Sharded Vehicle Model Loader & Body Style Fallback Mapping.
 * Loads 10 manufacturing-origin JSON shards in parallel from ./models/manifest.json.
 */

import { normalizeOriginCode } from './regions.js?v=0.3.2';

export const CANVAS_BODY_TYPES = new Set([
  'brass',
  'prewar',
  'tailfin',
  'muscle',
  'classic_gt',
  'wedge',
  'lemans',
  'coupe',
  'sedan_box',
  'sedan_modern',
  'ev_fastback',
  'hatch',
  'kei',
  'offroad',
  'pickup',
  'van',
]);

export const BODY_STYLE_FALLBACK_MAP = {
  // Phase 3A/3B 36-enum explicit mapping to 16 Canvas silhouettes
  horseless_carriage: 'brass',
  vintage_tourer: 'prewar',
  classic_50s_fin: 'tailfin',
  classic_roadster: 'classic_gt',
  classic_bubble: 'kei',
  sedan_70s_boxy: 'sedan_box',
  sedan_80s_boxy: 'sedan_box',
  sedan_90s: 'sedan_modern',
  sedan_2000s: 'sedan_modern',
  sedan_modern: 'sedan_modern',
  sedan_luxury: 'sedan_modern',
  sedan_ev_fastback: 'ev_fastback',
  hatch_80s: 'hatch',
  hatch_90s: 'hatch',
  hatch_modern: 'hatch',
  wagon_boxy: 'sedan_box',
  wagon_modern: 'sedan_modern',
  keicar_tall: 'kei',
  keicar_hatch: 'kei',
  keicar_sport: 'coupe',
  coupe_jdm: 'coupe',
  coupe_muscle: 'muscle',
  coupe_gt: 'classic_gt',
  roadster_modern: 'classic_gt',
  supercar_wedge: 'wedge',
  supercar_modern: 'lemans',
  rally_homologation: 'hatch',
  offroad_boxy: 'offroad',
  suv_90s: 'offroad',
  suv_modern: 'offroad',
  pickup_compact: 'pickup',
  pickup_fullsize: 'pickup',
  ute_coupe: 'pickup',
  van_micro: 'van',
  mpv_family: 'van',
  van_commercial: 'van',
  // Legacy Phase 2 fallback mappings
  wagon: 'sedan_box',
  crossover_wagon: 'offroad',
  fastback: 'prewar',
  hypercar: 'lemans',
  suv: 'offroad',
  compact_suv: 'offroad',
  microcar: 'kei',
  offroad_van: 'van',
  rally_coupe: 'wedge',
  rally_hatch: 'hatch',
  three_wheeler: 'kei',
  beach_buggy: 'offroad',
  aero_muscle: 'muscle',
  amphibious: 'classic_gt',
  roadster: 'classic_gt',
  cabrio: 'classic_gt',
  mpv: 'van',
  minivan: 'van',
  shooting_brake: 'coupe',
  station_wagon: 'sedan_box',
  ute: 'pickup',
};

export function resolveCanvasBodyType(style) {
  if (!style) return 'sedan_modern';
  if (CANVAS_BODY_TYPES.has(style)) return style;
  return BODY_STYLE_FALLBACK_MAP[style] || 'sedan_modern';
}

export const MODELS = [];
export const MODELS_BY_ORIGIN = {};
export const MODEL_BY_ID = {};
export const MODEL_MANIFEST = {
  schemaVersion: 2,
  assetsEnabled: false,
  shards: [],
};

let loaded = false;
let loadPromise = null;

export function isModelsLoaded() {
  return loaded;
}

export function getModels() {
  return MODELS;
}

function firstDefined(...vals) {
  for (let i = 0; i < vals.length; i++) {
    if (vals[i] != null) return vals[i];
  }
  return undefined;
}

function normalizeStatsBias(rawBias) {
  if (Array.isArray(rawBias) && rawBias.length === 6) {
    return rawBias.map((v) => Number(v) || 0);
  }
  if (rawBias && typeof rawBias === 'object') {
    return [
      Number(firstDefined(rawBias.power, rawBias.speed, 0)),
      Number(firstDefined(rawBias.handling, 0)),
      Number(firstDefined(rawBias.reliability, 0)),
      Number(firstDefined(rawBias.comfort, 0)),
      Number(firstDefined(rawBias.style, rawBias.design, 0)),
      Number(firstDefined(rawBias.tuning, rawBias.heritage, 0)),
    ];
  }
  return [0, 0, 0, 0, 0, 0];
}

function normalizeModelRecord(raw, shardOrigin) {
  const origin = normalizeOriginCode(raw.origin || raw.country || shardOrigin);
  const brand = raw.brand || raw.make || 'Unknown';
  const nameZh = (raw.name && raw.name.zh) || raw.nameZh || raw.id;
  const nameEn = (raw.name && raw.name.en) || raw.nameEn || raw.id;
  const yearMin = Number(firstDefined(raw.yearStart, raw.yearMin, 1990));
  const yearMax = Number(firstDefined(raw.yearEnd, raw.yearMax, yearMin));
  const bodyStyle = raw.bodyStyle || raw.bodyType || 'sedan_modern';
  const bodyType = resolveCanvasBodyType(bodyStyle || raw.bodyType);
  const baseLife = Number(raw.baseLife || raw.avgLifeYears || 18);
  const trims =
    Array.isArray(raw.trims) && raw.trims.length > 0
      ? raw.trims
      : [{ zh: '标准版', en: 'Standard', weight: 100, tierBias: 0 }];
  const baseStats =
    Array.isArray(raw.baseStats) && raw.baseStats.length === 6
      ? raw.baseStats.map((v) => Number(v) || 55)
      : [56, 56, 66, 58, 56, 56];

  return {
    ...raw,
    brand,
    make: raw.make || brand,
    name: { zh: nameZh, en: nameEn },
    nameZh,
    nameEn,
    origin,
    country: origin, // backward compatibility alias
    yearStart: yearMin,
    yearEnd: yearMax,
    yearMin,
    yearMax,
    bodyStyle,
    bodyType,
    engineZh: (raw.engine && raw.engine.zh) || raw.engineZh || '标准动力总成',
    engineEn: (raw.engine && raw.engine.en) || raw.engineEn || 'Standard Powertrain',
    factoryZh: (raw.factory && raw.factory.zh) || raw.factoryZh || '',
    factoryEn: (raw.factory && raw.factory.en) || raw.factoryEn || '',
    fuel: raw.fuel || 'petrol',
    colors:
      Array.isArray(raw.colors) && raw.colors.length > 0
        ? raw.colors
        : ['#2f455c', '#d8d6ce', '#22262b'],
    weight: Math.max(1, Math.min(100, Number(raw.weight) || 35)),
    baseLife,
    avgLifeYears: baseLife,
    avgKmPerYear: Number(raw.avgKmPerYear) || 13500,
    baseStats,
    statsBias: normalizeStatsBias(raw.statsBias),
    statsBiasMap:
      raw.statsBias && !Array.isArray(raw.statsBias) ? raw.statsBias : undefined,
    trims,
    packTags: Array.isArray(raw.packTags) ? raw.packTags : [],
    image: raw.image || `assets/cars/${raw.id}.webp`,
    rarity: raw.rarity || 'N',
    rarity_score: Number.isFinite(Number(raw.rarity_score)) ? Number(raw.rarity_score) : 0,
    sprite_tier: raw.sprite_tier || 'template',
    sprite_id: typeof raw.sprite_id === 'string' ? raw.sprite_id.trim() : '',
    fallback_tpl: typeof raw.fallback_tpl === 'string' ? raw.fallback_tpl.trim() : '',
  };
}

const RETRY_DELAYS_MS = [250, 600, 1200];

function fetchWithTimeout(urlStr, timeoutMs = 15000) {
  const canAbort = typeof AbortController === 'function';
  const controller = canAbort ? new AbortController() : null;
  let timerId = 0;

  const fetchPromise = controller
    ? fetch(urlStr, { signal: controller.signal })
    : fetch(urlStr);

  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      if (controller) {
        try {
          controller.abort();
        } catch (_e) {}
      }
      reject(new Error('Request timeout (' + timeoutMs + 'ms)'));
    }, timeoutMs);
  });

  return Promise.race([fetchPromise, timeoutPromise]).then(
    (res) => {
      clearTimeout(timerId);
      return res;
    },
    (err) => {
      clearTimeout(timerId);
      throw err;
    }
  );
}

async function fetchJsonWithRetry(url, label, retries = 3, timeoutMs = 15000) {
  const urlStr = String(url);
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const targetUrl = attempt === 0 ? urlStr : `${urlStr}${urlStr.includes('?') ? '&' : '?'}_r=${attempt}`;
      const res = await fetchWithTimeout(targetUrl, timeoutMs);
      if (res.ok) {
        return await res.json();
      }
      const retryable = res.status >= 500 || res.status === 429 || res.status === 408;
      lastErr = new Error(`Failed to load ${label}: HTTP ${res.status}`);
      if (!retryable || attempt === retries) {
        throw lastErr;
      }
    } catch (err) {
      lastErr = err;
      if (attempt === retries) throw lastErr;
    }
    const waitMs = RETRY_DELAYS_MS[attempt] != null ? RETRY_DELAYS_MS[attempt] : 1200;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  throw lastErr;
}

export async function loadModels() {
  if (loaded) return MODELS;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const manifestUrl = new URL('./models/manifest.json?v=0.3.2', import.meta.url);
      const manifest = await fetchJsonWithRetry(manifestUrl.href, 'model manifest');
      MODEL_MANIFEST.schemaVersion = manifest.schemaVersion || 2;
      MODEL_MANIFEST.assetsEnabled = Boolean(manifest.assetsEnabled);
      MODEL_MANIFEST.shards = Array.isArray(manifest.shards) ? manifest.shards : [];

      const shards = MODEL_MANIFEST.shards;
      const shardPayloads = new Array(shards.length);
      let nextIdx = 0;
      const workerCount = Math.min(4, Math.max(1, shards.length));

      async function runWorker() {
        while (nextIdx < shards.length) {
          const idx = nextIdx;
          nextIdx += 1;
          const shard = shards[idx];
          const shardUrl = new URL(`./models/${shard.file}`, import.meta.url);
          const arr = await fetchJsonWithRetry(shardUrl.href, `shard ${shard.file}`);
          shardPayloads[idx] = { origin: shard.origin, items: Array.isArray(arr) ? arr : [] };
        }
      }

      await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

      MODELS.length = 0;
      for (const k of Object.keys(MODELS_BY_ORIGIN)) delete MODELS_BY_ORIGIN[k];
      for (const k of Object.keys(MODEL_BY_ID)) delete MODEL_BY_ID[k];

      for (const { origin, items } of shardPayloads) {
        for (const raw of items) {
          const item = normalizeModelRecord(raw, origin);
          if (MODEL_BY_ID[item.id]) continue;
          MODELS.push(item);
          MODEL_BY_ID[item.id] = item;
          if (!MODELS_BY_ORIGIN[item.origin]) MODELS_BY_ORIGIN[item.origin] = [];
          MODELS_BY_ORIGIN[item.origin].push(item);
        }
      }

      loaded = true;
      return MODELS;
    } catch (err) {
      loadPromise = null;
      throw err;
    }
  })();

  return loadPromise;
}
