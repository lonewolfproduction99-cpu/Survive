// ===== Survive: web platforms (Playgama Bridge): rewarded ads, the leaderboard =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// The Playgama Bridge extension (bundled by tools/build_project.py from tools/vendor/playgama-bridge) loads the
// Bridge SDK. On a real platform (Playgama, Yandex, CrazyGames, ...) this file:
//   - tells the platform the game is ready (game_ready) once the menu is up;
//   - pauses the game and mutes it while the platform asks (pause, sound off, an ad on screen, tab hidden);
//   - shows rewarded ads the player chooses (the care package, src/10_care.js);
//   - sends the run's score to the platform's leaderboard (src/14_board.js).
// Anywhere else (your computer, GDevelop's preview, the play-test link) Bridge is missing or runs its local "mock"
// platform: with Platform.TestRewardedAds the reward comes at once with no ad (marked TEST), so it can be tried.
// Saves go to the platform's storage (Bridge storage) on a real platform, browser storage elsewhere (SV.Store).
// Settings: global variable Platform (data/game_data.json).
SV.Platform = SV.Platform || {
  state: 'start', // start -> waiting (for Bridge) -> loading (the saved data) -> ready
  t0: 0,
  bridge: null, // the Bridge SDK on a real platform; null in local play (browser storage)
  cache: null, // platform storage, key -> string (null: browser storage is used)
  dirty: {},
  flushTimer: null,
  readySent: false,
  paused: false, // the platform paused the game
  adOpen: false, // an ad is on screen
  audioOff: false, // the platform turned the sound off
  hidden: false, // the page is in the background
  pending: null, // the rewarded ad being shown
  interstitials: 0, // how many were asked for (tests)

  data() {
    return (SV.data && SV.data.platform) || {};
  },
  extensionPresent() {
    return typeof window !== 'undefined' && (!!window.bridgeOptions || !!gdjs._playgamaBridgeExtension);
  },
  // The real platform's Bridge once connected (null in local play and on Bridge's local "mock").
  real() {
    return this.bridge;
  },
  // Called by SV.Boot every frame until it says yes: waits for Bridge, then (on a real platform) for the saved
  // data, so the menu never shows before the player's save is loaded.
  ready() {
    if (this.state === 'ready') return true;
    if (this.state === 'start') {
      this.state = 'waiting';
      this.t0 = Date.now();
      this.watchPage();
      if (this.data().Bridge === false || (!this.extensionPresent() && !window.SV_TEST_BRIDGE)) return this.finish();
    }
    if (this.state !== 'waiting') return false;
    // SV_TEST_BRIDGE: a stand-in platform for the bridge play-test.
    const b = typeof window !== 'undefined' ? window.SV_TEST_BRIDGE || window.bridge : null;
    if (b && b.isInitialized) {
      if (!b.platform || !b.platform.id || b.platform.id === 'mock') return this.finish();
      this.state = 'loading';
      this.connect(b);
      return false;
    }
    if (Date.now() - this.t0 > (this.data().BridgeTimeout || 8) * 1000) {
      console.warn('Into the Thicket: Playgama Bridge did not start; playing with browser storage');
      return this.finish();
    }
    return false;
  },
  finish() {
    this.state = 'ready';
    return true;
  },
  connect(b) {
    this.bridge = b;
    this.audioOff = b.platform.isAudioEnabled === false;
    try {
      b.platform.on('pause_state_changed', (p) => this.set('paused', !!p));
      b.platform.on('audio_state_changed', (on) => this.set('audioOff', !on));
      const ad = (st) => {
        if (st === 'opened') this.set('adOpen', true);
        else if (st === 'closed' || st === 'failed') this.set('adOpen', false);
      };
      if (b.advertisement.interstitialState === 'opened') this.adOpen = true;
      b.advertisement.on('interstitial_state_changed', ad);
      b.advertisement.on('rewarded_state_changed', (st) => {
        ad(st);
        this.onRewardedState(st);
      });
    } catch (e) {
      console.warn('Into the Thicket: Bridge events', e);
    }
    const done = () => this.finish();
    this.loadStored().then(done).catch((e) => {
      console.warn('Into the Thicket: platform storage unavailable', e);
      this.cache = this.cache || {};
      done();
    });
  },
  // Every key the game keeps, read in one call.
  keys() {
    return [SV.SAVE_KEY, SV.RESUME_KEY, SV.Audio.KEY, SV.Board.KEY];
  },
  loadStored() {
    const keys = this.keys();
    return this.bridge.storage.get(keys).then((vals) => {
      this.cache = {};
      keys.forEach((k, i) => {
        const v = vals ? vals[i] : null;
        if (v !== null && v !== undefined && v !== '') this.cache[k] = typeof v === 'string' ? v : JSON.stringify(v);
      });
    });
  },
  // Writes are gathered for a moment and sent together (Bridge asks for few writes, all changed keys at once).
  scheduleFlush() {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => this.flush(), (this.data().SaveDelay || 1.5) * 1000);
  },
  flush() {
    clearTimeout(this.flushTimer);
    this.flushTimer = null;
    const keys = Object.keys(this.dirty);
    if (!keys.length || !this.bridge || !this.cache) return;
    this.dirty = {};
    const del = keys.filter((k) => this.cache[k] === undefined);
    const put = keys.filter((k) => this.cache[k] !== undefined);
    const retry = (e) => {
      console.warn('Into the Thicket: platform save failed, trying again', e);
      for (const k of keys) this.dirty[k] = true;
      this.scheduleFlush();
    };
    try {
      if (put.length) this.bridge.storage.set(put, put.map((k) => this.cache[k])).catch(retry);
      if (del.length) this.bridge.storage.delete(del).catch(retry);
    } catch (e) {
      retry(e);
    }
  },
  watchPage() {
    if (typeof document === 'undefined' || this.pageWatched) return;
    this.pageWatched = true;
    document.addEventListener('visibilitychange', () => {
      this.set('hidden', document.visibilityState === 'hidden');
      if (this.hidden) this.flush(); // the player may be leaving: save now
    });
    window.addEventListener('pagehide', () => this.flush());
  },
  // Every frame from both scenes.
  tick(scene) {
    if (this.scene !== scene) {
      this.scene = scene;
      this.apply();
    }
  },
  // The first screen is drawn and can be played: the platform hides its loading screen.
  // Bridge keeps its own loading overlay over the game until then (also on its local "mock" platform).
  gameReady() {
    if (this.readySent) return;
    this.readySent = true;
    this.releaseOverlay();
    const w = typeof window !== 'undefined' ? window.bridge : null;
    for (const b of new Set([this.bridge, w && w.isInitialized ? w : null])) {
      if (!b) continue;
      try {
        b.platform.sendMessage('game_ready');
      } catch (e) {
        // ignore
      }
    }
  },
  // Bridge's loading screen (#loading-overlay, from the Bridge script on Playgama's CDN) stays over the
  // canvas for seconds after the menu is up and swallows every tap, so the first taps on the title
  // screen did nothing (Playgama's content check: "Play didn't start it"). Once the game is ready it
  // fades at once and lets taps through; Bridge still removes it itself.
  releaseOverlay() {
    if (typeof document === 'undefined') return;
    const free = () => {
      const o = document.getElementById('loading-overlay');
      if (!o) return false;
      o.style.pointerEvents = 'none';
      o.style.transition = 'opacity 250ms ease';
      o.style.opacity = '0';
      return true;
    };
    free();
    // It can still be added late (Bridge shows it while it loads): keep checking for a while.
    let n = 0;
    const t = setInterval(() => {
      free();
      if (++n > 60) clearInterval(t);
    }, 250);
  },
  set(flag, value) {
    if (this[flag] === value) return;
    this[flag] = value;
    this.apply();
  },
  // The game stands still while this is true.
  halted() {
    return this.paused || this.adOpen || this.hidden;
  },
  apply() {
    try {
      if (this.scene) gdjs.evtTools.sound.setGlobalVolume(this.scene, this.audioOff || this.halted() ? 0 : 100);
    } catch (e) {
      // ignore
    }
    // Halted: the scene's clock stops too, so sprite animations (a rabbit's run cycle) freeze with the game.
    try {
      if (this.scene) this.scene.getTimeManager().setTimeScale(this.halted() ? 0 : 1);
    } catch (e) {
      // ignore
    }
  },

  // ---- interstitial ads: asked for at natural pauses (a new area, the end of a run, back to the menu).
  // Bridge decides whether one shows (the first is held back, then at most one a minute or the platform's
  // own rule); never in the intro.
  interstitial(placement) {
    if (this.data().Interstitials === false || (SV.run && SV.run.tutorial)) return;
    this.interstitials++;
    const b = this.bridge;
    if (!b || !b.advertisement || !b.advertisement.isInterstitialSupported) return;
    try {
      b.advertisement.showInterstitial(placement);
    } catch (e) {
      // no ad: the game goes on
    }
  },

  // ---- rewarded ads
  rewardedMode() {
    if (this.data().RewardedAds === false) return 'none';
    const b = this.real();
    if (b) return b.advertisement && b.advertisement.isRewardedSupported ? 'platform' : 'none';
    return this.data().TestRewardedAds ? 'test' : 'none';
  },
  canReward() {
    return this.rewardedMode() !== 'none' && !this.pending;
  },
  // onReward() only when the platform says the ad was watched; onEnd(got) when it is closed.
  rewarded(placement, onReward, onEnd) {
    if (!this.canReward()) return false;
    if (this.rewardedMode() === 'test') {
      onReward();
      if (onEnd) onEnd(true);
      return true;
    }
    this.pending = { placement, onReward, onEnd, got: false };
    try {
      this.real().advertisement.showRewarded(placement);
    } catch (e) {
      this.onRewardedState('failed');
    }
    return true;
  },
  onRewardedState(s) {
    const r = this.pending;
    if (!r) return;
    if (s === 'rewarded' && !r.got) {
      r.got = true;
      try {
        r.onReward();
      } catch (e) {
        console.warn('Survive: reward', e);
      }
    }
    if (s === 'closed' || s === 'failed') {
      this.pending = null;
      if (r.onEnd) r.onEnd(r.got);
    }
  },

  // ---- the leaderboard
  // 'in_game' (we draw it from getEntries), 'native' / 'native_popup' (the platform shows it), or 'not_available'.
  boardType() {
    const b = this.real();
    return (b && b.leaderboards && b.leaderboards.type) || 'not_available';
  },
  boardId() {
    return this.data().Leaderboard || 'best_run';
  },
  submit(score) {
    const t = this.boardType();
    if (t === 'not_available') return;
    try {
      this.real().leaderboards.setScore(this.boardId(), score).catch((e) => console.warn('Survive: setScore', e));
    } catch (e) {
      console.warn('Survive: setScore', e);
    }
  },
  // done(entries or null): [{name, score, rank}].
  entries(done) {
    if (this.boardType() !== 'in_game') {
      done(null);
      return;
    }
    try {
      this.real().leaderboards.getEntries(this.boardId())
        .then((list) => done(list || []))
        .catch(() => done(null));
    } catch (e) {
      done(null);
    }
  },
  showNative() {
    try {
      if (this.boardType() === 'native_popup') this.real().leaderboards.showNativePopup(this.boardId());
    } catch (e) {
      // ignore
    }
  },
};

