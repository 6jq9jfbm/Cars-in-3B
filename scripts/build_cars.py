from __future__ import annotations

import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

# 与 36 轮廓完全对齐的输出规格：800x400 透明底 WebP，轮胎底边统一距底部 24px
CANVAS_W, CANVAS_H = 800, 400
PAD_X, PAD_TOP, PAD_BOTTOM = 56, 30, 24
BG_THRESH = 24       # 外部白底泛洪容差
HOLE_MIN_RGB = 246   # 仅用于镂空老爷车：内部封闭纯白洞的最低亮度
HOLE_MAX_SAT = 8     # 仅用于镂空老爷车：内部封闭纯白洞的最大通道色差

# 仅对存在大面积封闭镂空（敞篷顶棚/钢丝辐条）的车型自动开启内部白洞清理
AUTO_HOLE_IDS: set[str] = {
    "benz_patent_1886",
    "ford_model_t",
    "rolls_silver_ghost",
    "bugatti_type_35",
}

# 13 组 P0 专属车 2x2 映射（严格对应：左上、右上、左下、右下）
CAR_BATCHES: dict[int, list[str]] = {
    1:  ["benz_patent_1886", "ford_model_t", "rolls_silver_ghost", "bugatti_type_35"],
    2:  ["aston_db5", "ferrari_250_gto", "toyota_2000gt", "lamborghini_miura"],
    3:  ["lamborghini_countach", "ferrari_f40", "ferrari_testarossa", "lotus_esprit"],
    4:  ["delorean_dmc12", "ferrari_308_gtb", "honda_nsx_na1", "lancia_stratos"],
    5:  ["mclaren_f1", "porsche_carrera_gt", "pagani_zonda", "ford_gt_2005"],
    6:  ["ferrari_laferrari", "porsche_918_spyder", "bugatti_veyron", "bugatti_chiron"],
    7:  ["koenigsegg_agera", "koenigsegg_jesko", "yangwang_u9", "lexus_lfa"],
    8:  ["nissan_skyline_r32", "nissan_skyline_r34", "mazda_rx7_fd", "toyota_supra_a80"],
    9:  ["audi_sport_quattro_s1", "lancia_delta_hf", "subaru_impreza_gc8", "subaru_impreza_gd"],
    10: ["dodge_charger_68", "ford_mustang_64", "pontiac_firebird_ta", "ford_falcon_au"],
    11: ["ford_mustang_darkhorse", "chevy_corvette_c8", "dodge_challenger_lc", "chevy_camaro_5"],
    12: ["hongqi_ca72", "plymouth_fury_58", "peugeot_406_taxi", "toyota_corolla_ae86"],
    13: ["vw_transporter_t1", "gmc_vandura", "ford_anglia_105e", "pontiac_aztek"],
# --- 第 2 批：高频国民实车 40 辆（Batch 14~23）---
    14: ["cus_vw_santana_b2", "cus_lada_2106_2107", "cus_nissan_sunny_b13", "cus_crown_vic_police"],
    15: ["cus_toyota_corolla_90s", "cus_toyota_camry_90s", "cus_cn_millennium_sedan", "cus_honda_civic_mod"],
    16: ["cus_vw_lavida_sagitar", "cus_toyota_corolla_mod", "cus_nissan_sylphy", "cus_toyota_camry_mod"],
    17: ["cus_honda_accord_mod", "cus_bmw_3_f30", "cus_byd_qin_plus", "cus_tesla_model_3"],
    18: ["cus_vw_golf_mk2", "cus_tj_xiali", "cus_vw_golf_mod", "cus_toyota_prius"],
    19: ["cus_honda_fit", "cus_yaris_fiesta", "cus_maruti_alto", "cus_byd_dolphin_seagull"],
    20: ["cus_wuling_mini_ev", "cus_suzuki_wagon_r", "cus_wuling_rongguang", "cus_toyota_hiace"],
    21: ["cus_toyota_rav4", "cus_honda_crv", "cus_vw_tiguan", "cus_byd_song_yuan"],
    22: ["cus_toyota_highlander", "cus_chery_tiggo", "cus_tesla_model_y", "cus_toyota_avanza"],
    23: ["cus_dodge_ram", "cus_chevy_silverado", "cus_ford_ranger", "cus_hyundai_porter"],
}


