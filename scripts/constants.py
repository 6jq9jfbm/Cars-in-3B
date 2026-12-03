"""Shared constants, enums, origin quotas, and normalization helpers for Phase 3A."""

import re

VALID_BODY_STYLES = [
    "horseless_carriage",
    "vintage_tourer",
    "classic_50s_fin",
    "classic_roadster",
    "classic_bubble",
    "sedan_70s_boxy",
    "sedan_80s_boxy",
    "sedan_90s",
    "sedan_2000s",
    "sedan_modern",
    "sedan_luxury",
    "sedan_ev_fastback",
    "hatch_80s",
    "hatch_90s",
    "hatch_modern",
    "wagon_boxy",
    "wagon_modern",
    "keicar_tall",
    "keicar_hatch",
    "keicar_sport",
    "coupe_jdm",
    "coupe_muscle",
    "coupe_gt",
    "roadster_modern",
    "supercar_wedge",
    "supercar_modern",
    "rally_homologation",
    "offroad_boxy",
    "suv_90s",
    "suv_modern",
    "pickup_compact",
    "pickup_fullsize",
    "ute_coupe",
    "van_micro",
    "mpv_family",
    "van_commercial",
]

VALID_BODY_STYLE_SET = set(VALID_BODY_STYLES)

VALID_PACK_TAGS = [
    "wangan",
    "rally",
    "muscle",
    "hypercar",
    "cinema",
    "offroad",
    "oddities",
]

VALID_PACK_TAG_SET = set(VALID_PACK_TAGS)

ORIGIN_ORDER = [
    "JP",
    "US",
    "CN",
    "DE",
    "KR_IN",
    "UK",
    "FR",
    "IT",
    "RU_USSR",
    "NORDIC",
]

ORIGIN_QUOTAS = {
    "JP": {"target": 360, "min": 324, "max": 396, "aim": 370},
    "US": {"target": 280, "min": 252, "max": 308, "aim": 288},
    "CN": {"target": 250, "min": 225, "max": 275, "aim": 258},
    "DE": {"target": 220, "min": 198, "max": 242, "aim": 228},
    "KR_IN": {"target": 130, "min": 117, "max": 143, "aim": 134},
    "UK": {"target": 120, "min": 108, "max": 132, "aim": 124},
    "FR": {"target": 110, "min": 99, "max": 121, "aim": 114},
    "IT": {"target": 110, "min": 99, "max": 121, "aim": 114},
    "RU_USSR": {"target": 90, "min": 81, "max": 99, "aim": 93},
    "NORDIC": {"target": 80, "min": 72, "max": 88, "aim": 83},
}

ERAS = [
    ("brass", "1886-1919 萌芽与黄铜时代", 1886, 1919),
    ("prewar", "1920-1949 战前装饰艺术时代", 1920, 1949),
    ("golden", "1950-1969 镀铬黄金时代", 1950, 1969),
    ("turbo", "1970-1989 楔形与涡轮时代", 1970, 1989),
    ("modern", "1990-2009 JDM与全球化时代", 1990, 2009),
    ("electric", "2010-2026 智能与电气化时代", 2010, 2026),
]

CSV_COLUMNS = [
    "id",
    "origin",
    "brand",
    "name_zh",
    "name_en",
    "year_start",
    "year_end",
    "body_style",
    "weight",
    "pack_tags",
    "source",
]


def normalize_text(text: str) -> str:
    """Normalize a brand or model string for fuzzy duplicate detection."""
    if not text:
        return ""
    s = text.lower().strip()
    s = s.replace("volkswagen", "vw").replace("mercedes-benz", "mercedes")
    s = s.replace("citroën", "citroen").replace("škoda", "skoda")
    s = s.replace("chevrolet", "chevy")
    s = re.sub(r"[^a-z0-9\u4e00-\u9fff]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def slugify(text: str) -> str:
    """Generate a clean snake_case ID from text."""
    s = text.lower().strip()
    s = s.replace("ë", "e").replace("é", "e").replace("è", "e")
    s = s.replace("ö", "o").replace("ü", "u").replace("ä", "a")
    s = s.replace("š", "s").replace("á", "a").replace("í", "i")
    s = re.sub(r"[^a-z0-9]+", "_", s)
    return s.strip("_")
