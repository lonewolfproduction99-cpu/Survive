#!/usr/bin/env python3
"""Cuts a punchier ad from a tiktok.js recording: a hook first, quicker pacing, a slow-motion zoom on the hit.

    python3 tools/publish/make_promo.py <recDir> <out.mp4>

Full screen: the game fills the 1080x1920 frame, captions over it in the upper part. Same audio sources as make_video.py (the game's own frames and sounds, CC0 / public domain, captions
in Inter, SIL OFL), plus a whoosh on each cut and an impact on the hit from the Ninja Adventure pack (CC0, in
art/third_party/ninja_adventure). The cut list (CUTS) picks source frames from the recording by its marks, so
re-recording with tiktok.js keeps it working as long as the shots stay in the same order.
"""
import json, os, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont

REC, OUT = sys.argv[1], sys.argv[2]
FMT = sys.argv[3] if len(sys.argv) > 3 else 'tiktok'  # tiktok (1080x1920 portrait) or reddit (1920x1080, from a landscape take)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SND = os.path.join(ROOT, 'docs')
PACK = os.path.join(ROOT, 'art/third_party/ninja_adventure/Audio/Sounds')
REDDIT = FMT == 'reddit'
# The game fills the whole frame. U scales the text. Captions sit over the game below the HUD (and TikTok's top bar);
# CAP_LOW is for a shot whose action is up top (the bear comes from above): captions below the player.
if REDDIT:
    W, H, U, CAP_Y, CAP_LOW = 1920, 1080, 0.78, 165, 760
else:
    W, H, U, CAP_Y, CAP_LOW = 1080, 1920, 1.0, 250, 1130
BG = (24, 36, 22)
GOLD, WHITE, RED = (240, 180, 76), (255, 255, 255), (235, 80, 60)
FONT = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
SR = 44100

tl = json.load(open(os.path.join(REC, 'timeline.json')))
fps = tl['fps']
marks = {t.split('|')[0]: f for f, t in tl['marks']}
N = tl['frames']
rec_speed = tl.get('speeds', [])

def mark(name):
    return marks[name]

def src_speed(f):
    v = 1
    for a, s in rec_speed:
        if a <= f:
            v = s
    return v

# The hit: the first 'hit' sound after the hunt starts.
hunt0 = mark('Hunt')
hit = next(ev[0] for ev in tl['sound'] if ev[1] == 'playSound' and ev[2] == 'sfx_hit.mp3' and ev[0] >= hunt0)
gather0, craft0, fish0, cook0 = mark('Gather'), mark('Craft tools'), mark('Catch'), mark('Cook')
bear0, night0, end0 = mark('RUN!'), mark('Survive'), mark('END')
# Where a shot ends: the next mark after it (shots may come from a spliced recording, out of order).
nxt = lambda f: min([m for m in marks.values() if m > f] + [N])
after_hunt = min(x for x in (fish0, cook0, bear0, night0, end0, N) if x > hunt0)
# Fishing: the cast, the bite and the strike at normal speed, the long careful reel sped through, the catch again.
snd = lambda name, lo, hi: next((ev[0] for ev in tl['sound'] if ev[1] == 'playSound' and ev[2] == name and lo <= ev[0] < hi), None)
cast = snd('sfx_cast.mp3', fish0, cook0) or fish0
splash = snd('sfx_splash.mp3', fish0, cook0) or cook0 - 40
reel0 = min(cast + 80, splash - 40)
reel1 = max(reel0 + 1, splash - 25)
reel_speed = max(1.0, (reel1 - reel0) / 75.0)  # about 2.5 s of reeling

travel0, out0 = mark('Find the road'), mark('Make it out')
END_LEN = 100  # the end card: the last night frame, frozen, under the name

