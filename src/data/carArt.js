/**
 * 80s Automotive Yearbook Archive System — dynamic three-tier artwork filing.
 *
 * Tiers are decided purely from what the page can actually load, never from
 * gameplay rarity or hand-written flags:
 *
 *   plate   「独立绘本」   CAR_SET.has(car.id)  OR  CAR_SET.has(sprite_id) used by exactly 1 car
 *   series  「同系实绘」   CAR_SET.has(sprite_id) shared by >= 2 cars
 *   figure  「形制图例」   SIL_SET hit (direct sprite_id or fallback_tpl) — the 64 tpl_* type diagrams
 *
 * The 64 silhouettes are sorted alphabetically and numbered FIG.01 .. FIG.64, which
 * keeps a stable plate number across builds because the id list itself is static.
 */

import { CAR_SET, SIL_SET } from './assets.js?v=0.3.2';
import { MODELS } from './models.js?v=0.3.2';

export const ARCHIVE_PLATE = 'plate';
export const ARCHIVE_SERIES = 'series';
export const ARCHIVE_FIGURE = 'figure';

/**
 * tpl_* -> Chinese form name, taken from `sprite_name_zh` in
 * scripts/car_master_list_v2.csv with the trailing「模板」removed.
 * `en` is the bilingual twin so zh/en keep a 1:1 key set.
 */
