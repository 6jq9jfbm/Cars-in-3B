"""Generate per-origin game JSON shards in src/data/models/ from scripts/car_master_list.csv."""

import argparse
import csv
import hashlib
import json
from pathlib import Path
from typing import Dict, List, Tuple

from constants import ORIGIN_ORDER, VALID_BODY_STYLE_SET
from top150_ssr_ur_spec import TOP150_BY_ID

ORIGIN_SHARD_FILES = {
    "CN": "cn.json",
    "JP": "jp.json",
    "DE": "de.json",
    "US": "us.json",
    "UK": "uk.json",
    "FR": "fr.json",
    "IT": "it.json",
    "NORDIC": "nordic.json",
    "KR_IN": "kr_in.json",
    "RU_USSR": "ru_ussr.json",
}

ORIGIN_FACTORIES: Dict[str, List[Tuple[str, str]]] = {
    "CN": [("长春", "Changchun"), ("上海", "Shanghai"), ("深圳", "Shenzhen"), ("柳州", "Liuzhou"), ("合肥", "Hefei"), ("保定", "Baoding"), ("芜湖", "Wuhu"), ("重庆", "Chongqing")],
    "JP": [("丰田市", "Toyota City"), ("横滨", "Yokohama"), ("广岛", "Hiroshima"), ("浜松", "Hamamatsu"), ("铃鹿", "Suzuka"), ("太田", "Ota"), ("冈崎", "Okazaki")],
    "DE": [("沃尔夫斯堡", "Wolfsburg"), ("斯图加特", "Stuttgart"), ("慕尼黑", "Munich"), ("因戈尔施塔特", "Ingolstadt"), ("吕塞尔斯海姆", "Rüsselsheim"), ("姆拉达博莱斯拉夫", "Mladá Boleslav")],
    "US": [("底特律", "Detroit"), ("迪尔伯恩", "Dearborn"), ("弗林特", "Flint"), ("弗里蒙特", "Fremont"), ("阿灵顿", "Arlington"), ("托莱多", "Toledo")],
    "UK": [("考文垂", "Coventry"), ("牛津", "Oxford"), ("索利哈尔", "Solihull"), ("克鲁", "Crewe"), ("沃金", "Woking"), ("达根纳姆", "Dagenham")],
    "FR": [("索肖", "Sochaux"), ("弗兰斯", "Flins"), ("雷恩", "Rennes"), ("杜埃", "Douai"), ("米卢斯", "Mulhouse"), ("皮特什蒂", "Mioveni")],
    "IT": [("都灵", "Turin"), ("阿雷塞", "Arese"), ("马拉内罗", "Maranello"), ("摩德纳", "Modena"), ("圣亚加塔", "Sant'Agata"), ("波米利亚诺", "Pomigliano")],
    "NORDIC": [("哥德堡", "Gothenburg"), ("特罗尔海坦", "Trollhättan"), ("恩厄尔霍尔姆", "Ängelholm"), ("新考蓬基", "Uusikaupunki")],
    "KR_IN": [("蔚山", "Ulsan"), ("华城", "Hwaseong"), ("古尔冈", "Gurugram"), ("浦那", "Pune"), ("金奈", "Chennai"), ("光州", "Gwangju")],
    "RU_USSR": [("陶里亚蒂", "Tolyatti"), ("莫斯科", "Moscow"), ("下诺夫哥罗德", "Nizhny Novgorod"), ("乌里扬诺夫斯克", "Ulyanovsk"), ("科普日夫尼采", "Kopřivnice")],
}