# (source start, source end, speed, caption 'line 1|line 2' or None to keep, zoom (from, to, cx, cy), cut sound)
if not REDDIT:
    # The bear first: the first two seconds decide whether people keep watching.
    CUTS = [
        (bear0, nxt(bear0), 1.0, 'RUN!|Bears charge fast', None, False),
        (gather0, craft0, 1.4, 'Gather|to survive', None, True),
        (craft0, fish0, 1.7, 'Craft tools|and make fire', None, True),
        (fish0, reel0, 1.0, 'Catch|your dinner', None, True),
        (reel0, reel1, reel_speed, None, None, False),
        (reel1, cook0, 1.0, None, None, False),
        (cook0, hunt0, 1.1, 'Cook|your catch', None, True),
        (hunt0, hit - 4, 1.0, 'Hunt|to eat', None, True),
        (hit - 4, hit + 10, 0.35, None, (1.0, 1.28, 0.52, 0.46), False),
        (hit + 10, min(after_hunt, hit + 85), 1.4, None, (1.28, 1.0, 0.52, 0.46), False),
        (night0, nxt(night0), 1.0, 'Survive|the night', (1.0, 1.12, 0.5, 0.5), True),
        (travel0, out0, 1.3, 'Find the road|back home', None, True),
        (out0, nxt(out0), 1.0, 'Make it out|alive', None, True),
        (end0, end0 + END_LEN, 1.0, 'END', None, True),
    ]
    END_LINES = ('Play FREE in your browser', 'Link in bio')
else:
    # Reddit: the story in order, calmer (no flashes), plain captions; the post's title and link do the selling.
    CUTS = [
        (gather0, craft0, 1.15, 'Your plane went down.|Gather what you can', None, True),
        (craft0, fish0, 1.4, 'Craft a spear,|build a fire', None, True),
        (fish0, reel0, 1.0, 'Fish the creek', None, True),
        (reel0, reel1, reel_speed, None, None, False),
        (reel1, cook0, 1.0, None, None, False),
        (cook0, hunt0, 1.0, 'Cook it before it burns', None, True),
        (hunt0, hit - 4, 1.0, 'Hunt rabbits with your spear', None, True),
        (hit - 4, hit + 10, 0.35, None, (1.0, 1.25, 0.52, 0.5), False),
        (hit + 10, min(after_hunt, hit + 85), 1.3, None, (1.25, 1.0, 0.52, 0.5), False),
        (bear0, min(nxt(bear0), bear0 + 100), 1.0, 'Bears charge. Run!', None, True),
        (night0, nxt(night0), 1.0, 'Wolves circle the fire at night', (1.0, 1.08, 0.5, 0.5), True),
        (travel0, out0, 1.2, 'Walk toward the road', None, True),
        (out0, nxt(out0), 1.0, 'Make it out alive', None, True),
        (end0, end0 + END_LEN, 1.0, 'END', None, True),
    ]
    END_LINES = ('Free to play in your browser', 'Phone or desktop')
CI = lambda pred: [i for i, c in enumerate(CUTS) if pred(c)]
LOW_CAPS = set(CI(lambda c: c[0] == bear0))
SLOW = CI(lambda c: c[2] == 0.35)[0]  # the slow-motion cut (the hit shakes and flashes in it)
FREEZE = nxt(night0) - 1  # the end card's backdrop
# ---- the frame plan: output frame -> (source frame, cut index, progress in cut)
plan = []
cut_start = []
for ci, (a, b, sp, cap, zoom, wh) in enumerate(CUTS):
    cut_start.append(len(plan))
    k = int(round((b - a) / sp))
    for j in range(k):
        plan.append((min(b - 1, a + int(j * sp)), ci, j / max(1, k - 1)))
n = len(plan)
hit_out = next(i for i in range(cut_start[SLOW], n) if plan[i][0] >= hit)

# ---- captions: words pop in one after another
fonts = {}
def font(size):
    size = max(8, int(size))
    if size not in fonts:
        fonts[size] = ImageFont.truetype(FONT, size)
    return fonts[size]

def caption_at(i):
    ci = plan[i][1]
    while ci >= 0 and CUTS[ci][3] is None:
        ci -= 1
    if ci < 0:
        return None, 0, CAP_Y
    return CUTS[ci][3], i - cut_start[ci], (CAP_LOW if ci in LOW_CAPS else CAP_Y)

def pop(t):
    # 0 -> 1.12 -> 1.0 over 7 frames
    if t < 0:
        return 0
    if t < 4:
        return 0.6 + 0.52 * t / 4
    if t < 7:
        return 1.12 - 0.12 * (t - 4) / 3
    return 1.0

