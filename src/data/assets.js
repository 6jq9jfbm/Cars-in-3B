/**
 * Unified Zero-404 Static Asset Registry & Resolvers.
 * Loads src/data/assetManifest.json at startup and resolves URLs relative to
 * public/assets/ so zero-build ES module serving works from any mount path.
 */

import { MODEL_MANIFEST } from './models.js?v=0.3.2';

export const CAR_SET = new Set();
export const SIL_SET = new Set();
export const PACK_SET = new Set();
export const BG_SET = new Set();

export const ASSETS_BASE = new URL('../../public/assets/', import.meta.url).href;

/**
 * Artwork gate (Phase 4).
 *
 * `src/data/models/manifest.json` -> `assetsEnabled` genuinely controls whether the game
 * requests photographic WebP artwork (car / silhouette / era background). When it is false
 * the game renders the Canvas diorama + CSS scene instead and issues ZERO artwork
 * requests. Pack cover art is interface chrome and is never gated.
 *
 * The resolvers below stay pure so the self-test can still verify the asset registry
 * regardless of the gate; gating happens at the request sites.
 */
export function isArtworkEnabled() {
  return MODEL_MANIFEST.assetsEnabled === true;
}

let manifestLoaded = false;
let manifestLoadPromise = null;

const ASSET_RETRY_DELAYS_MS = [250, 600, 1200];

export function isAssetManifestLoaded() {
  return manifestLoaded;
}

function fetchWithTimeout(urlStr, timeoutMs = 6000) {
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

async function fetchJsonWithRetry(url, retries = 2, timeoutMs = 6000) {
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
      lastErr = new Error(`HTTP ${res.status}`);
      if (!retryable || attempt === retries) {
        throw lastErr;
      }
    } catch (err) {
      lastErr = err;
      if (attempt === retries) throw lastErr;
    }
    const waitMs = ASSET_RETRY_DELAYS_MS[attempt] != null ? ASSET_RETRY_DELAYS_MS[attempt] : 1200;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  throw lastErr;
}

/**
 * Idempotently loads src/data/assetManifest.json and populates
 * CAR_SET, SIL_SET, PACK_SET, and BG_SET.
 * Fails gracefully to empty sets so Canvas/CSS fallbacks remain intact.
 */
export async function loadAssetManifest() {
  if (manifestLoaded) {
    return { cars: CAR_SET, silhouettes: SIL_SET, packs: PACK_SET, bgs: BG_SET };
  }
  if (manifestLoadPromise) return manifestLoadPromise;

  manifestLoadPromise = (async () => {
    try {
      const manifestUrl = new URL('./assetManifest.json?v=0.3.2', import.meta.url);
      const data = await fetchJsonWithRetry(manifestUrl.href, 2, 6000);
      CAR_SET.clear();
      SIL_SET.clear();
      PACK_SET.clear();
      BG_SET.clear();

      if (data && Array.isArray(data.cars)) {
        for (const id of data.cars) {
          if (typeof id === 'string' && id) CAR_SET.add(id);
        }
      }
      if (data && Array.isArray(data.silhouettes)) {
        for (const id of data.silhouettes) {
          if (typeof id === 'string' && id) SIL_SET.add(id);
        }
      }
      if (data && Array.isArray(data.packs)) {
        for (const id of data.packs) {
          if (typeof id === 'string' && id) PACK_SET.add(id);
        }
      }
      if (data && Array.isArray(data.bgs)) {
        for (const id of data.bgs) {
          if (typeof id === 'string' && id) BG_SET.add(id);
        }
      }
      manifestLoaded = true;
    } catch (err) {
      console.warn('Asset manifest load failed, using Canvas/CSS fallbacks:', err);
      manifestLoaded = false;
      manifestLoadPromise = null;
    }
    return { cars: CAR_SET, silhouettes: SIL_SET, packs: PACK_SET, bgs: BG_SET };
  })();

  return manifestLoadPromise;
}

/**
 * Binds reliable load/error retry handlers to an <img> element.
 * If `baseUrl` is passed, handlers are bound BEFORE setting `img.src`.
 * If `img.src` is already set, also checks for immediate cached failure.
 */
export function bindImgWithRetry(
  img,
  baseUrl = '',
  { delays = [250, 700, 1400], onFail = null, onLoad = null } = {}
) {
  if (!img) return;
  const resolvedBase = baseUrl || img.getAttribute('src') || '';
  if (!resolvedBase) {
    if (onFail) onFail();
    return;
  }

  let retries = 0;
  let settled = false;
  let retryTimer = 0;

  const scheduleRetry = () => {
    if (settled) return;
    if (retries >= delays.length) {
      settled = true;
      if (onFail) onFail();
      return;
    }
    const attempt = ++retries;
    const delay = (delays[attempt - 1] != null ? delays[attempt - 1] : 1200) + Math.round(Math.random() * 120);
    retryTimer = setTimeout(() => {
      retryTimer = 0;
      if (settled || !img.isConnected) return;
      const sep = resolvedBase.includes('?') ? '&' : '?';
      img.src = `${resolvedBase}${sep}_r=${attempt}`;
    }, delay);
  };

  img.addEventListener('load', () => {
    if (settled) return;
    settled = true;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = 0;
    }
    if (onLoad) onLoad(img);
  });

  img.addEventListener('error', scheduleRetry);

  if (baseUrl && img.getAttribute('src') !== baseUrl) {
    img.src = baseUrl;
  }

  if (img.complete) {
    if (img.naturalWidth > 0) {
      settled = true;
      if (onLoad) onLoad(img);
    } else if (img.getAttribute('src')) {
      scheduleRetry();
    }
  }
}

