// ===== Survive: the world view (placeholder art drawn by code on the world layer) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Every look here is a placeholder until real top-down sprites arrive. Z order: ground 1, creek 2,
// camp 3, tracks 5, small things 20, rabbits 40, player 60, trees 80, projectiles 90.
SV.View = class {
  constructor(scene, area) {
    this.scene = scene;
    this.area = area;
    this.objs = {}; // area object id -> shape
    this.rabbits = {}; // rabbit id -> shape
    this.deer = {}; // deer id -> shape
    this.trapShapes = [];
    this.flicker = 0;
    this.trackTimer = 0;
  }
  build() {
    const a = this.area;
    const map = SV.Run.map();
    const S = a.size;
    const R = SV.util.rng(a.seed + 17);
    // Ground with darker and lighter patches.
    SV.paint(this.scene, '', 0, 0, 1, (o) => {
      SV.fill(o, map.Ground || '74;104;58', 1);
      o.drawRectangle(-600, -600, S + 600, S + 600);
      for (let i = 0; i < 70; i++) {
        SV.fill(o, R.next() < 0.5 ? map.GroundDark : map.GroundLight, 0.55);
        o.drawEllipse(R.range(0, S), R.range(0, S), R.range(120, 340), R.range(80, 220));
      }
      // The edge of the area: thick forest you cannot pass.
      SV.fill(o, '28;44;26', 1);
      o.drawRectangle(-600, -600, S + 600, 0);
      o.drawRectangle(-600, S, S + 600, S + 600);
      o.drawRectangle(-600, 0, 0, S);
      o.drawRectangle(S, 0, S + 600, S);
      SV.fill(o, '40;60;36', 1);
      for (let t = 0; t < S; t += 60) {
        o.drawCircle(t, -10, 46);
        o.drawCircle(t + 30, S + 10, 46);
        o.drawCircle(-10, t, 46);
        o.drawCircle(S + 10, t + 30, 46);
      }
    });
    // The creek: a band along its line (round joints), with a lighter middle.
    SV.paint(this.scene, '', 0, 0, 2, (o) => {
      const p = a.creek.pts;
      const band = (w, c, al) => {
        SV.fill(o, c, al);
        for (let i = 0; i < p.length - 1; i++) {
          const [ax, ay] = p[i];
          const [bx, by] = p[i + 1];
          const len = Math.hypot(bx - ax, by - ay);
          const nx = (-(by - ay) / len) * (w / 2);
          const ny = ((bx - ax) / len) * (w / 2);
          o.beginFillPath();
          o.drawPathMoveTo(ax + nx, ay + ny);
          o.drawPathLineTo(bx + nx, by + ny);
          o.drawPathLineTo(bx - nx, by - ny);
          o.drawPathLineTo(ax - nx, ay - ny);
          o.closePath();
          o.endFillPath();
          o.drawCircle(bx, by, w / 2);
        }
        o.drawCircle(p[0][0], p[0][1], w / 2);
      };
      band(a.creek.w + 22, '110;98;70', 1);
      band(a.creek.w, '58;110;150', 1);
      band(a.creek.w * 0.45, '92;150;190', 0.8);
    });
    // The camp square: a trodden clearing with a dashed outline.
    const half = (SV.B().CampSize || 280) / 2;
    SV.paint(this.scene, '', a.cx, a.cy, 3, (o) => {
      SV.fill(o, '120;108;76', 0.55);
      o.drawFilletRectangle(-half, -half, half, half, 30);
      SV.fill(o, '230;210;150', 0.85);
      const dash = 26;
      for (let t = -half; t < half; t += dash * 2) {
        const e = Math.min(half, t + dash);
        o.drawRectangle(t, -half - 3, e, -half + 3);
        o.drawRectangle(t, half - 3, e, half + 3);
        o.drawRectangle(-half - 3, t, -half + 3, e);
        o.drawRectangle(half - 3, t, half + 3, e);
      }
    });
    this.campLabel = this.scene.createObject('UiText');
    this.campLabel.setLayer('');
    this.campLabel.setText('CAMP');
    this.campLabel.setCharacterSize(26);
    this.campLabel.setColor('240;226;180');
    this.campLabel.setZOrder(4);
    this.campLabel.setPosition(a.cx - this.campLabel.getWidth() / 2, a.cy - half + 10);
    this.fire = SV.paint(this.scene, '', a.cx, a.cy, 25);
    this.shelter = SV.paint(this.scene, '', a.cx - 70, a.cy - 70, 24);
    this.tracks = SV.paint(this.scene, '', 0, 0, 5);
    this.aim = SV.paint(this.scene, '', 0, 0, 58);
    this.player = SV.paint(this.scene, '', 0, 0, 60);
    this.player.setRotationCenter(0, 0);
    this.shot = SV.paint(this.scene, '', 0, 0, 90);
    this.shot.setRotationCenter(0, 0);
    this.shot.hide();
    this.rack = SV.paint(this.scene, '', a.cx + 78, a.cy - 6, 26);
    for (const ob of a.objs) this.addObj(ob);
    for (const r of a.rabbits) this.addRabbit(r);
    this.rebuildDeer();
    this.drawPlayer();
    this.drawCamp();
    this.drawTraps();
    // Night: a dark layer with a lit circle around the camp fire.
    this.night = SV.paint(this.scene, 'Night', 0, 0, 1);
    // Weather over everything in the world: cloud shade, rain streaks, fog, lightning.
    this.sky = SV.paint(this.scene, 'Night', 0, 0, 2);
    this.drops = [];
    this.flash = 0;
  }
  // ---------- area objects ----------
  addObj(ob) {
    if (this.objs[ob.id]) this.objs[ob.id].deleteFromScene();
    const z = ob.t === 'tree' ? 80 : ob.t === 'rock' ? 30 : ob.t === 'hill' ? 15 : 20;
    const o = SV.paint(this.scene, '', ob.x, ob.y, z);
    this.objs[ob.id] = o;
    this.drawObj(ob, o);
    return o;
  }
  removeObj(ob) {
    const o = this.objs[ob.id];
    if (o) o.deleteFromScene();
    delete this.objs[ob.id];
  }
  drawObj(ob, o) {
    o = o || this.objs[ob.id];
    if (!o) return;
    o.clear();
    const s = ob.size || 1;
    switch (ob.t) {
      case 'tree': {
        const r = 46 * s;
        SV.fill(o, '0;0;0', 0.25);
        o.drawEllipse(10, 14, r * 2.1, r * 1.6);
        SV.fill(o, '34;68;38', 1);
        o.drawCircle(0, 0, r);
        SV.fill(o, '44;86;46', 1);
        o.drawCircle(-r * 0.25, -r * 0.2, r * 0.7);
        SV.fill(o, '60;108;56', 1);
        o.drawCircle(-r * 0.35, -r * 0.35, r * 0.38);
        if (ob.chops) {
          SV.fill(o, '210;180;120', 1);
          o.drawCircle(r * 0.6, r * 0.5, 5);
        }
        break;
      }
      case 'hill': {
        // A rocky hill: wide grassy slopes, a stony top.
        const r = ob.r || 105;
        SV.fill(o, '0;0;0', 0.2);
        o.drawEllipse(14, 18, r * 2.3, r * 1.9);
        SV.fill(o, '96;116;64', 1);
        o.drawEllipse(0, 0, r * 2.2, r * 1.8);
        SV.fill(o, '112;126;74', 1);
        o.drawEllipse(-6, -8, r * 1.6, r * 1.3);
        SV.fill(o, '128;124;96', 1);
        o.drawEllipse(-10, -16, r * 1.0, r * 0.8);
        SV.fill(o, '150;146;128', 1);
        o.drawEllipse(-14, -22, r * 0.5, r * 0.4);
        SV.fill(o, '120;118;104', 1);
        o.drawCircle(18, -6, 12);
        o.drawCircle(-36, 4, 9);
        break;
      }
      case 'stump':
        SV.fill(o, '96;66;40', 1);
        o.drawCircle(0, 0, 16);
        SV.fill(o, '170;130;84', 1);
        o.drawCircle(0, 0, 11);
        SV.fill(o, '130;96;60', 1);
        o.drawCircle(0, 0, 5);
        break;
      case 'bush': {
        SV.fill(o, '0;0;0', 0.2);
        o.drawEllipse(5, 8, 56, 40);
        SV.fill(o, '58;110;52', 1);
        o.drawCircle(-9, 0, 16);
        o.drawCircle(9, -3, 17);
        o.drawCircle(0, 9, 15);
        SV.fill(o, '76;134;62', 1);
        o.drawCircle(-4, -5, 9);
        SV.fill(o, '200;40;80', 1);
        const spots = [[-10, -6], [8, -9], [12, 6], [-4, 10], [2, -1], [-14, 6]];
        for (let i = 0; i < ob.berries; i++) o.drawCircle(spots[i % 6][0], spots[i % 6][1], 4);
        break;
      }
      case 'rock':
        SV.fill(o, '0;0;0', 0.25);
        o.drawEllipse(6, 8, 60 * s, 42 * s);
        SV.fill(o, '112;114;108', 1);
        o.drawCircle(0, 0, 26 * s);
        SV.fill(o, '138;140;132', 1);
        o.drawCircle(-6 * s, -7 * s, 16 * s);
        break;
      case 'stick': {
        const c = Math.cos(ob.a || 0) * 20;
        const sn = Math.sin(ob.a || 0) * 20;
        o.setOutlineColor('120;82;44');
        o.setOutlineOpacity(255);
        o.setOutlineSize(6);
        o.drawLineV2(-c, -sn, c, sn, 6);
        o.setOutlineSize(0);
        break;
      }
      case 'stone':
        SV.fill(o, '150;150;146', 1);
        o.drawEllipse(0, 0, 16, 12);
        SV.fill(o, '176;176;170', 1);
        o.drawEllipse(-2, -2, 8, 6);
        break;
      case 'grass':
        o.setOutlineColor('214;196;120');
        o.setOutlineOpacity(255);
        o.setOutlineSize(3);
        for (let i = -2; i <= 2; i++) o.drawLineV2(i * 3, 6, i * 6, -10 + Math.abs(i) * 2, 3);
        o.setOutlineSize(0);
        break;
      case 'mushroom':
        SV.fill(o, '230;220;200', 1);
        o.drawRectangle(-3, 0, 3, 8);
        SV.fill(o, ob.red ? '200;50;40' : '150;110;72', 1);
        o.drawEllipse(0, 0, 20, 13);
        if (ob.red) {
          SV.fill(o, '255;255;255', 1);
          o.drawCircle(-4, -1, 2);
          o.drawCircle(4, 1, 2);
        }
        break;
      case 'burrow':
        SV.fill(o, '120;92;60', 1);
        o.drawEllipse(0, 4, 50, 34);
        SV.fill(o, '30;22;14', 1);
        o.drawEllipse(0, 0, 26, 18);
        break;
      case 'item':
        this.drawItemIcon(o, ob.item);
        break;
      case 'carcass': {
        o.setRotationCenter(0, 0);
        o.setAngle(((ob.a || 0) * 180) / Math.PI + 90);
        const c = (SV.data.animals.deer || {}).Color || '150;104;64';
        SV.fill(o, '0;0;0', 0.25);
        o.drawEllipse(4, 6, 76, 40);
        SV.fill(o, c, 1);
        o.drawEllipse(0, 0, 70, 34);
        o.drawEllipse(38, 10, 22, 12);
        o.setOutlineColor(SV.mix(c, '0;0;0', 0.35));
        o.setOutlineOpacity(255);
        o.setOutlineSize(5);
        o.drawLineV2(-16, 14, -26, 34, 5);
        o.drawLineV2(10, 14, 4, 36, 5);
        o.setOutlineSize(0);
        SV.fill(o, '140;30;30', 0.9);
        o.drawCircle(-4, -4, 7);
        break;
      }
      default:
        break;
    }
  }
  // A small picture for a dropped item.
  drawItemIcon(o, id) {
    const it = SV.item(id);
    if (id === 'spear') {
      o.setOutlineColor('170;120;70');
      o.setOutlineOpacity(255);
      o.setOutlineSize(5);
      o.drawLineV2(-30, 10, 30, -10, 5);
      o.setOutlineSize(0);
      SV.fill(o, '150;150;146', 1);
      o.drawCircle(30, -10, 5);
      return;
    }
    if (id === 'arrow') {
      o.setOutlineColor('190;160;110');
      o.setOutlineOpacity(255);
      o.setOutlineSize(3);
      o.drawLineV2(-20, 6, 20, -6, 3);
      o.setOutlineSize(0);
      SV.fill(o, '150;150;146', 1);
      o.drawCircle(20, -6, 3.5);
      SV.fill(o, '230;230;220', 1);
      o.drawEllipse(-19, 6, 8, 5);
      return;
    }
    if (id === 'bow') {
      o.setOutlineColor('150;100;56');
      o.setOutlineOpacity(255);
      o.setOutlineSize(5);
      o.setFillOpacity(0);
      o.drawArc(0, 10, 26, 200, 340, false);
      o.setOutlineSize(0);
      return;
    }
    if (id === 'raw_rabbit') {
      SV.fill(o, '176;150;118', 1);
      o.drawEllipse(0, 0, 30, 18);
      o.drawCircle(15, -2, 7);
      SV.fill(o, '160;40;40', 1);
      o.drawCircle(-2, 2, 4);
      return;
    }
    SV.fill(o, it.Color || '200;200;200', 1);
    o.drawCircle(0, 0, 10);
  }
  // ---------- rabbits ----------
  addRabbit(r) {
    const o = SV.paint(this.scene, '', r.x, r.y, 40, (s) => {
      const c = (SV.data.animals.rabbit || {}).Color || '176;150;118';
      SV.fill(s, '0;0;0', 0.22);
      s.drawEllipse(2, 5, 32, 18);
      SV.fill(s, c, 1);
      s.drawEllipse(0, 0, 30, 18);
      s.drawCircle(13, 0, 8);
      SV.fill(s, SV.mix(c, '255;255;255', 0.3), 1);
      s.drawEllipse(18, -6, 10, 4);
      s.drawEllipse(18, 6, 10, 4);
      SV.fill(s, '250;250;250', 1);
      s.drawCircle(-15, 0, 4);
    });
    o.setRotationCenter(0, 0);
    this.rabbits[r.id] = o;
    if (r.state === 'hidden') o.hide();
  }
  showRabbit(r, on) {
    const o = this.rabbits[r.id];
    if (!o) return;
    if (on) o.hide(false);
    else o.hide();
  }
  removeRabbit(r) {
    const o = this.rabbits[r.id];
    if (o) o.deleteFromScene();
    delete this.rabbits[r.id];
  }
  updateRabbits() {
    for (const r of this.area.rabbits) {
      const o = this.rabbits[r.id];
      if (!o) continue;
      o.setPosition(r.x, r.y);
      o.setAngle((r.angle * 180) / Math.PI);
    }
  }
  // ---------- deer ----------
  rebuildDeer() {
    for (const o of Object.values(this.deer)) o.deleteFromScene();
    this.deer = {};
    for (const d of this.area.deer || []) this.addDeer(d);
  }
  addDeer(d) {
    const o = SV.paint(this.scene, '', d.x, d.y, 42);
    o.setRotationCenter(0, 0);
    this.deer[d.id] = o;
    this.drawDeer(d, o);
  }
  drawDeer(d, o) {
    o.clear();
    o.state = d.state;
    o.hurt = d.hp < ((SV.data.animals.deer || {}).Hp || 2);
    const c = (SV.data.animals.deer || {}).Color || '150;104;64';
    SV.fill(o, '0;0;0', 0.22);
    o.drawEllipse(4, 7, 70, 34);
    if (d.state === 'bedded') {
      // Curled up on the ground.
      SV.fill(o, c, 1);
      o.drawEllipse(0, 0, 50, 36);
      o.drawCircle(18, -12, 10);
    } else {
      SV.fill(o, c, 1);
      o.drawEllipse(0, 0, 64, 28); // body
      const head = d.state === 'alert' ? 40 : 34;
      o.setOutlineColor(c);
      o.setOutlineOpacity(255);
      o.setOutlineSize(9);
      o.drawLineV2(22, 0, head, 0, 9); // neck
      o.setOutlineSize(0);
      o.drawEllipse(head + 6, 0, 20, 12); // head
      SV.fill(o, SV.mix(c, '0;0;0', 0.3), 1);
      o.drawEllipse(head, -8, 9, 5); // ears
      o.drawEllipse(head, 8, 9, 5);
      SV.fill(o, '245;240;230', 1);
      o.drawEllipse(-30, 0, 10, 12); // white tail
    }
    if (o.hurt) {
      SV.fill(o, '150;20;20', 1);
      o.drawCircle(-6, -6, 5);
    }
  }
  removeDeer(d) {
    const o = this.deer[d.id];
    if (o) o.deleteFromScene();
    delete this.deer[d.id];
  }
  updateDeer() {
    for (const d of this.area.deer || []) {
      const o = this.deer[d.id];
      if (!o) continue;
      const hurt = d.hp < ((SV.data.animals.deer || {}).Hp || 2);
      if (o.state !== d.state || o.hurt !== hurt) this.drawDeer(d, o);
      o.setPosition(d.x, d.y);
      o.setAngle((d.angle * 180) / Math.PI);
    }
  }
  // ---------- a spear or arrow in flight ----------
  drawShot(s) {
    const v = this.shot;
    if (!s) {
      v.hide();
      return;
    }
    if (v.kind !== s.kind) {
      v.kind = s.kind;
      v.clear();
      if (s.kind === 'arrow') {
        v.setOutlineColor('200;170;120');
        v.setOutlineOpacity(255);
        v.setOutlineSize(3);
        v.drawLineV2(-22, 0, 20, 0, 3);
        v.setOutlineSize(0);
        SV.fill(v, '150;150;146', 1);
        v.drawCircle(21, 0, 3.5);
        SV.fill(v, '240;240;230', 1);
        v.drawEllipse(-20, 0, 10, 6);
      } else {
        v.setOutlineColor('170;120;70');
        v.setOutlineOpacity(255);
        v.setOutlineSize(5);
        v.drawLineV2(-34, 0, 30, 0, 5);
        v.setOutlineSize(0);
        SV.fill(v, '160;160;150', 1);
        v.drawCircle(32, 0, 5);
      }
    }
    v.hide(false);
    v.setPosition(s.x, s.y);
    v.setAngle((s.angle * 180) / Math.PI);
  }
  // ---------- tracks: shown only near the player (further for a Hunter and with Tracking) ----------
  seeRange() {
    const B = SV.B();
    return ((B.TrackSeeRange || 170) + SV.Run.level('tracking') * (B.TrackRangePerLevel || 6)) * SV.Run.perk('TrackRange', 1);
  }
  drawTracks(px, py) {
    const o = this.tracks;
    o.clear();
    const now = SV.now();
    const life = SV.B().TrackLifeHours || 10;
    const range = this.seeRange();
    for (const k of this.area.tracks) {
      const d = SV.util.dist(k.x, k.y, px, py);
      if (d > range) continue;
      const fresh = 1 - (now - k.t) / life;
      if (fresh <= 0) continue;
      const fade = Math.min(1, (range - d) / 60);
      SV.fill(o, '58;42;26', 0.6 * fresh * fade);
      const c = Math.cos(k.a);
      const s = Math.sin(k.a);
      if (k.k === 'd') {
        // A deer's split hoof: two slim halves.
        o.drawEllipse(k.x + c * 4 - s * 3, k.y + s * 4 + c * 3, 7, 4);
        o.drawEllipse(k.x + c * 4 + s * 3, k.y + s * 4 - c * 3, 7, 4);
        o.drawEllipse(k.x - c * 16 - s * 3, k.y - s * 16 + c * 3, 7, 4);
        o.drawEllipse(k.x - c * 16 + s * 3, k.y - s * 16 - c * 3, 7, 4);
        continue;
      }
      // Two long hind prints ahead, two small fore prints behind.
      o.drawCircle(k.x + c * 6 - s * 5, k.y + s * 6 + c * 5, 4);
      o.drawCircle(k.x + c * 6 + s * 5, k.y + s * 6 - c * 5, 4);
      o.drawCircle(k.x - c * 6, k.y - s * 6, 2.6);
      o.drawCircle(k.x - c * 11, k.y - s * 11, 2.6);
    }
    // Blood from a wounded deer shows from further away.
    for (const b of this.area.blood || []) {
      const d = SV.util.dist(b.x, b.y, px, py);
      if (d > range * 1.6) continue;
      const fresh = 1 - (now - b.t) / life;
      if (fresh <= 0) continue;
      SV.fill(o, '170;20;24', 0.85 * fresh * Math.min(1, (range * 1.6 - d) / 60));
      o.drawCircle(b.x, b.y, 5);
      o.drawCircle(b.x + 6, b.y + 3, 3);
    }
  }
  // ---------- traps ----------
  drawTraps() {
    for (const s of this.trapShapes) s.deleteFromScene();
    this.trapShapes = [];
    for (const t of this.area.traps) {
      this.trapShapes.push(SV.paint(this.scene, '', t.x, t.y, 22, (o) => {
        o.setOutlineColor('70;50;30');
        o.setOutlineOpacity(255);
        o.setOutlineSize(4);
        o.drawLineV2(-14, -14, -8, -2, 4);
        o.setOutlineColor('220;200;150');
        o.setOutlineSize(2);
        o.setFillOpacity(0);
        if (t.state === 'set') o.drawCircle(0, 0, 12);
        else o.drawLineV2(-10, 0, 10, 2, 2);
        o.setOutlineSize(0);
        if (t.state === 'caught') {
          SV.fill(o, '176;150;118', 1);
          o.drawEllipse(0, 4, 28, 16);
          o.drawCircle(12, 2, 7);
        }
      }));
    }
  }
  // ---------- camp: fire and shelter ----------
  drawCamp() {
    const a = this.area;
    const f = this.fire;
    f.clear();
    if (a.fire.built) {
      SV.fill(f, '100;100;96', 1);
      for (let i = 0; i < 9; i++) {
        const an = (i / 9) * Math.PI * 2;
        f.drawCircle(Math.cos(an) * 26, Math.sin(an) * 26, 7);
      }
      SV.fill(f, '40;30;20', 1);
      f.drawCircle(0, 0, 19);
      f.setOutlineColor('110;72;40');
      f.setOutlineOpacity(255);
      f.setOutlineSize(6);
      f.drawLineV2(-14, -8, 14, 8, 6);
      f.drawLineV2(-14, 8, 14, -8, 6);
      f.setOutlineSize(0);
      // Food on the stones round the fire.
      (a.fire.cook || []).forEach((sl, i) => {
        const an = -Math.PI / 2 + (i - ((a.fire.cook.length - 1) / 2)) * 0.75;
        const it = SV.item(sl.id);
        const st = SV.game && SV.game.cookInfo ? SV.game.cookInfo(sl).state : 'raw';
        SV.fill(f, st === 'burnt' ? '30;24;20' : st === 'done' ? SV.item(it.Cooks || it.Boils || sl.id).Color || '150;90;50' : it.Color || '200;100;100', 1);
        f.drawEllipse(Math.cos(an) * 40, Math.sin(an) * 40, 18, 12);
      });
      if (a.fire.lit) {
        const k = 0.85 + 0.15 * Math.sin(this.flicker * 9) + 0.08 * Math.sin(this.flicker * 23);
        SV.fill(f, '240;110;40', 0.9);
        f.drawCircle(0, 0, 15 * k);
        SV.fill(f, '255;190;80', 0.95);
        f.drawCircle(1, -2, 9 * k);
        SV.fill(f, '255;240;180', 1);
        f.drawCircle(1, -3, 4 * k);
      }
    }
    const r = this.rack;
    r.clear();
    if (a.rack) {
      r.setOutlineColor('110;76;44');
      r.setOutlineOpacity(255);
      r.setOutlineSize(5);
      r.drawLineV2(-6, -30, -6, 30, 5);
      r.drawLineV2(34, -30, 34, 30, 5);
      r.drawLineV2(-10, -24, 38, -24, 4);
      r.drawLineV2(-10, 24, 38, 24, 4);
      r.setOutlineSize(0);
      a.rack.items.forEach((sl, i) => {
        const done = sl.t >= (SV.B().SmokeHours || 4);
        SV.fill(r, done ? SV.item(SV.item(sl.id).Smokes).Color || '100;50;34' : SV.item(sl.id).Color || '170;60;60', 1);
        r.drawEllipse(i % 2 ? 22 : 6, i < 2 ? -12 : 12, 12, 16);
      });
    }
    const s = this.shelter;
    s.clear();
    if (a.shelter) {
      SV.fill(s, '0;0;0', 0.25);
      s.drawRectangle(-46, -26, 62, 46);
      SV.fill(s, '104;76;46', 1);
      s.drawRectangle(-50, -32, 56, 38);
      SV.fill(s, '130;96;58', 1);
      for (let x = -46; x < 54; x += 14) s.drawRectangle(x, -30, x + 8, 36);
      SV.fill(s, '70;110;56', 1);
      s.drawRectangle(-50, -32, 56, -20);
    }
  }
  // ---------- player ----------
  // weapon: null, 'spear' or 'bow'; draw: 0..1 how far the bow string is pulled
  drawPlayer(weapon, draw) {
    const o = this.player;
    o.clear();
    draw = draw || 0;
    SV.fill(o, '0;0;0', 0.25);
    o.drawEllipse(3, 6, 44, 34);
    SV.fill(o, '58;80;120', 1); // jacket
    o.drawEllipse(0, 0, 40, 30);
    SV.fill(o, '72;98;142', 1);
    if (weapon === 'bow') {
      o.drawCircle(22, -4, 7); // bow hand forward
      o.drawCircle(14 - draw * 14, 8, 7); // string hand pulls back
    } else {
      o.drawCircle(12, -13, 7); // hands
      o.drawCircle(12, 13, 7);
    }
    SV.fill(o, '220;184;150', 1);
    o.drawCircle(3, 0, 11); // head
    SV.fill(o, '90;60;40', 1);
    o.drawCircle(0, 0, 8); // hair
    if (weapon === 'spear') {
      o.setOutlineColor('170;120;70');
      o.setOutlineOpacity(255);
      o.setOutlineSize(4);
      o.drawLineV2(-18, 14, 46, 14, 4);
      o.setOutlineSize(0);
      SV.fill(o, '160;160;150', 1);
      o.drawCircle(46, 14, 4);
    } else if (weapon === 'bow') {
      o.setOutlineColor('150;100;56');
      o.setOutlineOpacity(255);
      o.setOutlineSize(4);
      o.setFillOpacity(0);
      o.drawArc(0, -4, 26, -62, 62, false);
      // The string, pulled back with the draw.
      const ex = Math.cos((62 * Math.PI) / 180) * 26;
      const ey = Math.sin((62 * Math.PI) / 180) * 26;
      const sx = ex - draw * 20;
      o.setOutlineColor('230;220;190');
      o.setOutlineSize(2);
      o.drawLineV2(ex, -4 - ey, sx, -4, 2);
      o.drawLineV2(sx, -4, ex, -4 + ey, 2);
      if (draw > 0) {
        o.setOutlineColor('200;170;120');
        o.setOutlineSize(3);
        o.drawLineV2(sx, -4, sx + 40, -4, 3);
      }
      o.setOutlineSize(0);
    }
    this.playerWeapon = weapon || null;
    this.playerDraw = draw;
  }
  placePlayer(p, weapon, draw) {
    const d = Math.round((draw || 0) * 8) / 8;
    if ((weapon || null) !== this.playerWeapon || d !== this.playerDraw) this.drawPlayer(weapon, d);
    this.player.setPosition(p.x, p.y);
    this.player.setAngle((p.facing * 180) / Math.PI);
  }
  // Aiming cone from the player: narrow = accurate.
  drawAim(p, angle, cone, range) {
    const o = this.aim;
    o.clear();
    if (angle === null) return;
    SV.fill(o, '255;240;200', 0.18);
    const a0 = angle - cone;
    const a1 = angle + cone;
    o.beginFillPath();
    o.drawPathMoveTo(p.x, p.y);
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const an = a0 + ((a1 - a0) * i) / steps;
      o.drawPathLineTo(p.x + Math.cos(an) * range, p.y + Math.sin(an) * range);
    }
    o.closePath();
    o.endFillPath();
    SV.fill(o, '255;250;230', 0.6);
    o.drawCircle(p.x + Math.cos(angle) * range, p.y + Math.sin(angle) * range, 6);
  }
  // ---------- trees go see-through over the player ----------
  fadeTrees(px, py) {
    for (const ob of this.area.objs) {
      if (ob.t !== 'tree') continue;
      const o = this.objs[ob.id];
      if (!o) continue;
      const near = SV.util.dist(px, py, ob.x, ob.y) < 46 * (ob.size || 1) + 10;
      SV.alpha(o, near ? 0.45 : 1);
    }
  }
  // ---------- night: darkness with a lit circle around a burning fire ----------
  drawNight(camX, camY, W, H) {
    const o = this.night;
    o.clear();
    const dark = SV.Run.darkness();
    if (dark <= 0.01) return;
    const a = this.area;
    const alpha = 0.72 * dark;
    const big = Math.hypot(W, H) * 2;
    if (a.fire.lit) {
      const fx = a.cx - camX + W / 2;
      const fy = a.cy - camY + H / 2;
      const R = (SV.B().FireRadius || 230) * (0.97 + 0.03 * Math.sin(this.flicker * 7));
      const rings = 6;
      for (let i = 0; i < rings; i++) {
        const r0 = R * (0.45 + (0.55 * i) / rings);
        const r1 = R * (0.45 + (0.55 * (i + 1)) / rings);
        SV.fill(o, '8;10;30', alpha * ((i + 1) / (rings + 1)));
        o.drawTorus(fx, fy, r0, r1, 0, 360);
      }
      SV.fill(o, '8;10;30', alpha);
      o.drawTorus(fx, fy, R, big, 0, 360);
      SV.fill(o, '255;160;60', 0.08 * dark);
      o.drawCircle(fx, fy, R * 0.6);
    } else {
      SV.fill(o, '8;10;30', alpha);
      o.drawRectangle(0, 0, W, H);
    }
  }
  // ---------- weather (screen space on the Night layer) ----------
  drawSky(dt, camX, camY, W, H, p) {
    const o = this.sky;
    o.clear();
    const kind = SV.Weather.kind();
    const rain = SV.Weather.rain();
    const shade = { cloudy: 0.1, rain: 0.2, storm: 0.3, fog: 0.05 }[kind] || 0;
    if (shade) {
      SV.fill(o, '40;50;62', shade);
      o.drawRectangle(0, 0, W, H);
    }
    if (SV.Weather.fog()) {
      // Thick around the edges, thinner close to you.
      const px = p.x - camX + W / 2;
      const py = p.y - camY + H / 2;
      const R = 300;
      const rings = 5;
      for (let i = 0; i < rings; i++) {
        SV.fill(o, '196;202;208', 0.62 * ((i + 1) / (rings + 1)));
        o.drawTorus(px, py, R * (0.4 + (0.6 * i) / rings), R * (0.4 + (0.6 * (i + 1)) / rings), 0, 360);
      }
      SV.fill(o, '196;202;208', 0.62);
      o.drawTorus(px, py, R, Math.hypot(W, H) * 2, 0, 360);
    }
    const want = rain >= 2 ? 160 : rain ? 80 : 0;
    while (this.drops.length < want) this.drops.push({ x: Math.random() * W, y: Math.random() * H, v: 1100 + Math.random() * 500, l: 22 + Math.random() * 18 });
    if (this.drops.length > want) this.drops.length = want;
    if (want) {
      const wind = rain >= 2 ? 0.35 : 0.12;
      o.setOutlineColor('200;214;234');
      o.setOutlineOpacity(rain >= 2 ? 150 : 120);
      o.setOutlineSize(2);
      for (const d of this.drops) {
        d.y += d.v * dt;
        d.x += d.v * wind * dt;
        if (d.y > H || d.x > W + 40) {
          d.y = -d.l - Math.random() * 60;
          d.x = Math.random() * (W + 200) - 200;
        }
        o.drawLineV2(d.x, d.y, d.x + wind * d.l, d.y + d.l, 2);
      }
      o.setOutlineSize(0);
      SV.fill(o, '220;232;244', 0.35);
      for (let i = 0; i < (rain >= 2 ? 10 : 5); i++) o.drawCircle(Math.random() * W, 160 + Math.random() * (H - 160), 3);
    }
    // Lightning in a storm.
    if (rain >= 2 && Math.random() < dt * 0.07) this.flash = 1;
    if (this.flash > 0) {
      SV.fill(o, '235;240;255', 0.5 * this.flash);
      o.drawRectangle(0, 0, W, H);
      this.flash = Math.max(0, this.flash - dt * 4);
    }
  }
  tick(dt) {
    this.flicker += dt;
    if (this.area.fire.lit) this.drawCamp();
  }
};