def draw_caption(img, text, age, cy=CAP_Y):
    if not text:
        return
    d = ImageDraw.Draw(img)
    lines = END_LINES if text == 'END' else tuple(text.split('|'))
    base = [(96 * U, WHITE), (70 * U, GOLD)]
    wi = 0
    for j, line in enumerate(lines):
        size, col = base[min(j, 1)]
        if text == 'END':
            size = (74 if j == 0 else 84) * U
            col = WHITE if j == 0 else GOLD
        words = line.split(' ')
        full = font(size)
        widths = [d.textlength(w + ' ', font=full) for w in words]
        x = (W - (sum(widths) - d.textlength(' ', font=full))) / 2
        y = cy + j * 108 * U
        for w, ww in zip(words, widths):
            s = pop(age - wi * 3)
            wi += 1
            if s > 0:
                f = font(size * s)
                tw = d.textlength(w, font=f)
                cx = x + d.textlength(w, font=full) / 2
                d.text((cx - tw / 2, y + (size - size * s) * 0.6), w, font=f, fill=col, stroke_width=6, stroke_fill=(0, 0, 0))
            x += ww

# A soft dark band behind the captions so they read on bright grass.
_shades = {}
def shade(cy):
    if cy not in _shades:
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(sh)
        y0, y1 = int(cy - 90 * U), int(cy + 330 * U)
        for y in range(y0, y1):
            t = (y - y0) / float(y1 - y0)
            d.line([(0, y), (W, y)], fill=(0, 0, 0, int(120 * (1 - abs(2 * t - 1)) ** 0.7)))
        _shades[cy] = sh
    return _shades[cy]

def game_frame(f, zoom, t):
    g = Image.open(os.path.join(REC, 'frames', '%05d.png' % f)).convert('RGB')
    if zoom:
        z0, z1, cx, cy = zoom
        e = t * t * (3 - 2 * t)
        z = z0 + (z1 - z0) * e
        if z > 1.001:
            w, h = g.width / z, g.height / z
            x = min(max(0, cx * g.width - w / 2), g.width - w)
            y = min(max(0, cy * g.height - h / 2), g.height - h)
            g = g.crop((int(x), int(y), int(x + w), int(y + h)))
    return g.resize((W, H), Image.LANCZOS)

def draw_title(img, age):
    d = ImageDraw.Draw(img)
    k = min(1.0, (age + 1) / 8.0)
    for txt, size, col, y in (('INTO THE', 96 * U, WHITE, H / 2 - 200 * U), ('THICKET', 190 * U, GOLD, H / 2 - 100 * U)):
        f = font(size * (0.85 + 0.15 * k))
        w = d.textlength(txt, font=f)
        d.text(((W - w) / 2, y), txt, font=f, fill=col, stroke_width=8, stroke_fill=(0, 0, 0))

def frames():
    for i, (f, ci, t) in enumerate(plan):
        a, b, sp, cap, zoom, wh = CUTS[ci]
        if cap == 'END':
            # No menus: the last night frame, frozen and darkened, under the game's name.
            g = Image.blend(game_frame(FREEZE, (1.12, 1.12, 0.5, 0.5), 1), Image.new('RGB', (W, H), (0, 0, 0)), 0.55)
            draw_title(g, i - cut_start[ci])
        else:
            g = game_frame(f, zoom, t)
        img = Image.new('RGB', (W, H), (0, 0, 0))
        dx = dy = 0
        k = i - hit_out
        if 0 <= k < 8:  # a little shake on the hit
            dx, dy = [(14, -8), (-12, 10), (9, 6), (-7, -6), (5, 4), (-3, -2), (2, 1), (0, 0)][k]
        img.paste(g, (dx, dy))
        cap = caption_at(i)
        if cap[0]:
            img.paste(shade(cap[2]), (0, 0), shade(cap[2]))
        if 0 <= k < 5:  # and a flash
            img = Image.blend(img, Image.new('RGB', (W, H), WHITE), [0.55, 0.4, 0.25, 0.12, 0.05][k])
        if i - cut_start[ci] < 2 and wh and i > 0 and not REDDIT:  # a quick white blink on hard cuts
            img = Image.blend(img, Image.new('RGB', (W, H), WHITE), 0.18 if i - cut_start[ci] == 0 else 0.07)
        draw_caption(img, *cap)
        yield img

