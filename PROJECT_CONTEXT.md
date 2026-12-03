# 30亿分之一：人类汽车史 (`Cars // 3B`) — 项目总文档

> 本文件面向后续新会话的 Agent 与开发者，用于快速对齐项目架构、目录职责、关键不变量与验收流程，防止跨阶段迭代“失忆”。

---

## 1. 项目概览与当前阶段

- **项目定位**：纯浏览器端、零构建（Native ES Modules + Vanilla JS/CSS + Canvas/SVG）复古汽车杂志风收集游戏。玩家抽取 1886–2026 年人类累计生产的约 30 亿辆汽车，查看双地理服役档案、30 亿历史排名、六维雷达图与机械词条。
- **阶段进度**：
  - **阶段 1（已完成）**：复古印刷杂志风 UI、1886–2026 30 亿产量曲线、确定性 PRNG、60-bit 离线分享码（v1）、Canvas 车体与海报导出、LocalStorage 存档与中英双语。
  - **阶段 2（已完成）**：解耦「10 大制造产地 `ORIGINS`」与「11 大道路使用地 `SERVICE_REGIONS`」、10 分片 JSON 车型库异步加载（268 款）、防单一神车霸屏抽卡算法、29 种卡包 + 「精装 R+」稀有修饰器、展厅 4 槽位（含 Lv 6+ 特刊专柜）、奖杯赠包、v2 分享码及 v1→v2 无损迁移。
  - **阶段 3（待接入接口已就绪）**：外部脚本直接替换/扩充 `src/data/models/*.json` 至 1,800+ 车型，并放入 `assets/cars/{id}.webp` 与 `assets/packs/{packId}.webp`，最后将 `src/data/models/manifest.json` 中 `"assetsEnabled": true` 即可启用实图覆盖。

---

## 2. 项目目录树与模块职责

```text
Cars/
├── index.html                      # 单页入口、Masthead/HUD、底部 Dock、抽屉与弹窗容器
├── PROJECT_CONTEXT.md              # 本总文档（架构与防踩坑指南）
├── src/
│   ├── main.js                     # 启动入口 (await loadModels() -> loadState())、全局状态编排、?selftest=1 自动化校验
│   ├── data/
│   │   ├── eras.js                 # 6 大历史时代 (1886–2026) 与杂志配色盘 (ERAS, getEraByYear)
│   │   ├── regions.js              # 双地理维度：ORIGINS(10产地+exportWeights) & SERVICE_REGIONS(11使用地+originMix+localFavorites)
│   │   ├── models.js               # 分片异步加载器 (loadModels)、BODY_STYLE_FALLBACK_MAP 与 resolveCanvasBodyType
│   │   ├── models/
│   │   │   ├── manifest.json       # 分片索引与 assetsEnabled 开关 (false 时不请求 WebP，零 404)
│   │   │   ├── cn.json (25)        # 中国制造分片
│   │   │   ├── jp.json (44)        # 日本制造分片
│   │   │   ├── de.json (33)        # 德国制造分片
│   │   │   ├── us.json (35)        # 美国制造分片
│   │   │   ├── uk.json (23)        # 英国制造分片
│   │   │   ├── fr.json (24)        # 法国制造分片
│   │   │   ├── it.json (22)        # 意大利制造分片
│   │   │   ├── nordic.json (21)    # 北欧制造分片 (瑞典/芬兰)
│   │   │   ├── kr_in.json (22)     # 韩印制造分片 (现代/起亚/大宇/塔塔/马恒达/马鲁蒂)
│   │   │   └── ru_ussr.json (19)   # 苏俄制造分片 (拉达/伏尔加/乌阿斯/莫斯科人/ZAZ)
│   │   ├── legends.js              # 36 款历史传奇名车 (SSR/UR，index 1..36 对应分享码 legendIndex)
│   │   ├── packs.js                # 29 种卡包 (1 全球 + 10 制造 + 11 街头 + 7 特刊)、堆叠键工具与 v1 旧包映射
│   │   ├── traits.js               # 99 条机械/车况/地区文化/特刊词条 (含 serviceRegions/origins/packTags 倾向)
│   │   └── trophies.js             # 27 条多阶奖杯赛道 (含地区与主题收集满阶赠送 7 大典藏特刊)
│   ├── engine/
│   │   ├── prng.js                 # Mulberry32 确定性 PRNG 与 FNV-1a 字符串哈希
│   │   ├── productionCurve.js      # 1886–2026 年 3,000,000,000 辆真实产量曲线与序列号采样
│   │   ├── rankMath.js             # Lv 成长掉率、minRarity 归零重归一化 (精装 R+ 0% N)、正态 30 亿排名
│   │   ├── shareCode.js            # 60-bit Crockford Base32 分享码 (v2 含 gradeBit+5-bit packIndex；兼容 v1 解码)
│   │   ├── generator.js            # 抽卡核心：防霸屏权重、双地理决定、Trim 裂变、寿命/气候折损、词条与故事生成
│   │   └── storage.js              # LocalStorage (cars3b_save_v1) 读写、v1→v2 存档迁移、升级必送 R+ 精装包
│   ├── render/
│   │   ├── dioramaCanvas.js        # 高 DPR Canvas 车体(16轮廓+回退映射)与 11 区天际线渲染
│   │   ├── exportImage.js          # 760×1080 复古杂志封面 PNG 海报导出 (含双地理铭牌与条形码)
│   │   ├── fxCanvas.js             # 开包/升级全屏粒子特效 Canvas
│   │   └── radarSvg.js             # 交互式六维性能雷达图 SVG
│   ├── ui/
│   │   ├── stageView.js            # 首页杂志封面舞台：撕封口动画、精装 R+/特刊角标、十连总览、卡包托盘
│   │   ├── motionFx.js             # 开包/领包动效编排：稀有度闪屏、震动、飞包入栏、R+暴击横幅
│   │   ├── cardView.js             # 规格检定大卡 (双地理铭牌/雷达/词条) 与车库懒加载缩略卡
│   │   ├── collectionView.js       # 车库 (时代/产地/使用地/稀有度多维筛选) + 36 传奇图鉴
│   │   ├── marketView.js           # 展厅：5 分钟补给(8% R+ 暴击) + 15 分钟 4 槽轮换(第4槽 Lv6+ 特刊专柜)
│   │   ├── trophiesView.js         # 奖杯列表与特刊赠包提示标签
│   │   ├── modals.js               # 掉率表(含标准 vs R+)、升级礼遇、宝箱、排名、分享与礼物兑换弹窗
│   │   └── drawer.js               # 目录侧滑抽屉：中英切换、统计、礼物入口、存档导入导出/重置
│   └── i18n/
│       ├── index.js                # 翻译器 createTranslator(getLang)
│       ├── zh.js                   # 简体中文完整词库
│       └── en.js                   # 英文完整词库
└── styles/
    ├── tokens.css                  # 印刷杂志设计变量 (--paper, --ink, --red, --cobalt, --gold-a/b, 0px 圆角)
    ├── layout.css                  # 杂志页壳、Masthead、Dock、展厅 4 槽位、暴击 Toast、响应式样式
    ├── pack.css                    # 铝箔卡包、撕拉封口、精装 R+ 烫金扫光、LIMITED 斜纹与卡包托盘
    └── card.css                    # 规格检定表、双地理铭牌 (.geo-plate)、雷达、词条贴纸与网格小卡
```

