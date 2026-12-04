# 30亿分之一：人类汽车史 (`Cars // 3B`) — 项目总文档

> 本文件面向后续新会话的 Agent 与开发者，用于快速对齐项目架构、目录职责、关键不变量与验收流程，防止跨阶段迭代"失忆"。
>
> **最后核对：2026-12-04** — 对应本地 commit `17ddba9`（`main`）与线上部署 <https://www.carsin3b.com/>。文中所有数量、概率、字段名均以该版本实测为准，验证记录见 §4.3 与 §7。

---

## 1. 项目概览与当前阶段

- **项目定位**：纯浏览器端、零构建（Native ES Modules + Vanilla JS/CSS + Canvas/SVG）复古汽车杂志风收集游戏。玩家抽取 1886–2026 年人类累计生产的约 30 亿辆汽车，查看双地理服役档案、30 亿历史排名、六维雷达图与机械词条。
- **当前阶段：阶段 3 主体已完成，阶段 4 待启动。**

| 阶段 | 状态 | 内容 |
|---|---|---|
| 阶段 1 | ✅ 已完成 | 复古印刷杂志风 UI、1886–2026 30 亿产量曲线、确定性 PRNG、60-bit 离线分享码（v1）、Canvas 车体与海报导出、LocalStorage 存档与中英双语 |
| 阶段 2 | ✅ 已完成 | 双地理体系（10 产地 / 11 使用地）、10 分片异步车型库、防单一神车霸屏抽卡算法、卡包与「精装 R+」稀有修饰器、展厅槽位、奖杯赠包、v2 分享码及 v1→v2 无损迁移 |
| 阶段 3 | ✅ 主体完成 | 车型库扩容到 **1,801 款 / 8,414 配饰**；卡包扩到 **32 种**（新增 3 种里程碑包 tier_ssr1 / tier_ssr2 / tier_ur）；**224 张实车 WebP + 64 张剪影 + 32 张卡包封面 + 6 张时代背景** 的零 404 图库；`assetsEnabled` 开关；线上部署至 <https://www.carsin3b.com/> |
| 阶段 4 | 🔄 进行中 | ✅ 传奇图鉴发现机制重做（精确身份匹配 + 传奇可直接抽到，36 款全部可达）；✅ `assetsEnabled` 变成真开关（低带宽模式零图片请求）；✅ Python 校验覆盖全部 32 包；✅ 过期注释清理；⬜ 补齐 150 款实车图 |

---

## 2. 目录树与模块职责

