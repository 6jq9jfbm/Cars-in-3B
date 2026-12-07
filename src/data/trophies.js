/**
 * Tiered trophy tracks rewarding EXP and one-time Limited Collector Specialty Packs.
 *
 * 2026-12-05 balancing pass: every track gained a longer tail (more tiers) and most
 * first/second thresholds moved up, so the early game no longer floods the player with
 * tiers and the late game keeps handing out milestones instead of running dry.
 * Tracks that carry a pack reward print the required count in their description —
 * keep those numbers in sync with the tier below.
 */

import { MODEL_BY_ID } from './models.js?v=0.3.2';
import { LEGEND_BY_INDEX } from './legends.js?v=0.3.2';
import { normalizeOriginCode } from './regions.js?v=0.3.2';

function getCardOrigin(c) {
  return normalizeOriginCode(c.origin || c.country);
}

function hasCardPackTag(c, tag) {
  const src = c.isLegend ? LEGEND_BY_INDEX[c.legendIndex] : MODEL_BY_ID[c.id];
  return Boolean(src && src.packTags && src.packTags.includes(tag));
}

export const TROPHY_TRACKS = [
  {
    id: 'packs_opened',
    nameZh: '拆包狂热',
    nameEn: 'Pack Ripper',
    descZh: '累计开启卡包数量',
    descEn: 'Total card packs opened',
    tiers: [
      { target: 1, exp: 1 },
      { target: 8, exp: 1 },
      { target: 20, exp: 2 },
      { target: 45, exp: 3 },
      { target: 100, exp: 4 },
      { target: 220, exp: 5 },
      { target: 450, exp: 6 },
    ],
    progress: (s) => s.openedPacks,
  },
  {
    id: 'garage_size',
    nameZh: '私人车库扩张',
    nameEn: 'Private Garage',
    descZh: '车库收藏车辆总数',
    descEn: 'Total cars collected in garage',
    tiers: [
      { target: 10, exp: 1 },
      { target: 30, exp: 2 },
      { target: 80, exp: 2 },
      { target: 180, exp: 3 },
      { target: 400, exp: 4 },
      { target: 800, exp: 6 },
      { target: 1500, exp: 10 },
    ],
    progress: (s) => s.cards.length,
  },
  {
    id: 'rare_collector',
    nameZh: '金属漆猎人',
    nameEn: 'Metallic Hunter',
    descZh: '拥有 R 及以上稀有度车辆',
    descEn: 'Collect R+ rarity cars',
    tiers: [
      { target: 3, exp: 1 },
      { target: 12, exp: 2 },
      { target: 35, exp: 3 },
      { target: 90, exp: 4 },
      { target: 220, exp: 6 },
    ],
    progress: (s) => s.cards.filter((c) => ['R', 'SR', 'SSR', 'UR'].includes(c.rarity)).length,
  },
  {
    id: 'sr_collector',
    nameZh: '紫晶典藏家',
    nameEn: 'Amethyst Curator',
    descZh: '拥有 SR 及以上稀有度车辆',
    descEn: 'Collect SR+ rarity cars',
    tiers: [
      { target: 1, exp: 2 },
      { target: 8, exp: 3 },
      { target: 25, exp: 4 },
      { target: 70, exp: 6 },
    ],
    progress: (s) => s.cards.filter((c) => ['SR', 'SSR', 'UR'].includes(c.rarity)).length,
  },
  {
    id: 'legends_codex',
    nameZh: '史诗名车图鉴',
    nameEn: 'Icons Codex',
    descZh: '解锁不同历史传奇名车数量',
    descEn: 'Unique legendary cars discovered',
    tiers: [
      { target: 1, exp: 2 },
      { target: 6, exp: 3 },
      { target: 15, exp: 4 },
      { target: 26, exp: 6 },
      { target: 36, exp: 10 },
    ],
    progress: (s) => s.discoveredLegends.length,
  },
  {
    id: 'countries_master',
    nameZh: '万国制造博览',
    nameEn: 'World Manufacturing Show',
    descZh: '集齐来自不同制造产地的车辆',
    descEn: 'Distinct manufacturing origins collected',
    tiers: [
      { target: 3, exp: 1 },
      { target: 6, exp: 2 },
      { target: 9, exp: 4 },
      { target: 10, exp: 6 },
    ],
    progress: (s) => new Set(s.cards.map(getCardOrigin)).size,
  },
  {
    id: 'service_regions_master',
    nameZh: '全球街头足迹',
    nameEn: 'Global Street Passport',
    descZh: '集齐在各大洲不同使用地服役的车辆（满 9 区赠世纪超跑特刊）',
    descEn: 'Distinct service regions collected (9 regions awards Hypercar Issue)',
    tiers: [
      { target: 3, exp: 1 },
      { target: 6, exp: 2 },
      { target: 9, exp: 4, packReward: 'spec_hypercar' },
      { target: 11, exp: 8 },
    ],
    progress: (s) => new Set(s.cards.map((c) => c.serviceRegion).filter(Boolean)).size,
  },
  {
    id: 'eras_master',
    nameZh: '跨越百年时光',
    nameEn: 'Century Roadtrip',
    descZh: '集齐 6 大汽车历史时代的车辆',
    descEn: 'Distinct historical eras collected',
    tiers: [
      { target: 3, exp: 1 },
      { target: 5, exp: 2 },
      { target: 6, exp: 4 },
    ],
    progress: (s) => new Set(s.cards.map((c) => c.eraId)).size,
  },
  {
    id: 'prewar_pioneer',
    nameZh: '黄铜先驱遗珍',
    nameEn: 'Brass & Pre-War Relic',
    descZh: '抽到 1950 年以前出厂的老爷车',
    descEn: 'Pre-1950 vintage vehicles collected',
    tiers: [
      { target: 1, exp: 2 },
      { target: 4, exp: 3 },
      { target: 12, exp: 4 },
      { target: 30, exp: 6 },
    ],
    progress: (s) => s.cards.filter((c) => c.year < 1950).length,
  },
  {
    id: 'speed_demon',
    nameZh: '极速狂飙',
    nameEn: 'Velocity Record',
    descZh: '抽到“速度”属性 ≥ 115 的车辆',
    descEn: 'Cars with Speed stat ≥ 115',
    tiers: [
      { target: 1, exp: 2 },
      { target: 6, exp: 3 },
      { target: 20, exp: 4 },
      { target: 50, exp: 6 },
    ],
    progress: (s) => s.cards.filter((c) => c.stats.speed >= 115).length,
  },
  {
    id: 'reliability_king',
    nameZh: '开不坏的铁军',
    nameEn: 'Bulletproof Engineering',
    descZh: '抽到“耐用”属性 ≥ 115 的车辆',
    descEn: 'Cars with Reliability stat ≥ 115',
    tiers: [
      { target: 1, exp: 2 },
      { target: 6, exp: 3 },
      { target: 20, exp: 4 },
      { target: 50, exp: 6 },
    ],
    progress: (s) => s.cards.filter((c) => c.stats.reliability >= 115).length,
  },
  {
    id: 'lemon_survivor',
    nameZh: '在修车厂安家',
    nameEn: 'Mechanic’s Best Friend',
    descZh: '抽到“耐用”属性 ≤ 25 的娇气车',
    descEn: 'Cars with Reliability stat ≤ 25',
    tiers: [
      { target: 2, exp: 1 },
      { target: 8, exp: 2 },
      { target: 20, exp: 3 },
    ],
    progress: (s) => s.cards.filter((c) => c.stats.reliability <= 25).length,
  },
  {
    id: 'high_mileage',
    nameZh: '地球周长征服者',
    nameEn: 'Odometer Legend',
    descZh: '拥有总服役里程 ≥ 450,000 km 的车辆',
    descEn: 'Cars reaching ≥ 450,000 km total mileage',
    tiers: [
      { target: 1, exp: 1 },
      { target: 8, exp: 2 },
      { target: 25, exp: 3 },
      { target: 60, exp: 5 },
    ],
    progress: (s) => s.cards.filter((c) => c.totalKm >= 450000).length,
  },
  {
    id: 'barn_find',
    nameZh: '谷仓尘封惊喜',
    nameEn: 'Barn-Find Detective',
    descZh: '收集带岁月底漆包浆或谷仓词条的车辆',
    descEn: 'Patina & barn-find vehicles collected',
    tiers: [
      { target: 1, exp: 1 },
      { target: 8, exp: 2 },
      { target: 25, exp: 3 },
      { target: 60, exp: 5 },
    ],
    progress: (s) => s.cards.filter((c) => c.paint.patinaLevel >= 0.45).length,
  },
  {
    id: 'favorites_club',
    nameZh: '梦中情车车位',
    nameEn: 'Dream Garage Row',
    descZh: '标星收藏你喜爱的车辆',
    descEn: 'Mark favorite cars in your garage',
    tiers: [
      { target: 2, exp: 1 },
      { target: 10, exp: 1 },
      { target: 30, exp: 2 },
      { target: 80, exp: 3 },
    ],
    progress: (s) => s.cards.filter((c) => c.favorite).length,
  },
  {
    id: 'share_enthusiast',
    nameZh: '车友会晒卡达人',
    nameEn: 'Concours Ambassador',
    descZh: '通过分享或礼物交换分享汽车档案',
    descEn: 'Share cards or claim gift share codes',
    tiers: [
      { target: 1, exp: 2 },
      { target: 5, exp: 2 },
      { target: 15, exp: 4 },
    ],
    progress: (s) => (s.shareCount || 0) + (s.giftsClaimedTotal || 0),
  },
  {
    id: 'market_visitor',
    nameZh: '车展常客',
    nameEn: 'Showroom Regular',
    descZh: '在展厅市场领取免费主题包或补给',
    descEn: 'Claim free packs from the Market',
    tiers: [
      { target: 1, exp: 1 },
      { target: 8, exp: 2 },
      { target: 25, exp: 3 },
      { target: 60, exp: 4 },
    ],
    progress: (s) => s.marketClaims || 0,
  },
  {
    id: 'country_jp',
    nameZh: '东瀛 JDM 车迷',
    nameEn: 'Japanese Motoring',
    descZh: '收集日本制造的车辆（20 辆赠湾岸特刊）',
    descEn: 'Collect Japanese-built cars (20 awards Wangan Issue)',
    tiers: [
      { target: 5, exp: 1 },
      { target: 20, exp: 3, packReward: 'spec_wangan' },
      { target: 50, exp: 4 },
      { target: 100, exp: 6 },
    ],
    progress: (s) => s.cards.filter((c) => getCardOrigin(c) === 'JP').length,
  },
  {
    id: 'country_de',
    nameZh: '斯图加特精工',
    nameEn: 'German Engineering',
    descZh: '收集德国制造的车辆',
    descEn: 'Collect German-built cars',
    tiers: [
      { target: 5, exp: 1 },
      { target: 18, exp: 2 },
      { target: 45, exp: 3 },
      { target: 90, exp: 4 },
    ],
    progress: (s) => s.cards.filter((c) => getCardOrigin(c) === 'DE').length,
  },
  {
    id: 'country_us',
    nameZh: '66号公路巡航',
    nameEn: 'Route 66 Cruisers',
    descZh: '收集美国制造的车辆（18 辆赠美式肌肉特刊）',
    descEn: 'Collect US-built cars (18 awards Muscle Issue)',
    tiers: [
      { target: 5, exp: 1 },
      { target: 18, exp: 3, packReward: 'spec_muscle' },
      { target: 45, exp: 4 },
      { target: 90, exp: 6 },
    ],
    progress: (s) => s.cards.filter((c) => getCardOrigin(c) === 'US').length,
  },
  {
    id: 'country_cn',
    nameZh: '神州车轮印记',
    nameEn: 'Chinese Automotive',
    descZh: '收集中国制造的车辆',
    descEn: 'Collect Chinese-built cars',
    tiers: [
      { target: 5, exp: 1 },
      { target: 15, exp: 2 },
      { target: 40, exp: 3 },
      { target: 80, exp: 4 },
    ],
    progress: (s) => s.cards.filter((c) => getCardOrigin(c) === 'CN').length,
  },
  {
    id: 'country_eu_rally',
    nameZh: '欧陆经典巡礼',
    nameEn: 'European Road Tour',
    descZh: '收集德/英/法/意/北欧制造车辆（22 辆赠欧陆拉力特刊）',
    descEn: 'Collect European-built cars (22 awards Rally Issue)',
    tiers: [
      { target: 8, exp: 1 },
      { target: 22, exp: 3, packReward: 'spec_rally' },
      { target: 55, exp: 4 },
      { target: 110, exp: 6 },
    ],
    progress: (s) =>
      s.cards.filter((c) => ['DE', 'UK', 'FR', 'IT', 'NORDIC'].includes(getCardOrigin(c))).length,
  },
  {
    id: 'offroad_expedition',
    nameZh: '荒原远征队',
    nameEn: 'Overland Expedition',
    descZh: '收集硬派越野或皮卡车型（15 辆赠荒野达喀尔特刊）',
    descEn: 'Collect Offroaders & Pickups (15 awards Dakar Issue)',
    tiers: [
      { target: 4, exp: 1 },
      { target: 15, exp: 3, packReward: 'spec_offroad' },
      { target: 40, exp: 4 },
    ],
    progress: (s) =>
      s.cards.filter((c) => c.bodyType === 'offroad' || c.bodyType === 'pickup').length,
  },
  {
    id: 'cinema_fan',
    nameZh: '银幕光影追车迷',
    nameEn: 'Silver Screen Buff',
    descZh: '收集含银幕名车谱系车辆（8 辆赠银幕名车特刊）',
    descEn: 'Collect Cinema-pedigree cars (8 awards Cinema Issue)',
    tiers: [
      { target: 3, exp: 1 },
      { target: 8, exp: 3, packReward: 'spec_cinema' },
      { target: 20, exp: 4 },
    ],
    progress: (s) => s.cards.filter((c) => hasCardPackTag(c, 'cinema')).length,
  },
  {
    id: 'ev_wave',
    nameZh: '静谧电驱浪潮',
    nameEn: 'Electric Revolution',
    descZh: '收集纯电动或插电混动车辆',
    descEn: 'Collect EV & Hybrid vehicles',
    tiers: [
      { target: 3, exp: 1 },
      { target: 15, exp: 2 },
      { target: 40, exp: 3 },
      { target: 90, exp: 4 },
    ],
    progress: (s) => s.cards.filter((c) => c.fuel === 'ev' || c.fuel === 'hybrid').length,
  },
  {
    id: 'kei_love',
    nameZh: '口袋微车与怪车玩家',
    nameEn: 'Microcar & Oddball Club',
    descZh: '收集 K-Car 或微型车（12 辆赠奇葩怪车特刊）',
    descEn: 'Collect Kei & micro hatchbacks (12 awards Oddities Issue)',
    tiers: [
      { target: 3, exp: 1 },
      { target: 12, exp: 3, packReward: 'spec_oddities' },
      { target: 30, exp: 4 },
    ],
    progress: (s) =>
      s.cards.filter((c) => c.bodyType === 'kei' || c.bodyType === 'hatch' || hasCardPackTag(c, 'oddities')).length,
  },
  {
    id: 'design_art',
    nameZh: '流动雕塑收藏家',
    nameEn: 'Rolling Sculpture',
    descZh: '抽到“设计”属性 ≥ 120 的车辆',
    descEn: 'Cars with Design stat ≥ 120',
    tiers: [
      { target: 1, exp: 2 },
      { target: 6, exp: 3 },
      { target: 18, exp: 4 },
    ],
    progress: (s) => s.cards.filter((c) => c.stats.design >= 120).length,
  },
];

export const TOTAL_TROPHY_TIERS = TROPHY_TRACKS.reduce((acc, t) => acc + t.tiers.length, 0);

export function evaluateTrophies(state) {
  const newlyUnlocked = [];
  if (!state.claimedTrophies) state.claimedTrophies = {};

  for (const track of TROPHY_TRACKS) {
    const val = track.progress(state);
    const prevTier = state.claimedTrophies[track.id] || 0;
    for (let i = prevTier; i < track.tiers.length; i++) {
      const tier = track.tiers[i];
      if (val >= tier.target) {
        state.claimedTrophies[track.id] = i + 1;
        newlyUnlocked.push({
          trackId: track.id,
          tierIndex: i + 1,
          totalTiers: track.tiers.length,
          target: tier.target,
          expReward: tier.exp,
          packReward: tier.packReward || null,
          nameZh: track.nameZh,
          nameEn: track.nameEn,
        });
      } else {
        break;
      }
    }
  }
  return newlyUnlocked;
}
