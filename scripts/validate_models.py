"""Validate all 10 generated model JSON shards, verify all 38 pack pools, report sizes, and export scripts/image_todo.csv."""

import csv
import gzip
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List, Set

from constants import ORIGIN_ORDER, VALID_BODY_STYLE_SET, VALID_PACK_TAGS, normalize_text
from top150_ssr_ur_spec import TOP150_BY_ID, TOP150_SSR_UR

REQUIRED_STATS_BIAS_KEYS = {"power", "handling", "reliability", "comfort", "style", "tuning"}

COLOR_NAME_MAP = {
    "#1d232a": "Obsidian Black",
    "#4a2024": "Oxblood Maroon",
    "#284032": "British Racing Green",
    "#c8a96e": "Brass Champagne",
    "#1e2126": "Jet Black",
    "#542225": "Burgundy Wine",
    "#2c3d4f": "Midnight Navy",
    "#c9bfa8": "Warm Ivory",
    "#d6cbb4": "Cream Beige",
    "#3b6b8c": "Steel Cerulean",
    "#a8332c": "Rosso Corsa Red",
    "#2b4d3f": "Deep Pine Green",
    "#8cb2b8": "Pastel Surf Blue",
    "#dcd8ce": "Championship White",
    "#8f2c27": "Rally Crimson",
    "#2e4866": "Wangan Midnight Blue",
    "#5e5749": "Olive Khaki",
    "#c98b32": "Ochre Amber",
    "#d9dce0": "Silver Metallic",
    "#2f455c": "Slate Blue",
    "#1e2226": "Graphite Black",
    "#7a2525": "Ruby Red",
    "#4c5c52": "Sage Metallic",
    "#e4e7eb": "Pearl White",
    "#24303c": "Anthracite Slate",
    "#345966": "Teal Metallic",
    "#59626b": "Gunmetal Grey",
    "#1c2026": "Matte Charcoal",
}


def parse_service_region_mixes(regions_js_path: Path) -> Dict[str, Dict[str, float]]:
    """Extract SERVICE_REGIONS originMix weights from src/data/regions.js."""
    text = regions_js_path.read_text(encoding="utf-8")
    mixes: Dict[str, Dict[str, float]] = {}
    # Match each region block inside SERVICE_REGIONS
    sr_section = text.split("export const SERVICE_REGIONS = [", 1)[1]
    blocks = re.findall(r"id:\s*'([A-Z_]+)'[\s\S]*?originMix:\s*\{([^}]+)\}", sr_section)
    for region_id, mix_body in blocks:
        pairs = re.findall(r"([A-Z_]+):\s*([0-9.]+)", mix_body)
        mixes[region_id] = {k: float(v) for k, v in pairs if float(v) > 0}
    return mixes


def describe_color(model: dict) -> str:
    tags = set(model.get("packTags", []))
    bs = model.get("bodyStyle", "")
    brand = model.get("brand", "").lower()
    if "ferrari" in brand or "alfa romeo" in brand:
        return "Rosso Corsa Red (#a8332c)"
    if "lamborghini" in brand:
        return "Giallo Orion Yellow (#e0b422)"
    if "wangan" in tags and "nissan" in brand:
        return "Midnight Bayside Blue (#1e4785)"
    if "wangan" in tags and ("toyota" in brand or "honda" in brand or "mazda" in brand):
        return "Championship White (#f0efe9)"
    if "rally" in tags and "subaru" in brand:
        return "World Rally Blue (#1c4ca3)"
    if "offroad" in tags and ("land rover" in brand or "jeep" in brand):
        return "Safari Olive Green (#4a5d3f)"
    if model.get("origin") == "CN" and model.get("yearStart", 2000) >= 2018:
        return "Glacier White (#e4e7eb)"

    cols = model.get("colors", [])
    if cols:
        c = cols[0].lower()
        cname = COLOR_NAME_MAP.get(c, "Factory Gloss")
        return f"{cname} ({c})"
    return "Silver Metallic (#d9dce0)"