export const FIGURE_FORM_LABELS = {
  tpl_50s_eu_round: { zh: '50年代欧式圆弧复古轿车', en: '1950s European Round Sedan' },
  tpl_50s_us_fin: { zh: '50年代美式火箭尾鳍镀铬车', en: '1950s US Tail-Fin Cruiser' },
  tpl_classic_bubble: { zh: '战后复古微型泡泡车', en: 'Postwar Bubble Microcar' },
  tpl_classic_roadster: { zh: '经典复古双座敞篷跑车', en: 'Classic Two-Seat Roadster' },
  tpl_coupe_gt_80s90s: { zh: '80-90年代经典双门轿跑', en: '1980s–90s GT Coupe' },
  tpl_coupe_gt_classic: { zh: '60-70年代古典长鼻GT轿跑', en: '1960s–70s Long-Nose GT' },
  tpl_coupe_gt_modern: { zh: '2000s+ 现代GT双门轿跑', en: '2000s+ Modern GT Coupe' },
  tpl_coupe_jdm: { zh: '日系经典双门 JDM 轿跑', en: 'JDM Two-Door Coupe' },
  tpl_coupe_muscle: { zh: '美式肌肉双门快背跑车', en: 'American Muscle Fastback' },
  tpl_hatch_80s: { zh: '70-80年代方正两厢小车', en: '1970s–80s Boxy Hatchback' },
  tpl_hatch_80s_fr_it: { zh: '80年代法意圆润小两厢', en: '1980s Franco-Italian Hatch' },
  tpl_hatch_90s: { zh: '90年代圆润两厢车', en: '1990s Rounded Hatchback' },
  tpl_hatch_budget: { zh: '紧凑经济代步小两厢', en: 'Compact Budget Hatchback' },
  tpl_hatch_modern_eu: { zh: '2000s 欧系圆润两厢钢炮', en: '2000s European Hot Hatch' },
  tpl_hatch_modern_round: { zh: '2000s 现代圆润紧凑两厢', en: '2000s Rounded Compact Hatch' },
  tpl_hatch_modern_sharp: { zh: '2010s+ 现代锐利紧凑两厢', en: '2010s+ Sharp Compact Hatch' },
  tpl_horseless_carriage: { zh: '1886-1919 早期无马马车', en: '1886–1919 Horseless Carriage' },
  tpl_keicar_hatch: { zh: '紧凑低矮 K-Car 两厢', en: 'Low K-Car Hatchback' },
  tpl_keicar_sport: { zh: '微型运动 K-Car 小跑车', en: 'Kei Sports Coupe' },
  tpl_keicar_tall: { zh: '高顶方盒 K-Car 微车', en: 'Tall-Box Kei Microvan' },
  tpl_lux_80s90s: { zh: '80-90年代方正行政旗舰', en: '1980s–90s Boxy Executive' },
  tpl_lux_classic: { zh: '60-70年代古典豪华旗舰轿车', en: '1960s–70s Classic Luxury Sedan' },
  tpl_lux_modern: { zh: '现代中大型豪华商务轿车', en: 'Modern Full-Size Luxury Sedan' },
  tpl_mpv_90s00s: { zh: '90-00年代经典家用MPV', en: '1990s–2000s Family MPV' },
  tpl_mpv_modern: { zh: '现代商务与家用MPV', en: 'Modern Business MPV' },
  tpl_offroad_boxy: { zh: '80年代至今方盒硬派越野', en: 'Boxy Off-Roader (1980s–Now)' },
  tpl_offroad_classic: { zh: '战后早期圆灯短轴越野', en: 'Postwar Round-Lamp Short 4x4' },
  tpl_pickup_fullsize: { zh: '现代美式全尺寸大皮卡', en: 'Modern US Full-Size Pickup' },
  tpl_pickup_micro_flat: { zh: '平头轻型小货卡', en: 'Cab-Over Light Kei Truck' },
  tpl_pickup_midsize: { zh: '常规双排中型皮卡', en: 'Crew-Cab Mid-Size Pickup' },
  tpl_pickup_vintage: { zh: '40-70年代复古圆头老皮卡', en: '1940s–70s Vintage Pickup' },
  tpl_rally_homologation: { zh: '经典宽体拉力认证战车', en: 'Widebody Rally Homologation' },
  tpl_roadster_modern: { zh: '现代双座软/硬顶敞篷跑车', en: 'Modern Two-Seat Roadster' },
  tpl_sedan_2000s: { zh: '2000年代千禧圆润家用三厢', en: '2000s Millennial Sedan' },
  tpl_sedan_2000s_cn_kr: { zh: '2000s 中韩实用家用三厢', en: '2000s CN/KR Practical Sedan' },
  tpl_sedan_50s60s_round: { zh: '50-60年代圆润古典三厢', en: '1950s–60s Rounded Classic Sedan' },
  tpl_sedan_70s_boxy: { zh: '60-70年代欧日苏方正三厢', en: '1960s–70s Boxy Sedan (EU/JP/SU)' },
  tpl_sedan_70s_eu: { zh: '70年代欧系经典方正三厢', en: '1970s European Boxy Sedan' },
  tpl_sedan_70s_us: { zh: '70年代美系长车身三厢', en: '1970s Long US Sedan' },
  tpl_sedan_80s_boxy: { zh: '80年代欧日方盒三厢', en: '1980s Boxy Sedan (EU/JP)' },
  tpl_sedan_80s_us: { zh: '80年代美系方头大三厢', en: '1980s US Square-Nose Sedan' },
  tpl_sedan_90s: { zh: '90年代柔和流线家用三厢', en: '1990s Streamlined Sedan' },
  tpl_sedan_90s_jp: { zh: '90年代日系流线家用三厢', en: '1990s Japanese Streamlined Sedan' },
  tpl_sedan_ev_fastback: { zh: '现代低趴流线溜背轿跑', en: 'Modern Low-Slung EV Fastback' },
  tpl_sedan_modern_2010s: { zh: '2000s-10s 主流家用三厢', en: '2000s–10s Mainstream Sedan' },
  tpl_sedan_modern_2020s: { zh: '2020s 运动溜背现代三厢', en: '2020s Sport Fastback Sedan' },
  tpl_sedan_modern_cn_kr: { zh: '2010s 中韩主流家用三厢', en: '2010s CN/KR Mainstream Sedan' },
  tpl_supercar_modern: { zh: '现代中置低趴超跑', en: 'Modern Mid-Engine Supercar' },
  tpl_supercar_wedge: { zh: '70-80年代楔形翻灯超跑', en: '1970s–80s Wedge Pop-Up Supercar' },
  tpl_suv_2000s: { zh: '2000s 传统圆润城市SUV', en: '2000s Rounded Urban SUV' },
  tpl_suv_2000s_us_full: { zh: '2000s 美系全尺寸圆润SUV', en: '2000s US Full-Size SUV' },
  tpl_suv_2010s_asia_us: { zh: '2010s 亚美系主流城市SUV', en: '2010s Asia/US Urban SUV' },
  tpl_suv_2010s_cn_kr: { zh: '2010s 中韩主流城市SUV', en: '2010s CN/KR Urban SUV' },
  tpl_suv_2010s_eu: { zh: '2010s 欧系精致城市SUV', en: '2010s European Urban SUV' },
  tpl_suv_90s: { zh: '90年代初代城市与方盒SUV', en: '1990s First-Gen Boxy SUV' },
  tpl_suv_modern_ev: { zh: '2020s 现代平顶方正SUV', en: '2020s Modern Flat-Roof Boxy SUV' },
  tpl_ute_coupe: { zh: '轿卡 Ute 双门承载式皮卡', en: 'Coupe-Ute Monocoque Pickup' },
  tpl_van_cabover: { zh: '亚洲平头商用面包车', en: 'Asian Cab-Over Van' },
  tpl_van_longnose: { zh: '欧美长头高顶轻客厢车', en: 'Euro/US Long-Nose Van' },
  tpl_van_micro: { zh: '经典微型面包/微卡', en: 'Classic Microvan / Kei Truck' },
  tpl_vintage_1910s20s: { zh: '1910-20年代直立高顶老爷车', en: '1910s–20s Upright Vintage Car' },
  tpl_vintage_1930s40s: { zh: '1930-40年代流线翼子板老爷车', en: '1930s–40s Streamline Classic' },
  tpl_wagon_boxy: { zh: '经典方正老旅行车', en: 'Classic Boxy Estate Wagon' },
  tpl_wagon_modern: { zh: '现代流线旅行车/猎装', en: 'Modern Shooting-Brake Wagon' },
};

