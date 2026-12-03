"""Load and normalize all 268 existing models from src/data/models/*.json."""

import json
from pathlib import Path
from typing import Dict, List

from constants import VALID_BODY_STYLE_SET, VALID_PACK_TAG_SET

EXISTING_ID_AND_NAME_FIXES: Dict[str, Dict[str, str]] = {
    "honda_nsx_na2": {
        "id": "honda_integra_dc2",
        "name_zh": "本田 Integra Type R (DC2)",
        "name_en": "Honda Integra Type R (DC2)",
    },
    "changan_benben": {
        "id": "changan_cs75",
        "name_zh": "长安 CS75 / 逸动",
        "name_en": "Changan CS75 / Eado",
    },
    "daewoo_tico": {
        "name_en": "Daewoo Tico / Matiz",
    },
    "byd_dolphin": {
        "name_zh": "比亚迪海豚",
        "name_en": "BYD Dolphin",
    },
    "peugeot_406_taxi": {
        "name_en": "Peugeot 406 (Taxi)",
    },
}

# Per-ID overrides to map all 268 legacy Phase-2 bodyStyles cleanly into the 36-enum Phase-3A body_style
EXISTING_BODY_STYLE_OVERRIDES: Dict[str, str] = {
    # CN
    "dongfeng_ca71": "classic_50s_fin",
    "shanghai_sh760": "sedan_70s_boxy",
    "bj212": "offroad_boxy",
    "vw_santana_b2": "sedan_80s_boxy",
    "faw_audi_100": "sedan_80s_boxy",
    "vw_jetta_mk2": "sedan_80s_boxy",
    "citroen_fukang": "hatch_90s",
    "chery_qq": "hatch_modern",
    "wuling_hongguang": "van_micro",
    "wuling_mini_ev": "keicar_tall",
    "byd_dolphin": "sedan_modern",
    "buick_gl8": "mpv_family",
    "haval_h6": "suv_modern",
    "li_auto_l9": "suv_modern",
    "nio_et5": "sedan_ev_fastback",
    "geely_emgrand": "sedan_modern",
    "byd_seal": "sedan_ev_fastback",
    "byd_han_ev": "sedan_ev_fastback",
    "tank_300": "offroad_boxy",
    "xpeng_p7": "sedan_ev_fastback",
    "changan_benben": "suv_modern",
    "byd_seagull": "hatch_modern",
    "xpeng_mona_m03": "sedan_ev_fastback",
    "byd_song_plus": "suv_modern",
    "changan_star": "van_micro",
    # DE
    "benz_velo_1894": "horseless_carriage",
    "vw_beetle_early": "classic_bubble",
    "vw_transporter_t1": "van_commercial",
    "trabant_601": "sedan_70s_boxy",
    "bmw_1500_neue_klasse": "sedan_70s_boxy",
    "vw_golf_mk1_gti": "hatch_80s",
    "bmw_3_e21": "sedan_80s_boxy",
    "mb_w123": "sedan_70s_boxy",
    "porsche_928": "coupe_gt",
    "mb_g_wagon": "offroad_boxy",
    "audi_quattro_ur": "rally_homologation",
    "bmw_m3_e30": "coupe_gt",
    "bmw_m5_e39": "sedan_90s",
    "vw_golf_r32_mk4": "hatch_90s",
    "porsche_carrera_gt": "supercar_modern",
    "porsche_taycan": "sedan_ev_fastback",
    "vw_golf_mk4": "hatch_90s",
    "bmw_isetta_250": "classic_bubble",
    "mercedes_190e_w201": "sedan_80s_boxy",
    "audi_a4_b5": "sedan_90s",
    "mercedes_sl_r107": "classic_roadster",
    "volkswagen_t3_westfalia": "van_commercial",
    "porsche_356a": "classic_roadster",
    "bmw_m3_e46": "coupe_gt",
    "porsche_944": "coupe_gt",
    "opel_kadett_c": "coupe_gt",
    "volkswagen_passat_b5": "sedan_90s",
    "audi_rs2_avant": "wagon_boxy",
    "porsche_boxster_986": "roadster_modern",
    "porsche_911_gt3_992": "supercar_modern",
    "vw_gol": "hatch_80s",
    "audi_sport_quattro_s1": "rally_homologation",
    "amphicar_770": "classic_roadster",
    # FR
    "renault_type_ag": "horseless_carriage",
    "citroen_type_a": "horseless_carriage",
    "citroen_traction": "vintage_tourer",
    "citroen_2cv": "classic_bubble",
    "peugeot_404": "sedan_70s_boxy",
    "renault_4": "hatch_80s",
    "peugeot_205_gti": "hatch_80s",
    "renault_twingo_1": "hatch_90s",
    "alpine_a110_2017": "coupe_gt",
    "peugeot_206": "hatch_90s",
    "renault_clio_v6": "hatch_90s",
    "peugeot_504": "sedan_70s_boxy",
    "renault_5_turbo": "rally_homologation",
    "citroen_bx": "sedan_80s_boxy",
    "renault_espace_1": "mpv_family",
    "bugatti_type_35": "vintage_tourer",
    "citroen_sm": "coupe_gt",
    "peugeot_306_gti6": "hatch_90s",
    "citroen_ax": "hatch_80s",
    "hispanosuiza_h6": "vintage_tourer",
    "alpine_a110_1971": "rally_homologation",
    "peugeot_406_taxi": "sedan_90s",
    "peugeot_205_t16": "rally_homologation",
    "citroen_mehari": "offroad_boxy",
    # IT
    "fiat_500_topolino": "vintage_tourer",
    "fiat_500_nuova": "classic_bubble",
    "fiat_600": "classic_bubble",
    "alfa_giulia_sprint_gt": "coupe_gt",
    "fiat_panda_141": "hatch_80s",
    "maserati_quattroporte_v": "sedan_luxury",
    "fiat_500_2007": "hatch_modern",
    "alfa_giulia_qv": "sedan_modern",
    "lamborghini_huracan": "supercar_modern",
    "lancia_delta_hf": "rally_homologation",
    "ferrari_308_gtb": "supercar_wedge",
    "alfa_spider_duetto": "classic_roadster",
    "fiat_multipla": "mpv_family",
    "ferrari_testarossa": "supercar_wedge",
    "ferrari_f355": "supercar_modern",
    "fiat_124_spider": "classic_roadster",
    "fiat_uno": "hatch_80s",
    "fiat_palio": "hatch_90s",
    "fiat_punto": "hatch_90s",
    "lancia_037": "rally_homologation",
    "alfa_156": "sedan_90s",
    "pagani_huayra": "supercar_modern",
    # JP
    "toyota_crown_rs": "classic_50s_fin",
    "toyota_corolla_e10": "sedan_70s_boxy",
    "subaru_360": "classic_bubble",
    "toyota_hilux_n10": "pickup_compact",
    "honda_civic_sb1": "hatch_80s",
    "mazda_rx7_fb": "coupe_jdm",
    "suzuki_alto_ca71": "keicar_hatch",
    "mazda_mx5_na": "classic_roadster",
    "lexus_ls400": "sedan_luxury",
    "honda_beat": "keicar_sport",
    "toyota_corolla_e100": "sedan_90s",
    "honda_civic_eg6": "hatch_90s",
    "mazda_rx7_fd": "coupe_jdm",
    "toyota_supra_a80": "coupe_jdm",
    "suzuki_jimny_jb23": "offroad_boxy",
    "honda_s2000": "roadster_modern",
    "mitsubishi_evo_6": "rally_homologation",
    "nissan_gtr_r35": "supercar_modern",
    "nissan_leaf_ze0": "hatch_modern",
    "toyota_gt86": "coupe_jdm",
    "toyota_gr_yaris": "rally_homologation",
    "honda_accord_cd": "sedan_90s",
    "toyota_camry_xv20": "sedan_90s",
    "toyota_land_cruiser_80": "offroad_boxy",
    "subaru_forester_sg": "suv_90s",
    "honda_kei_nbox": "keicar_tall",
    "daihatsu_copen": "keicar_sport",
    "suzuki_swift_sport": "hatch_modern",
    "mazda_cosmo_110s": "coupe_jdm",
    "toyota_celica_gt4": "rally_homologation",
    "nissan_silvia_s15": "coupe_jdm",
    "suzuki_carry": "van_micro",
    "isuzu_117_coupe": "coupe_gt",
    "mazda_mx5_nd": "roadster_modern",
    "suzuki_cappuccino": "keicar_sport",
    "datsun_510": "sedan_70s_boxy",
    "autozam_az1": "keicar_sport",
    "honda_nsx_na2": "coupe_jdm",
    "mazda_3_axela": "sedan_modern",
    "toyota_rav4": "suv_90s",
    "nissan_altima": "sedan_2000s",
    "toyota_hiace": "van_commercial",
    "honda_fit_jazz": "hatch_modern",
    "mitsubishi_pajero_evo": "rally_homologation",
    # KR_IN
    "hyundai_pony": "hatch_80s",
    "hyundai_elantra_xd": "sedan_2000s",
    "kia_stinger": "sedan_ev_fastback",
    "hyundai_ioniq5": "hatch_modern",
    "kia_ev6_gt": "sedan_ev_fastback",
    "genesis_g80": "sedan_luxury",
    "hyundai_santa_fe_1": "suv_90s",
    "hyundai_elantra_n": "sedan_modern",
    "kia_pride_87": "hatch_80s",
    "kia_k5": "sedan_modern",
    "daewoo_tico": "keicar_hatch",
    "hyundai_accent": "sedan_90s",
    "hyundai_sonata": "sedan_2000s",
    "kia_sportage": "suv_90s",
    "daewoo_nexia": "sedan_90s",
    "daewoo_lanos": "hatch_90s",
    "maruti_800": "hatch_80s",
    "maruti_swift_in": "hatch_modern",
    "hindustan_ambassador": "sedan_70s_boxy",
    "tata_nano": "classic_bubble",
    "tata_nexon": "suv_modern",
    "mahindra_thar": "offroad_boxy",
    # NORDIC
    "saab_92": "vintage_tourer",
    "volvo_amazon": "classic_50s_fin",
    "volvo_240": "sedan_70s_boxy",
    "saab_900_turbo": "coupe_gt",
    "volvo_xc90_1": "suv_modern",
    "volvo_ex30": "hatch_modern",
    "koenigsegg_cc8s": "supercar_modern",
    "polestar_2": "sedan_ev_fastback",
    "volvo_850_t5r": "wagon_boxy",
    "volvo_p1800": "coupe_gt",
    "saab_9000_aero": "sedan_90s",
    "saab_99_turbo": "sedan_70s_boxy",
    "volvo_v70": "wagon_modern",
    "volvo_pv544": "vintage_tourer",
    "volvo_740": "wagon_boxy",
    "volvo_940": "wagon_boxy",
    "volvo_xc70": "wagon_modern",
    "saab_93": "sedan_2000s",
    "saab_96_v4": "rally_homologation",
    "koenigsegg_agera": "supercar_modern",
    "valmet_fisker_karma": "sedan_ev_fastback",
    # RU_USSR
    "gaz_m20_pobeda": "vintage_tourer",
    "lada_2101": "sedan_70s_boxy",
    "lada_niva": "offroad_boxy",
    "lada_samara": "hatch_80s",
    "gaz_volga_21": "classic_50s_fin",
    "uaz_469": "offroad_boxy",
    "moskvitch_412": "sedan_70s_boxy",
    "vaz_2107": "sedan_80s_boxy",
    "gaz_69": "offroad_boxy",
    "zaz_965": "classic_bubble",
    "lada_granta": "sedan_modern",
    "lada_vesta": "sedan_modern",
    "lada_2105": "sedan_80s_boxy",
    "gaz_24_volga": "sedan_70s_boxy",
    "gaz_3110_volga": "sedan_90s",
    "uaz_452_bukhanka": "van_commercial",
    "moskvitch_2141": "hatch_80s",
    "zaz_968m": "sedan_70s_boxy",
    "vaz_1111_oka": "keicar_hatch",
    # UK
    "rolls_silver_ghost": "horseless_carriage",
    "austin_7": "vintage_tourer",
    "bentley_4_5": "vintage_tourer",
    "land_rover_s1": "offroad_boxy",
    "range_rover_classic": "offroad_boxy",
    "lotus_elise_s1": "roadster_modern",
    "mini_r53_cooper_s": "hatch_modern",
    "aston_db9": "coupe_gt",
    "mg_b_roadster": "classic_roadster",
    "ford_transit_mk1": "van_commercial",
    "triumph_tr6": "classic_roadster",
    "ford_escort_rs": "rally_homologation",
    "tvr_tuscan": "coupe_gt",
    "morris_minor": "vintage_tourer",
    "land_rover_defender_90": "offroad_boxy",
    "bentley_continental_gt": "coupe_gt",
    "austin_healey_3000": "classic_roadster",
    "jaguar_xj6_s1": "sedan_luxury",
    "range_rover_l322": "suv_modern",
    "aston_db5": "coupe_gt",
    "reliant_robin": "classic_bubble",
    "peel_p50": "classic_bubble",
    "vauxhall_corsa": "hatch_modern",
    # US
    "oldsmobile_curved_dash": "horseless_carriage",
    "ford_model_t": "horseless_carriage",
    "ford_model_a": "vintage_tourer",
    "willys_mb_jeep": "offroad_boxy",
    "chevy_bel_air_57": "classic_50s_fin",
    "chevy_corvette_c1": "classic_roadster",
    "cadillac_eldorado_59": "classic_50s_fin",
    "ford_mustang_64": "coupe_muscle",
    "pontiac_gto_64": "coupe_muscle",
    "chevy_camaro_67": "coupe_muscle",
    "dodge_charger_68": "coupe_muscle",
    "ford_f150_75": "pickup_fullsize",
    "ford_taurus_86": "sedan_90s",
    "ford_focus_mk1": "hatch_90s",
    "tesla_model_3": "sedan_ev_fastback",
    "ford_bronco_21": "offroad_boxy",
    "chevy_silverado": "pickup_fullsize",
    "dodge_caravan": "mpv_family",
    "jeep_cherokee_xj": "offroad_boxy",
    "dodge_viper_rt10": "coupe_muscle",
    "cadillac_deville_66": "sedan_luxury",
    "rivian_r1t": "pickup_fullsize",
    "ford_thunderbird_55": "classic_roadster",
    "ford_model_b_32": "vintage_tourer",
    "chevy_chevelle_ss": "coupe_muscle",
    "ford_crown_vic": "sedan_90s",
    "ford_gt_2005": "supercar_modern",
    "chevy_corvette_c6": "coupe_gt",
    "cadillac_type_53": "horseless_carriage",
    "packard_twin_six": "vintage_tourer",
    "ford_mustang_darkhorse": "coupe_muscle",
    "pontiac_firebird_ta": "coupe_muscle",
    "plymouth_superbird": "coupe_muscle",
    "hummer_h1": "offroad_boxy",
    "chevy_impala": "sedan_2000s",
}


