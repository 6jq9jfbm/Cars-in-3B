# 30亿分之一：人类汽车史 (`Cars // 3B`) — 项目总文档

> 本文件面向后续新会话的 Agent 与开发者，用于快速对齐项目架构、目录职责、关键不变量与验收流程，防止跨阶段迭代"失忆"。
>
> **最后核对：2026-12-08** — 对应 `main` 分支提交 `a46d051`（v0.3.2 修复 + Toy 包流水线 + 主清单入库批）。本轮变更：车型主清单 `raw/car_master_list_v2.csv` → `scripts/car_master_list_v2.csv`（入库，`raw/` 其余原图仍只留本机）；主清单与 10 个分片的 20 处 `sprite_id` 漂移已修正（分片指向专属原画，主清单原写模板），这 20 款的 `sprite_tier`/`sprite_reason` 也从「年代/外观通用模板」统一为 `top150_real`/`Top150精品实车`（与另外 150 款专属原画车一致，170 款专属原画车现已全部对齐；`sprite_tier` 仅作数据标签，前端不渲染、不影响出图）；`sync_car_master_v2.py` 改为写回压缩格式分片；`sync_sprite_ids.py` 增加主清单回写。已跑 `?selftest=1`：`allPassed: true`（1801 车 / 32 卡包 / 36 传奇，无页面报错）。线上部署为 <https://www.carsin3b.com/>。文中所有数量、概率、字段名均以当前版本实测为准。

### 0. 新会话 30 秒上手

| 想做什么 | 直接看 / 直接跑 |
|---|---|
| 了解架构与目录 | §2 目录树；`index.html` → `src/main.js`（唯一入口编排） |
| 改车型数据（`sprite_id` / 模板 / 形制名） | 改 `scripts/car_master_list_v2.csv` + 对应 `src/data/models/<origin>.json`；流程见 README「Changing Vehicle Data」。✅ 主清单**已入库**（2026-12-08 从 `raw/` 迁到 `scripts/`），全端唯一真相源；`raw/` 原图工作区仍保持 gitignore，需要出图/切图时再从作者机器拷入 |
| 改卡片角标 / 图鉴归档 | §3.10；`src/data/carArt.js` 是唯一真相源 |
| 改抽卡概率 / 卡包 | §3.3–3.6；`src/engine/rankMath.js`、`src/data/packs.js`、`src/engine/generator.js` |
| 改开包 / 首访加载体验 | §3.11；`src/main.js` 的 `ensurePreroll()`、`src/ui/stageView.js` 的 `scheduleMaskedCommit()` |
| 跑起来看效果 | `python -m http.server 8765` → <http://localhost:8765/> |
| 改完必做的校验 | `?selftest=1` 必须 `allPassed: true`；`python scripts/validate_models.py`（0 errors）；`python scripts/audit_id_consistency.py`（0 mismatches） |
| 发版前刷新缓存版本号 | `python scripts/bump_asset_version.py <version>`（例：`0.3.2`），统一给 `src/` 全部 97 处 ES 模块导入、manifest 与 `index.html` 入口打 `?v=` |
| 当前未提交改动 | 无（工作区干净）。最近一批 = `a46d051`「主清单入库」：新增 `scripts/car_master_list_v2.csv`、修正 20 处 `sprite_id` 漂移并统一其 `sprite_tier`、`scripts/sync_car_master_v2.py`（读表路径 + 压缩格式写回）、`scripts/sync_sprite_ids.py`（主清单回写）、`src/data/carArt.js` 注释、`README.md` / `PROJECT_CONTEXT.md` 文档；分片 JSON 仅 20 行 `sprite_tier` 变化 |

---

## 1. 项目概览与当前阶段

- **项目定位**：纯浏览器端、零构建（Native ES Modules + Vanilla JS/CSS + Canvas/SVG）复古汽车杂志风收集游戏。玩家抽取 1886–2026 年人类累计生产的约 30 亿辆汽车，查看双地理服役档案、30 亿历史排名、六维雷达图与机械词条。
- **当前阶段：阶段 4 收尾 —— 功能与数据侧已全部完成，仅剩“原画补齐”这一视觉增量项。**

| 阶段 | 状态 | 内容 |
|---|---|---|
| 阶段 1 | ✅ 已完成 | 复古印刷杂志风 UI、1886–2026 30 亿产量曲线、确定性 PRNG、60-bit 离线分享码（v1）、Canvas 车体与海报导出、LocalStorage 存档与中英双语 |
| 阶段 2 | ✅ 已完成 | 双地理体系（10 产地 / 11 使用地）、10 分片异步车型库、防单一神车霸屏抽卡算法、卡包与「精装 R+」稀有修饰器、展厅槽位、奖杯赠包、v2 分享码及 v1→v2 无损迁移 |
| 阶段 3 | ✅ 已完成 | 车型库扩容到 **1,801 款 / 8,414 配饰**；卡包扩到 **32 种**（新增 3 种里程碑包 tier_ssr1 / tier_ssr2 / tier_ur）；**252 张实车 WebP + 64 张剪影 + 32 张卡包封面 + 6 张时代背景** 的零 404 图库；`assetsEnabled` 开关；线上部署至 <https://www.carsin3b.com/> |
| 阶段 4 | ✅ 主体完成（仅剩原画增量） | ✅ 传奇图鉴发现机制重做（精确身份匹配 + 传奇可直接抽到，36 款全部可达）；✅ `assetsEnabled` 真开关；✅ Python 校验覆盖全部 32 包；✅ 过期注释清理；✅ **TOP150 策展实车图 150/150 全部补齐**；✅ 原画缺口盘点（见 §8、`scripts/art_gap_priority.csv`）；⬜ 按优先级补充剩余原画（不影响功能） |

### 1.1 最近一轮变更（2026-12-04 夜间）

| 变更 | 位置 | 说明 |
|---|---|---|
| 修复海报换行溢出 | `src/render/exportImage.js` | `wrapText` 改为中英混排分词 + 超宽词强制断行，中文故事夹带英文/数字不再冲出右边界 |
| 特刊包传奇概率提升 | `src/engine/generator.js` / `src/data/packs.js` | 仅对 `category === 'specialty'` 乘 `filter.legendBoost`（3.0–3.5×），传奇率 1% → 3.0–3.5%；其它包维持 1% |
| 升级奖励改为单宝箱 | `src/engine/storage.js` / `src/main.js` | 每次升级只发 1 个宝箱（不再直赠 R+ 包）；宝箱掉率 65% 标准全球 / 15% 全球稀有 / 12% 产地·街头普通均分 / 8% 产地·街头稀有均分；里程碑 tier 包不变 |
| 模型清单缓存策略 | `_headers` | `/src/data/models/*` 改为 `max-age=0, must-revalidate`，新 `manifest.json`（含 `assetsEnabled`）即时生效，仍走 ETag 304 |
| 原画缺口盘点 | `scripts/art_gap_priority.csv` | 28 款优先级清单（7 张 2x2 排版），含 P0 图鉴缺口 / P1 已规划怪车 / P2 经典 SR / P3 大单品 N |
| 出图提示词包 | `scripts/art_prompt_pack.md` / `scripts/art_prompts_copy_paste.txt` | 7 段 2x2 出图提示词 + 通用正/负面词 + 验收清单；另导出按序排列的纯文本复制版 |
| 新增 `sprite_id` 同步脚本 | `scripts/sync_sprite_ids.py` | 出图并登记资源后，把仍是 `tpl_*` 的 20 款车型 `sprite_id` 幂等指向自己的新图，避免「图白做」；**同时把同一值写回主清单 `scripts/car_master_list_v2.csv`**（2026-12-08 新增），防止主清单落后于分片 |
| 车型主清单入库 | `scripts/car_master_list_v2.csv` | 1,803 行 / 21 列，2026-12-08 从本地 `raw/` 迁入并入库（UTF-8 BOM + LF）；分片由 `sync_car_master_v2.py` 从它生成，`raw/` 其余原图仍只留本机 |
| 双动力车型拆分 | `src/data/models/cn.json` + `scripts/car_master_list{,_v2}.csv` + `scripts/catalog_data/cn.py` + `src/data/models/manifest.json` | 尊界 S800、腾势 D9 各拆成纯电 + 混动两条记录（`maextro_s800_ev` / `maextro_s800_erev`、`denza_d9_ev` / `denza_d9_dmi`），比亚迪宋 L / 海狮 07（`byd_seal_u`，纯电车型、无 DM-i 版）直接改为 `ev`；车型总数 1,801 → **1,803**、配饰 8,411 → **8,420**（注：`manifest.json` 在 c10d01e 已滞后 3 个配饰，本次按分片实测重算补齐）；`generate_model_shards.py` 增加 `erev → hybrid` 判定与 Maextro/Denza 产地覆盖，防止全量重生成把拆分 revert；`?selftest=1` 待重跑 |
| 修复清单丢剪影 | `scripts/build_packs_and_bgs.py` | `write_unified_manifest()` 增加 `silhouettes` 扫描，避免重跑时清空 64 张剪影登记 |
| 新增许可证 | `LICENSE` | 代码 GPL-3.0 / 资产与数据 CC BY-NC-SA 4.0 双许可 |

### 1.2 最近一轮变更（2026-12-05 凌晨）