```text
Cars/
├── index.html                      # 单页入口、Masthead/HUD、底部 Dock、抽屉与弹窗容器 (82 行)
├── PROJECT_CONTEXT.md              # 本总文档（架构与防踩坑指南）
├── README.md                       # 对外说明（部署方式 + 目录导览）
├── _headers                        # Cloudflare Pages 响应头与缓存规则
├── edgeone.json                    # EdgeOne Pages 部署配置
├── public/assets/                  # 静态资源（零 404 的实际来源）
│   ├── cars/        (224 个 webp)   # 实车图
│   ├── silhouettes/ ( 64 个 webp)   # 剪影 / 模板回退图
│   ├── packs/       ( 32 个 webp)   # 卡包封面
│   └── bgs/         (  6 个 webp)   # 6 个时代天际线背景
├── src/
│   ├── main.js                     # 启动入口 (await loadModels() → loadState())、全局状态编排、?selftest=1 自动化校验 (1101 行)
│   ├── data/
│   │   ├── eras.js                 # 6 大历史时代 (1886–2026) 与杂志配色盘 (ERAS, getEraByYear)
│   │   ├── regions.js              # 双地理维度：ORIGINS(10 产地 + exportWeights) & SERVICE_REGIONS(11 使用地 + originMix + localFavorites)
│   │   ├── models.js               # 分片异步加载器 (loadModels)、BODY_STYLE_FALLBACK_MAP 与 resolveCanvasBodyType
│   │   ├── models/
│   │   │   ├── manifest.json       # 分片索引与 assetsEnabled 开关 (schemaVersion 3, assetsEnabled: true)
│   │   │   ├── jp.json     (370)    # 日本制造分片
│   │   │   ├── us.json     (284)    # 美国制造分片
│   │   │   ├── cn.json     (261)    # 中国制造分片
│   │   │   ├── de.json     (221)    # 德国制造分片
│   │   │   ├── kr_in.json  (134)    # 韩印制造分片 (现代/起亚/大宇/塔塔/马恒达/马鲁蒂)
│   │   │   ├── uk.json     (126)    # 英国制造分片
│   │   │   ├── it.json     (117)    # 意大利制造分片
│   │   │   ├── fr.json     (115)    # 法国制造分片
│   │   │   ├── ru_ussr.json ( 91)   # 苏俄制造分片 (拉达/伏尔加/乌阿斯/莫斯科人/ZAZ)
│   │   │   └── nordic.json ( 82)    # 北欧制造分片 (瑞典/芬兰)
│   │   ├── assetManifest.json      # 零 404 资源登记表 (cars 224 / silhouettes 64 / packs 32 / bgs 6)
│   │   ├── assets.js               # 资源注册表加载 + resolveCarAsset / resolveEraBackground / resolvePackAsset
│   │   ├── legends.js              # 36 款历史传奇名车 (SSR/UR，index 1..36 对应分享码 legendIndex)
│   │   ├── packs.js                # 32 种卡包 (index 0..31)、堆叠键工具与 v1 旧包映射
│   │   ├── traits.js               # 99 条机械/车况/地区文化/特刊词条 (含 serviceRegions/origins/packTags 倾向)
│   │   └── trophies.js             # 27 条多阶奖杯赛道 (满阶赠 7 大典藏特刊)
│   ├── engine/
│   │   ├── prng.js                 # Mulberry32 确定性 PRNG 与 FNV-1a 字符串哈希
│   │   ├── productionCurve.js      # 1886–2026 年 3,000,000,000 辆真实产量曲线与序列号采样
│   │   ├── rankMath.js             # Lv 成长掉率、minRarity 归零重归一化、正态 30 亿排名、expForLevel
│   │   ├── shareCode.js            # 60-bit Crockford Base32 分享码 (v2 含 gradeBit + 5-bit packIndex；兼容 v1 解码)
│   │   ├── generator.js            # 抽卡核心：两级 gacha、防霸屏权重、双地理决定、Trim 裂变、寿命/气候折损、词条与故事生成
│   │   └── storage.js              # LocalStorage (cars3b_save_v1) 读写、v1→v2 存档迁移、升级必送 R+ 精装包
│   ├── render/
│   │   ├── dioramaCanvas.js        # 高 DPR Canvas 车体(16 轮廓 + 回退映射)与 11 区天际线渲染
│   │   ├── exportImage.js          # 760×1080 复古杂志封面 PNG 海报导出 (含双地理铭牌与条形码)
│   │   ├── fxCanvas.js             # 开包/升级全屏粒子特效 Canvas
│   │   └── radarSvg.js             # 交互式六维性能雷达图 SVG
│   ├── ui/
│   │   ├── stageView.js            # 首页杂志封面舞台：撕封口动画、精装 R+/特刊角标、十连总览、卡包托盘
│   │   ├── motionFx.js             # 开包/领包动效编排：稀有度闪屏、震动、飞包入栏、R+暴击横幅
│   │   ├── cardView.js             # 规格检定大卡 (双地理铭牌/雷达/词条) 与车库懒加载缩略卡
│   │   ├── collectionView.js       # 车库 (时代/产地/使用地/稀有度多维筛选) + 36 传奇图鉴
│   │   ├── marketView.js           # 展厅：5 分钟补给(8% R+ 暴击) + 10 分钟 4 槽轮换(第 4 槽特刊专柜)
│   │   ├── trophiesView.js         # 奖杯列表与特刊赠包提示标签
│   │   ├── modals.js               # 掉率表(含标准 vs R+)、升级礼遇、宝箱、排名、分享与礼物兑换弹窗
│   │   └── drawer.js               # 目录侧滑抽屉：中英切换、统计、礼物入口、存档导入导出/重置
│   ├── audio/sfx.js                # Web Audio 程序化音效（无音频文件，零资源请求）
│   └── i18n/
│       ├── index.js                # 翻译器 createTranslator(getLang)
│       ├── zh.js                   # 简体中文完整词库 (214 条路径)
│       └── en.js                   # 英文完整词库 (214 条路径)
├── styles/
│   ├── tokens.css                  # 印刷杂志设计变量 (--paper, --ink, --red, --cobalt, --gold-a/b, 0px 圆角)
│   ├── layout.css                  # 杂志页壳、Masthead、Dock、展厅 4 槽位、暴击 Toast、响应式样式
│   ├── pack.css                    # 铝箔卡包、撕拉封口、精装 R+ 烫金扫光、LIMITED 斜纹与卡包托盘
│   └── card.css                    # 规格检定表、双地理铭牌 (.geo-plate)、雷达、词条贴纸与网格小卡
├── scripts/                        # Python 数据/资产流水线与校验（零构建产物不入库）
│   ├── catalog_data/               # 10 个产地的车型目录源（cn/jp/de/us/uk/fr/it/nordic/kr_in/ru_ussr）
│   ├── validate_models.py          # 分片与全部 32 个卡包池校验 + assetsEnabled 双向不变量
│   ├── audit_id_consistency.py     # CSV ↔ JSON ID 一致性审计
│   ├── build_cars.py / build_master_list.py / build_packs_and_bgs.py / build_silhouettes.py
│   ├── generate_model_shards.py / sync_car_master_v2.py / fix_pack_sizes.py / keep_one_color.py
│   ├── fetch_wikidata_cars.py / top150_ssr_ur_spec.py / existing_loader.py
│   ├── car_master_list.csv         # 1,801 行车型主清单
│   └── image_todo.csv              # 150 行待补实车图清单
└── raw/                            # 原图工作区（60MB+，已 gitignore，不入库）
```

