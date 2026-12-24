// ===== Survive: hunting with the spear and the bow (aiming, shots in flight, butchering) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Mixed into SV.Area. Hold the action button to aim and release to shoot.
// Spear: the cone narrows while you hold; short range; it lands where it stops and you fetch it.
// Bow: hold to draw. A half-drawn arrow flies short and only wounds a deer; a full draw reaches
// far and hits hard, but hold it too long and your arm starts to shake (the cone widens again).
// Arrows can break. Only one shot is in the air at a time.
SV.Hunt = {
  // The weapon the action button uses: the chosen one if it can shoot, otherwise whatever can.
  currentWeapon() {
    const spear = SV.Run.count('spear') > 0;
    const bow = SV.Run.count('bow') > 0 && SV.Run.count('arrow') > 0;
    if (SV.run.weapon === 'bow' && bow) return 'bow';
    if (spear) return 'spear';
    if (bow) return 'bow';
    return null;
  },
  // Both weapons in the bag: the HUD shows a switch.
  toggleWeapon() {
    SV.run.weapon = this.currentWeapon() === 'bow' ? 'spear' : 'bow';
    if (SV.run.weapon === 'bow' && !SV.Run.count('arrow')) this.ui.toast('No arrows. Make some at camp (Craft).', SV.C.bad);
  },
  startAim() {
    const w = this.currentWeapon();
    if (!w || this.shot) return;
    this.aim = { t: 0, angle: SV.run.player.facing, w };
  },
  draw() {
    if (!this.aim || this.aim.w !== 'bow') return 1;
    return Math.min(1, this.aim.t / (SV.B().BowDrawSeconds || 1.1));
  },
  aimCone() {
    const B = SV.B();
    const min = Math.max(1.5, (B.AimMinCone || 4) - SV.Run.level('hunting') * (B.AimConePerLevel || 0.3) * 0.2);
    let deg;
    if (this.aim && this.aim.w === 'bow') {
      deg = SV.util.lerp(B.BowStartCone || 18, min, this.draw());
      const over = this.aim.t - (B.BowDrawSeconds || 1.1) - (B.BowSteadySeconds || 2.2);
      if (over > 0) deg += over * (B.BowShakeConePerSec || 8);
    } else {
      const t = this.aim ? Math.min(1, this.aim.t / (B.AimSeconds || 1.3)) : 0;
      deg = SV.util.lerp(B.AimStartCone || 26, min, t);
    }
    return (Math.min(40, deg * SV.Body.shake()) * Math.PI) / 180;
  },
  aimRange() {
    const B = SV.B();
    if (this.aim && this.aim.w === 'bow') return SV.util.lerp(B.BowMinRange || 240, B.BowRange || 760, this.draw());
    return B.SpearRange || 460;
  },
  aimLabel() {
    if (!this.aim) return '';
    if (this.aim.w === 'bow' && this.draw() < 1) return 'Drawing...';
    return 'Release!';
  },
  release() {
    const B = SV.B();
    const p = SV.run.player;
    const a = this.aim;
    if (!a) return;
    // A quick tap is not a shot (no wasted arrows or thrown spears by mistake).
    if (a.t < 0.15) {
      this.aim = null;
      this.view.drawAim(p, null);
      this.ui.toast(a.w === 'bow' ? 'Hold to draw the bow, release to shoot.' : 'Hold to aim, release to throw.');
      return;
    }
    const cone = this.aimCone();
    const range = this.aimRange();
    const draw = this.draw();
    this.aim = null;
    this.view.drawAim(p, null);
    const angle = a.angle + (Math.random() * 2 - 1) * cone;
    if (a.w === 'bow') {
      if (!SV.Run.count('arrow')) return;
      SV.Run.remove('arrow');
      SV.Run.use('bow');
      this.work(0.5);
      SV.Intro.note('throw');
      SV.Audio.play('bow');
      this.shot = { kind: 'arrow', x: p.x, y: p.y, angle, left: range, speed: (B.ArrowSpeed || 1500) * (0.6 + 0.4 * draw), dmg: draw >= 1 ? 2 : 1 };
    } else {
      if (!SV.Run.count('spear')) return;
      const snapped = SV.Run.use('spear', 1, true); // it flies, then lies broken
      SV.Run.remove('spear');
      this.work(1);
      SV.Intro.note('throw');
      SV.Audio.play('throw');
      this.shot = { kind: 'spear', x: p.x, y: p.y, angle, left: range, speed: B.SpearSpeed || 1000, dmg: 1, snapped };
    }
    this.view.drawShot(this.shot);
  },
  updateShot(dt) {
    const s = this.shot;
    if (!s) return;
    const a = this.area;
    const step = Math.min(s.left, s.speed * dt);
    s.x += Math.cos(s.angle) * step;
    s.y += Math.sin(s.angle) * step;
    s.left -= step;
    let land = s.left <= 0;
    const reach = s.kind === 'arrow' ? 8 : 12;
    let hitR = null;
    let hitD = null;
    let hitB = null;
    for (const r of a.rabbits) {
      if (r.state !== 'hidden' && SV.util.dist(s.x, s.y, r.x, r.y) < (SV.Animals.def().Radius || 14) + reach) hitR = r;
    }
    for (const d of a.deer || []) {
      if (SV.util.dist(s.x, s.y, d.x, d.y) < (SV.Deer.def().Radius || 26) + reach) hitD = d;
    }
    for (const b of a.beasts || []) {
      if (SV.util.dist(s.x, s.y, b.x, b.y) < (SV.Beasts.def(b.type).Radius || 24) + reach) hitB = b;
    }
    for (const o of a.objs) {
      if (o.solid && SV.util.dist(s.x, s.y, o.x, o.y) < (o.t === 'tree' ? 16 : o.r)) land = true;
    }
    if (s.x < 0 || s.y < 0 || s.x > a.size || s.y > a.size) land = true;
    this.view.drawShot(s);
    let kept = true; // the arrow or spear can be picked up again
    if (hitR || hitD || hitB) SV.Audio.play('hit');
    if (hitR) {
      const D = SV.Animals.def();
      SV.Animals.removeRabbit(a, hitR);
      this.view.removeRabbit(hitR);
      this.dropItem(D.Drop || 'raw_rabbit', hitR.x, hitR.y);
      SV.run.stats.caught++;
      this.xp('hunting', D.HuntXp || 30);
      this.ui.toast('Hit! Pick up the rabbit' + (s.kind === 'spear' && !s.snapped ? ' and your spear.' : '.'), SV.C.good);
      land = true;
    } else if (hitD) {
      const D = SV.Deer.def();
      const res = SV.Deer.hit(a, hitD, s.dmg);
      if (res === 'dead') {
        this.view.removeDeer(hitD);
        this.view.addObj(a.objs[a.objs.length - 1]);
        SV.run.stats.deer = (SV.run.stats.deer || 0) + 1;
        this.xp('hunting', D.HuntXp || 70);
        this.ui.toast('The deer is down! Butcher it with a knife.', SV.C.good);
      } else {
        this.xp('hunting', 10);
        this.ui.toast(s.dmg < 2 && s.kind === 'arrow' ? 'A weak shot: it is wounded. Follow the blood.' : 'Hit! It is wounded. Follow the blood trail.', SV.C.accent);
        // An arrow in a running deer is gone; a spear shakes loose.
        if (s.kind === 'arrow') kept = false;
      }
      land = true;
    } else if (hitB) {
      const D = SV.Beasts.def(hitB.type);
      const res = SV.Beasts.hit(a, hitB, s.dmg);
      if (res === 'dead') {
        this.view.removeBeast(hitB);
        this.view.addObj(a.objs[a.objs.length - 1]);
        SV.run.stats.beasts = (SV.run.stats.beasts || 0) + 1;
        this.xp('hunting', D.HuntXp || 50);
        this.ui.toast('The ' + D.Name.toLowerCase() + ' is down!' + (D.Kind === 'pack' ? ' The rest of the pack runs.' : ''), SV.C.good);
      } else {
        this.xp('hunting', 10);
        const what = { pack: 'Yelping, the wolves scatter into the dark.', charger: hitB.state === 'flee' ? 'Hit! It runs, badly hurt.' : 'Hit! It turns on you... get out of the way!', shy: 'Hit! It is away.' };
        this.ui.toast(what[D.Kind] || 'Hit!', D.Kind === 'charger' && hitB.state === 'charge' ? SV.C.bad : SV.C.accent);
        if (s.kind === 'arrow') kept = false;
      }
      land = true;
    }
    if (land) {
      this.shot = null;
      this.view.drawShot(null);
      if (s.kind === 'arrow' && kept && Math.random() < (SV.B().ArrowBreak || 0.25)) {
        kept = false;
        this.ui.toast('The arrow broke.');
      }
      if (s.snapped) {
        kept = false;
        this.ui.toast('Your spear snapped. Make a new one at camp (Craft).', SV.C.bad);
      }
      if (kept) this.dropItem(s.kind === 'arrow' ? 'arrow' : 'spear', s.x, s.y);
      if (!hitR && !hitD && !hitB) this.ui.toast(s.kind === 'arrow' ? (kept ? 'Missed. Fetch your arrow.' : 'Missed.') : s.snapped ? 'Missed.' : 'Missed. Go and get your spear.');
    }
  },
  butcher(o) {
    if (!SV.Run.hasFlag('Knife')) {
      this.ui.toast('You need a knife to butcher it. (Craft a stone knife from 2 stones.)', SV.C.bad);
      return;
    }
    SV.Run.useFlag('Knife', (SV.B().Wear || {}).KnifeButcher || 2);
    const D = o.beast ? SV.Beasts.def(o.beast) : SV.Deer.def();
    const got = [];
    const meat = o.beast ? o.meat || 0 : o.meat || D.DropQty || 3;
    if (D.Drop && meat) {
      SV.Run.add(D.Drop, meat);
      got.push('+' + meat + ' ' + SV.item(D.Drop).Name.toLowerCase());
    }
    if (D.Hide) {
      SV.Run.add(D.Hide);
      got.push('+1 ' + SV.item(D.Hide).Name.toLowerCase());
    }
    this.removeObj(o);
    this.work(D.Kind === 'shy' ? 2 : 4);
    SV.Run.advance(o.beast === 'bear' ? 1 : 0.5);
    this.xp('hunting', D.ButcherXp || 15);
    const w = SV.Run.weight();
    this.ui.toast(got.join(', ') + ' (' + SV.util.kg(w) + ' kg carried)', SV.C.good);
    if (w > SV.Run.carryLimit()) this.ui.toast('Heavy! Too much to carry fast. Cook, smoke or drop some.', SV.C.bad);
  },
  beastEvents() {
    const near = (b) => SV.util.dist(b.x, b.y, SV.run.player.x, SV.run.player.y) < 700;
    return {
      spawn: (b) => this.view.addBeast(b),
      leave: (b) => this.view.removeBeast(b),
      howl: () => {
        SV.Audio.play('wolf_howl', 0.9);
        this.ui.toast('Wolves howl somewhere close. Get back to your fire!', SV.C.bad);
      },
      alert: (b) => SV.Audio.playAt(b.type === 'bear' ? 'bear_growl' : 'boar_grunt', b.x, b.y),
      charge: (b) => SV.Audio.playAt(b.type === 'bear' ? 'bear_roar' : 'boar_squeal', b.x, b.y),
      lunge: (b) => SV.Audio.playAt('wolf_growl', b.x, b.y, 0.8),
      flee: (b) => SV.Audio.playAt('flap', b.x, b.y, 0.6),
      bite: (b, n) => {
        SV.Audio.play('hurt');
        SV.Audio.play({ wolf: 'wolf_snarl', boar: 'boar_grunt', bear: 'bear_roar' }[b.type] || 'hurt', 0.9);
        SV.Body.wound(n, b.type);
        this.shake = 0.35;
        const say = { wolf: 'A wolf bites you!', boar: 'The boar slams into you!', bear: 'The bear swipes you!' };
        this.ui.toast((say[b.type] || 'You are hurt!') + ' Health -' + n, SV.C.bad);
      },
      pit: (trap, b) => {
        this.view.removeBeast(b);
        this.view.drawTraps();
        const c = this.area.objs[this.area.objs.length - 1];
        if (c && c.t === 'carcass') this.view.addObj(c);
        this.xp('trapping', SV.B().DeerTrapXp || 60);
        this.ui.toast(near(trap) ? 'The ' + SV.Beasts.def(b.type).Name.toLowerCase() + ' crashed into your pit!' : 'A crash of branches, then silence...', SV.C.good);
      },
    };
  },
  deerEvents() {
    const near = (t) => SV.util.dist(t.x, t.y, SV.run.player.x, SV.run.player.y) < 700;
    return {
      flee: (d) => SV.Audio.playAt('flap', d.x, d.y, 0.7),
      bed: () => {},
      snared: (trap, d) => {
        this.view.removeDeer(d);
        this.view.drawTraps();
        this.ui.toast(near(trap) ? 'The deer snare snaps tight round a leg!' : 'Far off, something thrashes in the brush...', SV.C.good);
        if (near(trap)) this.ui.toast('Finish it with a knife before it tears free.', SV.C.accent);
      },
      pit: (trap, d) => {
        this.view.removeDeer(d);
        this.view.drawTraps();
        const c = this.area.objs[this.area.objs.length - 1];
        if (c && c.t === 'carcass') this.view.addObj(c);
        this.xp('trapping', SV.B().DeerTrapXp || 60);
        this.ui.toast(near(trap) ? 'Crash! The deer went straight into your pit.' : 'A crash of branches, then silence...', SV.C.good);
      },
      sprung: (trap) => {
        this.view.drawTraps();
        if (near(trap)) this.ui.toast('The deer kicked free of the snare loop and bolted.', SV.C.bad);
      },
      escaped: (trap) => {
        this.view.drawTraps();
        if (near(trap)) this.ui.toast('The deer tore the snare loose and is gone!', SV.C.bad);
      },
    };
  },
};
