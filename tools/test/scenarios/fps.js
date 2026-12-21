// Frame rate on the title, in camp and while foraging (software rendering is far slower than a phone).
const start = require('./_start');
module.exports = async (t) => {
  const { sleep, tapLabel, evalG } = t;
  const fps = async (label) => {
    const n = await evalG(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / 3); }; requestAnimationFrame(f); }));
    console.log('fps', label, n.toFixed(1));
  };
  await fps('title');
  await start(t, 'hunter');
  await fps('camp panel');
  await tapLabel('camp:forage');
  await fps('forage');
  await evalG(() => { gdjs.Survive.run.hour = 22; });
  await sleep(500);
  await fps('night');
  await evalG(() => { const run = gdjs.Survive.run; run.hour = 13; run.weather = { kind: 'storm', until: gdjs.Survive.now() + 5, next: 'rain', warned: true }; });
  await sleep(500);
  await fps('storm');
  await evalG(() => { const run = gdjs.Survive.run; run.weather = { kind: 'fog', until: gdjs.Survive.now() + 5, next: 'clear', warned: true }; });
  await sleep(500);
  await fps('fog');
  const counts = await evalG(() => ({ objects: gdjs.Survive.game.scene.getAdhocListOfAllInstances().length, objs: gdjs.Survive.game.area.objs.length }));
  console.log(JSON.stringify(counts));
};
