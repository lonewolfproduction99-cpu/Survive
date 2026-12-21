// ===== Survive: deer (stalking, wounding, blood trails, butchering) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Deer graze in the open and notice you from far away. If one lifts its head (alert), stand still
// or sneak away and it calms down; come closer and it bolts. A deer takes two good hits: a wounded
// deer runs, leaves a blood trail and soon beds down, so you can follow the blood to finish it.
// A dead deer is a carcass to butcher with a knife (meat and a hide).
SV.Deer = {
  def() {
    return SV.data.animals.deer || {};
  },
  // Deer for an area (also for areas from older saves that had none).
  populate(area, R) {
    area.deer = [];
    area.blood = area.blood || [];
    const map = SV.Run.map();
    const h = (area.hint || '').toLowerCase();
    let n = (map.Deer || 0) * (SV.Run.difficulty().Animals || 1) * (h.includes('meadow') ? 1.5 : 1);
    n = Math.round(n);
    for (let i = 0; i < n; i++) area.deer.push(this.newDeer(area, R));
  },
  newDeer(area, R) {
    const rnd = R ? R.next : Math.random;
    const [x, y] = this.openSpot(area, rnd);
    const D = this.def();
    return { id: area.nextId++, x, y, tx: x, ty: y, state: 'graze', wait: rnd() * 4, angle: rnd() * 6.28, hp: D.Hp || 2,
      t: 0, lastTx: x, lastTy: y, lastBx: x, lastBy: y };
  },
  // A spot in the open, well away from camp.
  openSpot(area, rnd) {
    rnd = rnd || Math.random;
    const S = area.size;
    for (let i = 0; i < 60; i++) {
      const x = 120 + rnd() * (S - 240);
      const y = 120 + rnd() * (S - 240);
      if (SV.util.dist(x, y, area.cx, area.cy) < 520) continue;
      if (SV.World.inWater(area, x, y)) continue;
      if (area.objs.some((o) => o.solid && SV.util.dist(x, y, o.x, o.y) < 70)) continue;
      return [Math.round(x), Math.round(y)];
    }
    return [120, 120];
  },
  noticeRange(mode) {
    const D = this.def();
    const base = (D.Notice || {})[mode] || 390;
    return Math.max(100, base - SV.Run.level('hunting') * (D.NoticePerHuntLevel || 3)) * SV.Weather.noticeMul() * SV.Run.dif('NoticeMul');
  },
  // Real-time update. events: {flee(d), bed(d), blood()}
  update(area, dt, player, mode, events) {
    if (!area.deer) return;
    const D = this.def();
    const sp = SV.B().TrackSpacing || 58;
    const now = SV.now();
    for (const d of area.deer) {
      const pd = SV.util.dist(d.x, d.y, player.x, player.y);
      const notice = this.noticeRange(mode);
      d.t += dt;
      if (d.state === 'graze') {
        if (pd < notice) {
          d.state = 'alert';
          d.t = 0;
        } else this.wander(area, d, dt, D.Speed || 55);
      } else if (d.state === 'alert') {
        d.angle = Math.atan2(player.y - d.y, player.x - d.x);
        // Too close, or moving fast: it bolts. Standing still or sneaking further off calms it.
        if (pd < notice * 0.6 || mode === 'run') this.bolt(d, events);
        else if (pd > notice || (mode === 'sneak' && d.t > (D.CalmSeconds || 2.5))) {
          d.state = 'graze';
          d.wait = 2;
          d.t = 0;
        }
      } else if (d.state === 'flee' || d.state === 'wounded') {
        const wounded = d.state === 'wounded';
        const fast = d.t < (wounded ? 2.5 : D.FleeSeconds || 4);
        const speed = fast ? D.FleeSpeed || 520 : wounded ? D.WoundedSpeed || 150 : D.Speed * 2 || 110;
        if (fast || pd < notice * 0.7) {
          let away = Math.atan2(d.y - player.y, d.x - player.x);
          // Keep off the edge: steer along it.
          const S = area.size;
          if (d.x < 150 || d.x > S - 150 || d.y < 150 || d.y > S - 150) away = Math.atan2(S / 2 - d.y, S / 2 - d.x) + (Math.random() - 0.5);
          d.angle += SV.util.clamp(away - d.angle - Math.round((away - d.angle) / 6.283) * 6.283, -4 * dt, 4 * dt);
          [d.x, d.y] = SV.World.collide(area, d.x + Math.cos(d.angle) * speed * dt, d.y + Math.sin(d.angle) * speed * dt, 22);
        } else if (!wounded && pd > notice * 1.4) {
          d.state = 'graze';
          d.wait = 3;
          d.tx = d.x;
          d.ty = d.y;
        } else if (wounded) {
          [d.x, d.y] = SV.World.collide(area, d.x + Math.cos(d.angle) * speed * dt, d.y + Math.sin(d.angle) * speed * dt, 22);
        }
        if (wounded && d.t > (D.BedAfter || 9) && pd > notice * 0.5) {
          d.state = 'bedded';
          d.t = 0;
          if (events.bed) events.bed(d);
        }
      } else if (d.state === 'bedded') {
        // Lying down, weak: it only gets up when you come close without sneaking.
        if (pd < notice * (mode === 'sneak' ? 0.3 : 0.55)) {
          d.state = 'wounded';
          d.t = 1.5;
        }
      }
      if (SV.util.dist(d.x, d.y, d.lastTx, d.lastTy) >= sp * 1.3) {
        area.tracks.push({ x: Math.round(d.x), y: Math.round(d.y), a: Math.round(d.angle * 100) / 100, t: now, k: 'd' });
        d.lastTx = d.x;
        d.lastTy = d.y;
      }
      if (d.hp < (D.Hp || 2) && SV.util.dist(d.x, d.y, d.lastBx, d.lastBy) >= 34) {
        area.blood.push({ x: Math.round(d.x + (Math.random() - 0.5) * 14), y: Math.round(d.y + (Math.random() - 0.5) * 14), t: now });
        if (area.blood.length > 160) area.blood.shift();
        d.lastBx = d.x;
        d.lastBy = d.y;
      }
    }
    this.respawn(area, now);
  },
  wander(area, d, dt, speed) {
    if (d.wait > 0) {
      d.wait -= dt;
      return;
    }
    const dx = d.tx - d.x;
    const dy = d.ty - d.y;
    const dd = Math.hypot(dx, dy);
    if (dd < 8) {
      d.wait = 3 + Math.random() * 6;
      const a = Math.random() * Math.PI * 2;
      const r = 80 + Math.random() * 160;
      const S = area.size;
      d.tx = SV.util.clamp(d.x + Math.cos(a) * r, 140, S - 140);
      d.ty = SV.util.clamp(d.y + Math.sin(a) * r, 140, S - 140);
      if (SV.util.dist(d.tx, d.ty, area.cx, area.cy) < 450) {
        d.tx = d.x;
        d.ty = d.y;
      }
      return;
    }
    d.angle = Math.atan2(dy, dx);
    [d.x, d.y] = SV.World.collide(area, d.x + (dx / dd) * Math.min(dd, speed * dt), d.y + (dy / dd) * Math.min(dd, speed * dt), 22);
  },
  bolt(d, events) {
    d.state = d.hp < (this.def().Hp || 2) ? 'wounded' : 'flee';
    d.t = 0;
    if (events && events.flee) events.flee(d);
  },
  // A hit for dmg points. Returns 'dead', 'wounded' or null.
  hit(area, d, dmg) {
    d.hp -= dmg;
    if (d.hp <= 0) {
      area.deer.splice(area.deer.indexOf(d), 1);
      area.deerRespawns = area.deerRespawns || [];
      area.deerRespawns.push(SV.now() + (SV.B().DeerRespawnHours || 30));
      const D = this.def();
      area.objs.push({ id: area.nextId++, t: 'carcass', x: Math.round(d.x), y: Math.round(d.y), r: 30, a: d.angle, meat: D.DropQty || 3 });
      return 'dead';
    }
    d.state = 'wounded';
    d.t = 0;
    d.lastBx = d.x - 999;
    return 'wounded';
  },
  respawn(area, now) {
    if (!area.deerRespawns || !area.deerRespawns.length) return null;
    const due = area.deerRespawns.filter((t) => now >= t);
    if (!due.length) return null;
    area.deerRespawns = area.deerRespawns.filter((t) => now < t);
    const made = due.map(() => this.newDeer(area));
    area.deer.push(...made);
    if (this.onSpawn) for (const d of made) this.onSpawn(d);
    return made;
  },
  // Time passing away from the area (sleep, rest): deer move on to new grazing spots.
  offline(area, hours) {
    if (!area.deer) return;
    this.respawn(area, SV.now());
    for (const d of area.deer) {
      if (hours < 0.5 && d.state === 'bedded') continue;
      [d.x, d.y] = this.openSpot(area);
      d.tx = d.x;
      d.ty = d.y;
      d.lastTx = d.x;
      d.lastTy = d.y;
      d.state = 'graze';
      if (d.hp < (this.def().Hp || 2) && hours >= 6) d.hp = this.def().Hp || 2; // the wound closed
    }
    const life = SV.B().TrackLifeHours || 10;
    area.blood = (area.blood || []).filter((b) => SV.now() - b.t < life);
  },
};
