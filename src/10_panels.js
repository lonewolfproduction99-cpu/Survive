// ===== Survive: panels of the Area scene (camp, bag, crafting, skills, fire lighting, travel, end) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Mixed into SV.Area (src/11_area.js). Only one panel is open at a time (this.panel).
SV.Panels = {
  closePanel() {
    this.ui.clear('panel');
    this.ui.clear('fishbtn');
    this.fish = null;
    this.fishBtnLabel = null;
    this.panel = null;
  },
  // A panel box filling most of the screen; returns {x, y (content top), w, bottom}.
  openPanel(name, title, h) {
    this.closePanel();
    this.panel = name;
    const W = this.ui.W();
    const H = this.ui.H();
    this.ui.blocker('panel', 100, 0.45);
    const w = Math.min(680, W - 32);
    const x = (W - w) / 2;
    h = Math.min(h || H - 220, H - 200);
    const y = Math.max(300, (H - h) / 2 + 60);
    h = Math.min(h, H - y - 20);
    const top = this.ui.panel('panel', title, x, y, w, h, 101);
    return { x: x + 20, y: top, w: w - 40, bottom: y + h - 20, px: x, pw: w };
  },
  // Buttons in a two-column grid. items: [{tag, label, sub, onTap, disabled, color}]
  grid(box, items, y, rowH, size) {
    rowH = rowH || 100;
    const gap = 12;
    const cw = (box.w - gap) / 2;
    items.forEach((it, i) => {
      const cx = box.x + (i % 2) * (cw + gap);
      const cy = y + Math.floor(i / 2) * (rowH + gap);
      this.ui.button(it.tag, it.label, cx, cy, cw, rowH, it.onTap, 'panel', 110,
        { size: size || 26, sub: it.sub, disabled: it.disabled, color: it.color });
    });
    return y + Math.ceil(items.length / 2) * (rowH + gap);
  },
  needsText(needs) {
    return Object.entries(needs || {}).map(([id, n]) => SV.Run.count(id) + '/' + n + ' ' + SV.item(id).Name.toLowerCase()).join(', ');
  },
  shelterNeeds() {
    const base = (SV.data.camp.Shelter || {}).Needs || {};
    const off = SV.Run.perk('ShelterDiscount', 0);
    const out = {};
    for (const [k, v] of Object.entries(base)) out[k] = Math.max(1, Math.round(v * (1 - off)));
    return out;
  },
  // ---------- camp ----------
  cycleSound() {
    const S = SV.Audio.settings();
    if (S.sound && S.music) SV.Audio.toggle('music');
    else if (S.sound) SV.Audio.toggle('sound');
    else {
      SV.Audio.toggle('sound');
      if (!S.music) SV.Audio.toggle('music');
    }
    this.openCamp();
  },
  openCamp() {
    const a = this.area;
    const C = SV.data.camp;
    const B = SV.B();
    const box = this.openPanel('camp', 'Camp', 860);
    const fire = a.fire;
    const items = [];
    if (!fire.built) {
      const n = (C.Fire || {}).Needs || {};
      items.push({ tag: 'camp:buildfire', label: 'Build fire pit', sub: this.needsText(n), disabled: !SV.Run.has(n), onTap: () => this.buildFire() });
    } else if (!fire.lit) {
      const m = SV.Run.count('matches');
      const ways = this.fireWays();
      const how = ways.length > 1 ? 'Choose how' : !ways.length ? 'Craft a bow drill' : ways[0].id === 'match' ? 'Use a match (' + m + ' left)' : ways[0].label;
      items.push({ tag: 'camp:light', label: 'Light fire', sub: how, onTap: () => this.lightFire(), color: '110;70;34', disabled: !ways.length });
    } else {
      items.push({ tag: 'camp:addstick', label: 'Add a stick', sub: 'Burns ' + (Math.round(fire.fuel * 10) / 10) + ' h · have ' + SV.Run.count('stick'),
        disabled: !SV.Run.count('stick') || fire.fuel >= (B.FireMaxHours || 10), onTap: () => this.addFuel('stick') });
    }
    if (fire.lit && SV.Run.count('log')) {
      items.push({ tag: 'camp:addlog', label: 'Add a log', sub: '+' + (B.FireLogHours || 4) + ' h · have ' + SV.Run.count('log'),
        disabled: fire.fuel >= (B.FireMaxHours || 10), onTap: () => this.addFuel('log') });
    }
    if (!a.shelter) {
      const n = this.shelterNeeds();
      items.push({ tag: 'camp:shelter', label: 'Build lean-to', sub: this.needsText(n), disabled: !SV.Run.has(n), onTap: () => this.buildShelter() });
    }
    items.push({ tag: 'camp:cook', label: 'Cooking fire', sub: fire.built ? this.cookNote() : 'Build a fire pit first',
      disabled: !fire.built, onTap: () => this.openCook(), color: fire.cook.some((s) => this.cookInfo(s).state !== 'raw') ? '110;70;34' : null });
    const rackDone = a.rack && a.rack.items.filter((s) => s.t >= (B.SmokeHours || 4)).length;
    items.push({ tag: 'camp:rack', label: 'Smoking rack', sub: !a.rack ? 'Light food for travel' : rackDone ? rackDone + ' ready' : a.rack.items.length + ' / ' + (B.SmokeSlots || 4) + ' hanging',
      disabled: !fire.built, onTap: () => this.openRack() });
    items.push({ tag: 'camp:craft', label: 'Craft / Bag', sub: 'Make things, eat, drink', onTap: () => this.openCraft() });
    items.push({ tag: 'camp:rest', label: 'Rest', sub: 'Choose how long', onTap: () => this.openRest() });
    const canSleep = SV.run.hour >= (C.SleepFromHour || 19) || SV.run.hour < (C.SleepUntilHour || 7) || SV.run.player.energy < 40;
    items.push({ tag: 'camp:sleep', label: 'Sleep', sub: !canSleep ? 'At night or when tired' : fire.cook.length ? 'Your food will burn!' : SV.Weather.raining() && !a.shelter ? 'You will get soaked' : 'Until morning', disabled: !canSleep,
      onTap: () => this.sleep(null, true) });
    items.push({ tag: 'camp:skills', label: 'Skills', sub: 'Your levels', onTap: () => this.openSkills() });
    if (!SV.Intro.canTravel()) items.push({ tag: 'camp:travel', label: 'Travel on', sub: 'Later in the intro', disabled: true });
    else items.push({ tag: 'camp:travel', label: 'Travel on', sub: SV.Travel.knownText(), onTap: () => this.openTravel(), color: '60;80;100' });
    // Sound: all on -> music off -> all off -> all on (the same switches as on the title screen).
    const S = SV.Audio.settings();
    items.push({ tag: 'camp:sound', label: 'Sound: ' + (S.sound ? (S.music ? 'On' : 'No music') : 'Off'),
      sub: S.sound ? (S.music ? 'Tap: music off' : 'Tap: all off') : 'Tap: sound and music on', onTap: () => this.cycleSound() });
    const care = this.careState();
    if (care) items.push({ tag: 'camp:care', label: 'Care package', sub: care.sub, disabled: !care.can, onTap: () => this.callCare(), color: care.can ? '96;70;110' : null });
    items.push({ tag: 'camp:menu', label: 'Save & quit', sub: this.quitNote(), onTap: () => this.quit() });
    let y = this.grid(box, items, box.y, items.length > 12 ? 80 : items.length > 10 ? 88 : 96);
    this.ui.button('camp:forage', 'Forage', box.x, Math.min(box.bottom - 100, y + 6), box.w, 100, () => this.closePanel(), 'panel', 110,
      { size: 36, color: '90;110;50', sub: 'Leave camp to gather and hunt' });
  },
  quitNote() {
    return 'Continue from here';
  },
  quit() {
    if (SV.run.tutorial) {
      SV.Intro.skip(this);
      return;
    }
    const s = SV.Run.difficulty().Save;
    if (s !== 'sleep') SV.Run.save(); // a checkpoint too, when in fair shape
    SV.Run.saveResume();
    this.leaving = true;
    SV.Platform.interstitial('menu');
    this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Menu');
  },
  buildFire() {
    const C = SV.data.camp.Fire || {};
    if (!SV.Run.has(C.Needs)) return;
    SV.Run.spend(C.Needs);
    this.area.fire.built = true;
    this.work(2);
    this.view.drawCamp();
    this.ui.toast('Fire pit ready. Now light it.', SV.C.good);
    this.openCamp();
  },
  // The ways you can light a fire now: flint and steel, a match, the bow drill.
  fireWays() {
    const ways = [];
    const pct = (id) => {
      const l = SV.Run.wearLeft(id);
      return l !== null && l < 1 ? ' · ' + Math.round(l * 100) + '% left' : '';
    };
    const steel = SV.Run.toolFor('FireSteel');
    if (steel) ways.push({ id: 'steel', label: 'Flint and steel', sub: 'Sparks every time' + pct(steel) });
    const m = SV.Run.count('matches');
    if (m) ways.push({ id: 'match', label: 'Match', sub: m + ' left' });
    const drill = SV.Run.toolFor('FireDrill');
    if (drill) ways.push({ id: 'drill', label: 'Bow drill', sub: 'Hard work, may fail' + pct(drill) });
    return ways;
  },
  // how: 'steel', 'match' or 'drill'. Without it: the only way there is, or a choice when there are several.
  lightFire(how) {
    const ways = this.fireWays();
    if (!how) {
      if (ways.length > 1) {
        this.openLight();
        return;
      }
      how = ways.length ? ways[0].id : null;
    }
    const back = () => (this.panel === 'cook' ? this.openCook() : this.openCamp());
    if (how === 'steel' && SV.Run.hasFlag('FireSteel')) {
      // Flint and steel: sparks every time, but they struggle in the rain like a match.
      this.work(0.5);
      SV.Run.useFlag('FireSteel');
      if (SV.Weather.wetFire(this.area) && Math.random() < (SV.Weather.W().MatchFailRain || 0.5)) {
        this.ui.toast('Sparks hiss out on the wet tinder. Try again, or build a lean-to.', SV.C.bad);
        back();
        return;
      }
      this.fireLit('steel');
      return;
    }
    if (how === 'match' && SV.Run.count('matches')) {
      SV.Run.remove('matches');
      if (SV.Weather.wetFire(this.area) && Math.random() < (SV.Weather.W().MatchFailRain || 0.5)) {
        this.ui.toast('The match fizzles out in the rain. A lean-to would keep it dry.', SV.C.bad);
        back();
        return;
      }
      this.fireLit(true);
      return;
    }
    if (how === 'drill' && SV.Run.hasFlag('FireDrill')) {
      this.openFirePlow();
      return;
    }
    this.ui.toast('No matches: craft a bow drill (2 sticks, 1 cordage) to make fire by friction.', SV.C.bad);
  },
  // Pick how to light it.
  openLight() {
    const from = this.panel;
    const box = this.openPanel('light', 'Light the fire', 640);
    let y = box.y;
    const t = this.ui.text('How do you want to light it?' + (SV.Weather.wetFire(this.area) ? ' The rain makes every way harder.' : ''), box.x, y, 24, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    y += t.getHeight() + 16;
    for (const w of this.fireWays()) {
      this.ui.button('light:' + w.id, w.label, box.x, y, box.w, 100, () => this.lightFire(w.id), 'panel', 110, { size: 30, sub: w.sub, color: '110;70;34' });
      y += 112;
    }
    this.ui.button('light:back', 'Back', box.x, box.bottom - 90, box.w, 84, () => (from === 'cook' ? this.openCook() : this.openCamp()), 'panel', 110, { size: 28 });
  },
  fireLit(match) {
    SV.Audio.play('ignite');
    const B = SV.B();
    const f = this.area.fire;
    f.lit = true;
    f.fuel = Math.max(f.fuel, (B.FireStickHours || 0.75) * 3);
    this.xp('firecraft', (SV.data.camp.Fire || {}).Xp || 20);
    this.ui.toast(match === 'steel' ? 'A shower of sparks, and the tinder catches. Your fire is burning.' : match ? 'The match catches. Your fire is burning.' :
      'Smoke, then a flame! Your fire is burning.', SV.C.good);
    this.view.drawCamp();
    this.openCamp();
  },
  addFuel(id) {
    const B = SV.B();
    if (!SV.Run.count(id)) return;
    SV.Run.remove(id);
    const f = this.area.fire;
    f.fuel = Math.min(B.FireMaxHours || 10, f.fuel + (id === 'log' ? B.FireLogHours || 4 : B.FireStickHours || 0.75));
    this.openCamp();
  },
  buildShelter() {
    const n = this.shelterNeeds();
    if (!SV.Run.has(n)) return;
    SV.Run.spend(n);
    this.area.shelter = true;
    this.work(6);
    this.xp('building', (SV.data.camp.Shelter || {}).Xp || 40);
    this.view.drawCamp();
    this.ui.toast('Your lean-to keeps off the wind and rain (+' + (SV.B().ShelterWarmth || 7) + '°C in camp).', SV.C.good);
    this.openCamp();
  },
  // ---------- bow drill: saw fast enough to make an ember (the panel keeps its old name, fireplow) ----------
  openFirePlow() {
    const B = SV.B();
    const box = this.openPanel('fireplow', 'Bow drill', 700);
    this.plow = { heat: 0, time: B.FirePlowSeconds || 12, box };
    this.ui.text('Tap Saw! as fast as you can. Keep the heat up until the ember glows, then hope it catches.' + (SV.Weather.wetFire(this.area) ? ' The rain makes it harder.' : ''), box.x, box.y, 26, SV.C.text, 'panel', 110,
      { w: box.w, wrap: true });
    this.ui.rect(box.x, box.y + 110, box.w, 50, '0;0;0', 0.6, 'panel', 105, 10);
    this.plowFill = SV.paint(this.scene, 'UI', box.x + 4, box.y + 114, 106, (o) => {
      SV.fill(o, '240;120;40', 1);
      o.drawRectangle(0, 0, 100, 42);
    });
    this.ui.add(this.plowFill, 'panel');
    this.plowText = this.ui.text('', box.x, box.y + 180, 26, SV.C.quiet, 'panel', 110);
    this.ui.button('plow:rub', 'Saw!', box.x + box.w / 2 - 150, box.y + 240, 300, 200, () => this.rub(), 'panel', 110,
      { size: 48, color: '130;80;36' });
    this.ui.button('plow:stop', 'Give up', box.x + box.w / 2 - 110, box.y + 470, 220, 80, () => this.openCamp(), 'panel', 110, { size: 26 });
    this.updatePlow(0);
  },
  rub() {
    const B = SV.B();
    if (!this.plow) return;
    this.plow.heat += ((B.FirePlowHeatPerTap || 7) + SV.Run.level('firecraft') * (B.FirePlowHeatPerLevel || 0.35)) *
      (SV.Weather.wetFire(this.area) ? SV.Weather.W().PlowRain || 0.7 : 1);
    this.work(0.25);
  },
  updatePlow(dt) {
    const B = SV.B();
    const pl = this.plow;
    if (!pl || this.panel !== 'fireplow') return;
    pl.time -= dt;
    pl.heat = Math.max(0, pl.heat - (B.FirePlowCoolPerSec || 22) * dt * (SV.run.player.energy < 20 ? 1.4 : 1));
    this.plowFill.setScaleX(Math.max(0.001, (Math.min(100, pl.heat) / 100) * ((pl.box.w - 8) / 100)));
    this.plowText.setText('Heat ' + Math.round(Math.min(100, pl.heat)) + '%   ·   ' + Math.max(0, Math.ceil(pl.time)) + ' s');
    if (pl.heat >= 100 || pl.time <= 0) SV.Input.hold(700); // fingers still tapping Saw!
    if (pl.heat >= 100) {
      this.plow = null;
      // The ember glows; it may still not catch the tinder (less often with skill, more in the rain).
      const F = B.DrillFail || {};
      let fail = Math.max(F.Min || 0.1, (F.Base || 0.4) - SV.Run.level('firecraft') * (F.PerLevel || 0.015));
      if (SV.Weather.wetFire(this.area)) fail += F.Rain || 0.15;
      if (SV.testDrill !== undefined) fail = SV.testDrill; // play-tests
      SV.Run.useFlag('FireDrill');
      if (Math.random() < fail) {
        this.xp('firecraft', 6);
        this.ui.toast('The ember glowed, then died in the tinder. Try again.', SV.C.bad);
        this.openCamp();
        return;
      }
      this.fireLit(false);
    } else if (pl.time <= 0) {
      this.plow = null;
      this.xp('firecraft', 4);
      this.ui.toast('The ember died. Rest a moment and try again.', SV.C.bad);
      this.openCamp();
    }
  },
  // ---------- resting: choose how long (Balance.RestHours) ----------
  openRest() {
    const R = SV.B().RestHours || {};
    const step = R.Step || 0.5;
    this.restHours = SV.util.clamp(this.restHours || R.Default || 1, R.Min || 0.5, R.Max || 4);
    const box = this.openPanel('rest', 'Rest', 640);
    const per = SV.B().RestEnergyPerHour || 8;
    let y = box.y;
    const t = this.ui.text('Sit by the fire and get your strength back. Time passes: you still get hungry and thirsty.', box.x, y, 24, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    y += t.getHeight() + 24;
    const h = this.restHours;
    const fmt = (x) => (x >= 1 ? x + ' h' : Math.round(x * 60) + ' min');
    this.ui.button('rest:minus', '-', box.x, y, 120, 110, () => { this.restHours = h - step; this.openRest(); }, 'panel', 110, { size: 48, disabled: h <= (R.Min || 0.5) });
    this.ui.button('rest:plus', '+', box.x + box.w - 120, y, 120, 110, () => { this.restHours = h + step; this.openRest(); }, 'panel', 110, { size: 48, disabled: h >= (R.Max || 4) });
    this.ui.text(fmt(h), box.x + 130, y + 14, 44, SV.C.text, 'panel', 110, { w: box.w - 260, align: 'center' });
    const gain = Math.round(per * h);
    const p = SV.run.player;
    this.ui.text('Energy +' + gain + ' (now ' + Math.round(p.energy) + '%)', box.x + 130, y + 70, 22, SV.C.quiet, 'panel', 110, { w: box.w - 260, align: 'center' });
    y += 140;
    this.ui.button('rest:go', 'Rest ' + fmt(h), box.x, y, box.w, 100, () => this.sleep(h, false), 'panel', 110, { size: 32, color: '90;110;50', disabled: p.energy >= 100 });
    this.ui.button('rest:back', 'Back to camp', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 28 });
  },
  // Tabs at the top of the craft and bag panels (in camp): switch between them.
  craftBagTabs(box, on) {
    const w = (box.w - 12) / 2;
    const tab = (tag, label, x, active, fn) => this.ui.button(tag, label, x, box.y, w, 64, fn, 'panel', 110,
      { size: 26, color: active ? '90;110;50' : SV.C.panel2, outline: active ? SV.C.accent : null });
    tab('tab:craft', 'Craft', box.x, on === 'craft', () => this.openCraft());
    tab('tab:bag', 'Bag', box.x + w + 12, on === 'bag', () => this.openBag(0));
    return box.y + 78;
  },
  // ---------- crafting ----------
  // Some recipes need a tool (a knife) and take time; a profession perk can skip the level.
  recipeState(r) {
    const known = SV.Run.level(r.Skill) >= (r.Level || 1) || (r.Perk && SV.Run.perk(r.Perk, false));
    const tool = !r.Tool || SV.Run.hasFlag(r.Tool);
    return { known, tool, can: known && tool && SV.Run.has(SV.Run.needs(r)) };
  },
  openCraft(page) {
    this.craftPage = page === undefined ? this.craftPage || 0 : page;
    const box = this.openPanel('craft', 'Craft', 1060);
    const list = SV.data.recipes;
    let y = this.craftBagTabs(box, 'craft');
    // As many recipes as fit between the tabs and the page buttons.
    const per = Math.max(3, Math.min(6, Math.floor((box.bottom - 186 - y) / 114)));
    const pages = Math.ceil(list.length / per);
    this.craftPage = SV.util.clamp(this.craftPage, 0, pages - 1);
    for (const r of list.slice(this.craftPage * per, this.craftPage * per + per)) {
      const st = this.recipeState(r);
      const skill = (SV.byId(SV.data.skills, r.Skill) || {}).Name || r.Skill;
      let sub = !st.known ? 'Needs ' + skill + ' level ' + r.Level : this.needsText(SV.Run.needs(r));
      if (st.known && r.Tool) sub += st.tool ? '' : ' · needs a ' + r.Tool.toLowerCase();
      if (st.known && r.Hours) sub += ' · ' + (r.Hours >= 1 ? r.Hours + ' h' : Math.round(r.Hours * 60) + ' min');
      this.ui.button('craft:' + r.Id, SV.item(r.Makes).Name + (r.Qty > 1 ? ' ×' + r.Qty : ''), box.x, y, box.w, 104, () => this.craft(r), 'panel', 110,
        { size: 30, sub, disabled: !st.can, align: 'left' });
      y += 114;
    }
    if (pages > 1) {
      this.ui.button('craft:prev', '<', box.x, box.bottom - 186, 120, 80, () => this.openCraft(this.craftPage - 1), 'panel', 110, { disabled: this.craftPage === 0 });
      this.ui.text((this.craftPage + 1) + ' / ' + pages, box.x + box.w / 2 - 30, box.bottom - 164, 26, SV.C.quiet, 'panel', 110);
      this.ui.button('craft:next', '>', box.x + box.w - 120, box.bottom - 186, 120, 80, () => this.openCraft(this.craftPage + 1), 'panel', 110, { disabled: this.craftPage >= pages - 1 });
    }
    this.ui.button('craft:back', 'Back to camp', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 28 });
  },
  craft(r) {
    if (!this.recipeState(r).can) return;
    SV.Run.spend(SV.Run.needs(r));
    if (r.Tool) SV.Run.useFlag(r.Tool, (SV.B().Wear || {}).KnifeCraft || 1);
    SV.Audio.play('craft');
    SV.Run.add(r.Makes, r.Qty || 1);
    SV.run.stats.crafted++;
    this.work(1 + (r.Hours || 0) * 2);
    this.xp(r.Skill, r.Xp || 10);
    if (r.Hours) {
      for (const m of this.passTime(r.Hours)) this.ui.toast(m, SV.C.bad);
      if (SV.Body.dead()) {
        this.die();
        return;
      }
    }
    this.ui.toast('Made: ' + SV.item(r.Makes).Name + (r.Qty > 1 ? ' ×' + r.Qty : '') + (r.Hours ? ' (' + r.Hours + ' h)' : ''), SV.C.good);
    if (r.Makes === 'bow') this.ui.toast('Hold the action button to draw, release to shoot.', SV.C.accent);
    this.openCraft();
  },
  // ---------- skills ----------
  openSkills() {
    const box = this.openPanel('skills', 'Skills', 1020);
    let y = box.y;
    for (const s of SV.data.skills) {
      const lvl = SV.Run.level(s.Id);
      const xp = SV.run.skills[s.Id] || 0;
      const a = SV.Run.xpFor(lvl);
      const b = SV.Run.xpFor(lvl + 1);
      const frac = b > a ? (xp - a) / (b - a) : 1;
      this.ui.text(s.Name, box.x, y, 26, SV.C.text, 'panel', 110);
      this.ui.text('Lv ' + lvl, box.x + box.w * 0.42, y, 26, SV.C.accent, 'panel', 110);
      this.ui.rect(box.x + box.w * 0.6, y + 6, box.w * 0.4, 20, '0;0;0', 0.6, 'panel', 105, 6);
      this.ui.rect(box.x + box.w * 0.6 + 2, y + 8, Math.max(2, (box.w * 0.4 - 4) * frac), 16, '120;180;90', 1, 'panel', 106, 5);
      y += 56;
    }
    this.ui.button('skills:back', 'Back', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 28 });
  },
  // ---------- bag ----------
  openBag(page) {
    this.bagPage = page || 0;
    const inCamp = SV.World.inCamp(this.area, SV.run.player.x, SV.run.player.y);
    const box = this.openPanel('bag', 'Bag  ' + SV.util.kg(SV.Run.weight()) + ' / ' + SV.Run.carryLimit() + ' kg', 1060);
    const ids = Object.keys(SV.run.inv).sort((a, b) => SV.item(a).Name.localeCompare(SV.item(b).Name));
    // In camp the bag shares its panel with Craft (tabs at the top) and goes back to the camp menu.
    let y = inCamp ? this.craftBagTabs(box, 'bag') : box.y;
    const per = Math.max(3, Math.min(6, Math.floor((box.bottom - 186 - y) / 98)));
    const pages = Math.max(1, Math.ceil(ids.length / per));
    this.bagPage = Math.min(this.bagPage, pages - 1);
    if (!ids.length) this.ui.text('Your bag is empty.', box.x, y, 28, SV.C.quiet, 'panel', 110);
    const knows = SV.Run.perk('KnowsPlants', false) || SV.Run.level('foraging') >= 15;
    for (const id of ids.slice(this.bagPage * per, this.bagPage * per + per)) {
      const it = SV.item(id);
      const n = SV.Run.count(id);
      const acts = [];
      if (it.Kcal) acts.push(['Eat', () => this.eat(id)]);
      if (it.Drink) acts.push(['Drink', () => this.drinkBottle(id)]);
      if (it.Heal) acts.push(['Use', () => this.useHeal(id)]);
      if (it.Trap && !inCamp) acts.push([it.Trap === 'pit' ? 'Dig pit' : 'Set here', () => this.setSnare(id)]);
      acts.push(['Drop', () => this.drop(id)]);
      const actW = acts.reduce((t, [label]) => t + (label.length > 5 ? 128 : 96) + 8, 0);
      this.ui.rect(box.x, y, box.w, 88, SV.C.panel2, 0.9, 'panel', 104, 10);
      this.ui.add(SV.paint(this.scene, 'UI', box.x + 30, y + 44, 106, (o) => {
        SV.fill(o, it.Color || '200;200;200', 1);
        o.drawCircle(0, 0, 16);
      }), 'panel');
      // The name gets all the room up to the buttons; a long one wraps onto two lines rather than shrinking.
      const nameW = box.w - 58 - actW - 4;
      const name = it.Name + (n > 1 ? '  ×' + n : '');
      let nt = this.ui.text(name, box.x + 58, y + 10, 26, SV.C.text, 'panel', 110, { w: nameW });
      const two = nt.getCharacterSize() < 22;
      if (two) {
        const g = this.ui.groups.panel;
        g.splice(g.indexOf(nt), 1);
        nt.deleteFromScene();
        nt = this.ui.text(name, box.x + 58, y + 4, 22, SV.C.text, 'panel', 110, { w: nameW, wrap: true });
      }
      const info = [SV.util.kg((it.Kg || 0) * n) + ' kg'];
      if (it.Kcal) info.push(it.Kcal + ' kcal');
      if (knows && it.Poison) info.splice(1, 1, 'poisonous'); // its kcal do not matter then
      const left = SV.Run.wearLeft(id);
      if (left !== null && left < 1) info.push(Math.round(left * 100) + '% left');
      this.ui.text(info.join(' · '), box.x + 58, two ? y + 4 + nt.getHeight() + 2 : y + 50, 20, knows && it.Poison ? SV.C.bad : SV.C.quiet, 'panel', 110, { w: nameW });
      let bx = box.x + box.w;
      for (const [label, fn] of acts.reverse()) {
        const bw = label.length > 5 ? 128 : 96;
        bx -= bw + 8;
        this.ui.button('bag:' + label.toLowerCase().replace(' ', '') + ':' + id, label, bx, y + 12, bw, 64, fn, 'panel', 110, { size: 22 });
      }
      y += 98;
    }
    if (pages > 1) {
      this.ui.button('bag:prev', '<', box.x, box.bottom - 180, 120, 76, () => this.openBag(this.bagPage - 1), 'panel', 110, { disabled: this.bagPage === 0 });
      this.ui.text((this.bagPage + 1) + ' / ' + pages, box.x + box.w / 2 - 30, box.bottom - 160, 26, SV.C.quiet, 'panel', 110);
      this.ui.button('bag:next', '>', box.x + box.w - 120, box.bottom - 180, 120, 76, () => this.openBag(this.bagPage + 1), 'panel', 110, { disabled: this.bagPage >= pages - 1 });
    }
    if (inCamp) this.ui.button('bag:close', 'Back to camp', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 28 });
    else this.ui.button('bag:close', 'Close', box.x, box.bottom - 90, box.w, 84, () => this.closePanel(), 'panel', 110, { size: 28 });
  },
  eat(id) {
    SV.Audio.play('eat');
    for (const m of SV.Body.eat(id)) this.ui.toast(m, m.startsWith('+') ? SV.C.good : SV.C.bad);
    this.openBag(this.bagPage);
  },
  drinkBottle(id) {
    const it = SV.item(id);
    SV.Run.remove(id);
    SV.Run.add(it.Empties || 'bottle_empty');
    SV.Audio.play('water');
    const m = SV.Body.drink(it.Drink || 40, it.Unsafe ? 1 - (SV.Run.map().CreekSafe || 0.85) : 0);
    this.ui.toast(m || 'Water +' + (it.Drink || 40) + '%', m ? SV.C.bad : SV.C.good);
    if (it.Cures && SV.run.player.sick > 0) {
      SV.run.player.sick = 0;
      this.xp('medicine', 10);
      this.ui.toast('The bitter tea settles your stomach. You feel better.', SV.C.good);
    }
    this.openBag(this.bagPage);
  },
  useHeal(id) {
    if (SV.run.player.health >= 100) {
      this.ui.toast('You are not hurt.');
      return;
    }
    this.ui.toast(SV.Body.heal(id), SV.C.good);
    this.xp('medicine', 8);
    this.openBag(this.bagPage);
  },
  setSnare(id) {
    const p = SV.run.player;
    const B = SV.B();
    if (SV.World.inWater(this.area, p.x, p.y)) {
      this.ui.toast('Not in the water.', SV.C.bad);
      return;
    }
    const kind = SV.item(id).Trap === 'deer' ? 'deer' : SV.item(id).Trap === 'pit' ? 'pit' : undefined;
    const x = p.x + Math.cos(p.facing) * (kind === 'pit' ? 60 : 30);
    const y = p.y + Math.sin(p.facing) * (kind === 'pit' ? 60 : 30);
    if (kind && this.area.traps.some((t) => SV.util.dist(t.x, t.y, x, y) < 70)) {
      this.ui.toast('Too close to another trap.', SV.C.bad);
      return;
    }
    if (kind === 'pit' && SV.run.player.energy < 25) {
      this.ui.toast('Too tired to dig a pit. Rest first.', SV.C.bad);
      return;
    }
    SV.Run.remove(id);
    this.area.traps.push({ id: this.area.nextId++, kind, x: Math.round(x), y: Math.round(y), state: 'set', t: SV.now() });
    if (kind) {
      // Deer runs: how many deer tracks pass here.
      const fresh = this.area.tracks.filter((k) => k.k === 'd' && SV.util.dist(k.x, k.y, x, y) < 90 && SV.now() - k.t < 8).length;
      if (kind === 'pit') {
        this.closePanel();
        this.work(B.PitDigWork || 10);
        for (const m of this.passTime(B.PitDigHours || 2.5)) this.ui.toast(m, SV.C.bad);
        this.xp('trapping', 30);
        this.view.drawTraps();
        if (SV.Body.dead()) return this.die();
        this.ui.toast('Pit dug (' + (B.PitDigHours || 2.5) + ' h) and hidden under branches.', SV.C.good);
        this.ui.toast('Only a running deer falls in: chase one across it.', SV.C.accent);
      } else {
        this.view.drawTraps();
        this.closePanel();
        this.ui.toast(fresh >= 2 ? 'Deer snare set on a deer run.' : 'Deer snare set. No deer tracks here...', fresh >= 2 ? SV.C.good : SV.C.text);
      }
      return;
    }
    this.view.drawTraps();
    const fresh = this.area.tracks.filter((k) => k.k !== 'd' && SV.util.dist(k.x, k.y, x, y) < 60 && SV.now() - k.t < 6).length;
    this.ui.toast(fresh >= 3 ? 'Snare set on a busy rabbit run.' : fresh ? 'Snare set. A few tracks pass here.' : 'Snare set. No fresh tracks here...',
      fresh >= 3 ? SV.C.good : SV.C.text);
    this.closePanel();
  },
  drop(id) {
    const p = SV.run.player;
    SV.Run.remove(id);
    const ob = { id: this.area.nextId++, t: 'item', item: id, x: Math.round(p.x + 20), y: Math.round(p.y + 20), r: 12 };
    this.area.objs.push(ob);
    this.view.addObj(ob);
    this.openBag(this.bagPage);
  },
  // ---------- the hilltop: where am I? ----------
  // A hill, or (for a scout) a tall tree: tree is true for a tree, which takes longer and is more tiring.
  climb(o, tree) {
    const T = SV.data.travel || {};
    const B = SV.B();
    const p = SV.run.player;
    const hours = tree ? B.TreeLookoutHours || 1 : T.LookoutHours || 0.75;
    const energy = tree ? B.TreeLookoutEnergy || 12 : T.LookoutEnergy || 8;
    if (SV.Run.darkness() > 0.6) return this.ui.toast('Too dark to see anything from up there. Wait for daylight.', SV.C.bad);
    if (SV.Weather.fog()) return this.ui.toast('Fog hides everything. Climb again when it clears.', SV.C.bad);
    if (p.energy < energy + 2) return this.ui.toast('Too tired to climb. Rest first.', SV.C.bad);
    this.lookoutTree = !!tree;
    const msgs = this.passTime(hours);
    p.energy = Math.max(0, p.energy - energy * SV.Run.dif('Drain'));
    for (const m of msgs) this.ui.toast(m, SV.C.bad);
    if (SV.Body.dead()) return this.die();
    const first = !this.area.scouted;
    this.area.scouted = true;
    this.area.scoutedFrom = tree ? 'tree' : 'rock';
    SV.Travel.paths(this.area);
    const run = SV.run;
    const n = run.remaining;
    // On the harder difficulties distances are harder to judge.
    const fuzzy = SV.Run.dif('LostChance', 0) >= 0.3; // Hard and Iron Man
    // Only miles: how far the road looks (a range on the harder difficulties).
    const lo = SV.Travel.milesFor(n);
    const hi = SV.Travel.milesFor(n + 1);
    const text = n <= 1 ? 'The road is just beyond the next ridge!' : fuzzy ? 'The road looks ' + lo + ' to ' + hi + ' miles away' : 'The road looks about ' + lo + ' miles away';
    // short: for the camp menu's Travel button.
    const short = n <= 1 ? 'The road is close!' : 'Road: ' + (fuzzy ? lo + '-' + hi : 'about ' + lo) + ' miles';
    run.known = { areaNo: run.areaNo, remaining: n, text, short, miles: run.miles || 0 };
    if (first) this.xp('navigation', 30);
    this.openLookout();
  },
  openLookout() {
    const box = this.openPanel('lookout', this.lookoutTree ? 'From the treetop' : 'From the top of the rock', 900);
    let y = box.y;
    const intro = SV.Weather.raining() ? 'Through the rain you can just make out the land around you.' : 'The whole valley spreads out below you.';
    let t = this.ui.text(intro, box.x, y, 24, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    y += t.getHeight() + 20;
    t = this.ui.text(SV.run.known.text + '.', box.x, y, 30, SV.C.accent, 'panel', 110, { w: box.w, wrap: true });
    y += t.getHeight() + 24;
    for (const o of SV.Travel.paths(this.area)) {
      const road = o.kind === 'toward';
      // The hint wraps; the row's box is drawn behind it once its height is known.
      this.ui.text(o.dir + (road ? ' · the road' : ''), box.x + 16, y + 10, 28, road ? SV.C.good : SV.C.text, 'panel', 110);
      this.ui.text(SV.Travel.wayText(o), box.x + 16, y + 12, 24, SV.C.text, 'panel', 110, { w: box.w - 32, align: 'right' });
      const hint = this.ui.text(o.hint, box.x + 16, y + 52, 24, SV.C.quiet, 'panel', 110, { w: box.w - 32, wrap: true });
      const h = Math.max(96, 52 + hint.getHeight() + 14);
      this.ui.rect(box.x, y, box.w, h, road ? '50;74;50' : SV.C.panel2, 0.95, 'panel', 104, 10);
      y += h + 10;
    }
    this.ui.button('lookout:down', 'Climb down', box.x, box.bottom - 90, box.w, 84, () => this.closePanel(), 'panel', 110, { size: 28 });
  },
  // ---------- travel ----------
  openTravel() {
    const box = this.openPanel('travel', 'Travel on', 1000);
    this.travelOptions = SV.Travel.paths(this.area);
    const scouted = !!this.area.scouted;
    const can = SV.Travel.canTravel();
    let y = box.y;
    const walked = SV.run.miles ? ' Walked so far: ' + SV.run.miles + ' miles.' : '';
    let t = this.ui.text(can ? (scouted ? 'You saw the land from ' + (this.area.scoutedFrom === 'tree' ? 'a treetop.' : 'the rock.') : 'You cannot see far from here: without a look from a lookout rock it is easy to get turned around.') + walked : '',
      box.x, y, 24, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    if (can) y += t.getHeight() + 10;
    t = this.ui.text(SV.Travel.loadText(), box.x, y, 24, !can ? SV.C.bad : SV.Travel.loadMul() >= 1.05 ? SV.C.accent : SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    y += t.getHeight() + 20;
    this.travelOptions.forEach((o, i) => {
      const road = scouted && o.kind === 'toward';
      this.ui.button('travel:' + i, o.dir + (road ? ' · the road' : ''), box.x, y, box.w, 150, () => this.travel(o), 'panel', 110,
        { size: 32, sub: SV.Travel.describe(o, scouted), right: SV.Travel.wayText(o), wrap: true, disabled: !can || !SV.Intro.canTravel(), align: 'left', color: road ? '60;84;60' : null });
      y += 166;
    });
    this.ui.button('travel:back', 'Back to camp', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 28 });
  },
  travel(opt) {
    if (!SV.Travel.canTravel()) return;
    const msgs = SV.Travel.go(opt);
    SV.pendingMessages = msgs;
    this.travelOptions = null;
    if (SV.Body.dead()) SV.run.over = 'dead';
    else if (!SV.run.over && SV.Run.difficulty().Save !== 'sleep') SV.Run.save();
    if (SV.run.over === 'rescued') SV.Run.clear();
    this.leaving = true;
    if (!SV.run.over) SV.Platform.interstitial('new_area'); // the walk to the next camp
    this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Area');
  },
  // ---------- the end ----------
  openEnd(kind) {
    if (SV.run.tutorial) {
      SV.Intro.openEnd(this);
      return;
    }
    SV.Platform.interstitial('game_over');
    const run = SV.run;
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const box = this.openPanel('end', kind === 'rescued' ? 'Rescued!' : 'You died', 900);
    SV.Audio.stopLoops();
    SV.Audio.music(null);
    SV.Audio.play(kind === 'rescued' ? 'rescued' : 'death');
    const cause = this.deathCause();
    const lines = kind === 'rescued'
      ? ['You made it out of the wilderness after ' + plural(run.day, 'day') + ', walking ' + (run.miles || 0) + ' miles in ' + (run.hoursWalked || 0) + ' hours.']
      : [cause, 'You survived ' + plural(run.day, 'day') + ' and walked ' + (run.miles || 0) + ' miles in ' + plural(run.hoursWalked || 0, 'hour') + '.'];
    lines.push('Food eaten: ' + run.stats.eaten + ' kcal · Rabbits: ' + run.stats.caught + ' · Items made: ' + run.stats.crafted);
    const sc = SV.Board.record(run, kind);
    if (sc) {
      const P = sc.parts;
      lines.push('Score ' + SV.Board.fmt(P.total) + (sc.best ? ' · your best yet!' : sc.rank ? ' · #' + sc.rank + ' of your best runs' : '') +
        '  (miles ' + P.miles + ' + days ' + P.days + (P.rescue ? ' + rescued ' + P.rescue + (P.fast ? ' + speed ' + P.fast : '') : '') + (P.mul !== 1 ? ', x' + P.mul : '') + ')');
    }
    let y = box.y;
    for (const l of lines) {
      const t = this.ui.text(l, box.x, y, 28, SV.C.text, 'panel', 110, { w: box.w, wrap: true });
      y += t.getHeight() + 18;
    }
    const perma = SV.Run.difficulty().Permadeath;
    if (kind === 'dead' && perma) {
      this.ui.text('Iron Man: this run is gone.', box.x, y + 10, 26, SV.C.bad, 'panel', 110);
      y += 60;
    }
    const save = kind === 'dead' && !perma ? SV.Run.load(true) : null;
    if (save) {
      this.ui.button('end:load', 'Load last save', box.x, box.bottom - 200, box.w, 90, () => {
        SV.run = save;
        this.leaving = true;
        SV.pendingMessages = ['Back to your last save: day ' + save.day + ', ' + SV.util.fmtHour(save.hour) + '.'];
        this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Area');
      }, 'panel', 110, { size: 30, color: '70;88;46' });
    }
    this.ui.button('end:menu', 'Main menu', box.x, box.bottom - 96, box.w, 90, () => {
      this.leaving = true;
      this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Menu');
    }, 'panel', 110, { size: 30 });
  },
  deathCause() {
    const p = SV.run.player;
    if (p.hurtBy && SV.now() - (p.hurtAt || 0) < 2) {
      return { wolf: 'The wolves dragged you down.', bear: 'The bear mauled you.', boar: 'The boar gored you.' }[p.hurtBy] || 'A wild animal killed you.';
    }
    if (p.water <= 0) return 'You died of thirst.';
    if (p.heat <= 15) {
      const h = SV.run.hour;
      const night = h >= 20 || h < 6;
      if (p.wet > 60) return night ? 'Soaked through, the cold took you in the night.' : 'Soaked through, you froze to death.';
      return night ? 'The cold took you in the night.' : 'You froze to death.';
    }
    if (p.kcal <= 0) return 'You starved.';
    if (p.sick > 0) return 'Sickness wore you down.';
    return 'Your body gave out.';
  },
};
