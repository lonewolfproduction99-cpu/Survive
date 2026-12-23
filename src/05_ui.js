// ===== Survive: interface toolkit (panels, buttons, text, toasts) on the UI layer =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Everything is drawn by code. Every button has a tag (tests tap them with ui.findHit(tag)).
SV.C = {
  white: '255;255;255',
  text: '238;236;222',
  quiet: '176;184;164',
  dim: '120;128;112',
  panel: '22;28;20',
  panel2: '36;44;32',
  line: '84;96;72',
  accent: '232;176;84',
  accentDark: '120;84;30',
  good: '120;200;110',
  bad: '226;92;72',
  water: '96;170;230',
  heat: '240;132;64',
  energy: '236;214;96',
  kcal: '200;140;80',
  health: '214;72;72',
};

SV.UI = class {
  constructor(scene) {
    this.scene = scene;
    this.groups = {};
    this.hits = [];
    this.toasts = [];
  }
  W() {
    return this.scene.getGame().getGameResolutionWidth();
  }
  H() {
    return this.scene.getGame().getGameResolutionHeight();
  }
  add(o, group) {
    (this.groups[group] = this.groups[group] || []).push(o);
    return o;
  }
  clear(group) {
    for (const o of this.groups[group] || []) o.deleteFromScene();
    delete this.groups[group];
    this.hits = this.hits.filter((h) => h.group !== group);
  }
  has(group) {
    return !!this.groups[group];
  }
  rect(x, y, w, h, color, alpha, group, z, radius) {
    return this.add(SV.paint(this.scene, 'UI', x, y, z || 10, (o) => {
      SV.fill(o, color, alpha);
      if (radius) o.drawFilletRectangle(0, 0, w, h, radius);
      else o.drawRectangle(0, 0, w, h);
    }), group);
  }
  // opts: {align: 'left'|'center'|'right', w: wrap/align width, bold}
  text(str, x, y, size, color, group, z, opts) {
    opts = opts || {};
    const o = this.scene.createObject('UiText');
    o.setLayer('UI');
    o.setZOrder(z || 20);
    o.setText(SV.Device.say(String(str)));
    o.setCharacterSize(size);
    o.__req = size; // the size asked for (play-tests check for labels shrunk to fit)
    o.setColor(color || SV.C.text);
    o.setOutlineThickness(Math.max(2, Math.round(size / 9)));
    if (opts.w && opts.wrap) {
      o.setWrapping(true);
      o.setWrappingWidth(opts.w);
      o.setTextAlignment(opts.align || 'left');
      o.setPosition(x, y);
    } else {
      // Shrink a one-line label until it fits its width.
      if (opts.w) {
        while (size > 14 && o.getWidth() > opts.w) {
          size -= 1;
          o.setCharacterSize(size);
        }
      }
      let px = x;
      if (opts.align === 'center') px = x + ((opts.w || 0) - o.getWidth()) / 2;
      if (opts.align === 'right') px = x + (opts.w || 0) - o.getWidth();
      o.setPosition(px, y);
    }
    return this.add(o, group);
  }
  hit(tag, x, y, w, h, onTap, group, z, extra) {
    const hh = Object.assign({ tag, x, y, w, h, onTap, group, z: z || 10 }, extra || {});
    this.hits.push(hh);
    return hh;
  }
  // A full-screen tap eater under a panel, so taps do not fall through to the game.
  blocker(group, z, alpha) {
    this.rect(0, 0, this.W(), this.H(), '0;0;0', alpha === undefined ? 0.55 : alpha, group, z);
    this.hit('blocker:' + group, 0, 0, this.W(), this.H(), null, group, z);
  }
  // opts: {color, textColor, disabled, size, sub (second line), subSize, wrap (sub wraps under a top-aligned label), radius}
  button(tag, label, x, y, w, h, onTap, group, z, opts) {
    opts = opts || {};
    z = z || 30;
    const dis = !!opts.disabled;
    const col = dis ? '58;62;54' : opts.color || SV.C.panel2;
    this.rect(x, y, w, h, col, 0.96, group, z, opts.radius === undefined ? 14 : opts.radius);
    this.add(SV.paint(this.scene, 'UI', x, y, z + 1, (o) => {
      o.setFillOpacity(0);
      o.setOutlineColor(dis ? '80;84;76' : opts.outline || SV.C.line);
      o.setOutlineOpacity(255);
      o.setOutlineSize(3);
      o.drawFilletRectangle(0, 0, w, h, opts.radius === undefined ? 14 : opts.radius);
    }), group);
    const size = opts.size || 30;
    const tc = dis ? SV.C.dim : opts.textColor || SV.C.text;
    if (opts.sub && opts.wrap) {
      // A label at the top and a sub text that wraps onto as many lines as it needs, at a readable size.
      const ss = opts.subSize || Math.max(24, Math.round(size * 0.72));
      // opts.right: a short text (a distance) at the right end of the label line.
      let lw = w - 32;
      if (opts.right) {
        const r = this.text(opts.right, x + 16, y + 12 + (size - ss) * 0.6, ss, tc, group, z + 2, { w: w - 32, align: 'right' });
        lw = w - 48 - r.getWidth();
      }
      this.text(label, x + 16, y + 12, size, tc, group, z + 2, { w: lw, align: opts.align || 'left' });
      this.text(opts.sub, x + 16, y + 12 + size * 1.25 + 6, ss, dis ? SV.C.dim : SV.C.quiet, group, z + 2,
        { w: w - 32, wrap: true, align: opts.align || 'left' });
    } else if (opts.sub) {
      this.labelAndSub(label, opts.sub, x, y, w, h, size, tc, dis ? SV.C.dim : SV.C.quiet, group, z + 2, opts.align || 'center');
    } else {
      this.text(label, x + 12, y + (h - size * 1.2) / 2, size, tc, group, z + 2, { w: w - 24, align: opts.align || 'center' });
    }
    return this.hit(tag, x, y, w, h, dis ? null : onTap, group, z + 3, { disabled: dis });
  }
  // A label over a smaller second line, centred in the button. Either one that does not fit on one line wraps
  // (the sub onto at most two lines at SubMin px or more, the label onto two lines) rather than shrinking; only
  // when the wrapped pair would not fit the button's height do they shrink to one line each, as before.
  labelAndSub(label, sub, x, y, w, h, size, color, subColor, group, z, align) {
    const MIN = SV.B().UiSubMin || 18;
    const tw = w - 32;
    const ss = Math.max(MIN, Math.round(size * 0.7));
    const one = (str, px, col) => this.text(str, x + 16, y, px, col, group, z, { w: tw, align });
    const wrapped = (str, px, col) => this.text(str, x + 16, y, px, col, group, z, { w: tw, wrap: true, align });
    const drop = (o) => {
      const g = this.groups[group];
      g.splice(g.indexOf(o), 1);
      o.deleteFromScene();
    };
    // The label: one line if it fits at 85% of its size or more, else two lines at 90%.
    let l = one(label, size, color);
    if (l.getCharacterSize() < size * 0.85) {
      drop(l);
      l = wrapped(label, Math.round(size * 0.9), color);
    }
    let s = one(sub, ss, subColor);
    if (s.getCharacterSize() < ss) {
      drop(s);
      s = wrapped(sub, ss, subColor);
    }
    const gap = 4;
    const total = l.getHeight() + gap + s.getHeight();
    if (total > h - 6 || s.getHeight() > ss * 2.8) {
      // Too tall for the button: one line each, shrunk to fit (the old way).
      drop(l);
      drop(s);
      one(label, size, color).setY(y + h / 2 - size * 1.25 - 1);
      one(sub, Math.round(size * 0.7), subColor).setY(y + h / 2 + 3);
      return;
    }
    const top = y + (h - total) / 2;
    l.setY(top);
    s.setY(top + l.getHeight() + gap);
  }
  hitAt(x, y) {
    let best = null;
    for (const h of this.hits) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h && (!best || h.z >= best.z)) best = h;
    }
    return best;
  }
  findHit(tag) {
    const h = this.hits.find((x) => x.tag === tag);
    return h ? { x: h.x, y: h.y, w: h.w, h: h.h, disabled: !!h.disabled } : null;
  }
  // A tap ended at (x, y), having started at (sx, sy): fire the button under both points.
  tap(sx, sy, x, y) {
    const h = this.hitAt(sx, sy);
    if (!h) return false;
    if (x < h.x - 20 || x > h.x + h.w + 20 || y < h.y - 20 || y > h.y + h.h + 20) return true;
    SV.tapCount++;
    SV.Audio.unlock();
    if (h.onTap) {
      if (!h.disabled) SV.Audio.play('tap', 0.35);
      h.onTap();
    }
    return true;
  }
  // Short messages at the top of the screen.
  // secs: how long it stays (default 3.2 s). A long message wraps onto several lines.
  toast(msg, color, secs) {
    if (!msg) return;
    this.toasts.push({ msg, color: color || SV.C.text, t: secs || 3.2 });
    if (this.toasts.length > 3) this.toasts.shift();
    this.drawToasts();
  }
  drawToasts() {
    this.clear('toast');
    let y = this.toastTop || 158; // below the intro's hint box while it shows
    for (const t of this.toasts) {
      const a = Math.min(1, t.t);
      if (t.msg.length > 60) {
        // Several lines in a box across the screen.
        const o = this.text(t.msg, 60, y + 7, 24, t.color, 'toast', 201, { w: this.W() - 120, wrap: true, align: 'center' });
        o.setOpacity(Math.round(255 * a));
        const h = Math.max(40, o.getHeight() + 14);
        this.rect(40, y, this.W() - 80, h, '0;0;0', 0.6 * a, 'toast', 200, 12);
        y += h + 6;
        continue;
      }
      const o = this.text(t.msg, 40, y + 6, 24, t.color, 'toast', 201, { w: this.W() - 80, align: 'center' });
      o.setOpacity(Math.round(255 * a));
      const w = o.getWidth() + 36;
      this.rect((this.W() - w) / 2, y, w, 40, '0;0;0', 0.6 * a, 'toast', 200, 12);
      y += 46;
    }
  }
  updateToasts(dt) {
    if (!this.toasts.length) return;
    for (const t of this.toasts) t.t -= dt;
    const before = this.toasts.length;
    this.toasts = this.toasts.filter((t) => t.t > 0);
    if (this.toasts.length !== before || this.toasts.some((t) => t.t < 1)) this.drawToasts();
  }
  // A titled panel; returns the inner top y.
  panel(group, title, x, y, w, h, z) {
    this.rect(x, y, w, h, SV.C.panel, 0.97, group, z, 20);
    this.add(SV.paint(this.scene, 'UI', x, y, z + 1, (o) => {
      o.setFillOpacity(0);
      o.setOutlineColor(SV.C.accentDark);
      o.setOutlineOpacity(255);
      o.setOutlineSize(4);
      o.drawFilletRectangle(0, 0, w, h, 20);
    }), group);
    this.text(title, x + 24, y + 20, 38, SV.C.accent, group, z + 2, { w: w - 48, align: 'center' });
    return y + 80;
  }
};