/** sprite_id -> number of cars in the full 1,801-model list that use it. */
const reuseCount = new Map();
/** tpl_* -> 'FIG.01' .. 'FIG.64' (alphabetical) */
const figureIds = new Map();
let indexedModelCount = -1;

function ensureArchiveIndex() {
  if (MODELS.length === indexedModelCount) return;
  indexedModelCount = MODELS.length;

  reuseCount.clear();
  for (const model of MODELS) {
    const spriteId = model && typeof model.sprite_id === 'string' ? model.sprite_id.trim() : '';
    if (!spriteId) continue;
    reuseCount.set(spriteId, (reuseCount.get(spriteId) || 0) + 1);
  }

  figureIds.clear();
  [...SIL_SET].sort().forEach((tplKey, index) => {
    figureIds.set(tplKey, `FIG.${String(index + 1).padStart(2, '0')}`);
  });
}

export function getArtworkReuseCount(spriteId) {
  ensureArchiveIndex();
  const key = typeof spriteId === 'string' ? spriteId.trim() : '';
  return key ? reuseCount.get(key) || 0 : 0;
}

/** Stable FIG.xx number for a tpl_* silhouette id (null when unknown). */
export function getFigureId(tplKey) {
  ensureArchiveIndex();
  return figureIds.get(tplKey) || null;
}

function formLabel(tplKey, lang) {
  const entry = FIGURE_FORM_LABELS[tplKey];
  if (!entry) return tplKey || '';
  return lang === 'en' ? entry.en : entry.zh;
}

/**
 * Resolves the archive tier for a card or a raw model record.
 * Always mirrors the order used by `resolveCarAsset`, so the badge describes the
 * file the browser will genuinely request.
 */
export function resolveCarArt(car, lang = 'zh') {
  ensureArchiveIndex();

  const id = car && typeof car.id === 'string' ? car.id.trim() : '';
  const spriteId = car && typeof car.sprite_id === 'string' ? car.sprite_id.trim() : '';
  const fallbackTpl = car && typeof car.fallback_tpl === 'string' ? car.fallback_tpl.trim() : '';
  const reuse = spriteId ? reuseCount.get(spriteId) || 0 : 0;

  if (id && CAR_SET.has(id)) {
    return { kind: ARCHIVE_PLATE, artKey: id, figId: null, figLabel: '', reuse: 1 };
  }

  if (spriteId && CAR_SET.has(spriteId)) {
    return reuse >= 2
      ? { kind: ARCHIVE_SERIES, artKey: spriteId, figId: null, figLabel: '', reuse }
      : { kind: ARCHIVE_PLATE, artKey: spriteId, figId: null, figLabel: '', reuse: 1 };
  }

  const tplKey = spriteId && SIL_SET.has(spriteId) ? spriteId : fallbackTpl && SIL_SET.has(fallbackTpl) ? fallbackTpl : null;

  return {
    kind: ARCHIVE_FIGURE,
    artKey: tplKey,
    figId: tplKey ? figureIds.get(tplKey) || null : null,
    figLabel: tplKey ? formLabel(tplKey, lang) : '',
    reuse: tplKey ? reuseCount.get(tplKey) || 0 : 0,
  };
}

/** Counts how many of the supplied cards resolve to the plate tier. */
export function countPlateCards(cards, lang = 'zh') {
  if (!Array.isArray(cards)) return 0;
  let n = 0;
  for (const card of cards) {
    if (resolveCarArt(card, lang).kind === ARCHIVE_PLATE) n += 1;
  }
  return n;
}
