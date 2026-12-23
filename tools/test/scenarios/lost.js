// Getting lost and miles: many trial walks from a copy of the run, with and without a look from the rock,
// on the road and on a detour; then the travel panel and a real walk (miles and hours counted).
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, state, evalG, waitFor } = t;
  const fail = (m) => { throw new Error(m); };
  await start(t, 'hunter');
  const r = await evalG(() => {
    const SV = gdjs.Survive;
    const keep = JSON.stringify(SV.run);
    const out = {};
    for (const scouted of [false, true]) {
      for (const kind of ['toward', 'side']) {
        let closer = 0; let same = 0; let further = 0; const n = 120;
        for (let i = 0; i < n; i++) {
          SV.run = JSON.parse(keep);
          SV.run.area.scouted = scouted;
          const before = SV.run.remaining;
          SV.Travel.go({ dir: 'North', kind, hint: '', look: 'Forest', hours: 3, miles: 6 });
          const d = SV.run.remaining - before;
          if (d < 0) closer++; else if (d > 0) further++; else same++;
        }
        out[(scouted ? 'scouted ' : 'blind ') + kind] = { closer, same, further };
      }
    }
    SV.run = JSON.parse(keep);
    SV.game.area = SV.run.area;
    return { out, remaining: SV.run.remaining, map: SV.Run.map().Areas };
  });
  console.log('trials (120 each):', JSON.stringify(r.out), 'start remaining', r.remaining, 'map areas', r.map);
  const o = r.out;
  if (o['scouted toward'].closer !== 120) fail('a scouted road walk should always get closer');
  if (o['blind toward'].same < 10 || o['blind toward'].same > 55) fail('blind road walk stray rate off: ' + o['blind toward'].same);
  if (o['blind side'].further < 10 || o['blind side'].further > 45) fail('blind detour lost rate off');
  if (o['scouted side'].further >= o['blind side'].further) fail('a look from the rock should help on detours');
  // The first walk (a random way) may already have been toward the road: one area fewer.
  if (r.remaining < r.map - 1) fail('journey not longer: ' + r.remaining + ' of ' + r.map);
  // The travel panel shows miles and hours; a real walk counts them.
  await tapLabel('camp:travel');
  await sleep(400);
  await shot('97_travel_miles');
  const ways = await evalG(() => gdjs.Survive.Travel.paths(gdjs.Survive.game.area).map((o) => gdjs.Survive.Travel.wayText(o)));
  console.log('ways', JSON.stringify(ways));
  if (!ways.every((w) => /^\d+(\.5)? mi · [\d.]+ h$/.test(w))) fail('way text');
  await tapLabel('travel:0');
  await waitFor(() => gdjs.Survive.run.areaNo === 2 && gdjs.Survive.game.debugState().scene === 'Area', 20000);
  await sleep(800);
  const s = await evalG(() => ({ miles: gdjs.Survive.run.miles, hours: gdjs.Survive.run.hoursWalked, known: gdjs.Survive.Travel.knownText() }));
  console.log('after a walk', JSON.stringify(s));
  await shot('98_after_walk');
  if (!(s.miles > 0 && s.hours > 0)) fail('miles not counted');
};
