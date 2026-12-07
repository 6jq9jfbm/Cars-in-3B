/**
 * 32 Card Packs (index 0..31) across 5 categories:
 *   - 1 Global Random Pack (index 0)
 *   - 10 Manufacturing Origin Packs (index 1..10)
 *   - 11 Global Street / Service Region Packs (index 11..21)
 *   - 7 Limited Collector Specialty Packs (index 22..28) — SR+ standard, SSR+ Deluxe
 *   - 3 Milestone Tier Packs (index 29..31) — SSR+ (Lv 20x) & UR (Lv 50x)
 *
 * Pack index 0..31 fits cleanly into 5-bit v2 shareCode packIndex field (0..31).
 */

export const PACKS = [
  // === 0. GLOBAL RANDOM PACK (1) ===
  {
    index: 0,
    id: 'basic',
    category: 'global',
    unlockLevel: 1,
    cardCount: 1,
    supportsRareGrade: true,
    coverImage: 'assets/packs/basic.webp',
    nameZh: '全球车史随机包',
    nameEn: 'Global Motor History Pack',
    subZh: '1886–2026 全球街头真实生态随机抽取',
    subEn: 'Realistic global street mix (1886–2026)',
    foilGradient: 'linear-gradient(145deg, #21282e 0%, #37434d 45%, #191f24 100%)',
    accentColor: '#c89b54',
    emblem: 'globe',
    filter: {},
  },

  // === 1..10 MANUFACTURING ORIGIN PACKS (10) ===
  {
    index: 1,
    id: 'mfg_cn',
    category: 'origin',
    unlockLevel: 1,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/mfg_cn.webp',
    nameZh: '中国制造原产包',
    nameEn: 'Made in China Pack',
    subZh: '中国产线 · 出口全球 11 大使用地 · 3 张',
    subEn: 'Chinese factories · global exports · 3 cards',
    foilGradient: 'linear-gradient(145deg, #5e191e 0%, #9e3133 50%, #3a0f12 100%)',
    accentColor: '#f7d277',
    emblem: 'cn',
    filter: { origin: 'CN', legendBoost: 2.0 },
  },
  {
    index: 2,
    id: 'mfg_jp',
    category: 'origin',
    unlockLevel: 1,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/mfg_jp.webp',
    nameZh: '日本制造原产包',
    nameEn: 'Made in Japan Pack',
    subZh: '日本产线 · 国民微车到远洋传奇 · 3 张',
    subEn: 'Japanese plants · global fleet · 3 cards',
    foilGradient: 'linear-gradient(145deg, #1b283b 0%, #33547d 52%, #131c29 100%)',
    accentColor: '#7eb6ff',
    emblem: 'jp',
    filter: { origin: 'JP', legendBoost: 2.0 },
  },
  {
    index: 3,
    id: 'mfg_de',
    category: 'origin',
    unlockLevel: 2,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/mfg_de.webp',
    nameZh: '德国制造原产包',
    nameEn: 'Made in Germany Pack',
    subZh: '德国产线 · 精密工程与国民神车 · 3 张',
    subEn: 'German factories · world exports · 3 cards',
    foilGradient: 'linear-gradient(145deg, #1d2226 0%, #4a545c 50%, #14171a 100%)',
    accentColor: '#d9b468',
    emblem: 'de',
    filter: { origin: 'DE', legendBoost: 2.0 },
  },
  {
    index: 4,
    id: 'mfg_us',
    category: 'origin',
    unlockLevel: 2,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/mfg_us.webp',
    nameZh: '美国制造原产包',
    nameEn: 'Made in USA Pack',
    subZh: '北美产线 · 皮卡全尺寸与自由公路 · 3 张',
    subEn: 'US plants · trucks & classics · 3 cards',
    foilGradient: 'linear-gradient(145deg, #27364d 0%, #8a3129 52%, #1c2433 100%)',
    accentColor: '#f2c379',
    emblem: 'us',
    filter: { origin: 'US', legendBoost: 2.0 },
  },
  {
    index: 5,
    id: 'mfg_uk',
    category: 'origin',
    unlockLevel: 3,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/mfg_uk.webp',
    nameZh: '英国制造原产包',
    nameEn: 'Made in UK Pack',
    subZh: '英伦产线 · 敞篷跑车到荒野卫士 · 3 张',
    subEn: 'British workshops & heritage · 3 cards',
    foilGradient: 'linear-gradient(145deg, #0f2f23 0%, #1d5740 52%, #0a2118 100%)',
    accentColor: '#e0bd6c',
    emblem: 'uk',
    filter: { origin: 'UK', legendBoost: 2.1 },
  },
  {
    index: 6,
    id: 'mfg_fr',
    category: 'origin',
    unlockLevel: 3,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/mfg_fr.webp',
    nameZh: '法国制造原产包',
    nameEn: 'Made in France Pack',
    subZh: '法系产线 · 先锋设计与非洲耐操神车 · 3 张',
    subEn: 'French ingenuity · global roads · 3 cards',
    foilGradient: 'linear-gradient(145deg, #1d3557 0%, #457b9d 52%, #162742 100%)',
    accentColor: '#f1faee',
    emblem: 'fr',
    filter: { origin: 'FR', legendBoost: 2.1 },
  },
  {
    index: 7,
    id: 'mfg_it',
    category: 'origin',
    unlockLevel: 3,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/mfg_it.webp',
    nameZh: '意大利制造原产包',
    nameEn: 'Made in Italy Pack',
    subZh: '亚平宁产线 · 国民小车与超跑血统 · 3 张',
    subEn: 'Italian city cars & exotics · 3 cards',
    foilGradient: 'linear-gradient(145deg, #6e1619 0%, #b8292c 50%, #4d0d10 100%)',
    accentColor: '#f6d186',
    emblem: 'it',
    filter: { origin: 'IT', legendBoost: 2.2 },
  },
  {
    index: 8,
    id: 'mfg_nordic',
    category: 'origin',
    unlockLevel: 3,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/mfg_nordic.webp',
    nameZh: '北欧制造原产包',
    nameEn: 'Made in Nordics Pack',
    subZh: '瑞典/芬兰产线 · 沃尔沃/萨博/极星 · 3 张',
    subEn: 'Nordic steel & EV craft · 3 cards',
    foilGradient: 'linear-gradient(145deg, #16324f 0%, #2d6291 52%, #0e2033 100%)',
    accentColor: '#f7d65c',
    emblem: 'nordic',
    filter: { origin: 'NORDIC', legendBoost: 2.0 },
  },
  {
    index: 9,
    id: 'mfg_kr_in',
    category: 'origin',
    unlockLevel: 4,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/mfg_kr_in.webp',
    nameZh: '韩印制造原产包',
    nameEn: 'Made in Korea / India Pack',
    subZh: '蔚山到浦那 · 现代/起亚/塔塔/马鲁蒂 · 3 张',
    subEn: 'Korean & Indian assembly lines · 3 cards',
    foilGradient: 'linear-gradient(145deg, #3b2a1d 0%, #7d5634 52%, #241911 100%)',
    accentColor: '#ffd480',
    emblem: 'kr_in',
    filter: { origin: 'KR_IN', legendBoost: 1.8 },
  },
  {
    index: 10,
    id: 'mfg_ru_ussr',
    category: 'origin',
    unlockLevel: 4,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/mfg_ru_ussr.webp',
    nameZh: '苏俄制造原产包',
    nameEn: 'Made in USSR / Russia Pack',
    subZh: '陶里亚蒂到高尔基 · 拉达/伏尔加/乌阿斯 · 3 张',
    subEn: 'Soviet & Russian iron · 3 cards',
    foilGradient: 'linear-gradient(145deg, #2d3832 0%, #566b5e 52%, #1e2621 100%)',
    accentColor: '#d9c598',
    emblem: 'ru_ussr',
    filter: { origin: 'RU_USSR', legendBoost: 1.8 },
  },

  // === 11..21 STREET / SERVICE REGION PACKS (11) ===
  {
    index: 11,
    id: 'street_cn',
    category: 'street',
    unlockLevel: 1,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_cn.webp',
    nameZh: '中国街头生态包',
    nameEn: 'China Street Fleet Pack',
    subZh: '本土五菱/比亚迪与合资国民车混跑 · 3 张',
    subEn: 'Real Chinese street mix · 3 cards',
    foilGradient: 'linear-gradient(145deg, #701c1c 0%, #b53a2e 50%, #421111 100%)',
    accentColor: '#ffe082',
    emblem: 'street',
    filter: { serviceRegion: 'CN', legendBoost: 1.6 },
  },
  {
    index: 12,
    id: 'street_jp',
    category: 'street',
    unlockLevel: 1,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_jp.webp',
    nameZh: '日本街头生态包',
    nameEn: 'Japan Street Fleet Pack',
    subZh: '黄牌 K-Car、混动家轿与进口左舵 · 3 张',
    subEn: 'Kei cars, hybrids & imports · 3 cards',
    foilGradient: 'linear-gradient(145deg, #22354f 0%, #446999 50%, #162336 100%)',
    accentColor: '#a8d1ff',
    emblem: 'street',
    filter: { serviceRegion: 'JP', legendBoost: 1.6 },
  },
  {
    index: 13,
    id: 'street_na',
    category: 'street',
    unlockLevel: 2,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_na.webp',
    nameZh: '北美街头生态包',
    nameEn: 'North America Street Pack',
    subZh: '皮卡、全尺寸家轿与日韩北美主力 · 3 张',
    subEn: 'Pickups, sedans & highway iron · 3 cards',
    foilGradient: 'linear-gradient(145deg, #2b3a4a 0%, #634039 50%, #1b242e 100%)',
    accentColor: '#ffd185',
    emblem: 'street',
    filter: { serviceRegion: 'NA', legendBoost: 1.6 },
  },
  {
    index: 14,
    id: 'street_eu',
    category: 'street',
    unlockLevel: 2,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_eu.webp',
    nameZh: '欧洲街头生态包',
    nameEn: 'Europe Street Pack',
    subZh: '柴油旅行车、两厢钢炮与泛欧混跑 · 3 张',
    subEn: 'Euro hatches, diesels & wagons · 3 cards',
    foilGradient: 'linear-gradient(145deg, #1b3159 0%, #345ea8 50%, #111f3b 100%)',
    accentColor: '#ffe066',
    emblem: 'street',
    filter: { serviceRegion: 'EU', legendBoost: 1.6 },
  },
  {
    index: 15,
    id: 'street_nordic',
    category: 'street',
    unlockLevel: 3,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_nordic.webp',
    nameZh: '北欧街头生态包',
    nameEn: 'Nordic Street Pack',
    subZh: '冰雪砖块沃尔沃、德系旅行与高比例纯电 · 3 张',
    subEn: 'Nordic wagons & Arctic EVs · 3 cards',
    foilGradient: 'linear-gradient(145deg, #1c3d4d 0%, #37748c 50%, #112630 100%)',
    accentColor: '#d9f5ff',
    emblem: 'street',
    filter: { serviceRegion: 'NORDIC', legendBoost: 1.6 },
  },
  {
    index: 16,
    id: 'street_me',
    category: 'street',
    unlockLevel: 4,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_me.webp',
    nameZh: '中东街头生态包',
    nameEn: 'Middle East Street Pack',
    subZh: '白漆陆巡、沙漠冲坡与少许超跑豪车 · 3 张',
    subEn: 'Desert cruisers & Gulf exotics · 3 cards',
    foilGradient: 'linear-gradient(145deg, #6e4e21 0%, #b5843c 50%, #473214 100%)',
    accentColor: '#fff0c2',
    emblem: 'street',
    filter: { serviceRegion: 'ME', legendBoost: 1.8 },
  },
  {
    index: 17,
    id: 'street_af',
    category: 'street',
    unlockLevel: 4,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_af.webp',
    nameZh: '非洲街头生态包',
    nameEn: 'Africa Street Pack',
    subZh: '海拉克斯、老标致老奔驰与中印不死鸟 · 3 张',
    subEn: 'Million-km pickups & vintage Euro · 3 cards',
    foilGradient: 'linear-gradient(145deg, #593518 0%, #995d28 50%, #38200d 100%)',
    accentColor: '#ffd98a',
    emblem: 'street',
    filter: { serviceRegion: 'AF', legendBoost: 1.5 },
  },
  {
    index: 18,
    id: 'street_la',
    category: 'street',
    unlockLevel: 4,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_la.webp',
    nameZh: '拉美街头生态包',
    nameEn: 'Latin America Street Pack',
    subZh: '甲壳虫/Gol/Uno 与哈瓦那老爷车彩蛋 · 3 张',
    subEn: 'Latin compact icons & Havana classics · 3 cards',
    foilGradient: 'linear-gradient(145deg, #1f4f42 0%, #38856f 50%, #123028 100%)',
    accentColor: '#ffe38c',
    emblem: 'street',
    filter: { serviceRegion: 'LA', legendBoost: 1.6 },
  },
  {
    index: 19,
    id: 'street_oc',
    category: 'street',
    unlockLevel: 5,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_oc.webp',
    nameZh: '大洋洲街头生态包',
    nameEn: 'Oceania Street Pack',
    subZh: '袋鼠杠越野、澳洲皮卡与日英经典 · 3 张',
    subEn: 'Outback rigs, utes & tourers · 3 cards',
    foilGradient: 'linear-gradient(145deg, #632b1c 0%, #ab4f32 50%, #3d1910 100%)',
    accentColor: '#ffe4a8',
    emblem: 'street',
    filter: { serviceRegion: 'OC', legendBoost: 1.6 },
  },
  {
    index: 20,
    id: 'street_sea',
    category: 'street',
    unlockLevel: 5,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_sea.webp',
    nameZh: '东南亚街头生态包',
    nameEn: 'Southeast Asia Street Pack',
    subZh: '日系 MPV/皮卡、韩系与国产新能源浪潮 · 3 张',
    subEn: 'Tropical hatches, vans & pickups · 3 cards',
    foilGradient: 'linear-gradient(145deg, #1b4d3e 0%, #2f8569 50%, #0f2e25 100%)',
    accentColor: '#d9ffe8',
    emblem: 'street',
    filter: { serviceRegion: 'SEA', legendBoost: 1.5 },
  },
  {
    index: 21,
    id: 'street_ca',
    category: 'street',
    unlockLevel: 5,
    cardCount: 3,
    supportsRareGrade: true,
    coverImage: 'assets/packs/street_ca.webp',
    nameZh: '中亚街头生态包',
    nameEn: 'Central Asia Street Pack',
    subZh: '白漆拉达/大宇与丝路日系老车混跑 · 3 张',
    subEn: 'Steppe Ladas, Daewoos & sedans · 3 cards',
    foilGradient: 'linear-gradient(145deg, #2d3e4f 0%, #52708c 50%, #1c2733 100%)',
    accentColor: '#f5dfa6',
    emblem: 'street',
    filter: { serviceRegion: 'CA', legendBoost: 1.5 },
  },

  // === 22..28 LIMITED COLLECTOR SPECIALTY PACKS (7 · Lv 6+) ===
  {
    index: 22,
    id: 'spec_wangan',
    category: 'specialty',
    unlockLevel: 6,
    cardCount: 2,
    supportsRareGrade: true,
    coverImage: 'assets/packs/pack_special_wangan.webp',
    nameZh: 'JDM 湾岸午夜特刊',
    nameEn: 'JDM Wangan Midnight Issue',
    subZh: 'Lv 6+ 典藏特刊 · 东瀛性能名机 · 保底 SR+',
    subEn: 'Limited Collector · JDM legends · SR+',
    foilGradient: 'linear-gradient(145deg, #12182b 0%, #2a4680 48%, #701a28 100%)',
    accentColor: '#ffd478',
    emblem: 'flag',
    filter: { packTag: 'wangan', minRarity: 'SR', legendBoost: 3.0 },
  },
  {
    index: 23,
    id: 'spec_rally',
    category: 'specialty',
    unlockLevel: 6,
    cardCount: 2,
    supportsRareGrade: true,
    coverImage: 'assets/packs/pack_special_rally.webp',
    nameZh: '欧陆拉力风暴特刊',
    nameEn: 'Continental Rally Issue',
    subZh: 'Lv 6+ 典藏特刊 · B组/WRC 泥泞传奇 · 保底 SR+',
    subEn: 'Limited Collector · Rally specials · SR+',
    foilGradient: 'linear-gradient(145deg, #1d2e22 0%, #3b6347 48%, #8f3524 100%)',
    accentColor: '#ffe082',
    emblem: 'flag',
    filter: { packTag: 'rally', minRarity: 'SR', legendBoost: 3.0 },
  },
  {
    index: 24,
    id: 'spec_muscle',
    category: 'specialty',
    unlockLevel: 6,
    cardCount: 2,
    supportsRareGrade: true,
    coverImage: 'assets/packs/pack_special_muscle.webp',
    nameZh: '美式 V8 肌肉特刊',
    nameEn: 'American V8 Muscle Issue',
    subZh: 'Lv 6+ 典藏特刊 · 大排量直线猛兽 · 保底 SR+',
    subEn: 'Limited Collector · Big-block V8s · SR+',
    foilGradient: 'linear-gradient(145deg, #4f1818 0%, #992e29 48%, #212e45 100%)',
    accentColor: '#ffd478',
    emblem: 'flag',
    filter: { packTag: 'muscle', minRarity: 'SR', legendBoost: 3.0 },
  },
  {
    index: 25,
    id: 'spec_hypercar',
    category: 'specialty',
    unlockLevel: 6,
    cardCount: 2,
    supportsRareGrade: true,
    coverImage: 'assets/packs/pack_special_hypercar.webp',
    nameZh: '世纪超跑殿堂特刊',
    nameEn: 'Century Hypercar Issue',
    subZh: 'Lv 6+ 典藏特刊 · 极速旗舰与珍稀名门 · 保底 SR+',
    subEn: 'Limited Collector · Hypercars · SR+',
    foilGradient: 'linear-gradient(145deg, #6e4a12 0%, #cfa03a 48%, #2b1d07 100%)',
    accentColor: '#fff3c4',
    emblem: 'crown',
    filter: { packTag: 'hypercar', minRarity: 'SR', legendBoost: 3.5 },
  },
  {
    index: 26,
    id: 'spec_cinema',
    category: 'specialty',
    unlockLevel: 6,
    cardCount: 2,
    supportsRareGrade: true,
    coverImage: 'assets/packs/pack_special_cinema.webp',
    nameZh: '银幕名车典藏特刊',
    nameEn: 'Silver Screen Icons Issue',
    subZh: 'Lv 6+ 典藏特刊 · 电影与流行文化座驾 · 保底 SR+',
    subEn: 'Limited Collector · Cinema icons · SR+',
    foilGradient: 'linear-gradient(145deg, #291c3d 0%, #633c8c 48%, #8f2d38 100%)',
    accentColor: '#ffdf85',
    emblem: 'spark',
    filter: { packTag: 'cinema', minRarity: 'SR', legendBoost: 3.2 },
  },
  {
    index: 27,
    id: 'spec_offroad',
    category: 'specialty',
    unlockLevel: 6,
    cardCount: 2,
    supportsRareGrade: true,
    coverImage: 'assets/packs/pack_special_offroad.webp',
    nameZh: '荒野与达喀尔特刊',
    nameEn: 'Overland & Dakar Issue',
    subZh: 'Lv 6+ 典藏特刊 · 硬派四驱与荒原战车 · 保底 SR+',
    subEn: 'Limited Collector · 4x4 & Dakar · SR+',
    foilGradient: 'linear-gradient(145deg, #3b2d1b 0%, #7d5b34 48%, #263625 100%)',
    accentColor: '#f5dfa6',
    emblem: 'flag',
    filter: { packTag: 'offroad', minRarity: 'SR', legendBoost: 3.0 },
  },
  {
    index: 28,
    id: 'spec_oddities',
    category: 'specialty',
    unlockLevel: 6,
    cardCount: 2,
    supportsRareGrade: true,
    coverImage: 'assets/packs/pack_special_oddities.webp',
    nameZh: '奇葩怪车档案特刊',
    nameEn: 'Automotive Oddities Issue',
    subZh: 'Lv 6+ 典藏特刊 · 三轮/两栖/脑洞微车 · 保底 SR+',
    subEn: 'Limited Collector · Micro & oddballs · SR+',
    foilGradient: 'linear-gradient(145deg, #1b4240 0%, #357a75 48%, #5e2d4a 100%)',
    accentColor: '#fff0bd',
    emblem: 'spark',
    filter: { packTag: 'oddities', minRarity: 'SR', legendBoost: 3.0 },
  },

  // === 29..31 MILESTONE TIER PACKS (3 · Lv 20x & Lv 50x) ===
  {
    index: 29,
    id: 'tier_ssr1',
    category: 'tier',
    unlockLevel: 20,
    cardCount: 2,
    supportsRareGrade: false,
    coverImage: 'assets/packs/pack_tier_ssr1.webp',
    nameZh: '极速试车场',
    nameEn: 'Top Gear Pack',
    subZh: '每升 20 级臻选 · 性能赛道名机 · 2 张 SSR+',
    subEn: 'Every 20 Lv Milestone · Top Gear Proving Ground · 2 SSR+ cards',
    foilGradient: 'linear-gradient(145deg, #1b3a29 0%, #3a6b4e 48%, #a6997a 100%)',
    accentColor: '#f5e1a4',
    emblem: 'flag',
    filter: { packTags: ['wangan', 'rally', 'muscle', 'hypercar'], minRarity: 'SSR', legendBoost: 1.4 },
  },
  {
    index: 30,
    id: 'tier_ssr2',
    category: 'tier',
    unlockLevel: 20,
    cardCount: 2,
    supportsRareGrade: false,
    coverImage: 'assets/packs/pack_tier_ssr2.webp',
    nameZh: '名车拍卖场',
    nameEn: 'AUCTION HOUSE',
    subZh: '每升 20 级臻选 · 传世经典拍卖专场 · 2 张 SSR+',
    subEn: 'Every 20 Lv Milestone · Classic Auction Lots · 2 SSR+ cards',
    foilGradient: 'linear-gradient(145deg, #420f1b 0%, #7d1e32 48%, #26080f 100%)',
    accentColor: '#f2d27a',
    emblem: 'crown',
    filter: { yearMax: 1999, minRarity: 'SSR', legendBoost: 1.4 },
  },
  {
    index: 31,
    id: 'tier_ur',
    category: 'tier',
    unlockLevel: 50,
    cardCount: 1,
    supportsRareGrade: false,
    coverImage: 'assets/packs/pack_tier_ur.webp',
    nameZh: '殿堂孤品包',
    nameEn: '1-OF-1 VAULT',
    subZh: '每升 50 级殿堂臻选 · 车史孤品 · 1 张必出 UR',
    subEn: 'Every 50 Lv Milestone · Hall of Fame Vault · 1 Guaranteed UR',
    foilGradient: 'linear-gradient(145deg, #5e410d 0%, #d9a738 45%, #8a5e14 75%, #2b1d05 100%)',
    accentColor: '#fff3c4',
    emblem: 'crown',
    filter: { minRarity: 'UR' },
  },
];

