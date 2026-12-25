"""Store covers from the game's own screenshots.

    DSF=2.6667 node tools/test/play.js docs <out> store
    cp <out>/[01]*.png art/store/screenshots/ && cp <out>/clean_*.png art/store/screenshots/clean/
    python3 tools/publish/make_covers.py [out_dir]

Writes cover_square.png (800x800), cover_portrait.png (1080x1920) and cover_landscape.png (1920x1080) in art/store
from the HUD-free shots in art/store/screenshots/clean (the game's pack art, see CREDITS.md), with the title in the
Ninja Adventure pack's font (CC0). Change PRE / TITLE / TAGLINE here if the game's name changes.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CLEAN = os.path.join(ROOT, "art", "store", "screenshots", "clean")
FONT = os.path.join(ROOT, "art", "third_party", "ninja_adventure", "Ui", "Font", "NormalFont.ttf")
PRE = "INTO THE"
TITLE = "THICKET"
TAGLINE = "FIND YOUR WAY BACK ALIVE"
ACCENT = (232, 176, 84)
INK = (16, 20, 12)


def crop_to(im, w, h, cx, cy, zoom=1.0):
    """A w:h window centred near (cx, cy) (fractions of the picture), scaled to w x h."""
    s = max(w / im.width, h / im.height) * zoom
    cw, ch = w / s, h / s
    x = min(max(0, cx * im.width - cw / 2), im.width - cw)
    y = min(max(0, cy * im.height - ch / 2), im.height - ch)
    return im.crop((round(x), round(y), round(x + cw), round(y + ch))).resize((w, h), Image.LANCZOS)


def shade(im, top, bottom, strength=200):
    """Darken the top band (0..top) and the bottom band (bottom..h) so the words read."""
    w, h = im.size
    mask = Image.new("L", (1, h), 0)
    for y in range(h):
        a = 0
        if y < top:
            a = strength * (1 - y / top) ** 1.3
        elif y > bottom:
            a = strength * ((y - bottom) / (h - bottom)) ** 1.3
        mask.putpixel((0, y), int(a))
    return Image.composite(Image.new("RGB", (w, h), INK), im, mask.resize((w, h)))


def words(im, cx, y, size, tag_size, gap):
    d = ImageDraw.Draw(im)
    big = ImageFont.truetype(FONT, size)
    small = ImageFont.truetype(FONT, tag_size)
    stroke = max(4, size // 14)
    pre = ImageFont.truetype(FONT, int(size * 0.42))
    d.text((cx, y), PRE.replace(" ", "  "), font=pre, fill=(245, 240, 226), anchor="mt", stroke_width=max(3, size // 24), stroke_fill=INK)
    y += int(size * 0.42) + size // 8
    d.text((cx + stroke, y + stroke * 1.4), TITLE, font=big, fill=INK, anchor="mt", stroke_width=stroke, stroke_fill=INK)
    d.text((cx, y), TITLE, font=big, fill=ACCENT, anchor="mt", stroke_width=stroke, stroke_fill=INK)
    ty = y + size + gap
    d.text((cx, ty), TAGLINE.replace(" ", "   "), font=small, fill=(245, 240, 226), anchor="mt", stroke_width=max(2, tag_size // 10), stroke_fill=INK)


def main():
    out = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "art", "store"))
    care = Image.open(os.path.join(CLEAN, "clean_care.png")).convert("RGB")
    night = Image.open(os.path.join(CLEAN, "clean_night.png")).convert("RGB")
    # Portrait: camp, with the care package coming down beside it.
    im = crop_to(care, 1080, 1920, 0.5, 0.42, 1.25)
    im = shade(im, 720, 1500)
    words(im, 540, 150, 160, 50, 40)
    im.save(os.path.join(out, "cover_portrait.png"))
    # Square: the same scene, closer.
    im = crop_to(care, 800, 800, 0.5, 0.29, 1.05)
    im = shade(im, 400, 660)
    words(im, 400, 36, 110, 32, 20)
    im.save(os.path.join(out, "cover_square.png"))
    # Landscape: night at camp, wolves at the edge of the firelight.
    im = crop_to(night, 1920, 1080, 0.55, 0.31, 1.0)
    im = shade(im, 480, 820, 210)
    words(im, 960, 44, 140, 44, 28)
    im.save(os.path.join(out, "cover_landscape.png"))
    print("Wrote cover_portrait.png, cover_square.png, cover_landscape.png in", out)


if __name__ == "__main__":
    main()