BRAND_FACTORY_OVERRIDES: Dict[str, Tuple[str, str]] = {
    "BYD": ("深圳 / 西安", "Shenzhen / Xi'an"),
    "Wuling": ("柳州", "Liuzhou"),
    "Geely": ("杭州 / 台州", "Hangzhou / Taizhou"),
    "Chery": ("芜湖", "Wuhu"),
    "Great Wall": ("保定", "Baoding"),
    "Haval": ("保定", "Baoding"),
    "Tank": ("保定", "Baoding"),
    "Changan": ("重庆", "Chongqing"),
    "NIO": ("合肥", "Hefei"),
    "XPeng": ("广州 / 肇庆", "Guangzhou"),
    "Li Auto": ("常州", "Changzhou"),
    "Xiaomi": ("北京亦庄", "Beijing"),
    # Stelato S9 is assembled by BAIC BluePark at the BJEV Stelato plant
    # in Beijing — without this override the CN origin pool hash-picks a
    # generic city (it previously picked Liuzhou).
    "Stelato": ("北京", "Beijing"),
    # Maextro S800 is built by JAC at the Maextro super factory in Hefei;
    # Denza D9 is built in Shenzhen (BYD/Denza home plant).
    "Maextro": ("合肥", "Hefei"),
    "Denza": ("深圳", "Shenzhen"),
    "SAIC VW": ("上海安亭", "Anting, Shanghai"),
    "FAW-VW": ("长春", "Changchun"),
    "Hongqi": ("长春", "Changchun"),
    "Toyota": ("丰田市", "Toyota City"),
    "Lexus": ("田原", "Tahara"),
    "Honda": ("铃鹿 / 狭山", "Suzuka / Sayama"),
    "Nissan": ("横滨 / 追浜", "Yokohama / Oppama"),
    "Mazda": ("广岛", "Hiroshima"),
    "Subaru": ("太田群马", "Ota, Gunma"),
    "Suzuki": ("浜松", "Hamamatsu"),
    "Daihatsu": ("池田大阪", "Ikeda, Osaka"),
    "Mitsubishi": ("冈崎", "Okazaki"),
    "Volkswagen": ("沃尔夫斯堡", "Wolfsburg"),
    "Mercedes-Benz": ("斯图加特 / 辛德芬根", "Stuttgart / Sindelfingen"),
    "BMW": ("慕尼黑 / 丁戈尔芬", "Munich / Dingolfing"),
    "Audi": ("因戈尔施塔特", "Ingolstadt"),
    "Porsche": ("祖文豪森", "Zuffenhausen, Stuttgart"),
    "Opel": ("吕塞尔斯海姆", "Rüsselsheim"),
    "Škoda": ("姆拉达博莱斯拉夫", "Mladá Boleslav"),
    "SEAT": ("马尔托雷尔", "Martorell, Barcelona"),
    "Trabant": ("茨维考", "Zwickau"),
    "Ford": ("迪尔伯恩", "Dearborn, Michigan"),
    "Chevrolet": ("底特律 / 弗林特", "Detroit / Flint"),
    "Cadillac": ("底特律 / 兰辛", "Detroit / Lansing"),
    "Jeep": ("托莱多", "Toledo, Ohio"),
    "Tesla": ("弗里蒙特 / 奥斯汀", "Fremont / Austin"),
    "Land Rover": ("索利哈尔", "Solihull"),
    "Jaguar": ("考文垂", "Coventry"),
    "Mini": ("牛津", "Oxford"),
    "MINI": ("牛津", "Oxford"),
    "McLaren": ("沃金", "Woking"),
    "Lotus": ("赫塞尔", "Hethel"),
    "Rolls-Royce": ("古德伍德 / 克鲁", "Goodwood / Crewe"),
    "Bentley": ("克鲁", "Crewe"),
    "Renault": ("比扬古 / 弗兰斯", "Flins"),
    "Peugeot": ("索肖", "Sochaux"),
    "Citroën": ("巴黎 / 雷恩", "Rennes"),
    "Dacia": ("皮特什蒂", "Mioveni"),
    "Bugatti": ("莫尔塞姆", "Molsheim"),
    "Fiat": ("都灵米拉菲奥里", "Mirafiori, Turin"),
    "Alfa Romeo": ("阿雷塞 / 卡西诺", "Arese / Cassino"),
    "Lancia": ("都灵基瓦索", "Chivasso, Turin"),
    "Ferrari": ("马拉内罗", "Maranello"),
    "Lamborghini": ("圣亚加塔", "Sant'Agata Bolognese"),
    "Maserati": ("摩德纳", "Modena"),
    "Pagani": ("圣切萨里奥", "San Cesario sul Panaro"),
    "Volvo": ("哥德堡托尔斯兰达", "Torslanda, Gothenburg"),
    "Saab": ("特罗尔海坦", "Trollhättan"),
    "Koenigsegg": ("恩厄尔霍尔姆", "Ängelholm"),
    "Hyundai": ("蔚山", "Ulsan"),
    "Kia": ("华城 / 光明", "Hwaseong / Sohari"),
    "Genesis": ("蔚山", "Ulsan"),
    "Maruti Suzuki": ("古尔冈 / 马内萨尔", "Gurugram / Manesar"),
    "Tata": ("浦那", "Pune"),
    "Mahindra": ("纳西克 / 查坎", "Nashik / Chakan"),
    "Lada": ("陶里亚蒂", "Tolyatti"),
    "GAZ": ("下诺夫哥罗德", "Nizhny Novgorod"),
    "UAZ": ("乌里扬诺夫斯克", "Ulyanovsk"),
    "Tatra": ("科普日夫尼采", "Kopřivnice"),
}

PALETTE_BY_ERA = {
    "brass": ["#1d232a", "#4a2024", "#284032", "#c8a96e"],
    "prewar": ["#1e2126", "#542225", "#2c3d4f", "#c9bfa8"],
    "golden": ["#d6cbb4", "#3b6b8c", "#a8332c", "#2b4d3f", "#8cb2b8"],
    "turbo": ["#dcd8ce", "#8f2c27", "#2e4866", "#5e5749", "#c98b32"],
    "modern": ["#d9dce0", "#2f455c", "#1e2226", "#7a2525", "#4c5c52"],
    "electric": ["#e4e7eb", "#24303c", "#345966", "#59626b", "#1c2026"],
}


def stable_int(key: str, mod: int) -> int:
    return int.from_bytes(hashlib.blake2b(key.encode("utf-8"), digest_size=4).digest(), "big") % mod


