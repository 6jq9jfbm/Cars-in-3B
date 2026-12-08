"""Batch-sync v2 car master list metadata into src/data/models/*.json shards."""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "scripts" / "car_master_list_v2.csv"
MODELS_DIR = ROOT / "src" / "data" / "models"
MANIFEST_PATH = MODELS_DIR / "manifest.json"
ASSET_MANIFEST_PATH = ROOT / "src" / "data" / "assetManifest.json"
PUBLIC_ASSETS_DIR = ROOT / "public" / "assets"

SYNC_FIELDS = ("rarity", "rarity_score", "sprite_tier", "sprite_id", "fallback_tpl")


def main() -> int:
    if not CSV_PATH.is_file():
        print(f"ERROR: Missing CSV at {CSV_PATH}", file=sys.stderr)
        return 1

    csv_by_id: dict[str, dict[str, str]] = {}
    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row_num, row in enumerate(reader, start=2):
            car_id = (row.get("id") or "").strip()
            if not car_id:
                print(f"ERROR: Empty id at CSV line {row_num}", file=sys.stderr)
                return 1
            if car_id in csv_by_id:
                print(f"ERROR: Duplicate id {car_id!r} at CSV line {row_num}", file=sys.stderr)
                return 1
            for field in SYNC_FIELDS:
                val = (row.get(field) or "").strip()
                if not val:
                    print(f"ERROR: Empty {field!r} for id {car_id!r} at CSV line {row_num}", file=sys.stderr)
                    return 1
            csv_by_id[car_id] = row

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    shards = manifest.get("shards", [])
    if not shards:
        print("ERROR: No shards listed in manifest.json", file=sys.stderr)
        return 1

    matched_ids: set[str] = set()
    updated_models: list[dict] = []

    for shard_info in shards:
        shard_path = MODELS_DIR / shard_info["file"]
        data = json.loads(shard_path.read_text(encoding="utf-8"))
        for model in data:
            mid = model.get("id")
            if mid not in csv_by_id:
                print(f"ERROR: Shard {shard_info['file']} has id {mid!r} missing from CSV", file=sys.stderr)
                return 1
            row = csv_by_id[mid]
            model["rarity"] = row["rarity"].strip()
            model["rarity_score"] = float(row["rarity_score"].strip())
            model["sprite_tier"] = row["sprite_tier"].strip()
            model["sprite_id"] = row["sprite_id"].strip()
            model["fallback_tpl"] = row["fallback_tpl"].strip()
            matched_ids.add(mid)
            updated_models.append(model)

        # Shards are stored minified on a single line (no trailing newline) to match
        # the committed format in src/data/models/*.json — a pretty-printed rewrite
        # would blow the diff up to ~150k lines for every shard.
        shard_path.write_text(
            json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n"
        )

    unmatched_csv = set(csv_by_id.keys()) - matched_ids
    if unmatched_csv:
        print(f"ERROR: {len(unmatched_csv)} CSV IDs not found in shards: {sorted(unmatched_csv)[:10]}", file=sys.stderr)
        return 1

    asset_manifest = json.loads(ASSET_MANIFEST_PATH.read_text(encoding="utf-8"))
    car_set = set(asset_manifest.get("cars", []))
    sil_set = set(asset_manifest.get("silhouettes", []))

    cars_hits = 0
    sil_direct_hits = 0
    sil_fallback_hits = 0
    unresolved: list[str] = []
    missing_disk: list[str] = []

    for model in updated_models:
        sid = model["sprite_id"]
        ft = model["fallback_tpl"]
        if sid in car_set:
            cars_hits += 1
            disk_path = PUBLIC_ASSETS_DIR / "cars" / f"{sid}.webp"
            if not disk_path.is_file():
                missing_disk.append(str(disk_path))
        elif sid in sil_set:
            sil_direct_hits += 1
            disk_path = PUBLIC_ASSETS_DIR / "silhouettes" / f"{sid}.webp"
            if not disk_path.is_file():
                missing_disk.append(str(disk_path))
        elif ft in sil_set:
            sil_fallback_hits += 1
            disk_path = PUBLIC_ASSETS_DIR / "silhouettes" / f"{ft}.webp"
            if not disk_path.is_file():
                missing_disk.append(str(disk_path))
        else:
            unresolved.append(model["id"])

    print(
        f"Synced {len(updated_models)} models across {len(shards)} shards: "
        f"cars={cars_hits}, silhouettes_direct={sil_direct_hits}, "
        f"silhouettes_fallback={sil_fallback_hits}, unresolved={len(unresolved)}, "
        f"missing_disk={len(missing_disk)}"
    )

    if unresolved:
        print(f"ERROR: Unresolved model IDs: {unresolved[:10]}", file=sys.stderr)
        return 1
    if missing_disk:
        print(f"ERROR: Missing disk files: {missing_disk[:10]}", file=sys.stderr)
        return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