# ---- audio
def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.int16).reshape(-1, 2).astype(np.float32) / 32768

cache = {}
def clip(name):
    if name not in cache:
        cache[name] = load(name if os.path.isabs(name) else os.path.join(SND, name))
    return cache[name]

total = int(n / fps * SR) + SR
mix = np.zeros((total, 2), np.float32)
at = lambda i: int(i / fps * SR)

def add(c, i, gain):
    s = at(i)
    e = min(total, s + len(c))
    if e > s:
        mix[s:e] += c[:e - s] * gain

# Effects, re-timed into the cut list.
for ev in tl['sound']:
    f, fn, *a = ev
    if fn != 'playSound':
        continue
    for ci, (s0, s1, sp, *_r) in enumerate(CUTS):
        if s0 <= f < s1:
            add(clip(a[0]), cut_start[ci] + (f - s0) / sp, a[2] / 100.0 * (1.25 if a[0] in ('sfx_hit.mp3', 'sfx_wolf_howl.mp3', 'sfx_throw.mp3') else 1.0))
            break

# Loops (ambience channels, music): their state at each cut's start, held through the cut.
def states():
    chan, music = {}, None
    out = {}
    evs = sorted([e for e in tl['sound'] if e[1] != 'playSound'], key=lambda e: e[0])
    k = 0
    for f in range(N + 1):
        while k < len(evs) and evs[k][0] <= f:
            ev = evs[k]; fn, a = ev[1], ev[2:]
            if fn == 'playSoundOnChannel':
                chan[a[1]] = (a[0], a[3] / 100.0)
            elif fn == 'setSoundOnChannelVolume' and a[0] in chan:
                chan[a[0]] = (chan[a[0]][0], a[1] / 100.0)
            elif fn == 'stopSoundOnChannel':
                chan.pop(a[0], None)
            elif fn == 'playMusicOnChannel':
                music = (a[0], a[3] / 100.0)
            k += 1
        out[f] = (dict(chan), music)
    return out
st = states()
for ci, (s0, s1, sp, *_r) in enumerate(CUTS):
    i0, i1 = cut_start[ci], (cut_start[ci + 1] if ci + 1 < len(CUTS) else n)
    chan, music = st[s0]
    s, e = at(i0), at(i1)
    for name, vol in chan.values():
        c = clip(name)
        mix[s:e] += c[np.arange(s, e) % len(c)] * vol
    if music:
        c = clip(music[0])
        mix[s:e] += c[np.arange(s, e) % len(c)] * music[1] * 0.9

# Cut sounds (CC0, Ninja Adventure): a whoosh into each hard cut, an impact on the hit.
whoosh = clip(os.path.join(PACK, 'Whoosh & Slash/Whoosh.wav'))
impact = clip(os.path.join(PACK, 'Hit & Impact/Impact.wav'))
for ci, c in enumerate(CUTS):
    if c[5] and cut_start[ci] > 0:
        add(whoosh, max(0, cut_start[ci] - 4), 0.2 if REDDIT else 0.45)
add(impact, hit_out, 0.9)
# short crossfades at cut joins so loops don't click
for ci in range(1, len(CUTS)):
    s = at(cut_start[ci]); r = 400
    if s - r > 0 and s + r < total:
        mix[s - r:s + r] *= np.concatenate([np.linspace(1, 0.6, r), np.linspace(0.6, 1, r)])[:, None]
fo = SR
mix[total - fo:] *= np.linspace(1, 0, fo)[:, None]
peak = np.abs(mix).max()
if peak > 0.98:
    mix *= 0.98 / peak
wav = os.path.join(REC, 'promo_mix.wav')
with wave.open(wav, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix[:at(n)] * 32767).astype(np.int16).tobytes())

p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(fps), '-i', '-',
                      '-i', wav, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
                      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-movflags', '+faststart', '-shortest', OUT], stdin=subprocess.PIPE)
for img in frames():
    p.stdin.write(img.tobytes())
p.stdin.close()
p.wait()
print('wrote', OUT, '%.1f s' % (n / fps), 'hit at %.2f s' % (hit_out / fps), 'cuts at', ['%.1f' % (c / fps) for c in cut_start])