---

## 3. 核心架构与防踩坑约束

### 3.1 启动与异步加载顺序

- `src/main.js` 的 `bootstrap()` 必须先 `await Promise.all([loadModels(), loadAssetManifest()])`，再 `loadState()`。否则 `hydrateCards()` 还原旧存档或离线分享码时找不到 `MODELS`，会得到空卡。
- 未通过 HTTP 服务直接用 `file://` 打开会导致 `fetch` 失败，开发与测试务必通过本地静态服务器访问。
- 分片加载采用 **4 个并发 worker**（`workerCount = min(4, shards.length)`），失败重试 3 次，退避 250 / 600 / 1200 ms。

### 3.2 双地理体系与旧码兼容

- `origin`（10 制造产地）与 `serviceRegion`（11 道路使用地）彻底解耦；`regions.js` 的 `normalizeOriginCode` 把旧代码 `SE→NORDIC`、`KR→KR_IN`、`SU→RU_USSR`；卡片对象同时保留 `country` 别名兼容旧逻辑。
- **制造包**（`mfg_*`）：锁定 `origin`，按 `exportWeights` 随机分配 `serviceRegion`。
- **街头包**（`street_*`）：锁定 `serviceRegion`，按该区 `originMix` + `localFavorites` 全库抽取。
- **全球随机包**（`basic`）：先按 `globalShare` 抽 `serviceRegion`，再按该区街车生态抽取。
- **典藏特刊包**（`spec_*`）：按 `packTag` 抽取；精装 R+ 版把稀有度下限从 SR 提到 SSR（85/15）。
- **里程碑包**（`tier_*`）：按 `packTags` / `yearMax` / `minRarity` 过滤，权重指数压到 0.25。

### 3.3 两级抽卡与防霸屏算法（`generator.js`）

> **前置分支**：`rollCardRecipe` 会先以 **1%** 概率（`LEGEND_ROLL_CHANCE`）摇一次传奇卡，命中即跳过下面两级抽取，直接产出策展传奇卡。规则见 §3.8。

1. **第一级 —— 稀有度**：`rollRarity` 按等级与 `minRarity` 取掉率表，再按该包池实际存在的稀有度集合（`availableRarities`）重归一化。**若池中没有高稀有度，该稀有度概率归零并把余量摊回**（例：`mfg_kr_in` / `mfg_ru_ussr` 池无 SSR/UR，实测 `krInHigh=0`、`ruUr=0`）。
2. **第二级 —— 车型**：池内按 `Math.pow(model.weight, 指数)` 加权抽样。指数 **0.6**（普通）/ **0.25**（SSR、UR、tier 包，更扁平）。`originMix` 组内归一化后再合并，避免某产地条目多就霸屏。
3. **单车型概率封顶**：池内 ≥ 15 时 `applyProbabilityCap(entries, 0.07)`，迭代注水法把超出部分按比例摊给未封顶的候选（上限 8 轮）。
4. **同包去重**：多张卡连抽 / 十连抽通过 `excludeIds` 重摇（每张最多 8 次尝试）。
5. **卡片派生**：Trim 裂变（SSR/UR 优先挑高稀有度 trim）→ 年份与序列号（30 亿产量曲线）→ 寿命与气候折损（`lifeMultiplier` × 稀有度系数）→ 词条（按年份/燃料/地区过滤）→ 六维属性 → 正态 30 亿排名。
6. **性能**：`availableRaritiesCache` / `streetPoolCache` / `packPoolCache` 按 `MODELS.length` 记忆化，只读模型池变更时自动失效。

