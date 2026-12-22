"""
Cut the game's sprites out of the Ninja Adventure asset pack (Pixel-Boy & AAA, CC0 1.0, no generative AI:
https://pixel-boy.itch.io/ninja-adventure-asset-pack). The pack's sheets we use are kept in
art/third_party/ninja_adventure/ with the licence.

Everything is scaled up with nearest-neighbour (world pieces x3, small item icons x2) so the pixels stay
sharp when GDevelop scales the screen. Writes game/assets/art/*.png and game/assets/art/manifest.json
(animation name -> frames, origin, frame time), which tools/build_project.py turns into the "Art" sprite object.

A few pictures are put together here from the pack's pieces (no new drawing): the grass ground and forest
textures, the camp clearing, a bush with 0-6 berries (berry pixels in the pack's red), a brown mushroom
(the red one recoloured), a carcass (the boar on its side, darkened).

Run: python3 tools/art/slice_pack.py
"""

import json
import os
import random

from PIL import Image, ImageEnhance, ImageOps

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
PACK = os.path.join(ROOT, "art", "third_party", "ninja_adventure")
SCRATCHIO = os.path.join(ROOT, "art", "third_party", "scratchio_wild_animals")  # CC0, ScratchIO (2019)
OUT = os.path.join(ROOT, "game", "assets", "art")
TS = "Backgrounds/Tilesets/"

_cache = {}
manifest = {}


def load(f):
    if f not in _cache:
        _cache[f] = Image.open(os.path.join(PACK, f)).convert("RGBA")
    return _cache[f]


def tile(f, c, r, w=1, h=1, size=16):
    return load(f).crop((c * size, r * size, (c + w) * size, (r + h) * size))


def up(im, s):
    return im.resize((int(round(im.width * s)), int(round(im.height * s))), Image.NEAREST)