| 变更 | 位置 | 说明 |
|---|---|---|
| 加入「80 年代汽车年鉴档案角标」视觉体系 | `src/data/carArt.js` / `src/ui/cardView.js` / `src/ui/collectionView.js` / `styles/card.css` | `resolveCarArt()` 按**实际加载的图片**动态判定 PLATE / SERIES / FIG. 三层，不触碰抽卡概率与核心布局；详见 §3.10 |
| 图鉴档案辅助 | `src/ui/collectionView.js` | 顶部 `独立绘本` 收录计数、`仅看独立绘本` 筛选开关、`ⓘ 编纂体例` 三分层说明浮层 |
| 首访预摇号 + 动画掩盖加载 | `src/main.js` / `src/ui/stageView.js` / `src/engine/generator.js` / `src/engine/storage.js` | 无存档时前 3 包走精选实车池并预加载；点击后展示稀有度信号再翻牌；详见 §3.11 |
| 常规池 SSR/UR 体感减半 | `src/engine/rankMath.js` / `src/engine/generator.js` | 基础率改为 `SSR 0.6%` / `UR 0.08%`，每级成长减半；`LEGEND_ROLL_CHANCE` 1% → 0.4%（特刊包 1.2%–1.4%） |
| 宝箱二级弹窗展示保底 | `src/ui/modals.js` / `src/main.js` | 0 宝箱也可点开；展示 Lv20 保底 SSR+ / Lv50 保底 UR 规则与当前等级进度 |
| 开包按钮与继续开包同位置 | `src/ui/stageView.js` / `styles/layout.css` | ~~全部收纳进底部固定 `#revealBar`~~ → **已被 §1.5 取代**：按钮回到卡包 / 卡面正下方，靠 `position: sticky` 兜底 |

### 1.3 最近一轮数据微调（2026-12-05）

| 变更 | 位置 | 说明 |
|---|---|---|
| 9 款车改用更贴合的形制模板 | `scripts/car_master_list_v2.csv` + `src/data/models/{cn,us,nordic,kr_in}.json` | `polestar_4` / `kia_ev6_gt` / `tesla_model_x` / `ford_mach_e` / `onvo_l60` / `byd_seal_u` / `avatr_11` → `tpl_suv_2010s_eu`；`ford_bronco_sport` → `tpl_offroad_boxy`；`geely_xingyue_l` → `tpl_suv_2010s_cn_kr`。两个字段 `sprite_id` 与 `fallback_tpl` 同步改写，`sprite_name_zh` 一并改成新模板显示名以保证自洽 |
| 2 条形制模板显示名微调 | 同上 + `src/data/carArt.js` | `tpl_sedan_ev_fastback` → `现代低趴流线溜背轿跑模板`；`tpl_suv_modern_ev` → `2020s 现代平顶方正SUV模板`（前端去掉「模板」二字：`现代低趴流线溜背轿跑` / `2020s 现代平顶方正SUV`） |

> 注：本次只改数据与形制名，未触碰 `generator.js` / `rankMath.js` 等引擎逻辑；`plate / series / figure` 三档分布不变（新车仍落在剪影模板，合计仍 185 / 199 / 1417）。分片 JSON 用**定点字符串替换**改写，保留 `56.0` 这类浮点字面量，避免整文件重排。

### 1.4 最近一轮变更（2026-12-05 · SSR/UR 命中演出）

| 变更 | 位置 | 说明 |
|---|---|---|
| 新增 SSR / UR 抽中全屏演出 | `src/ui/motionFx.js`（`triggerRarityShowcase` / `clearRarityShowcase`）、`styles/layout.css`、`index.html` | 抽到 SSR/UR 时覆盖全屏的复古特刊式演出：斜贴警示胶带 → 稀有度徽章砸落 → 实车档案铭牌升起 → 环形放射线 + Canvas 冲击波/星火 → 点击/空格/Esc/超时收场；详见 §3.12 |
| 十连抽稀有度聚焦 | `src/main.js` 的 `commit()` | 十连（`count > 1`）若最高稀有度为 SSR/UR，取该批次最强一张（稀有度 → 传奇 → 综合分排序）做同一套演出，并加「十连抽中最高稀有度聚焦」标 |
| 稀有度音效与粒子 | `src/audio/sfx.js`（`playShowcaseSlam`）、`src/render/fxCanvas.js`（`rarityShowcaseBurst`） | 新增重锤落地 + 金属光泽 + 和声钟鸣；Canvas 新增环形冲击波 + 星/箔/矩形粒子专用 burst（UR 额外补第二次虹彩爆发） |
| 两个 SSR 里程碑包改为 2 张 | `src/data/packs.js`（`tier_ssr1` / `tier_ssr2`） | `cardCount` 3 → **2**，中英 `subZh/subEn` 同步改成「2 张 SSR+」；`tier_ur` 仍为 1 张 |
| 保底文案同步 | `src/i18n/zh.js` / `en.js`（`modals.chestGuaranteeSsrRule`） | 「3 张 85% SSR / 15% UR」→「2 张 85% SSR / 15% UR」 |
| 弹窗互斥 | `src/ui/modals.js`（`initModals({ onOpen })`）、`src/main.js` | 任何弹窗打开即先收起演出（升级弹窗与命中同时发生时演出直接跳过，不覆盖里程碑弹窗） |
| 自检新增 | `src/main.js` 的 `rarityShowcaseTest` | 校验 `#rarityShowcase` 存在、N 卡不会触发演出、6 条新 i18n 键齐全、两个 SSR 包确为 2 张 |

### 1.5 最近一轮变更（2026-12-05 · 开包 / 继续开包按钮回到中部）

| 变更 | 位置 | 说明 |
|---|---|---|
| 操作条从「底部固定栏」改回「内容内联 + sticky」 | `src/ui/stageView.js` / `styles/layout.css` | 删掉 `#revealBar` 固定栏，`开包` / `下一张` / `继续开包` 统一由 `.stage-action-row` 内联渲染在卡包封面或卡面**正下方**（≈ 屏幕中部）；内容比视口高时才由 `position: sticky` 贴住底边，详见 §3.13 ⚠️ **位置已在 §1.7 回退到底部**，本条仅保留结构与类名信息 |
| 三处按钮位置统一 | `src/ui/stageView.js` | 卡包视图 `.open-actions-row`、翻牌视图 `.reveal-nav`、十连总览 `.batch-actions` 都用同一个 `.stage-action-row` 外观与 `[左信息 + 右按钮]` 结构，三态之间不再跳到底部 |
| 卡包视图信息瘦身 | `src/ui/stageView.js` | 操作条只留 `×库存` 与两个按钮（十连 / 开包），卡包名交给上方大标题，避免小屏挤压 |
| 清理固定栏 | `index.html` / `src/main.js` / `styles/layout.css` | 移除 `#revealBar` 节点与 `els.revealBar`、`.reveal-bar` / `:has(.reveal-bar.visible)` 等 6 条配套规则 |

### 1.6 最近一轮变更（2026-12-05 · 首屏不阻塞 + 行尾与缓存修复）

| 变更 | 位置 | 说明 |
|---|---|---|
| 首屏不再等 10 个分片 | `src/main.js` 的 `bootstrap()` / `src/ui/stageView.js` | 只 `await loadAssetManifest()`（8 KB）就渲染壳 + 卡包封面，车型分片后台加载；加载期间 `modelsReady === false`，开包按钮禁用并显示「⏳ 车型档案载入中…」；详见 §3.14 |
| 绘制接口加就绪闸门 | `src/main.js` | `handleOpenPack` / `ensurePreroll` 在 `modelsReady` 为 false 时直接返回 `null`；`initStarterSession` 在模型未就绪时跳过（避免导入存档时用空库造首访卡） |
| 卡包封面占位 | `src/ui/stageView.js` | `has-pack-art` 时仍写入 `foilGradient` 背景，慢网下先显示深色铝箔再渐变出封面图，不再是白洞 |
| 行尾彻底统一 LF | `scripts/build_packs_and_bgs.py` / `build_cars.py` / `build_master_list.py` / `validate_models.py` / `generate_model_shards.py` / `sync_sprite_ids.py` / `sync_car_master_v2.py` | 所有写文件的调用补 `newline="\n"` 或 `lineterminator="\n"`；并把工作区 11 个 CRLF 文件一次性转为 LF，`git add` 不再告警 |
| 缓存头改为可复用 | `_headers` | `/src/*` 与 `/src/data/models/*`：`max-age=0, must-revalidate` → **`max-age=300, stale-while-revalidate=86400`**；原因是 EdgeOne 对匹配 `If-None-Match` 的请求仍返回 200 全量（实测），`must-revalidate` 等于每次访问都重下 ~780 KB；详见 §10 |

> ⚠️ 缓存改为 300 秒后，**部署后最多 5 分钟内可能仍有用户跑到旧模块**；如需即时生效，部署后把这两个规则临时调回 `max-age=0`，或上线时给 `/src/` 加版本查询串。

### 1.7 最近一轮变更（2026-12-05 · 撕包面板去徽章 + 放缓演出 + 操作条回底部 + 奖杯重平衡）

| 变更 | 位置 | 说明 |
|---|---|---|
| 撕包面板：只去徽章与文案 | `src/ui/stageView.js` / `styles/pack.css` | 保留旧的「纸质面板 + 扫描条」外观，仅删除 `R/SR/SSR/UR` 徽章与「SSR 稀世名车共鸣」等 5 条 `stage.raritySignal*` 文案；面板顶部色条 + 扫描条颜色仍按稀有度变；详见 §3.15 |
| 撕包动画放缓 | `src/ui/stageView.js` / `styles/pack.css` | N 240→660ms、SR 360→900ms、SSR/UR 460→1180ms 的蓄力时长；抖动 0.16→0.24s、掀盖 0.28→0.36s、分身 0.32→0.4s、面板升起 0.28→0.4s |
| SSR / UR 演出放缓 | `src/ui/motionFx.js` / `styles/layout.css` | 自动收场 SSR 1480→**2100ms**、UR 1880→**2650ms**；粒子在 180→280ms 引爆（UR 二段 480→700ms）；徽章砸落 0.5→0.66s、铭牌升起 0.46/0.12→0.6/0.2s、胶带 0.34→0.46s、退出 0.2→0.3s |
| 操作条回到底部 | `styles/layout.css` | `.stage-action-row` 由 `sticky`（卡面下方）改为 `fixed` 贴底、压在底部导航之上；`.app-main:has(...)` 补 124/112/74px 留白；详见 §3.13 |
| 奖杯难度重平衡 | `src/data/trophies.js` | 27 条赛道仍为 27 条，总阶数 **84 → 109 阶**：大多数赛道首阶门槛上移、并追加后期阶；赠包门槛同步后移（如湾岸 15→20 辆、肌肉 12→18、拉力 15→22），`descZh/descEn` 里的数字已同步 |
| 撕裂面板配色加深 + 再慢一档 | `styles/pack.css` / `src/ui/stageView.js` | 面板顶边与扫描条改为更浓的深色渐变（R 深钴蓝、SR 暗朱红、SSR 琥珀金、UR 品红+彩虹），SSR/UR 底色加深、外发光加强；蓄力 N 660→780ms、SR 900→1030ms、SSR·UR 1180→1320ms，抖动 0.24→0.27s、掀盖 0.36→0.4s、分身 0.4→0.44s、面板升起 0.4→0.44s |
| 开局赠送调整 | `src/engine/storage.js` | `createInitialState()` 原本只给 5 个全球包；现改为 **10 个全球包 + 2 个随机「其他普通包」**（从 10 产地 + 11 街头包里不重复抽 2 种，各 1 个；特刊与里程碑包不送），由 `rollStartingPacks()` 生成 |
| 修复 `design_art` 崩溃 | `src/data/trophies.js` | `progress` 里误写成 `s.stats.design`（state 上没有 `stats`），导致第 2 次及以后开包在 `processProgression` 抛错、既不结算也不翻牌；已改回 `c.stats.design` |
| 修复卡包背后黑块 | `src/ui/stageView.js` | `has-pack-art` 分支曾写 `foil.style.background = pack.foilGradient` 做慢网占位，但封面 webp 是**透明 PNG 式**的，深色渐变整块透出来变成「卡包后面一块黑」。已删除该内联背景（`.pack-foil.has-pack-art` 保持 `background: transparent`） |

