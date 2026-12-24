// ===== Survive: the world view =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Pictures: the CC0 Ninja Adventure pack (Pixel-Boy & AAA), cut by tools/art/slice_pack.py into the "Art"
// sprite object (one animation per picture) and the tiled "Ground" and "Forest" objects. The rabbit is
// ScratchIO's (CC0), and so is the deer. The creek, tracks, aiming cone, night
// and weather are still drawn by code (in the pack's colours).
// Z order: ground 1, creek 2, camp ground 3, tracks 5, flat things 10-30, aim 50, then everything that
// stands up is sorted by where its feet are (100 + y), shots 5000.
SV.View = class {
  constructor(scene, area) {
    this.scene = scene;
    this.area = area;
    this.objs = {}; // area object id -> sprite
    this.rabbits = {}; // rabbit id -> sprite
    this.deer = {}; // deer id -> sprite
    this.beasts = {}; // boar, fox, wolf, bear id -> sprite
    this.trapShapes = [];
    this.campParts = [];
    this.campSig = '';
    this.flicker = 0;
  }
  static yz(y) {
    return 100 + Math.round(y);
  }
  build() {
    const a = this.area;
    const S = a.size;
    const M = 600;
    // Ground inside the area, thick forest all round it, in the map's look (grass, snow, swamp, sand).
    const theme = SV.Run.theme();
    const map = SV.Run.map();
    const ground = this.scene.createObject('Ground_' + theme);
    ground.setPosition(0, 0);
    ground.setWidth(S);
    ground.setHeight(S);
    ground.setZOrder(1);
    for (const [x, y, w, h] of [[-M, -M, S + 2 * M, M], [-M, S, S + 2 * M, M], [-M, 0, M, S], [S, 0, M, S]]) {
      const f = this.scene.createObject('Forest_' + theme);
      f.setPosition(x, y);
      f.setWidth(w);
      f.setHeight(h);
      f.setZOrder(6); // over the creek where it runs out of the area
    }
    // A row of trees just outside the edge so the forest has a soft border (always behind you).
    const edge = Object.keys(map.TreeKinds || { tree_pine: 1 })[0];
    const step = edge === 'tree_palm' ? 120 : 64;
    for (let t = 20; t < S; t += step) {
      for (const [x, y] of [[t, -6], [t + step / 2, S + 84], [-46, t + 50], [S + 46, t + 18]]) {
        SV.sprite(this.scene, '', edge, x, y, 7);
      }
    }
    // The creek: a bank, a foam line and the water, in the pack's water colours.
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
      const c = map.CreekColors || {};
      band(a.creek.w + 24, c.Bank || '150;83;64', 1);
      band(a.creek.w + 10, c.Foam || '255;255;255', 1);
      band(a.creek.w, c.Water || '113;221;238', 1);
      band(a.creek.w * 0.4, c.Deep || '121;184;206', 0.55);
    });
    // The camp clearing.
    const half = (SV.B().CampSize || 280) / 2;
    const cg = SV.sprite(this.scene, '', 'camp_ground', a.cx, a.cy, 3);
    cg.setScale((half * 2) / 288);
    this.campLabel = this.scene.createObject('UiText');
    this.campLabel.setLayer('');
    this.campLabel.setText('CAMP');
    this.campLabel.setCharacterSize(22);
    this.campLabel.setColor('255;240;200');
    this.campLabel.setZOrder(4);
    this.campLabel.setPosition(a.cx - this.campLabel.getWidth() / 2, a.cy + half - 40);
    this.tracks = SV.paint(this.scene, '', 0, 0, 5);
    this.aim = SV.paint(this.scene, '', 0, 0, 50);
    this.player = SV.sprite(this.scene, '', 'hunter_idle_down', 0, 0, 100);
    this.weapon = SV.sprite(this.scene, '', 'spear', 0, 0, 100);
    this.weapon.hide();
    this.shot = SV.sprite(this.scene, '', 'arrow', 0, 0, 5000);
    this.shot.hide();
    this.lastP = null;
    for (const ob of a.objs) this.addObj(ob);
    for (const r of a.rabbits) this.addRabbit(r);
    this.rebuildDeer();
    this.rebuildBeasts();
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
    const o = SV.sprite(this.scene, '', null, ob.x, ob.y, 20);
    this.objs[ob.id] = o;
    this.drawObj(ob, o);
    return o;
  }
  removeObj(ob) {
    const o = this.objs[ob.id];
    if (o) o.deleteFromScene();
    delete this.objs[ob.id];
  }
  // Which picture an item uses when it lies on the ground (and in lists later).
  static icon(id) {
    if (id && id.endsWith('+')) id = id.slice(0, -1); // a perfect one looks the same
    const map = {
      stick: 'icon_stick', stone: 'icon_stone', dry_grass: 'icon_dry_grass', log: 'icon_log', cordage: 'icon_cordage',
      berries: 'icon_berries', mushroom: 'mushroom', red_mushroom: 'mushroom_red', roasted_mushroom: 'mushroom',
      raw_rabbit: 'icon_raw_meat', raw_venison: 'icon_raw_meat', cooked_rabbit: 'icon_cooked_meat',
      cooked_venison: 'icon_cooked_meat', smoked_rabbit: 'icon_dried_meat', venison_jerky: 'icon_dried_meat',
      charred_meat: 'icon_charred', deer_hide: 'icon_hide', hide_pack: 'icon_pack', bow_stave: 'icon_stave',
      bow: 'bow', arrow: 'arrow', energy_bar: 'icon_energy_bar', bottle_empty: 'icon_bottle', bottle_raw: 'icon_bottle',
      bottle_safe: 'icon_bottle', matches: 'icon_matches', spear: 'spear', snare: 'snare', stone_knife: 'icon_knife',
      stone_axe: 'icon_axe', hunting_knife: 'icon_hunting_knife', hatchet: 'icon_hatchet', plant_guide: 'icon_book',
      pouch: 'icon_pouch', pickaxe: 'icon_pickaxe', stone_pick: 'icon_pickaxe', fire_steel: 'icon_fire_steel', flint: 'icon_flint',
      flint_knife: 'icon_knife', fishing_rod: 'icon_fishing_rod', raw_fish: 'icon_raw_fish', cooked_fish: 'icon_cooked_fish',
      smoked_fish: 'icon_smoked_fish', herbs: 'icon_herbs', herbal_tea: 'icon_tea', bandage: 'icon_bandage', compass: 'icon_compass',
      coconut: 'icon_coconut', bottle_snow: 'icon_bottle', bow_drill: 'icon_stave', cloudberries: 'icon_cloudberries', snowberries: 'icon_snowberries', berry_bar: 'icon_berry_bar', deer_snare: 'snare', stakes: 'icon_stave',
      raw_pork: 'icon_raw_meat', raw_bear: 'icon_raw_meat', cooked_pork: 'icon_cooked_meat', cooked_bear: 'icon_cooked_meat',
      pork_jerky: 'icon_dried_meat', bear_jerky: 'icon_dried_meat', boar_hide: 'icon_hide_boar', fox_pelt: 'icon_pelt_fox',
      wolf_pelt: 'icon_pelt_wolf', bear_hide: 'icon_hide_bear', fur_hat: 'icon_fur_hat', fur_cloak: 'icon_fur_cloak',
    };
    return map[id] || 'icon_pouch';
  }
  drawObj(ob, o) {
    o = o || this.objs[ob.id];
    if (!o) return;
    const s = ob.size || 1;
    let anim = null;
    let z = 20;
    let sc = 1;
    o.setAngle(0);
    switch (ob.t) {
      case 'tree':
        anim = ob.kind || (ob.id % 3 === 0 ? 'tree_round' : 'tree_pine');
        sc = anim === 'tree_palm' ? s * 0.8 : s; // a palm picture is a clump of three
        z = SV.View.yz(ob.y);
        break;
      case 'hill':
        anim = 'hill';
        sc = ((ob.r || 105) * 2) / 180;
        z = SV.View.yz(ob.y + 40);
        break;
      case 'stump':
        anim = 'stump';
        z = SV.View.yz(ob.y + 10);
        break;
      case 'bush':
        anim = 'bush_' + (ob.bk && ob.bk !== 'red' ? ob.bk + '_' : '') + Math.max(0, Math.min(6, ob.berries | 0));
        z = SV.View.yz(ob.y + 12);
        break;
      case 'rock':
        anim = 'rock';
        sc = s * 1.1;
        z = SV.View.yz(ob.y + 14);
        break;
      case 'stick':
        anim = 'icon_stick';
        o.setAngle(((ob.a || 0) * 180) / Math.PI);
        break;
      case 'stone':
        anim = 'icon_stone';
        sc = 0.7;
        break;
      case 'grass':
        anim = 'icon_dry_grass';
        sc = 0.8;
        break;
      case 'mushroom':
        anim = ob.red ? 'mushroom_red' : 'mushroom';
        break;
      case 'herb':
        anim = 'herb';
        z = SV.View.yz(ob.y + 6);
        break;
      case 'spring':
        anim = 'spring';
        z = 9;
        break;
      case 'burrow':
        anim = 'burrow';
        sc = 0.8;
        z = 10;
        break;
      case 'item':
        anim = SV.View.icon(ob.item);
        break;
      case 'crate':
        anim = 'crate_closed';
        z = SV.View.yz(ob.y + 10);
        break;
      case 'carcass':
        anim = ob.beast ? ob.beast + '_dead' : 'carcass';
        sc = 1;
        z = 15;
        break;
      default:
        break;
    }
    if (!anim) {
      o.hide();
      return;
    }
    o.setAnimationName(anim);
    o.setScale(sc);
    o.setZOrder(z);
  }
  // ---------- the care package coming down (a parachute drawn by code over the crate sprite) ----------
  drawCrates(area, total) {
    if (!this.chute) this.chute = SV.paint(this.scene, '', 0, 0, 900000);
    const c = this.chute;
    c.clear();
    for (const ob of area.objs) {
      if (ob.t !== 'crate') continue;
      const o = this.objs[ob.id];
      if (!o) continue;
      const k = ob.fall > 0 ? ob.fall / total : 0;
      const sway = Math.sin(Date.now() / 300) * 14 * k;
      const cy = ob.y - 400 * k;
      o.setPosition(ob.x + sway, cy);
      o.setZOrder(k > 0 ? 899999 : SV.View.yz(ob.y + 10));
      if (k <= 0) continue;
      // Canopy and lines.
      const tx = ob.x + sway * 1.6;
      const ty = cy - 120;
      c.setOutlineColor('70;60;50');
      c.setOutlineOpacity(255);
      c.setOutlineSize(2);
      for (const dx of [-46, -16, 16, 46]) c.drawLineV2(tx + dx, ty + 4, ob.x + sway + dx * 0.3, cy - 14, 2);
      SV.fill(c, '236;232;220', 1);
      c.setOutlineSize(3);
      c.drawArc(tx, ty + 6, 56, 180, 360, false, 1);
      SV.fill(c, '214;96;60', 1);
      c.drawArc(tx, ty + 6, 56, 240, 300, false, 1);
    }
  }
  // ---------- rabbits (ScratchIO's rabbit) ----------
  addRabbit(r) {
    const o = SV.sprite(this.scene, '', 'rabbit_idle', r.x, r.y, SV.View.yz(r.y));
    o.lx = r.x;
    o.ly = r.y;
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
  // Side-on animals: run or stand, and face the way they are heading (the pictures face right).
  static moveAnimal(o, x, y, angle, run, idle) {
    const moved = Math.hypot(x - o.lx, y - o.ly) > 0.3;
    const want = moved ? run : idle;
    if (o.getAnimationName() !== want) o.setAnimationName(want);
    if (Math.abs(Math.cos(angle)) > 0.2) o.flipX(Math.cos(angle) < 0);
    o.setPosition(x, y);
    o.setZOrder(SV.View.yz(y + 18));
    o.lx = x;
    o.ly = y;
  }
  updateRabbits() {
    for (const r of this.area.rabbits) {
      const o = this.rabbits[r.id];
      if (!o) continue;
      // Hops along while grazing, sprints when it flees.
      SV.View.moveAnimal(o, r.x, r.y, r.angle, r.state === 'flee' ? 'rabbit_run' : 'rabbit_hop', 'rabbit_idle');
    }
  }
  // ---------- deer (ScratchIO's, CC0) ----------
  rebuildDeer() {
    for (const o of Object.values(this.deer)) o.deleteFromScene();
    this.deer = {};
    for (const d of this.area.deer || []) this.addDeer(d);
  }
  addDeer(d) {
    const o = SV.sprite(this.scene, '', 'deer_idle', d.x, d.y, SV.View.yz(d.y));
    o.lx = d.x;
    o.ly = d.y;
    this.deer[d.id] = o;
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
      if (d.state === 'bedded') {
        if (o.getAnimationName() !== 'deer_bedded') o.setAnimationName('deer_bedded');
        o.setPosition(d.x, d.y);
        o.setZOrder(SV.View.yz(d.y + 18));
      } else {
        // Walks while grazing, gallops when it flees; standing it grazes (head up when alert).
        const fleeing = d.state === 'flee' || d.state === 'wounded';
        SV.View.moveAnimal(o, d.x, d.y, d.angle, fleeing ? 'deer_run' : 'deer_walk', d.state === 'alert' ? 'deer_alert' : 'deer_idle');
      }
      o.setColor(hurt ? '255;170;170' : '255;255;255');
    }
  }
  // ---------- boars, foxes, wolves, bears ----------
  rebuildBeasts() {
    for (const o of Object.values(this.beasts || {})) o.deleteFromScene();
    this.beasts = {};
    for (const b of this.area.beasts || []) this.addBeast(b);
  }
  addBeast(b) {
    this.beasts = this.beasts || {};
    if (this.beasts[b.id]) return;
    const o = SV.sprite(this.scene, '', b.type + '_walk', b.x, b.y, SV.View.yz(b.y));
    o.lx = b.x;
    o.ly = b.y;
    this.beasts[b.id] = o;
  }
  removeBeast(b) {
    const o = (this.beasts || {})[b.id];
    if (o) o.deleteFromScene();
    if (this.beasts) delete this.beasts[b.id];
  }
  updateBeasts() {
    for (const b of this.area.beasts || []) {
      const o = this.beasts[b.id];
      if (!o) continue;
      const D = SV.data.animals[b.type] || {};
      const run = b.state === 'charge' || b.state === 'flee' || b.state === 'lunge' || b.state === 'back';
      // Standing: the boar and bear root about or watch you, the fox sniffs, a wolf howls once it arrives.
      let still = b.type + (b.type === 'wolf' ? (b.t < 3 && b.state === 'prowl' ? '_howl' : '_stand') : '_idle');
      if (b.state === 'alert') still = b.type + '_stand';
      SV.View.moveAnimal(o, b.x, b.y, b.angle, run ? b.type + '_run' : b.type + '_walk', still);
      o.setColor(b.hp < (D.Hp || 1) ? '255;170;170' : '255;255;255');
      // A charging animal shows its intent: a red tint when it comes for you.
      if (b.state === 'charge' || b.state === 'lunge') o.setColor('255;200;190');
    }
  }
  // ---------- a spear or arrow in flight ----------
  drawShot(s) {
    const v = this.shot;
    if (!s) {
      v.hide();
      return;
    }
    if (v.getAnimationName() !== s.kind) v.setAnimationName(s.kind === 'arrow' ? 'arrow' : 'spear');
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
      if (k.k === 'b') {
        // A boar: a small split hoof with dew claws behind.
        o.drawEllipse(k.x + c * 3 - s * 2.5, k.y + s * 3 + c * 2.5, 5, 3);
        o.drawEllipse(k.x + c * 3 + s * 2.5, k.y + s * 3 - c * 2.5, 5, 3);
        o.drawCircle(k.x - c * 3 - s * 4, k.y - s * 3 + c * 4, 1.6);
        o.drawCircle(k.x - c * 3 + s * 4, k.y - s * 3 - c * 4, 1.6);
        continue;
      }
      if (k.k === 'f' || k.k === 'w') {
        // Fox or wolf: a pad and four toes in a line of single prints (a wolf's are bigger).
        const z = k.k === 'w' ? 1.5 : 1;
        o.drawCircle(k.x, k.y, 3.4 * z);
        for (const [f, sd] of [[5, -2.4], [5, 2.4], [3.4, -4.6], [3.4, 4.6]]) o.drawCircle(k.x + c * f * z - s * sd * z, k.y + s * f * z + c * sd * z, 1.5 * z);
        continue;
      }
      if (k.k === 'B') {
        // A bear: a broad pad and five toes.
        o.drawEllipse(k.x - s * 0, k.y, 9, 7);
        for (let i = -2; i <= 2; i++) o.drawCircle(k.x + c * 11 - s * i * 4.2, k.y + s * 11 + c * i * 4.2, 2.4);
        continue;
      }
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
    this.strugglers = [];
    for (const t of this.area.traps) {
      if (t.kind === 'pit') {
        // Hidden under branches while set; open (broken stakes) once sprung.
        this.trapShapes.push(SV.sprite(this.scene, '', t.state === 'set' ? 'pit_covered' : 'pit_open', t.x, t.y, 12));
        continue;
      }
      const o = SV.sprite(this.scene, '', 'snare', t.x, t.y, 22);
      if (t.kind === 'deer') o.setScale(1.8);
      if (t.state === 'sprung') o.setOpacity(130);
      this.trapShapes.push(o);
      if (t.state === 'caught' && t.kind === 'deer') {
        // The snared deer pulls against the loop.
        const d = SV.sprite(this.scene, '', 'deer_alert', t.x + 30, t.y - 10, SV.View.yz(t.y + 18));
        d.flipX(true);
        this.trapShapes.push(d);
        this.strugglers.push(d);
      } else if (t.state === 'caught') this.trapShapes.push(SV.sprite(this.scene, '', 'rabbit_idle', t.x + 4, t.y - 4, 23));
    }
  }
  // ---------- camp: fire, food on the stones, rack and shelter (rebuilt only when something changes) ----------
  drawCamp() {
    const a = this.area;
    const info = (sl) => (SV.game && SV.game.cookInfo ? SV.game.cookInfo(sl).state : 'raw');
    const cook = (a.fire.cook || []).map((sl) => sl.id + ':' + info(sl));
    const smoke = SV.B().SmokeHours || 4;
    const rack = a.rack ? a.rack.items.map((sl) => sl.id + ':' + (sl.t >= smoke)) : null;
    const sig = JSON.stringify([a.fire.built, a.fire.lit, a.fire.fuel > 0, cook, rack, a.shelter]);
    if (sig === this.campSig) return;
    this.campSig = sig;
    for (const o of this.campParts) o.deleteFromScene();
    this.campParts = [];
    const put = (anim, x, y, z, sc) => {
      const o = SV.sprite(this.scene, '', anim, x, y, z);
      if (sc) o.setScale(sc);
      this.campParts.push(o);
      return o;
    };
    if (a.fire.built) {
      put(a.fire.lit || a.fire.fuel > 0 ? 'fire_pit' : 'fire_ash', a.cx, a.cy, 25, 0.75);
      if (a.fire.lit) put('flame', a.cx + 1, a.cy - 8, SV.View.yz(a.cy + 6), 1.2);
      // Food on the stones round the fire.
      (a.fire.cook || []).forEach((sl, i) => {
        const an = -Math.PI / 2 + (i - (a.fire.cook.length - 1) / 2) * 0.75;
        const st = info(sl);
        const it = SV.item(sl.id);
        const id = st === 'burnt' ? 'charred_meat' : st === 'done' ? it.Cooks || it.Boils || sl.id : sl.id;
        put(SV.View.icon(id), a.cx + Math.cos(an) * 44, a.cy + Math.sin(an) * 44, 27, 0.8);
      });
    }
    if (a.rack) {
      const rx = a.cx + 92;
      const ry = a.cy - 6;
      put('rack', rx, ry, SV.View.yz(ry + 10), 0.8);
      a.rack.items.forEach((sl, i) => {
        const done = sl.t >= smoke;
        put(SV.View.icon(done ? SV.item(sl.id).Smokes : sl.id), rx - 24 + i * 16, ry - 6, SV.View.yz(ry + 11), 0.6);
      });
    }
    if (a.shelter) put('tent', a.cx - 70, a.cy - 70, SV.View.yz(a.cy - 40), 0.8);
  }
  // ---------- player (the pack's hunter) ----------
  // weapon: null, 'spear' or 'bow'; draw: 0..1 how far the bow string is pulled
  placePlayer(p, weapon, draw) {
    const o = this.player;
    const c = Math.cos(p.facing);
    const s = Math.sin(p.facing);
    const dir = Math.abs(c) > Math.abs(s) ? (c > 0 ? 'right' : 'left') : s > 0 ? 'down' : 'up';
    const moved = this.lastP && Math.hypot(p.x - this.lastP.x, p.y - this.lastP.y) > 0.4;
    this.lastP = { x: p.x, y: p.y };
    const anim = draw > 0 ? 'hunter_attack_' + dir : (moved ? 'hunter_walk_' : 'hunter_idle_') + dir;
    if (o.getAnimationName() !== anim) o.setAnimationName(anim);
    o.setPosition(p.x, p.y);
    const z = SV.View.yz(p.y + 22);
    o.setZOrder(z);
    const w = this.weapon;
    if (!weapon) {
      w.hide();
      return;
    }
    w.hide(false);
    if (w.getAnimationName() !== weapon) w.setAnimationName(weapon);
    // Held in front, pointing where you face; the bow pulls back a little with the draw.
    const reach = weapon === 'bow' ? 22 - (draw || 0) * 6 : 14;
    w.setPosition(p.x + c * reach, p.y + s * reach + 6);
    w.setAngle((p.facing * 180) / Math.PI);
    w.setZOrder(dir === 'up' ? z - 1 : z + 1);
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
  // ---------- trees go see-through when you walk behind them ----------
  fadeTrees(px, py) {
    for (const ob of this.area.objs) {
      if (ob.t !== 'tree') continue;
      const o = this.objs[ob.id];
      if (!o) continue;
      const s = ob.size || 1;
      const near = Math.abs(px - ob.x) < 46 * s && py < ob.y + 4 && py > ob.y - 90 * s;
      o.setOpacity(near ? 120 : 255);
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
    const snow = SV.Weather.snowing();
    const want = rain >= 2 ? 160 : rain ? 80 : 0;
    if (snow !== this.wasSnow) this.drops = [];
    this.wasSnow = snow;
    while (this.drops.length < want) {
      this.drops.push(snow ? { x: Math.random() * W, y: Math.random() * H, v: 90 + Math.random() * 120, r: 2 + Math.random() * 3, ph: Math.random() * 6 } :
        { x: Math.random() * W, y: Math.random() * H, v: 1100 + Math.random() * 500, l: 22 + Math.random() * 18 });
    }
    if (this.drops.length > want) this.drops.length = want;
    if (want && snow) {
      // Snowflakes drift down (sideways in a blizzard).
      const wind = rain >= 2 ? 1.6 : 0.3;
      SV.fill(o, '250;252;255', 0.9);
      for (const d of this.drops) {
        d.ph += dt * 2;
        d.y += d.v * dt;
        d.x += (d.v * wind + Math.sin(d.ph) * 30) * dt;
        if (d.y > H || d.x > W + 20) {
          d.y = -10 - Math.random() * 40;
          d.x = Math.random() * (W + 300) - 300;
        }
        o.drawCircle(d.x, d.y, d.r);
      }
    } else if (want) {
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
    if (rain >= 2 && Math.random() < dt * 0.07) {
      this.flash = 1;
      SV.Audio.play('thunder', 0.7 + Math.random() * 0.3, 0.9 + Math.random() * 0.2);
    }
    if (this.flash > 0) {
      SV.fill(o, '235;240;255', 0.5 * this.flash);
      o.drawRectangle(0, 0, W, H);
      this.flash = Math.max(0, this.flash - dt * 4);
    }
  }
  tick(dt) {
    this.flicker += dt;
    for (const [i, d] of (this.strugglers || []).entries()) d.setAngle(Math.sin(this.flicker * 9 + i) * 12 * (Math.sin(this.flicker * 1.7 + i) > 0 ? 1 : 0.2));
    this.drawCamp();
  }
};
