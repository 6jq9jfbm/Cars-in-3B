from __future__ import annotations

import argparse
import random
from pathlib import Path

COLORS = ["white", "silver", "black", "red", "blue", "yellow", "green", "champagne"]

# 旧 36 轮廓 -> 新体系主模板 ID 映射（26 个直连 + 10 个复用为主子类）
LEGACY_TO_NEW: dict[str, str] = {
    "horseless_carriage": "tpl_horseless_carriage",
    "vintage_tourer":     "tpl_vintage_1910s20s",
    "classic_50s_fin":    "tpl_50s_us_fin",
    "classic_bubble":     "tpl_classic_bubble",
    "keicar_tall":        "tpl_keicar_tall",
    "keicar_hatch":       "tpl_keicar_hatch",
    "keicar_sport":       "tpl_keicar_sport",
    "van_micro":          "tpl_van_micro",
    "sedan_70s_boxy":     "tpl_sedan_70s_boxy",
    "sedan_80s_boxy":     "tpl_sedan_80s_boxy",
    "sedan_90s":          "tpl_sedan_90s",
    "sedan_2000s":        "tpl_sedan_2000s",
    "sedan_modern":       "tpl_sedan_modern_2010s",
    "sedan_luxury":       "tpl_lux_modern",
    "sedan_ev_fastback":  "tpl_sedan_ev_fastback",
    "wagon_modern":       "tpl_wagon_modern",
    "hatch_80s":          "tpl_hatch_80s",
    "hatch_90s":          "tpl_hatch_90s",
    "hatch_modern":       "tpl_hatch_modern_round",
    "wagon_boxy":         "tpl_wagon_boxy",
    "classic_roadster":   "tpl_classic_roadster",
    "roadster_modern":    "tpl_roadster_modern",
    "coupe_jdm":          "tpl_coupe_jdm",
    "coupe_muscle":       "tpl_coupe_muscle",
    "coupe_gt":           "tpl_coupe_gt_classic",
    "supercar_wedge":     "tpl_supercar_wedge",
    "supercar_modern":    "tpl_supercar_modern",
    "rally_homologation": "tpl_rally_homologation",
    "offroad_boxy":       "tpl_offroad_boxy",
    "suv_90s":            "tpl_suv_90s",
    "suv_modern":         "tpl_suv_2010s_asia_us",
    "mpv_family":         "tpl_mpv_90s00s",
    "pickup_compact":     "tpl_pickup_midsize",
    "pickup_fullsize":    "tpl_pickup_fullsize",
    "ute_coupe":          "tpl_ute_coupe",
    "van_commercial":     "tpl_van_longnose",
}


def main() -> None:
    parser = argparse.ArgumentParser(description="将旧 4 色模板随机保留 1 色，并重命名为新 tpl_ 单文件")
    parser.add_argument("dir", type=Path, help="轮廓图目录（如 public/assets/silhouettes）")
    parser.add_argument("--seed", type=int, default=42, help="随机种子（保证结果可复现）")
    parser.add_argument("--keep-legacy-name", action="store_true", help="保留原文件名（仅去掉颜色后缀，不加 tpl_ 映射）")
    parser.add_argument("--dry-run", action="store_true", help="仅预演，不真正删除/重命名")
    args = parser.parse_args()

    rng = random.Random(args.seed)
    groups: dict[str, list[Path]] = {}

    for p in sorted(args.dir.glob("*.webp")):
        stem = p.stem
        matched_base = None
        for c in COLORS:
            suffix = f"_{c}"
            if stem.endswith(suffix):
                matched_base = stem[: -len(suffix)]
                break
        if matched_base:
            groups.setdefault(matched_base, []).append(p)

    if not groups:
        print(f"未在 {args.dir} 中找到带颜色后缀的 .webp 文件。")
        return

    kept, removed = 0, 0
    for base, files in sorted(groups.items()):
        chosen = rng.choice(files)
        new_stem = base if args.keep_legacy_name else LEGACY_TO_NEW.get(base, f"tpl_{base}")
        target = args.dir / f"{new_stem}.webp"

        print(f"[KEEP] {chosen.name} -> {target.name}  (删除其余 {len(files) - 1} 张)")
        if not args.dry_run:
            for f in files:
                if f != chosen:
                    f.unlink()
                    removed += 1
            if chosen != target:
                chosen.replace(target)
        kept += 1

    mode = "【预演模式】" if args.dry_run else "完成！"
    print(f"\n{mode} 共整理 {kept} 个模板，删除 {removed} 张冗余色图。")


if __name__ == "__main__":
    main()