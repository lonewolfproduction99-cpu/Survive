// An iPad in Safari shows a Mac user agent, so Bridge's device type says "desktop". The game must still show the
// joystick and the round action button there. Then a touch laptop: desktop controls until the first touch,
// which switches to touch controls (and touch wording) for good.
module.exports = async (t) => {
  const { sleep, tapLabel, stick, evalG, waitFor, shot } = t;
  const fail = (m) => { throw new Error(m); };
  const info = await evalG(() => ({ bridge: window.bridge && window.bridge.device && window.bridge.device.type, platform: navigator.platform, touch: navigator.maxTouchPoints, desktop: gdjs.Survive.Device.desktop() }));
  console.log('device', JSON.stringify(info));
  if (info.bridge !== 'desktop') console.log('note: Bridge did not say desktop here, the iPad case is still checked by desktop()');
  if (info.desktop) fail('an iPad was given desktop controls');
  for (const tag of ['new', 'difficulty:normal', 'map:pinelake', 'profession:hunter', 'profession:go', 'extra:matches', 'extra:bottle_empty', 'start', 'search', 'headout', 'dir:0']) await tapLabel(tag);
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area', 20000);
  await sleep(1000);
  const hud = () => evalG(() => { const g = gdjs.Survive.game; return { desk: g.hud.desk, r: g.hud.actionR, help: !!g.hud.keyHelp, text: g.hud.actionText.getText() }; });
  let h = await hud();
  console.log('ipad hud', JSON.stringify(h));
  if (h.desk || h.r !== 96) fail('iPad hud is not the touch hud');
  // A touch laptop: Bridge says desktop and no touch seen yet.
  await evalG(() => { const D = gdjs.Survive.Device; D.touched = false; D.known = true; });
  await sleep(600);
  h = await hud();
  console.log('laptop hud', JSON.stringify(h));
  if (!h.desk || !h.text.startsWith('Space')) fail('desktop hud did not come up');
  await shot('96_laptop_before_touch');
  const p0 = await evalG(() => ({ ...gdjs.Survive.run.player }));
  await stick(1, 0, 900); // the first touch switches; the joystick then works
  await stick(1, 0, 900);
  await sleep(400);
  h = await hud();
  const p1 = await evalG(() => ({ ...gdjs.Survive.run.player }));
  console.log('after touch', JSON.stringify(h), 'moved', Math.round(p1.x - p0.x));
  if (h.desk || h.r !== 96) fail('a touch did not switch to touch controls');
  if (!(p1.x - p0.x > 40)) fail('the joystick did not walk after the switch');
  if (await evalG(() => gdjs.Survive.Device.say('Tap Cast')) !== 'Tap Cast') fail('touch wording not back');
  await shot('97_laptop_after_touch');
  // Death from cold names the right time of day (it said "in the night" at 9 in the morning).
  const causes = await evalG(() => { const SV = gdjs.Survive; const p = SV.run.player; const keep = { h: SV.run.hour, heat: p.heat, wet: p.wet, by: p.hurtBy };
    p.hurtBy = null; p.heat = 0; const out = [];
    for (const [h, w] of [[9, 100], [23, 100], [9, 0], [2, 0]]) { SV.run.hour = h; p.wet = w; out.push(SV.game.deathCause()); }
    SV.run.hour = keep.h; p.heat = keep.heat; p.wet = keep.wet; p.hurtBy = keep.by; return out; });
  console.log('cold deaths', JSON.stringify(causes));
  if (causes[0].includes('night') || !causes[1].includes('night') || causes[2] !== 'You froze to death.' || causes[3] !== 'The cold took you in the night.') fail('cold death text');
};
