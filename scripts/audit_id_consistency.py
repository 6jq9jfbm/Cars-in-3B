"""Audit id <-> name_en / name_zh / brand consistency across car_master_list.csv and src/data/models/*.json."""

import argparse
import csv
import json
import re
import sys
import unicodedata
from pathlib import Path
from typing import List, Tuple


BRAND_ALIASES = {
    "vw": ("volkswagen", "vw"),
    "mb": ("mercedes", "benz"),
    "chevy": ("chevrolet", "chevy"),
    "gwm": ("great wall", "haval", "tank", "ora"),
    "faw": ("faw", "hongqi", "bestune"),
    "gac": ("gac", "trumpchi", "aion", "hyper"),
    "baic": ("baic", "beijing"),
    "baw": ("baw", "beijing"),
    "tj": ("tianjin", "faw"),
    "datsun": ("datsun", "nissan"),
    "nissan": ("nissan", "datsun"),
    "daewoo": ("daewoo", "chevrolet"),
    "polski": ("polski", "fso", "fiat"),
    "ih": ("international",),
    "vaz": ("vaz", "lada"),
}

CHASSIS_AND_REGION_TOKENS = {
    "cn", "us", "jp", "uk", "kr", "in", "br", "au", "eu", "latam", "ev", "gt", "rs",
    "cc", "cd", "ca", "gm", "ex", "ck", "dsm", "sg", "jb23", "jb64", "kp61", "gt4",
    "zzw30", "xa30", "xa50", "xw30", "gt86", "ze0", "t30", "y31", "bc", "bg", "bl", "bm",
    "gh", "gp", "gu", "fj40", "n10", "xv20", "ef8", "sb1", "ep3", "fd2", "cl9", "re", "rw",
    "cr", "cv", "fc", "fk8", "rd1", "l040", "v60", "v80", "ca71", "es300", "gs300", "sc300",
    "lx470", "rx300", "is250", "w163", "w167", "x253", "e85", "e83", "e71", "f48", "4l", "8r",
    "2k", "b5", "s1", "s2", "s3", "ta", "v6", "t16", "ems", "qv", "mehari", "bebe",
    "mk1", "mk2", "mk3", "mk4", "mk5", "mk6", "mk7", "mk8", "1", "2", "3", "4", "5", "6",
    "early", "modern", "classic", "new", "old", "sedan", "wagon", "coupe", "van", "pickup",
    "suv", "mini", "kei", "check", "series", "type", "model", "5li", "3li", "ml", "axela",
    "westfalia", "sf5", "tico", "xd", "nb", "fc3s", "fb", "gr", "ek", "de", "fr", "it",
    "2000", "2007", "2017", "2005", "1971", "1997", "2015", "2020", "2024", "1894", "1908",
}


def strip_accents(s: str) -> str:
    return "".join(
        c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)
    )


def check_records(records: List[dict], label: str) -> Tuple[int, List[str]]:
    errors: List[str] = []
    seen_ids = set()

    for r in records:
        cid = r["id"]
        brand = r["brand"]
        name_en = r["name_en"]
        name_zh = r["name_zh"]

        if not re.match(r"^[a-z0-9_]+$", cid):
            errors.append(f"[{label}] Invalid ID format: {cid}")
        if cid in seen_ids:
            errors.append(f"[{label}] Duplicate ID: {cid}")
        seen_ids.add(cid)

        if not brand.strip() or not name_en.strip() or not name_zh.strip():
            errors.append(f"[{label}] Blank brand/name on {cid}")
            continue

        hay_en = strip_accents(f"{brand} {name_en}".lower())
        hay_compact = re.sub(r"[^a-z0-9]+", "", hay_en)
        hay_zh_compact = re.sub(r"\s+", "", name_zh.lower())

        tokens = [t for t in cid.split("_") if len(t) >= 2 and not t.isdigit()]
        unmatched = []
        for t in tokens:
            if t in CHASSIS_AND_REGION_TOKENS:
                continue
            if t in hay_compact or t in hay_zh_compact:
                continue
            if len(t) >= 4 and t[:4] in hay_compact:
                continue
            aliases = BRAND_ALIASES.get(t, ())
            if any(re.sub(r"[^a-z0-9]+", "", a) in hay_compact for a in aliases):
                continue
            unmatched.append(t)

        if unmatched:
            errors.append(
                f"[{label}] Mismatch {cid}: brand='{brand}', en='{name_en}', zh='{name_zh}', unmatched={unmatched}"
            )

    return len(records), errors


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check-json", action="store_true", help="Also audit src/data/models/*.json")
    args = parser.parse_args()

    scripts_dir = Path(__file__).resolve().parent
    root_dir = scripts_dir.parent

    csv_rows = list(csv.DictReader((scripts_dir / "car_master_list.csv").open("r", encoding="utf-8")))
    total, errors = check_records(csv_rows, "CSV")
    print(f"Audited CSV ({total} models): {len(errors)} mismatches")

    if args.check_json:
        manifest = json.loads((root_dir / "src/data/models/manifest.json").read_text(encoding="utf-8"))
        json_rows = []
        for shard in manifest["shards"]:
            items = json.loads((root_dir / "src/data/models" / shard["file"]).read_text(encoding="utf-8"))
            for m in items:
                json_rows.append(
                    {
                        "id": m["id"],
                        "brand": m["brand"],
                        "name_en": m["name"]["en"],
                        "name_zh": m["name"]["zh"],
                    }
                )
        j_total, j_errors = check_records(json_rows, "JSON")
        print(f"Audited JSON ({j_total} models): {len(j_errors)} mismatches")
        errors.extend(j_errors)

    for e in errors[:30]:
        print(" ", e)
    if errors:
        return 1
    print("ID CONSISTENCY AUDIT PASSED: 0 mismatches!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
