// Saves only in fair shape (Balance.SaveSafe): Normal does not save on reaching camp while freezing (the camp
// menu says so, the last save is kept), saves again once warm, not right after an animal's bite, and
// "Load last save" after a death brings back a state the player can live through. Iron Man always saves.
const start = require('./_start');
module.exports = async (t) => {
  const { sleep, evalG, tapLabel, waitFor, shot } = t;
  const fail = (m) => { throw new Error(m); };
  const stored = () => evalG(() => { const r = JSON.parse(localStorage.getItem('survive.run') || 'null'); return r && { day: r.day, hour: Math.round(r.hour * 100) / 100, heat: Math.round(r.player.heat), water: Math.round(r.player.water) }; });
  // Leave the camp square and walk back in (the save on entering camp).
  const reenter = () => evalG(async () => { const SV = gdjs.Survive; const g = SV.game; const p = SV.run.player;
    g.closePanel(); p.x = g.area.cx + 400; p.y = g.area.cy + 400; await new Promise((r) => setTimeout(r, 400));
    p.x = g.area.cx; p.y = g.area.cy + 60; await new Promise((r) => setTimeout(r, 400)); });
  const toasts = () => evalG(() => gdjs.Survive.game.ui.toasts.map((x) => x.msg));
  await start(t, 'hunter');
  await sleep(800);
  const s0 = await stored();
  console.log('saved on arrival', JSON.stringify(s0));
  if (!s0) fail('no save on arrival in fair shape');
  // Freezing: no save, and the camp menu says why.
  await evalG(() => { const SV = gdjs.Survive; SV.run.player.heat = 12; SV.run.hour += 1; });
  await reenter();
  const s1 = await stored();
  const t1 = await toasts();
  const note = await evalG(() => gdjs.Survive.game.quitNote());
  console.log('freezing', JSON.stringify(s1), JSON.stringify(t1), note);
  if (s1.hour !== s0.hour) fail('saved while freezing');
  if (!t1.some((m) => m.startsWith('No safe save while you are too cold'))) fail('no "not saved" toast');
  if (note !== 'Continue from here') fail('camp menu note: ' + note);
  await evalG(() => gdjs.Survive.game.openCamp());
  await sleep(400);
  await shot('70_not_saved');
  // Warm again: saves.
  await evalG(() => { gdjs.Survive.run.player.heat = 80; });
  await reenter();
  const s2 = await stored();
  console.log('warm', JSON.stringify(s2));
  if (s2.hour === s0.hour || s2.heat < 30) fail('no save once warm');
  // Just bitten by a wolf: no save.
  await evalG(() => { const SV = gdjs.Survive; SV.Body.wound(5, 'wolf'); SV.run.hour += 0.2; });
  await reenter();
  const s3 = await stored();
  console.log('bitten', JSON.stringify(s3), await evalG(() => gdjs.Survive.Run.unsafe()));
  if (s3.hour !== s2.hour) fail('saved right after a bite');
  // Die freezing and parched: "Load last save" brings back the warm save.
  await evalG(() => { const SV = gdjs.Survive; const p = SV.run.player; p.hurtBy = null; p.heat = 0; p.water = 4; SV.Run.save(); SV.game.die(); });
  await sleep(800);
  await tapLabel('end:load');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area' && !gdjs.Survive.run.over, 20000);
  await sleep(800);
  const back = await evalG(() => { const p = gdjs.Survive.run.player; return { hour: Math.round(gdjs.Survive.run.hour * 100) / 100, heat: Math.round(p.heat), water: Math.round(p.water) }; });
  console.log('loaded after death', JSON.stringify(back));
  if (back.heat < 30 || back.water < 15) fail('the last save was not a fair one');
  // The reported bug: build a fire and a lean-to while cold (no checkpoint), Save & quit, Continue: both are
  // still there (the resume save). On Normal and on Hard (which only checkpoints when you sleep).
  for (const dif of ['normal', 'hard']) {
    await evalG((dif) => { const SV = gdjs.Survive; const g = SV.game; SV.run.difficulty = dif;
      SV.run.player.heat = 12; const a = g.area; a.fire.built = true; a.fire.lit = true; a.fire.fuel = 3; a.shelter = true;
      SV.run.player.x = a.cx; SV.run.player.y = a.cy; g.openCamp(); }, dif);
    await sleep(300);
    await tapLabel('camp:menu');
    await waitFor(() => gdjs.Survive.game.debugState().scene === 'Menu', 10000);
    await sleep(800);
    await tapLabel('continue');
    await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area', 10000);
    await sleep(800);
    const camp = await evalG(() => { const a = gdjs.Survive.game.area; return { fire: a.fire.built && a.fire.lit, shelter: a.shelter, dif: gdjs.Survive.run.difficulty }; });
    console.log('continued on ' + dif, JSON.stringify(camp));
    if (!camp.fire || !camp.shelter || camp.dif !== dif) fail('fire or lean-to lost after Save & quit on ' + dif);
  }
  await evalG(() => { const SV = gdjs.Survive; SV.run.difficulty = 'normal'; SV.run.player.heat = 80; });
  // A death: Continue no longer resumes the doomed run, it goes back to the checkpoint.
  await evalG(() => gdjs.Survive.game.die());
  await sleep(500);
  const after = await evalG(() => ({ resume: localStorage.getItem('survive.resume'), check: !!localStorage.getItem('survive.run') }));
  if (after.resume || !after.check) fail('after a death: ' + JSON.stringify(after));
  // Iron Man always saves.
  const iron = await evalG(() => { const SV = gdjs.Survive; const keep = SV.run.difficulty; const h = SV.run.player.heat;
    SV.run.difficulty = 'ironman'; SV.run.player.heat = 5; const r = SV.Run.unsafe(); SV.run.difficulty = keep; SV.run.player.heat = h; return r; });
  if (iron !== null) fail('Iron Man skipped a save: ' + iron);
};
