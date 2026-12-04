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

import { LEGACY_PACK_ID_MAP, LEGACY_PACK_INDEX_TO_ID, PACK_BY_ID, PACK_BY_INDEX } from '../data/packs.js';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const PREFIX = '3BC';

function computeCrc8(payload52) {
  let crc = 0x5a;
  for (let shift = 44n; shift >= 0n; shift -= 8n) {
    const byte = Number((payload52 >> shift) & 0xffn);
    crc ^= byte;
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
  const v = BigInt(vNum & 0xf);
  const r = BigInt(rarityIndex & 0x7);
  const l = BigInt(legendIndex & 0x7f);
  const s = BigInt(seed >>> 0);

  let payload;
  if (vNum === 1) {
    const p = BigInt(packIndex & 0x3f);
    payload = (v << 48n) | (p << 42n) | (r << 39n) | (l << 32n) | s;
  } else {
    const g = BigInt(grade === 'rare' ? 1 : 0);
    const p = BigInt(packIndex & 0x1f);
    payload = (v << 48n) | (g << 47n) | (p << 42n) | (r << 39n) | (l << 32n) | s;
  }

  const crc = BigInt(computeCrc8(payload));
  const full60 = (payload << 8n) | crc;

  let chars = '';
  for (let i = 11; i >= 0; i--) {
    const idx = Number((full60 >> BigInt(i * 5)) & 0x1fn);
    chars += ALPHABET[idx];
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

  let full60 = 0n;
  for (let i = 0; i < 12; i++) {
    const idx = ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) return null;
    full60 = (full60 << 5n) | BigInt(idx);
  }

  const crc = Number(full60 & 0xffn);
  const payload = full60 >> 8n;
  if (crc !== computeCrc8(payload)) return null;

  const version = Number((payload >> 48n) & 0xfn);
  const rarityIndex = Number((payload >> 39n) & 0x7n);
  const legendIndex = Number((payload >> 32n) & 0x7fn);
  const seed = Number(payload & 0xffffffffn) >>> 0;

  if (rarityIndex > 4) return null;

  if (version === 1) {
    const legacyPackIdx = Number((payload >> 42n) & 0x3fn);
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
    const gradeBit = Number((payload >> 47n) & 0x1n);
    const packIndex = Number((payload >> 42n) & 0x1fn);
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