### 3.4 卡包体系（32 种，index 0..31）与稀有度改写矩阵

| index | 类别 | 数量 | id | 张数 | 解锁 | 标准版掉率 | 精装 R+ 掉率 |
|---|---|---|---|---|---|---|---|
| 0 | 全球 | 1 | `basic` | 1 | Lv1 | 等级成长基础率 | minRarity=R，**0% N** |
| 1–10 | 制造 | 10 | `mfg_cn/jp/de/us/uk/fr/it/nordic/kr_in/ru_ussr` | 3 | Lv1–4 | 同上 | 同上 |
| 11–21 | 街头 | 11 | `street_cn/jp/na/eu/nordic/me/af/la/oc/sea/ca` | 3 | Lv1–5 | 同上 | 同上 |
| 22–28 | 特刊 | 7 | `spec_wangan/rally/muscle/hypercar/cinema/offroad/oddities` | 2 | Lv6 | **SR 60% / SSR 33% / UR 7%** | minRarity=SSR，**SSR 85% / UR 15%** |
| 29–30 | 里程碑 | 2 | `tier_ssr1`（极速试车场）/ `tier_ssr2`（名车拍卖场） | 3 | Lv20 | **SSR 85% / UR 15%** | 不支持 |
| 31 | 里程碑 | 1 | `tier_ur`（殿堂孤品包） | 1 | Lv50 | **UR 100%** | 不支持 |

- **基础率**（Lv1）：N 69% / R 23% / SR 6.2% / SSR 1.6% / UR 0.2%。每升 1 级：UR +0.00025、SSR +0.0008、SR +0.0022、R +0.0025（**最多计到 60 级**），N = 1 − 其余且下限 0.05。
- **精装 R+（`grade === 'rare'`）**：`packInventory` 用 `makePackStackKey(packId, grade)` 区分普通包（`basic`）与精装版（`basic::rare`），在托盘分开堆叠。`getPackEffectiveMinRarity` 决定改写后的下限：普通包 → `R`（0% N），特刊包 → `SSR`（85/15）。
- **控量阀门**：5 分钟补给**永不出特刊**（8% 暴击升级为 `basic::rare ×5`）；展厅 4 槽位中前 3 槽各自 12% 概率升级 `rare`；**第 4 槽是特刊专柜**（Lv 6+ 解锁）：5% 概率出 Tier SSR+ 包、50% 概率出特刊包（其中 18% 为 R+），其余为冷门街头包或本期售罄。**每次升级固定赠送 1 包已解锁常规池的 `rare` 精装包**（50% `basic` / 50% 已解锁池随机）。

### 3.5 分享码与存档迁移

- **v2 分享码（默认）**，60-bit Crockford Base32，显示格式 `3BC-XXXX-XXXX-XXXX`：
  `version(4)=2 | gradeBit(1: 0=standard, 1=rare) | packIndex(5: 0..31) | rarityIndex(3) | legendIndex(7) | seed(32) | crc8(8)`
- **v1 兼容**：`version(4)=1 | packIndex(6) | rarityIndex(3) | legendIndex(7) | seed(32) | crc8(8)`；`decodeShareCode` 与 `migrateState` 完整支持 v1 码及旧 `packId` 迁移（`LEGACY_PACK_ID_MAP` / `LEGACY_PACK_INDEX_TO_ID`）。
- **存档**：LocalStorage 键 `cars3b_save_v1`，`STATE_VERSION = 2`。存**紧凑卡记录** `{ uid, shareCode, favorite, obtainedAt, isGift, origin, serviceRegion, trimZh, trimEn, packGrade }`，读回时用 `decodeShareCode → buildCard` 完整重建。`migrateState` 负责 v1→v2 字段补全、旧包 id 映射、每日礼物计数按 UTC 日重置、Lv≥2 自动解锁展厅。

### 3.6 等级与奖励