### 1.8 部署链路变更（2026-12-05 · 换宿主，卡顿解决）

| 项 | 变化 |
|---|---|
| 域名 + DNS | **Nameslink**（<https://www.nameslink.com>）— 注册商与权威解析 |
| 托管 + CDN | **Cloudflare Pages** — 零构建、边缘缓存、**HTTP/2 + Brotli** |
| 旧宿主 | ~~腾讯云 EdgeOne Makers~~ **已弃用**（边缘间歇 8–20 s TTFB、不透传 `If-None-Match`）；其 `edgeone.json` 已从仓库删除 |
| 效果 | 首屏 **32.1 s → 2.7 s**，55/55 请求 h2、49/56 br；详见 §10.4 |

### 1.9 最近一轮变更（2026-12-07 · v0.3 Concours Atelier 精装博物志 + 加载/存档修复）

| 变更 | 位置 | 说明 |
|---|---|---|
| **默认主题升级为「精装博物志（Concours Atelier）」** | `styles/tokens.css` / `styles/layout.css` / `styles/pack.css` / `styles/card.css` / `index.html` | 新增默认 `atelier` 主题（珍珠白 `#F3F5F8` / 瓷白展卡 `#FFFFFF` / 深海藏青 `#0F2135` / 香槟鎏金 `#C59B45`、3px 藏青鎏金压线、悬浮胶囊底栏、展台聚光、Bento 信息胶囊、画廊装裱框、衬线手记），并完整保留 `[data-theme="newsprint"]`（80s 复古特刊）零开销切换；`<head>` 内联防闪烁预读主题，顶栏 `#themeBtn` 与抽屉均支持切换 |
| **修复 P0 老玩家刷新存档丢失** | `src/engine/storage.js` / `src/main.js` | `bootstrap()` 改用 `loadStateShell()` 先加载壳状态（保留不可枚举 `_rawCards`，保护 `dehydrateState()` 不覆盖未水合卡片），待 `loadModels()` 完成后再调用 `hydrateStateCards()` 原地水合，并补齐 `unlockStagePackReady()` 原地解锁 |
| **修复卡包与车辆加载/裂纹/隐身 Bug** | `src/data/assets.js` / `src/data/models.js` / `src/ui/cardView.js` / `src/ui/stageView.js` / `src/ui/collectionView.js` / `src/ui/marketView.js` / `src/ui/modals.js` / `src/ui/motionFx.js` / `index.html` | 移除 `index.html` 中跨域模式不匹配的 `preload as="fetch"`；`loadAssetManifest()` 失败不锁死状态、`loadModels()` 失败重置 `loadPromise` 支持点击重试；新增统一 `bindImgWithRetry()` 并先绑监听再赋 `src`；移除 `.scene-car-img.is-pending { opacity: 0 }` 与 `.view-enter` 固定栏劫持；车库首屏 8 卡/十连改用 `eager`；卡包改为接缝安全 2D 微浮并移除额外 CSS `mask-image` 高光请求；支持分片加载期点击排队自动开包 |
| **32 卡包去白边与尺寸统一 + 新 UI 素材** | `scripts/build_packs_and_bgs.py` / `public/assets/packs/*` / `public/assets/ui/*` | `PACK_BG_THRESH` 调优至 `28` 并按 `lum < 232` 主体核心裁切对齐，清除 `pack_tier_ur .webp` 重复文件，32 个卡包内容尺寸统一至 `513–515 × 800`；新增博物志展台背景 `atelier_gallery_bg.webp` 与典藏礼盒 `atelier_chest_case.webp` |
| **交互与性能打磨** | `src/render/radarSvg.js` / `src/render/fxCanvas.js` / `src/ui/collectionView.js` / `styles/layout.css` | 移除 `<feTurbulence>` SVG 噪点、`.scene-car-shadow` 模糊滤镜与多余堆叠 `drop-shadow`；修复六维雷达图改为 380ms 一次性 `rAF` 同步展开；弹窗/抽屉/顶部 Toast 改为纯合成器退场过渡；车库收藏通过 `syncMiniCardFavorite()` 原地更新不跳顶；Canvas 粒子增加移动端 DPR 1.5 上限与数量预算 |

### 1.10 最近一轮变更（2026-12-07 · 手机微信内置浏览器白屏修复与 ES2018/CSS 兼容加固）

| 变更 | 位置 | 说明 |
|---|---|---|
| **全量 JS 降级至纯 ES2018 + 去 BigInt** | `src/engine/shareCode.js` / `src/**/*.js`（32 个模块） | 移除所有 `?.`、`??`、数字分隔符（`3_000_000_000`）、可选 `catch {}`、`Object.fromEntries`、`.flatMap()`、`.finally()`；`shareCode.js` 改用纯 32 位无符号整数 `(hi20, lo32)` / `(top30, bot30)` 数学实现，消除旧版 Android 微信 X5/XWeb 内核（Chromium < 80）解析期 `SyntaxError` 白屏；同步修复 `dioramaCanvas.js` `ctx.roundRect()` 回退与 `stageView.js` `opened` TDZ / `setPointerCapture` 保护 |
| **CSS 旧内核兼容回退** | `styles/layout.css` / `styles/card.css` / `styles/pack.css` / `src/main.js` | 为 `100dvh`/`88dvh` 补齐 `100%` / `100vh` / `88vh` 回退；将全部 33 处 `inset:` 展开为 `top/right/bottom/left`；为 `:has()` 选择器补齐 `.has-dock` / `.has-stage-action` 类钩子；为 `aspect-ratio` 增加 `@supports not (aspect-ratio: 1 / 1)` 固定高度兜底 |
| **首屏非阻塞超时与启动看门狗** | `src/data/assets.js` / `src/data/models.js` / `src/main.js` / `index.html` | `fetch` 统一传字符串 URL 并加超时中止（manifest 6s / 分片 15s），`bootstrap()` 对 `loadAssetManifest()` 做 2.5s `Promise.race` 不阻塞首屏；`index.html` 新增 ES5 `Object.fromEntries` 垫片、6s 启动看门狗 + 诊断/强刷兜底卡及 `<script nomodule>` 提示 |
| **修复跨版本 ES 模块缓存错配** | `_headers` / `index.html` / `src/**/*.js` / `scripts/bump_asset_version.py` | `/src/*` 与 `/styles/*` 改为 `max-age=0, must-revalidate`（依赖 Cloudflare Pages ETag/304）；新增 `scripts/bump_asset_version.py`（`python scripts/bump_asset_version.py 0.3.2`），将统一 `?v=0.3.2` 版本串打入 `index.html`、manifest 与 `src/` 全部 97 处内部 ES 模块 `import/export`，彻底根治只给入口打版本时内部子模块（如 `generator.js`）仍命中移动端旧版启发式缓存导致的 `SyntaxError: does not provide an export named 'STARTER_TIER_RECIPES'` |

### 1.11 最近一轮变更（2026-12-07 · 车辆词条生成规则合理化重构）

| 变更 | 位置 | 说明 |
|---|---|---|
| **词条硬约束与 24 条新词条（99 → 123）** | `src/data/traits.js` | 为 99 条现有词条补齐 `fuels` / `yearMin` / `yearMax` / `minAge` / `allowedRoles` / `excludedRoles` / `requiredOrigins` / `requiredPackTags` / `engineRequires` / `noPreserved` / `conflictGroups` 约束；新增 24 条双语词条（含补全 `regions.js` 6 个悬空词条 ID、7 条 EV/混动词条、6 条超跑/赛道词条、3 条战前经典词条、2 条现代日常词条） |
| **车辆画像分类器与严格词条过滤** | `src/engine/generator.js` | 新增 `deriveVehicleProfile()` 与 `isTraitEligibleForProfile()`；消除电车刷出 V8/V12/柴油/化油器/手动、超跑与赛车刷出通勤老黄牛/出租车/网约车/驾校车/车顶载货、新车刷出老化锈蚀、跨区偷跑（移除 6% 跨区漏洞）及互斥词条并存等问题 |
| **词条合理性自动化自检** | `src/main.js` | `?selftest=1` 新增 `traitSanityTest`（校验 600 抽样卡 + 36 传奇卡的零悬空引用、零电车燃油违例、零赛道劳力违例、零跨区泄漏、零互斥冲突） |

---

## 2. 目录树与模块职责

