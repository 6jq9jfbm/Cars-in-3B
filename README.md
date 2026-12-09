# 1 in 3 Billion — Cars in History (`Cars // 3B`)

**Live site: <https://www.carsin3b.com/>**

A zero-build, pure-browser retro automotive print-magazine card-collecting game covering **1886–2026** (~3 billion cars produced in human history). Features 1,803 vehicle models across 10 manufacturing-origin JSON shards, 11 global service regions, 38 pack types (1 global + 10 manufacturing + 11 street + 7 Limited Specialty + 3 milestone tier + 6 era packs; R+ Deluxe grades on origin, specialty and era packs), a 36-entry Historic Icon codex with curated legend cards, deterministic 60-bit Crockford Base32 offline share codes, Web Audio procedural sound effects, 6-axis interactive radar charts, and high-resolution magazine poster PNG export.

Every card also carries an **80s yearbook archive plate** — `PLATE // 独立绘本`, `SERIES // 同系实绘` or `FIG.xx // 形制图例` — resolved dynamically from the artwork file that will actually load, never from rarity.

## Recent Highlights

- **Concours Atelier & 80s Newsprint dual themes (`v0.3`)** — defaults to the new **Concours Atelier** gallery aesthetic (porcelain cards, midnight-navy & champagne-gold accents, floating pill dock, Bento spec capsules, museum gallery pedestal, collector chest case) while keeping the classic **80s Newsprint** tabloid one tap away via `#themeBtn` or the settings drawer.
- **Instant first paint & resilient asset loading** — the magazine cover renders from the asset manifest + two-stage lossless local save (`loadStateShell()` + `hydrateStateCards()`), while the 1,803-model database streams in behind it (tapping open queues automatically until shards land), paired with automatic image retries and uniform borderless 38-pack cutouts.
- **SSR / UR pull showcase** — a full-screen retro special-issue fanfare (hazard tape slam, rarity crest drop, framed live-car archive plate, radial print rays, Canvas shockwave) plays on any SSR/UR pull, spotlighting the strongest card of a 10-pull; tap, Space, Enter, Esc or the timeout dismisses it. Skipped entirely under `prefers-reduced-motion`.
- **2-card SSR milestone packs** — `Top Gear Pack` and `Auction House` now ship 2 cards each (was 3), keeping 85% SSR / 15% UR per card.
- **Yearbook archive filing** (`PLATE` / `SERIES` / `FIG.`) on catalogue cards, reveal cards and detail dialogs, plus a plate count, a "plates only" filter and a filing-rules overlay in the collection view.
- **First-visit pre-roll** — with no local save, the first three packs come from a curated pool of cars that own dedicated artwork, preloaded while the page settles; every later pack is pre-rolled and its images fetched before you tap.
- **Rarity signal masking** — tapping a pack reveals the upcoming rarity banner while the card art finishes loading, so the flip never stalls on a blank frame.
- **Milestone guarantees shown in-game** — the chest dialog prints the Lv20 guaranteed SSR+ pack and the Lv50 guaranteed UR vault pack with live progress.
- **Mid-screen action row** — `Open pack`, `Next card` and `Open again` render inline right under the pack cover or the revealed card (roughly the middle of the screen) and only stick to the bottom edge when the content is taller than the viewport, so the button is always in reach without sitting at the very bottom.

## Tech Stack

- **Zero-build static site**: Native ES Modules (`<script type="module">`), Vanilla JS, CSS, Canvas 2D, SVG, and Web Audio API.
- **No bundler or Node.js runtime required** for serving or deployment.

## Local Development & Self-Test

Serve the repository root over HTTP (opening `index.html` via `file://` is blocked by browser `fetch` / ES module CORS rules):

```bash
python -m http.server 8765
```

