// Release maps: only Maps[].Released can be picked (Pine Lake and Mountain Pass); the others are greyed out with
// a "Coming soon" badge, and tapping one does nothing. This is the only scenario without window.SV_TEST_ALL_MAPS.
const start = require('./_start');
module.exports = async (t) => {
  const { sleep, evalG, tapLabel, shot, state } = t;
  const fail = (m) => { throw new Error(m); };
  for (let i = 0; i < 4 && !(await evalG(() => gdjs.Survive.game.ui.findHit('difficulty:normal'))); i++) {
    await tapLabel('new');
    await sleep(400);
  }
  await tapLabel('difficulty:normal');
  await sleep(300);
  const cards = await evalG(() => gdjs.Survive.game.ui.hits.filter((h) => h.tag.startsWith('map:')).map((h) => [h.tag, !!h.disabled, Math.round(h.y)]));
  console.log('map cards', JSON.stringify(cards));
  const released = await evalG(() => gdjs.Survive.data.maps.filter((m) => m.Released).map((m) => 'map:' + m.Id));
  for (const [tag, dis] of cards) if (released.includes(tag) === dis) fail(tag + (dis ? ' locked' : ' open'));
  if (cards.length !== 4 || cards.filter((c) => !c[1]).length !== released.length) fail('cards ' + JSON.stringify(cards));
  if (cards[0][1] || cards[1][1]) fail('released maps should be listed first');
  await shot('90_maps_coming_soon');
  // Tapping a Coming soon card stays on the map screen.
  const locked = cards.find((c) => c[1])[0];
  await t.tapGame(...(await evalG((tg) => { const h = gdjs.Survive.game.ui.hits.find((x) => x.tag === tg); return [h.x + h.w / 2, h.y + h.h / 2]; }, locked)));
  await sleep(500);
  const still = await evalG(() => gdjs.Survive.game.screen);
  if (still !== 'map') fail('a locked map opened: ' + still);
  // Mountain Pass can be played.
  await tapLabel('back'); // to difficulty
  await sleep(300);
  await tapLabel('back'); // to the title
  await sleep(500);
  await start(t, 'hunter', 'normal', 'mountain');
  const s = await evalG(() => gdjs.Survive.run.map);
  console.log('playing', s);
  if (s !== 'mountain') fail('not on the mountain: ' + s);
};