def infer_fuel(row: dict, cached: dict) -> str:
    if cached and cached.get("fuel"):
        return cached["fuel"]
    text = f"{row['brand']} {row['name_en']} {row['name_zh']}".lower()
    y_start = int(row["year_start"])
    y_end = int(row["year_end"])
    bs = row["body_style"]

    # "EREV" contains the substring "ev " ("...erev ..."), so it must be
    # caught before the EV keyword check or an extended-range model would
    # be misclassified as pure EV. Maextro S800 EREV is the first such row.
    if "erev" in text:
        return "hybrid"

    if any(k in text for k in ("tesla", "nio", "xpeng", "rivian", "lucid", "polestar", "ev ", "e-tech", "ioniq 5", "ioniq 6", "ev6", "ev9", "ev3", "id.3", "id.4", "id. buzz", "taycan", "eqs", "i3", "i8", "i-pace", "i-miev", "zoe", "leaf", "bolt", "zeekr", "avatr", "mini ev", "sakura", "ariya", "bz4x", "solterra", "prologue", "dolphin", "seal", "sea lion", "song l", "seagull", "han ev", "atto 3", "yuan", "aion", "leapmotor", "neta", "ora ", "cybertruck", "hummer ev", "lightning", "mach-e", "500e", "ex30", "ex90", "em90", "c40", "city ev", "buddy", "spring", "nammi", "yiwei", "pony", "lumin", "e2", "e6", "ep9", "owl", "su7", "yu7", "onvo", "firefly", "lyriq", "e-tron", "honda e", "air ev", "bingo", "stelato", "cyberster", "jiyue")):
        if "dm-i" not in text and "dmh" not in text and "l7" not in text and "l9" not in text and "l8" not in text and "l6" not in text:
            return "ev"
    if any(k in text for k in ("prius", "hybrid", "dm-i", "dmh", "aqua", "ct 200h", "insight", "cr-z", "mirai", "li auto", "aito", "voyah", "deepal", "fangchengbao", "yangwang", "karma", "panamera", "volt", "niro")):
        return "hybrid"
    if bs == "sedan_ev_fastback" and y_start >= 2016 and "stinger" not in text:
        return "ev"
    if row["origin"] in ("DE", "FR", "IT", "UK") and y_start >= 1990 and y_end <= 2022 and bs in ("van_commercial", "pickup_compact", "wagon_boxy", "wagon_modern", "mpv_family"):
        if stable_int(row["id"] + "_fuel", 10) < 6:
            return "diesel"
    if bs in ("pickup_compact", "van_commercial", "offroad_boxy") and y_start >= 1985 and row["origin"] in ("JP", "CN", "KR_IN", "UK", "FR", "IT"):
        if stable_int(row["id"] + "_dfuel", 10) < 5:
            return "diesel"
    return "petrol"


def compute_base_life(row: dict, cached: dict) -> int:
    if cached and cached.get("baseLife"):
        return int(cached["baseLife"])
    origin = row["origin"]
    bs = row["body_style"]
    y1 = int(row["year_start"])
    tags = set(t for t in row["pack_tags"].split("|") if t)
    h = stable_int(row["id"] + "_life", 5)

    # Era + Origin + Mechanical Type realistic engineering lifespan
    if y1 < 1920:
        life = 20 + (h % 6)
    elif y1 < 1950:
        life = 19 + (h % 6)
    elif bs in ("supercar_wedge", "supercar_modern") or "hypercar" in tags:
        life = 9 + (h % 5)
    elif origin in ("UK", "IT") and bs in ("classic_roadster", "roadster_modern", "coupe_gt", "classic_bubble"):
        life = 9 + (h % 5)
    elif bs in ("offroad_boxy", "pickup_compact", "pickup_fullsize", "van_commercial"):
        life = 19 + (h % 6)
    elif origin == "JP" and y1 <= 2005:
        life = 20 + (h % 6)
    elif origin in ("DE", "NORDIC") and y1 <= 1996:
        life = 20 + (h % 6)
    elif origin == "RU_USSR":
        life = 18 + (h % 6)
    elif origin == "US" and y1 <= 1995 and bs in ("sedan_80s_boxy", "sedan_90s", "wagon_boxy", "pickup_fullsize"):
        life = 17 + (h % 5)
    elif y1 >= 2010:
        life = 13 + (h % 5)
    else:
        life = 15 + (h % 5)
    return max(8, min(26, life))


