// A real platform, stood in by a fake Bridge (tools/test/play.js): the menu waits for the saved data, which
// comes from platform storage in one call; saves go back there in batches and never to localStorage;
// game_ready is sent once the menu is up; interstitials at a new area and back to the menu, pausing the game
// while open; the care package through a rewarded ad.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, evalG, waitFor } = t;
  const fail = (m) => { throw new Error(m); };
  const calls = () => evalG(() => window.__fb.calls.slice());
  let c = await calls();
  console.log('calls at menu', JSON.stringify(c));
  const get = c.findIndex((x) => x[0] === 'get');
  const ready = c.findIndex((x) => x[0] === 'msg' && x[1] === 'game_ready');
  if (get < 0 || c[get][1].length !== 3) fail('one storage.get with all keys');
  if (ready < get) fail('game_ready before the data');
  // The language comes from Bridge: German is not in the game yet, so English.
  const lang = await evalG(() => ({ current: gdjs.Survive.Lang.current, platform: gdjs.Survive.Lang.platform, html: document.documentElement.lang }));
  console.log('language', JSON.stringify(lang));
  if (lang.platform !== 'de' || lang.current !== 'en' || lang.html !== 'en') fail('language');
  if (await evalG(() => { const SV = gdjs.Survive; SV.Platform.data().Languages = ['en', 'de']; const c = SV.Lang.pick(); SV.Platform.data().Languages = ['en']; SV.Lang.pick(); return c; }) !== 'de') fail('a supported language is not used');
  const board = await evalG(() => gdjs.Survive.Board.list());
  if (board.length !== 1 || board[0].score !== 4321) fail('board from platform storage');
  await tapLabel('board');
  await sleep(300);
  await shot('80_board_from_platform');
  await tapLabel('back');
  // Settings came from the platform (intro marked seen): New run goes straight to the setup.
  await start(t, 'hunter');
  // The new run is saved on arrival (the camp menu opens by itself, the player has not walked into camp).
  await sleep(2500);
  const early = (await calls()).filter((x) => x[0] === 'set' && x[1].includes('survive.run'));
  console.log('saved on arrival', early.length);
  if (!early.length) fail('a new run is not saved until the player walks into camp');
  await evalG(() => { gdjs.Survive.run.hour = 10; gdjs.Survive.game.openCamp(); gdjs.Survive.Run.save(); });
  await sleep(2500);
  c = await calls();
  const sets = c.filter((x) => x[0] === 'set');
  console.log('sets', JSON.stringify(sets));
  if (!sets.some((x) => x[1].includes('survive.run'))) fail('run not saved to the platform');
  const ls = await evalG(() => Object.keys(localStorage).filter((k) => k.startsWith('survive.')));
  console.log('localStorage keys', JSON.stringify(ls));
  if (ls.length) fail('wrote to localStorage');
  // The care package through a (fake) rewarded ad.
  await tapLabel('camp:care');
  await waitFor(() => gdjs.Survive.game.area.objs.some((o) => o.t === 'crate'), 5000);
  console.log('care via', JSON.stringify((await calls()).filter((x) => x[0] === 'rewarded')));
  // Travel: an interstitial; the new area waits while it is open.
  await evalG(() => gdjs.Survive.game.openCamp());
  await tapLabel('camp:travel');
  await tapLabel('travel:0');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area' && gdjs.Survive.Platform.adOpen, 8000);
  const h0 = await evalG(() => gdjs.Survive.run.hour);
  await sleep(600);
  const h1 = await evalG(() => gdjs.Survive.run.hour);
  console.log('during the ad: hour', h0, h1, 'halted', await evalG(() => gdjs.Survive.Platform.halted()));
  if (h1 !== h0) fail('time ran during the ad');
  await waitFor(() => !gdjs.Survive.Platform.adOpen, 5000);
  await sleep(600);
  if ((await evalG(() => gdjs.Survive.run.hour)) === h1) fail('time did not run after the ad');
  await shot('81_after_ad');
  // Back to the menu: another interstitial (Bridge itself decides whether it shows).
  await evalG(() => gdjs.Survive.game.openCamp());
  await tapLabel('camp:menu');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Menu', 20000);
  c = await calls();
  const inter = c.filter((x) => x[0] === 'interstitial').map((x) => x[1]);
  console.log('interstitials', JSON.stringify(inter));
  if (inter.join() !== 'new_area,menu') fail('interstitials ' + inter);
  if ((await evalG(() => Object.keys(localStorage).filter((k) => k.startsWith('survive.')))).length) fail('localStorage');
  console.log('platform keys', JSON.stringify(await evalG(() => Object.keys(window.__fb.store))));
};