export const PACK_BY_ID = PACKS.reduce((acc, p) => {
  acc[p.id] = p;
  return acc;
}, {});
export const PACK_BY_INDEX = PACKS.reduce((acc, p) => {
  acc[p.index] = p;
  return acc;
}, {});

export const ORIGIN_PACK_IDS = PACKS.filter((p) => p.category === 'origin').map((p) => p.id);
export const STREET_PACK_IDS = PACKS.filter((p) => p.category === 'street').map((p) => p.id);
export const SPECIALTY_PACK_IDS = PACKS.filter((p) => p.category === 'specialty').map((p) => p.id);
export const TIER_SSR_PACK_IDS = ['tier_ssr1', 'tier_ssr2'];
export const TIER_UR_PACK_ID = 'tier_ur';
export const TIER_PACK_IDS = ['tier_ssr1', 'tier_ssr2', 'tier_ur'];
export const REGULAR_PACK_IDS = PACKS.filter(
  (p) => p.category === 'global' || p.category === 'origin' || p.category === 'street'
).map((p) => p.id);
export const SHELF_PACK_IDS = PACKS.filter(
  (p) => p.category === 'origin' || p.category === 'street'
).map((p) => p.id);
export const NICHE_STREET_PACK_IDS = ['street_me', 'street_af', 'street_la', 'street_oc', 'street_sea', 'street_ca'];