def infer_engine(row: dict, fuel: str, cached: dict) -> Tuple[str, str]:
    if cached and cached.get("engineZh") and cached.get("engineEn"):
        return cached["engineZh"], cached["engineEn"]
    bs = row["body_style"]
    y1 = int(row["year_start"])
    origin = row["origin"]
    tags = set(t for t in row["pack_tags"].split("|") if t)

    if fuel == "ev":
        if "hypercar" in tags or bs == "supercar_modern":
            return ("四电机纯电驱动", "Quad-Motor Electric")
        if bs in ("keicar_tall", "keicar_hatch", "classic_bubble"):
            return ("单电机纯电 20–35kW", "Single-Motor EV (20–35kW)")
        if bs in ("pickup_fullsize", "suv_modern") and origin == "US":
            return ("双电机四驱纯电", "Dual-Motor AWD Electric")
        return ("永磁同步纯电驱动", "Permanent-Magnet EV Drive")

    if fuel == "hybrid":
        name_text = f"{row.get('name_en', '')} {row.get('name_zh', '')}".lower()
        if "erev" in name_text:
            return ("1.5T 增程器 双电机/三电机纯电驱动", "1.5T Range-Extender + Dual/Tri-Motor EV Drive")
        if "dm-i" in name_text:
            return ("1.5L DM-i 插电混动", "1.5L DM-i Plug-in Hybrid")
        if origin == "CN":
            return ("1.5L 插电混动系统", "1.5L Plug-in Hybrid")
        return ("1.8L/2.0L 油电混动", "1.8L/2.0L Hybrid I4")

    if fuel == "diesel":
        if bs in ("pickup_compact", "pickup_fullsize", "offroad_boxy", "van_commercial"):
            return ("2.5L/2.8L 涡轮增压柴油", "2.5L/2.8L Turbodiesel I4")
        return ("1.9L/2.0L 涡轮柴油", "1.9L/2.0L Turbodiesel I4")

    if y1 < 1920:
        return ("2.5L 侧置气门直四", "2.5L Side-Valve I4")
    if y1 < 1950:
        return ("2.2L–3.6L 化油器引擎", "2.2L–3.6L Carbureted Engine")
    if bs in ("keicar_tall", "keicar_hatch", "keicar_sport"):
        return ("0.66L 直列三缸", "658cc Inline-3")
    if bs == "classic_bubble":
        return ("0.5L–0.8L 风冷水平/直双", "0.5L–0.8L Air-Cooled Twin")
    if bs in ("coupe_muscle", "pickup_fullsize") or "muscle" in tags:
        return ("5.0L–6.2L V8 自然吸气", "5.0L–6.2L Naturally Aspirated V8")
    if bs in ("supercar_wedge", "supercar_modern") or "hypercar" in tags:
        return ("4.0L–6.0L V8/V12 高转引擎", "4.0L–6.0L V8/V12 High-Rev")
    if bs == "rally_homologation" or "rally" in tags:
        return ("2.0L 涡轮增压四驱引擎", "2.0L Turbocharged AWD I4")
    if bs == "coupe_jdm" or "wangan" in tags:
        return ("2.0L–2.6L 双顶置凸轮引擎", "2.0L–2.6L DOHC Sport Engine")
    if bs in ("sedan_luxury", "classic_50s_fin"):
        return ("3.0L–4.5L 六缸/八缸引擎", "3.0L–4.5L Six/Eight-Cylinder")
    if bs in ("hatch_80s", "hatch_90s", "hatch_modern", "van_micro"):
        return ("1.2L–1.6L 直列四缸", "1.2L–1.6L Inline-4")
    if bs in ("offroad_boxy", "suv_90s", "suv_modern", "pickup_compact"):
        return ("2.0L–3.5L 四缸/V6 引擎", "2.0L–3.5L I4/V6")
    return ("1.6L–2.0L 直列四缸", "1.6L–2.0L Inline-4")


def infer_factory(row: dict, cached: dict) -> Tuple[str, str]:
    if cached and cached.get("factoryZh") and cached.get("factoryEn"):
        return cached["factoryZh"], cached["factoryEn"]
    brand = row["brand"]
    for key, val in BRAND_FACTORY_OVERRIDES.items():
        if key.lower() in brand.lower():
            return val
    pool = ORIGIN_FACTORIES[row["origin"]]
    return pool[stable_int(row["id"] + "_fac", len(pool))]


