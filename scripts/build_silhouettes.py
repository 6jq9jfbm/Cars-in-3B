from __future__ import annotations

import argparse
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

# 统一输出规格：800x400 高清透明底 WebP，轮胎底边统一距底部 24px
CANVAS_W, CANVAS_H = 800, 400
PAD_X, PAD_TOP, PAD_BOTTOM = 56, 30, 24
BG_THRESH = 24  # 边缘白底容差

# 内置经典车漆库（默认输出前 4 色）
PAINTS: dict[str, tuple[int, int, int]] = {
    "white":     (236, 236, 232),  # 珍珠白
    "silver":    (176, 182, 188),  # 金属银灰
    "black":     (40,  43,  48),   # 炭黑
    "red":       (208, 40,  34),   # 赛车红
    "blue":      (32,  76,  148),  # 经典蓝
    "yellow":    (234, 186, 30),   # 信号黄
    "green":     (26,  82,  52),   # 英国赛车绿
    "champagne": (206, 190, 154),  # 香槟金
}

DEFAULT_COLORS = ["white", "silver", "black", "red"]

# 9 组 2x2 网格排号映射（每组 4 项严格对应：左上、右上、左下、右下）
BATCH_GROUPS: dict[int, list[str]] = {
    1: ["horseless_carriage", "vintage_tourer", "classic_50s_fin", "classic_bubble"],
    2: ["keicar_tall", "keicar_hatch", "keicar_sport", "van_micro"],
    3: ["sedan_70s_boxy", "sedan_80s_boxy", "sedan_90s", "sedan_2000s"],
    4: ["sedan_modern", "sedan_luxury", "sedan_ev_fastback", "wagon_modern"],
    5: ["hatch_80s", "hatch_90s", "hatch_modern", "wagon_boxy"],
    6: ["classic_roadster", "roadster_modern", "coupe_jdm", "coupe_muscle"],
    7: ["coupe_gt", "supercar_wedge", "supercar_modern", "rally_homologation"],
    8: ["offroad_boxy", "suv_90s", "suv_modern", "mpv_family"],
    9: ["pickup_compact", "pickup_fullsize", "ute_coupe", "van_commercial"],
}


def cutout_and_align(tile: Image.Image) -> Image.Image:
    """边缘泛洪抠除白底（保护白色大灯与轮毂），去 1px 白毛边并居中对齐轮胎底边。"""
    rgb = tile.convert("RGB")
    w, h = rgb.size

    padded = Image.new("RGB", (w + 4, h + 4), (255, 255, 255))
    padded.paste(rgb, (2, 2))

    marked = padded.copy()
    ImageDraw.floodfill(marked, (0, 0), (255, 0, 255), thresh=BG_THRESH)

    arr_orig = np.array(padded, dtype=np.uint8)
    arr_mark = np.array(marked, dtype=np.uint8)
    is_bg = (
        (arr_mark[:, :, 0] == 255)
        & (arr_mark[:, :, 1] == 0)
        & (arr_mark[:, :, 2] == 255)
    )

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


def recolor_green_paint(rgba_img: Image.Image, target_rgb: tuple[int, int, int]) -> Image.Image:
    """向量化精准替换亮绿车漆，保留马克笔高光阴影与黑线/车窗/轮毂/尾灯。"""
    arr = np.array(rgba_img, dtype=np.float32)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]

    max_rb = np.maximum(r, b)
    w = np.clip((g - max_rb - 8.0) / 24.0, 0.0, 1.0)
    mask = (a >= 10.0) & (w > 0.0)

    L = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
    tr, tg, tb = target_rgb

    def map_ch(ch: float) -> np.ndarray:
        return np.where(
            L <= 0.68,
            ch * (L / 0.68),
            ch + (255.0 - ch) * ((L - 0.68) / 0.32) * 0.82,
        )

    cg = max_rb + (g - max_rb) * (1.0 - w) * 0.2

    out = arr.copy()
    out[:, :, 0] = np.where(mask, r + (map_ch(tr) - r) * w, r)
    out[:, :, 1] = np.where(mask, cg + (map_ch(tg) - cg) * w, g)
    out[:, :, 2] = np.where(mask, b + (map_ch(tb) - b) * w, b)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")