```text
Cars/
├── index.html                      # 单页入口、Masthead/HUD、底部 Dock、抽屉与弹窗容器、#rarityShowcase 演出层 (88 行)
├── PROJECT_CONTEXT.md              # 本总文档（架构与防踩坑指南）
├── README.md                       # 对外说明（部署方式 + 目录导览）
├── LICENSE                         # 双许可：代码 GPL-3.0 / 资产与数据 CC BY-NC-SA 4.0
├── _headers                        # Cloudflare Pages 响应头与缓存规则（现役）
├── public/assets/                  # 静态资源（零 404 的实际来源）
│   ├── cars/        (252 个 webp)   # 实车图（被 384 款车型直接引用）
│   ├── silhouettes/ ( 64 个 webp)   # 剪影 / 模板回退图（直接 1,404 + 回退 13 = 覆盖 1,417 款车型）
│   ├── packs/       ( 38 个 webp)   # 卡包封面
│   └── bgs/         (  6 个 webp)   # 6 个时代天际线背景
├── src/
│   ├── main.js                     # 启动入口 (await loadModels() → loadState())、全局状态编排、?selftest=1 自动化校验 (1101 行)
│   ├── data/
│   │   ├── eras.js                 # 6 大历史时代 (1886–2026) 与杂志配色盘 (ERAS, getEraByYear)
│   │   ├── regions.js              # 双地理维度：ORIGINS(10 产地 + exportWeights) & SERVICE_REGIONS(11 使用地 + originMix + localFavorites)
│   │   ├── carArt.js               # 80 年代年鉴档案角标：resolveCarArt() 动态判定 PLATE / SERIES / FIG.，含 64 张 tpl_* 的 FIG.01–64 与中英形制名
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
│   │   ├── assetManifest.json      # 零 404 资源登记表 (cars 252 / silhouettes 64 / packs 38 / bgs 6)
│   │   ├── assets.js               # 资源注册表加载 + resolveCarAsset / resolveEraBackground / resolvePackAsset
│   │   ├── legends.js              # 36 款历史传奇名车 (SSR/UR，index 1..36 对应分享码 legendIndex)
│   │   ├── packs.js                # 38 种卡包 (index 0..37)、堆叠键工具与 v1 旧包映射
│   │   ├── traits.js               # 123 条机械/车况/地区文化/特刊词条 (含燃料/年份/车龄/角色/引擎结构硬约束与互斥组)
│   │   └── trophies.js             # 27 条多阶奖杯赛道 / 109 阶 (满阶赠 7 大典藏特刊)
│   ├── engine/
│   │   ├── prng.js                 # Mulberry32 确定性 PRNG 与 FNV-1a 字符串哈希
│   │   ├── productionCurve.js      # 1886–2026 年 3,000,000,000 辆真实产量曲线与序列号采样
│   │   ├── rankMath.js             # Lv 成长掉率、minRarity 归零重归一化、正态 30 亿排名、expForLevel
│   │   ├── shareCode.js            # 60-bit Crockford Base32 分享码 (v3 含 gradeBit + 6-bit packIndex + 6-bit legendIndex；v2 5-bit packIndex；兼容 v1/v2 解码)
│   │   ├── generator.js            # 抽卡核心：两级 gacha、防霸屏权重、双地理决定、Trim 裂变、寿命/气候折损、词条与故事生成
│   │   └── storage.js              # LocalStorage (cars3b_save_v1) 读写、v1→v2 存档迁移、升级发 1 宝箱（不再直赠 R+ 包）
│   ├── render/
│   │   ├── dioramaCanvas.js        # 高 DPR Canvas 车体(16 轮廓 + 回退映射)与 11 区天际线渲染
│   │   ├── exportImage.js          # 760×1080 复古杂志封面 PNG 海报导出 (含双地理铭牌与条形码)
│   │   ├── fxCanvas.js             # 开包/升级全屏粒子特效 Canvas
│   │   └── radarSvg.js             # 交互式六维性能雷达图 SVG
│   ├── ui/
│   │   ├── stageView.js            # 首页杂志封面舞台：撕封口动画、精装 R+/特刊角标、十连总览、卡包托盘、内联 sticky 操作条 (§3.13)
│   │   ├── motionFx.js             # 开包/领包动效编排：稀有度闪屏、震动、飞包入栏、R+暴击横幅、SSR/UR 全屏演出 (§3.12)
│   │   ├── cardView.js             # 规格检定大卡 (双地理铭牌/雷达/词条/年鉴档案角标) 与车库懒加载缩略卡
│   │   ├── collectionView.js       # 车库 (时代/产地/使用地/稀有度多维筛选 + 独立绘本筛选) + 36 传奇图鉴 + 编纂体例浮层
│   │   ├── marketView.js           # 展厅：5 分钟补给(8% R+ 暴击) + 5 分钟 4 槽轮换(第 4 槽特刊专柜；前 3 槽各 30% 概率出全球包 ×3)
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
│   ├── car_master_list.csv         # 车型基础清单快照（1,803 行，11 列）；运行时真相仍是 src/data/models/*.json
│   ├── car_master_list_v2.csv      # ✅ 车型主清单（1,803 行 / 21 列，rarity·评分·sprite_id·fallback_tpl·sprite_name_zh）；2026-12-08 从 raw/ 迁入并入库，分片由它生成
│   ├── image_todo.csv              # TOP150 策展名单导出（150/150 已出图，仅作历史清单，非实时缺口表）
│   ├── art_gap_priority.csv        # 28 款待补原画优先级清单（7 张 2x2 排版，含配色/理由/planned_sprite）
│   ├── art_prompt_pack.md          # 可直接粘贴给 Gemini 的 7 段 2x2 出图提示词 + 通用词 + 验收清单
│   └── art_prompts_copy_paste.txt  # 纯文本版：7 段提示词按 S1–S7 顺序排列，分隔线之间整段复制
└── raw/                            # 本机原图工作区（1.5GB，已 gitignore，不入库；主清单已迁出）
    ├── cars/ packs/ bgs/ ui/ tpl/ input_cars/   # AI 出图原片与切图源（需要出图/切图时再从作者机器拷入）
    └── promo-video/                 # 宣传片子项目（Remotion 源码 + 录屏 + 成片 + 音频 + 自带 Node）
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
| 29–30 | 里程碑 | 2 | `tier_ssr1`（极速试车场）/ `tier_ssr2`（名车拍卖场） | 2 | Lv20 | **SSR 85% / UR 15%** | 不支持 |
| 31 | 里程碑 | 1 | `tier_ur`（殿堂孤品包） | 1 | Lv50 | **UR 100%** | 不支持 |

- **基础率**（Lv1）：N 70.12% / R 23% / SR 6.2% / SSR 0.6% / UR 0.08%。每升 1 级：UR +0.000125、SSR +0.0004、SR +0.0022、R +0.0025（**最多计到 60 级**），N = 1 − 其余且下限 0.05。
- **精装 R+（`grade === 'rare'`）**：`packInventory` 用 `makePackStackKey(packId, grade)` 区分普通包（`basic`）与精装版（`basic::rare`），在托盘分开堆叠。`getPackEffectiveMinRarity` 决定改写后的下限：普通包 → `R`（0% N），特刊包 → `SSR`（85/15）。
- **控量阀门**：5 分钟补给**永不出特刊**（8% 暴击升级为 `basic::rare ×5`）；展厅 4 槽位中前 3 槽各自 30% 概率出全球包 ×3（不占货架池名额），否则为货架包且各自 12% 概率升级 `rare`；**第 4 槽是特刊专柜**（Lv 6+ 解锁）：5% 概率出 Tier SSR+ 包、50% 概率出特刊包（其中 18% 为 R+），其余为冷门街头包或本期售罄。**升级只发 1 个宝箱，不再直赠 R+ 包**；宝箱掉率见 §3.6。

### 3.5 分享码与存档迁移

- **v2 分享码（默认）**，60-bit Crockford Base32，显示格式 `3BC-XXXX-XXXX-XXXX`：
  `version(4)=2 | gradeBit(1: 0=standard, 1=rare) | packIndex(5: 0..31) | rarityIndex(3) | legendIndex(7) | seed(32) | crc8(8)`
  `version(4)=3 | gradeBit(1: 0=standard, 1=rare) | packIndex(6: 0..63) | rarityIndex(3) | legendIndex(6) | seed(32) | crc8(8)`（v3：年代包 index 32..37 用 6-bit packIndex，legendIndex 缩至 6-bit，上限 64；编码器仅在 packIndex ≥ 32 时出 v3，否则仍出 v2，旧码逐字节不变）
- **v1 兼容**：`version(4)=1 | packIndex(6) | rarityIndex(3) | legendIndex(7) | seed(32) | crc8(8)`；`decodeShareCode` 与 `migrateState` 完整支持 v1 码及旧 `packId` 迁移（`LEGACY_PACK_ID_MAP` / `LEGACY_PACK_INDEX_TO_ID`）。
- **存档**：LocalStorage 键 `cars3b_save_v1`，`STATE_VERSION = 2`。存**紧凑卡记录** `{ uid, shareCode, favorite, obtainedAt, isGift, origin, serviceRegion, trimZh, trimEn, packGrade }`，读回时用 `decodeShareCode → buildCard` 完整重建。`migrateState` 负责 v1→v2 字段补全、旧包 id 映射、每日礼物计数按 UTC 日重置、Lv≥2 自动解锁展厅。

### 3.6 等级与奖励

- `expForLevel()` **恒返回 12**（与等级无关）。经验来自稀有度：`RARITY_EXP = { N:1, R:2, SR:4, SSR:10, UR:25 }`，外加奖杯经验。
- 每次升级：**+1 宝箱**（不再直赠 R+ 精装包）。
- **宝箱掉率**（`src/main.js` 开宝箱分支）：65% 标准全球包（`basic`）/ 15% 全球稀有包（`basic::rare`）/ 12% 已解锁产地·街头普通包（**等概率均分**）/ 8% 已解锁产地·街头稀有包（**等概率均分**）。开出稀有包时按 `grade: 'rare'` 堆叠、走金光闪屏与暴击音效。顶部栏「宝箱」按钮在 0 宝箱时也可点击查看说明，宝箱二级弹窗同时展示 **Lv20 保底 SSR+ 与 Lv50 保底 UR 规则及当前等级进度**。
- **里程碑赠包**：每满 20 级 → `tier_ssr1` 或 `tier_ssr2`（随机）；每满 50 级 → `tier_ur`。实测：Lv20 → tier_ssr1，Lv40 → tier_ssr1，Lv50 → tier_ur，Lv100 → tier_ssr1 + tier_ur。
- 奖杯：27 条赛道 / **109 阶**（2026-12-05 重平衡前为 84 阶），满阶可赠 7 种典藏特刊（`spec_hypercar` / `spec_wangan` / `spec_muscle` / `spec_rally` / `spec_offroad` / `spec_cinema` / `spec_oddities`）。门槛见 `trophies.js`；带赠包的赛道把所需数量写进了 `descZh/descEn`，改门槛时必须同步改描述。

### 3.7 资源加载与「零 404」的真实机制

- `src/data/assetManifest.json` 是**唯一的资源真相表**（cars 252 / silhouettes 64 / packs 38 / bgs 6）。`assets.js` 启动时加载并填入 `CAR_SET` / `SIL_SET` / `PACK_SET` / `BG_SET`，加载失败会优雅降级为 Canvas/CSS 回退。
- **车型 → 图片解析顺序**（`resolveCarAsset`）：`sprite_id ∈ CAR_SET` → `cars/{sprite_id}.webp`；否则 `sprite_id ∈ SIL_SET` → `silhouettes/{sprite_id}.webp`；否则 `fallback_tpl ∈ SIL_SET` → 剪影回退；再不行返回 `null`（走 Canvas 立体场景）。
- **实测覆盖率（1,803 款全部命中，0 个 unresolved）**：真实实车图 **384** 款 / 剪影 **1,406** 款 / 剪影回退 **13** 款；被引用的 webp 文件 **0 个缺失**，磁盘上 **0 个孤儿文件**。（2026-12-08 双动力拆分后重测：新增 2 条模板剪影记录）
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
- **`legends.js` 的 `modelId` 字段**：32 款传奇在 1,803 车型库里有对应车型（如 `ferrari_250_gto_1962 → ferrari_250_gto`）；另外 **4 款是纯传奇条目**（库里根本没有这台车）：`bugatti_royale_1931`、`auto_union_type_c_1936`、`ford_gt40_1966`、`mazda_787b_1991` —— **只能靠抽到传奇卡获得**。
- **发现路径**：`main.js` 只认 `card.legendId`，**不再使用 sprite_id 做键**。原因：许多传奇车与普通车型共用通用剪影模板（`tpl_vintage_1930s40s` 43 款、`tpl_sedan_ev_fastback` 23 款、`tpl_coupe_gt_classic` 20 款、`tpl_lux_classic` 11 款、`tpl_supercar_modern` 8 款、`cus_porsche_911` / `cus_toyota_prius` 各 4 款），用 sprite 做键会误点亮几十款无关车型；而槽位先到先得又会让 `mazda_787b_1991` 永远无法点亮。
- **抽到传奇的途径**：`rollCardRecipe` 新增传奇分支，默认 **0.4%** 概率（`LEGEND_ROLL_CHANCE`，可按包覆盖 `legendChance`）。**特刊包（`category === 'specialty'`）额外乘以 `filter.legendBoost`（3.0–3.5×），传奇率提升到 1.2%–1.4%**；产地 / 街头 / 里程碑包维持 0.4%。命中后 `rarityIndex` 直接取传奇稀有度，保证 `rarity === modelRarity`，与两级 gacha 契约一致。适用包与约束：
  - 产地包 → 只出该产地传奇；街头包 → 只出该区 `originMix` 覆盖的产地传奇；特刊包 → 只出带该 `packTag` 的传奇；里程碑包 → 受年份窗口与保底稀有度约束（`tier_ur` 只出 UR 传奇）。
  - `mfg_kr_in` 与 `mfg_ru_ussr` 没有对应传奇，这两个包**不会触发传奇分支**，随机数流与产出分布与改版前完全一致。
- **图鉴展示**：`collectionView.js` 优先展示玩家持有的传奇卡（其 `id` 即传奇 id），未持有时用 `buildCard({ legendIndex })` 现场生成策展预览卡。

### 3.9 UI 视觉硬约束

- 严格保持复古汽车杂志风格：暖新闻纸底色（`--paper`）、`0px` 直角、实黑边框、硬偏移投影（`--shadow-hard`）、红/蓝/金印章、精装版烫金扫光及双地理铭牌，全部文案接入 `src/i18n/zh.js` 与 `en.js`。
- 中英词库**必须保持对称**：当前各 238 条键路径（含 §3.12 演出用的 6 条 `stage.showcase*`），`zh.js` 与 `en.js` 键集合完全一致。

### 3.10 80 年代年鉴档案角标（PLATE / SERIES / FIG.）

> `src/data/carArt.js` 的 `resolveCarArt(car, lang)` 是唯一真相源。**判定完全依据「这张卡实际会加载哪个图片文件」**，与稀有度、包种、传奇标记全无关系；不修改任何抽卡概率，也不改动既有版面骨架。

- **索引构建**（`ensureArchiveIndex()`，按 `MODELS.length` 记忆化）：
  - 遍历全量 1,803 款车，按 `sprite_id` 统计复用次数 `reuseCount`；
  - 把 `SIL_SET`（正好 64 个 `tpl_*`）**按字母序**编号为 `FIG.01` … `FIG.64`（编号只与 id 排序有关，与显示名无关，改名不会移动编号）；
  - `FIGURE_FORM_LABELS` 是 `tpl_* → 中文形制名` 的表（取自 `scripts/car_master_list_v2.csv` 的 `sprite_name_zh` 去掉末尾「模板」），并配等价的英文名保持双语对称。**改模板显示名时必须同时改 CSV 的 `sprite_name_zh` 与本表**（2026-12-05 已微调 `tpl_sedan_ev_fastback`、`tpl_suv_modern_ev`，见 §1.3）。
- **三层判定顺序**（与 `resolveCarAsset` 的查找顺序严格一致）：
  | 层级 | 条件 | 含义 |
  |---|---|---|
  | `plate` 独立绘本 | `CAR_SET.has(car.id)`，或 `CAR_SET.has(sprite_id)` 且 `reuse === 1` | 该车有专属实车原画（或该图版全库仅此 1 辆） |
  | `series` 同系实绘 | `CAR_SET.has(sprite_id)` 且 `reuse >= 2` | 实车原画被同系 ≥2 款车型共用 |
  | `figure` 形制图例 | 其余（`SIL_SET` 命中 `sprite_id`，或回退到 `fallback_tpl`） | 无专属原画，归入 64 种形制剪影 |
- **实测分布**：`plate 185 / series 199 / figure 1417`（合计 1,801，`figId` 与 `figLabel` 零缺失）。
- **三处密度**（`renderArchiveBadge(arch, t, mode)`，等宽字体 + `2px` 微圆角，统一锚在插图区左上角，不遮挡车身与车轮）：
  - **图鉴小卡**（`micro`）：`plate` 仅 `PLATE` 微标、`figure` 仅 `FIG.` 微标、`series` 不渲染；
  - **抽卡翻牌大卡**（`mode: 'reveal'`，默认）：完整角标 `PLATE // 独立绘本` / `SERIES // 同系实绘` / `FIG.xx // 形制图例`；**仅 `figure`** 在插图框外底部加一行 10px 灰图注 `※ 常规目录 · 以「{figLabel}」形制图例归档`；
  - **详情弹窗**（`mode: 'detail'`）：完整角标 + 图注，且 `series` 与 `figure` 的图注右侧带「查实车图 ↗」外链（新窗口搜索 `` `${brand} ${name_en} ${year_start}` ``，品牌已在车名开头时自动去重）。
