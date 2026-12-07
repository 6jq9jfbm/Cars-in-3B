/**
 * Deterministic 60-bit Crockford Base32 Share Code encoder & decoder.
 * Format: 3BC-XXXX-XXXX-XXXX
 *
 * Version 1 bit layout (MSB -> LSB, 60 bits total):
 *   version (4)=1 | packIndex (6) | rarityIndex (3) | legendIndex (7) | seed (32) | crc8 (8)
 *
 * Version 2 bit layout (MSB -> LSB, 60 bits total):
 *   version (4)=2 | gradeBit (1: 0=standard, 1=rare) | packIndex (5: 0..31) | rarityIndex (3) | legendIndex (7) | seed (32) | crc8 (8)
 */

import { LEGACY_PACK_ID_MAP, LEGACY_PACK_INDEX_TO_ID, PACK_BY_ID, PACK_BY_INDEX } from '../data/packs.js?v=0.3.2';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const PREFIX = '3BC';

function computeCrc8(hi20, lo32) {
  let crc = 0x5a;
  const bytes = [
    (hi20 >>> 12) & 0xff,
    (hi20 >>> 4) & 0xff,
    (((hi20 & 0xf) << 4) | (lo32 >>> 28)) & 0xff,
    (lo32 >>> 20) & 0xff,
    (lo32 >>> 12) & 0xff,
    (lo32 >>> 4) & 0xff,
  ];
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
    }
  }
  return crc & 0xff;
}

export function encodeShareCode({
  version = 2,
  packIndex = 0,
  grade = 'standard',
  rarityIndex = 0,
  legendIndex = 0,
  seed = 1,
}) {
  const vNum = version === 1 ? 1 : 2;
  const v = vNum & 0xf;
  const r = rarityIndex & 0x7;
  const l = legendIndex & 0x7f;
  const lo32 = seed >>> 0;

  let hi20;
  if (vNum === 1) {
    const p = packIndex & 0x3f;
    hi20 = ((v << 16) | (p << 10) | (r << 7) | l) >>> 0;
  } else {
    const g = grade === 'rare' ? 1 : 0;
    const p = packIndex & 0x1f;
    hi20 = ((v << 16) | (g << 15) | (p << 10) | (r << 7) | l) >>> 0;
  }

  const crc = computeCrc8(hi20, lo32);
  const top30 = (((hi20 & 0xfffff) << 10) | (lo32 >>> 22)) >>> 0;
  const bot30 = (((lo32 & 0x3fffff) << 8) | (crc & 0xff)) >>> 0;

  let chars = '';
  for (let i = 5; i >= 0; i--) {
    chars += ALPHABET[(top30 >>> (i * 5)) & 0x1f];
  }
  for (let i = 5; i >= 0; i--) {
    chars += ALPHABET[(bot30 >>> (i * 5)) & 0x1f];
  }

  return `${PREFIX}-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export function decodeShareCode(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.trim().toUpperCase().replace(/[\s-]+/g, '');
  if (cleaned.startsWith(PREFIX)) {
    cleaned = cleaned.slice(PREFIX.length);
  }
  if (cleaned.length !== 12) return null;

  // Normalize common ambiguous characters in Crockford Base32
  cleaned = cleaned.replace(/O/g, '0').replace(/[IL]/g, '1');

  let top30 = 0;
  let bot30 = 0;
  for (let i = 0; i < 12; i++) {
    const idx = ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) return null;
    if (i < 6) {
      top30 = ((top30 << 5) | idx) >>> 0;
    } else {
      bot30 = ((bot30 << 5) | idx) >>> 0;
    }
  }

  const crc = bot30 & 0xff;
  const hi20 = (top30 >>> 10) & 0xfffff;
  const lo32 = (((top30 & 0x3ff) << 22) | (bot30 >>> 8)) >>> 0;
  if (crc !== computeCrc8(hi20, lo32)) return null;

  const version = (hi20 >>> 16) & 0xf;
  const rarityIndex = (hi20 >>> 7) & 0x7;
  const legendIndex = hi20 & 0x7f;
  const seed = lo32 >>> 0;

  if (rarityIndex > 4) return null;

  if (version === 1) {
    const legacyPackIdx = (hi20 >>> 10) & 0x3f;
    const legacyId = LEGACY_PACK_INDEX_TO_ID[legacyPackIdx] || 'basic';
    const mappedId = LEGACY_PACK_ID_MAP[legacyId] || 'basic';
    const mappedPack = PACK_BY_ID[mappedId] || PACK_BY_ID.basic;
    return {
      version: 1,
      packIndex: mappedPack.index,
      legacyPackIndex: legacyPackIdx,
      grade: 'standard',
      rarityIndex,
      legendIndex,
      seed,
    };
  }

  if (version === 2) {
    const gradeBit = (hi20 >>> 15) & 0x1;
    const packIndex = (hi20 >>> 10) & 0x1f;
    const pack = PACK_BY_INDEX[packIndex];
    if (!pack) return null;
    const grade = gradeBit === 1 && pack.supportsRareGrade ? 'rare' : 'standard';
    return {
      version: 2,
      packIndex,
      grade,
      rarityIndex,
      legendIndex,
      seed,
    };
  }

  return null;
}