def fallback_map_body_style(legacy_style: str, year_start: int) -> str:
    if legacy_style in VALID_BODY_STYLE_SET:
        return legacy_style
    if legacy_style == "brass":
        return "horseless_carriage"
    if legacy_style == "prewar":
        return "vintage_tourer"
    if legacy_style == "tailfin":
        return "classic_50s_fin"
    if legacy_style == "muscle" or legacy_style == "aero_muscle":
        return "coupe_muscle"
    if legacy_style == "classic_gt":
        return "coupe_gt"
    if legacy_style == "wedge":
        return "supercar_wedge"
    if legacy_style == "lemans" or legacy_style == "hypercar":
        return "supercar_modern"
    if legacy_style == "coupe":
        return "coupe_gt"
    if legacy_style == "sedan_box":
        return "sedan_70s_boxy" if year_start < 1980 else "sedan_80s_boxy"
    if legacy_style == "sedan_modern":
        if year_start < 2000:
            return "sedan_90s"
        if year_start < 2010:
            return "sedan_2000s"
        return "sedan_modern"
    if legacy_style == "ev_fastback":
        return "sedan_ev_fastback"
    if legacy_style == "hatch":
        if year_start < 1990:
            return "hatch_80s"
        if year_start < 2003:
            return "hatch_90s"
        return "hatch_modern"
    if legacy_style == "kei":
        return "keicar_hatch"
    if legacy_style in ("microcar", "three_wheeler"):
        return "classic_bubble"
    if legacy_style == "offroad":
        return "offroad_boxy" if year_start < 1995 else "suv_modern"
    if legacy_style in ("suv", "compact_suv"):
        return "suv_90s" if year_start < 2008 else "suv_modern"
    if legacy_style == "pickup":
        return "pickup_fullsize"
    if legacy_style in ("van", "offroad_van"):
        return "van_commercial"
    if legacy_style in ("mpv", "minivan"):
        return "mpv_family"
    if legacy_style in ("wagon", "crossover_wagon", "station_wagon"):
        return "wagon_boxy" if year_start < 1998 else "wagon_modern"
    if legacy_style in ("rally_coupe", "rally_hatch"):
        return "rally_homologation"
    return "sedan_modern"