def compute_stats_and_bias(row: dict, cached: dict) -> Tuple[List[int], Dict[str, int]]:
    bs = row["body_style"]
    y1 = int(row["year_start"])
    w = int(row["weight"])
    origin = row["origin"]
    tags = set(t for t in row["pack_tags"].split("|") if t)

    # Base stats [speed, handling, reliability, comfort, design, heritage]
    if cached and isinstance(cached.get("baseStats"), list) and len(cached["baseStats"]) == 6:
        base_stats = [int(x) for x in cached["baseStats"]]
    else:
        speed = 54
        handling = 54
        rel = 64
        comfort = 56
        design = 56
        heritage = 54

        if y1 < 1920:
            speed, handling, rel, comfort, design, heritage = 24, 28, 52, 34, 72, 92
        elif y1 < 1950:
            speed, handling, rel, comfort, design, heritage = 36, 38, 58, 48, 74, 86
        elif y1 < 1970:
            speed, handling, rel, comfort, design, heritage = 52, 46, 62, 62, 78, 82
        elif y1 < 1990:
            speed, handling, rel, comfort, design, heritage = 58, 58, 68, 58, 66, 70
        elif y1 < 2010:
            speed, handling, rel, comfort, design, heritage = 64, 62, 70, 64, 62, 58
        else:
            speed, handling, rel, comfort, design, heritage = 70, 66, 72, 72, 68, 44

        if bs in ("supercar_wedge", "supercar_modern"):
            speed += 28; handling += 24; rel -= 14; comfort -= 6; design += 22; heritage += 12
        elif bs == "rally_homologation":
            speed += 18; handling += 24; rel -= 4; comfort -= 8; design += 12; heritage += 18
        elif bs in ("coupe_jdm", "coupe_muscle", "coupe_gt"):
            speed += 16; handling += 14; design += 14; heritage += 12
        elif bs in ("roadster_modern", "classic_roadster", "keicar_sport"):
            speed += 8; handling += 20; comfort -= 8; design += 16; heritage += 10
        elif bs in ("offroad_boxy", "pickup_compact", "pickup_fullsize"):
            speed -= 6; handling -= 4; rel += 16; comfort -= 2; heritage += 10
        elif bs in ("van_micro", "van_commercial", "keicar_tall", "keicar_hatch"):
            speed -= 14; handling += 2; rel += 14; comfort -= 4; design -= 4
        elif bs == "sedan_luxury":
            speed += 10; comfort += 22; design += 12
        elif bs == "sedan_ev_fastback":
            speed += 18; handling += 8; comfort += 14; design += 14

        if origin == "JP":
            rel += 10
        elif origin in ("DE", "NORDIC"):
            handling += 6; comfort += 6
        elif origin == "IT":
            design += 10; rel -= 6
        elif origin == "UK":
            design += 6; rel -= 6; heritage += 8

        if w >= 75:
            rel += 8; heritage += 6
        if "hypercar" in tags:
            speed += 10; design += 8
        if "wangan" in tags:
            speed += 8; handling += 6
        if "offroad" in tags:
            rel += 6; handling -= 2

        base_stats = [
            max(15, min(115, speed)),
            max(15, min(115, handling)),
            max(20, min(115, rel)),
            max(20, min(115, comfort)),
            max(20, min(115, design)),
            max(15, min(115, heritage)),
        ]

    # statsBias dict: { power, handling, reliability, comfort, style, tuning }
    power_b = 0
    handling_b = 0
    rel_b = 0
    comfort_b = 0
    style_b = 0
    tuning_b = 0

    if bs in ("keicar_tall", "keicar_hatch", "van_micro", "classic_bubble"):
        power_b -= 12; handling_b += 4; rel_b += 12; comfort_b -= 6; tuning_b -= 4
    elif bs in ("van_commercial", "pickup_compact", "pickup_fullsize"):
        power_b -= 4; handling_b -= 8; rel_b += 14; comfort_b -= 4; style_b -= 6
    elif bs == "offroad_boxy":
        power_b -= 2; handling_b -= 4; rel_b += 14; comfort_b -= 4; style_b += 4; tuning_b += 8
    elif bs in ("hatch_80s", "hatch_90s", "hatch_modern"):
        power_b -= 4; handling_b += 8; rel_b += 8; tuning_b += 4
    elif bs in ("sedan_70s_boxy", "sedan_80s_boxy"):
        power_b -= 4; rel_b += 10; comfort_b += 4; style_b += 2
    elif bs in ("sedan_90s", "sedan_2000s", "sedan_modern"):
        rel_b += 8; comfort_b += 8
    elif bs == "sedan_luxury":
        power_b += 8; comfort_b += 16; style_b += 10; rel_b -= 2
    elif bs == "sedan_ev_fastback":
        power_b += 14; handling_b += 4; comfort_b += 10; style_b += 8
    elif bs in ("wagon_boxy", "wagon_modern", "mpv_family"):
        power_b -= 2; rel_b += 8; comfort_b += 12
    elif bs in ("coupe_jdm", "keicar_sport"):
        power_b += 8; handling_b += 14; style_b += 8; tuning_b += 16
    elif bs == "coupe_muscle":
        power_b += 18; handling_b -= 4; style_b += 10; tuning_b += 14
    elif bs in ("coupe_gt", "classic_roadster", "roadster_modern"):
        power_b += 8; handling_b += 12; style_b += 12; rel_b -= 4
    elif bs in ("supercar_wedge", "supercar_modern"):
        power_b += 24; handling_b += 18; rel_b -= 12; comfort_b -= 8; style_b += 18; tuning_b += 10
    elif bs == "rally_homologation":
        power_b += 12; handling_b += 18; rel_b += 2; comfort_b -= 8; style_b += 8; tuning_b += 16

    if origin == "JP":
        rel_b += 6
    elif origin == "IT":
        style_b += 6; rel_b -= 4
    elif origin == "UK":
        style_b += 4; rel_b -= 4
    elif origin == "DE":
        handling_b += 4; comfort_b += 4
    elif origin == "RU_USSR":
        rel_b += 6; comfort_b -= 6; style_b -= 4

    if "wangan" in tags:
        power_b += 4; tuning_b += 10
    if "rally" in tags:
        handling_b += 6; tuning_b += 8
    if "oddities" in tags:
        style_b += 6; tuning_b += 4

    stats_bias = {
        "power": max(-25, min(30, power_b)),
        "handling": max(-20, min(25, handling_b)),
        "reliability": max(-20, min(25, rel_b)),
        "comfort": max(-20, min(25, comfort_b)),
        "style": max(-20, min(25, style_b)),
        "tuning": max(-15, min(30, tuning_b)),
    }
    return base_stats, stats_bias


def build_trims(row: dict, fuel: str, cached: dict) -> List[dict]:
    """Generate 3 to 5 historically grounded trims for each generation, attaching SSR/UR trim if in Top 150."""
    cid = row["id"].strip()
    base_trims = _build_base_trims(row, fuel, cached)

    if cid in TOP150_BY_ID:
        _, rarity, _cat, trim_zh, trim_en, _col, _note = TOP150_BY_ID[cid]
        special_trim = {
            "zh": trim_zh,
            "en": trim_en,
            "weight": 5,
            "tierBias": 3 if rarity == "UR" else 2,
            "rarity": rarity,
        }
        # Avoid duplicate trim if already same name; keep <= 5 trims total
        filtered = [dict(t) for t in base_trims if t.get("en") != trim_en and t.get("zh") != trim_zh]
        if len(filtered) >= 5:
            filtered = filtered[:4]
        filtered.append(special_trim)
        return filtered

    return base_trims