export function getPackEffectiveMinRarity(pack, grade = 'standard') {
  const baseMin = (pack && pack.filter && pack.filter.minRarity) || 'N';
  if (grade === 'rare' && pack && pack.supportsRareGrade) {
    if (pack.category === 'specialty' || baseMin === 'SR') {
      return 'SSR';
    }
    if (baseMin === 'N') {
      return 'R';
    }
  }
  return baseMin;
}

export function getUnlockedRegularPackIds(level = 1) {
  return PACKS.filter(
    (p) =>
      (p.category === 'global' || p.category === 'origin' || p.category === 'street') &&
      (p.unlockLevel || 1) <= level
  ).map((p) => p.id);
}

export function getUnlockedShelfPackIds(level = 1) {
  const unlocked = PACKS.filter(
    (p) => (p.category === 'origin' || p.category === 'street') && (p.unlockLevel || 1) <= level
  ).map((p) => p.id);
  return unlocked.length > 0 ? unlocked : ['mfg_cn', 'mfg_jp', 'street_cn', 'street_jp'];
}

/**
 * Pack stack key helpers: separate standard vs rare ('R+ Deluxe') stacks in inventory.
 * Standard stack key is bare `packId` (e.g. 'basic'); rare stack key is `${packId}::rare`.
 */
