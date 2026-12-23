// The Scout's travel texts: on the "Which way?" screen (a hunch from the high Navigation) and on the Travel
// panel after a treetop look, every way's text wraps onto lines of a readable size (>= 22 px) and stays inside
// its button. Run it narrow too (VW=340 VH=760).
const start = require('./_start');
module.exports = async (t) => {
  const { sleep, evalG, tapLabel, waitFor, shot } = t;
  const fail = (m) => { throw new Error(m); };
  // Texts drawn inside each "prefix:i" button: font size and whether they stay inside it.
  const check = (who, prefix) => evalG(([who, prefix]) => {
    const SV = gdjs.Survive; const ui = SV.game.ui;
    const out = [];
    for (const h of ui.hits.filter((x) => x.tag.startsWith(prefix) && /:\d+$/.test(x.tag))) {
      for (const objs of Object.values(ui.groups)) for (const o of objs) {
        if (!o.getText || o.getX() < h.x || o.getX() > h.x + h.w || o.getY() < h.y || o.getY() > h.y + h.h) continue;
        out.push({ tag: h.tag, text: o.getText(), size: o.getCharacterSize(), inside: o.getX() + o.getWidth() <= h.x + h.w + 1 && o.getY() + o.getHeight() <= h.y + h.h + 1 });
      }
    }
    return out;
  }, [who, prefix]);
  const verify = (name, rows) => {
    console.log(name, JSON.stringify(rows));
    if (rows.length < 6) fail(name + ': texts not found');
    for (const r of rows) {
      if (r.size < 22) fail(name + ': text too small (' + r.size + 'px): ' + r.text);
      if (!r.inside) fail(name + ': text out of its button: ' + r.text);
    }
  };
  await tapLabel('new');
  await tapLabel('difficulty:normal');
  await tapLabel('map:pinelake');
  await tapLabel('profession:scout');
  await tapLabel('profession:go');
  await tapLabel('extra:matches');
  await tapLabel('extra:bottle_empty');
  await tapLabel('start');
  await tapLabel('search');
  await tapLabel('headout');
  await sleep(500);
  // Make sure one way has the hunch, with the longest look.
  await evalG(() => { const m = gdjs.Survive.game; m.options.forEach((o) => { o.look = 'The ground falls away'; }); m.options[0].hunch = true; m.go('direction'); });
  await sleep(500);
  verify('which way', await check('menu', 'dir:'));
  const subSize = await evalG(() => { const objs = gdjs.Survive.game.ui.groups.screen.filter((o) => o.getText && o.getText().startsWith('One of them')); return objs[0].getCharacterSize(); });
  if (subSize < 20) fail('the "Which way?" line is too small: ' + subSize);
  await shot('80_which_way');
  await tapLabel('dir:0');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area', 20000);
  await sleep(1000);
  // A look from a treetop, the longest hints, then the Travel panel.
  await evalG(() => { const SV = gdjs.Survive; const g = SV.game; SV.run.hour = 11; SV.run.weather.kind = 'clear'; SV.run.player.energy = 90;
    g.climb(null, true); const ps = SV.Travel.paths(g.area); ps.forEach((o, i) => { o.hint = i % 2 ? 'The valley opens towards distant power lines' : 'Thick berry bushes along a stream'; o.miles = 12.5; o.hours = 6.5; }); g.openTravel(); });
  await sleep(600);
  verify('travel', await check('game', 'travel:'));
  const saw = await evalG(() => gdjs.Survive.game.ui.groups.panel.map((o) => o.getText && o.getText()).filter((x) => x && x.startsWith('You saw')));
  if (!saw.length || !saw[0].includes('treetop')) fail('travel panel after a treetop: ' + saw);
  await shot('81_travel_scouted');
  // The treetop view with the same long hints: wrapped at 24 px, nothing past the panel's edge.
  const look = await evalG(() => { const g = gdjs.Survive.game; g.lookoutTree = true; g.openLookout();
    const objs = g.ui.groups.panel.filter((o) => o.getText && o.getText().startsWith('The valley opens'));
    const o = objs[0]; return { size: o.getCharacterSize(), right: o.getX() + o.getWidth(), edge: g.ui.W() - 30 }; });
  console.log('treetop', JSON.stringify(look));
  if (look.size < 22 || look.right > look.edge) fail('treetop hint: ' + JSON.stringify(look));
  await shot('82_treetop');
};
