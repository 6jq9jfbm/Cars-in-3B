import { TOTAL_CARS } from './productionCurve.js?v=0.3.2';

export const RARITIES = ['N', 'R', 'SR', 'SSR', 'UR'];

export const RARITY_EXP = {
  N: 1,
  R: 2,
  SR: 4,
  SSR: 10,
  UR: 25,
};

/**
 * Standard-pack (basic / origin / street / R+ Deluxe) rarity table.
 *
 * 2026-12 retune: SSR and UR base rates (0.6% / 0.08%) and per-level growth
 * (+0.04% / +0.0125% per level) plus LEGEND_ROLL_CHANCE (0.4% in generator.js)
 * are tuned so overall SSR/UR acquisition feels roughly half as frequent.
 * N/R/SR are untouched; freed mass falls into N (`1 - R - SR - SSR - UR`).
 * Fixed-tier tables (FIXED_TIER_DROP_RATES) are deliberately NOT reduced: those
 * packs are guaranteed milestone/specialty packs and keep their published odds.
 *
 * 2026-12-09 pacing: one effective step every 5 levels
 * (`steps = min(60, floor((level - 1) / 5))`). Lv 1 is unchanged (0 steps),
 * Lv 50 now equals the old Lv 10 rates (9 steps), and the same ceiling rates
 * (60 steps) are reached at Lv 301 instead of Lv 61. Base rates and per-step
 * increments are identical; only the pacing changed.
 */
export const REGULAR_DROP_RATES = {
  N: 0.7012,
  R: 0.23,
  SR: 0.062,
  SSR: 0.006,
  UR: 0.0008,
};

export const FIXED_TIER_DROP_RATES = {
  SR: { N: 0, R: 0, SR: 0.6, SSR: 0.33, UR: 0.07 },
  SSR: { N: 0, R: 0, SR: 0, SSR: 0.85, UR: 0.15 },
  UR: { N: 0, R: 0, SR: 0, SSR: 0, UR: 1.0 },
};

/**
 * Normalizes a rarity rate map, optionally restricting to `availableRarities`
 * (a Set or Array of rarity strings present in the target pack's model pool).
 */
export function normalizeRarityRates(baseRates, availableRarities = null) {
  const avail =
    availableRarities instanceof Set
      ? availableRarities.size > 0
        ? availableRarities
        : null
      : Array.isArray(availableRarities) && availableRarities.length > 0
        ? new Set(availableRarities)
        : null;

  const filtered = {};
  let sum = 0;
  for (const r of RARITIES) {
    const w = !avail || avail.has(r) ? Math.max(0, Number(baseRates && baseRates[r]) || 0) : 0;
    filtered[r] = w;
    sum += w;
  }

  if (sum <= 0 && avail) {
    for (const r of RARITIES) {
      const w = avail.has(r) ? REGULAR_DROP_RATES[r] || 0 : 0;
      filtered[r] = w;
      sum += w;
    }
    if (sum <= 0) {
      for (const r of RARITIES) {
        const w = avail.has(r) ? 1 : 0;
        filtered[r] = w;
        sum += w;
      }
    }
  }

  if (sum <= 0) {
    return { N: 1, R: 0, SR: 0, SSR: 0, UR: 0 };
  }

  return {
    N: filtered.N / sum,
    R: filtered.R / sum,
    SR: filtered.SR / sum,
    SSR: filtered.SSR / sum,
    UR: filtered.UR / sum,
  };
}

/**
 * Computes rarity probabilities for a given player level / pack constraints.
 * Supports optional `{ minRarity: 'R' | 'SR' | 'SSR' | 'UR', availableRarities }`:
 *   - Regular / 'R' Deluxe: two-stage base rates { N: 0.7012, R: 0.23, SR: 0.062, SSR: 0.006, UR: 0.0008 } + renormalization
 *   - 'SR' / 'SSR' / 'UR': fixed tier drop rates + optional availableRarities renormalization
 */
export function getDropRates(level = 1, options = {}) {
  const minRarity = options && options.minRarity;
  const availableRarities = (options && options.availableRarities) || null;

  if (minRarity && FIXED_TIER_DROP_RATES[minRarity]) {
    return normalizeRarityRates(FIXED_TIER_DROP_RATES[minRarity], availableRarities);
  }

  const steps = Math.min(60, Math.floor(Math.max(0, (Number(level) || 1) - 1) / 5));
  const ur = REGULAR_DROP_RATES.UR + steps * 0.000125;
  const ssr = REGULAR_DROP_RATES.SSR + steps * 0.0004;
  const sr = REGULAR_DROP_RATES.SR + steps * 0.0022;
  const r = REGULAR_DROP_RATES.R + steps * 0.0025;
  const n = Math.max(0.05, 1 - (r + sr + ssr + ur));
  const scaledRates = { N: n, R: r, SR: sr, SSR: ssr, UR: ur };

  const minIdx = minRarity ? Math.max(0, RARITIES.indexOf(minRarity)) : 0;
  const filtered = {};
  for (let i = 0; i < RARITIES.length; i++) {
    const rar = RARITIES[i];
    filtered[rar] = i < minIdx ? 0 : scaledRates[rar];
  }

  return normalizeRarityRates(filtered, availableRarities);
}

export function expForLevel() {
  return 12;
}

/**
 * Abramowitz & Stegun approximation for erf(x)
 */
export function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) *
      Math.exp(-ax * ax);
  return sign * y;
}

export function normalCdf(z) {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

export function scoreToGlobalRank(score, mean = 60, std = 22, total = TOTAL_CARS) {
  const z = (score - mean) / std;
  const cdf = normalCdf(z);
  const topFraction = Math.max(1 / total, Math.min(1, 1 - cdf));
  const rank = Math.max(1, Math.min(total, Math.round(topFraction * total)));
  const percentile = Math.max(0.0001, Math.min(99.9999, topFraction * 100));
  return { rank, percentile };
}

export function lifespanToGlobalRank(totalYears, totalKm, isPreserved = false) {
  const effectiveYears = isPreserved ? Math.max(totalYears, 65) : totalYears;
  const composite = effectiveYears * 1.9 + Math.min(120, totalKm / 12000) * 0.55;
  return scoreToGlobalRank(composite, 32, 17, TOTAL_CARS);
}

export function getStatRarity(score) {
  if (score >= 150) return 'UR';
  if (score >= 135) return 'SSR';
  if (score >= 115) return 'SR';
  if (score >= 95) return 'R';
  return null;
}

export function formatPercent(p) {
  if (p >= 1) return `${p.toFixed(2)}%`;
  if (p >= 0.01) return `${p.toFixed(4)}%`;
  return `${p.toFixed(4)}%`;
}