- **视觉规格**：`plate` 黑底 `#18181B` + 烫金 `#E5C17B` + 1px 金细边；`series` 半透明深灰 `rgba(24,24,27,0.72)` + 暖白 `#F3EFE6` + 1px 灰边；`figure` 暖纸 `#F3EFE6` + 深墨 `#262626` + 1px 虚线黑边。`figure` 卡片的插图另叠极淡 1px 制图方格网（`opacity: 0.12`）并对背景 `saturate(0.6)` 去饱和，与实车街景拉开媒介质感。
- **辅助**：采集页顶部 `archive-bar` 显示 `独立绘本 n / total` 计数、`仅看独立绘本` 筛选（`colFilters.onlyPlates`，车库与传奇图鉴同时生效）、`ⓘ 编纂体例` 浮层解释三种归档规则。
- **注意**：`resolveCarArt` 不读 `isArtworkEnabled()`——图片开关关闭时角标仍按登记表口径显示，因为那是「编目」而非「请求」。图片开关只决定是否真的发请求。

### 3.11 首访预摇号与动画掩盖加载

- **首访固定池**：`hasLocalSave()` 为 false 且 `openedPacks === 0` 时，前 3 包不再走 1,803 全库随机，而是从 `STARTER_TIER_RECIPES`（`src/engine/generator.js`，3 档 × 6 条真实 `(rarityIndex, seed)` 配方，全部命中专属实车 `CAR_SET`）随机取一条；进入页面即预加载这 3 张实车图与时代背景图。
- **开局库存**（2026-12-05 起）：`createInitialState()` → `rollStartingPacks()` 给 **10 个全球包 + 2 个随机普通包**（来源为 10 产地包 + 11 街头包，不重复抽 2 种、各 1 个；`basic` 不参与随机池，特刊 / 里程碑包不发）。`activePackId` 固定为 `basic`，因此首屏展示的是全球包。
- **全量预摇号**：`ensurePreroll()` 在启动、切换卡包、拆完上一包、展厅/宝箱领包后，提前算好下一包（及满足条件时的十连）结果并后台 `img.decode()`；结果按 `stackKey::count + level + openedPacks` 缓存，用过即失效。
- **动画掩盖**：点击后先展示稀有度信号（`pack-card-peek` 显示 `N/R/SR/SSR/UR` 徽章 + 扫描条），`scheduleMaskedCommit()` 在「最短动画时长」（N/R 440ms、SR 600ms、SSR/UR 760ms）与「图片就绪」两个条件都满足后才翻牌，最长兜底 `minHoldMs + 1400ms`。
- **自检**：`starterCuratedTest` 校验 18 条配方全部命中专属实车图、分享码往返一致。

