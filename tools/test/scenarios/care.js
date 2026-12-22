// The care package (rewarded ad: TEST mode here, no ad) and the Best runs board: the camp button, the crate
// falling on its parachute, opening it, once a day; then a death gives a score, kept on the Best runs screen.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, state, evalG, waitFor } = t;
  const fail = (m) => { throw new Error(m); };
  await start(t, 'hunter');
  await evalG(() => { gdjs.Survive.run.hour = 10; gdjs.Survive.game.openCamp(); });
  await sleep(400);
  await shot('100_camp_care');
  const mode = await evalG(() => ({ mode: gdjs.Survive.Platform.rewardedMode(), bridge: !!window.bridge, init: !!(window.bridge && window.bridge.isInitialized),
    platform: window.bridge && window.bridge.platform && window.bridge.platform.id, board: gdjs.Survive.Platform.boardType() }));
  console.log('platform', JSON.stringify(mode));
  if (!(await evalG(() => !!gdjs.Survive.game.ui.findHit('camp:care')))) fail('no care package button');
  const before = await evalG(() => Object.assign({}, gdjs.Survive.run.inv));
  await tapLabel('camp:care');
  await evalG(() => { const g = gdjs.Survive.game; const o = g.area.objs.find((x) => x.t === 'crate'); const p = gdjs.Survive.run.player; p.x = o.x + 120; p.y = o.y - 60; });
  await sleep(350);
  await shot('101_care_falling');
  let c = await evalG(() => gdjs.Survive.game.area.objs.filter((o) => o.t === 'crate').map((o) => ({ x: o.x, y: o.y, fall: o.fall, got: o.got, note: o.note })));
  console.log('crate', JSON.stringify(c));
  if (c.length !== 1 || !(c[0].fall > 0)) fail('no falling crate');
  await waitFor(() => gdjs.Survive.game.area.objs.some((o) => o.t === 'crate' && !(o.fall > 0)), 10000);
  await evalG((o) => { const p = gdjs.Survive.run.player; p.x = o.x + 30; p.y = o.y + 10; }, c[0]);
  await sleep(500);
  await shot('102_care_landed');
  const tg = (await state()).target;
  console.log('target', tg);
  if (tg !== 'obj:Open the crate') fail('target ' + tg);
  await tapLabel('action');
  await sleep(400);
  await shot('103_care_open');
  const after = await evalG(() => Object.assign({}, gdjs.Survive.run.inv));
  for (const [id, n] of Object.entries(c[0].got)) if ((after[id] || 0) - (before[id] || 0) < n) fail('missing ' + id);
  await tapLabel('care:take');
  await evalG(() => gdjs.Survive.game.openCamp());
  await sleep(300);
  const st = await evalG(() => gdjs.Survive.game.careState());
  console.log('again:', JSON.stringify(st));
  if (st.can) fail('a second package the same day');
  await evalG(() => gdjs.Survive.game.closePanel());
  // A death: scored and kept.
  await evalG(() => { const SV = gdjs.Survive; SV.run.miles = 21; SV.run.day = 3; SV.run.player.health = 0; SV.game.die(); });
  await waitFor(() => !!gdjs.Survive.run.over, 5000);
  await sleep(600);
  await shot('104_end_score');
  const b = await evalG(() => ({ list: gdjs.Survive.Board.list(), scored: gdjs.Survive.run.scored }));
  console.log('board', JSON.stringify(b));
  if (b.list.length !== 1 || b.list[0].score !== 21 * 10 + 3 * 50) fail('score');
  await tapLabel('end:menu');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Menu', 20000);
  await sleep(800);
  await shot('105_title');
  await tapLabel('board');
  await sleep(400);
  await shot('106_best_runs');
};