- Game URL: `http://localhost:8765/` (production build: <https://www.carsin3b.com/>)
- Automated self-test suite: `http://localhost:8765/?selftest=1` — renders a JSON report into the top-left `#selfTestResult` element. It covers drop rates, v1/v2/v3 share-code roundtrips, all 38 packs, anti-monoculture caps, save migration, tier milestone grants, two-stage gacha consistency, first-visit starter recipes, and asset manifest integrity. Latest verified run: `allPassed: true` (1,801 models / 32 packs / 36 legends).
- Data validation without a browser: `python scripts/validate_models.py` (all 10 shards + all 38 pack pools + asset-manifest invariants) and `python scripts/audit_id_consistency.py`.

## Static Deployment (GitHub → Cloudflare Pages)

Deploys directly from the GitHub repository root with **no build step**:

- **Build command**: *(leave empty)*
- **Output / Publish directory**: `.` (repository root)
- **Root directory**: `/`

**Hosting pipeline**: domain registered and resolved by [Nameslink](https://www.nameslink.com), site served by **Cloudflare Pages** (edge cache + HTTP/2 + Brotli). Response headers and caching rules live in [`_headers`](./_headers).

> The previous host (Tencent Cloud EdgeOne Makers) was retired on 2026-12-05 for intermittent 8–20 s edge latency and no 304 support; its `edgeone.json` config has been removed from the repo.

## Bilibili Toy Deployment (中文版封面)

Toy 是 B 站的网页互动内容发布平台，通过上传 **zip 包** 而不是 git 部署。页面跑在 `/toy/<slug>/` 子路径下，所以包内资源必须用相对路径。

```bash
# 1. 生成发布包（只拷运行期文件，排除 _previews/ 等管线产物）
python scripts/build_toy_package.py            # -> dist/toy/ + dist/cars3b-toy-<version>.zip

# 2. 生成封面与图标（poster 1200x900 / icon 512x512，由项目自己的素材拼成）
python scripts/make_toy_artwork.py            # -> dist/toy-art/poster.png, icon.png

# 3. 官方预检（零依赖，报 ERROR 就发不出去，WARN 要逐条说给用户）
python scripts/toy/toy_doctor.py dist/cars3b-toy-<version>.zip --poster dist/toy-art/poster.png --slug <slug> --json
```

当前包体：**406 个文件 / 17.5 MB 原始 / 15.3 MB zip**（已排除 `public/assets/cars/_previews/` 7.18 MB 管线产物）。

发布流程（官方 CLI，两段式）：先不加 `--yes` 跑取预览链接 → 用户在浏览器里检查 → 确认后才加 `--yes` 提交审核。

- 封面与图标是两个独立字段，都要是本地 `.png/.jpg/.jpeg`（封面建议 4:3 横图 1200×900）。
- 页面地址的 `slug` 发布后不可修改，只能用 `[A-Za-z0-9_-]`，最长 64 字节。
- 分享链接要带 `index.html`：`https://www.bilibili.com/toy/<slug>/index.html`。
- 提交后进审核（审核中 / 已发布 / 未通过 / 超时），不是发完就能看到。
- **安全区适配**：接入官方 Toy SDK（`src/platform/toySafeArea.js`，只在 Toy 宿主加载），把平台安全区写进 CSS 变量，顶部 masthead 与底部 dock 自动避让新版详情页的 chrome；普通站点完全不受影响（不加载 SDK、布局像素不变）。

## Directory Layout

- `index.html` — Single-page entry point, masthead, HUD, dock, drawer, and modal containers
- `src/` — ES modules (`main.js`, `engine/`, `data/`, `render/`, `ui/`, `audio/`, `i18n/`)
- `src/data/carArt.js` — Yearbook archive filing: `resolveCarArt()` picks PLATE / SERIES / FIG., plus the `FIG.01–FIG.64` numbers and bilingual form names for the 64 silhouette templates
- `src/data/models/` — 10 sharded vehicle JSON datasets (`1,803` models / `8,420` trims) + `manifest.json`
- `scripts/car_master_list_v2.csv` — Master vehicle table (`sprite_id` / `fallback_tpl` / `sprite_name_zh` live here; the shards are generated from it)
- `public/assets/` — Optimized WebP artwork (`cars/` 252, `silhouettes/` 64, `packs/` 38, `bgs/` 6)
- `styles/` — Retro print-magazine CSS (`tokens.css`, `layout.css`, `pack.css`, `card.css`)
- `scripts/` — Python data/asset pipeline & validation scripts
- `PROJECT_CONTEXT.md` — Full architecture & invariant reference, data tables, acceptance criteria, and a dated list of known defects (§7)
- `LICENSE` — Dual license: source code under GPL-3.0; artwork & game data under CC BY-NC-SA 4.0

## Changing Vehicle Data

`sprite_id` / `fallback_tpl` / `sprite_name_zh` are authored in **`scripts/car_master_list_v2.csv`** and mirrored into the shard JSON by `python scripts/sync_car_master_v2.py`.

> ✅ The master CSV is **tracked in this repo** (`scripts/car_master_list_v2.csv`, 1,803 rows), so every clone and every collaborator gets the same source of truth. It is the only file promoted out of the local-only `raw/` workspace — see "Local-only Assets" below.

When retargeting a car to a different silhouette template:

1. Update `sprite_id` **and** `fallback_tpl` (keep them equal for `tpl_*` values) and refresh `sprite_name_zh` in the CSV.
2. Apply the same `sprite_id` / `fallback_tpl` change to the car's record in `src/data/models/<origin>.json`.
3. Edit the shards as **targeted string replacement** — the files are minified and hold Python-style float literals such as `56.0`, so a full re-serialize would rewrite the whole file.
4. If a template's display name changes, update both the CSV `sprite_name_zh` (all rows using it) and `FIGURE_FORM_LABELS` in `src/data/carArt.js` (drop the trailing 「模板」).

Then run `python scripts/sync_car_master_v2.py` (batch-sync the CSV's `rarity` / `rarity_score` / `sprite_tier` / `sprite_id` / `fallback_tpl` into the shards), `python scripts/validate_models.py` (expect `0 errors`) and `python scripts/audit_id_consistency.py`.

## Local-only Assets

`raw/` is a **local working directory that is gitignored on purpose** — it holds the AI-generated source artwork (2×2 sheets, silhouette templates, pack covers, era backdrops, UI art) and the promo-video project, together with `node_modules/` and a bundled Node runtime (~1.5 GB). None of it is in GitHub, and none of it is needed to run the game: the optimized WebP under `public/assets/` is what ships.

- **The one exception is the master vehicle table**, which now lives in the repo at `scripts/car_master_list_v2.csv`.
- To re-cut artwork or rebuild pack covers, copy the needed `raw/` folder from the author's machine (or regenerate it from the prompts in `scripts/art_prompt_pack.md`), then run the pipeline scripts against `public/assets/`.
- After any artwork change, commit only `public/assets/**` + `src/data/assetManifest.json` + the touched `src/data/models/*.json` — never `raw/`.

## Artwork Pipeline

The 252 car photos / 64 silhouettes / 38 pack covers / 6 era backdrops are produced offline with Python helpers:

- `scripts/build_cars.py` — cut a 2×2 AI-generated sheet into 800×400 transparent WebPs (flood-fill white background, bottom-aligned wheels)
- `scripts/build_packs_and_bgs.py` — pack-cover cutouts + era backdrops, then regenerate `src/data/assetManifest.json`
- `scripts/sync_sprite_ids.py` — point each model's `sprite_id` at its own new artwork (idempotent; run after adding images) and write the same value back into the master CSV, so the master list never lags behind the shards
- `scripts/art_gap_priority.csv` — prioritized list of vehicles still waiting for dedicated artwork
- `scripts/art_prompt_pack.md` — ready-to-paste Gemini prompts for the next 2×2 sheets
- `scripts/art_prompts_copy_paste.txt` — plain-text version: the 7 prompts in S1–S7 order, one block per separator

## License

See [LICENSE](./LICENSE): source code is licensed under **GPL-3.0**; vehicle artwork, UI art, pack configurations and the vehicle database are licensed under **CC BY-NC-SA 4.0**. Commercial use of the assets/data requires separate permission.