### 3.12 SSR / UR 命中演出（`motionFx.triggerRarityShowcase`）

- **触发点**（`src/main.js`）：
  - 单抽 `commit()`：`count === 1` 且 `cards[0].rarity` 为 `SSR` / `UR`；
  - 十连 `commit()`：`count > 1` 且 `bestRarity` 为 `SSR` / `UR`，取批次内最强一张（稀有度 → `isLegend` → `overallScore` 排序）并带「聚焦」标；
  - 多张翻牌 `onNextReveal`：`nextCard.rarityIndex >= 3` 时同样触发。
- **结构**（`index.html` 常驻 `#rarityShowcase`，`z-index: 58`）：刻意排在 `#flashOverlay`(55) 之上、`#fxCanvas`(60) 之下，**粒子画在遮罩之上**；`#motionLayer`(65) / 弹窗(80) / toast(95) 均在它之上。
- **层级与元素**：`.showcase-backdrop`（暗化 + 暗角，UR 额外虹彩三相光斑）→ `.showcase-rays`（旋转放射纹，`mask-image` 收边）→ `.showcase-speedlines` → 上下两条 `-45°` 警示胶带（SSR 金 / UR 虹彩）→ `.showcase-stage`（`.showcase-batch-pill` → `.showcase-rarity-crest` 砸落徽章 → `.showcase-sub` → `.showcase-car-plate` 实车档案铭牌 → `.showcase-skip-hint`）。
- **实车铭牌**：`.showcase-plate-head`（年份 · 产地➔使用地 · 制造商 + 传奇章 + 综合分）、`.showcase-car-stage`（时代背景 WebP + 聚光 + 落影 + 实车 WebP，`isArtworkEnabled()` 关闭或无资源时退化为「年份 + 制造商」占位徽章）、`.showcase-plate-foot`（车名 + 配饰名）。
- **动作与收场**：进入即 `triggerRarityFlash` + `triggerStageShake`（UR 用 `lg`）；180ms 后 `fxEngine.rarityShowcaseBurst` + `sfx.playShowcaseSlam`；UR 在 480ms 追加第二次虹彩爆发；`SSR` 1480ms / `UR` 1880ms 自动收场，也可 **点击任意处 / 空格 / 回车 / Esc** 提前收起（220ms 退出动画）。`prefers-reduced-motion` 下不演出，仅调用低强度 `fxEngine.burst`。
- **互斥与安全**：`activeShowcase` 单实例 + `timers` 统一清理；`clearRarityShowcase()` 会在 `flushPendingOpen`、切 tab、开抽屉、导入/重置存档、任何 `openModal` 时调用；若打开演出时弹窗已开（如 Lv20/Lv50 升级弹窗），**直接跳过演出**，绝不遮挡弹窗。点击监听用 `WeakSet` 只绑定一次，重复命中不会叠加 handler。
- **自检**：`rarityShowcaseTest` 只做**无动画**契约断言（节点存在 / N 卡返回 `false` / 6 条 i18n 键 / 两个 SSR 包 `cardCount === 2`），因此自检过程不会在页面上弹演出。

### 3.13 操作条（开包 / 下一张 / 继续开包）

- **唯一形态**：`.stage-action-row`（`styles/layout.css`）＝ 纸质底色 + 实黑边框的横向条，左信息右按钮。三个视图共用：
  - 卡包封面视图 → `.open-actions-row.stage-action-row`，结构 `[×库存] [⚡ 十连抽×10] [✂ 撕开开包]`，两个按钮 `flex: 1`；
  - 单张翻牌视图 → `.reveal-nav.stage-action-row`，结构 `[n / N] [■□■ 点] [卡包名] [下一张 → / 继续开包 →]`；
  - 十连总览视图 → `.stage-action-row`，结构 `[10 / 10] [再来十连×10] [继续开包 →]`。
- **位置（2026-12-05 最终版）**：`position: fixed; bottom: calc(58px + env(safe-area-inset-bottom))`（窄屏 48px），宽度 `min(100%, 600px)` 居中贴住页面下沿、正好压在底部导航上方——即用户要的「放下去」，屏幕下半部分不再空着。
  - 历史上试过两版：① 固定底栏 `#revealBar`（节点已删）；② 内联在卡面下方 + `sticky` 兜底（按钮上移到屏幕中部，用户反馈底部变空，已回退）。**再改位置只需动 `.stage-action-row` 这 8 行，不要再引入第二个固定栏。**
- **留白**：`.app-main:has(.stage-action-row)` 追加 `padding-bottom: calc(124px) / 112px`（首访无导航栏时 74px），保证卡面 / 托盘不会被条盖住。
- **注意**：`#appMain` 在震屏动画里会带 `transform`，此时 fixed 条会临时改以 `#appMain` 为包含块——因为两者上下边界重合，视觉上无位移，抖动跟舞台一致。

### 3.14 启动顺序：首屏优先，数据后到

> 2026-12-05 起 `bootstrap()` 不再 `await Promise.all([loadModels(), loadAssetManifest()])`。线上实测冷启动首帧曾被 10 个分片拖到 **32 s**（见 §10）。

1. `await loadAssetManifest()` —— 只有 ~8 KB，`resolvePackAsset()` 需要它来出卡包封面。
2. `loadState()`（纯 localStorage）→ `bindEvents()` → `renderChrome()` → `renderActiveView()`：此时卡包封面、HUD、托盘全部可画，**不需要 `MODELS`**。
3. 后台 `await loadModels()`；成功后 `modelsReady = true` → `initStarterSession()` → `schedulePrerollForActivePack()` → 再 `renderActiveView()` 刷新。
4. `?selftest=1` 的套件在第 3 步之后才跑，所以自检里 `MODELS` 一定是齐的。

**就绪闸门**：`modelsReady` 为 false 时，`handleOpenPack()` / `ensurePreroll()` 直接返回 `null`（按钮本身也 `disabled`），因此不存在「用空池抽出空卡」的路径。`renderStageView` 通过 `ctx.packReady` 决定按钮文案与禁用态。

### 3.15 撕包面板（旧样式，去徽章与文案）

> 2026-12-05 曾把 `.pack-card-peek` 改成「白热线 + 旋转辉光」的纯光效层，实机觉得不好看，**已回退**成原来的纸质面板；只保留「删掉稀有度徽章与信号文案」这一项改动。

- **元素**：`.pack-card-peek`（`styles/pack.css`）＝ 纸色面板 + `2px` 实黑边（顶边 `5px`）+ 硬投影，`top: 46px / left-right: 10px`，`min-height: 54px`，默认 `opacity: 0; translateY(18px)`。
- **内容**：`stageView.triggerOpen()` 只写入一条扫描条
  ```html
  <div class="pack-peek-bar"><div class="pack-peek-bar-fill"></div></div>
  ```
  **没有 `.r-badge`，也没有任何文字**（`innerHTML` 里只有这条 bar；`pack-peek-head / pack-peek-msg` 样式与 5 条 `stage.raritySignal*` 词条已删除）。
- **稀有度表达**：仅靠 `rarity-N/R/SR/SSR/UR` 三个视觉差异——面板顶部色条（墨黑 / 钴蓝 / 朱红 / 金 / 品红）、扫描条填充色（UR 为彩虹渐变）、SSR/UR 额外的外发光与浅色底。
- **出现时机**：与旧版一致——蓄力期间只看到封口光缝（`.pack-tear-slit` + `rarity-glow-*`），`ripped` 之后由 `packCardPeekUp`（0.4s）把面板顶出来，然后翻牌。
- **时序**：`stageView.js` 的 `timings`：N 240/660ms、SR 360/900ms、SSR·UR 460/1180ms（`ripAt` / `minHoldMs`），比旧版整体慢约 50%，这是本轮保留的另一项改动。
- **调参入口**：想更亮/更暗改 `.pack-card-peek.rarity-*` 的 `border-top-color`、`background`、`box-shadow`；想更慢改 `timings`。

**代价**：`renderActiveView()` 会重置 `appMain.scrollTop = 0`，若用户在加载那几秒内滚动过托盘，会回弹一次；可接受。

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
| `assetManifestTest.allResolved` | `true`（cars 252 / sil 64 / packs 32 / bgs 6，各 unresolved=0） | ✅ `true` |
| `sfxTest.passed` | `true` | ✅ `true` |
| `specialtySRTest` | N=0、R=0，其余合计 500 | ✅ SR=302 / SSR=161 / UR=37 |
| `specialtyDeluxeSSRTest` | N/R/SR 均为 0 | ✅ SSR=434 / UR=66 |
| `tierURTest` | 50/50 全 UR，模型稀有度匹配 50，唯一 UR ≥ 10 | ✅ 50 / 50 / 27 |
| `twoStageGachaTest` | 基础率、两阶段一致性与稀有度上限全部通过 | ✅ `pass: true` |
| `milestoneLevelUpTest` | Lv20/40 → SSR+ 包，Lv50 → `tier_ur`，Lv100 → 两者兼有 | ✅ 一致 |
| `rarityShowcaseTest` | `domNodePresent` / `ignoresCommonRarity` / `i18nKeysPresent` 均 `true`；`tierCardCounts` = tier_ssr1:2 / tier_ssr2:2 / tier_ur:1 | ✅ 通过（`pass: true`） |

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

实测结果：`VALIDATION PASSED: 0 errors across all 10 JSON shards and 32 packs!` 与 `ID CONSISTENCY AUDIT PASSED: 0 mismatches!`。

### 4.5 人工 / 浏览器端到端验收清单

- 控制台 `0` 报错；Network 中 `manifest.json`、`assetManifest.json` 与 10 个 `src/data/models/*.json` 均返回 HTTP `200`。
- 分别在桌面端 `1280×800` 与移动端 `390×844` 检查：首页开包、双地理铭牌、车库双地理筛选、奖杯赠包、展厅 4 槽位、中英切换，确保 `scrollWidth <= innerWidth` 无横向溢出。
- 线上验证：<https://www.carsin3b.com/?selftest=1>，并抽查 `public/assets/**` 全部返回 200。