def save(name, im, scale=3, origin=None, frame=0):
    """Save one frame; origin defaults to the middle of the (scaled) image."""
    im = up(im, scale)
    fn = "%s_%d.png" % (name, frame) if frame or name in multi else name + ".png"
    im.save(os.path.join(OUT, fn))
    a = manifest.setdefault(name, {"frames": [], "w": im.width, "h": im.height, "speed": 0, "loop": False})
    a["frames"].append(fn)
    a["origin"] = list(origin) if origin else [im.width // 2, im.height // 2]
    return im


multi = set()


def anim(name, frames, scale=3, speed=0.15, loop=True, origin=None):
    multi.add(name)
    for i, f in enumerate(frames):
        save(name, f, scale, origin, i)
    manifest[name]["speed"] = speed
    manifest[name]["loop"] = loop


def strip(f, n, w, h, row=0):
    im = load(f)
    return [im.crop((i * w, row * h, (i + 1) * w, (row + 1) * h)) for i in range(n)]


def build():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(".png") or f == "manifest.json":
            os.remove(os.path.join(OUT, f))
    nat, camp, flo = TS + "TilesetNature.png", TS + "tileset_camp.png", TS + "TilesetFloor.png"

    # ---- ground textures (tiled by the Ground and Forest objects) ----
    R = random.Random(7)
    g = Image.new("RGBA", (16 * 8, 16 * 8))
    for y in range(8):
        for x in range(8):
            c = 0 if R.random() < 0.82 else R.randint(1, 4)
            g.alpha_composite(tile(flo, c, 12), (x * 16, y * 16))
    up(g, 3).save(os.path.join(OUT, "ground_grass.png"))
    # Thick forest: pines packed close, wrapped so the texture tiles without seams.
    fs = 96
    big = Image.new("RGBA", (fs * 3, fs * 3), (40, 62, 50, 255))
    pine = tile(nat, 2, 0, 2, 2)
    for (x, y) in [(cx + (16 if ry % 2 else 0), ry * 24) for ry in range(4) for cx in range(0, fs, 32)]:
        for dx in (0, fs, 2 * fs):
            for dy in (0, fs, 2 * fs):
                big.alpha_composite(pine, (x - 16 + dx, y - 16 + dy))
    fo = big.crop((fs, fs, 2 * fs, 2 * fs))
    up(fo, 3).save(os.path.join(OUT, "ground_forest.png"))
    # The camp clearing: the pack's dirt patch (corners, edges, middle) as a 6 x 6 tile square.
    n = 6
    cg = Image.new("RGBA", (16 * n, 16 * n))
    for j in range(n):
        for i in range(n):
            c = 0 if i == 0 else 2 if i == n - 1 else 1
            r = 7 if j == 0 else 9 if j == n - 1 else 8
            cg.alpha_composite(tile(flo, c, r), (i * 16, j * 16))
    save("camp_ground", cg)

    # ---- nature ----
    # Trees stand on their trunk: the origin is the foot of the trunk, where the game's tree is.
    save("tree_pine", tile(nat, 2, 0, 2, 2), origin=(48, 82))
    save("tree_round", tile(nat, 16, 0, 2, 2), origin=(48, 82))
    save("stump", tile(nat, 4, 8))
    save("rock", tile(nat, 18, 9))
    save("hill", tile(nat, 17, 10, 4, 3))
    save("burrow", tile(nat, 7, 13))
    bush = tile(nat, 1, 10)
    spots = [(4, 5), (10, 4), (12, 9), (5, 10), (8, 7), (3, 8)]
    for k in range(7):
        b = bush.copy()
        for (x, y) in spots[:k]:
            for (dx, dy, col) in [(0, 0, (190, 38, 64)), (1, 0, (190, 38, 64)), (0, 1, (140, 24, 48)),
                                  (1, 1, (140, 24, 48)), (0, -1, (20, 27, 27)), (1, -1, (20, 27, 27))]:
                b.putpixel((x + dx, y + dy), col + (255,))
            b.putpixel((x, y), (255, 150, 160, 255))
        save("bush_%d" % k, b)
    red = tile("Actor/Monster/Mushroom/mushroom.png", 1, 3)
    save("mushroom_red", red, 2)
    brown = red.copy()
    px = brown.load()
    for y in range(brown.height):
        for x in range(brown.width):
            r, gg, b, a = px[x, y]
            if a and r > gg + 40:  # the red cap -> brown
                px[x, y] = (int(r * 0.62), int(r * 0.42 + gg * 0.2), int(r * 0.28), a)
            elif a and r > 200 and gg > 200 and b > 200:  # no white spots on the edible one
                px[x, y] = (176, 128, 90, a)
    save("mushroom", brown, 2)

    # ---- camp ----
    save("tent", tile(camp, 4, 0, 3, 3))
    save("fire_pit", tile(camp, 12, 5, 2, 2))
    save("fire_ash", tile(camp, 12, 3, 2, 2))
    fl = strip("FX/Particle/Fire.png", 8, 12, 12)
    anim("flame", [fl[i] for i in (1, 2, 3, 4, 3, 2)], 3, 0.1)
    save("rack", tile(camp, 8, 4, 2, 1))
    save("snare", tile(camp, 10, 7, 2, 2), 1)

    # ---- the hunter (Walk: 4 frames per direction in columns down, up, left, right) ----
    for i, d in enumerate(["down", "up", "left", "right"]):
        walk = load("Actor/Character/Hunter/SeparateAnim/Walk.png")
        anim("hunter_walk_" + d, [walk.crop((i * 16, r * 16, i * 16 + 16, r * 16 + 16)) for r in range(4)], 3, 0.14)
        save("hunter_idle_" + d, tile("Actor/Character/Hunter/SeparateAnim/Idle.png", i, 0))
        save("hunter_attack_" + d, tile("Actor/Character/Hunter/SeparateAnim/Attack.png", i, 0))
    save("hunter_dead", tile("Actor/Character/Hunter/SeparateAnim/Dead.png", 0, 0))

    # ---- animals ----
    # The rabbit: ScratchIO's (side view, drawn facing left: mirrored here so every animal faces right).
    # Its 32 x 26 frames are scaled 1.5x so it is about the hunter's size.
    def scratchio(f, w, h):
        im = Image.open(os.path.join(SCRATCHIO, f)).convert("RGBA")
        return [ImageOps.mirror(im.crop((i * w, 0, (i + 1) * w, h))) for i in range(im.width // w)]
    anim("rabbit_idle", scratchio("Rabbit/Rabbit_Idle.png", 32, 26), 1.5, 0.2)
    anim("rabbit_hop", scratchio("Rabbit/Rabbit_Hop.png", 32, 26), 1.5, 0.08)
    anim("rabbit_run", scratchio("Rabbit/Rabbit_Run.png", 32, 26), 1.5, 0.07)
    # The deer: the pack's wild boar stands in (it faces right).
    anim("deer_run", strip("Actor/Animal/WildBoar/SpriteSheet.png", 2, 17, 16), 3, 0.14)
    save("deer_idle", strip("Actor/Animal/WildBoar/SpriteSheet.png", 2, 17, 16)[0])
    lying = strip("Actor/Animal/WildBoar/SpriteSheet.png", 2, 17, 16)[0].rotate(90, expand=True)
    save("deer_bedded", lying)
    save("carcass", ImageEnhance.Brightness(lying.rotate(180)).enhance(0.75))

    # ---- weapons, all pointing right ----
    save("arrow", load("Items/WeaponCharacter/Bow/Arrow.png"), 3)
    save("spear", load("Items/WeaponCharacter/Lance/Sprite.png").rotate(-90, expand=True), 3)
    save("bow", load("Items/WeaponCharacter/Bow/Sprite.png").rotate(90, expand=True), 3)

    # ---- item icons (x2) ----
    icons = {
        "stick": "Items/Resource/Branch.png", "stone": "Items/Resource/Rock.png",
        "dry_grass": "Items/Resource/Grass.png", "log": "Items/Resource/Log.png",
        "berries": "Items/Food/Seed3.png", "raw_meat": "Items/Food/Beaf.png", "cooked_meat": "Items/Food/Meat.png",
        "dried_meat": "Items/Food/Yakitori.png", "bottle": "Items/Resource/Water.png",
        "hide": "Items/Object/Bag.png", "pack": "Items/Object/Bag.png", "stave": "Items/WeaponCharacter/Stick/Sprite.png",
        "energy_bar": "Items/Food/Honey.png", "matches": "Items/Object/ScrollFire.png",
        "knife": "Items/WeaponCharacter/Sai/Sprite.png", "hunting_knife": "Items/WeaponCharacter/Ninjaku/Sprite.png",
        "axe": "Items/WeaponCharacter/AxeTool/Sprite.png", "hatchet": "Items/WeaponCharacter/Axe/Sprite.png",
        "book": "Items/Object/Book.png", "pouch": "Items/Object/MoneyBag.png", "feather": "Items/Resource/feather.png",
    }
    for k, f in icons.items():
        save("icon_" + k, load(f), 2)
    save("icon_charred", ImageEnhance.Brightness(load("Items/Food/Meat.png")).enhance(0.35), 2)
    save("icon_cordage", tile(camp, 10, 7, 2, 2).resize((16, 16), Image.NEAREST), 2)

    with open(os.path.join(OUT, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=1, sort_keys=True)
    print("Wrote", len(manifest), "animations to", OUT)


if __name__ == "__main__":
    build()
