"""Curated brand-timeline vehicle catalog package."""

from typing import Dict, List, Tuple

# Entry tuple format:
# (id, brand, name_zh, name_en, year_start, year_end, body_style, weight, pack_tags)
CatalogEntry = Tuple[str, str, str, str, int, int, str, int, List[str]]
