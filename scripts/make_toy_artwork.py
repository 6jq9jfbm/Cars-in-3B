#!/usr/bin/env python3
"""Generate the Toy poster (cover) and icon for Cars // 3B.

Output:
  dist/toy-art/poster.png   1200x900  4:3 landscape cover
  dist/toy-art/icon.png      512x512  square app icon

The artwork is composed from the project's own assets so it always matches the
shipped art direction (cream newsprint + ink + signal red + gold).
"""

from __future__ import annotations

import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist" / "toy-art"
CARDS = ROOT / "public" / "assets" / "cars"

INK = (20, 20, 20)
DEEP = (15, 29, 46)
CREAM = (243, 239, 230)
PAPER = (249, 245, 235)
SLATE = (61, 79, 101)
MUTED = (150, 150, 145)
RED = (217, 43, 30)
GOLD = (242, 183, 5)

FONT_DISPLAY = r"C:\Windows\Fonts\ariblk.ttf"
FONT_CN = r"C:\Windows\Fonts\LXGWWenKai-Regular.ttf"
FONT_MONO = r"C:\Windows\Fonts\consolab.ttf"

CN_YI = "\u4ebf"
CN_FEN = "\u5206"
CN_ZHI = "\u4e4b"
CN_YI2 = "\u4e00"
CN_REN = "\u4eba\u7c7b\u6c7d\u8f66\u53f2"
CN_CHE = "\u8f66\u578b"
CN_BAO = "\u5361\u5305"
CN_CHUANQI = "\u4f20\u5947\u540d\u5f55"
CN_TAG = "\u4e00\u8f86\u8f66\u7684\u751f\u547d\u53ea\u6709\u4e09\u5341\u4ebf\u5206\u4e4b\u4e00"


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def paper(w: int, h: int, seed: int = 7) -> Image.Image:
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)
    rnd = random.Random(seed)
    for _ in range(int(w * h / 900)):
        x = rnd.randrange(w)
        y = rnd.randrange(h)
        tone = rnd.randint(-6, 6)
        base = PAPER[0] + tone
        d.point((x, y), fill=(base, base - 4, base - 12))
    for x in range(0, w, 60):
        d.line([(x, 0), (x, h)], fill=(236, 231, 220), width=1)
    return img


def make_card(model: str, year: str, w: int = 240, h: int = 330) -> Image.Image:
    """Trading card: photo + red year badge in the photo corner."""
    photo_h = int(h * 0.78)
    card = Image.new("RGB", (w, h), (255, 255, 255))
    with Image.open(CARDS / f"{model}.webp") as im:
        photo = ImageOps.fit(im.convert("RGB"), (w, photo_h), Image.LANCZOS)
    card.paste(photo, (0, 0))
    d = ImageDraw.Draw(card)
    d.rectangle([0, photo_h, w, h], fill=(255, 255, 255))
    d.rectangle([0, 0, w - 1, h - 1], outline=INK, width=4)
    d.rectangle([0, photo_h, w, photo_h + 5], fill=RED)
    bw = 70
    d.rectangle([12, 12, 12 + bw, 12 + 36], fill=RED)
    d.text((12 + bw / 2, 30), year, font=font(FONT_DISPLAY, 24), fill=(255, 255, 255), anchor="mm")
    return card


def paste_with_shadow(canvas: Image.Image, card: Image.Image, pos: tuple[int, int], angle: float) -> None:
    rot = card.rotate(angle, expand=True, resample=Image.BICUBIC, fillcolor=(255, 255, 255))
    shadow = Image.new("RGBA", rot.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rectangle([0, 0, rot.width - 1, rot.height - 1], fill=(15, 29, 46, 90))
    shadow = shadow.filter(ImageFilter.GaussianBlur(9))
    canvas.paste(shadow, (pos[0] + 6, pos[1] + 10), shadow.split()[3])
    canvas.paste(rot, pos)


def build_poster() -> Path:
    W, H = 1200, 900
    img = paper(W, H)
    d = ImageDraw.Draw(img)

    d.rectangle([26, 26, W - 27, H - 27], outline=INK, width=3)

    # masthead
    d.rectangle([56, 56, W - 57, 150], fill=INK)
    d.rectangle([56, 138, W - 57, 150], fill=RED)
    d.text((80, 62), "CARS", font=font(FONT_DISPLAY, 68), fill=CREAM)
    d.text((312, 62), "//", font=font(FONT_DISPLAY, 60), fill=(120, 120, 120))
    d.text((W - 212, 56), "3B", font=font(FONT_DISPLAY, 82), fill=GOLD)

    # headline
    d.text((80, 200), "30", font=font(FONT_DISPLAY, 112), fill=INK)
    x = 80 + 150
    for ch in (CN_YI, CN_FEN, CN_ZHI, CN_YI2):
        d.text((x, 204), ch, font=font(FONT_CN, 100), fill=INK)
        x += 104
    d.text((80, 330), CN_REN, font=font(FONT_CN, 58), fill=DEEP)
    d.text((84, 404), "CARS IN HISTORY  \u00b7  1886\u20132026", font=font(FONT_MONO, 26), fill=SLATE)
    d.rectangle([84, 446, 300, 452], fill=RED)

    # stats
    stats = [("1801", CN_CHE), ("32", CN_BAO), ("36", CN_CHUANQI)]
    x = 84
    for value, label in stats:
        d.text((x, 486), value, font=font(FONT_DISPLAY, 44), fill=INK)
        d.text((x + 2, 538), label, font=font(FONT_CN, 24), fill=SLATE)
        x += 150

    d.text((84, 604), "GACHA \u00b7 CARD COLLECTING \u00b7 1 IN 3 BILLION", font=font(FONT_MONO, 18), fill=MUTED)

    # card fan (left -> center -> right so each year badge stays readable)
    specs = [
        ("ford_model_t", "1908", -8, 620, 300),
        ("benz_patent_1886", "1886", 0, 760, 250),
        ("ferrari_250_gto", "1964", 8, 900, 300),
    ]
    for model, year, angle, cx, cy in specs:
        paste_with_shadow(img, make_card(model, year), (cx, cy), angle)

    d.text((620, 664), "1886 BENZ PATENT  \u00b7  1908 MODEL T  \u00b7  1964 250 GTO", font=font(FONT_MONO, 17), fill=SLATE)

    # footer
    d.text((84, 782), "carsin3b.com", font=font(FONT_MONO, 22), fill=SLATE)
    d.text((84, 816), CN_TAG, font=font(FONT_CN, 22), fill=MUTED)
    d.text((W - 340, 782), "BILIBILI TOY EDITION", font=font(FONT_MONO, 20), fill=MUTED)
    d.rectangle([W - 340, 818, W - 84, 822], fill=RED)

    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "poster.png"
    img.save(path, "PNG", optimize=True)
    return path


def build_icon() -> Path:
    S = 512
    img = Image.new("RGB", (S, S), INK)
    d = ImageDraw.Draw(img)
    d.rectangle([30, 30, S - 31, S - 31], outline=CREAM, width=14)
    d.rectangle([44, 44, S - 45, 112], fill=RED)
    d.text((S / 2, 176), "3B", font=font(FONT_DISPLAY, 200), fill=GOLD, anchor="ma")
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "icon.png"
    img.save(path, "PNG", optimize=True)
    return path


if __name__ == "__main__":
    p = build_poster()
    i = build_icon()
    for path in (p, i):
        with Image.open(path) as im:
            print(f"{path}  {im.size[0]}x{im.size[1]}  {path.stat().st_size/1024:.1f} KB")
