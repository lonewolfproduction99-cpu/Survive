// ===== Survive: the HUD (clock, weather, weight, the five stat bars, joystick, action button) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
SV.Hud = class {
  constructor(game) {
    this.g = game;
    this.ui = game.ui;
    this.bars = {};
  }
  W() {
    return this.ui.W();
  }
  H() {
    return this.ui.H();
  }
  build() {
    const ui = this.ui;
    ui.clear('hud');
    ui.clear('second');
    ui.clear('weapon');
    this.secondKey = '';
    this.weaponKey = '';
    this.keyHelp = null;
    const W = this.W();
    const H = this.H();
    ui.rect(0, 0, W, 150, '10;14;10', 0.62, 'hud', 50);
    this.clock = ui.text('', 20, 12, 28, SV.C.text, 'hud', 55);
    this.weather = ui.text('', W / 2 - 60, 12, 28, SV.C.text, 'hud', 55);
    this.weight = ui.text('', W - 230, 12, 28, SV.C.text, 'hud', 55);
    const stats = [['kcal', 'Food', SV.C.kcal], ['water', 'Water', SV.C.water], ['heat', 'Warmth', SV.C.heat],
      ['energy', 'Energy', SV.C.energy], ['health', 'Health', SV.C.health]];
    const gap = 10;
    const bw = (W - 40 - gap * 4) / 5;
    stats.forEach(([k, label, col], i) => {
      const x = 20 + i * (bw + gap);
      ui.text(label, x, 56, 20, SV.C.quiet, 'hud', 55, { w: bw, align: 'center' });
      ui.rect(x, 86, bw, 40, '0;0;0', 0.6, 'hud', 52, 8);
      const fill = SV.paint(this.g.scene, 'UI', x + 3, 89, 53, (o) => {
        SV.fill(o, col, 0.9);
        o.drawRectangle(0, 0, 100, 34);
      });
      ui.add(fill, 'hud');
      const val = ui.text('', x, 92, 22, SV.C.white, 'hud', 56);
      this.bars[k] = { x, w: bw, fill, val, col, warn: false };
    });
    // Joystick (left thumb): drawn where the thumb lands; a faint ring shows where to start.
    this.stickBase = SV.paint(this.g.scene, 'UI', 0, 0, 60);
    this.stickKnob = SV.paint(this.g.scene, 'UI', 0, 0, 61);
    ui.add(this.stickBase, 'hud');
    ui.add(this.stickKnob, 'hud');
    this.moveLabel = ui.text('', SV.Device.desktop() ? 236 : 30, H - 82, 22, SV.C.quiet, 'hud', 55);
    // Action button (right thumb): its label follows what is nearest. On desktop it is a key hint instead
    // (Space, or a click on the field), with the other keys listed at the bottom left.
    this.desk = SV.Device.desktop();
    const r = this.desk ? 48 : 96;
    this.ax = this.desk ? W - 40 - 170 : W - 40 - r;
    this.ay = H - 70 - r;
    this.actionRight = this.desk ? W - 40 : this.ax + r;
    this.actionShape = SV.paint(this.g.scene, 'UI', this.ax, this.ay, 60);
    ui.add(this.actionShape, 'hud');
    this.actionText = ui.text('', 0, 0, 28, SV.C.white, 'hud', 62);
    if (this.desk) {
      ui.hit('action', this.ax - 170, this.ay - r, 340, r * 2, null, 'hud', 40);
      ui.rect(16, H - 262, Math.min(470, W - 420), 118, '0;0;0', 0.45, 'hud', 50, 10);
      this.keyHelp = ui.text('WASD / arrows: walk · Shift: run · C: sneak\nSpace, E or click: act · Q: switch weapon\nB: bag · F: the button above Space', 28, H - 252, 20, SV.C.quiet, 'hud', 55, { w: Math.min(450, W - 440) });
    } else ui.hit('action', this.ax - r, this.ay - r, r * 2, r * 2, null, 'hud', 40);
    this.actionR = r;
    this.setAction('', false, true);
    // Second action (fill a bottle at the creek...), above the action button.
    this.second = null;
    // Bag button
    if (this.desk) ui.button('bag', 'Bag (B)', 24, H - 126, 190, 84, () => this.g.openBag(), 'hud', 45, { size: 28 });
    else ui.button('bag', 'Bag', W / 2 - 80, H - 120, 160, 84, () => this.g.openBag(), 'hud', 45, { size: 30 });
    this.drawStick(null);
    this.update(true);
  }
  setAction(label, enabled, force) {
    if (!force && label === this.actionLabel && enabled === this.actionEnabled) return;
    this.actionLabel = label;
    this.actionEnabled = enabled;
    const o = this.actionShape;
    o.clear();
    if (this.desk) {
      // A key hint, not a touch button: "Space  Pick up stick".
      SV.fill(o, enabled ? '60;48;28' : '30;32;28', enabled ? 0.85 : 0.55);
      o.drawRoundedRectangle(-170, -this.actionR, 170, this.actionR, 14);
      o.setOutlineColor(enabled ? '232;176;84' : '90;94;84');
      o.setOutlineOpacity(255);
      o.setOutlineSize(3);
      o.setFillOpacity(0);
      o.drawRoundedRectangle(-168, -this.actionR + 2, 168, this.actionR - 2, 13);
      o.setOutlineSize(0);
    } else {
      SV.fill(o, enabled ? '200;150;70' : '70;74;66', enabled ? 0.92 : 0.6);
      o.drawCircle(0, 0, this.actionR);
      o.setOutlineColor(enabled ? '255;220;150' : '110;114;104');
      o.setOutlineOpacity(255);
      o.setOutlineSize(4);
      o.setFillOpacity(0);
      o.drawCircle(0, 0, this.actionR - 2);
      o.setOutlineSize(0);
    }
    const t = this.actionText;
    t.setText(this.desk ? (label ? 'Space · ' + label : 'Space') : label || '');
    let size = this.desk ? 26 : 30;
    t.setCharacterSize(size);
    while (size > 16 && t.getWidth() > (this.desk ? 316 : this.actionR * 1.8)) {
      size--;
      t.setCharacterSize(size);
    }
    t.setColor(enabled ? SV.C.white : SV.C.dim);
    t.setPosition(this.ax - t.getWidth() / 2, this.ay - t.getHeight() / 2);
  }
  pressAction(on) {
    const o = this.actionShape;
    o.setScale(on ? 0.92 : 1);
  }
  // Small buttons above the action button: setSecond(label, onTap), or a list [[label, onTap], ...]
  // (at most two, side by side: the first on the right).
  setSecond(label, onTap) {
    const list = Array.isArray(label) ? label : label ? [[label, onTap]] : [];
    const key = list.map((b) => b[0]).join('|');
    this.secondFns = list.map((b) => b[1]); // key F runs the first
    if (key === (this.secondKey || '')) return;
    this.secondKey = key;
    this.ui.clear('second');
    const w = 230;
    list.slice(0, 2).forEach(([l, fn], i) => {
      this.ui.button(i ? 'second2' : 'second', l + (this.desk && !i ? ' (F)' : ''), this.actionRight - w - i * (w + 12), this.ay - this.actionR - 100, w, 76, fn, 'second', 45, { size: 26 });
    });
  }
  // Spear / bow switch, above the second action.
  setWeapon(label, onTap) {
    const key = label || '';
    if (key === (this.weaponKey || '')) return;
    this.weaponKey = key;
    this.ui.clear('weapon');
    if (!label) return;
    const w = 230;
    this.ui.button('weapon', label, this.actionRight - w, this.ay - this.actionR - 190, w, 76, onTap, 'weapon', 45,
      { size: 24, color: '60;72;50', sub: 'tap to switch' });
  }
  // stick: null, or {bx, by, kx, ky, mode}
  drawStick(stick) {
    const b = this.stickBase;
    const k = this.stickKnob;
    b.clear();
    k.clear();
    if (this.desk) return; // no joystick on desktop
    const H = this.H();
    if (!stick) {
      b.setPosition(160, H - 230);
      b.setOutlineColor('255;255;255');
      b.setOutlineOpacity(60);
      b.setOutlineSize(4);
      b.setFillOpacity(0);
      b.drawCircle(0, 0, 110);
      b.setOutlineSize(0);
      SV.fill(k, '255;255;255', 0.12);
      k.setPosition(160, H - 230);
      k.drawCircle(0, 0, 44);
      return;
    }
    b.setPosition(stick.bx, stick.by);
    SV.fill(b, '0;0;0', 0.25);
    b.drawCircle(0, 0, 110);
    b.setOutlineColor(stick.mode === 'run' ? '255;180;90' : '255;255;255');
    b.setOutlineOpacity(150);
    b.setOutlineSize(4);
    b.setFillOpacity(0);
    b.drawCircle(0, 0, 110);
    b.setOutlineSize(0);
    k.setPosition(stick.kx, stick.ky);
    SV.fill(k, '255;255;255', 0.55);
    k.drawCircle(0, 0, 44);
  }
  setMoveLabel(s) {
    if (s === this.lastMove) return;
    this.lastMove = s;
    this.moveLabel.setText(s);
  }
  update(force) {
    const now = Date.now();
    if (!force && now - (this.lastDraw || 0) < 200) return;
    this.lastDraw = now;
    const run = SV.run;
    const p = run.player;
    this.clock.setText('Day ' + run.day + '  ' + SV.util.fmtHour(run.hour));
    // The air temperature, and what is warming you (the body heat bar uses the felt temperature).
    const air = Math.round(SV.Run.airTemp());
    const felt = Math.round(SV.Body.feltTemp(this.g.area, p.x, p.y));
    const a = this.g.area;
    const byFire = a.fire.lit && SV.util.dist(p.x, p.y, a.cx, a.cy) < (SV.B().FireRadius || 230);
    const wet = Math.round(p.wet || 0);
    const dusk = SV.Dusk.reminder(a);
    const note = dusk ? ' · ' + dusk : wet >= 15 ? ' · wet ' + wet + '%' : felt > air ? (byFire ? ' · fire' : ' · shelter') : '';
    const kind = SV.Weather.kind();
    const sky = kind === 'clear' ? (SV.Run.isNight() ? 'Night ' : '') : SV.Weather.name() + ' ';
    const wt = this.weather;
    wt.setText(sky + air + '°C' + note);
    wt.setColor(dusk ? SV.C.accent : wet >= 60 ? SV.C.water : SV.Weather.raining() ? '200;220;240' : SV.C.text);
    // Between the clock and the weight, shrunk a little if needed; on a narrow screen where it would get small,
    // it moves under the bars instead (that strip is free: toasts start below it).
    const room = this.W() - 2 * Math.max(this.clock.getWidth(), this.weight.getWidth()) - 70;
    let size = 28;
    wt.setCharacterSize(size);
    while (size > 24 && wt.getWidth() > room) wt.setCharacterSize(--size);
    if (wt.getWidth() > room) {
      size = 22;
      wt.setCharacterSize(size);
      wt.setY(127);
      wt.__req = 22; // its own row's size, not a shrink (play-tests)
    } else {
      wt.__req = 28;
      wt.setY(12 + (28 - size) / 2);
    }
    wt.setX(this.W() / 2 - wt.getWidth() / 2);
    const w = SV.Run.weight();
    const lim = SV.Run.carryLimit();
    this.weight.setText(SV.util.kg(w) + ' / ' + lim + ' kg');
    this.weight.setColor(w > lim ? SV.C.bad : SV.C.text);
    this.weight.setX(this.W() - 20 - this.weight.getWidth());
    const B = SV.B();
    const vals = { kcal: p.kcal / (B.MaxKcal || 3000), water: p.water / 100, heat: p.heat / 100, energy: p.energy / 100, health: p.health / 100 };
    for (const [k, b] of Object.entries(this.bars)) {
      const v = SV.util.clamp(vals[k], 0, 1);
      b.fill.setScaleX(Math.max(0.001, (v * (b.w - 6)) / 100));
      const low = v < 0.2;
      const blink = low && Math.floor(now / 400) % 2 === 0;
      SV.alpha(b.fill, blink ? 0.35 : 1);
      b.val.setText(k === 'kcal' ? String(Math.round(p.kcal)) : Math.round(v * 100) + '%');
      b.val.setX(b.x + b.w / 2 - b.val.getWidth() / 2);
    }
  }
};