---

## 5. 部署

**线上地址**：<https://www.carsin3b.com/>

### 5.1 当前链路（2026-12-05 起）

| 环节 | 服务商 | 职责 |
|---|---|---|
| 域名注册 + DNS 解析 | **Nameslink**（<https://www.nameslink.com>） | `carsin3b.com` 的注册商与权威 DNS；`www` / 裸域指向 Cloudflare Pages |
| 托管 + CDN | **Cloudflare Pages** | 直接对接 GitHub 仓库、零构建发布；边缘缓存、**HTTP/2（h2）**、**Brotli（br）** |
| ❌ 已弃用 | ~~腾讯云 EdgeOne Makers~~ | 2026-12-05 停用。原因见 §10：边缘间歇性 8–20s TTFB、且不透传 `If-None-Match`（永不返回 304） |

- **零构建部署**（Build command 留空，Output directory 设为 `.`，Root directory `/`），直接使用仓库根目录。
- 响应头与缓存规则：**Cloudflare Pages 用根目录 [`_headers`](_headers)**，这是唯一的响应头/缓存配置来源（EdgeOne 的 `edgeone.json` 已于 2026-12-05 删除）。
- 切换后实测：首屏 32.1s → **2.7s**，全部请求走 h2 + br，详见 §10.4。

### 5.2 仓库约定

### 5.3 Bilibili Toy 部署（zip 包 · B 站内测平台）

| 项 | 值 |
|---|---|
| 平台 | B 站 Toy（网页互动内容发布平台），<https://www.bilibili.com/toy/publish/guide/dev-guide> |
| 发布方式 | **上传 zip 包**，不是 git 部署；页面跑在 `/toy/<slug>/` 子路径下 |
| Toy ID / slug | `63436172295168` / `cars-3b` |
| 包体 | `dist/cars3b-toy-0.3.2.zip` —— 407 文件 / 15.3 MiB（原始 17.5 MB） |
| 封面 / 图标 | `dist/toy-art/poster.png`（1200×900，4:3）、`icon.png`（512×512，≤512KB） |
| 正式地址 | <https://www.bilibili.com/toy/cars-3b/index.html>（审核通过后） |

- **相对路径是硬约束**：页面在子路径下运行，`/assets/...` 会解析到站点根导致白屏。本项目原本就全是相对路径，天然合规。
- 打包：`python scripts/build_toy_package.py` → `dist/toy/` + `dist/cars3b-toy-<version>.zip`；排除 `public/assets/cars/_previews/`（7.18 MB 管线产物）与 `raw/`、`scripts/` 等非运行期文件。若平台体积上限卡住，`--slim` 可重压 webp。
- 封面/图标：`python scripts/make_toy_artwork.py`（用项目自己的车辆素材拼成，工具链零外部依赖）。
- 官方预检（已 vendored，零依赖）：`python scripts/toy/toy_doctor.py <包> --poster <封面> --slug <slug> --json`。当前结果 **0 ERROR**，1 条 WARN：产物文件名不含 contenthash → 每次更新访客需重新下载全部资源（仅建议，不拦发布）。
- **发布是两段式**：`toy create <包> ... --json` 先只上传出 `preview_url`（预览页需登录 B 站），人确认后同参数加 `--yes` 才提交审核；`toy update` 同理，只改元信息（不带 path）则直接进审核、无预览。
- `slug` **发布后不可改**（只允许 `[A-Za-z0-9_-]`、≤64 字节），要换地址只能删了重发。
- Toy 上的包是**快照**：仓库后续更新不会自动同步，需重新打包再 `toy update <id> <包>`。
- 默认可见性 `link-only`（凭链接访问）；`toy update <id> --visibility public` 可公开上架。

### 5.4 Toy SDK 安全区适配（2026-12-14 新版详情页）

- 平台 2026-12-14 起统一切换新版详情页，未适配的作品**顶部内容与操作按钮可能被遮挡**，官方要求按《Toy SDK 手册》（<https://www.bilibili.com/toy/publish/sdk#safe-area>）接入 SDK。
- 实现：`src/platform/toySafeArea.js` —— 仅在 Toy 宿主（路径含 `/toy/` 或宿主已注入 `window.toy`）加载官方 SDK `https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js`，读取 `toy.getContainerState()` / `toy.onContainerChange()` 返回的 `safeArea{top,right,bottom,left}`，写成 CSS 变量 `--toy-safe-top/right/bottom/left`。
- 样式落点：`styles/layout.css` 的 masthead 顶部内边距、底部 dock 与全部 `env(safe-area-inset-bottom)` 处叠加 `--toy-safe-bottom`；`index.html` 的 viewport 加 `viewport-fit=cover`。
- **对普通站点零影响**：非 Toy 宿主不加载 SDK，变量恒为 0，实测 masthead padding-top 6px、dock bottom 8px 与改前逐像素一致。
- 自检新增 `toySafeAreaTest`：写入 48/24 后校验 CSS 变量，再**快照恢复**——不能直接清零，否则会把平台真实内边距抹掉。
- 尚未接入：**云存档**（现为 localStorage `cars3b_save_v1`）与**排行榜**。注意两者是全玩家共享额度、超限 reject `307044`，须按「结算节点才落盘 + 批量读写 + 失败指数退避」实现。

- `.gitignore` 排除本地 `raw/` 原图目录、`scripts/wikidata_raw.json`、`scripts/existing_metadata_cache.json` 及 `__pycache__/`；**车型主清单是唯一例外**，已从 `raw/` 迁入 `scripts/car_master_list_v2.csv` 并入库（2026-12-08）；`.gitattributes` 统一 LF 与二进制标记（`*.webp` 等按 binary 处理）。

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
| D6 | ~~150 款车型仍无实车图~~ | `scripts/image_todo.csv` | **已全部补齐**：TOP150 策展名单 150/150 均有专属实车 WebP；该 CSV 仅作历史清单导出，不再代表缺口 | ✅ 已补齐 |
| D7 | **展厅窗口是 10 分钟**，但代码注释写"15-min" | `src/ui/marketView.js` | 注释已改为 10 分钟，并写明第 4 槽真实概率（5% Tier SSR+ / 50% 特刊 / 其余冷门包或售罄） | ✅ 已修复 |
| D8 | **分享码注释 packIndex 写 `0..28`**，实际是 `0..31` | `src/engine/shareCode.js` | 注释已改为 `0..31` | ✅ 已修复 |
| D9 | **旧存档里可能残留历史误发现的图鉴条目**（改版前用 sprite 键点亮过） | `state.discoveredLegends` | 保留不清理——玩家已获得的图鉴条目不予回收；若需按精确口径重置，需一次性清洗存档 | ⬜ 待决策 |
| D10 | **`image_todo.csv` 是静态导出而非实时缺口表**：`validate_models.py` 每次重写同一份 TOP150 名单，会让人误以为还有 150 款未出图 | `scripts/validate_models.py` | 已澄清语义，并新增 `scripts/art_gap_priority.csv` 作为实时行动清单 | ✅ 已澄清 |
| D11 | **重跑 `build_packs_and_bgs.py` 会清空资源清单里的 `silhouettes`**：`write_unified_manifest()` 只扫 cars/packs/bgs 三个目录 | `scripts/build_packs_and_bgs.py` | 已改为四目录扫描；dry-run 生成结果与现有 `assetManifest.json` 完全一致（cars 252 / sil 64 / packs 32 / bgs 6） | ✅ 已修复 |
| D12 | **29 款车型的 `sprite_tier: priority_custom` 指向不存在的 `cus_*` 文件**（数据已规划资源名，图未产出），运行时静默退化为剪影 | `src/data/models/*.json` → `public/assets/cars/` | 覆盖 15 张图（如 `cus_peel_p50`、`cus_autozam_az1`、`cus_uaz_452`）；已列入 `art_gap_priority.csv` P1，建议优先补齐 | ⬜ 待补 |

---

## 8. 数据规模速查表

| 项目 | 数量 |
|---|---|
| 车型 / 配饰 | 1,803 / 8,420（平均 4.67 配饰每车型） |
| 产地分片 | 10（JP 370 / US 284 / CN 263 / DE 221 / KR_IN 134 / UK 126 / IT 117 / FR 115 / RU_USSR 91 / NORDIC 82） |
| 模型稀有度分布 | N 851 / R 470 / SR 332 / SSR 114 / UR 36 |
| 卡包 | 32（全球 1 / 产地 10 / 街头 11 / 特刊 7 / 里程碑 3） |
| 道路使用地 / 制造产地 | 11 / 10 |
| 传奇名车 / 词条 / 奖杯 | 36 / 123 / 27（109 阶） |
| 传奇对应车型 | 32 款有分片对应车型（`legend.modelId`）/ 4 款纯传奇条目（仅靠传奇卡获得） |
| 静态资源 | 实车图 252 / 剪影 64 / 卡包封面 32 / 时代背景 6 |
| 车型图片覆盖 | 实车图 384 / 剪影 1,406 / 剪影回退 13 / 未解析 0 |
| 原画缺口 | **1,419 款无专属实车图**（全部走剪影 / 形制图例）；其中 29 款已规划 `cus_*` 原画未产出（15 张图） |
| 抽卡实车图覆盖率 | Lv1 期望约 **20%** 抽到专属实车图（384/1,803 直接命中；SSR 100% / UR 100% 拉高整体） |
| 代码规模 | JS ≈ 12,700 行（31 个模块）/ CSS ≈ 3,700 行（4 个文件） |
| i18n 键路径 | zh 238 / en 238（完全对称） |

---

## 9. 出图流水线与 Gemini 调用经验

> 本节记录「AI 生成实车原画 → 切图抠底 → 上线」的标准流程与踩坑经验，供后续补齐 §8 中 1,417 款缺图车型时复用。

### 9.1 端到端流程

