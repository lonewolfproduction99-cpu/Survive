// ===== Survive: Menu scene (title, run setup, the crash, the first direction) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
SV.Menu = class {
  constructor(scene) {
    this.scene = scene;
    SV.loadData(scene);
    SV.game = this;
    SV.run = null; // the menu starts from the saved run (Continue) or a new one
    SV.Viewport.fit(scene.getGame());
    SV.Input.sceneStarted();
    this.ui = new SV.UI(scene);
    this.setup = { difficulty: null, map: null, profession: null, extras: [] };
    this.lastW = 0;
    this.screen = 'title';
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
    const g = add(sc.createObject('Ground'), 1);
    g.setPosition(0, 0);
    g.setWidth(W);
    g.setHeight(H);
    const f = add(sc.createObject('Forest'), 2);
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
    this.ui.text(title, 30, 34, 46, SV.C.accent, 'screen', 20, { w: W - 60, align: 'center' });
    if (sub) this.ui.text(sub, 30, 96, 24, SV.C.quiet, 'screen', 20, { w: W - 60, align: 'center' });
  }
  backButton(to) {
    this.ui.button('back', 'Back', 24, this.H() - 110, 180, 80, () => this.go(to), 'screen', 40, { size: 28 });
  }
  draw() {
    this.ui.clear('screen');
    this[this.screen]();
  }
  title() {
    const W = this.W();
    const H = this.H();
    this.ui.text('SURVIVE', 0, H * 0.14, 96, SV.C.accent, 'screen', 20, { w: W, align: 'center' });
    this.ui.text('working title', 0, H * 0.14 + 110, 26, SV.C.quiet, 'screen', 20, { w: W, align: 'center' });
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
    this.ui.button('new', 'New run', bx, y, bw, 100, () => this.go('difficulty'), 'screen', 30, { size: 36 });
    this.ui.text('Prototype · art: Ninja Adventure (Pixel-Boy & AAA), rabbit: ScratchIO · CC0', 20, H - 76, 22, SV.C.quiet, 'screen', 20, { w: W - 40, align: 'center' });
  }
  cards(list, pick, tagPrefix, subFn) {
    const W = this.W();
    const bw = Math.min(600, W - 60);
    const bx = (W - bw) / 2;
    let y = 190;
    const h = list.length > 5 ? 118 : 150;
    for (const it of list) {
      const locked = it.Playable === false;
      this.ui.button(tagPrefix + it.Id, it.Name + (locked ? '  (coming later)' : ''), bx, y, bw, h, () => pick(it),
        'screen', 30, { size: 32, sub: subFn ? subFn(it) : it.Desc, disabled: locked, align: 'left' });
      y += h + 14;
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
    this.cards(SV.data.maps, (m) => {
      this.setup.map = m.Id;
      this.go('profession');
    }, 'map:');
    this.backButton('difficulty');
  }
  profession() {
    this.header('Profession', 'Who were you before the crash?');
    const skillName = (id) => (SV.byId(SV.data.skills, id) || { Name: id }).Name;
    this.cards(SV.data.professions, (p) => {
      this.setup.profession = p.Id;
      this.setup.extras = [];
      this.go('extras');
    }, 'profession:', (p) => {
      if (p.Playable === false) return p.Desc;
      const sk = Object.entries(p.Skills || {}).map(([k, v]) => skillName(k) + ' ' + v).join(', ');
      const kit = (p.Kit || []).map((k) => (k.Qty > 1 ? k.Qty + ' ' : '') + SV.item(k.Item).Name).join(', ');
      return sk + ' · ' + kit;
    });
    this.backButton('map');
  }
  extras() {
    const C = SV.data.startChoices;
    const need = C.Pick || 2;
    this.header('Pack two extras', 'You grabbed these from the plane before it sank. Pick ' + need + '.');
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
        { size: 34, sub: SV.Travel.describe(o, false) + ' · about ' + o.hours + ' h walk', align: 'left' });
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
    const ev = SV.Input.poll(this.scene);
    for (const p of ev.ended) this.ui.tap(p.sx, p.sy, p.x, p.y);
    this.ui.updateToasts(dt);
  }
};
