"""
Cut the game's sprites out of the Ninja Adventure asset pack (Pixel-Boy & AAA, CC0 1.0, no generative AI:
https://pixel-boy.itch.io/ninja-adventure-asset-pack). The pack's sheets we use are kept in
art/third_party/ninja_adventure/ with the licence.

Everything is scaled up with nearest-neighbour (world pieces x3, small item icons x2) so the pixels stay
sharp when GDevelop scales the screen. Writes game/assets/art/*.png and game/assets/art/manifest.json
(animation name -> frames, origin, frame time), which tools/build_project.py turns into the "Art" sprite object.

A few pictures are put together here from the pack's pieces (no new drawing): the grass ground and forest
textures, the camp clearing, a bush with 0-6 berries (berry pixels in the pack's red), a brown mushroom
(the red one recoloured), the deer lying down and dead animals (ScratchIO frames cut and turned), and pelt icons (the bag recoloured).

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

    # ---- ground textures (tiled by the Ground_<theme> and Forest_<theme> objects; one pair per map look) ----
    des = TS + "TilesetDesert.png"
    palms = load(des).crop((160, 64, 224, 112))  # a clump of three palms
    dead = tile(nat, 4, 0, 2, 2)
    snowpine = tile(nat, 8, 0, 2, 2)
    # theme: (floor tiles (col, row) - the first is the plain one, forest trees, forest fill colour)
    themes = {
        "grass": ([(0, 12), (1, 12), (2, 12), (3, 12), (4, 12)], [tile(nat, 2, 0, 2, 2)], (40, 62, 50)),
        "snow": ([(0, 19), (1, 19), (2, 19), (3, 19), (4, 19)], [snowpine, tile(nat, 10, 0, 2, 2)], (196, 206, 214)),
        "swamp": ([(11, 12), (12, 12), (13, 12), (14, 12), (15, 12)], [dead, tile(nat, 16, 0, 2, 2)], (40, 52, 40)),
        "sand": ([(0, 5), (1, 5), (2, 5), (3, 5), (4, 5)], [palms], (214, 170, 110)),
    }
    for name, (tiles, trees, fill) in themes.items():
        R = random.Random(7)
        g = Image.new("RGBA", (16 * 8, 16 * 8))
        for y in range(8):
            for x in range(8):
                c = tiles[0] if R.random() < 0.82 else R.choice(tiles[1:])
                g.alpha_composite(tile(flo, c[0], c[1]), (x * 16, y * 16))
        if name == "swamp":  # murkier than the meadow grass
            g = ImageEnhance.Brightness(ImageEnhance.Color(g).enhance(0.75)).enhance(0.78)
        up(g, 3).save(os.path.join(OUT, "ground_%s.png" % name))
        # Thick forest: trees packed close, wrapped so the texture tiles without seams.
        fs = 96
        big = Image.new("RGBA", (fs * 3, fs * 3), fill + (255,))
        k = 0
        for (x, y) in [(cx + (16 if ry % 2 else 0), ry * 24) for ry in range(4) for cx in range(0, fs, 32)]:
            t = trees[k % len(trees)]
            k += 1
            for dx in (0, fs, 2 * fs):
                for dy in (0, fs, 2 * fs):
                    big.alpha_composite(t, (x - t.width // 2 + dx, y - t.height + 16 + dy))
        fo = big.crop((fs, fs, 2 * fs, 2 * fs))
        up(fo, 3).save(os.path.join(OUT, "forest_%s.png" % name))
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
    save("tree_snow", snowpine, origin=(48, 82))
    save("tree_dead", dead, origin=(48, 82))
    save("tree_palm", palms, origin=(96, 138))  # the middle palm's foot
    nut = load("Items/Food/Nut.png").copy()
    px = nut.load()
    for y in range(nut.height):
        for x in range(nut.width):
            r, gg, b, a = px[x, y]
            if a:  # pink -> coconut brown
                v = (r + gg + b) / 3 / 255
                px[x, y] = (int(150 * v), int(98 * v), int(56 * v), a)
    save("icon_coconut", nut, 2)
    save("herb", tile(nat, 0, 11), 3)
    save("spring", load(des).crop((272, 160, 304, 176)))
    save("stump", tile(nat, 4, 8))
    save("rock", tile(nat, 18, 9))
    save("hill", tile(nat, 17, 10, 4, 3))
    save("burrow", tile(nat, 7, 13))
    # The care package: Ninja Adventure's big treasure chest (closed / open frames).
    chest = load("Items/Treasure/BigTreasureChest.png")
    save("crate_closed", chest.crop((0, 0, 16, 14)), 3)
    save("crate_open", chest.crop((16, 0, 32, 14)), 3)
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
    # Two more kinds, the dots in the colours of the pack's own berries: orange (Items/Food/Seed1, cloudberries)
    # and white (Seed2, snowberries). Light, mid and shadow taken from the seed sprite.
    for kind, seed in (("orange", "Items/Food/Seed1.png"), ("white", "Items/Food/Seed2.png")):
        cols = {}
        for c in load(seed).getdata():
            if c[3] and sum(c[:3]) > 120:
                cols[c[:3]] = cols.get(c[:3], 0) + 1
        ranked = sorted(cols, key=lambda c: -cols[c])[:3]
        ranked.sort(key=lambda c: -sum(c))  # light, mid, dark
        light, mid, dark = (ranked + ranked[-1:] * 3)[:3]
        for k in range(7):
            b = bush.copy()
            for (x, y) in spots[:k]:
                for (dx, dy, col) in [(0, 0, mid), (1, 0, mid), (0, 1, dark), (1, 1, dark), (0, -1, (20, 27, 27))]:
                    b.putpixel((x + dx, y + dy), col + (255,))
                b.putpixel((x, y), light + (255,))
            save("bush_%s_%d" % (kind, k), b)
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
    # A spike pit: the pack's hole (corners of TilesetHole), and the same hole hidden under branches.
    hole = Image.new("RGBA", (32, 32))
    for (c, r, x, y) in [(0, 0, 0, 0), (2, 0, 16, 0), (0, 2, 0, 16), (2, 2, 16, 16)]:
        hole.alpha_composite(tile(TS + "TilesetHole.png", c, r), (x, y))
    save("pit_open", hole, 2.4)
    cover = Image.new("RGBA", (32, 32))
    faint = hole.copy()
    faint.putalpha(faint.getchannel("A").point(lambda v: v * 45 // 100))
    cover.alpha_composite(faint)
    br = load("Items/Resource/Branch.png")
    for (ang, x, y) in [(20, 2, 4), (-35, 12, 2), (70, 6, 12), (-10, 14, 14), (45, 0, 14)]:
        b = br.rotate(ang, expand=True)
        cover.alpha_composite(b.crop((0, 0, min(b.width, 32 - x), min(b.height, 32 - y))), (x, y))
    save("pit_covered", cover, 2.4)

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
    # The deer: ScratchIO's too (72 x 52 frames, mirrored to face right, 1.2x). Idle is a grazing cycle
    # (head down and up); frame 0 has the head up (alert). Lying and the carcass are made from frame 0.
    DS = 1.2
    idle = scratchio("Deer/Deer_Idle.png", 72, 52)
    anim("deer_idle", idle, DS, 0.22)
    anim("deer_walk", scratchio("Deer/Deer_Walk.png", 72, 52), DS, 0.13)
    anim("deer_run", scratchio("Deer/Deer_Run.png", 72, 52), DS, 0.08)
    save("deer_alert", idle[0], DS)
    # Bedded down: head, body and the tops of the legs, sunk to the ground line (legs folded under).
    lying = Image.new("RGBA", (72, 52))
    lying.alpha_composite(idle[0].crop((0, 0, 72, 38)), (0, 14))
    save("deer_bedded", lying, DS)
    # Dead: lying on its side (legs out), a little darker.
    save("carcass", ImageEnhance.Brightness(idle[0].rotate(-90, expand=True)).enhance(0.8), DS)
    # The other wild animals from the same pack: boar, fox, wolf (it howls) and bear, each with a dead
    # picture (frame 0 on its side, darker), like the deer's.
    for kind, w, h, acts, sc in [("boar", 64, 40, ("Idle", "Walk", "Run"), 1.35), ("fox", 64, 36, ("Idle", "Walk", "Run"), 1.1),
                                 ("wolf", 64, 40, ("Howl", "Walk", "Run"), 1.35), ("bear", 64, 33, ("Idle", "Walk", "Run"), 1.9)]:
        first = None
        frames = {}
        for act in acts:
            fr = scratchio("%s/%s_%s.png" % (kind.title(), kind.title(), act), w, h)
            first = first or fr[0]
            frames[act] = fr
            anim("%s_%s" % (kind, act.lower()), fr, sc, {"Run": 0.08, "Walk": 0.12}.get(act, 0.18))
        save(kind + "_stand", frames["Walk"][0] if kind == "wolf" else first, sc)  # wolf: a walk frame stands
        save(kind + "_dead", ImageEnhance.Brightness(frames["Walk"][0].rotate(-90, expand=True)).enhance(0.8), sc)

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
    more = {
        "fishing_rod": "Items/Equipment/Tool/Hook.png", "pickaxe": "Items/Equipment/Tool/Pickaxe.png",
        "fire_steel": "Items/Equipment/Tool/Repair.png", "raw_fish": "Items/Food/Fish.png",
        "cooked_fish": "Items/Food/Dish.png", "herbs": "Items/Food/TeaLeaf.png", "tea": "Items/Potion/LifePot.png",
        "bandage": "Items/Potion/Medipack.png", "compass": "Items/Object/Mirror.png",
    }
    for k, f in more.items():
        save("icon_" + k, load(f), 2)
    save("icon_smoked_fish", ImageEnhance.Brightness(load("Items/Food/Fish.png")).enhance(0.55), 2)
    save("icon_flint", ImageEnhance.Brightness(load("Items/Resource/Rock.png")).enhance(0.4), 2)
    # Pelts and hides: the bag icon recoloured; fur clothes from the pack's hood and poncho.
    def recolour(im, rgb):
        im = im.copy()
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, gg, b, al = px[x, y]
                if al:
                    v = (r + gg + b) / 3 / 255
                    px[x, y] = (int(rgb[0] * v * 1.4), int(rgb[1] * v * 1.4), int(rgb[2] * v * 1.4), al)
        return im
    bag = load("Items/Object/Bag.png")
    save("icon_pelt_fox", recolour(bag, (190, 90, 40)), 2)
    save("icon_pelt_wolf", recolour(bag, (110, 110, 118)), 2)
    save("icon_hide_bear", recolour(bag, (110, 66, 40)), 2)
    save("icon_hide_boar", recolour(bag, (120, 82, 50)), 2)
    save("icon_fur_hat", load("Items/Equipment/Hat/HoodSnowLeather.png"), 2)
    save("icon_fur_cloak", load("Items/Equipment/Cloth/PonchoDamaged.png"), 2)
    save("icon_charred", ImageEnhance.Brightness(load("Items/Food/Meat.png")).enhance(0.35), 2)
    save("icon_cloudberries", load("Items/Food/Seed1.png"), 2)
    save("icon_snowberries", load("Items/Food/Seed2.png"), 2)
    save("icon_berry_bar", load("Items/Food/FortuneCookie.png"), 2)
    save("icon_cordage", tile(camp, 10, 7, 2, 2).resize((16, 16), Image.NEAREST), 2)

    with open(os.path.join(OUT, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=1, sort_keys=True)
    print("Wrote", len(manifest), "animations to", OUT)


if __name__ == "__main__":
    build()