def save_preview_sheet(variants: list[tuple[str, Image.Image]], out_path: Path) -> None:
    """在复古杂志纸底色 #F3EFE6 上拼出 2x2 对比图，方便快速肉眼验收。"""
    cols = 2
    rows = (len(variants) + 1) // 2
    sheet = Image.new("RGB", (CANVAS_W * cols, CANVAS_H * rows), (243, 239, 230))
    draw = ImageDraw.Draw(sheet)

    for idx, (color_name, img) in enumerate(variants):
        x = (idx % cols) * CANVAS_W
        y = (idx // cols) * CANVAS_H
        sheet.paste(img, (x, y), img)
        draw.rectangle([x + 10, y + 10, x + 110, y + 34], fill=(20, 20, 20))
        draw.text((x + 18, y + 16), color_name.upper(), fill=(243, 239, 230))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, "PNG")
    print(f"  [PREVIEW] {out_path}")


def resolve_names(src_path: Path, grid: int, batch_no: int | None, names_arg: str) -> list[str] | None:
    if batch_no is not None:
        return BATCH_GROUPS[batch_no]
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
    colors: list[str],
    make_preview: bool,
) -> None:
    img = Image.open(src_path)
    w, h = img.size
    out_dir.mkdir(parents=True, exist_ok=True)

    total_tiles = grid * grid
    if names and len(names) != total_tiles:
        raise ValueError(f"名称数量 ({len(names)}) 与网格格子数 ({total_tiles}) 不一致")

    idx = 0
    for r in range(grid):
        for c in range(grid):
            tile = img.crop((c * w // grid, r * h // grid, (c + 1) * w // grid, (r + 1) * h // grid))
            base_rgba = cutout_and_align(tile)

            stem = names[idx] if names else f"{src_path.stem}_{idx + 1}"
            variants: list[tuple[str, Image.Image]] = []

            for color_name in colors:
                if color_name not in PAINTS:
                    raise ValueError(f"未知车漆 '{color_name}'，可选: {', '.join(PAINTS.keys())}")
                painted = recolor_green_paint(base_rgba, PAINTS[color_name])
                out_file = out_dir / f"{stem}_{color_name}.webp"
                painted.save(out_file, "WEBP", quality=95, method=6)
                variants.append((color_name, painted))
                print(f"[OK] {out_file}")

            if make_preview:
                save_preview_sheet(variants, out_dir / "_previews" / f"{stem}_preview.png")

            idx += 1


def main() -> None:
    parser = argparse.ArgumentParser(description="按排号切图 + 抠白底 + 离线批量预染 4 色 WebP")
    parser.add_argument("input", type=Path, help="输入图片路径（单图或 2x2 网格图）")
    parser.add_argument("output", type=Path, help="输出目录（如 assets/cars/silhouettes）")
    parser.add_argument("--batch", type=int, choices=sorted(BATCH_GROUPS.keys()), help="按 1~9 组排号自动命名（默认 2x2 网格）")
    parser.add_argument("--grid", type=int, choices=[1, 2], help="切图网格：1=单图，2=2x2 网格（传 --batch 时默认 2）")
    parser.add_argument("--names", type=str, default="", help="手动指定逗号分隔的名称（单图或 2x2 4 个名称）")
    parser.add_argument("--colors", type=str, default=",".join(DEFAULT_COLORS), help="逗号分隔的目标车漆名")
    parser.add_argument("--no-preview", action="store_true", help="不生成复古纸底预览对比图")
    args = parser.parse_args()

    grid = args.grid if args.grid is not None else (2 if args.batch is not None else 1)
    names = resolve_names(args.input, grid, args.batch, args.names)
    colors = [c.strip() for c in args.colors.split(",") if c.strip()]
    process_image(args.input, args.output, grid, names, colors, not args.no_preview)


if __name__ == "__main__":
    main()