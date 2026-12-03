"""Fetch real passenger car models from Wikidata SPARQL API with fast queries, pagination, retries, and polite throttling."""

import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Dict, List, Optional

SPARQL_ENDPOINT = "https://query.wikidata.org/sparql"
USER_AGENT = "Cars3BMasterListBuilder/1.0 (https://github.com/cars3b-project; cars3b@example.org) Python/3.12"

# Map Wikidata country QIDs to our 10 manufacturing origins
ORIGIN_COUNTRY_GROUPS = [
    ("JP", ["Q17"]),
    ("US", ["Q30"]),
    ("CN", ["Q148"]),
    ("DE", ["Q183", "Q213", "Q29"]),
    ("KR_IN", ["Q884", "Q668"]),
    ("UK", ["Q145"]),
    ("FR", ["Q142", "Q218"]),
    ("IT", ["Q38"]),
    ("RU_USSR", ["Q159", "Q15180", "Q36", "Q212", "Q403"]),
    ("NORDIC", ["Q34", "Q33", "Q20", "Q35"]),
]

COUNTRY_QID_TO_ORIGIN: Dict[str, str] = {}
for _origin, _qids in ORIGIN_COUNTRY_GROUPS:
    for _q in _qids:
        COUNTRY_QID_TO_ORIGIN[_q] = _origin

# Fast SPARQL query: avoids expensive P279* wildcard paths & UNION by querying P176->P17 directly
# (and a second quick pass for P495) with direct class exclusions.
SPARQL_BY_MAKE_COUNTRY = """
SELECT ?item ?itemLabelEn ?itemLabelZh ?makeLabelEn ?countryId ?startYear ?endYear ?sitelinks WHERE {{
  VALUES ?country {{ {country_values} }}
  ?make wdt:P17 ?country .
  ?item wdt:P176 ?make .
  ?item wdt:P31 wd:Q3231690 .
  ?item wikibase:sitelinks ?sitelinks .
  FILTER(?sitelinks >= {min_sitelinks})
  FILTER NOT EXISTS {{ ?item wdt:P31 wd:Q34493 }}
  FILTER NOT EXISTS {{ ?item wdt:P31 wd:Q5638 }}
  FILTER NOT EXISTS {{ ?item wdt:P31 wd:Q43193 }}
  FILTER NOT EXISTS {{ ?item wdt:P31 wd:Q39495 }}
  FILTER NOT EXISTS {{ ?item wdt:P31 wd:Q1124769 }}
  FILTER NOT EXISTS {{ ?item wdt:P31 wd:Q17107666 }}
  FILTER NOT EXISTS {{ ?item wdt:P31 wd:Q673687 }}
  BIND(STRAFTER(STR(?country), "http://www.wikidata.org/entity/") AS ?countryId)
  OPTIONAL {{ ?item wdt:P571 ?inc . }}
  OPTIONAL {{ ?item wdt:P580 ?st . }}
  OPTIONAL {{ ?item wdt:P576 ?diss . }}
  OPTIONAL {{ ?item wdt:P582 ?en . }}
  BIND(COALESCE(YEAR(?st), YEAR(?inc)) AS ?startYear)
  BIND(COALESCE(YEAR(?en), YEAR(?diss)) AS ?endYear)
  OPTIONAL {{ ?item rdfs:label ?itemLabelEn . FILTER(LANG(?itemLabelEn) = "en") }}
  OPTIONAL {{ ?item rdfs:label ?itemLabelZh . FILTER(LANG(?itemLabelZh) IN ("zh-hans", "zh-cn", "zh")) }}
  OPTIONAL {{ ?make rdfs:label ?makeLabelEn . FILTER(LANG(?makeLabelEn) = "en") }}
}}
LIMIT {limit}
OFFSET {offset}
"""

EXCLUDE_KEYWORDS = (
    "truck", "semi", "tractor", "bus ", "coach", "motorcycle", "motorbike", "scooter",
    "concept", "prototype", "formula one", "formula 1", "grand prix", "race car",
    "racing car", "tank", "armored", "armoured", "locomotive", "bicycle", "moped",
    "卡车", "重卡", "半挂", "巴士", "公交", "拖拉机", "摩托", "概念车", "方程式", "赛车",
)


def is_valid_passenger_car(name_en: str, name_zh: str) -> bool:
    low = f" {name_en.lower()} {name_zh.lower()} "
    for kw in EXCLUDE_KEYWORDS:
        if kw in low:
            return False
    return True