1. **选车**：以 `scripts/art_gap_priority.csv` 为准（P0 图鉴缺口 → P1 已规划怪车 → P2 经典 SR → P3 大单品 N），每 4 款凑一张 2×2 网格图，保存为 `raw/cars/batch57.jpg … batch63.jpg`（`batch01–56` 已被占用）。
2. **出图**：把 `scripts/art_prompts_copy_paste.txt` 中 `S1…S7` 的提示词（分隔线之间整段）依次粘贴给 Gemini（图像生成），一次出 4 款；要求纯白无缝背景、统一 3/4 前左视角、四格等距不重叠。详细说明与验收清单见 `scripts/art_prompt_pack.md`。
3. **切图抠底**：**必须单图输入 + 显式 `--grid 2`**（只给 `--names` 时 `grid` 默认 1 会报「名称数量 (4) 与格子数 (1) 不一致」；目录模式会忽略 `--names` 并按脚本内 `CAR_BATCHES` 重跑旧批次）：
   ```powershell
   python scripts/build_cars.py raw/cars/batch57.jpg public/assets/cars --grid 2 --names "jaguar_etype,tesla_model_s,cus_peel_p50,cus_bubble_tandem"
   ```
   流程：泛洪抠白底 → 统一缩放 → 轮胎底对齐到 800×400 透明画布（`PAD_BOTTOM=24`）。白色车漆被抠缺时加 `--thresh 10` 重切；预览图在 `public/assets/cars/_previews/`。
4. **同步 `sprite_id`（关键，否则图白做）**：`resolveCarAsset()` 只按 `sprite_id` 找图。8 款已规划 `cus_*` 的车直接匹配；其余 20 款 `sprite_id` 仍是 `tpl_*`，须先登记资源再运行：
   ```powershell
   python scripts/build_packs_and_bgs.py     # 重扫四目录 → src/data/assetManifest.json
   python scripts/sync_sprite_ids.py --write # 把已有 {id}.webp 的车型 sprite_id 指向自己
   python scripts/validate_models.py         # 必须 0 errors
   ```
   `sync_sprite_ids.py` 幂等：只改写「`cars/{模型id}.webp` 已登记、但 `sprite_id` 还指向别处」的记录，没有新图时是空操作；分片保持原有的无缩进格式（已实测 10 个分片 round-trip 逐字节一致）；`--write` 时还会把同一批 `sprite_id` 写回主清单 `scripts/car_master_list_v2.csv`（保持 BOM + LF + 无引号格式），然后必须再跑 `python scripts/sync_car_master_v2.py` 让分片与主清单一致。
   `sync_car_master_v2.py` 同样按「一行压缩、无尾换行」写回分片（2026-12-08 修正：此前用 `indent=2` 会把 10 个分片重排成 ~15 万行噪声 diff）。
5. **校验**：`python scripts/validate_models.py` 必须 `0 errors`；浏览器跑 `?selftest=1` 确认 `assetManifestTest.allResolved === true`，并在 Network 里抽查新 webp 返回 200。
6. **提交**：`raw/` 不入库（已 gitignore），只提交 `public/assets/cars/*.webp` + `src/data/assetManifest.json` + 改动过的 `src/data/models/*.json` +（如涉及车型字段）`scripts/car_master_list_v2.csv`。

> 收益换算：`art_gap_priority.csv` 的 28 张主图里，8 张 `cus_*` 图同时覆盖 16 款车型（如 `cus_autozam_az1` 覆盖 AZ-1 / Copen / Beat / S660），20 张 `tpl_*` 图各覆盖 1 款 —— 合计 **28 张图补齐 36 款车型**的专属原画。

### 9.2 提示词经验（调用 Gemini 时）

- **一次只要一张 2×2**：把 4 款车写进同一段提示词、明确「四宫格、等分、互不重叠」，比让模型自由排布稳定得多；模型偶尔会把两车合成一格，重试时强调「each quadrant contains exactly one complete car」。
- **背景必须是纯白**：`build_cars.py` 用 `BG_THRESH=24` 的泛洪抠底，灰底、渐变底、地板阴影都会残留白边；提示词里写 `pure white seamless background (#FFFFFF), no floor, no environment`，负面词补 `gray background, gradient, studio backdrop`。
- **统一视角与比例**：全部写 `three-quarter front-left view, car facing viewer's left, wheels on ground, same scale in all quadrants`；否则四格轮胎高度不一致，切图后一张卡大一张卡小。
- **车身不得碰边**：每格留白 ≥8%，否则 `cutout_and_align` 会把后视镜/尾翼裁掉；提示词写 `full car visible, generous margin, no cropping`。
- **禁止文字/水印/logo**：AI 容易在车头加假车牌、在角落加水印；负面词固定加 `text, watermark, logo, license plate, brand emblem, signature`。真实车标风险高，宁可用无标车身。
- **年代与配色要写死**：写明年份 + 车身形式 + 车漆英文名与 hex（见 CSV 的 `suggested_color`），例如 `1999 BMW 7 Series E38 sedan, Aspen Silver #c4c8cc`；只给车型名模型会自由发挥成现代款。
- **怪车要描述结构而非名字**：Peel P50、KR200、Reliant Robin 这类冷门车，模型多半不认识，需拆成「三轮 / 单座 / 泡泡座舱 / 后置单缸 / 购物袋把手」等结构描述。
- **重试策略**：网格错位 → 强调「strict 2×2 grid, equal quadrants」；某格空白 → 重发并点名「all four quadrants must be filled」；比例失衡 → 加「identical scale and camera distance」；出现幻影文字 → 负面词加权并降低细节描述。
- **验收**：打开 `public/assets/cars/_previews/` 的复古纸底预览图逐格检查：白边、轮胎裁切、四格比例、车身完整度、配色是否符合 `suggested_color`。

### 9.3 与 Gemini 协作的注意事项

- Gemini 对**长提示词**容忍度好，但一次塞 4 款车时容易漏掉第 4 款的特征；建议把每格描述写成独立短句，并重复「all four」。
- 图像生成对**中英混排**没问题，但车漆色名建议用英文 + hex，避免「琥珀金」这类主观色名被理解成别的颜色。
- 生成结果的分辨率通常够用（≥1024px/格）；若低于 800px 宽，切图后会发虚，建议要求 `high resolution, sharp details`。
- 同一批 4 款车尽量同年代/同风格，模型更容易保持统一光照；跨年代混排（如 1911 Morgan + 2024 电车）容易导致色温与透视不一致。
- 每次出图后先人工过一遍再进 `raw/cars/`，避免把带水印/变形图跑进流水线——`build_cars.py` 不会做质量判断，只会忠实抠底。

---

## 10. 线上性能诊断（2026-12-05 · 已由宿主切换解决）

> 本节保留**切换前**（腾讯云 EdgeOne Makers）的实测数据，作为「为什么卡」的存档；最终结论与切换后数据见 §10.4。

### 10.1 切换前实测（香港家宽，冷启动，无节流）

| 指标 | 实测 |
|---|---|
| 首屏可开包 | **32.1 s**（`domContentLoaded` 21.4 s；其中一个模块 TTFB 就 20.2 s） |
| 请求数 / 传输量 | 54 个 / **781 KB**（gzip 生效：分片 1.93 MB → 180 KB） |
| 协议 | **全部 HTTP/1.1**（`nextHopProtocol` 无 h2） |
| 单请求 TTFB | 中位 ~0.8 s，**离群值 8–20 s**（10 次连测出现 2 次） |
| 同机对照 | example.com 0.69 s、jsdelivr 0.18 s |
| 条件请求 | 带匹配 `If-None-Match` 仍返回 **200 全量**，从不 304 |
| 首屏图片 | 4 张 webp 共 **370 KB**（卡包封面 100 KB + 3 张托盘缩略图各 ~82 KB，而显示尺寸只有 44×48） |

### 10.2 结论（按影响排序）

1. **边缘间歇性卡顿**——约 1/5 请求出现 4–20 s TTFB；模块图是串行发现，卡在上游就整体停摆。
2. **没有 HTTP/2**——50 个请求被 6 条连接排成 ~9 波，每波都要赌一次抖动。
3. **首帧被全部数据绑死**——已修（§3.14）；同参数节流复测：首帧 3.8 s / 可开包 13.9 s。
4. **`must-revalidate` + 不支持 304**——每次刷新重下 32 个模块 + 10 个分片；已改 `max-age=300`（§1.6）。
5. **32 个独立 ES 模块**——零构建的固有成本。
6. **图片体积**——托盘缩略图 82 KB 显示 44×48 px，建议单独出一套缩略图（仍未做）。

### 10.3 当时的部署侧建议 → 现状态

| 建议 | 现在 |
|---|---|
| 开启 HTTP/2 / HTTP/3 | ✅ Cloudflare Pages 已开 **h2**（实测 55/55 请求走 h2） |
| 开启 Brotli | ✅ 已开 **br**（实测 49/56 请求 `content-encoding: br`） |
| 开启 ETag/304 | ✅ Cloudflare 正常返回 304；`/src/*` 仍保留 `max-age=300`，因为省掉往返比 304 更快 |
| 抖动不改善就换 Cloudflare | ✅ 已完成切换（§5.1） |

### 10.4 切换后实测（2026-12-05，Cloudflare Pages + Nameslink DNS）

| 指标 | 切换前 | 切换后 |
|---|---|---|
| **首屏渲染** | 32.1 s | **2.7 s** |
| 协议 | 全 HTTP/1.1 | **55/55 h2** |
| 压缩 | 仅 gzip | **49/56 br**（其余为 webp/无需压缩） |
| 单请求最慢 TTFB | 8000–20000 ms | **~1.1 s**（且为 webp，不再是模块） |
| 请求数 / 传输量 | 54 / 781 KB | 56 / 868 KB |

> 结论：卡顿根因是旧宿主的边缘抖动 + 无 h2，**不是游戏代码**；代码侧的首屏非阻塞（§3.14）与缓存头（§1.6）仍然有效，两者叠加后冷启动从「半分钟白屏」变成「3 秒内可玩」。

复测命令：

```powershell
curl.exe -sS --ssl-no-revoke --compressed -o NUL -w "ttfb=%{time_starttransfer}s total=%{time_total}s dl=%{size_download}B`n" https://www.carsin3b.com/src/data/models/jp.json
```