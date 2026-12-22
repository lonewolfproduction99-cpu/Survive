// ===== Survive: sound (effects, ambient loops, music) and the sound settings =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Names -> files come from the global variable "Audio" (data/audio.json, made by tools/audio/build_sounds.py
// from CC0 and public-domain recordings). Effects: SV.Audio.play(name) or playAt(name, x, y) (quieter
// further from the player). Ambient loops run on their own channels and fade with distance and weather
// (SV.Audio.ambience, called by the Area scene). Settings: Sound and Music on/off, kept in survive.settings.
SV.Audio = {
  KEY: 'survive.settings',
  CH: { weather: 2, water: 3, fire: 4, birds: 5 },
  last: {},
  loops: {},
  settings() {
    if (!this.cfg) {
      let d = null;
      try {
        d = JSON.parse(SV.Store.get(this.KEY) || 'null');
      } catch (e) {
        d = null;
      }
      this.cfg = Object.assign({ sound: true, music: true }, d || {});
    }
    return this.cfg;
  },
  toggle(key) {
    const s = this.settings();
    s[key] = !s[key];
    SV.Store.set(this.KEY, JSON.stringify(s));
    if (key === 'sound' && !s.sound) this.stopLoops();
    if (key === 'music') {
      const want = this.musicName;
      this.musicFile = null;
      if (s.music && want) this.music(want);
      else this.stopMusic();
    }
    return s[key];
  },
  table() {
    if (!this.data) {
      const gv = this.scene() && this.scene().getGame().getVariables();
      this.data = gv && gv.has('Audio') ? gv.get('Audio').toJSObject() : { Sfx: {}, Loops: {}, Music: {} };
    }
    return this.data;
  },
  scene() {
    return SV.game && SV.game.scene;
  },
  // A new scene: the loops and music start again from nothing.
  sceneStarted() {
    this.loops = {};
    this.musicFile = null;
    this.data = null;
  },
  play(name, vol, pitch) {
    const sc = this.scene();
    const file = (this.table().Sfx || {})[name];
    if (!sc || !file || !this.settings().sound) return;
    const now = Date.now();
    if (this.last[name] && now - this.last[name] < 60) return; // the same sound twice at once
    this.last[name] = now;
    this.count = (this.count || 0) + 1;
    try {
      gdjs.evtTools.sound.playSound(sc, file, false, SV.util.clamp(vol === undefined ? 1 : vol, 0, 1) * 100, pitch || 1);
    } catch (e) {
      // no audio here
    }
  },
  // Quieter with distance from the player; silent past `range`.
  playAt(name, x, y, vol, range) {
    const p = SV.run && SV.run.player;
    if (!p) return this.play(name, vol);
    const d = SV.util.dist(x, y, p.x, p.y);
    const r = range || 1100;
    if (d > r) return;
    this.play(name, (vol === undefined ? 1 : vol) * (1 - 0.8 * (d / r)), 0.95 + Math.random() * 0.1);
  },
  // An ambient loop on its channel at a volume 0..1 (0 stops it after a while).
  loop(channel, name, vol) {
    const sc = this.scene();
    if (!sc) return;
    const file = name && (this.table().Loops || {})[name];
    const st = this.loops[channel] || (this.loops[channel] = { file: null, vol: 0 });
    const v = this.settings().sound && file ? SV.util.clamp(vol, 0, 1) : 0;
    try {
      if (v > 0.01 && st.file !== file) {
        gdjs.evtTools.sound.playSoundOnChannel(sc, file, channel, true, v * 100, 1);
        st.file = file;
        st.vol = v;
      } else if (st.file && Math.abs(st.vol - v) > 0.02) {
        // ease towards the new volume (no jumps as you walk)
        st.vol += SV.util.clamp(v - st.vol, -0.08, 0.08);
        if (st.vol <= 0.01) {
          gdjs.evtTools.sound.stopSoundOnChannel(sc, channel);
          st.file = null;
          st.vol = 0;
        } else gdjs.evtTools.sound.setSoundOnChannelVolume(sc, channel, st.vol * 100);
      }
    } catch (e) {
      // ignore
    }
  },
  stopLoops() {
    const sc = this.scene();
    for (const ch of Object.keys(this.loops)) {
      try {
        if (sc) gdjs.evtTools.sound.stopSoundOnChannel(sc, Number(ch));
      } catch (e) {
        // ignore
      }
    }
    this.loops = {};
  },
  music(name, vol) {
    this.musicName = name;
    const sc = this.scene();
    const file = name && (this.table().Music || {})[name];
    if (!sc) return;
    if (!file || !this.settings().music) {
      this.stopMusic();
      return;
    }
    if (this.musicFile === file) return;
    this.musicFile = file;
    try {
      gdjs.evtTools.sound.playMusicOnChannel(sc, file, 1, true, (vol || 0.45) * 100, 1);
    } catch (e) {
      // ignore
    }
  },
  stopMusic() {
    const sc = this.scene();
    this.musicFile = null;
    try {
      if (sc) gdjs.evtTools.sound.stopMusicOnChannel(sc, 1);
    } catch (e) {
      // ignore
    }
  },
  // Browsers only play sound after the first touch: start the music again on it.
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.musicName) {
      this.musicFile = null;
      this.music(this.musicName);
    }
  },
  // The Area scene, a few times a second: weather, the creek or sea, the camp fire, birds by day.
  ambience(area, p) {
    const W = SV.Weather;
    const rain = W.rain();
    const inShelter = area.shelter && SV.World.inCamp(area, p.x, p.y);
    if (W.snowing()) this.loop(this.CH.weather, 'wind', rain >= 2 ? 0.9 : 0.5);
    else if (rain >= 2) this.loop(this.CH.weather, 'storm', inShelter ? 0.6 : 0.9);
    else if (rain) this.loop(this.CH.weather, 'rain', inShelter ? 0.45 : 0.75);
    else if (W.fog()) this.loop(this.CH.weather, 'wind', 0.25);
    else this.loop(this.CH.weather, SV.Run.map().Snow ? 'wind' : null, 0.2);
    // Running water: louder near the creek (the sea on the island).
    const c = area.creek;
    if (c) {
      const d = Math.max(0, SV.World.creekDist(area, p.x, p.y) - c.w / 2);
      this.loop(this.CH.water, c.salt || SV.Run.map().Salt ? 'waves' : 'river', SV.util.clamp(1 - d / 650, 0, 1) * 0.8);
    }
    // The camp fire crackles.
    const fd = SV.util.dist(p.x, p.y, area.cx, area.cy);
    this.loop(this.CH.fire, area.fire.lit ? 'fire' : null, SV.util.clamp(1 - fd / 520, 0, 1) * 0.7);
    // Birds by day when it is dry.
    const h = SV.run.hour;
    const day = h >= 5.5 && h < 20 && !rain;
    this.loop(this.CH.birds, day ? 'birds' : null, day ? (h < 8 || h > 18 ? 0.35 : 0.2) : 0);
  },
};
