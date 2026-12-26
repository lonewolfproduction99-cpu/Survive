#!/usr/bin/env python3
"""Builds the TikTok video from a recording by tools/publish/tiktok.js.

    python3 tools/publish/make_video.py <recDir> <out.mp4>

Layout (1080x1920): a caption band at the top (below TikTok's own overlay) and the game at 80% under it,
so captions never cover the game. Captions come from the recording's marks ("line 1|line 2"); the END
mark gets the end card text. Audio is the game's own sounds (docs/*.mp3, CC0 and public domain, see
CREDITS.md) mixed from the logged engine calls: effects on their frames, ambient loops at their logged
volumes, the music underneath. Caption font: Inter (SIL Open Font License), from the system fonts.
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

REC, OUT = sys.argv[1], sys.argv[2]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SND = os.path.join(ROOT, 'docs')
W, H, SCALE, TOP = 1080, 1920, 0.8, 330
BG = (24, 36, 22)
GOLD, WHITE = (240, 180, 76), (255, 255, 255)
FONT = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
END_TEXT = ('Play free on Playgama', 'Can you make it home?')
SR = 44100

tl = json.load(open(os.path.join(REC, 'timeline.json')))
fps, n = tl['fps'], tl['frames']
marks = tl['marks'] + [[n, '']]

def caption_for(i):
    for k in range(len(marks) - 1):
        if marks[k][0] <= i < marks[k + 1][0]:
            return marks[k][1], i - marks[k][0], marks[k + 1][0] - marks[k][0]
    return '', 0, 1

font_big = ImageFont.truetype(FONT, 78)
font_small = ImageFont.truetype(FONT, 58)

def draw_caption(img, text, age, length):
    if not text:
        return
    d = ImageDraw.Draw(img)
    lines = END_TEXT if text == 'END' else text.split('|')
    # pop in over 6 frames
    k = min(1.0, (age + 1) / 6.0)
    for j, line in enumerate(lines):
        f = font_big if j == 0 else font_small
        col = WHITE if j == 0 else GOLD
        y = 150 + j * 92 + int((1 - k) * 30)
        w = d.textlength(line, font=f)
        d.text(((W - w) / 2, y), line, font=f, fill=col + (int(255 * k),), stroke_width=5, stroke_fill=(0, 0, 0, int(255 * k)))

speeds = tl.get('speeds', [])
def speed_at(i):
    v = 1
    for f, sp in speeds:
        if f <= i:
            v = sp
    return v

font_badge = ImageFont.truetype(FONT, 44)
def draw_badge(img, sp, gx, gw):
    # A fast-forward badge on the game's top right corner while the footage is sped up.
    if sp <= 1:
        return
    d = ImageDraw.Draw(img)
    text = '%gx' % sp
    tw = d.textlength(text, font=font_badge)
    w, h = int(tw) + 110, 74
    x1, y1 = gx + gw - w - 18, TOP + 200
    d.rounded_rectangle([x1, y1, x1 + w, y1 + h], radius=18, fill=(0, 0, 0, 170))
    cx, cy = x1 + 22, y1 + h // 2
    for k in range(2):
        ox = cx + k * 26
        d.polygon([(ox, cy - 17), (ox, cy + 17), (ox + 26, cy)], fill=WHITE + (255,))
    d.text((x1 + 84, y1 + 10), text, font=font_badge, fill=WHITE + (255,))

def frames():
    gw, gh = int(W * SCALE), int(H * SCALE)
    gx = (W - gw) // 2
    for i in range(n):
        g = Image.open(os.path.join(REC, 'frames', '%05d.png' % i)).convert('RGB').resize((gw, gh), Image.LANCZOS)
        img = Image.new('RGBA', (W, H), BG + (255,))
        # a thin frame around the game
        ImageDraw.Draw(img).rectangle([gx - 6, TOP - 6, gx + gw + 5, TOP + gh + 5], fill=(60, 80, 50, 255))
        img.paste(g, (gx, TOP))
        draw_caption(img, *caption_for(i))
        draw_badge(img, speed_at(i), gx, gw)
        yield img.convert('RGB')

# ---- audio
def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(SND, name), '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.int16).reshape(-1, 2).astype(np.float32) / 32768

cache = {}
def clip(name):
    if name not in cache:
        cache[name] = load(name)
    return cache[name]

total = int(n / fps * SR) + SR
mix = np.zeros((total, 2), np.float32)
at = lambda f: int(f / fps * SR)

# Channels: (file, volume) per frame from the logged calls; frame tags before recording apply at frame 0.
chan = {}   # channel -> list of (frame, file or None, vol)
music = []  # (frame, file, vol)
for ev in tl['sound']:
    f, fn, *a = ev
    if fn == 'playSound':
        name, loop, vol = a[0], a[1], a[2]
        c = clip(name) * (vol / 100.0)
        s = at(f)
        e = min(total, s + len(c))
        mix[s:e] += c[:e - s]
    elif fn == 'playSoundOnChannel':
        chan.setdefault(a[1], []).append((f, a[0], a[3] / 100.0))
    elif fn == 'setSoundOnChannelVolume':
        lst = chan.setdefault(a[0], [])
        if lst and lst[-1][1]:
            lst.append((f, lst[-1][1], a[1] / 100.0))
    elif fn == 'stopSoundOnChannel':
        chan.setdefault(a[0], []).append((f, None, 0))
    elif fn == 'playMusicOnChannel':
        music.append((f, a[0], a[3] / 100.0))

def lay_loop(events, gain):
    # events: frame-ordered (frame, file, vol); each file loops from its own start.
    events = sorted(events, key=lambda e: e[0])
    for k, (f, name, vol) in enumerate(events):
        if not name:
            continue
        s = at(f)
        e = at(events[k + 1][0]) if k + 1 < len(events) else total
        if e <= s:
            continue
        nxt = events[k + 1][2] if k + 1 < len(events) and events[k + 1][1] == name else vol
        c = clip(name)
        start = 0
        for j in range(k - 1, -1, -1):  # keep the loop position across volume changes
            if events[j][1] != name:
                break
            start = at(events[j][0])
        idx = (np.arange(s, e) - start) % len(c)
        env = np.linspace(vol, nxt, e - s, dtype=np.float32)[:, None]
        mix[s:e] += c[idx] * env * gain

for ch, ev in chan.items():
    lay_loop(ev, 1.0)
# The music runs on under the whole video (the game's music, quieter under the effects).
if music:
    lay_loop([(0, music[0][1], music[0][2])] + [m for m in music[1:]], 0.8)
# fade out the last second
fo = SR
mix[total - fo:] *= np.linspace(1, 0, fo)[:, None]
peak = np.abs(mix).max()
if peak > 0.98:
    mix *= 0.98 / peak
wav = os.path.join(REC, 'mix.wav')
import wave
with wave.open(wav, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix[:int(n / fps * SR)] * 32767).astype(np.int16).tobytes())

# ---- video
p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(fps), '-i', '-',
                      '-i', wav, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
                      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-movflags', '+faststart', '-shortest', OUT], stdin=subprocess.PIPE)
for img in frames():
    p.stdin.write(img.tobytes())
p.stdin.close()
p.wait()
print('wrote', OUT, '%.1f s' % (n / fps), 'music', [m[1] for m in music], 'channels', {k: len(v) for k, v in chan.items()})