export function makePackStackKey(packId, grade = 'standard') {
  const pack = PACK_BY_ID[packId] || PACK_BY_ID.basic;
  const effectiveGrade = grade === 'rare' && pack.supportsRareGrade ? 'rare' : 'standard';
  return effectiveGrade === 'rare' ? `${pack.id}::rare` : pack.id;
}

export function parsePackStackKey(key) {
  if (!key || typeof key !== 'string') {
    return { packId: 'basic', grade: 'standard', stackKey: 'basic' };
  }
  const isRare = key.endsWith('::rare');
  const rawId = isRare ? key.slice(0, -6) : key;
  const packId = PACK_BY_ID[rawId] ? rawId : LEGACY_PACK_ID_MAP[rawId] || 'basic';
  const pack = PACK_BY_ID[packId] || PACK_BY_ID.basic;
  const grade = isRare && pack.supportsRareGrade ? 'rare' : 'standard';
  return {
    packId,
    grade,
    stackKey: makePackStackKey(packId, grade),
  };
}

// Phase 1 -> Phase 2 Pack Migration Mapping
export const LEGACY_PACK_ID_MAP = {
  basic: 'basic',
  golden_legends: 'spec_hypercar',
  jdm_90s: 'spec_wangan',
  italian_stallion: 'mfg_it',
  german_autobahn: 'mfg_de',
  american_muscle: 'spec_muscle',
  brass_antique: 'spec_cinema',
  chinese_rise: 'mfg_cn',
  soviet_iron: 'mfg_ru_ussr',
  british_heritage: 'mfg_uk',
  french_avantgarde: 'mfg_fr',
  motorsport_lemans: 'spec_rally',
  kei_micro: 'spec_oddities',
  rare_barnfind: 'spec_offroad',
};

export const LEGACY_PACK_INDEX_TO_ID = [
  'basic',
  'golden_legends',
  'jdm_90s',
  'italian_stallion',
  'german_autobahn',
  'american_muscle',
  'brass_antique',
  'chinese_rise',
  'soviet_iron',
  'british_heritage',
  'french_avantgarde',
  'motorsport_lemans',
  'kei_micro',
  'rare_barnfind',
];
