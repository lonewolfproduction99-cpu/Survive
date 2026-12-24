// ===== Survive: areas (generation, objects, creek, regrowth) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// An area is a square map (Balance.AreaSize units) with the camp square in its centre. It is plain
// data in SV.run.area, so it is saved with the run; the Area scene draws it.
SV.now = () => SV.run.day * 24 + SV.run.hour; // absolute in-game hour

SV.World = {
  // kind: 'toward' (closer to rescue) or 'side' (a detour); hint biases what grows there
  generate(no, kind, hint, landId) {
    const B = SV.B();
    const map = SV.Run.map();
    const seed = (SV.run.seed + no * 7919) >>> 0;
    const R = SV.util.rng(seed);
    const S = B.AreaSize || 2000;
    const cx = S / 2;
    const cy = S / 2;
    const half = (B.CampSize || 280) / 2;
    const area = { seed, no, kind, hint: hint || '', size: S, cx, cy, objs: [], rabbits: [], tracks: [], traps: [],
      fire: { built: false, lit: false, fuel: 0 }, shelter: false, nextId: 1, lastHour: SV.now(), drops: [] };
    // Hints change the mix: a "berry" area has more bushes, a "stone" area more rocks...
    const h = (hint || '').toLowerCase();
    const mul = { trees: 1, bushes: 1, rocks: 1, rabbits: 1, mushrooms: 1, fish: 1 };
    if (h.includes('berr')) mul.bushes = 1.8;
    if (h.includes('stone') || h.includes('rock')) mul.rocks = 1.8;
    if (h.includes('rabbit') || h.includes('meadow') || h.includes('hare')) mul.rabbits = 1.8;
    if (h.includes('pine') || h.includes('firewood') || h.includes('coconut') || h.includes('woods')) mul.trees = 1.5;
    if (h.includes('mushroom')) mul.mushrooms = 1.8;
    if (h.includes('fish')) mul.fish = 1.8;
    // The land (Travel.Lands): meadows have hardly a tree, silent woods no animals, an empty plain almost nothing.
    const land = SV.Travel.land(landId || 'forest');
    const lm = Object.assign({}, land.Mul || {});
    area.land = land.Id;
    area.lm = lm;
    const L = (k) => (lm[k] === undefined ? 1 : lm[k]);
    for (const k of Object.keys(mul)) mul[k] *= L(k);

    // The creek: a wandering line across the area, kept away from the camp. On the island it is the
    // sea: a wide band along one edge of the area (salt: no drinking, but good fishing).
    const vertical = R.next() < 0.5;
    const side = R.next() < 0.5 ? -1 : 1;
    const cw = map.CreekWidth || 74;
    const off = map.CreekEdge ? side * (S / 2 - cw * 0.3) : side * R.range(380, 700);
    const pts = [];
    let drift = 0;
    const wander = map.CreekEdge ? 70 : 160;
    for (let t = -100; t <= S + 100; t += 160) {
      drift += R.range(-60, 60);
      drift = SV.util.clamp(drift, -wander, wander);
      pts.push(vertical ? [cx + off + drift, t] : [t, cy + off + drift]);
    }
    area.creek = { pts, w: cw, salt: !!map.Salt };
    area.fish = Math.round((map.Fish || 6) * mul.fish);
    area.fishMax = area.fish;

    const free = (x, y, r) => {
      if (x < 40 || y < 40 || x > S - 40 || y > S - 40) return false;
      if (Math.abs(x - cx) < half + 50 + r && Math.abs(y - cy) < half + 50 + r) return false;
      if (this.creekDist(area, x, y) < area.creek.w / 2 + r + 10) return false;
      for (const o of area.objs) {
        if (o.solid && SV.util.dist(x, y, o.x, o.y) < o.r + r + 18) return false;
      }
      return true;
    };
    const place = (t, n, r, extra, near) => {
      let made = 0;
      for (let tries = 0; tries < n * 30 && made < n; tries++) {
        let x;
        let y;
        if (near && near.length && R.next() < 0.75) {
          const c = R.pick(near);
          const a = R.range(0, Math.PI * 2);
          const d = R.range(c.r + 10, c.r + 90);
          x = c.x + Math.cos(a) * d;
          y = c.y + Math.sin(a) * d;
        } else {
          x = R.range(60, S - 60);
          y = R.range(60, S - 60);
        }
        if (!free(x, y, r)) continue;
        area.objs.push(Object.assign({ id: area.nextId++, t, x: Math.round(x), y: Math.round(y), r }, extra ? extra(R) : {}));
        made++;
      }
    };
    // Trees grow in clumps.
    const clumps = [];
    for (let i = 0; i < 7; i++) clumps.push({ x: R.range(150, S - 150), y: R.range(150, S - 150), r: 0 });
    const kinds = Object.entries(map.TreeKinds || { tree_pine: 2, tree_round: 1 });
    const treeKind = (r) => {
      let w = r.next() * kinds.reduce((t, k) => t + k[1], 0);
      for (const [k, n] of kinds) if ((w -= n) <= 0) return k;
      return kinds[0][0];
    };
    place('tree', Math.round((map.Trees || 50) * mul.trees), 34, (r) => {
      const kind = treeKind(r);
      // Palms carry coconuts: shake them down.
      return Object.assign({ solid: true, size: r.range(0.85, 1.25), chops: 0, kind }, kind === 'tree_palm' ? { nuts: B.PalmNuts || 2, nutsAt: 0 } : {});
    }, clumps);
    const trees = area.objs.filter((o) => o.t === 'tree');
    place('rock', Math.round((map.Rocks || 20) * mul.rocks * 0.45), 26, (r) => ({ solid: true, size: r.range(0.8, 1.3) }));
    const maxB = 4;
    // Which berries: Maps[].BerryKinds weights (red raspberries, orange cloudberries, white snowberries).
    const bkw = Object.entries(map.BerryKinds || { red: 3, orange: 1, white: 1 }).filter(([, w]) => w > 0);
    const berryKind = (r) => {
      if (SV.run.tutorial) return 'red'; // the intro teaches the red ones
      let w = r.next() * bkw.reduce((t, k) => t + k[1], 0);
      for (const [k, n] of bkw) if ((w -= n) <= 0) return k;
      return bkw[0][0];
    };
    place('bush', Math.round((map.Bushes || 24) * mul.bushes), 24, (r) => ({ berries: maxB, max: maxB, regrowAt: 0, bk: berryKind(r) }));
    place('stick', Math.round((map.Sticks || 30) * L('sticks')), 10, (r) => ({ a: r.range(0, Math.PI) }), trees);
    place('stone', Math.round((map.Rocks || 20) * (mul.rocks / L('rocks')) * L('stones') * 0.7), 9);
    place('grass', Math.round((map.Grass || 24) * L('grass')), 14);
    place('mushroom', Math.round((map.Mushrooms || 10) * mul.mushrooms), 9, (r) => ({ red: r.next() < 0.35 }), trees);
    place('herb', Math.round((map.Herbs || 0) * L('herbs')), 10);
    // Fresh water where the creek is salt (or none): small springs.
    place('spring', map.Springs || 0, 40);
    place('burrow', Math.round((map.Burrows || 3) * L('burrows')), 16);
    // Some areas have a hill: climb it to see where you are and which way the road lies.
    if (R.next() < Math.min(0.95, SV.Run.dif('LookoutChance', 0.5) * (map.LookoutMul || 1))) place('hill', 1, 105, (r) => ({ solid: true, size: 1 }));
    // A few sticks and stones right outside camp, so the first fire is in reach.
    for (let i = 0; i < 4; i++) {
      const a = R.range(0, Math.PI * 2);
      const x = cx + Math.cos(a) * (half + 90);
      const y = cy + Math.sin(a) * (half + 90);
      if (free(x, y, 10)) area.objs.push({ id: area.nextId++, t: i < 3 ? 'stick' : 'grass', x: Math.round(x), y: Math.round(y), r: 10, a: R.range(0, 3) });
    }
    // Rabbits live around the burrows.
    const burrows = area.objs.filter((o) => o.t === 'burrow');
    const nRabbits = mul.rabbits <= 0 ? 0 : Math.max(1, Math.round((map.Rabbits || 5) * mul.rabbits * (SV.Run.difficulty().Animals || 1)));
    for (let i = 0; i < nRabbits && burrows.length; i++) {
      const b = burrows[i % burrows.length];
      area.rabbits.push(SV.Animals.newRabbit(area, b, R));
    }
    // Fresh tracks already on the ground from the morning, so the runs between burrows and bushes show.
    SV.Animals.seedTracks(area, R);
    // Deer graze in the open, away from camp.
    SV.Deer.populate(area, R);
    // Boars, foxes and maybe a bear (wolves come at night).
    SV.Beasts.populate(area, R);
    return area;
  },

  // The berry a bush gives (older saves: raspberries).
  berryOf(o) {
    return ((SV.B().BerryKinds || {})[o.bk || 'red']) || 'berries';
  },
  // Distance from (x, y) to the creek's middle line.
  creekDist(area, x, y) {
    const p = area.creek && area.creek.pts;
    if (!p) return 1e9;
    let best = 1e9;
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[i + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const t = SV.util.clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
    }
    return best;
  },
  inWater(area, x, y) {
    return this.creekDist(area, x, y) < area.creek.w / 2;
  },
  // Close enough to the creek (or the sea) to drink or fish.
  nearWater(area, x, y) {
    return this.creekDist(area, x, y) < area.creek.w / 2 + (SV.B().InteractRange || 70);
  },
  // The spring within reach, if any.
  nearSpring(area, x, y) {
    const R = SV.B().InteractRange || 70;
    return area.objs.find((o) => o.t === 'spring' && SV.util.dist(x, y, o.x, o.y) < R + 20) || null;
  },
  // Fresh water to drink here: the creek unless it is the sea, or a spring.
  nearFresh(area, x, y) {
    return (!area.creek.salt && this.nearWater(area, x, y)) || !!this.nearSpring(area, x, y);
  },
  inCamp(area, x, y) {
    const half = (SV.B().CampSize || 280) / 2;
    return Math.abs(x - area.cx) <= half && Math.abs(y - area.cy) <= half;
  },
  remove(area, obj) {
    const i = area.objs.indexOf(obj);
    if (i >= 0) area.objs.splice(i, 1);
  },
  // Solid things the player walks around: tree trunks and rocks.
  collide(area, x, y, r) {
    for (const o of area.objs) {
      if (!o.solid) continue;
      const rr = (o.t === 'tree' ? 14 : o.r * (o.size || 1) * 0.9) + r;
      const d = SV.util.dist(x, y, o.x, o.y);
      if (d < rr && d > 0.001) {
        x = o.x + ((x - o.x) / d) * rr;
        y = o.y + ((y - o.y) / d) * rr;
      }
    }
    const S = area.size;
    return [SV.util.clamp(x, 20, S - 20), SV.util.clamp(y, 20, S - 20)];
  },
  // Time passing in the area: berries regrow, sticks fall under trees, old tracks fade.
  // Returns the objects that changed (so the scene can redraw them).
  regrow(area, now) {
    const B = SV.B();
    const changed = [];
    for (const o of area.objs) {
      if (o.t === 'bush' && o.berries < o.max && now >= o.regrowAt) {
        o.berries++;
        o.regrowAt = now + (B.BerryRegrowHours || 8) * SV.Run.dif('RegrowMul');
        changed.push(o);
      }
      if (o.t === 'tree' && o.nuts !== undefined && o.nuts < (B.PalmNuts || 2) && now >= o.nutsAt) {
        o.nuts++;
        o.nutsAt = now + (B.PalmRegrowHours || 24) * SV.Run.dif('RegrowMul');
      }
    }
    // Fish come back slowly to a fished-out stretch of water.
    if (area.fishMax !== undefined) {
      const every = (B.FishRegrowHours || 5) * SV.Run.dif('RegrowMul');
      if (area.fish >= area.fishMax) area.fishAt = 0;
      else if (!area.fishAt) area.fishAt = now + every;
      else if (now >= area.fishAt) {
        area.fish++;
        area.fishAt = now + every;
      }
    }
    const span = now - (area.lastStickHour || area.lastHour || now);
    if (span >= 1) {
      area.lastStickHour = now;
      const trees = area.objs.filter((o) => o.t === 'tree');
      const chance = Math.min(1, span / ((B.StickDropHours || 10) * SV.Run.dif('RegrowMul')));
      for (const t of trees) {
        if (Math.random() < chance * 0.25) {
          const a = Math.random() * Math.PI * 2;
          const x = t.x + Math.cos(a) * 46;
          const y = t.y + Math.sin(a) * 46;
          if (!this.inWater(area, x, y) && !this.inCamp(area, x, y)) {
            const o = { id: area.nextId++, t: 'stick', x: Math.round(x), y: Math.round(y), r: 10, a: Math.random() * 3 };
            area.objs.push(o);
            changed.push(o);
          }
        }
      }
    }
    const life = B.TrackLifeHours || 10;
    area.tracks = area.tracks.filter((k) => now - k.t < life);
    return changed;
  },
};