- `expForLevel()` **恒返回 12**（与等级无关）。经验来自稀有度：`RARITY_EXP = { N:1, R:2, SR:4, SSR:10, UR:25 }`，外加奖杯经验。
- 每次升级：**+1 宝箱**、**+1 精装 R+ 包**（50% `basic` / 50% 已解锁常规池随机）。
- **里程碑赠包**：每满 20 级 → `tier_ssr1` 或 `tier_ssr2`（随机）；每满 50 级 → `tier_ur`。实测：Lv20 → tier_ssr1，Lv40 → tier_ssr1，Lv50 → tier_ur，Lv100 → tier_ssr1 + tier_ur。
- 奖杯：27 条赛道，满阶可赠 7 种典藏特刊（`spec_hypercar` / `spec_wangan` / `spec_muscle` / `spec_rally` / `spec_offroad` / `spec_cinema` / `spec_oddities`）。

### 3.7 资源加载与「零 404」的真实机制

- `src/data/assetManifest.json` 是**唯一的资源真相表**（cars 224 / silhouettes 64 / packs 32 / bgs 6）。`assets.js` 启动时加载并填入 `CAR_SET` / `SIL_SET` / `PACK_SET` / `BG_SET`，加载失败会优雅降级为 Canvas/CSS 回退。
- **车型 → 图片解析顺序**（`resolveCarAsset`）：`sprite_id ∈ CAR_SET` → `cars/{sprite_id}.webp`；否则 `sprite_id ∈ SIL_SET` → `silhouettes/{sprite_id}.webp`；否则 `fallback_tpl ∈ SIL_SET` → 剪影回退；再不行返回 `null`（走 Canvas 立体场景）。
- **实测覆盖率（1,801 款全部命中，0 个 unresolved）**：真实车图 **348** 款 / 剪影 **1,424** 款 / 剪影回退 **29** 款；被引用的 webp 文件 **0 个缺失**，磁盘上 **0 个孤儿文件**。
- ✅ **`assetsEnabled` 是真开关**（阶段 4 接入）：`src/data/assets.js` 导出 `isArtworkEnabled()`，读取 `MODEL_MANIFEST.assetsEnabled`（来自 `src/data/models/manifest.json`，当前为 `true`）。
  - **开启（true，现网默认）**：卡面请求实车/剪影 WebP + 时代背景 WebP，行为与接入前完全一致。
  - **关闭（false，低带宽/离线模式）**：`cardView.js` 不发起任何图片请求，改用 Canvas 立体场景 + CSS 场景渲染；`main.js` 的开包预热与 `exportImage.js` 的海报导出同样跳过图片。**卡包封面属于界面元素，不受此开关约束。**
  - 解析器（`resolveCarAsset` / `resolveEraBackground`）保持纯粹，开关只作用在**请求点**，因此自检套件仍能校验资源登记表本身。
  - 实测：开启时 2 张场景图 / 0 canvas，关闭时 0 张图片请求 / 1 个 canvas。
  - `scripts/validate_models.py` 现在做**双向不变量**校验：资源确实在磁盘上时 `assetsEnabled` 必须为 `true`，缺文件时必须为 `false`。

### 3.8 传奇图鉴：发现机制与获取途径

- `legends.js` 存 36 款传奇（11 UR + 25 SSR），`index` 1..36 直接对应分享码 `legendIndex` 字段。
- **每张卡都带 `legendId`**（由 `buildCard` 统一计算，是发现逻辑的唯一真相源）：
  - **传奇卡**（`legendIndex > 0`）：`id` 与 `legendId` 均为传奇 id；稀有度取传奇稀有度（SSR/UR），属性、文案、词条、排名全部用传奇的策展数据（如奔驰一号的 heritage 排名 1、`serialOverride`）。
  - **普通车型卡**：`legendId` = 该车型在传奇名录中的对应条目 id；`isLegend` 仍为 false，卡面角标为「传奇名录机型」。
