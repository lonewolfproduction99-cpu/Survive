// ===== Survive: fishing (cast, strike when the float dips, reel in without snapping the line) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Mixed into SV.Area (src/11_area.js). Needs a fishing rod (an item with Rod). Each stretch of water
// holds a few fish (area.fish, from Maps[].Fish); they come back slowly (Balance.FishRegrowHours).
// States: idle (cast) -> wait (the float bobs) -> bite (it dips: strike now!) -> reel -> idle.
// Striking early scares the fish; too late and it steals the bait. Reeling: every tap pulls the fish
// closer but tightens the line; the fish surges now and then; the line snaps at full tension.
SV.Fishing = {
  openFish() {
    const box = this.openPanel('fish', 'Fishing', 1000);
    const lvl = SV.Run.level('fishing');
    this.fish = { state: 'idle', t: 0, box, bob: 0, prog: 0, tension: 0, surge: 1 };
    const t = this.ui.text('Cast, watch the float, and strike the moment it dips. Then reel in, but not so hard that the line snaps.',
      box.x, box.y, 24, SV.C.text, 'panel', 110, { w: box.w, wrap: true });
    const wy = box.y + t.getHeight() + 20;
    const c = SV.Run.map().CreekColors || {};
    this.ui.rect(box.x, wy, box.w, 300, c.Water || '113;221;238', 1, 'panel', 104, 16);
    this.ui.rect(box.x + 40, wy + 90, box.w - 80, 150, c.Deep || '121;184;206', 0.6, 'panel', 105, 60);
    this.fishWater = { x: box.x, y: wy, w: box.w, h: 300 };
    this.fishFloat = SV.paint(this.scene, 'UI', 0, 0, 107);
    this.ui.add(this.fishFloat, 'panel');
    this.fishStatus = this.ui.text('', box.x, wy + 316, 28, SV.C.accent, 'panel', 110, { w: box.w, align: 'center' });
    // Reel bars: how close the fish is, and how tight the line is.
    const by = wy + 370;
    this.ui.text('Fish', box.x, by, 22, SV.C.quiet, 'panel', 110);
    this.ui.text('Line', box.x, by + 46, 22, SV.C.quiet, 'panel', 110);
    this.ui.rect(box.x + 70, by, box.w - 70, 30, '0;0;0', 0.6, 'panel', 105, 8);
    this.ui.rect(box.x + 70, by + 46, box.w - 70, 30, '0;0;0', 0.6, 'panel', 105, 8);
    const bar = (y, col) => {
      const o = SV.paint(this.scene, 'UI', box.x + 73, y + 3, 106, (g) => {
        SV.fill(g, col, 1);
        g.drawRectangle(0, 0, 100, 24);
      });
      this.ui.add(o, 'panel');
      return o;
    };
    this.fishProg = bar(by, '120;190;90');
    this.fishLine = bar(by + 46, '230;90;60');
    this.fishBtnY = by + 100;
    // The big button fills the room down to the level line (less on short screens).
    this.fishBtnH = SV.util.clamp(box.bottom - 136 - this.fishBtnY, 90, 170);
    this.ui.button('fish:stop', 'Stop fishing', box.x + box.w / 2 - 130, box.bottom - 86, 260, 80, () => this.stopFish(), 'panel', 110, { size: 26 });
    this.fishInfo = this.ui.text((this.area.fish > 0 ? '' : 'This water looks fished out. ') + 'Fishing level ' + lvl, box.x, box.bottom - 130, 22, SV.C.quiet, 'panel', 110,
      { w: box.w, align: 'center' });
    this.fishButton('Cast', () => this.cast());
    this.updateFish(0);
  },
  // The big button: Cast, Strike! or Reel! (rebuilt when its job changes).
  fishButton(label, fn) {
    if (this.fishBtnLabel === label) return;
    this.fishBtnLabel = label;
    this.ui.clear('fishbtn');
    const b = this.fish.box;
    this.ui.button('fish:tap', label, b.x + b.w / 2 - 170, this.fishBtnY, 340, this.fishBtnH || 170, fn, 'fishbtn', 112,
      { size: 46, color: label === 'Cast' ? '60;90;110' : '130;80;36' });
  },
  stopFish() {
    this.closePanel(); // also clears the fishing button (SV.Panels.closePanel)
  },
  cast() {
    SV.Audio.play('cast');
    const B = SV.B();
    const f = this.fish;
    if (!f || f.state !== 'idle') return;
    this.work(0.5);
    if (SV.Run.useFlag('Rod') && !SV.Run.hasFlag('Rod')) {
      this.stopFish();
      return;
    }
    for (const m of this.passTime(B.FishCastHours || 0.2)) this.ui.toast(m, SV.C.bad);
    if (SV.Body.dead()) {
      this.stopFish();
      this.die();
      return;
    }
    if (!this.fish) return;
    // No fish left here: the float never dips (you are told after a while).
    f.state = 'wait';
    f.t = this.area.fish > 0 ? (B.FishBiteMin || 2) + Math.random() * ((B.FishBiteMax || 7) - (B.FishBiteMin || 2)) : 12;
    this.fishButton('Strike!', () => this.strike());
  },
  biteWindow() {
    const B = SV.B();
    return (B.FishBiteWindow || 0.75) + SV.Run.level('fishing') * (B.FishBitePerLevel || 0.015) + SV.Run.perk('BiteBonus', 0);
  },
  strike() {
    const f = this.fish;
    if (!f) return;
    if (f.state === 'wait') {
      f.state = 'idle';
      this.xp('fishing', 1);
      this.fishSay('Too early! The fish darted away.', SV.C.bad);
    } else if (f.state === 'bite') {
      f.state = 'reel';
      f.prog = 30;
      f.tension = 30;
      f.surge = 0.8 + Math.random();
      this.fishSay('Hooked! Reel it in.', SV.C.good);
      this.fishButton('Reel!', () => this.reel());
    }
  },
  reel() {
    const B = SV.B();
    const f = this.fish;
    if (!f || f.state !== 'reel') return;
    f.prog += (B.FishReelPerTap || 9) + SV.Run.level('fishing') * (B.FishReelPerLevel || 0.25);
    f.tension += B.FishTensionPerTap || 17;
    this.work(0.1);
  },
  fishSay(msg, col) {
    this.fishMsg = [msg, col || SV.C.accent];
    if (this.fish && this.fish.state === 'idle') this.fishButton('Cast', () => this.cast());
  },
  landFish() {
    SV.Audio.play('splash');
    const B = SV.B();
    const f = this.fish;
    f.state = 'idle';
    const n = 1 + (Math.random() < (B.FishDouble || 0.1) + SV.Run.perk('FishBonus', 0) + SV.Run.level('fishing') * 0.005 ? 1 : 0);
    SV.Run.add('raw_fish', n);
    this.area.fish = Math.max(0, this.area.fish - 1);
    SV.run.stats.fish = (SV.run.stats.fish || 0) + n;
    this.xp('fishing', 25);
    SV.Input.hold(500); // fingers still tapping Reel!
    this.fishSay(n > 1 ? 'Two fish on one line! +2 raw fish' : 'Got it! +1 raw fish', SV.C.good);
    this.ui.toast(n > 1 ? 'Two fish!' : 'A fish!', SV.C.good);
  },
  updateFish(dt) {
    const B = SV.B();
    const f = this.fish;
    if (!f || this.panel !== 'fish') return;
    f.bob += dt;
    if (f.state === 'wait') {
      f.t -= dt;
      if (f.t <= 0) {
        if (this.area.fish > 0) {
          f.state = 'bite';
          f.t = this.biteWindow();
        } else {
          f.state = 'idle';
          this.fishSay('Nothing is biting. Try again later, or somewhere new.', SV.C.bad);
        }
      }
    } else if (f.state === 'bite') {
      f.t -= dt;
      if (f.t <= 0) {
        f.state = 'idle';
        this.fishSay('Too slow: it stole the bait.', SV.C.bad);
      }
    } else if (f.state === 'reel') {
      f.tension = Math.max(0, f.tension - (B.FishTensionDecay || 45) * dt);
      f.prog -= (B.FishEscapePerSec || 7) * dt;
      f.surge -= dt;
      if (f.surge <= 0) {
        // The fish pulls: the line jerks tight and it gains a little.
        f.tension += 22 + Math.random() * 14;
        f.prog -= 5;
        f.surge = 0.7 + Math.random() * 1.2;
      }
      if (f.tension >= 100) {
        f.state = 'idle';
        SV.Input.hold(500);
        this.fishSay('Snap! The line broke and the fish is gone. You tie a new hook.', SV.C.bad);
      } else if (f.prog <= 0) {
        f.state = 'idle';
        SV.Input.hold(500);
        this.fishSay('It slipped the hook.', SV.C.bad);
      } else if (f.prog >= 100) {
        this.landFish();
      }
    }
    if (!this.fish) return;
    // Status line.
    const say = { idle: this.fishMsg ? this.fishMsg[0] : 'Tap Cast to throw your line.', wait: 'Watch the float...', bite: 'It dips! Strike!', reel: 'Reel it in!' }[f.state];
    const col = f.state === 'bite' ? SV.C.bad : f.state === 'idle' && this.fishMsg ? this.fishMsg[1] : SV.C.accent;
    this.fishStatus.setText(say);
    this.fishStatus.setColor(col);
    this.fishStatus.setX(f.box.x + (f.box.w - this.fishStatus.getWidth()) / 2);
    if (f.state !== 'idle') this.fishMsg = null;
    // The float: bobs while waiting, dips under on a bite, pulled about while reeling.
    const w = this.fishWater;
    const o = this.fishFloat;
    o.clear();
    if (f.state !== 'idle') {
      let x = w.x + w.w / 2;
      let y = w.y + w.h / 2 + Math.sin(f.bob * 2.4) * 4;
      let dip = 0;
      if (f.state === 'bite') dip = 14 + Math.sin(f.bob * 30) * 4;
      if (f.state === 'reel') {
        x += Math.sin(f.bob * 3.1) * (w.w * 0.3) * (1 - f.prog / 110);
        y = w.y + w.h * 0.85 - (w.h * 0.6) * (f.prog / 100);
      }
      SV.fill(o, '255;255;255', 0.5);
      o.drawCircle(x, y + 12, 26 + Math.sin(f.bob * 4) * 3);
      SV.fill(o, '230;50;40', 1);
      o.drawCircle(x, y - 6 + dip, 12);
      SV.fill(o, '250;250;245', 1);
      o.drawCircle(x, y + 8 + dip, 10);
      if (f.state === 'bite') {
        o.setOutlineColor('255;255;255');
        o.setOutlineOpacity(220);
        o.setOutlineSize(3);
        o.setFillOpacity(0);
        o.drawCircle(x, y + 10, 40 + Math.sin(f.bob * 20) * 6);
        o.setOutlineSize(0);
      }
    }
    const len = (f.box.w - 76) / 100;
    this.fishProg.setScaleX(Math.max(0.001, (f.state === 'reel' ? SV.util.clamp(f.prog, 0, 100) : 0) * len / 100));
    this.fishLine.setScaleX(Math.max(0.001, (f.state === 'reel' ? SV.util.clamp(f.tension, 0, 100) : 0) * len / 100));
    if (f.state === 'idle') this.fishButton('Cast', () => this.cast());
  },
};