def export_top150_tables(models: List[dict], todo_csv: Path, ssr_ur_csv: Path) -> int:
    """Export Top 150 SSR/UR showcase table & image_todo.csv from TOP150_SSR_UR."""
    by_id = {m["id"]: m for m in models}
    # Order: UR first, then SSR, preserving spec order inside each rarity
    ordered = sorted(
        enumerate(TOP150_SSR_UR, start=1),
        key=lambda x: (0 if x[1][1] == "UR" else 1, x[0]),
    )

    with ssr_ur_csv.open("w", encoding="utf-8", newline="") as f1, todo_csv.open(
        "w", encoding="utf-8", newline=""
    ) as f2:
        w1 = csv.DictWriter(
            f1,
            fieldnames=[
                "rank",
                "rarity",
                "category",
                "origin",
                "id",
                "brand",
                "name_zh",
                "name_en",
                "trim_zh",
                "trim_en",
                "yearStart",
                "bodyStyle",
                "suggested_color",
                "note",
            ],
            # LF endings: the repo normalizes text to LF (.gitattributes eol=lf).
            lineterminator="\n",
        )
        w2 = csv.DictWriter(
            f2,
            fieldnames=["id", "name_en", "yearStart", "bodyStyle", "suggested_color"],
            lineterminator="\n",
        )
        w1.writeheader()
        w2.writeheader()

        for rank, (_, entry) in enumerate(ordered, start=1):
            mid, rarity, cat, trim_zh, trim_en, sug_color, note = entry
            m = by_id[mid]
            w1.writerow(
                {
                    "rank": rank,
                    "rarity": rarity,
                    "category": cat,
                    "origin": m["origin"],
                    "id": mid,
                    "brand": m["brand"],
                    "name_zh": m["name"]["zh"],
                    "name_en": m["name"]["en"],
                    "trim_zh": trim_zh,
                    "trim_en": trim_en,
                    "yearStart": m["yearStart"],
                    "bodyStyle": m["bodyStyle"],
                    "suggested_color": sug_color,
                    "note": note,
                }
            )
            w2.writerow(
                {
                    "id": mid,
                    "name_en": f"{m['name']['en']} — {trim_en}",
                    "yearStart": m["yearStart"],
                    "bodyStyle": m["bodyStyle"],
                    "suggested_color": sug_color,
                }
            )
    return len(ordered)


