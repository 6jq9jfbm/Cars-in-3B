/**
 * Deterministic PRNG (Mulberry32) and hashing utilities.
 */

export function randomSeed() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] || 1;
  }
  return ((Math.random() * 0xffffffff) >>> 0) || 1;
}

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed) {
  let a = (seed >>> 0) || 1;

  function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function int(min, max) {
    if (max <= min) return min;
    return min + Math.floor(next() * (max - min + 1));
  }

  function float(min, max) {
    return min + next() * (max - min);
  }

  function chance(p) {
    return next() < p;
  }

  function pick(arr) {
    if (!arr || arr.length === 0) return undefined;
    return arr[Math.floor(next() * arr.length)];
  }

  function weightedPick(items, weightFn) {
    if (!items || items.length === 0) return undefined;
    let total = 0;
    const weights = new Array(items.length);
    for (let i = 0; i < items.length; i++) {
      const w = Math.max(0, Number(weightFn(items[i], i)) || 0);
      weights[i] = w;
      total += w;
    }
    if (total <= 0) return pick(items);
    let r = next() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }

  function normal(mean = 0, std = 1) {
    const u1 = Math.max(1e-7, next());
    const u2 = next();
    const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z0 * std;
  }

  return { next, int, float, chance, pick, weightedPick, normal };
}
