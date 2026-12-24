// Lands (Travel.Lands): each way leads to a kind of land its walking description names. Meadows have
// hardly a tree, rocky ground no plants, silent woods no animals, an empty plain almost nothing. Barren
// lands never on Pine Lake, more often on harder maps and difficulties. Screenshots walk into a meadow
// and an empty plain through the Travel panel.
const start = require('./_start');
module.exports = async (t) => {
  const { sleep, evalG, tapLabel, waitFor, shot } = t;
  const fail = (m) => { throw new Error(m); };
  await start(t, 'hunter', 'hard', 'mountain');
  const counts = await evalG(() => {
    const SV = gdjs.Survive;
    const out = {};
    for (const l of SV.Travel.lands()) {
      const a = SV.World.generate(500 + out.length, 'side', '', l.Id);
      const n = (k) => a.objs.filter((o) => o.t === k).length;
      out[l.Id] = { trees: n('tree'), bushes: n('bush'), mushrooms: n('mushroom'), herbs: n('herb'), rocks: n('rock'), stones: n('stone'),
        sticks: n('stick'), rabbits: a.rabbits.length, deer: a.deer.length, beasts: a.beasts.length };
    }
    return out;
  });
  for (const [k, v] of Object.entries(counts)) console.log(k.padEnd(7), JSON.stringify(v));
  const c = counts;
  if (c.meadow.trees > 6 || c.forest.trees < 20) fail('meadow should have hardly a tree');
  if (c.rocky.bushes || c.rocky.mushrooms || c.rocky.herbs) fail('rocky ground should have no plants');
  if (c.rocky.rocks <= c.forest.rocks) fail('rocky ground should have more rocks');
  if (c.silent.rabbits || c.silent.deer || c.silent.beasts) fail('silent woods should have no animals');
  if (c.empty.trees || c.empty.bushes || c.empty.deer || c.empty.beasts || c.empty.mushrooms) fail('the empty plain should be empty');
  // Which lands each map and difficulty gives.
  const freq = await evalG(() => {
    const SV = gdjs.Survive;
    const keep = [SV.run.map, SV.run.difficulty];
    const out = {};
    for (const [m, d] of [['pinelake', 'normal'], ['mountain', 'normal'], ['mountain', 'hard']]) {
      SV.run.map = m; SV.run.difficulty = d;
      const f = {};
      let barren = 0;
      for (let i = 0; i < 3000; i++) { const l = SV.Travel.pickLand(); f[l.Id] = (f[l.Id] || 0) + 1; if (l.Barren) barren++; }
      out[m + '/' + d] = { barren: Math.round(barren / 30) + '%', f };
    }
    // Ways out: the look names the land.
    SV.run.map = 'mountain';
    const ways = [];
    for (let i = 0; i < 40; i++) for (const o of SV.Travel.options()) ways.push([o.land, o.look, o.hint]);
    [SV.run.map, SV.run.difficulty] = keep;
    return { out, ways };
  });
  console.log(JSON.stringify(freq.out));
  if (freq.out['pinelake/normal'].barren !== '0%') fail('barren land on Pine Lake');
  if (parseInt(freq.out['mountain/hard'].barren) <= parseInt(freq.out['mountain/normal'].barren)) fail('Hard should have more barren land');
  const looks = {};
  for (const [land, look, hint] of freq.ways) (looks[land] = looks[land] || new Set()).add(look + ' | ' + hint);
  for (const [k, v] of Object.entries(looks)) console.log(k, [...v].slice(0, 4).join(' ;; '));
  // The look and a land-seen hint are the land's own texts for the mountain (snow).
  const lands = await evalG(() => gdjs.Survive.Travel.lands().map((l) => ({ id: l.Id, looks: (l.Looks || {}).snow || (l.Looks || {}).default || [], seen: (l.Seen || {}).snow || (l.Seen || {}).default || [] })));
  const allSeen = [].concat(...lands.map((l) => l.seen));
  for (const [land, look, hint] of freq.ways) {
    const L = lands.find((l) => l.id === land);
    if (L.looks.length && !L.looks.includes(look)) fail('look "' + look + '" does not match ' + land);
    if (allSeen.includes(hint) && !L.seen.includes(hint)) fail('hint "' + hint + '" does not match ' + land);
  }
  // Walk into a meadow, then an empty plain, through the Travel panel.
  for (const land of ['meadow', 'empty']) {
    await evalG((land) => { const SV = gdjs.Survive; const g = SV.game; const a = g.area;
      SV.run.player.x = a.cx; SV.run.player.y = a.cy; SV.run.hour = 10; SV.run.weather.kind = 'clear';
      const L = SV.Travel.land(land);
      a.paths = [{ dir: 'North', kind: 'side', land, hint: SV.Travel.themed(L.Seen)[0], look: SV.Travel.lookFor(L, []), hours: 2, miles: 4 }];
      g.openTravel(); }, land);
    await sleep(300);
    await shot('96_way_' + land);
    await tapLabel('travel:0');
    await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area' && gdjs.Survive.game.area && gdjs.Survive.game.area.land, 20000);
    await sleep(1500);
    await evalG(() => { const g = gdjs.Survive.game; g.closePanel(); const p = gdjs.Survive.run.player; p.y += 420; });
    await sleep(800);
    const got = await evalG(() => gdjs.Survive.game.area.land);
    if (got !== land) fail('walked into ' + got + ', not ' + land);
    await shot('97_in_' + land);
  }
};