def cutout_and_align(
    tile: Image.Image,
    bg_thresh: int = BG_THRESH,
    clean_holes: bool = False,
    hole_min: int = HOLE_MIN_RGB,
    hole_sat: int = HOLE_MAX_SAT,
) -> Image.Image:
    """原版外部泛洪抠白底 + 1px 亮边去毛边；仅在 clean_holes=True 时清理封闭纯白洞。"""
    rgb = tile.convert("RGB")
    w, h = rgb.size

    padded = Image.new("RGB", (w + 4, h + 4), (255, 255, 255))
    padded.paste(rgb, (2, 2))

    marked = padded.copy()
    ImageDraw.floodfill(marked, (0, 0), (255, 0, 255), thresh=bg_thresh)

    arr_orig = np.array(padded, dtype=np.uint8)
    arr_mark = np.array(marked, dtype=np.uint8)
    is_bg = (
        (arr_mark[:, :, 0] == 255)
        & (arr_mark[:, :, 1] == 0)
        & (arr_mark[:, :, 2] == 255)
    )

    # 仅针对镂空敞篷/钢丝辐条车清理封闭纯白洞，不做额外扩张以免伤及车漆高光
    if clean_holes:
        r = arr_orig[:, :, 0].astype(np.int16)
        g = arr_orig[:, :, 1].astype(np.int16)
        b = arr_orig[:, :, 2].astype(np.int16)
        min_c = np.minimum(np.minimum(r, g), b)
        max_c = np.maximum(np.maximum(r, g), b)
        is_pure_white = (min_c >= hole_min) & ((max_c - min_c) <= hole_sat)
        is_bg = is_bg | is_pure_white

    # 原版 1px 邻域亮边去白毛边（保持黑墨线锐利）
    alpha = np.where(is_bg, 0, 255).astype(np.uint8)
    bg_dilated = (
        np.roll(is_bg, 1, 0) | np.roll(is_bg, -1, 0)
        | np.roll(is_bg, 1, 1) | np.roll(is_bg, -1, 1)
    )
    edge = (~is_bg) & bg_dilated
    lum = 0.299 * arr_orig[:, :, 0] + 0.587 * arr_orig[:, :, 1] + 0.114 * arr_orig[:, :, 2]
    light_edge = edge & (lum > 185)
    alpha[light_edge] = np.clip((255.0 - lum[light_edge]) * 3.5, 0, 255).astype(np.uint8)

    rgba = np.dstack([arr_orig, alpha])[2:-2, 2:-2]
    cut = Image.fromarray(rgba, "RGBA")
    bbox = cut.getbbox()
    if not bbox:
        return Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))

    car = cut.crop(bbox)
    max_w = CANVAS_W - PAD_X * 2
    max_h = CANVAS_H - PAD_TOP - PAD_BOTTOM
    scale = min(max_w / car.width, max_h / car.height)
    new_size = (max(1, int(car.width * scale)), max(1, int(car.height * scale)))
    car = car.resize(new_size, Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    paste_x = (CANVAS_W - car.width) // 2
    paste_y = CANVAS_H - PAD_BOTTOM - car.height
    canvas.paste(car, (paste_x, paste_y), car)
    return canvas


def save_preview_sheet(items: list[tuple[str, Image.Image]], out_path: Path) -> None:
    """在复古杂志纸底色 #F3EFE6 上拼出验收图。"""
    cols = 2 if len(items) > 1 else 1
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGB", (CANVAS_W * cols, CANVAS_H * rows), (243, 239, 230))
    draw = ImageDraw.Draw(sheet)

    for idx, (label, img) in enumerate(items):
        x = (idx % cols) * CANVAS_W
        y = (idx // cols) * CANVAS_H
        sheet.paste(img, (x, y), img)
        tag_w = max(140, len(label) * 7 + 20)
        draw.rectangle([x + 10, y + 10, x + 10 + tag_w, y + 34], fill=(20, 20, 20))
        draw.text((x + 18, y + 16), label, fill=(243, 239, 230))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, "PNG")
    print(f"  [PREVIEW] {out_path}")


def update_manifest(out_dir: Path, manifest_path: Path) -> None:
    available_ids = sorted(p.stem for p in out_dir.glob("*.webp"))
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(
        json.dumps(available_ids, ensure_ascii=False, indent=2),
        encoding="utf-8",
        newline="\n",
    )
    print(f"[MANIFEST] 已更新 {manifest_path}（共 {len(available_ids)} 辆专属车）")


def resolve_names(src_path: Path, grid: int, batch_no: int | None, names_arg: str) -> list[str] | None:
    if batch_no is not None:
        return CAR_BATCHES[batch_no]
    custom = [n.strip() for n in names_arg.split(",") if n.strip()]
    if custom:
        return custom
    if grid == 1:
        return [src_path.stem]
    return None


def process_image(
    src_path: Path,
    out_dir: Path,
    grid: int,
    names: list[str] | None,
    args: argparse.Namespace,
    preview_name: str,
) -> None:
    img = Image.open(src_path)
    w, h = img.size
    out_dir.mkdir(parents=True, exist_ok=True)

    total_tiles = grid * grid
    if names and len(names) != total_tiles:
        raise ValueError(f"名称数量 ({len(names)}) 与网格格子数 ({total_tiles}) 不一致")

    inset = 2 if grid == 2 else 0
    results: list[tuple[str, Image.Image]] = []

    idx = 0
    for r in range(grid):
        for c in range(grid):
            x0 = c * w // grid + inset
            y0 = r * h // grid + inset
            x1 = (c + 1) * w // grid - inset
            y1 = (r + 1) * h // grid - inset
            tile = img.crop((x0, y0, x1, y1))

            stem = names[idx] if names else f"{src_path.stem}_{idx + 1}"
            use_holes = args.holes or ((not args.no_auto_holes) and (stem in AUTO_HOLE_IDS))

            cutout = cutout_and_align(
                tile,
                bg_thresh=args.thresh,
                clean_holes=use_holes,
                hole_min=args.hole_min,
                hole_sat=args.hole_sat,
            )
            out_file = out_dir / f"{stem}.webp"
            cutout.save(out_file, "WEBP", quality=95, method=6)
            results.append((stem, cutout))
            tag = " [holes]" if use_holes else ""
            print(f"[OK] {out_file}{tag}")
            idx += 1

    if not args.no_preview:
        save_preview_sheet(results, out_dir / "_previews" / f"{preview_name}_preview.png")


def find_batch_file(raw_dir: Path, batch_no: int) -> Path | None:
    for stem in (f"batch{batch_no:02d}", f"batch{batch_no}"):
        for ext in (".png", ".jpg", ".jpeg", ".webp"):
            p = raw_dir / f"{stem}{ext}"
            if p.exists():
                return p
    return None


def main() -> None:
    parser = argparse.ArgumentParser(description="专属车 2x2 切图 + 原版泛洪去白边（仅镂空老爷车自动抠洞）")
    parser.add_argument("input", type=Path, help="单图路径，或存放 batch01~batch13 的目录")
    parser.add_argument("output", type=Path, help="输出目录（如 public/assets/cars）")
    parser.add_argument("--batch", type=int, choices=sorted(CAR_BATCHES.keys()), help="单图模式下指定 1~13 组排号")
    parser.add_argument("--grid", type=int, choices=[1, 2], help="1=单图，2=2x2 网格（传 --batch 时默认 2）")
    parser.add_argument("--names", type=str, default="", help="手动指定逗号分隔的模型 ID")
    parser.add_argument("--thresh", type=int, default=BG_THRESH, help=f"外部白底容差（默认 {BG_THRESH}）")
    parser.add_argument("--holes", action="store_true", help="强制开启内部纯白洞清理（个别敞篷/镂空轮毂车手动用）")
    parser.add_argument("--no-auto-holes", action="store_true", help="关闭对 Batch 01 老爷车的自动抠洞")
    parser.add_argument("--hole-min", type=int, default=HOLE_MIN_RGB, help=f"内部纯白洞最低亮度（默认 {HOLE_MIN_RGB}）")
    parser.add_argument("--hole-sat", type=int, default=HOLE_MAX_SAT, help=f"内部纯白洞最大色差（默认 {HOLE_MAX_SAT}）")
    parser.add_argument("--manifest", type=Path, default=Path("src/data/customCarManifest.json"), help="清单 JSON 路径")
    parser.add_argument("--no-manifest", action="store_true", help="跳过更新清单 JSON")
    parser.add_argument("--no-preview", action="store_true", help="不生成复古纸底预览图")
    args = parser.parse_args()

    if args.input.is_dir():
        found_any = False
        for batch_no, names in CAR_BATCHES.items():
            src = find_batch_file(args.input, batch_no)
            if not src:
                continue
            found_any = True
            process_image(src, args.output, 2, names, args, f"batch{batch_no:02d}")
        if not found_any:
            raise FileNotFoundError(f"在目录 {args.input} 中未找到 batch01~batch13 图片文件")
    else:
        grid = args.grid if args.grid is not None else (2 if args.batch is not None else 1)
        names = resolve_names(args.input, grid, args.batch, args.names)
        preview_name = f"batch{args.batch:02d}" if args.batch is not None else args.input.stem
        process_image(args.input, args.output, grid, names, args, preview_name)

    if not args.no_manifest:
        update_manifest(args.output, args.manifest)


if __name__ == "__main__":
    main()