def _build_base_trims(row: dict, fuel: str, cached: dict) -> List[dict]:
    """Generate 3 to 5 standard trims before optional SSR/UR trim injection."""
    origin = row["origin"]
    bs = row["body_style"]
    y1 = int(row["year_start"])
    w = int(row["weight"])
    tags = set(t for t in row["pack_tags"].split("|") if t)

    if cached and isinstance(cached.get("trims"), list) and len(cached["trims"]) >= 4:
        return cached["trims"][:5]

    # 1. Hypercars / Supercars (3-4 authentic collector trims)
    if bs in ("supercar_wedge", "supercar_modern") or "hypercar" in tags:
        trims = [
            {"zh": "标准硬顶版", "en": "Base Coupe", "weight": 44, "tierBias": 0},
            {"zh": "敞篷 Spyder 版", "en": "Spider / Roadster", "weight": 26, "tierBias": 1},
            {"zh": "轻量化赛道版", "en": "Clubsport / Lightweight", "weight": 18, "tierBias": 1},
            {"zh": "终极纪念限量版", "en": "Final / Special Edition", "weight": 12, "tierBias": 2},
        ]
        return trims

    # 2. Brass & Pre-War (1886-1949)
    if y1 < 1950 or bs in ("horseless_carriage", "vintage_tourer"):
        return [
            {"zh": "标准敞篷巡游版", "en": "Standard Tourer", "weight": 44, "tierBias": -1},
            {"zh": "四门豪华房车版", "en": "Saloon / Sedan", "weight": 34, "tierBias": 0},
            {"zh": "双座跑车 Roadster", "en": "Roadster / Runabout", "weight": 14, "tierBias": 1},
            {"zh": "定制车身特别版", "en": "Coachbuilt Deluxe", "weight": 8, "tierBias": 1},
        ]

    # 3. EV Models (4-5 trims)
    if fuel == "ev":
        trims = [
            {"zh": "标准续航入门版", "en": "Standard Range RWD", "weight": 38, "tierBias": -1},
            {"zh": "长续航两驱版", "en": "Long Range RWD", "weight": 34, "tierBias": 0},
            {"zh": "双电机四驱智驾版", "en": "Dual-Motor AWD", "weight": 16, "tierBias": 1},
            {"zh": "性能旗舰版", "en": "Performance AWD", "weight": 8, "tierBias": 2},
        ]
        if w >= 55:
            trims.append({"zh": "网约/城市通勤特供版", "en": "Fleet / Urban Commuter", "weight": 12, "tierBias": -1})
        return trims

    # 4. Hybrid / PHEV Models (4-5 trims)
    if fuel == "hybrid":
        trims = [
            {"zh": "入门混动版", "en": "Base Hybrid", "weight": 34, "tierBias": -1},
            {"zh": "尊享长续航混动", "en": "Touring / Flagship Hybrid", "weight": 36, "tierBias": 0},
            {"zh": "四驱行政版", "en": "AWD Executive", "weight": 18, "tierBias": 1},
            {"zh": "运动混动版", "en": "Sport Hybrid", "weight": 8, "tierBias": 1},
        ]
        if w >= 55:
            trims.append({"zh": "长续航旗舰智享版", "en": "Flagship Tech Hybrid", "weight": 8, "tierBias": 1})
        return trims

    # 5. Kei Cars & Microcars (4 trims)
    if bs in ("keicar_tall", "keicar_hatch", "keicar_sport", "classic_bubble"):
        trims = [
            {"zh": "手动经济入门版", "en": "Base Manual", "weight": 40, "tierBias": -1},
            {"zh": "都市自动挡家用版", "en": "City AT / CVT", "weight": 34, "tierBias": 0},
            {"zh": "高顶福祉/空间实用版", "en": "Custom Utility", "weight": 14, "tierBias": 0},
            {"zh": "四驱/涡轮运动版", "en": "4WD / Turbo RS", "weight": 12, "tierBias": 1},
        ]
        return trims

    # 6. American Muscle (4-5 trims)
    if bs == "coupe_muscle" or "muscle" in tags:
        trims = [
            {"zh": "六缸基础版", "en": "Base Six / Small-Block", "weight": 28, "tierBias": -1},
            {"zh": "V8 GT 巡航版", "en": "V8 GT / SS", "weight": 40, "tierBias": 0},
            {"zh": "大排量高功 R/T", "en": "Big-Block R/T / Cobra", "weight": 20, "tierBias": 1},
            {"zh": "赛道认证特别版", "en": "Track Pack / Z28", "weight": 8, "tierBias": 2},
        ]
        if w >= 35:
            trims.append({"zh": "敞篷巡航版", "en": "Convertible Cruiser", "weight": 8, "tierBias": 1})
        return trims

    # 7. JDM Coupes / Wangan / Rally Homologation (4-5 trims)
    if bs in ("coupe_jdm", "rally_homologation") or "wangan" in tags or "rally" in tags:
        trims = [
            {"zh": "自吸基础版", "en": "NA Base Spec", "weight": 32, "tierBias": -1},
            {"zh": "主力运动版", "en": "Si / GT / Sport", "weight": 34, "tierBias": 0},
            {"zh": "涡轮四驱性能版", "en": "Turbo AWD / GT-Four", "weight": 20, "tierBias": 1},
            {"zh": "赛用轻量化认证版", "en": "RS / Type R / Homologation", "weight": 10, "tierBias": 2},
        ]
        if w >= 40:
            trims.append({"zh": "周年纪念特别版", "en": "Anniversary Edition", "weight": 6, "tierBias": 1})
        return trims

    # 8. Offroad / Pickups / Commercial Vans / Microvans (4-5 trims)
    if bs in ("offroad_boxy", "pickup_compact", "pickup_fullsize", "ute_coupe"):
        trims = [
            {"zh": "单排工具实用版", "en": "Work / Base 4x2", "weight": 30, "tierBias": -1},
            {"zh": "双排主力四驱版", "en": "Double Cab 4x4", "weight": 36, "tierBias": 0},
            {"zh": "长轴柴油越野版", "en": "LWB Diesel Trail", "weight": 18, "tierBias": 1},
            {"zh": "荒野高配旗舰版", "en": "Overland / Expedition", "weight": 10, "tierBias": 1},
        ]
        if w >= 50:
            trims.append({"zh": "长货箱重载商用版", "en": "Long-Bed Heavy Duty", "weight": 10, "tierBias": 0})
        return trims

    if bs in ("van_micro", "van_commercial", "mpv_family"):
        trims = [
            {"zh": "盲窗货运标准版", "en": "Cargo / Panel Van", "weight": 32, "tierBias": -1},
            {"zh": "七座客运家用版", "en": "7-Seat Passenger", "weight": 36, "tierBias": 0},
            {"zh": "加长高顶商用版", "en": "LWB High-Roof", "weight": 18, "tierBias": 0},
            {"zh": "商务豪华接驳版", "en": "Executive / Camper", "weight": 10, "tierBias": 1},
        ]
        if w >= 55:
            trims.append({"zh": "四驱工程/救护特装版", "en": "AWD Utility / Fleet", "weight": 6, "tierBias": 1})
        return trims

    # 9. Luxury & Classic 50s/Roadsters/GTs (4-5 trims)
    if bs in ("sedan_luxury", "classic_50s_fin", "classic_roadster", "roadster_modern", "coupe_gt"):
        trims = [
            {"zh": "标准轴距入门版", "en": "Standard / Base", "weight": 30, "tierBias": -1},
            {"zh": "豪华行政版", "en": "Deluxe / Executive", "weight": 40, "tierBias": 0},
            {"zh": "长轴旗舰版", "en": "LWB / V8 Flagship", "weight": 18, "tierBias": 1},
            {"zh": "运动定制特别版", "en": "Sport / Concours", "weight": 12, "tierBias": 1},
        ]
        return trims

    # 10. Mainstream Sedans, Hatchbacks, Wagons & SUVs (5 trims for broad mass-market models)
    if origin in ("DE", "FR", "IT", "UK", "NORDIC") and y1 >= 1980:
        return [
            {"zh": "1.4L/1.6L 手动乞丐版", "en": "Base Manual", "weight": 30, "tierBias": -1},
            {"zh": "主力舒适家用版", "en": "Comfort / Trendline", "weight": 34, "tierBias": 0},
            {"zh": "柴油经济长途版", "en": "TDI / HDi Diesel", "weight": 20, "tierBias": 0},
            {"zh": "旅行/四驱高配版", "en": "Estate / Alltrack", "weight": 10, "tierBias": 1},
            {"zh": "钢炮运动版", "en": "GTI / Sport", "weight": 6, "tierBias": 1},
        ]
    if origin == "RU_USSR":
        return [
            {"zh": "标准化油器/基础版", "en": "Standard Base MT", "weight": 40, "tierBias": -1},
            {"zh": "出口豪华版 (Luxe)", "en": "Luxe / Export Spec", "weight": 30, "tierBias": 0},
            {"zh": "旅行/乡村加强版", "en": "Universal / Heavy-Duty", "weight": 18, "tierBias": 0},
            {"zh": "出租/公务专供版", "en": "Taxi / Fleet Spec", "weight": 7, "tierBias": -1},
            {"zh": "拉力强化纪念版", "en": "Rally / Sport Trim", "weight": 5, "tierBias": 1},
        ]
    if origin == "CN":
        return [
            {"zh": "手动实用先锋版", "en": "Base Manual", "weight": 30, "tierBias": -1},
            {"zh": "自动舒适家用版", "en": "Comfort AT / CVT", "weight": 36, "tierBias": 0},
            {"zh": "智联尊享高配版", "en": "Premier Tech", "weight": 16, "tierBias": 1},
            {"zh": "运动旗舰版", "en": "Sport Flagship", "weight": 8, "tierBias": 1},
            {"zh": "网约/运营专供版", "en": "Fleet / Taxi Edition", "weight": 10, "tierBias": -1},
        ]
    if origin == "JP":
        return [
            {"zh": "DX 手动经济版", "en": "DX / Base MT", "weight": 28, "tierBias": -1},
            {"zh": "GL 主力家用版", "en": "GL / EX Automatic", "weight": 36, "tierBias": 0},
            {"zh": "混动/四驱高配版", "en": "Hybrid / AWD", "weight": 18, "tierBias": 1},
            {"zh": "旅行/实用衍生版", "en": "Touring / Wagon", "weight": 10, "tierBias": 0},
            {"zh": "Si / S 运动版", "en": "Sport / RS", "weight": 8, "tierBias": 1},
        ]
    # US / KR_IN mainstream sedans/hatches/SUVs
    return [
        {"zh": "SE 实用入门版", "en": "Base / SE", "weight": 28, "tierBias": -1},
        {"zh": "SEL 主力家用版", "en": "LX / SEL Automatic", "weight": 36, "tierBias": 0},
        {"zh": "Touring 长途巡航版", "en": "Touring / Executive", "weight": 16, "tierBias": 0},
        {"zh": "Limited 豪华四驱版", "en": "Limited / AWD", "weight": 12, "tierBias": 1},
        {"zh": "GT / Sport 运动版", "en": "Sport / GT", "weight": 8, "tierBias": 1},
    ]