---

## 3. 核心架构与防踩坑约束

1. **启动与异步加载顺序**
   - `src/main.js` 必须先执行 `await loadModels()`，等待 `manifest.json` 与 10 个分片 JSON 全部加载完成后，再执行 `loadState()`（否则 `hydrateCards()` 还原旧存档或离线分享码时找不到 `MODELS`）。
   - 未通过 HTTP 服务直接用 `file://` 打开会导致 `fetch` 失败，开发与测试务必通过本地静态服务器访问。
2. **双地理体系与旧码兼容**
   - `origin`（10 制造产地）与 `serviceRegion`（11 使用地）彻底解耦；`regions.js` 提供 `normalizeOriginCode` 将旧代码 `SE→NORDIC`、`KR→KR_IN`、`SU→RU_USSR`，卡片对象同时保留 `country` 别名以兼容旧逻辑。
   - **制造包**：锁定 `origin`，按 `exportWeights` 随机分配 `serviceRegion`。
   - **街头包**：锁定 `serviceRegion`，按该区 `originMix` + `localFavorites` 全库抽取。
   - **全球随机包 (`basic`)**：先按 `globalShare` 抽 `serviceRegion`，再按该区街车生态抽取。
   - **典藏特刊包**：按 `packTags` 抽取，且不叠加 `rare` 修饰。
3. **阶段 3 扩容与 WebP 图库接口**
   - 车型 JSON 标准字段：`id, make, nameZh, nameEn, origin, factoryZh, factoryEn, yearMin, yearMax, bodyType, bodyStyle, engineZh, engineEn, fuel, weight(1–100), baseLife, avgKmPerYear, baseStats[6], statsBias[6], colors[], trims[], packTags[], image`。
   - 阶段 3 新增细分 `bodyStyle` 若超出 16 种既有 Canvas 轮廓，通过 `BODY_STYLE_FALLBACK_MAP` 回退绘制，不会报错。
   - **防 404 原则**：仅当真实 WebP 文件就位后才将 `manifest.json` 的 `assetsEnabled` 设为 `true`；为 `false` 时 `cardView.js` 不发起任何图片请求。
4. **防霸屏抽卡算法（`generator.js`）**
   - 权重公式结合 `Math.pow(model.weight, 0.6)` 次线性平滑、`originMix` 组内归一化（确保分片扩充到 1,800+ 款后不会因某产地条目数多而稀释/垄断他国保有比例）以及 `localFavorites`。
   - 池内数量 ≥ 15 时调用 `applyProbabilityCap(..., 0.07)`，单款车型理论概率封顶 7%；多张卡连抽/十连抽通过 `excludeIds` 重摇避免同包出重复车型。