def load_existing_models(models_dir: Path) -> List[dict]:
    manifest_path = models_dir / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    rows: List[dict] = []

    for shard in manifest.get("shards", []):
        origin = shard["origin"]
        shard_path = models_dir / shard["file"]
        items = json.loads(shard_path.read_text(encoding="utf-8"))
        for raw in items:
            raw_id = raw["id"]
            fix = EXISTING_ID_AND_NAME_FIXES.get(raw_id, {})
            mid = fix.get("id", raw_id)
            year_start = int(raw["yearMin"])
            year_end = int(raw["yearMax"])
            legacy_style = raw.get("bodyStyle") or raw.get("bodyType") or "sedan_modern"
            body_style = EXISTING_BODY_STYLE_OVERRIDES.get(
                raw_id, EXISTING_BODY_STYLE_OVERRIDES.get(mid, fallback_map_body_style(legacy_style, year_start))
            )
            assert body_style in VALID_BODY_STYLE_SET, f"Invalid body_style {body_style} for {mid}"

            tags = [t for t in raw.get("packTags", []) if t in VALID_PACK_TAG_SET]
            rows.append(
                {
                    "id": mid,
                    "origin": origin,
                    "brand": raw["make"].strip(),
                    "name_zh": fix.get("name_zh", raw["nameZh"]).strip(),
                    "name_en": fix.get("name_en", raw["nameEn"]).strip(),
                    "year_start": year_start,
                    "year_end": year_end,
                    "body_style": body_style,
                    "weight": max(1, min(100, int(raw.get("weight", 35)))),
                    "pack_tags": "|".join(dict.fromkeys(tags)),
                    "source": "existing",
                }
            )
    return rows


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    data = load_existing_models(root / "src" / "data" / "models")
    print(f"Loaded {len(data)} existing models.")
    from collections import Counter

    print("By origin:", dict(Counter(r["origin"] for r in data)))
