from pathlib import Path
import numpy as np
from PIL import Image

PACK_DIR = Path("public/assets/packs")
PACK_W, PACK_H, PACK_PAD = 600, 840, 20


def tight_pack_bbox(rgba: Image.Image) -> tuple[int, int, int, int] | None:
    """用行列不透明像素投影定位真正的卡包主体，自动忽略角落噪点与底部淡影。"""
    arr = np.array(rgba, dtype=np.uint8)
    h, w = arr.shape[:2]
    solid = arr[:, :, 3] >= 180

    row_cnt = solid.sum(axis=1)
    col_cnt = solid.sum(axis=0)

    ys = np.where(row_cnt >= max(15, int(w * 0.08)))[0]
    xs = np.where(col_cnt >= max(15, int(h * 0.08)))[0]
    if len(xs) == 0 or len(ys) == 0:
        return None
    return int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1


def main() -> None:
    count = 0
    for p in sorted(PACK_DIR.glob("*.webp")):
        im = Image.open(p).convert("RGBA")
        bbox = tight_pack_bbox(im)
        if not bbox:
            print(f"[SKIP] {p.name} 未检测到主体")
            continue

        pack = im.crop(bbox)
        scale = min((PACK_W - PACK_PAD * 2) / pack.width, (PACK_H - PACK_PAD * 2) / pack.height)
        new_size = (max(1, int(round(pack.width * scale))), max(1, int(round(pack.height * scale))))
        pack = pack.resize(new_size, Image.Resampling.LANCZOS)

        canvas = Image.new("RGBA", (PACK_W, PACK_H), (0, 0, 0, 0))
        canvas.paste(pack, ((PACK_W - pack.width) // 2, (PACK_H - pack.height) // 2), pack)
        canvas.save(p, "WEBP", quality=92, method=6)
        count += 1
        print(f"[FIXED] {p.name}: bbox={bbox} -> {new_size}")

    print(f"\n完成！已将 {count} 张卡包统一裁紧并居中对齐到 {PACK_W}x{PACK_H}。")


if __name__ == "__main__":
    main()