- **`legends.js` 的 `modelId` 字段**：32 款传奇在 1,801 车型库里有对应车型（如 `ferrari_250_gto_1962 → ferrari_250_gto`）；另外 **4 款是纯传奇条目**（库里根本没有这台车）：`bugatti_royale_1931`、`auto_union_type_c_1936`、`ford_gt40_1966`、`mazda_787b_1991` —— **只能靠抽到传奇卡获得**。
- **发现路径**：`main.js` 只认 `card.legendId`，**不再使用 sprite_id 做键**。原因：许多传奇车与普通车型共用通用剪影模板（`tpl_vintage_1930s40s` 43 款、`tpl_sedan_ev_fastback` 23 款、`tpl_coupe_gt_classic` 20 款、`tpl_lux_classic` 11 款、`tpl_supercar_modern` 8 款、`cus_porsche_911` / `cus_toyota_prius` 各 4 款），用 sprite 做键会误点亮几十款无关车型；而槽位先到先得又会让 `mazda_787b_1991` 永远无法点亮。
- **抽到传奇的途径**：`rollCardRecipe` 新增传奇分支，默认 **1%** 概率（`LEGEND_ROLL_CHANCE`，可按包覆盖 `legendChance`）。命中后 `rarityIndex` 直接取传奇稀有度，保证 `rarity === modelRarity`，与两级 gacha 契约一致。适用包与约束：
  - 产地包 → 只出该产地传奇；街头包 → 只出该区 `originMix` 覆盖的产地传奇；特刊包 → 只出带该 `packTag` 的传奇；里程碑包 → 受年份窗口与保底稀有度约束（`tier_ur` 只出 UR 传奇）。
  - `mfg_kr_in` 与 `mfg_ru_ussr` 没有对应传奇，这两个包**不会触发传奇分支**，随机数流与产出分布与改版前完全一致。
- **图鉴展示**：`collectionView.js` 优先展示玩家持有的传奇卡（其 `id` 即传奇 id），未持有时用 `buildCard({ legendIndex })` 现场生成策展预览卡。

### 3.9 UI 视觉硬约束

- 严格保持复古汽车杂志风格：暖新闻纸底色（`--paper`）、`0px` 直角、实黑边框、硬偏移投影（`--shadow-hard`）、红/蓝/金印章、精装版烫金扫光及双地理铭牌，全部文案接入 `src/i18n/zh.js` 与 `en.js`。
- 中英词库**必须保持对称**：当前各 214 条键路径，`zh.js` 与 `en.js` 键集合完全一致。

---

## 4. 本地运行与验收指南

### 4.1 启动本地静态服务器

必须在项目根目录执行，不可直接打开 `file://`：

```powershell
python -m http.server 8765
```

- 游戏地址：`http://localhost:8765/`
- 自动化自检：`http://localhost:8765/?selftest=1`（结果以 JSON 渲染在页面左上角 `#selfTestResult`）

### 4.2 自检套件的期望值（2026-12-04 实测）

| 断言 | 期望 | 实测 |
|---|---|---|
| `allPassed` | `true` | ✅ `true` |
| `modelsCount` / `packsCount` / `legendsCount` | 1801 / 32 / 36 | ✅ 1801 / 32 / 36 |
| `serialOutOfBounds` / `shareMismatch` | 0 / 0 | ✅ 0 / 0 |
| `migrationPass`（v1→v2 存档迁移） | `true` | ✅ `true` |
| `rareGradeTest`（500 次 R+ 抽取） | `counts.N === 0` | ✅ N=0，R=384 / SR=96 / SSR=17 / UR=3 |
| `allPacksTest` | `packsTested=32, emptyPools=0, packErrors=0` | ✅ 32 / 0 / 0 |
| `antiMonocultureTest` | `maxSharePass` 且 `distinctRegionalTop3` | ✅ 均 `true` |
| `assetManifestTest.allResolved` | `true`（cars 224 / sil 64 / packs 32 / bgs 6，各 unresolved=0） | ✅ `true` |
| `sfxTest.passed` | `true` | ✅ `true` |
| `specialtySRTest` | N=0、R=0，其余合计 500 | ✅ SR=302 / SSR=161 / UR=37 |
| `specialtyDeluxeSSRTest` | N/R/SR 均为 0 | ✅ SSR=434 / UR=66 |
| `tierURTest` | 50/50 全 UR，模型稀有度匹配 50，唯一 UR ≥ 10 | ✅ 50 / 50 / 27 |
| `twoStageGachaTest` | 基础率、两阶段一致性与稀有度上限全部通过 | ✅ `pass: true` |
| `milestoneLevelUpTest` | Lv20/40 → SSR+ 包，Lv50 → `tier_ur`，Lv100 → 两者兼有 | ✅ 一致 |

### 4.3 专项验证（2026-12-04 实测）

