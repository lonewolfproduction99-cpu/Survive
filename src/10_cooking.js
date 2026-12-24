// ===== Survive: cooking at the fire and smoking meat on a rack =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Mixed into SV.Area. Food goes on the fire in slots (more with Cooking levels) and cooks while the
// fire burns, in game time, whether you watch or go foraging. Take it off in its window: too early
// and it is still raw, too late and it burns (boiling water never burns). Higher Cooking widens
// the window. A drying rack smokes raw meat over the fire for hours: light food that travels well.
SV.Cooking = {
  cookSlots() {
    const B = SV.B();
    return Math.min(6, (B.CookSlots || 3) + Math.floor(SV.Run.level('cooking') * (B.CookSlotsPerLevel || 0.1)));
  },
  cookWindow() {
    const B = SV.B();
    return Math.min(1.5, (B.CookWindowBase || 0.6) + SV.Run.level('cooking') * (B.CookWindowPerLevel || 0.03)) * SV.Run.dif('CookWindowMul');
  },
  // {need, burnAt, state: raw|done|burnt, frac: 0..1 along the whole bar}
  cookInfo(slot) {
    const it = SV.item(slot.id);
    const need = it.CookHours || 0.5;
    const burnAt = it.Boils ? null : need * (1 + this.cookWindow());
    const end = burnAt ? burnAt * 1.25 : need * 1.5;
    const state = slot.t < need ? 'raw' : !burnAt || slot.t < burnAt ? 'done' : 'burnt';
    return { need, burnAt, end, state, frac: Math.min(1, slot.t / end) };
  },
  // Game hours pass for the fire: things cook (only while it burns). Returns messages.
  cookTick(hours) {
    const a = this.area;
    const msgs = [];
    if (!a.fire.lit || hours <= 0) return msgs;
    for (const s of a.fire.cook) {
      const before = this.cookInfo(s).state;
      s.t += hours;
      const after = this.cookInfo(s).state;
      if (after !== before) {
        const name = SV.item(s.id).Name;
        if (after === 'done') msgs.push([SV.item(s.id).Boils ? 'Your water is boiled.' : name + ' is cooked. Take it off before it burns!', SV.C.good]);
        if (after === 'burnt') msgs.push([name + ' is burning at the fire!', SV.C.bad]);
      }
    }
    if (a.rack) {
      const need = SV.B().SmokeHours || 4;
      for (const s of a.rack.items) {
        const was = s.t >= need;
        s.t += hours;
        if (!was && s.t >= need) msgs.push([SV.item(SV.item(s.id).Smokes).Name + ' is ready on the rack.', SV.C.good]);
      }
    }
    return msgs;
  },
  cookNote() {
    const f = this.area.fire;
    if (!f.cook.length) return f.lit ? 'Nothing on the fire' : 'Light the fire first';
    const states = f.cook.map((s) => this.cookInfo(s).state);
    if (states.includes('burnt')) return 'Something is burning!';
    if (states.includes('done')) return 'Food is ready';
    return f.cook.length + ' cooking';
  },
  // ---------- the cooking panel ----------
  openCook() {
    const a = this.area;
    const f = a.fire;
    const box = this.openPanel('cook', 'Cooking fire', 1060);
    let y = box.y;
    const slots = this.cookSlots();
    const head = this.ui.text(f.lit ? 'The fire burns ' + Math.round(f.fuel * 10) / 10 + ' h more. Food cooks while you are away too.'
      : 'The fire is out: nothing cooks until you light it.', box.x, y, 22, f.lit ? SV.C.quiet : SV.C.bad, 'panel', 110, { w: box.w - 210, wrap: true });
    // Keep the fire going from here.
    if (f.lit) {
      this.ui.button('cook:fuel', 'Add a stick', box.x + box.w - 196, y - 6, 196, 70, () => { this.addFuel('stick'); this.openCook(); }, 'panel', 110,
        { size: 22, sub: 'have ' + SV.Run.count('stick'), disabled: !SV.Run.count('stick') || f.fuel >= (SV.B().FireMaxHours || 10) });
    } else {
      this.ui.button('cook:light', 'Light fire', box.x + box.w - 196, y - 6, 196, 70, () => this.lightFire(), 'panel', 110,
        { size: 22, color: '110;70;34', sub: ((w) => (w.length > 1 ? 'choose how' : !w.length ? 'need a bow drill' : w[0].id === 'match' ? 'with a match' : w[0].label.toLowerCase()))(this.fireWays()) });
    }
    y += Math.max(76, head.getHeight() + 14);
    this.ui.text('On the fire (' + f.cook.length + ' / ' + slots + ')', box.x, y, 26, SV.C.accent, 'panel', 110);
    y += 44;
    this.cookRows = [];
    const barW = box.w * 0.5;
    f.cook.forEach((s, i) => {
      const it = SV.item(s.id);
      const info = this.cookInfo(s);
      this.ui.rect(box.x, y, box.w, 84, SV.C.panel2, 0.9, 'panel', 104, 10);
      this.ui.text(it.Boils ? 'Water bottle' : it.Name, box.x + 14, y + 8, 24, SV.C.text, 'panel', 110, { w: barW });
      // The bar: raw (brown), the cooked window (green), burnt (black). A marker shows where it is.
      const bx = box.x + 14;
      const by = y + 46;
      const wDone = ((info.burnAt || info.end) - info.need) / info.end;
      this.ui.rect(bx, by, barW, 24, '120;80;60', 1, 'panel', 105, 6);
      this.ui.rect(bx + barW * (info.need / info.end), by, barW * wDone, 24, '110;170;80', 1, 'panel', 106, 0);
      if (info.burnAt) this.ui.rect(bx + barW * (info.burnAt / info.end), by, barW * (1 - info.burnAt / info.end), 24, '40;30;26', 1, 'panel', 106, 0);
      // The perfect moment (the Cook, or a high Cooking level): a yellow spot inside the green.
      const spot = this.perfectSpot(info);
      if (spot) this.ui.rect(bx + barW * (spot[0] / info.end), by + 3, barW * ((spot[1] - spot[0]) / info.end), 18, '250;220;70', 1, 'panel', 107, 4);
      const marker = SV.paint(this.scene, 'UI', bx, by - 6, 108, (o) => {
        SV.fill(o, '255;250;230', 1);
        o.drawRectangle(-3, 0, 3, 36);
      });
      this.ui.add(marker, 'panel');
      const status = this.ui.text('', bx + barW + 14, y + 44, 22, SV.C.text, 'panel', 110);
      this.ui.button('cook:take:' + i, 'Take off', box.x + box.w - 150, y + 12, 140, 60, () => this.takeOff(i), 'panel', 112, { size: 22 });
      this.cookRows.push({ s, marker, status, bx, barW, state: info.state });
      y += 94;
    });
    if (!f.cook.length) {
      this.ui.text('Nothing cooking yet.', box.x, y, 24, SV.C.quiet, 'panel', 110);
      y += 50;
    }
    y += 10;
    // What can go on.
    const ids = Object.keys(SV.run.inv).filter((id) => SV.item(id).CookHours);
    this.ui.text('Put on the fire', box.x, y, 26, SV.C.accent, 'panel', 110);
    y += 44;
    const full = f.cook.length >= slots;
    if (!ids.length) {
      this.ui.text('Nothing to cook. Raw meat, mushrooms and lake water can go on.', box.x, y, 22, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
      y += 70;
    } else {
      y = this.grid(box, ids.slice(0, 4).map((id) => ({ tag: 'cook:put:' + id, label: SV.item(id).Name + ' ×' + SV.Run.count(id),
        sub: full ? 'The fire is full' : 'About ' + Math.round((SV.item(id).CookHours || 0.5) * 60) + ' min',
        disabled: full, onTap: () => this.putOn(id) })), y, 96, 24);
    }
    const bw = (box.w - 12) / 2;
    this.ui.button('cook:wait', 'Wait 15 min', box.x, box.bottom - 90, bw, 84, () => this.cookWait(), 'panel', 110, { size: 26, disabled: !f.cook.length });
    this.ui.button('cook:back', 'Back to camp', box.x + bw + 12, box.bottom - 90, bw, 84, () => this.openCamp(), 'panel', 110, { size: 26 });
    this.updateCookPanel();
  },
  // Every frame while the panel is open: move the markers; redraw when something changes state.
  updateCookPanel() {
    if (this.panel !== 'cook' || !this.cookRows) return;
    for (const r of this.cookRows) {
      const info = this.cookInfo(r.s);
      if (info.state !== r.state) {
        this.openCook();
        return;
      }
      r.marker.setX(r.bx + r.barW * info.frac);
      const spot = info.state === 'done' && this.perfectSpot(info);
      const now = spot && r.s.t >= spot[0] && r.s.t <= spot[1];
      const txt = info.state === 'raw' ? (!this.area.fire.lit ? 'Fire out' : SV.item(r.s.id).Boils ? 'Heating' : 'Cooking') : now ? 'Perfect!' : info.state === 'done' ? (SV.item(r.s.id).Boils ? 'Boiled' : 'Ready!') : 'Burnt';
      if (r.status.getText() !== txt) {
        r.status.setText(txt);
        r.status.setColor(now ? '250;220;70' : info.state === 'done' ? SV.C.good : info.state === 'burnt' ? SV.C.bad : SV.C.text);
      }
    }
  },
  // [from, to] in cooking hours: the perfect moment, for the Cook and from Balance.PerfectSpot.Level of Cooking.
  perfectSpot(info) {
    const P = SV.B().PerfectSpot || {};
    if (!info.burnAt) return null; // boiling water has no perfect moment
    if (!SV.Run.perk('PerfectCook', false) && SV.Run.level('cooking') < (P.Level || 40)) return null;
    const win = info.burnAt - info.need;
    const a = info.need + win * (P.Start || 0.3);
    return [a, a + win * (P.Width || 0.25)];
  },
  putOn(id) {
    const f = this.area.fire;
    if (!SV.Run.count(id) || f.cook.length >= this.cookSlots()) return;
    SV.Run.remove(id);
    f.cook.push({ id, t: 0 });
    this.view.drawCamp();
    this.openCook();
  },
  takeOff(i) {
    const f = this.area.fire;
    const s = f.cook[i];
    if (!s) return;
    const it = SV.item(s.id);
    const info = this.cookInfo(s);
    const C = SV.data.camp;
    f.cook.splice(i, 1);
    if (info.state === 'raw') {
      SV.Run.add(s.id);
      if (s.t > 0.01) this.ui.toast('Not done yet. It goes back in your bag raw.');
    } else if (info.state === 'done') {
      let to = it.Cooks || it.Boils;
      const good = info.burnAt && s.t <= info.need + (info.burnAt - info.need) * 0.4; // early in the window: more xp
      const spot = this.perfectSpot(info);
      const perfect = spot && s.t >= spot[0] && s.t <= spot[1];
      if (perfect) to += '+';
      SV.Run.add(to);
      this.xp(it.Cooks ? 'cooking' : 'firecraft', (it.Cooks ? C.CookXp || 10 : C.BoilXp || 4) + (good || perfect ? C.PerfectXp || 8 : 0));
      this.ui.toast(perfect ? 'Perfect! ' + SV.item(to).Name.replace(/^Perfect /, '') + ' worth ' + SV.item(to).Kcal + ' kcal.' : good ? 'Nicely cooked: ' + SV.item(to).Name.toLowerCase() + '!' : 'Got: ' + SV.item(to).Name.toLowerCase(), SV.C.good);
    } else {
      if ((it.Kg || 0) >= 0.5) {
        SV.Run.add('charred_meat');
        this.ui.toast('Burnt. Charred meat is barely worth eating.', SV.C.bad);
      } else this.ui.toast('Burnt to ash.', SV.C.bad);
      this.xp('cooking', 2);
    }
    this.view.drawCamp();
    this.openCook();
  },
  cookWait() {
    const msgs = this.passTime(0.25, { rest: true });
    if (SV.Body.dead()) {
      this.die();
      return;
    }
    for (const m of msgs) this.ui.toast(m, SV.C.bad);
    this.openCook();
  },
  // ---------- smoking rack ----------
  openRack() {
    const a = this.area;
    const B = SV.B();
    const C = SV.data.camp;
    const box = this.openPanel('rack', 'Smoking rack', 960);
    let y = box.y;
    if (!a.rack) {
      const n = (C.Rack || {}).Needs || {};
      this.ui.text('A rack of sticks over the fire. Raw meat smoked for ' + (B.SmokeHours || 4) +
        ' hours becomes light food that keeps: good for travelling.', box.x, y, 24, SV.C.text, 'panel', 110, { w: box.w, wrap: true });
      y += 120;
      this.ui.button('rack:build', 'Build drying rack', box.x, y, box.w, 100, () => this.buildRack(), 'panel', 110,
        { size: 30, sub: this.needsText(n), disabled: !SV.Run.has(n) });
    } else {
      const need = B.SmokeHours || 4;
      this.ui.text(a.fire.lit ? 'Smoking needs the fire burning. ' + (B.SmokeSlots || 4) + ' places.' : 'The fire is out: no smoke, nothing dries.',
        box.x, y, 22, a.fire.lit ? SV.C.quiet : SV.C.bad, 'panel', 110, { w: box.w, wrap: true });
      y += 50;
      a.rack.items.forEach((s, i) => {
        const done = s.t >= need;
        this.ui.rect(box.x, y, box.w, 80, SV.C.panel2, 0.9, 'panel', 104, 10);
        this.ui.text(SV.item(s.id).Name, box.x + 14, y + 8, 24, SV.C.text, 'panel', 110);
        this.ui.rect(box.x + 14, y + 46, box.w * 0.5, 20, '0;0;0', 0.6, 'panel', 105, 6);
        this.ui.rect(box.x + 14, y + 46, Math.max(4, box.w * 0.5 * Math.min(1, s.t / need)), 20, done ? '110;170;80' : '180;120;70', 1, 'panel', 106, 6);
        this.ui.text(done ? 'Ready' : Math.round(Math.min(1, s.t / need) * 100) + '%', box.x + box.w * 0.5 + 24, y + 42, 22, done ? SV.C.good : SV.C.quiet, 'panel', 110);
        this.ui.button('rack:take:' + i, done ? 'Take down' : 'Remove', box.x + box.w - 160, y + 10, 150, 60, () => this.rackTake(i), 'panel', 112, { size: 22 });
        y += 88;
      });
      y += 10;
      const ids = Object.keys(SV.run.inv).filter((id) => SV.item(id).Smokes);
      const full = a.rack.items.length >= (B.SmokeSlots || 4);
      if (ids.length) {
        y = this.grid(box, ids.map((id) => ({ tag: 'rack:put:' + id, label: 'Hang ' + SV.item(id).Name.toLowerCase(), sub: 'have ' + SV.Run.count(id),
          disabled: full, onTap: () => this.rackPut(id) })), y, 84);
      } else {
        this.ui.text('Hunt something: raw meat can be hung here.', box.x, y, 22, SV.C.quiet, 'panel', 110);
      }
    }
    this.ui.button('rack:back', 'Back to camp', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 26 });
    this.rackRefresh = 0;
  },
  buildRack() {
    const n = (SV.data.camp.Rack || {}).Needs || {};
    if (!SV.Run.has(n)) return;
    SV.Run.spend(n);
    this.area.rack = { items: [] };
    this.work(2);
    this.xp('building', (SV.data.camp.Rack || {}).Xp || 15);
    this.view.drawCamp();
    this.ui.toast('Drying rack built next to the fire.', SV.C.good);
    this.openRack();
  },
  rackPut(id) {
    const r = this.area.rack;
    if (!r || !SV.Run.count(id) || r.items.length >= (SV.B().SmokeSlots || 4)) return;
    SV.Run.remove(id);
    r.items.push({ id, t: 0 });
    this.view.drawCamp();
    this.openRack();
  },
  rackTake(i) {
    const r = this.area.rack;
    const s = r && r.items[i];
    if (!s) return;
    r.items.splice(i, 1);
    if (s.t >= (SV.B().SmokeHours || 4)) {
      const to = SV.item(s.id).Smokes;
      SV.Run.add(to);
      this.xp('cooking', SV.data.camp.SmokeXp || 12);
      this.ui.toast('Got: ' + SV.item(to).Name.toLowerCase() + ' (' + SV.util.kg(SV.item(to).Kg) + ' kg)', SV.C.good);
    } else SV.Run.add(s.id);
    this.view.drawCamp();
    this.openRack();
  },
};
