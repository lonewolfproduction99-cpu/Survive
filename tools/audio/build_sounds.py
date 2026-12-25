"""
Make the game's sounds from the third-party recordings kept in art/third_party (no generative AI: see
art/third_party/README.md and art/asset_sources.json).

Writes game/assets/audio/:
- sfx_<name>.mp3   one-shot effects, mono 22.05 kHz, loudness evened out (ffmpeg loudnorm)
- loop_<name>.mp3  ambient loops (rain, river, fire, birds...), mono 22.05 kHz, the end cross-faded into the
                   start so it loops without a click
- music_<name>.mp3 music, mono 64 kbit/s
and data/audio.json, the name -> file table build_project.py puts in the global variable "Audio".

Needs ffmpeg and numpy. Run: python3 tools/audio/build_sounds.py
"""
import json
import os
import subprocess

import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
TP = os.path.join(ROOT, "art", "third_party")
OUT = os.path.join(ROOT, "game", "assets", "audio")
RATE = 22050
NA = "ninja_adventure/Audio/"
NPS = "nps_yellowstone_sounds/"

# name: (source, start s, length s or None, pitch, loudness LUFS, fade in, fade out)
SFX = {
    # interface
    "tap": (NA + "Sounds/Menu/Move1.wav", 0, None, 1, -22, 0, 0),
    "craft": (NA + "Sounds/Menu/Accept2.wav", 0, None, 1, -20, 0, 0),
    "no": (NA + "Sounds/Menu/Cancel.wav", 0, None, 1, -22, 0, 0),
    "levelup": (NA + "Jingles/LevelUp1.wav", 0, None, 1, -18, 0, 0),
    "death": (NA + "Jingles/GameOver.wav", 0, None, 1, -18, 0, 0),
    "rescued": (NA + "Jingles/Success1.wav", 0, None, 1, -18, 0, 0),
    # work
    "pick": (NA + "Sounds/Elemental/Grass.wav", 0, None, 1, -20, 0, 0),
    "chop": (NA + "Sounds/Hit & Impact/Impact.wav", 0, None, 0.85, -18, 0, 0),
    "mine": (NA + "Sounds/Hit & Impact/Hit3.wav", 0, None, 1, -18, 0, 0),
    "ignite": (NA + "Sounds/Elemental/Fireball.wav", 0, None, 0.8, -18, 0, 0),
    "water": (NA + "Sounds/Elemental/Water1.wav", 0, None, 1, -20, 0, 0),
    "cast": (NA + "Sounds/Elemental/WaterDrop.wav", 0, None, 1, -20, 0, 0),
    "splash": (NA + "Sounds/Elemental/Water5.wav", 0, None, 1, -18, 0, 0),
    "eat": ("rubberduck_creature_sfx/eat_01.ogg", 0, None, 1, -20, 0, 0),
    # hunting
    "throw": (NA + "Sounds/Whoosh & Slash/Whoosh.wav", 0, None, 1, -18, 0, 0),
    "bow": (NA + "Sounds/Whoosh & Slash/Launch.wav", 0, None, 1, -18, 0, 0),
    "hit": (NA + "Sounds/Hit & Impact/Hit1.wav", 0, None, 1, -17, 0, 0),
    "hurt": (NA + "Sounds/Hit & Impact/Impact3.wav", 0, None, 1, -16, 0, 0),
    "flap": (NA + "Sounds/Creature/Wings.wav", 0, None, 0.7, -22, 0, 0),  # a startled deer crashes off
    # animals (real recordings, apart from the boar's grunt)
    "wolf_howl": (NPS + "yell-YELLWolvesDec252013.mp3", 0.6, 11, 1, -20, 0.3, 2.5),
    "wolf_snarl": ("qubodup_dog_sounds/dog-snarl.flac", 0, None, 0.8, -16, 0, 0.1),
    "wolf_growl": ("qubodup_dog_sounds/dog-growl.flac", 0, None, 0.75, -18, 0, 0.1),
    "bear_growl": ("fws_bear_growls/bear_01.ogg", 0, None, 1, -15, 0, 0.2),
    "bear_roar": ("fws_bear_growls/bear_02.ogg", 0, None, 0.9, -14, 0, 0.2),
    "boar_grunt": ("rubberduck_creature_sfx/grunt_03.ogg", 0, None, 0.7, -17, 0, 0.1),
    "boar_squeal": ("rubberduck_creature_sfx/grunt_05.ogg", 0, None, 0.85, -16, 0, 0.1),
    "fox_yowl": (NPS + "yell-YELLMJ23200837redfox.mp3", 0, 2.6, 1, -20, 0.05, 0.4),
    "thunder": (NPS + "yell-Thunderandbirds140704.mp3", 10, 11, 1, -16, 0.2, 3),
}
# name: (source, start, length, cross-fade s, loudness)
LOOPS = {
    "rain": (NA + "Sounds/Ambient/Rain2.wav", 0, 6, 0.8, -24),
    "storm": (NA + "Sounds/Ambient/Storm.wav", 0, 11, 1.5, -22),
    "wind": (NA + "Sounds/Ambient/Wind.wav", 2, 12, 2, -24),
    "river": (NA + "Sounds/Ambient/River.wav", 0, 10, 1.5, -26),
    "waves": (NA + "Sounds/Ambient/Wave.wav", 0, 10, 1.5, -24),
    "fire": (NPS + "yell-YELLMapleFire20160814T04ms3.mp3", 20, 10, 1.5, -24),
    "birds": (NPS + "yell-YELLSORAVIRAWISN20150617T42.mp3", 4, 16, 2, -28),
}
MUSIC = {
    "menu": NA + "Musics/11 - Clearing.ogg",
    "camp": NA + "Musics/5 - Peaceful.ogg",
}