| 检查项 | 结果 |
|---|---|
| `LEGEND_BY_MODEL_ID` 映射精度 | 32 条，**0 条错配**（`mapAuditErrors = []`） |
| 共用剪影的 8 组车型是否误点亮 | **0 误判**（`wronglyMapped = []`） |
| 24,000 次真实抽取的 `legendId` 归属 | **全部精确**（`badExactCount = 0`） |
| 36 款传奇可达性 | **全部可达**（`neverReached = []`） |
| 传奇卡自洽性（`rarity === modelRarity === 传奇稀有度`） | 36/36 通过 |
| 传奇出货率（各包 20,000 抽） | basic 1.02% / mfg_jp 1.14% / street_eu 1.06% / spec_hypercar 0.93% / tier_ur 1.01% |
| 无传奇产地的包 | `mfg_kr_in`、`mfg_ru_ussr` 出货 0 —— 随机数流与产出分布不变 |
| 图鉴 UI | 「传奇图鉴 (2/36)」，锁定 34、解锁 2 渲染正确 |
| 卡面角标 | 传奇卡「历史传奇」/ 传奇名录机型普通卡「传奇名录机型」/ 无关卡无角标 |
| 真实开包交互 | 开包 → 卡面渲染 → 背景图 2 张加载 → **控制台 0 报错** → 无横向溢出 |
| **图片开关开启**（`assetsEnabled: true`） | 场景图 2 张、canvas 0 个 —— 与接入前行为完全一致 |
| **图片开关关闭**（`assetsEnabled: false`） | 场景图 **0 张**、canvas 1 个 —— 零图片请求，回退 Canvas 立体场景 |
| 解析器纯粹性 | 关闭开关时 `resolveCarAsset` / `resolveEraBackground` 仍返回 URL，自检照常校验资源登记表 |
| `validate_models.py` | 覆盖 **32 个卡包**，0 errors；`assetsEnabled` 双向不变量通过 |

### 4.4 Python 数据校验（本地，无需浏览器）

```powershell
python scripts\validate_models.py        # 分片与全部 32 个卡包池校验 + assetsEnabled 双向不变量
python scripts\audit_id_consistency.py   # CSV ↔ JSON ID 一致性
```

实测结果：`VALIDATION PASSED: 0 errors across all 10 JSON shards and 29 packs!` 与 `ID CONSISTENCY AUDIT PASSED: 0 mismatches!`。

### 4.5 人工 / 浏览器端到端验收清单

- 控制台 `0` 报错；Network 中 `manifest.json`、`assetManifest.json` 与 10 个 `src/data/models/*.json` 均返回 HTTP `200`。
- 分别在桌面端 `1280×800` 与移动端 `390×844` 检查：首页开包、双地理铭牌、车库双地理筛选、奖杯赠包、展厅 4 槽位、中英切换，确保 `scrollWidth <= innerWidth` 无横向溢出。
- 线上验证：<https://www.carsin3b.com/?selftest=1>，并抽查 `public/assets/**` 全部返回 200。

---

## 5. 部署

- **线上地址**：<https://www.carsin3b.com/>
- 两者均为**零构建部署**（Build command 留空，Output directory 设为 `.`，Root directory `/`），直接使用仓库根目录：
  - **Cloudflare Pages**：根目录 `_headers`
  - **腾讯云 EdgeOne Pages**：根目录 `edgeone.json`
- `.gitignore` 排除本地 `raw/` 原图目录、`scripts/wikidata_raw.json`、`scripts/existing_metadata_cache.json` 及 `__pycache__/`；`.gitattributes` 统一 LF 与二进制标记（`*.webp` 等按 binary 处理）。

---

## 6. 性能与静态资源约定

- `src/engine/generator.js` 对只读模型池按 `MODELS.length` 记忆化缓存（`availableRaritiesCache` / `streetPoolCache` / `packPoolCache`）。
- `src/main.js` 预建 `LEGEND_BY_ID_OR_SPRITE` 索引、开包期间异步预加载即将展示的车型/时代背景 WebP、页面不可见时暂停 30s HUD 轮询；预加载上限 250 张 URL（LRU 淘汰）。
- `src/ui/collectionView.js` 用 `DocumentFragment` + `requestAnimationFrame` **16 卡分片**渐进挂载车库；`src/ui/cardView.js` 用共享 `IntersectionObserver` 做缩略卡懒渲染；卡包托盘与展厅封面统一 `loading="lazy"` + `decoding="async"`；`stageView.js` 烫金扫光、`cardView.js` 全息反光与 `fxCanvas.js` 粒子循环均由 `requestAnimationFrame` 驱动。
- `index.html` 启动预加载 `src/main.js`、`src/data/models/manifest.json`、`src/data/assetManifest.json`，并内联 SVG favicon（零额外请求）。
- `src/data/models/*.json` 与 `src/data/assetManifest.json` 已无损压缩（去除缩进空白）；分片原始体积约 1.95 MB，Gzip-9 后约 193 KB。
- 音效全部由 Web Audio 程序化合成（`src/audio/sfx.js`），**无音频文件请求**。

