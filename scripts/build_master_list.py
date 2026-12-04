"""Merge existing models, Wikidata records, and curated brand-timeline catalogs into scripts/car_master_list.csv and print a QC report."""

import csv
import importlib
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List, Set, Tuple

from constants import (
    CSV_COLUMNS,
    ERAS,
    ORIGIN_ORDER,
    ORIGIN_QUOTAS,
    VALID_BODY_STYLES,
    VALID_BODY_STYLE_SET,
    VALID_PACK_TAGS,
    VALID_PACK_TAG_SET,
    normalize_text,
)
from existing_loader import load_existing_models


def build_wikidata_index(wikidata_path: Path) -> Tuple[Set[str], Dict[str, int]]:
    """Build normalized name lookup keys from wikidata_raw.json."""
    keys: Set[str] = set()
    sitelink_map: Dict[str, int] = {}
    if not wikidata_path.exists():
        return keys, sitelink_map

    try:
        payload = json.loads(wikidata_path.read_text(encoding="utf-8"))
    except Exception:
        return keys, sitelink_map

    for rec in payload.get("records", []):
        en = normalize_text(rec.get("name_en", ""))
        zh = normalize_text(rec.get("name_zh", ""))
        make = normalize_text(rec.get("make_en", "")).replace(" motor company", "").replace(" motors", "").strip()
        sl = int(rec.get("sitelinks", 0))
        for k in (en, zh):
            if k:
                keys.add(k)
                sitelink_map[k] = max(sitelink_map.get(k, 0), sl)
        if make and en and not en.startswith(make):
            combo = f"{make} {en}".strip()
            keys.add(combo)
            sitelink_map[combo] = max(sitelink_map.get(combo, 0), sl)
    return keys, sitelink_map


def match_wikidata(brand: str, name_en: str, name_zh: str, wd_keys: Set[str]) -> bool:
    """Return True if this car/series matches a real Wikidata passenger car entry."""
    if not wd_keys:
        return False
    n_en = normalize_text(name_en)
    n_zh = normalize_text(name_zh)
    if n_en in wd_keys or n_zh in wd_keys:
        return True

    # Strip parenthetical generation suffixes e.g. "Toyota Corolla (E70)" -> "toyota corolla"
    base_en = normalize_text(re.sub(r"\([^)]*\)", "", name_en))
    if base_en and base_en in wd_keys:
        return True

    n_brand = normalize_text(brand.split("/")[0])
    if n_brand and base_en:
        # Try first 2-3 tokens (e.g. "toyota land cruiser")
        tokens = base_en.split()
        for n_tok in (2, 3, 4):
            if len(tokens) >= n_tok:
                cand = " ".join(tokens[:n_tok])
                if cand in wd_keys:
                    return True
    return False


def get_era_id(year_start: int) -> str:
    for era_id, _label, y_min, y_max in ERAS:
        if y_min <= year_start <= y_max:
            return era_id
    return "brass" if year_start < 1886 else "electric"