def main() -> int:
    scripts_dir = Path(__file__).resolve().parent
    root_dir = scripts_dir.parent
    models_dir = root_dir / "src" / "data" / "models"
    manifest_path = models_dir / "manifest.json"
    csv_path = scripts_dir / "car_master_list.csv"
    regions_path = root_dir / "src" / "data" / "regions.js"
    todo_csv_path = scripts_dir / "image_todo.csv"

    errors: List[str] = []

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    csv_rows = list(csv.DictReader(csv_path.open("r", encoding="utf-8")))
    csv_ids = {r["id"] for r in csv_rows}

    # assetsEnabled is a REAL runtime switch (Phase 4, D4): it must mirror reality in BOTH
    # directions — true only while the WebP artwork is actually on disk, false otherwise.
    assets_dir = root_dir / "public" / "assets"
    asset_manifest_path = root_dir / "src" / "data" / "assetManifest.json"
    artwork_present = False
    artwork_detail = "assetManifest.json missing"
    if asset_manifest_path.is_file():
        try:
            am = json.loads(asset_manifest_path.read_text(encoding="utf-8"))
            car_ids = list(am.get("cars") or [])
            sil_ids = list(am.get("silhouettes") or [])
            pack_ids = list(am.get("packs") or [])
            bg_ids = list(am.get("bgs") or [])
            missing_files = [
                f"{kind}/{key}.webp"
                for kind, keys in (("cars", car_ids), ("silhouettes", sil_ids), ("packs", pack_ids), ("bgs", bg_ids))
                for key in keys
                if not (assets_dir / kind / f"{key}.webp").is_file()
            ]
            artwork_present = bool(car_ids) and not missing_files
            artwork_detail = f"{len(car_ids)} cars / {len(sil_ids)} silhouettes / {len(pack_ids)} packs / {len(bg_ids)} bgs"
            if missing_files:
                artwork_detail += f" | missing on disk: {len(missing_files)} (e.g. {missing_files[0]})"
        except (json.JSONDecodeError, OSError) as exc:
            artwork_detail = f"unreadable asset manifest: {exc}"
    assets_enabled = manifest.get("assetsEnabled")
    if assets_enabled is True and not artwork_present:
        errors.append(f"manifest.json assetsEnabled=true but the WebP artwork is incomplete: {artwork_detail}")
    if assets_enabled is False and artwork_present:
        errors.append(f"manifest.json assetsEnabled=false but the WebP artwork IS on disk ({artwork_detail}) — flip it to true")

    all_models: List[dict] = []
    seen_ids: Set[str] = set()
    seen_brand_name: Set[tuple] = set()
    by_origin: Dict[str, List[dict]] = defaultdict(list)

    raw_bytes_total = 0
    gzip_bytes_total = 0
    shard_stats = []

    for shard in manifest.get("shards", []):
        origin = shard["origin"]
        fpath = models_dir / shard["file"]
        raw_bytes = fpath.read_bytes()
        gz_bytes = gzip.compress(raw_bytes, compresslevel=9)
        raw_bytes_total += len(raw_bytes)
        gzip_bytes_total += len(gz_bytes)

        items = json.loads(raw_bytes.decode("utf-8"))
        if not isinstance(items, list):
            errors.append(f"{shard['file']} is not a JSON array")
            continue

        trims_sum = 0
        for m in items:
            mid = m.get("id", "")
            if not mid:
                errors.append(f"Empty id in {shard['file']}")
                continue
            if mid in seen_ids:
                errors.append(f"Duplicate id '{mid}' across shards")
            seen_ids.add(mid)

            brand = m.get("brand", "")
            name = m.get("name", {})
            n_zh = name.get("zh", "").strip() if isinstance(name, dict) else ""
            n_en = name.get("en", "").strip() if isinstance(name, dict) else ""
            if not brand or not n_zh or not n_en:
                errors.append(f"Missing brand/name.zh/name.en on {mid}")

            bn_key = (m.get("origin"), normalize_text(brand), normalize_text(n_en))
            if bn_key in seen_brand_name:
                errors.append(f"Duplicate same-origin (brand, name.en) on {mid}: {bn_key}")
            seen_brand_name.add(bn_key)

            y1 = m.get("yearStart")
            y2 = m.get("yearEnd")
            if not (isinstance(y1, int) and isinstance(y2, int) and 1886 <= y1 <= y2 <= 2026):
                errors.append(f"Invalid yearStart/yearEnd ({y1}, {y2}) on {mid}")

            w = m.get("weight")
            if not (isinstance(w, int) and 1 <= w <= 100):
                errors.append(f"Invalid weight {w} on {mid}")

            bs = m.get("bodyStyle")
            if bs not in VALID_BODY_STYLE_SET:
                errors.append(f"Invalid bodyStyle '{bs}' on {mid}")

            if m.get("image") != f"assets/cars/{mid}.webp":
                errors.append(f"Invalid image path '{m.get('image')}' on {mid}")

            bl = m.get("baseLife")
            if not (isinstance(bl, int) and 6 <= bl <= 55):
                errors.append(f"Invalid baseLife {bl} on {mid}")

            sb = m.get("statsBias")
            if not isinstance(sb, dict) or set(sb.keys()) != REQUIRED_STATS_BIAS_KEYS:
                errors.append(f"Invalid statsBias on {mid}")

            trims = m.get("trims")
            if not isinstance(trims, list) or len(trims) < 2:
                errors.append(f"Model {mid} has fewer than 2 trims")
            else:
                trims_sum += len(trims)
                for tr in trims:
                    if not tr.get("zh") or not tr.get("en") or (tr.get("weight", 0) <= 0):
                        errors.append(f"Invalid trim on {mid}: {tr}")

            all_models.append(m)
            by_origin[m["origin"]].append(m)

        shard_stats.append((origin, shard["file"], len(items), trims_sum, len(raw_bytes), len(gz_bytes)))

    if seen_ids != csv_ids:
        missing = csv_ids - seen_ids
        extra = seen_ids - csv_ids
        errors.append(f"CSV vs JSON ID mismatch: missing={len(missing)} extra={len(extra)}")

    total_trims = sum(len(m.get("trims", [])) for m in all_models)
    if not (7500 <= total_trims <= 10000):
        errors.append(f"Total sub-models (trims) {total_trims} outside 7,500-10,000 target range")

    # Verify all 38 pack pools
    sr_mixes = parse_service_region_mixes(regions_path)
    pack_pools = []

    # 1 Global
    pack_pools.append(("basic", "Global", len(all_models)))
    if len(all_models) < 1000:
        errors.append("Global pack pool too small")

    # 10 Origin packs
    for o in ORIGIN_ORDER:
        cnt = len(by_origin[o])
        pack_pools.append((f"mfg_{o.lower()}", f"Origin {o}", cnt))
        if cnt < 50:
            errors.append(f"Origin pack mfg_{o.lower()} pool too small: {cnt}")

    # 11 Street packs
    for sr_id, mix in sr_mixes.items():
        pool_cnt = sum(len(by_origin[orig]) for orig in mix.keys())
        pack_pools.append((f"street_{sr_id.lower()}", f"Street {sr_id}", pool_cnt))
        if pool_cnt < 100:
            errors.append(f"Street pack street_{sr_id.lower()} pool too small: {pool_cnt}")

    # 7 Specialty packs
    for tag in VALID_PACK_TAGS:
        cnt = sum(1 for m in all_models if tag in m.get("packTags", []))
        pack_pools.append((f"spec_{tag}", f"Specialty {tag}", cnt))
        if cnt < 35:
            errors.append(f"Specialty pack spec_{tag} has {cnt} < 35 models")

    # 3 Milestone tier packs (SSR+ proving ground / SSR+ auction / UR vault)
    def _year_min(m: dict) -> int:
        raw = m.get("yearMin", m.get("yearStart"))
        try:
            return int(raw)
        except (TypeError, ValueError):
            return 9999

    def _rarity(m: dict) -> str:
        return str(m.get("rarity") or "N")

    tier_ssr1_tags = ("wangan", "rally", "muscle", "hypercar")
    tier_ssr1_pool = [m for m in all_models if any(t in m.get("packTags", []) for t in tier_ssr1_tags)]
    tier_ssr1_high = [m for m in tier_ssr1_pool if _rarity(m) in ("SSR", "UR")]
    pack_pools.append(("tier_ssr1", "Tier SSR+ Speed", len(tier_ssr1_pool)))
    if len(tier_ssr1_pool) < 100:
        errors.append(f"Tier pack tier_ssr1 pool too small: {len(tier_ssr1_pool)}")
    if len(tier_ssr1_high) < 10:
        errors.append(f"Tier pack tier_ssr1 has only {len(tier_ssr1_high)} SSR/UR models")

    tier_ssr2_pool = [m for m in all_models if _year_min(m) <= 1999]
    tier_ssr2_high = [m for m in tier_ssr2_pool if _rarity(m) in ("SSR", "UR")]
    pack_pools.append(("tier_ssr2", "Tier SSR+ Auction", len(tier_ssr2_pool)))
    if len(tier_ssr2_pool) < 100:
        errors.append(f"Tier pack tier_ssr2 pool too small: {len(tier_ssr2_pool)}")
    if len(tier_ssr2_high) < 10:
        errors.append(f"Tier pack tier_ssr2 has only {len(tier_ssr2_high)} SSR/UR models")

    tier_ur_pool = [m for m in all_models if _rarity(m) == "UR"]
    pack_pools.append(("tier_ur", "Tier UR Vault", len(tier_ur_pool)))
    if len(tier_ur_pool) < 10:
        errors.append(f"Tier pack tier_ur UR pool too small: {len(tier_ur_pool)}")

    # 6 Era packs (year-window slices; model overlaps the window if its
    # production years intersect it, mirroring generator.js filter logic)
    def _year_max(m: dict) -> int:
        raw = m.get("yearMax", m.get("yearEnd"))
        try:
            return int(raw)
        except (TypeError, ValueError):
            return 0

    era_windows = [
        ("era_brass", "Era Brass", 1886, 1919),
        ("era_prewar", "Era Pre-War", 1920, 1949),
        ("era_golden", "Era Golden", 1950, 1969),
        ("era_turbo", "Era Turbo", 1970, 1989),
        ("era_modern", "Era Modern", 1990, 2009),
        ("era_contemporary", "Era Contemporary", 2010, 2026),
    ]
    for pid, label, y0, y1 in era_windows:
        cnt = sum(1 for m in all_models if _year_min(m) <= y1 and _year_max(m) >= y0)
        pack_pools.append((pid, label, cnt))
        # Threshold is 10, not 50: the brass era is genuinely small (32 models
        # in the catalogue) — the check only guards against a broken filter.
        if cnt < 10:
            errors.append(f"Era pack {pid} pool too small: {cnt}")


    # Verify Top 150 SSR/UR trims are injected into JSON shards
    by_id_map = {m["id"]: m for m in all_models}
    for mid, rarity, cat, trim_zh, trim_en, _col, _note in TOP150_SSR_UR:
        m = by_id_map.get(mid)
        if not m:
            errors.append(f"Top 150 model id missing in JSON: {mid}")
            continue
        matched = [t for t in m.get("trims", []) if t.get("en") == trim_en and t.get("rarity") == rarity]
        if not matched:
            errors.append(f"Top 150 trim missing or wrong rarity on {mid}: expected {rarity} '{trim_en}'")

    ssr_ur_csv_path = scripts_dir / "top150_ssr_ur.csv"
    todo_count = export_top150_tables(all_models, todo_csv_path, ssr_ur_csv_path)

    print("=" * 74)
    print("  CARS // 3B PHASE 3B JSON SHARDS VALIDATION REPORT")
    print("=" * 74)
    print(f"Total Base Generations : {len(all_models)}")
    print(f"Total Sub-Models(Trims): {total_trims} (avg {total_trims / len(all_models):.2f} / model)")
    print(f"Raw JSON Total Size    : {raw_bytes_total:,} bytes ({raw_bytes_total / 1024:.1f} KB / {raw_bytes_total / (1024*1024):.2f} MB)")
    print(f"Gzip-9 Total Size      : {gzip_bytes_total:,} bytes ({gzip_bytes_total / 1024:.1f} KB)")
    print(f"Exported Artwork List  : {todo_csv_path} ({todo_count} rows)")

    print("\n--- Per-Origin Shards ---")
    print(f"  {'Origin':<8s} {'File':<13s} {'Models':>6s} {'Trims':>6s} {'Raw KB':>9s} {'Gzip KB':>9s}")
    for o, fn, mc, tc, rb, gb in shard_stats:
        print(f"  {o:<8s} {fn:<13s} {mc:6d} {tc:6d} {rb/1024:8.1f}  {gb/1024:8.1f}")

    print("\n--- All 38 Pack Pool Sizes ---")
    for pid, label, cnt in pack_pools:
        print(f"  {pid:<16s} ({label:<18s}): {cnt:4d} models")

    print("=" * 74)
    if errors:
        print("VALIDATION FAILED:")
        for e in errors:
            print(f"  [FAIL] {e}")
        return 1
    print("VALIDATION PASSED: 0 errors across all 10 JSON shards and 38 packs!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