---

## 7. 已知缺陷（2026-12-04 线上 + 本地复核）

| # | 问题 | 位置 | 影响 | 状态 |
|---|---|---|---|---|
| D1 | **传奇误发现**：曾用 `sprite_id` 做发现键，共用通用剪影的无关车型会点亮传奇 | `src/main.js` / `src/data/legends.js` | 已改为 `card.legendId` 精确匹配；实测 8 组共用剪影的车型中**零误判**，24,000 次抽取 `badExact = 0` | ✅ 已修复 |
| D2 | **传奇永不可达**：`mazda_787b_1991` 的 sprite 槽位被先注册的传奇占用 | 同上 | 已改为精确匹配，并新增传奇分支；实测 **36 款传奇全部可达**（`neverReached = []`） | ✅ 已修复 |
| D3 | **36 款传奇永不进入抽卡**：`rollCardRecipe` 的 `legendIndex` 恒为 0 | `src/engine/generator.js` | 已新增传奇分支（默认 1%），传奇卡稀有度/属性/文案/排名均为策展数据 | ✅ 已修复 |
| D4 | **`assetsEnabled` 曾是死开关**：被读入但无人消费，卡片无条件发图片请求 | `src/data/assets.js` / `src/ui/cardView.js` / `src/main.js` / `src/render/exportImage.js` | 已接入为真开关；关闭时零图片请求并回退 Canvas 场景，校验脚本做双向不变量 | ✅ 已修复 |
| D5 | **校验脚本只覆盖 29 包**：3 个里程碑包无自动校验 | `scripts/validate_models.py` | 已扩到 **32 包**（tier_ssr1 303 / tier_ssr2 1026 / tier_ur 36 UR），并新增 `assetsEnabled` 双向不变量 | ✅ 已修复 |
| D6 | **150 款车型仍无实车图**，退化为剪影 | `scripts/image_todo.csv` | 视觉降级（DeLorean、F40、911、GTO 等） | ⬜ 待补 |
| D7 | **展厅窗口是 10 分钟**，但代码注释写"15-min" | `src/ui/marketView.js` | 注释已改为 10 分钟，并写明第 4 槽真实概率（5% Tier SSR+ / 50% 特刊 / 其余冷门包或售罄） | ✅ 已修复 |
| D8 | **分享码注释 packIndex 写 `0..28`**，实际是 `0..31` | `src/engine/shareCode.js` | 注释已改为 `0..31` | ✅ 已修复 |
| D9 | **旧存档里可能残留历史误发现的图鉴条目**（改版前用 sprite 键点亮过） | `state.discoveredLegends` | 保留不清理——玩家已获得的图鉴条目不予回收；若需按精确口径重置，需一次性清洗存档 | ⬜ 待决策 |

---

## 8. 数据规模速查表

| 项目 | 数量 |
|---|---|
| 车型 / 配饰 | 1,801 / 8,414（平均 4.67 配饰每车型） |
| 产地分片 | 10（JP 370 / US 284 / CN 261 / DE 221 / KR_IN 134 / UK 126 / IT 117 / FR 115 / RU_USSR 91 / NORDIC 82） |
| 模型稀有度分布 | N 850 / R 470 / SR 331 / SSR 114 / UR 36 |
| 卡包 | 32（全球 1 / 产地 10 / 街头 11 / 特刊 7 / 里程碑 3） |
| 道路使用地 / 制造产地 | 11 / 10 |
| 传奇名车 / 词条 / 奖杯 | 36 / 99 / 27 |
| 传奇对应车型 | 32 款有分片对应车型（`legend.modelId`）/ 4 款纯传奇条目（仅靠传奇卡获得） |
| 静态资源 | 实车图 224 / 剪影 64 / 卡包封面 32 / 时代背景 6 |
| 车型图片覆盖 | 实车图 348 / 剪影 1,424 / 剪影回退 29 / 未解析 0 |
| 代码规模 | JS ≈ 12,700 行（31 个模块）/ CSS ≈ 3,700 行（4 个文件） |
| i18n 键路径 | zh 214 / en 214（完全对称） |