// ----- Desktop or touch: on a real platform Bridge's device.type decides; elsewhere, a mouse and no touch screen.
// Desktop: keyboard and mouse, no joystick or round action button (Playgama 1.5.4), and texts name keys and clicks;
// touch screens never see key hints (1.4.7).
SV.Device = {
  desktop() {
    // Any real touch switches to touch controls for good: a touch laptop, or a tablet Bridge took for a computer.
    if (this.touched) return false;
    if (this.known !== undefined) return this.known;
    let d = false;
    const b = SV.Platform.real();
    if (typeof window !== 'undefined' && window.SV_TEST_DESKTOP !== undefined) d = !!window.SV_TEST_DESKTOP;
    else if (b && b.device && b.device.type) d = b.device.type === 'desktop' && !this.ipad();
    else if (typeof window !== 'undefined') {
      const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      const touch = (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) || 'ontouchstart' in window;
      d = !coarse && !touch;
    }
    if (SV.Platform.state === 'ready') this.known = d; // decided once the platform is known
    return d;
  },
  // Texts written for touch, said for the keyboard and mouse on desktop.
  PHRASES: [
    ['Drag on the left of the screen to walk; push further to run.', 'Walk with WASD or the arrow keys; hold Shift to run, C to sneak.'],
    ['tap the action button (bottom right)', 'press Space (or click the field)'],
    ['Hold the action button to aim, let go to throw.', 'Hold Space or the mouse button to aim at the cursor, let go to throw.'],
    ['Hold the action button to draw, release to shoot.', 'Hold Space or the mouse button to draw, release to shoot.'],
    ['Hold to draw the bow, release to shoot.', 'Hold Space or the mouse button to draw the bow, release to shoot.'],
    ['Hold to aim, release to throw.', 'Hold Space or the mouse button to aim, release to throw.'],
    ['tap to switch', 'Q or click to switch'],
  ],
  // iPadOS Safari shows a Mac user agent, so Bridge (user agent only) says "desktop": a Mac has no touch points.
  ipad() {
    try {
      return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    } catch (e) {
      return false;
    }
  },
  say(s) {
    if (!s || !this.desktop()) return s;
    for (const [a, b] of this.PHRASES) if (s.includes(a)) s = s.split(a).join(b);
    return s.replace(/\bTap\b/g, 'Click').replace(/\btap\b/g, 'click');
  },
};

// ----- Language: only from Bridge's platform.language (Playgama 3.4.2), never the browser's or the device's.
// The game starts in that language if it has it (Platform.Languages), otherwise in English, the default and the
// fallback. Today the game is English only: a translation adds its code to Platform.Languages and its texts.
SV.Lang = {
  current: 'en', // the language the game shows
  platform: null, // what Bridge said (ISO 639-1), null without Bridge
  pick() {
    const w = typeof window !== 'undefined' ? window : {};
    const b = SV.Platform.real() || (w.bridge && w.bridge.isInitialized ? w.bridge : null);
    let code = null;
    try {
      code = b && b.platform && b.platform.language ? String(b.platform.language).toLowerCase().slice(0, 2) : null;
    } catch (e) {
      code = null;
    }
    this.platform = code;
    const have = SV.Platform.data().Languages || ['en'];
    this.current = code && have.includes(code) ? code : 'en';
    try {
      document.documentElement.lang = this.current;
    } catch (e) {
      // ignore
    }
    return this.current;
  },
};