5. **卡包堆叠、精装 R+ 与控量规则**
   - `packInventory` 使用 `makePackStackKey(packId, grade)` 区分普通包（`basic`）与精装版（`basic::rare`），在托盘分开堆叠。
   - 精装版（`grade === 'rare'`）触发 `getDropRates(lv, { minRarity: 'R' })`：**0% 出 N 卡**，SR/SSR/UR 概率按原比例放大约 4–5 倍。
   - 控量阀门：5 分钟补给**永不出特刊**（8% 暴击升级为 `basic::rare ×5`）；展厅 15 分钟轮换仅 4 槽位，前 3 槽各自 12% 概率升级 `rare`，**第 4 槽为特刊专柜**（Lv 6+ 解锁后仅 15% 概率刷出 1 种特刊，其余 85% 显示冷门街头包或本期售罄）。每次升级固定赠送 1 包已解锁常规池的 `rare` 精装包。
6. **分享码与存档迁移**
   - **v2 分享码（默认）**：`version(4)=2 | gradeBit(1) | packIndex(5, 0..28) | rarityIndex(3) | legendIndex(7) | seed(32) | crc8(8)`。
   - **v1 兼容**：`decodeShareCode` 与 `migrateState`（存于 `cars3b_save_v1`，版本号 `version: 2`）完整支持 v1 码及旧 `packId` 迁移与字段自动补全。
7. **UI 视觉硬约束**
   - 严格保持复古汽车杂志风格：暖新闻纸底色（`--paper`）、`0px` 直角、实黑边框、硬偏移投影（`--shadow-hard`）、红/蓝/金印章、精装版烫金扫光及双地理铭牌，全部文案接入 `src/i18n/zh.js` 与 `en.js`。

---

## 4. 本地运行与验收指南

1. **启动本地静态服务器**（必须在项目根目录执行，不可直接打开 `file://`）：
   ```powershell
   python -m http.server 8765
   ```
2. **自动化自检接口**：访问 `http://localhost:8765/?selftest=1`，等待页面左上角生成 `#selfTestResult` JSON，确认：
   - `"allPassed": true`、`serialOutOfBounds: 0`、`shareMismatch: 0`、`migrationPass: true`。
   - `rareGradeTest.counts.N === 0`（500 次精装抽取 0 张 N 卡）。
   - `allPacksTest`：`packsTested: 29`、`emptyPools: 0`、`packErrors: 0`。
   - `antiMonocultureTest`：`maxSharePass: true`（`basic`、`street_na`、`street_eu`、`street_af` 单车最高占比均 ≤ 10%）且 `distinctRegionalTop3: true`。
3. **人工 / 浏览器端到端验收**：
   - 确认控制台 `0` 报错，Network 中 `manifest.json` 及 10 个 `src/data/models/*.json` 均返回 HTTP `200`。
   - 分别在桌面端（`1280×800`）与移动端（`390×844`）检查首页开包、双地理铭牌、车库双地理筛选、奖杯赠包、展厅 4 槽位及中英切换，确保 `scrollWidth <= innerWidth` 无横向溢出。

---

## 5. 性能优化与静态部署约定

- **运行时轻量优化（不改游戏逻辑）**：
  - `src/engine/generator.js` 对只读模型池按 `MODELS.length` 进行记忆化缓存（`availableRaritiesCache`、`streetPoolCache`、`packPoolCache`）。
  - `src/main.js` 预建 `LEGEND_BY_ID_OR_SPRITE` 索引、`handleOpenPack` 期间异步预加载即将展示的车型/时代背景 WebP，并在页面不可见时暂停 30s HUD 轮询；`assetManifestTest` 校验 `CAR_SET.size >= 224`。
  - `src/ui/cardView.js`、`src/ui/stageView.js`、`src/ui/collectionView.js`、`src/render/fxCanvas.js` 与 `styles/card.css` 采用 `requestAnimationFrame` 合批、`DocumentFragment` / 48 卡分片渐进挂载、`content-visibility: auto` 与 `index.html` 启动预加载（含内联 SVG favicon）。
- **静态资源瘦身**：`src/data/models/*.json` 与 `src/data/assetManifest.json` 已无损压缩（去除缩进空白）；`public/assets/*.webp` 在保持原尺寸与 Alpha 通道的前提下按无损视觉阈值重编码。
- **GitHub 与 Pages 部署**：
  - `.gitignore` 排除本地 `raw/` 原图目录、`scripts/wikidata_raw.json`、`scripts/existing_metadata_cache.json` 及 `__pycache__/`；`.gitattributes` 统一 LF 与二进制标记。
  - **Cloudflare Pages** 使用根目录 `_headers`，**EdgeOne Pages** 使用根目录 `edgeone.json`；两者均采用零构建部署（Build command 留空，Output directory 设为 `.`），详见 `README.md`。
