// ===== Survive: weather (clear, cloudy, rain, storm, fog), wet clothes, rain on the fire =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// The weather belongs to the run (it follows you between areas) and changes every few hours along
// the chain in Weather.Kinds[].Next. The next kind is chosen in advance, so the sky can warn you an
// hour before rain, a storm or fog. Rain soaks you unless you are under the lean-to (in camp) or a
// tree; wet clothes chill you (Weather.WetChill °C when soaked) and dry slowly, fast by a fire.
// Rain makes the fire burn faster; a storm can put out a fire that has no lean-to beside it.
SV.Weather = {
  W() {
    return SV.data.weather || {};
  },
  state() {
    const run = SV.run;
    if (!run.weather) {
      const start = this.W().Start || 'clear';
      run.weather = { kind: start, until: SV.now() + this.span(start), next: this.pickNext(start), warned: false };
    }
    return run.weather;
  },
  def(kind) {
    return (this.W().Kinds || {})[kind || this.state().kind] || { Name: 'Clear', Temp: 0, Rain: 0 };
  },
  span(kind) {
    const h = this.def(kind).Hours || [3, 6];
    return h[0] + Math.random() * (h[1] - h[0]);
  },
  pickNext(kind) {
    // Harder difficulties bring more rain, storms and fog.
    const bad = SV.run ? SV.Run.dif('WeatherBad') : 1;
    const next = Object.assign({}, this.def(kind).Next || { clear: 1 });
    for (const k of ['rain', 'storm', 'fog']) if (next[k]) next[k] *= bad;
    // Some maps lean one way: the swamp has more rain and fog (Maps[].WeatherMul).
    const mapMul = (SV.run && SV.Run.map().WeatherMul) || {};
    for (const [k, m] of Object.entries(mapMul)) if (next[k]) next[k] *= m;
    const total = Object.values(next).reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (const [k, w] of Object.entries(next)) {
      r -= w;
      if (r <= 0) return k;
    }
    return Object.keys(next)[0];
  },
  kind() {
    return this.state().kind;
  },
  name() {
    if (this.snowing()) return this.rain() >= 2 ? 'Blizzard' : 'Snow';
    return this.def().Name || this.kind();
  },
  // On a snowy map (the mountain) rain falls as snow: it soaks you less, and fills bottles with snow
  // that must be melted at the fire.
  snowing() {
    return this.raining() && !!(SV.run && SV.Run.map().Snow);
  },
  // A weather message, with the snowy version where there is one (Weather.Warn/Begins "snow", "blizzard").
  text(table, kind) {
    const W = this.W();
    if (SV.run && SV.Run.map().Snow) {
      const k = kind === 'rain' ? 'snow' : kind === 'storm' ? 'blizzard' : null;
      if (k && (W[table] || {})[k]) return W[table][k];
    }
    return (W[table] || {})[kind];
  },
  rain() {
    return this.def().Rain || 0; // 0 dry, 1 rain, 2 storm
  },
  raining() {
    return this.rain() > 0;
  },
  fog() {
    return !!this.def().Fog;
  },
  tempOffset() {
    return SV.run ? this.def().Temp || 0 : 0;
  },
  // Rain and fog hide your noise and shape: animals notice you later.
  noticeMul() {
    return (this.W().Notice || {})[this.kind()] || 1;
  },
  // Messages for the scene (warnings and changes), drained by the Area scene.
  pending: [],
  drain() {
    const m = this.pending;
    this.pending = [];
    return m;
  },
  // Game time passes (called from SV.Run.advance).
  advance() {
    if (!SV.run || !SV.data || !SV.data.weather) return;
    const W = this.W();
    const s = this.state();
    const now = SV.now();
    if (!s.warned && s.next !== s.kind && this.text('Warn', s.next) && now >= s.until - (W.WarnHours || 1)) {
      s.warned = true;
      this.pending.push([this.text('Warn', s.next), SV.C.accent]);
    }
    let guard = 0;
    while (now >= s.until && guard++ < 50) {
      const was = s.kind;
      s.kind = s.next;
      s.until += this.span(s.kind);
      s.next = this.pickNext(s.kind);
      s.warned = false;
      if (s.kind !== was && this.text('Begins', s.kind)) this.pending.push([this.text('Begins', s.kind), this.raining() ? SV.C.water : SV.C.text]);
    }
  },
  // How much rain reaches you here: 0 under the lean-to in camp, less under a tree.
  cover(area, x, y) {
    if (!area) return 1;
    if (area.shelter && SV.World.inCamp(area, x, y)) return 0;
    for (const o of area.objs) {
      if (o.t === 'tree' && SV.util.dist(x, y, o.x, o.y) < 46 * (o.size || 1)) return this.W().TreeCover || 0.35;
    }
    return 1;
  },
  underCover(area, x, y) {
    return this.cover(area, x, y) < 1;
  },
  // Clothes get wet in rain and in the creek, and dry out otherwise (fast next to a lit fire).
  wetTick(hours, area, p) {
    const W = this.W();
    const B = SV.B();
    p.wet = p.wet || 0;
    const wading = area && SV.World.inWater(area, p.x, p.y);
    const rain = this.rain() * (area ? this.cover(area, p.x, p.y) : 1);
    if (wading) p.wet += (W.WetPerHourWading || 400) * hours;
    if (rain > 0) p.wet += (W.WetPerHourRain || 55) * rain * hours * (this.snowing() ? W.SnowWet || 0.4 : 1);
    else if (!wading) {
      let dry = (W.DryPerHour || 12) * (this.fog() ? 0.5 : 1);
      if (area && area.fire.lit && SV.util.dist(p.x, p.y, area.cx, area.cy) < (B.FireRadius || 230)) dry += W.DryFirePerHour || 70;
      p.wet -= dry * hours;
    }
    p.wet = SV.util.clamp(p.wet, 0, 100);
  },
  // °C that wet clothes take off how warm it feels.
  chill(p) {
    return ((p && p.wet) || 0) / 100 * (this.W().WetChill || 9);
  },
  fireBurnMul(area) {
    const W = this.W();
    const r = this.rain();
    if (!r) return 1;
    const m = r >= 2 ? W.FireStormBurn || 2.5 : W.FireRainBurn || 1.5;
    return area && area.shelter ? 1 + (m - 1) * 0.5 : m; // the lean-to keeps some rain off
  },
  // A storm can drown a fire with no lean-to beside it.
  stormPutsOut(area, hours) {
    return this.rain() >= 2 && !(area && area.shelter) && Math.random() < (this.W().StormOutPerHour || 0.6) * hours;
  },
  // Matches and the fire plow struggle in the rain without the lean-to.
  wetFire(area) {
    return this.raining() && !(area && area.shelter);
  },
};
