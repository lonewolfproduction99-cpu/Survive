// Desktop (Playgama 1.5): a mouse and keyboard in a landscape window, no touch screen. No joystick or round action
// button (a "Space" key hint instead), texts name keys and clicks; menus by mouse; WASD walks, Shift runs,
// Space picks up, B opens and closes the bag, Q switches weapon, a held mouse button draws the bow at the cursor.
module.exports = async (t) => {
  const { page, shot, sleep, evalG, waitFor, state } = t;
  const fail = (m) => { throw new Error(m); };
  const box = () => evalG(() => { const c = document.querySelector('canvas').getBoundingClientRect(); const g = gdjs.Survive.game.scene.getGame();
    return { x: c.left, y: c.top, w: c.width, h: c.height, gw: g.getGameResolutionWidth(), gh: g.getGameResolutionHeight() }; });
  const toPage = (r, gx, gy) => [r.x + (gx / r.gw) * r.w, r.y + (gy / r.gh) * r.h];
  const click = async (tag) => {
    for (let i = 0; i < 2; i++) {
      const h = await evalG((l) => gdjs.Survive.game.ui.findHit(l), tag);
      if (!h) fail('no button ' + tag);
      const before = await evalG(() => gdjs.Survive.tapCount);
      const [x, y] = toPage(await box(), h.x + h.w / 2, h.y + h.h / 2);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await sleep(80);
      await page.mouse.up();
      const t0 = Date.now();
      while (Date.now() - t0 < 2500) { if ((await evalG(() => gdjs.Survive.tapCount)) > before) { await sleep(200); return; } await sleep(50); }
    }
    fail('click lost: ' + tag);
  };
  const key = async (k, ms) => { await page.keyboard.down(k); await sleep(ms || 120); await page.keyboard.up(k); await sleep(250); };
  if (!(await evalG(() => gdjs.Survive.Device.desktop()))) fail('not seen as desktop');
  await sleep(2500);
  await shot('90_menu');
  for (const tag of ['new', 'difficulty:normal', 'map:pinelake', 'profession:hunter', 'profession:go', 'extra:matches', 'extra:bottle_empty', 'start', 'search', 'headout', 'dir:0']) await click(tag);
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area', 20000);
  await sleep(1200);
  const hud = await evalG(() => { const g = gdjs.Survive.game; return { desk: g.hud.desk, action: g.ui.findHit('action'), text: g.hud.actionText.getText(), help: g.hud.keyHelp && g.hud.keyHelp.getText() }; });
  console.log('hud', JSON.stringify(hud));
  if (!hud.desk || hud.action.w < 300 || !hud.text.startsWith('Space')) fail('desktop hud');
  // Leave camp and walk with the keys.
  await key('Space');
  await sleep(300);
  await click('camp:forage');
  await sleep(300);
  const p0 = await evalG(() => ({ ...gdjs.Survive.run.player }));
  await key('d', 700);
  const p1 = await evalG(() => ({ ...gdjs.Survive.run.player }));
  console.log('walk', Math.round(p1.x - p0.x));
  if (!(p1.x - p0.x > 60)) fail('D did not walk right');
  await page.keyboard.down('Shift');
  await page.keyboard.down('s');
  await sleep(500);
  const mode = (await state()).moveMode || (await evalG(() => gdjs.Survive.game.moveMode));
  await page.keyboard.up('s');
  await page.keyboard.up('Shift');
  console.log('shift+s mode', mode);
  if (mode !== 'run') fail('Shift did not run');
  // Space picks up a stick dropped at the feet.
  const sticks0 = await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const p = SV.run.player; const a = g.area;
    for (const q of a.objs.slice()) if (Math.hypot(q.x - p.x, q.y - p.y) < 200 && !q.solid && q.t !== 'hill') g.removeObj(q);
    const o = { id: a.nextId++, t: 'stick', x: p.x + 20, y: p.y, r: 12, a: 0 }; a.objs.push(o); g.view.addObj(o);
    return SV.Run.count('stick');
  });
  await sleep(300);
  console.log('target', (await state()).target);
  await key('Space');
  const sticks1 = await evalG(() => gdjs.Survive.Run.count('stick'));
  if (sticks1 !== sticks0 + 1) fail('Space did not pick up: ' + sticks0 + ' -> ' + sticks1);
  // B: the bag, open and shut.
  await key('b');
  if ((await state()).panel !== 'bag') fail('B did not open the bag');
  await shot('91_bag');
  await key('b');
  if ((await state()).panel) fail('B did not close the bag');
  // Q switches weapon; a held mouse button draws the bow at the cursor.
  await evalG(() => { const SV = gdjs.Survive; SV.Run.add('bow', 1); SV.Run.add('arrow', 5); SV.Run.add('spear', 1); SV.run.weapon = 'spear'; });
  await sleep(400);
  await key('q');
  const w = await evalG(() => gdjs.Survive.game.currentWeapon());
  console.log('after Q', w);
  if (w !== 'bow') fail('Q did not switch to the bow');
  // The cursor up and to the left of the player.
  const target = await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const L = g.scene.getLayer('');
    return { sx: p.x - 250 - L.getCameraX() + g.ui.W() / 2, sy: p.y - 250 - L.getCameraY() + g.ui.H() / 2 }; });
  const [mx, my] = toPage(await box(), target.sx, target.sy);
  await page.mouse.move(mx, my);
  const arrows0 = await evalG(() => gdjs.Survive.Run.count('arrow'));
  await page.mouse.down();
  await sleep(1500);
  const aim = await evalG(() => gdjs.Survive.game.aim && gdjs.Survive.game.aim.angle);
  await shot('92_aim_at_cursor');
  await page.mouse.up();
  await sleep(500);
  const arrows1 = await evalG(() => gdjs.Survive.Run.count('arrow'));
  console.log('aim angle', aim, 'arrows', arrows0, '->', arrows1);
  if (aim === null || Math.abs(aim - Math.atan2(-250, -250)) > 0.25) fail('bow did not aim at the cursor');
  if (arrows1 !== arrows0 - 1) fail('no arrow shot');
  // Desktop texts: keys and clicks, not taps and the stick.
  const said = await evalG(() => [gdjs.Survive.Device.say('Drag on the left of the screen to walk; push further to run.'), gdjs.Survive.Device.say('Tap Craft')]);
  console.log('said', JSON.stringify(said));
  if (!said[0].includes('WASD') || said[1] !== 'Click Craft') fail('desktop wording');
  await shot('93_field');
  await evalG(() => { gdjs.Survive.run.hour = 23; });
  await sleep(900);
  await shot('94_night');
  await evalG(() => gdjs.Survive.game.openCamp());
  await sleep(500);
  await shot('95_camp');
};
