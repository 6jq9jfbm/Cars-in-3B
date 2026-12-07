from __future__ import annotations

import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

# 输出规格
PACK_W, PACK_H, PACK_PAD = 600, 840, 20
PACK_BG_THRESH = 28  # 清除卡包外围浅灰阴影与白边，同时保护铝箔高光

BG_W, BG_H = 1280, 720
IMG_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def process_pack(src_path: Path, out_path: Path, bg_thresh: int = PACK_BG_THRESH) -> None:
    """原版 RGB 泛洪抠除卡包白底 + 1px 亮边柔化 + 居中对齐到 600x840 透明 WebP。"""
    rgb = Image.open(src_path).convert("RGB")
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
    lum_inner = 0.299 * rgba[:, :, 0] + 0.587 * rgba[:, :, 1] + 0.114 * rgba[:, :, 2]
    core = (rgba[:, :, 3] > 32) & (lum_inner < 232)
    ys, xs = np.where(core)
    if len(xs) > 0 and len(ys) > 0:
        bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    else:
        bbox = cut.getbbox()
    if not bbox:
        raise ValueError(f"抠图后为空: {src_path}")

    pack = cut.crop(bbox)
    scale = min((PACK_W - PACK_PAD * 2) / pack.width, (PACK_H - PACK_PAD * 2) / pack.height)
    pack = pack.resize((max(1, int(pack.width * scale)), max(1, int(pack.height * scale))), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (PACK_W, PACK_H), (0, 0, 0, 0))
    canvas.paste(pack, ((PACK_W - pack.width) // 2, (PACK_H - pack.height) // 2), pack)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, "WEBP", quality=92, method=6)
    print(f"[PACK] {src_path.name} -> {out_path}")


def process_bg(src_path: Path, out_path: Path) -> None:
    """去除可能存在的极细白边，并按底边锚定裁切缩放到 1280x720 WebP（兼容 4:3 保护路面）。"""
    rgb = Image.open(src_path).convert("RGB")
    arr = np.array(rgb)

    # 仅裁掉外围纯白边框（如果 AI 偶尔带了 2~10px 白边）
    non_white = (arr[:, :, 0] < 245) | (arr[:, :, 1] < 245) | (arr[:, :, 2] < 245)
    ys, xs = np.where(non_white)
    if len(xs) > 0:
        rgb = rgb.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))

    w, h = rgb.size
    target_ratio = BG_W / BG_H
    src_ratio = w / h

    if src_ratio < target_ratio:
        # 原图偏高（如 4:3）：锚定底边，只裁顶部天空，完整保留底部平直路面
        new_h = int(round(w / target_ratio))
        rgb = rgb.crop((0, max(0, h - new_h), w, h))
    elif src_ratio > target_ratio:
        # 原图偏宽：水平居中裁切
        new_w = int(round(h * target_ratio))
        x0 = max(0, (w - new_w) // 2)
        rgb = rgb.crop((x0, 0, x0 + new_w, h))

    final = rgb.resize((BG_W, BG_H), Image.Resampling.LANCZOS)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    final.save(out_path, "WEBP", quality=88, method=6)
    print(f"[BG]   {src_path.name} -> {out_path}")


def write_unified_manifest(assets_root: Path, manifest_path: Path) -> None:
    """扫描 cars / silhouettes / packs / bgs 四个目录，生成统一前端清单。

    注意：silhouettes（64 张通用剪影）是 1,424 款无实车图车型的渲染回退，
    必须与 cars 一起写入清单；否则重跑本脚本会清空剪影登记，导致前端
    SIL_SET 变空、SIL_SET 相关回退全部失效（卡面退化为 Canvas 立体场景）。
    """
    def list_stems(sub: str) -> list[str]:
        d = assets_root / sub
        return sorted(p.stem for p in d.glob("*.webp")) if d.exists() else []

    manifest = {
        "cars": list_stems("cars"),
        "silhouettes": list_stems("silhouettes"),
        "packs": list_stems("packs"),
        "bgs": list_stems("bgs"),
    }
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    # Write LF explicitly: the repo stores text as LF (.gitattributes eol=lf), so a
    # CRLF working copy only produces `git add` warnings on every regeneration.
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2),
        encoding="utf-8",
        newline="\n",
    )
    print(
        f"\n[MANIFEST] 已更新 {manifest_path} "
        f"(cars={len(manifest['cars'])}, silhouettes={len(manifest['silhouettes'])}, "
        f"packs={len(manifest['packs'])}, bgs={len(manifest['bgs'])})"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="批量处理卡包封面（抠白底）与时代背景（底边锚定 16:9），并生成统一资产清单")
    parser.add_argument("--raw", type=Path, default=Path("raw"), help="原图根目录（含 packs/ 与 bgs/）")
    parser.add_argument("--assets", type=Path, default=Path("public/assets"), help="静态资产输出根目录")
    parser.add_argument("--manifest", type=Path, default=Path("src/data/assetManifest.json"), help="统一清单 JSON 输出路径")
    parser.add_argument("--pack-thresh", type=int, default=PACK_BG_THRESH, help=f"卡包白底容差（默认 {PACK_BG_THRESH}）")
    args = parser.parse_args()

    raw_packs = args.raw / "packs"
    if raw_packs.exists():
        for p in sorted(raw_packs.iterdir()):
            if p.suffix.lower() in IMG_EXTS:
                process_pack(p, args.assets / "packs" / f"{p.stem}.webp", bg_thresh=args.pack_thresh)

    raw_bgs = args.raw / "bgs"
    if raw_bgs.exists():
        for p in sorted(raw_bgs.iterdir()):
            if p.suffix.lower() in IMG_EXTS:
                process_bg(p, args.assets / "bgs" / f"{p.stem}.webp")

    write_unified_manifest(args.assets, args.manifest)


if __name__ == "__main__":
    main()