// ===== Survive: Menu scene (title, run setup, the crash, the first direction) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
SV.Menu = class {
  constructor(scene) {
    this.scene = scene;
    SV.loadData(scene);
    SV.game = this;
    SV.Audio.sceneStarted();
    SV.run = null; // the menu starts from the saved run (Continue) or a new one
    SV.Viewport.fit(scene.getGame());
    SV.Input.sceneStarted();
    this.ui = new SV.UI(scene);
    this.setup = { difficulty: null, map: null, profession: null, extras: [] };
    this.lastW = 0;
    this.screen = SV.menuScreen || 'title'; // the intro's end goes straight to picking a difficulty
    SV.menuScreen = null;
    this.searched = false;
  }
  debugState() {
    return { scene: 'Menu', screen: this.screen, setup: this.setup, hasSave: !!SV.Run.load(), run: SV.run || null };
  }
  W() {
    return this.ui.W();
  }
  H() {
    return this.ui.H();
  }
  go(screen) {
    this.screen = screen;
    this.draw();
  }
  // Backdrop from the Ninja Adventure pack: forest at the top, a small camp in a clearing, dimmed.
  drawBackdrop() {
    this.ui.clear('bg');
    const W = this.W();
    const H = this.H();
    const sc = this.scene;
    const add = (o, z) => {
      o.setLayer('UI');
      o.setZOrder(z);
      this.ui.add(o, 'bg');
      return o;
    };
    const g = add(sc.createObject('Ground_grass'), 1);
    g.setPosition(0, 0);
    g.setWidth(W);
    g.setHeight(H);
    const f = add(sc.createObject('Forest_grass'), 2);
    f.setPosition(0, 0);
    f.setWidth(W);
    f.setHeight(H * 0.3);
    const R = SV.util.rng(42);
    for (let x = -20; x < W + 60; x += 64) add(SV.sprite(sc, 'UI', 'tree_pine', x + R.range(-8, 8), H * 0.3 + 40 + R.range(0, 20)), 3);
    const cx = W / 2;
    const cy = H * 0.46;
    add(SV.sprite(sc, 'UI', 'camp_ground', cx, cy), 4).setScale(0.9);
    add(SV.sprite(sc, 'UI', 'tent', cx - 60, cy - 50), 5).setScale(0.8);
    add(SV.sprite(sc, 'UI', 'fire_pit', cx + 40, cy + 30), 5).setScale(0.75);
    add(SV.sprite(sc, 'UI', 'flame', cx + 41, cy + 22), 6).setScale(1.2);
    add(SV.sprite(sc, 'UI', 'hunter_idle_down', cx - 10, cy + 60), 7);
    const r = add(SV.sprite(sc, 'UI', 'rabbit_idle', W * 0.82, H * 0.62), 5);
    r.flipX(true);
    add(SV.sprite(sc, 'UI', 'deer_idle', W * 0.16, H * 0.68), 5);
    for (let i = 0; i < 9; i++) add(SV.sprite(sc, 'UI', i % 3 ? 'bush_' + R.int(0, 6) : 'tree_round', R.range(30, W - 30), R.range(H * 0.58, H - 40)), 4);
    this.ui.rect(0, 0, W, H, '10;14;20', 0.45, 'bg', 8);
  }
  header(title, sub) {
    const W = this.W();
    this.ui.rect(0, 0, W, 150, '0;0;0', 0.45, 'screen', 5);
    this.ui.text(title, 30, sub ? 22 : 34, 46, SV.C.accent, 'screen', 20, { w: W - 60, align: 'center' });
    if (!sub) return;
    // Wraps onto two lines rather than shrinking on narrow screens; smaller only if it would need three.
    const t = this.ui.text(sub, 30, 84, 24, SV.C.quiet, 'screen', 20, { w: W - 60, wrap: true, align: 'center' });
    if (t.getHeight() > 64) t.setCharacterSize(20);
  }
  backButton(to) {
    this.ui.button('back', 'Back', 24, this.H() - 110, 180, 80, () => this.go(to), 'screen', 40, { size: 28 });
  }
  draw() {
    this.ui.clear('screen');
    this[this.screen]();
  }
  title() {
    SV.Audio.music('menu', 0.5);
    const W = this.W();
    const H = this.H();
    this.ui.text('INTO THE', 0, H * 0.12, 52, SV.C.text, 'screen', 20, { w: W, align: 'center' });
    this.ui.text('THICKET', 0, H * 0.12 + 58, 110, SV.C.accent, 'screen', 20, { w: W, align: 'center' });
    this.ui.text('Find your way back alive', 0, H * 0.12 + 186, 26, SV.C.quiet, 'screen', 20, { w: W, align: 'center' });
    const save = SV.Run.load();
    let y = H * 0.56;
    const bw = Math.min(520, W - 80);
    const bx = (W - bw) / 2;
    if (save) {
      const map = SV.byId(SV.data.maps, save.map) || {};
      const prof = SV.byId(SV.data.professions, save.profession) || {};
      this.ui.button('continue', 'Continue', bx, y, bw, 120, () => this.continueRun(save), 'screen', 30,
        { size: 36, sub: 'Day ' + save.day + ' · ' + (map.Name || '') + ' · ' + (prof.Name || ''), color: '70;88;46' });
      y += 140;
    }
    this.ui.button('new', 'New run', bx, y, bw, 100, () => this.go(SV.Intro.seen() ? 'difficulty' : 'intro'), 'screen', 30, { size: 36 });
    const half = (bw - 16) / 2;
    if (SV.Intro.seen()) {
      this.ui.button('replayintro', 'Play the intro again', bx, y + 116, half, 64, () => SV.Intro.start(this), 'screen', 30, { size: 24 });
    }
    this.ui.button('board', 'Best runs', SV.Intro.seen() ? bx + half + 16 : bx + half / 2 + 8, y + 116, half, 64, () => this.go('board'), 'screen', 30, { size: 24 });
    // Sound and music on or off (kept on this device).
    const S = SV.Audio.settings();
    const hw = (bw - 20) / 2;
    const sy = H - 230;
    this.ui.button('sound', 'Sound: ' + (S.sound ? 'On' : 'Off'), bx, sy, hw, 80, () => { SV.Audio.toggle('sound'); this.draw(); }, 'screen', 30, { size: 28 });
    this.ui.button('music', 'Music: ' + (S.music ? 'On' : 'Off'), bx + hw + 20, sy, hw, 80, () => { SV.Audio.toggle('music'); this.draw(); }, 'screen', 30, { size: 28 });
    this.ui.text('Art: Ninja Adventure (Pixel-Boy & AAA), animals: ScratchIO · sounds: Ninja Adventure, U.S. National Park Service, US Fish & Wildlife, rubberduck, qubodup · CC0 / public domain', 20, H - 120, 20, SV.C.quiet, 'screen', 20, { w: W - 40, align: 'center', wrap: true });
  }
  // Best runs: this device's top runs, and the platform's leaderboard where it has one we can draw.
  board() {
    const W = this.W();
    const H = this.H();
    const bw = Math.min(640, W - 40);
    const bx = (W - bw) / 2;
    const type = SV.Platform.boardType();
    this.header('Best runs', type === 'in_game' && this.boardTab === 'all' ? 'Everyone' : 'On this device');
    if (type === 'in_game') {
      const tw = (bw - 12) / 2;
      this.ui.button('board:mine', 'This device', bx, 170, tw, 64, () => { this.boardTab = 'mine'; this.draw(); }, 'screen', 30,
        { size: 24, color: this.boardTab !== 'all' ? '70;88;46' : null });
      this.ui.button('board:all', 'Everyone', bx + tw + 12, 170, tw, 64, () => { this.boardTab = 'all'; this.loadEntries(); this.draw(); }, 'screen', 30,
        { size: 24, color: this.boardTab === 'all' ? '70;88;46' : null });
    }
    let y = type === 'in_game' ? 254 : 180;
    const row = (rank, title, sub, score, hi) => {
      this.ui.rect(bx, y, bw, 84, hi ? '50;74;50' : '0;0;0', 0.6, 'screen', 10, 10);
      this.ui.text(String(rank), bx + 10, y + 22, 30, SV.C.accent, 'screen', 20, { w: 50, align: 'center' });
      this.ui.text(title, bx + 70, y + 10, 26, SV.C.text, 'screen', 20, { w: bw - 230 });
      if (sub) this.ui.text(sub, bx + 70, y + 48, 19, SV.C.quiet, 'screen', 20, { w: bw - 230 });
      this.ui.text(SV.Board.fmt(score), bx + bw - 170, y + 22, 30, SV.C.accent, 'screen', 20, { w: 155, align: 'right' });
      y += 92;
    };
    if (type === 'in_game' && this.boardTab === 'all') {
      if (!this.entries) this.ui.text('Loading...', bx, y, 26, SV.C.quiet, 'screen', 20);
      else if (!this.entries.length) this.ui.text('No scores yet. Be the first!', bx, y, 26, SV.C.quiet, 'screen', 20);
      for (const e of (this.entries || []).slice(0, 10)) row(e.rank, e.name || 'Survivor', '', e.score, false);
    } else {
      const l = SV.Board.list();
      if (!l.length) this.ui.text('No runs yet. Every run you finish (rescued or not) gets a score here.', bx, y, 26, SV.C.quiet, 'screen', 20, { w: bw, wrap: true });
      l.slice(0, 10).forEach((e, i) => row(i + 1, (e.outcome === 'rescued' ? 'Rescued' : 'Died') + ' · day ' + e.days + ' · ' + e.miles + ' mi',
        e.map + ' · ' + e.dif + ' · ' + e.prof, e.score, e.outcome === 'rescued'));
      if (type === 'native' || type === 'native_popup') {
        this.ui.text('Your best score also goes to the platform\'s leaderboard.', bx, Math.max(y + 10, H - 200), 22, SV.C.quiet, 'screen', 20, { w: bw, wrap: true });
      }
      if (type === 'native_popup') this.ui.button('board:native', 'Leaderboard', W - 260, H - 110, 236, 80, () => SV.Platform.showNative(), 'screen', 40, { size: 26 });
    }
    const S = SV.data.score || {};
    const muls = SV.data.difficulties.filter((d) => (d.ScoreMul || 1) !== 1).map((d) => d.Name + ' x' + d.ScoreMul).join(', ');
    this.ui.text('Score: miles x' + (S.PerMile || 10) + ', days x' + (S.PerDay || 50) + '; rescued +' + SV.Board.fmt(S.Rescue || 5000) + ' and +' +
      (S.PerFastDay || 250) + ' per day under ' + (S.FastDays || 20) + '. ' + muls + '.', bx, H - 210, 22, SV.C.quiet, 'screen', 20, { w: bw, wrap: true, align: 'center' });
    this.backButton('title');
  }
  loadEntries() {
    this.entries = null;
    SV.Platform.entries((list) => {
      this.entries = list || [];
      if (this.screen === 'board') this.draw();
    });
  }
  // First New run: offer the intro (a guided few minutes) or skip straight to the setup.
  intro() {
    const W = this.W();
    const bw = Math.min(560, W - 80);
    const bx = (W - bw) / 2;
    this.header('First time out here?', 'A short guided intro teaches the basics.');
    this.ui.button('intro:play', 'Play the intro', bx, 300, bw, 130, () => SV.Intro.start(this), 'screen', 30,
      { size: 38, sub: 'About 5 minutes · recommended', color: '70;88;46' });
    this.ui.button('intro:skip', 'Skip it', bx, 460, bw, 100, () => {
      SV.Intro.markSeen();
      this.go('difficulty');
    }, 'screen', 30, { size: 32, sub: 'I know how to survive' });
    this.backButton('title');
  }
  cards(list, pick, tagPrefix, subFn, lockedFn) {
    const W = this.W();
    const bw = Math.min(600, W - 60);
    const bx = (W - bw) / 2;
    let y = 190;
    const h = list.length > 5 ? 118 : 150;
    for (const it of list) {
      const locked = lockedFn ? lockedFn(it) : it.Playable === false;
      // The name, and the description wrapped underneath (the card grows to fit it).
      const name = this.ui.text(it.Name, bx + 18, y + 12, 32, locked ? SV.C.dim : SV.C.text, 'screen', 34);
      if (locked) {
        // A "Coming soon" badge after the name.
        const bwid = 190;
        const badgeX = Math.min(bx + bw - bwid - 14, bx + 18 + name.getWidth() + 16);
        this.ui.rect(badgeX, y + 14, bwid, 38, '120;86;30', 1, 'screen', 35, 8);
        this.ui.text('Coming soon', badgeX, y + 19, 22, '250;220;150', 'screen', 36, { w: bwid, align: 'center' });
      }
      const d = this.ui.text(subFn ? subFn(it) : it.Desc, bx + 18, y + 56, 21, locked ? SV.C.dim : SV.C.quiet, 'screen', 34, { w: bw - 36, wrap: true });
      const ch = Math.max(h, 56 + d.getHeight() + 16);
      this.ui.button(tagPrefix + it.Id, '', bx, y, bw, ch, () => pick(it), 'screen', 30, { disabled: locked });
      y += ch + 14;
    }
  }
  difficulty() {
    this.header('Difficulty', 'How hard should the wilderness be?');
    this.cards(SV.data.difficulties, (d) => {
      this.setup.difficulty = d.Id;
      this.go('map');
    }, 'difficulty:');
    this.backButton('title');
  }
  map() {
    this.header('Map', 'Where did you go down?');
    // Released maps first; the rest are greyed out as Coming soon.
    const maps = SV.data.maps.filter((m) => SV.Run.mapOpen(m)).concat(SV.data.maps.filter((m) => !SV.Run.mapOpen(m)));
    this.cards(maps, (m) => {
      if (!SV.Run.mapOpen(m)) return;
      this.setup.map = m.Id;
      this.go('profession');
    }, 'map:', null, (m) => !SV.Run.mapOpen(m));
    this.backButton('difficulty');
  }
  // Professions: a grid of tiles (tap one to see it), its details below, and Choose.
  profession() {
    this.header('Profession', 'Who were you before the crash?');
    const W = this.W();
    const H = this.H();
    const list = SV.data.professions.filter((p) => p.Playable !== false);
    if (!list.some((p) => p.Id === this.pickProf)) this.pickProf = list[0].Id;
    const bw = Math.min(640, W - 40);
    const bx = (W - bw) / 2;
    const gap = 12;
    const cw = (bw - gap) / 2;
    const th = 96;
    list.forEach((p, i) => {
      const x = bx + (i % 2) * (cw + gap);
      const y = 176 + Math.floor(i / 2) * (th + gap);
      const on = p.Id === this.pickProf;
      this.ui.button('profession:' + p.Id, '', x, y, cw, th, () => {
        this.pickProf = p.Id;
        this.draw();
      }, 'screen', 30, { color: on ? '70;88;46' : SV.C.panel2, outline: on ? SV.C.accent : null });
      this.ui.text(p.Name, x + 16, y + 12, 30, SV.C.text, 'screen', 34);
      this.ui.text(p.Tag || '', x + 16, y + 54, 20, SV.C.quiet, 'screen', 34, { w: cw - 32 });
    });
    // Details of the one picked.
    const p = SV.byId(SV.data.professions, this.pickProf);
    const skillName = (id) => (SV.byId(SV.data.skills, id) || { Name: id }).Name;
    let y = 176 + Math.ceil(list.length / 2) * (th + gap) + 6;
    const bottom = H - 130;
    this.ui.rect(bx, y, bw, bottom - y, '0;0;0', 0.6, 'screen', 20, 16);
    y += 16;
    this.ui.text(p.Name, bx + 20, y, 34, SV.C.accent, 'screen', 34);
    y += 50;
    let t = this.ui.text(p.Desc, bx + 20, y, 23, SV.C.text, 'screen', 34, { w: bw - 40, wrap: true });
    y += t.getHeight() + 14;
    const sk = Object.entries(p.Skills || {}).map(([k, v]) => skillName(k) + ' ' + v).join(', ');
    t = this.ui.text('Skills: ' + sk, bx + 20, y, 21, SV.C.quiet, 'screen', 34, { w: bw - 40, wrap: true });
    y += t.getHeight() + 8;
    const kit = (p.Kit || []).map((k) => (k.Qty > 1 ? k.Qty + ' × ' : '') + SV.item(k.Item).Name).join(', ');
    this.ui.text('Starts with: ' + kit, bx + 20, y, 21, SV.C.quiet, 'screen', 34, { w: bw - 40, wrap: true });
    this.ui.button('profession:go', 'Choose ' + p.Name, W - 340, H - 110, 316, 80, () => {
      this.setup.profession = p.Id;
      this.setup.extras = [];
      this.go('extras');
    }, 'screen', 40, { size: 30, color: '90;110;50' });
    this.backButton('map');
  }
  extras() {
    const C = SV.data.startChoices;
    const need = C.Pick || 2;
    this.header('Pack two extras', 'You grabbed these from the plane before you left it. Pick ' + need + '.');
    const W = this.W();
    const bw = Math.min(600, W - 60);
    const bx = (W - bw) / 2;
    let y = 190;
    (C.Items || []).forEach((e, i) => {
      const on = this.setup.extras.includes(e);
      this.ui.button('extra:' + e.Item, (on ? '[x] ' : '[  ] ') + (e.Qty > 1 ? e.Qty + ' × ' : '') + SV.item(e.Item).Name, bx, y, bw, 100, () => {
        const list = this.setup.extras;
        if (on) list.splice(list.indexOf(e), 1);
        else if (list.length < need) list.push(e);
        this.draw();
      }, 'screen', 30, { size: 30, align: 'left', color: on ? '70;88;46' : SV.C.panel2 });
      y += 114;
    });
    const ok = this.setup.extras.length === need;
    this.ui.button('start', 'Start', W - 260, this.H() - 110, 236, 80, () => this.startRun(), 'screen', 40,
      { size: 32, disabled: !ok, color: '90;110;50' });
    this.backButton('profession');
  }
  startRun() {
    SV.Run.clear();
    SV.Run.create(this.setup);
    this.searched = false;
    this.go('crash');
  }
  crash() {
    const W = this.W();
    const map = SV.Run.map();
    this.header('The crash', map.Name);
    this.ui.rect(30, 190, W - 60, 420, '0;0;0', 0.55, 'screen', 10, 18);
    this.ui.text(map.Crash || '', 56, 216, 30, SV.C.text, 'screen', 20, { w: W - 112, wrap: true });
    const bw = Math.min(520, W - 80);
    const bx = (W - bw) / 2;
    this.ui.button('search', this.searched ? 'Wreck searched' : 'Search the wreck', bx, 660, bw, 100, () => {
      this.searched = true;
      const got = {};
      for (const id of map.Wreck || []) {
        SV.Run.add(id);
        got[id] = (got[id] || 0) + 1;
      }
      this.ui.toast('Found: ' + Object.entries(got).map(([k, n]) => n + ' ' + SV.item(k).Name).join(', '), SV.C.good);
      this.draw();
    }, 'screen', 30, { size: 32, disabled: this.searched });
    this.ui.button('headout', 'Head out', bx, 780, bw, 100, () => this.go('direction'), 'screen', 30, { size: 32, color: '90;110;50' });
  }
  direction() {
    if (!this.options) this.options = SV.Travel.options();
    this.header('Which way?', 'One of them leads towards help. From the lake shore you cannot tell which.');
    const W = this.W();
    const bw = Math.min(600, W - 60);
    const bx = (W - bw) / 2;
    let y = 200;
    this.options.forEach((o, i) => {
      this.ui.button('dir:' + i, o.dir, bx, y, bw, 150, () => this.leave(o), 'screen', 30,
        { size: 34, sub: SV.Travel.describe(o, false), right: 'about ' + SV.Travel.wayText(o), align: 'left', wrap: true });
      y += 170;
    });
  }
  leave(opt) {
    const msgs = SV.Travel.go(opt);
    SV.pendingMessages = msgs;
    this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Area');
  }
  continueRun(save) {
    SV.run = save;
    SV.pendingMessages = ['Welcome back. Day ' + save.day + ', ' + SV.util.fmtHour(save.hour) + '.'];
    this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Area');
  }
  update() {
    const g = this.scene.getGame();
    SV.Viewport.fit(g);
    if (this.W() !== this.lastW) {
      this.lastW = this.W();
      this.drawBackdrop();
      this.draw();
    }
    const dt = this.scene.getElapsedTime() / 1000;
    SV.Platform.tick(this.scene);
    const ev = SV.Input.poll(this.scene);
    for (const p of ev.ended) this.ui.tap(p.sx, p.sy, p.x, p.y);
    this.ui.updateToasts(dt);
  }
};