def pick_colors(row: dict, cached: dict) -> List[str]:
    if cached and isinstance(cached.get("colors"), list) and len(cached["colors"]) >= 2:
        return cached["colors"]
    y1 = int(row["year_start"])
    if y1 < 1920:
        era = "brass"
    elif y1 < 1950:
        era = "prewar"
    elif y1 < 1970:
        era = "golden"
    elif y1 < 1990:
        era = "turbo"
    elif y1 < 2010:
        era = "modern"
    else:
        era = "electric"
    pal = PALETTE_BY_ERA[era]
    idx = stable_int(row["id"] + "_col", len(pal))
    return [pal[idx], pal[(idx + 1) % len(pal)], pal[(idx + 2) % len(pal)]]


def convert_row(row: dict, cache: Dict[str, dict]) -> dict:
    cid = row["id"].strip()
    origin = row["origin"].strip()
    bs = row["body_style"].strip()
    assert bs in VALID_BODY_STYLE_SET, f"Invalid bodyStyle {bs} on {cid}"
    y1 = int(row["year_start"])
    y2 = int(row["year_end"])
    weight = int(row["weight"])
    tags = [t for t in row["pack_tags"].split("|") if t]
    if cid in TOP150_BY_ID and TOP150_BY_ID[cid][2] == "cinema" and "cinema" not in tags:
        tags.append("cinema")
    cached = cache.get(cid, {})

    fuel = infer_fuel(row, cached)
    base_life = compute_base_life(row, cached)
    eng_zh, eng_en = infer_engine(row, fuel, cached)
    fac_zh, fac_en = infer_factory(row, cached)
    base_stats, stats_bias = compute_stats_and_bias(row, cached)
    trims = build_trims(row, fuel, cached)
    colors = pick_colors(row, cached)

    if cached and cached.get("avgKmPerYear"):
        avg_km = int(cached["avgKmPerYear"])
    elif y1 < 1930:
        avg_km = 5500
    elif y1 < 1960:
        avg_km = 9000
    elif bs in ("van_commercial", "van_micro", "pickup_compact", "pickup_fullsize"):
        avg_km = 18500
    elif bs in ("supercar_wedge", "supercar_modern"):
        avg_km = 5000
    else:
        avg_km = 13800

    return {
        "id": cid,
        "brand": row["brand"].strip(),
        "name": {
            "zh": row["name_zh"].strip(),
            "en": row["name_en"].strip(),
        },
        "origin": origin,
        "yearStart": y1,
        "yearEnd": y2,
        "bodyStyle": bs,
        "weight": weight,
        "baseLife": base_life,
        "statsBias": stats_bias,
        "trims": trims,
        "packTags": tags,
        "image": f"assets/cars/{cid}.webp",
        "fuel": fuel,
        "engine": {"zh": eng_zh, "en": eng_en},
        "factory": {"zh": fac_zh, "en": fac_en},
        "avgKmPerYear": avg_km,
        "baseStats": base_stats,
        "colors": colors,
    }


