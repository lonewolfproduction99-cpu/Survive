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
// Saves stay in the browser's storage for now.
// Settings: global variable Platform (data/game_data.json).
SV.Platform = SV.Platform || {
  hooked: false,
  paused: false, // the platform paused the game
  adOpen: false, // an ad is on screen
  audioOff: false, // the platform turned the sound off
  hidden: false, // the page is in the background
  pending: null, // the rewarded ad being shown

  data() {
    return (SV.data && SV.data.platform) || {};
  },
  // Bridge once it has started (null before, or without the extension).
  bridge() {
    const b = typeof window !== 'undefined' ? window.bridge : null;
    return b && b.isInitialized ? b : null;
  },
  // A real platform (not Bridge's local mock).
  real() {
    const b = this.bridge();
    return b && b.platform && b.platform.id && b.platform.id !== 'mock' ? b : null;
  },
  // Every frame from both scenes: hook the platform's events once Bridge is up.
  tick(scene) {
    this.scene = scene;
    if (!this.watching && typeof document !== 'undefined') {
      this.watching = true;
      document.addEventListener('visibilitychange', () => this.set('hidden', document.visibilityState === 'hidden'));
    }
    const b = this.bridge();
    if (!b || this.hooked) return;
    this.hooked = true;
    try {
      b.platform.sendMessage('game_ready');
    } catch (e) {
      // ignore
    }
    if (!this.real()) return;
    this.audioOff = b.platform.isAudioEnabled === false;
    try {
      b.platform.on('pause_state_changed', (p) => this.set('paused', !!p));
      b.platform.on('audio_state_changed', (on) => this.set('audioOff', !on));
      const ad = (s) => {
        if (s === 'opened') this.set('adOpen', true);
        else if (s === 'closed' || s === 'failed') this.set('adOpen', false);
      };
      b.advertisement.on('interstitial_state_changed', ad);
      b.advertisement.on('rewarded_state_changed', (s) => {
        ad(s);
        this.onRewardedState(s);
      });
    } catch (e) {
      console.warn('Survive: Bridge events', e);
    }
    this.apply();
  },
  set(flag, value) {
    this[flag] = value;
    this.apply();
  },
  // The game stands still while this is true.
  halted() {
    return this.paused || this.adOpen || this.hidden;
  },
  apply() {
    try {
      if (this.scene) gdjs.evtTools.sound.setGlobalVolume(this.scene, this.audioOff || this.adOpen || this.hidden ? 0 : 100);
    } catch (e) {
      // ignore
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
