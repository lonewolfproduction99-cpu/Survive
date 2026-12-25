// Sound: the title's Sound / Music switches, effects on actions, ambient loops (creek, rain, fire,
// birds), the camp music, a wolf howl at night. Checks what the game asked to play and that the
// channels are playing (headless Chromium has an audio device, so GDevelop plays them for real).
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, state, evalG } = t;
  const fail = (m) => { throw new Error(m); };
  await sleep(500);
  await shot('70_title_sound');
  const au = () => evalG(() => {
    const A = gdjs.Survive.Audio;
    const sc = gdjs.Survive.game.scene;
    const ch = {};
    for (const c of [1, 2, 3, 4, 5]) {
      let on = false;
      try { on = c === 1 ? gdjs.evtTools.sound.isMusicOnChannelPlaying(sc, 1) : gdjs.evtTools.sound.isSoundOnChannelPlaying(sc, c); } catch (e) { on = 'err'; }
      ch[c] = on;
    }
    return { count: A.count || 0, last: Object.keys(A.last), loops: JSON.parse(JSON.stringify(A.loops)), music: A.musicFile, cfg: A.settings(), ch };
  });
  let a = await au();
  console.log('title:', JSON.stringify(a));
  await tapLabel('music');
  a = await au();
  console.log('music off:', a.cfg.music, a.ch[1]);
  if (a.cfg.music) fail('music switch did nothing');
  await tapLabel('music');
  a = await au();
  console.log('music on again:', a.cfg.music, a.music, 'playing', a.ch[1]);
  if (a.music !== 'music_menu.mp3') fail('no menu music');
  await start(t, 'hunter');
  await evalG(() => { const SV = gdjs.Survive; SV.run.hour = 10; SV.run.weather.kind = 'clear'; });
  await tapLabel('camp:forage');
  await sleep(800);
  // By the creek: the river loop gets loud.
  await evalG(() => {
    const SV = gdjs.Survive; const a = SV.game.area; const pts = a.creek.pts; const m = pts[Math.floor(pts.length / 2)];
    SV.run.player.x = m[0] + a.creek.w / 2 + 40; SV.run.player.y = m[1];
  });
  await sleep(2500);
  a = await au();
  console.log('creek:', JSON.stringify(a.loops), JSON.stringify(a.ch));
  if (!a.loops[3] || a.loops[3].file !== 'loop_river.mp3' || a.loops[3].vol < 0.4) fail('no river by the creek');
  if (!a.loops[5] || a.loops[5].file !== 'loop_birds.mp3') fail('no birds by day');
  // Rain.
  await evalG(() => { gdjs.Survive.run.weather.kind = 'rain'; });
  await sleep(1500);
  a = await au();
  console.log('rain:', JSON.stringify(a.loops[2]), 'birds', JSON.stringify(a.loops[5]));
  if (!a.loops[2] || a.loops[2].file !== 'loop_rain.mp3') fail('no rain sound');
  // Pick something up: an effect.
  const c0 = a.count;
  await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const p = SV.run.player;
    const o = g.area.objs.find((x) => x.t === 'stick'); p.x = o.x + 20; p.y = o.y;
  });
  await sleep(400);
  console.log('target', (await state()).target);
  await tapLabel('action');
  a = await au();
  console.log('after pick: count', c0, '->', a.count, a.last);
  if (a.count <= c0 || !a.last.includes('pick')) fail('no pick sound');
  // Back in camp: fire and camp music.
  await evalG(() => {
    const SV = gdjs.Survive; const a = SV.game.area; SV.run.weather.kind = 'clear';
    a.fire.built = true; a.fire.lit = true; a.fire.fuel = 6; SV.game.view.drawCamp();
    SV.run.player.x = a.cx + 60; SV.run.player.y = a.cy + 60;
  });
  await sleep(2500);
  a = await au();
  console.log('camp:', JSON.stringify(a.loops[4]), 'music', a.music, JSON.stringify(a.ch));
  if (!a.loops[4] || a.loops[4].file !== 'loop_fire.mp3' || a.loops[4].vol < 0.3) fail('no fire crackle in camp');
  if (a.music !== 'music_camp.mp3') fail('no camp music');
  await shot('71_camp_sound');
  // The camp menu's switch: all on -> no music -> all off -> all on.
  await evalG(() => gdjs.Survive.game.openCamp());
  await sleep(300);
  await shot('72_camp_menu_sound');
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await tapLabel('camp:sound');
    a = await au();
    seen.push((a.cfg.sound ? 'S' : 's') + (a.cfg.music ? 'M' : 'm') + ':' + (a.ch[1] ? 'playing' : 'silent'));
  }
  console.log('camp switch:', seen.join(' '));
  if (seen.join(' ') !== 'Sm:silent sm:silent SM:playing') fail('camp sound switch: ' + seen.join(' '));
  await evalG(() => gdjs.Survive.game.closePanel());
  // Night: wolves howl.
  await evalG(() => {
    const SV = gdjs.Survive; SV.run.hour = 22; SV.game.area.wolfNight = null;
    SV.data.maps.find((m) => m.Id === SV.run.map).Wolves = 1;
  });
  await sleep(800);
  a = await au();
  console.log('night:', a.last, 'birds', JSON.stringify(a.loops[5]));
  if (!a.last.includes('wolf_howl')) fail('no howl');
  // Sound off: the loops stop.
  await evalG(() => gdjs.Survive.Audio.toggle('sound'));
  await sleep(600);
  a = await au();
  console.log('sound off:', JSON.stringify(a.ch));
  if (a.ch[2] === true || a.ch[3] === true || a.ch[4] === true) fail('loops still playing with sound off');
  await evalG(() => gdjs.Survive.Audio.toggle('sound'));
};