def generate_origin_shard(origin: str, csv_path: Path, cache_path: Path, models_dir: Path) -> Tuple[int, int]:
    cache = json.loads(cache_path.read_text(encoding="utf-8")) if cache_path.exists() else {}
    rows = list(csv.DictReader(csv_path.open("r", encoding="utf-8")))
    origin_rows = [r for r in rows if r["origin"] == origin]
    payload = [convert_row(r, cache) for r in origin_rows]
    out_file = models_dir / ORIGIN_SHARD_FILES[origin]
    out_file.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    trims_total = sum(len(item["trims"]) for item in payload)
    return len(payload), trims_total


def update_manifest(models_dir: Path) -> None:
    shards = []
    for origin in ORIGIN_ORDER:
        fname = ORIGIN_SHARD_FILES[origin]
        data = json.loads((models_dir / fname).read_text(encoding="utf-8"))
        shards.append(
            {
                "origin": origin,
                "file": fname,
                "count": len(data),
                "trimsCount": sum(len(x.get("trims", [])) for x in data),
            }
        )
    manifest = {
        "schemaVersion": 3,
        "assetsEnabled": False,
        "totalModels": sum(s["count"] for s in shards),
        "totalTrims": sum(s["trimsCount"] for s in shards),
        "shards": shards,
    }
    (models_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--origin", choices=ORIGIN_ORDER, help="Generate a single origin shard")
    parser.add_argument("--all", action="store_true", help="Generate all 10 origin shards sequentially")
    parser.add_argument("--update-manifest", action="store_true", help="Update src/data/models/manifest.json")
    args = parser.parse_args()

    scripts_dir = Path(__file__).resolve().parent
    root_dir = scripts_dir.parent
    csv_path = scripts_dir / "car_master_list.csv"
    cache_path = scripts_dir / "existing_metadata_cache.json"
    models_dir = root_dir / "src" / "data" / "models"

    targets = [args.origin] if args.origin else (ORIGIN_ORDER if args.all else [])
    for o in targets:
        cnt, t_cnt = generate_origin_shard(o, csv_path, cache_path, models_dir)
        print(f"Generated {ORIGIN_SHARD_FILES[o]:<12s} ({o:<7s}): {cnt:3d} models, {t_cnt:4d} trims")

    if args.update_manifest or args.all:
        update_manifest(models_dir)
        print("Updated manifest.json (schemaVersion=3, assetsEnabled=false)")


if __name__ == "__main__":
    main()
