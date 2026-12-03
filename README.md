# 1 in 3 Billion — Cars in History (`Cars // 3B`)

A zero-build, pure-browser retro automotive print-magazine card-collecting game covering **1886–2026** (~3 billion cars produced in human history). Features 1,801 vehicle models across 10 manufacturing-origin JSON shards, 11 global service regions, 32 pack types (including R+ Deluxe & Limited Specialty editions), deterministic 60-bit Crockford Base32 offline share codes, Web Audio procedural sound effects, 6-axis interactive radar charts, and high-resolution magazine poster PNG export.

## Tech Stack

- **Zero-build static site**: Native ES Modules (`<script type="module">`), Vanilla JS, CSS, Canvas 2D, SVG, and Web Audio API.
- **No bundler or Node.js runtime required** for serving or deployment.

## Local Development & Self-Test

Serve the repository root over HTTP (opening `index.html` via `file://` is blocked by browser `fetch` / ES module CORS rules):

```bash
python -m http.server 8765
```

- Game URL: `http://localhost:8765/`
- Automated self-test suite: `http://localhost:8765/?selftest=1` (verifies drop rates, v1/v2 share-code roundtrips, all packs, anti-monoculture caps, save migration, and asset manifest integrity).

## Static Deployment (GitHub → Cloudflare Pages / EdgeOne Pages)

Both platforms deploy directly from the GitHub repository root with **no build step**:

- **Build command**: *(leave empty)*
- **Output / Publish directory**: `.` (repository root)
- **Root directory**: `/`

Platform-specific HTTP response headers and caching rules are preconfigured:
- **Cloudflare Pages**: [`_headers`](./_headers)
- **Tencent Cloud EdgeOne Pages**: [`edgeone.json`](./edgeone.json)

## Directory Layout

- `index.html` — Single-page entry point, masthead, HUD, dock, drawer, and modal containers
- `src/` — ES modules (`main.js`, `engine/`, `data/`, `render/`, `ui/`, `audio/`, `i18n/`)
- `src/data/models/` — 10 sharded vehicle JSON datasets (`1,801` models / `8,414` trims) + `manifest.json`
- `public/assets/` — Optimized WebP artwork (`cars/`, `silhouettes/`, `packs/`, `bgs/`)
- `styles/` — Retro print-magazine CSS (`tokens.css`, `layout.css`, `pack.css`, `card.css`)
- `scripts/` — Python data/asset pipeline & validation scripts
- `PROJECT_CONTEXT.md` — Full architecture & invariant reference