def main() -> int:
    scripts_dir = Path(__file__).resolve().parent
    root_dir = scripts_dir.parent
    models_dir = root_dir / "src" / "data" / "models"
    wikidata_path = scripts_dir / "wikidata_raw.json"
    out_csv = scripts_dir / "car_master_list.csv"

    # 1. Load existing 268 models (100% preserved)
    existing_rows = load_existing_models(models_dir)
    wd_keys, _ = build_wikidata_index(wikidata_path)

    rows: List[dict] = []
    seen_ids: Set[str] = set()
    seen_brand_name: Set[Tuple[str, str]] = set()
    skipped_dups: List[str] = []

    for r in existing_rows:
        seen_ids.add(r["id"])
        seen_brand_name.add((normalize_text(r["brand"]), normalize_text(r["name_en"])))
        rows.append(r)

    # 2. Load curated brand-timeline modules
    for origin in ORIGIN_ORDER:
        mod_name = f"catalog_data.{origin.lower()}"
        mod = importlib.import_module(mod_name)
        entries = getattr(mod, "ENTRIES", [])
        for entry in entries:
            cid, brand, name_zh, name_en, y_start, y_end, body_style, weight, tags = entry
            if cid in seen_ids:
                skipped_dups.append(f"DUP_ID {origin}:{cid}")
                continue
            bn_key = (normalize_text(brand), normalize_text(name_en))
            if bn_key in seen_brand_name:
                skipped_dups.append(f"DUP_NAME {origin}:{cid} ({brand} | {name_en})")
                continue

            clean_tags = [t for t in tags if t in VALID_PACK_TAG_SET]
            source = "wikidata+curated" if match_wikidata(brand, name_en, name_zh, wd_keys) else "curated_timeline"

            seen_ids.add(cid)
            seen_brand_name.add(bn_key)
            rows.append(
                {
                    "id": cid,
                    "origin": origin,
                    "brand": brand.strip(),
                    "name_zh": name_zh.strip(),
                    "name_en": name_en.strip(),
                    "year_start": int(y_start),
                    "year_end": int(y_end),
                    "body_style": body_style,
                    "weight": max(1, min(100, int(weight))),
                    "pack_tags": "|".join(dict.fromkeys(clean_tags)),
                    "source": source,
                }
            )

    # 3. Deterministic sort
    origin_rank = {o: i for i, o in enumerate(ORIGIN_ORDER)}
    rows.sort(key=lambda r: (origin_rank[r["origin"]], r["brand"].lower(), r["year_start"], r["id"]))

    # 4. Write UTF-8 CSV (LF line endings, matching .gitattributes eol=lf)
    with out_csv.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_COLUMNS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)

    # 5. Comprehensive QC validation & report
    errors: List[str] = []
    id_counts = Counter(r["id"] for r in rows)
    dup_ids = [k for k, v in id_counts.items() if v > 1]
    if dup_ids:
        errors.append(f"Duplicate IDs found: {dup_ids}")

    if not (1750 <= len(rows) <= 1900):
        errors.append(f"Total count {len(rows)} outside target range 1750-1900")

    existing_count = sum(1 for r in rows if r["source"] == "existing")
    if existing_count != len(existing_rows):
        errors.append(f"Existing model count mismatch: {existing_count} vs {len(existing_rows)}")

    by_origin: Dict[str, List[dict]] = defaultdict(list)
    for r in rows:
        by_origin[r["origin"]].append(r)
        if r["body_style"] not in VALID_BODY_STYLE_SET:
            errors.append(f"Invalid body_style '{r['body_style']}' on {r['id']}")
        if not r["name_zh"] or not r["name_en"] or not r["brand"]:
            errors.append(f"Blank name/brand on {r['id']}")
        if not (1886 <= r["year_start"] <= r["year_end"] <= 2026):
            errors.append(f"Invalid years {r['year_start']}-{r['year_end']} on {r['id']}")
        if not (1 <= r["weight"] <= 100):
            errors.append(f"Invalid weight {r['weight']} on {r['id']}")
        for tag in (t for t in r["pack_tags"].split("|") if t):
            if tag not in VALID_PACK_TAG_SET:
                errors.append(f"Invalid pack_tag '{tag}' on {r['id']}")

    print("=" * 72)
    print("  CARS // 3B PHASE 3A MASTER LIST QC REPORT")
    print("=" * 72)
    print(f"Output CSV       : {out_csv}")
    print(f"Total Models     : {len(rows)} (Target: 1,750 - 1,900)")
    print(f"Existing Kept    : {existing_count} / {len(existing_rows)} (100%)")
    print(f"Duplicate IDs    : {len(dup_ids)}")
    print(f"Skipped Curated  : {len(skipped_dups)}")
    if skipped_dups:
        for s in skipped_dups[:15]:
            print(f"  - {s}")

    src_counts = Counter(r["source"] for r in rows)
    print("\n--- Source Breakdown ---")
    for src, cnt in sorted(src_counts.items()):
        print(f"  {src:<20s}: {cnt:4d}")

    print("\n--- Origin Quotas & Civilian Ratios (weight >= 30) ---")
    print(f"  {'Origin':<8s} {'Count':>5s} {'Target':>6s} {'Range':>11s} {'Delta':>7s} {'Civilian%':>10s}")
    for o in ORIGIN_ORDER:
        items = by_origin[o]
        q = ORIGIN_QUOTAS[o]
        cnt = len(items)
        delta_pct = (cnt - q["target"]) / q["target"] * 100.0
        civ = sum(1 for r in items if r["weight"] >= 30)
        civ_pct = (civ / cnt * 100.0) if cnt else 0.0
        print(f"  {o:<8s} {cnt:5d} {q['target']:6d} {q['min']:>4d}-{q['max']:<4d}   {delta_pct:+6.1f}% {civ_pct:8.1f}%")
        if not (q["min"] <= cnt <= q["max"]):
            errors.append(f"Origin {o} count {cnt} outside ±10% range [{q['min']}, {q['max']}]")
        if civ_pct < 60.0:
            errors.append(f"Origin {o} civilian ratio {civ_pct:.1f}% < 60.0%")

    print("\n--- Historical Era Distribution ---")
    era_counts = Counter(get_era_id(r["year_start"]) for r in rows)
    for era_id, label, _, _ in ERAS:
        print(f"  {label:<28s}: {era_counts[era_id]:4d}")

    print("\n--- 7 Specialty Pack Tags (Target >= 35 each) ---")
    tag_counts = Counter()
    for r in rows:
        for t in r["pack_tags"].split("|"):
            if t:
                tag_counts[t] += 1
    for t in VALID_PACK_TAGS:
        cnt = tag_counts[t]
        status = "OK" if cnt >= 35 else "LOW!"
        print(f"  {t:<12s}: {cnt:4d}  [{status}]")
        if cnt < 35:
            errors.append(f"Specialty tag '{t}' has {cnt} < 35 models")

    print("\n--- Body Style Coverage (36 Enums) ---")
    bs_counts = Counter(r["body_style"] for r in rows)
    unused_bs = [bs for bs in VALID_BODY_STYLES if bs_counts[bs] == 0]
    for bs in VALID_BODY_STYLES:
        print(f"  {bs:<22s}: {bs_counts[bs]:4d}")
    if unused_bs:
        print(f"  Unused body_styles: {unused_bs}")

    print("\n--- Top 5 Highest-Weight Models Per Origin ---")
    for o in ORIGIN_ORDER:
        top5 = sorted(by_origin[o], key=lambda r: (-r["weight"], r["year_start"], r["id"]))[:5]
        summary = ", ".join(f"{r['name_en']} (w={r['weight']})" for r in top5)
        print(f"  {o:<8s}: {summary}")

    print("=" * 72)
    if errors:
        print("QC FAILED with errors:")
        for e in errors:
            print(f"  [FAIL] {e}")
        return 1
    print("QC PASSED: All constraints satisfied!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