/**
 * Unified zero-404 car image router (strictly no color suffixing):
 * 1. If CAR_SET.has(car.sprite_id) -> cars/${sprite_id}.webp
 * 2. Else if SIL_SET.has(car.sprite_id) -> silhouettes/${sprite_id}.webp
 * 3. Else if SIL_SET.has(car.fallback_tpl) -> silhouettes/${fallback_tpl}.webp
 * 4. Else null (Canvas diorama fallback)
 */
export function resolveCarAsset(car) {
  if (!car) return null;

  const spriteId = typeof car.sprite_id === 'string' ? car.sprite_id.trim() : '';
  const fallbackTpl = typeof car.fallback_tpl === 'string' ? car.fallback_tpl.trim() : '';

  if (spriteId && CAR_SET.has(spriteId)) {
    return {
      kind: 'car',
      key: spriteId,
      url: `${ASSETS_BASE}cars/${spriteId}.webp`,
    };
  }

  if (spriteId && SIL_SET.has(spriteId)) {
    return {
      kind: 'silhouette',
      key: spriteId,
      url: `${ASSETS_BASE}silhouettes/${spriteId}.webp`,
    };
  }

  if (fallbackTpl && SIL_SET.has(fallbackTpl)) {
    return {
      kind: 'silhouette',
      key: fallbackTpl,
      url: `${ASSETS_BASE}silhouettes/${fallbackTpl}.webp`,
    };
  }

  return null;
}

/**
 * Resolves the fallback silhouette asset for a car when its primary car WebP fails to load.
 */
export function resolveCarFallbackSilhouette(car) {
  if (!car) return null;
  const fallbackTpl = typeof car.fallback_tpl === 'string' ? car.fallback_tpl.trim() : '';
  if (fallbackTpl && SIL_SET.has(fallbackTpl)) {
    return {
      kind: 'silhouette',
      key: fallbackTpl,
      url: `${ASSETS_BASE}silhouettes/${fallbackTpl}.webp`,
    };
  }
  return null;
}

/**
 * Maps a card or year to its era street backdrop key, nighttime flag, and verified URL.
 */
export function resolveEraBackground(cardOrYear) {
  let rawYear = 2000;
  if (typeof cardOrYear === 'number') {
    rawYear = cardOrYear;
  } else if (cardOrYear && typeof cardOrYear === 'object') {
    if (cardOrYear.trim && cardOrYear.trim.year != null) rawYear = cardOrYear.trim.year;
    else if (cardOrYear.year != null) rawYear = cardOrYear.year;
    else if (cardOrYear.year_start != null) rawYear = cardOrYear.year_start;
    else if (cardOrYear.yearStart != null) rawYear = cardOrYear.yearStart;
    else if (cardOrYear.yearMin != null) rawYear = cardOrYear.yearMin;
  }
  const year = Number.isFinite(Number(rawYear)) ? Number(rawYear) : 2000;

  let key = 'bg_era_1990';
  let isDark = false;

  if (year <= 1919) {
    key = 'bg_era_1886';
  } else if (year <= 1949) {
    key = 'bg_era_1920';
  } else if (year <= 1969) {
    key = 'bg_era_1950';
  } else if (year <= 1989) {
    key = 'bg_era_1970';
    isDark = true;
  } else if (year <= 2009) {
    key = 'bg_era_1990';
  } else {
    key = 'bg_era_2010';
    isDark = true;
  }

  return {
    key,
    isDark,
    url: BG_SET.has(key) ? `${ASSETS_BASE}bgs/${key}.webp` : null,
  };
}

/**
 * Computes the canonical asset key for one of the 38 packs.
 */
export function getPackAssetKey(pack) {
  if (!pack) return 'pack_global';
  if (pack.category === 'global' || pack.id === 'basic') {
    return 'pack_global';
  }
  if (pack.category === 'origin') {
    const origin = String((pack.filter && pack.filter.origin) || '').toLowerCase();
    return `pack_origin_${origin}`;
  }
  if (pack.category === 'street') {
    const regionRaw = String((pack.filter && pack.filter.serviceRegion) || '').toUpperCase();
    const region = regionRaw === 'NORDIC' ? 'nd' : regionRaw.toLowerCase();
    return `pack_street_${region}`;
  }
  if (pack.category === 'specialty') {
    const tag = String((pack.filter && pack.filter.packTag) || '').toLowerCase();
    return `pack_special_${tag}`;
  }
  if (pack.category === 'tier') {
    return `pack_${pack.id}`;
  }
  if (pack.category === 'era') {
    return `pack_${pack.id}`;
  }
  return 'pack_global';
}

/**
 * Resolves a pack object to its verified WebP asset URL (or null if not in PACK_SET).
 */
export function resolvePackAsset(pack) {
  const key = getPackAssetKey(pack);
  return {
    key,
    url: PACK_SET.has(key) ? `${ASSETS_BASE}packs/${key}.webp` : null,
  };
}