def decode(src, start=0, length=None, pitch=1.0):
    """Mono float samples at RATE. pitch < 1 lowers (and slows) the sound, like a slower tape."""
    args = ["ffmpeg", "-v", "error", "-ss", str(start)]
    if length:
        args += ["-t", str(length / pitch if pitch else length)]
    args += ["-i", os.path.join(TP, src), "-ac", "1"]
    if pitch != 1:
        args += ["-af", "aresample=%d,asetrate=%d,aresample=%d" % (RATE, int(RATE * pitch), RATE)]
    args += ["-ar", str(RATE), "-f", "f32le", "-"]
    raw = subprocess.run(args, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def loudnorm(x, lufs):
    """Even out loudness with ffmpeg's loudnorm (one pass; short sounds get a peak limit too)."""
    p = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                        "-af", "loudnorm=I=%d:TP=-1.5:LRA=11" % lufs, "-ar", str(RATE), "-f", "f32le", "-"],
                       input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    y = np.frombuffer(p.stdout, dtype=np.float32).copy()
    peak = np.max(np.abs(y)) if len(y) else 0
    if peak > 0.89:
        y *= 0.89 / peak
    return y


def fade(x, fin, fout):
    if fin > 0:
        n = min(len(x), int(fin * RATE))
        x[:n] *= np.linspace(0, 1, n)
    if fout > 0:
        n = min(len(x), int(fout * RATE))
        x[-n:] *= np.linspace(1, 0, n)
    # always a tiny fade at both ends: no clicks
    k = min(len(x) // 2, 64)
    x[:k] *= np.linspace(0, 1, k)
    x[-k:] *= np.linspace(1, 0, k)
    return x


def write_mp3(path, x):
    """Compressed (Playgama 3.3.2: ogg or mp3). mp3 plays everywhere, Safari included; LAME writes the encoder
    delay into its header, so browsers trim the padding and the loops stay seamless."""
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", "64k", path], input=x.astype(np.float32).tobytes(), check=True)


def make_loop(x, xf):
    """The last xf seconds fade into the first xf: play the result over and over without a seam."""
    n = int(xf * RATE)
    head, body, tail = x[:n], x[n:len(x) - n], x[len(x) - n:]
    t = np.linspace(0, 1, n)
    mix = tail * np.cos(t * np.pi / 2) + head * np.sin(t * np.pi / 2)
    return np.concatenate([body, mix])


def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.startswith(("sfx_", "loop_", "music_")):
            os.remove(os.path.join(OUT, f))
    table = {"Sfx": {}, "Loops": {}, "Music": {}}
    for name, (src, start, length, pitch, lufs, fin, fout) in SFX.items():
        x = decode(src, start, length, pitch)
        x = fade(loudnorm(x, lufs), fin, fout)
        fn = "sfx_%s.mp3" % name
        write_mp3(os.path.join(OUT, fn), x)
        table["Sfx"][name] = fn
    for name, (src, start, length, xf, lufs) in LOOPS.items():
        x = loudnorm(decode(src, start, length), lufs)
        x = make_loop(x, xf)
        fn = "loop_%s.mp3" % name
        write_mp3(os.path.join(OUT, fn), x)
        table["Loops"][name] = fn
    for name, src in MUSIC.items():
        fn = "music_%s.mp3" % name
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(TP, src), "-ac", "1", "-b:a", "64k",
                        os.path.join(OUT, fn)], check=True)
        table["Music"][name] = fn
    with open(os.path.join(ROOT, "data", "audio.json"), "w") as f:
        json.dump(table, f, indent=1, sort_keys=True)
        f.write("\n")
    size = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print("Wrote %d sounds (%.1f MB) to %s" % (len(os.listdir(OUT)), size / 1e6, OUT))


if __name__ == "__main__":
    main()