def run_sparql(query: str, max_retries: int = 2) -> dict:
    params = urllib.parse.urlencode({"query": query, "format": "json"}).encode("utf-8")
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/sparql-results+json",
        "Content-Type": "application/x-www-form-urlencoded",
    }
    last_err: Optional[Exception] = None
    for attempt in range(1, max_retries + 1):
        req = urllib.request.Request(SPARQL_ENDPOINT, data=params, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                raw = resp.read().decode("utf-8")
                return json.loads(raw)
        except urllib.error.HTTPError as exc:
            last_err = exc
            body = exc.read(300).decode("utf-8", errors="ignore")
            print(f"  [HTTP {exc.code}] attempt {attempt}/{max_retries}: {body.strip()}", file=sys.stderr)
            if exc.code in (403, 400):
                raise
            time.sleep(2.0 * attempt)
        except Exception as exc:
            last_err = exc
            print(f"  [ERR] attempt {attempt}/{max_retries}: {exc}", file=sys.stderr)
            time.sleep(1.5 * attempt)
    raise RuntimeError(f"SPARQL query failed after {max_retries} retries: {last_err}")


def parse_binding(b: dict, default_origin: str) -> Optional[dict]:
    uri = b.get("item", {}).get("value", "")
    qid = uri.rsplit("/", 1)[-1] if "/" in uri else uri
    if not qid:
        return None
    name_en = b.get("itemLabelEn", {}).get("value", "").strip()
    if not name_en:
        return None
    name_zh = b.get("itemLabelZh", {}).get("value", "").strip()
    if not is_valid_passenger_car(name_en, name_zh):
        return None
    make_en = b.get("makeLabelEn", {}).get("value", "").strip()
    c_id = b.get("countryId", {}).get("value", "").strip()
    origin = COUNTRY_QID_TO_ORIGIN.get(c_id, default_origin)

    def _int(key: str) -> Optional[int]:
        v = b.get(key, {}).get("value")
        if v is None:
            return None
        try:
            return int(float(v))
        except ValueError:
            return None

    return {
        "qid": qid,
        "origin": origin,
        "name_en": name_en,
        "name_zh": name_zh,
        "make_en": make_en,
        "make_zh": "",
        "year_start": _int("startYear"),
        "year_end": _int("endYear"),
        "sitelinks": _int("sitelinks") or 0,
    }


def fetch_all(out_path: Path, min_sitelinks: int = 6, page_size: int = 500) -> dict:
    records: Dict[str, dict] = {}
    if out_path.exists():
        try:
            existing = json.loads(out_path.read_text(encoding="utf-8"))
            for item in existing.get("records", []):
                records[item["qid"]] = item
        except Exception:
            pass

    errors: List[str] = []
    for origin, qids in ORIGIN_COUNTRY_GROUPS:
        country_values = " ".join(f"wd:{q}" for q in qids)
        offset = 0
        print(f"Fetching origin={origin} ({country_values})...")
        while True:
            query = SPARQL_BY_MAKE_COUNTRY.format(
                country_values=country_values,
                min_sitelinks=min_sitelinks,
                limit=page_size,
                offset=offset,
            )
            try:
                data = run_sparql(query)
            except Exception as exc:
                msg = f"{origin} offset={offset}: {exc}"
                errors.append(msg)
                print(f"  Stopping {origin}: {exc}", file=sys.stderr)
                break

            bindings = data.get("results", {}).get("bindings", [])
            if not bindings:
                break

            for b in bindings:
                parsed = parse_binding(b, origin)
                if not parsed:
                    continue
                prev = records.get(parsed["qid"])
                if not prev or parsed["sitelinks"] > prev["sitelinks"]:
                    records[parsed["qid"]] = parsed

            print(f"  offset={offset}: got {len(bindings)} rows (total unique={len(records)})")
            out_path.write_text(
                json.dumps(
                    {
                        "status": "partial" if errors else "ok",
                        "total_unique": len(records),
                        "errors": errors,
                        "records": sorted(records.values(), key=lambda x: (-x["sitelinks"], x["origin"], x["name_en"])),
                    },
                    ensure_ascii=False,
                    indent=2,
                ),
                encoding="utf-8",
            )
            if len(bindings) < page_size:
                break
            offset += page_size
            time.sleep(1.0)

    payload = {
        "status": "ok" if not errors and records else ("partial" if records else "blocked_or_empty"),
        "total_unique": len(records),
        "errors": errors,
        "records": sorted(records.values(), key=lambda x: (-x["sitelinks"], x["origin"], x["name_en"])),
    }
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload


if __name__ == "__main__":
    out_file = Path(__file__).resolve().parent / "wikidata_raw.json"
    result = fetch_all(out_file)
    print(f"Done. status={result['status']}, total_unique={result['total_unique']}, errors={len(result['errors'])}")
