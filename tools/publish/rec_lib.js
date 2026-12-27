// Frame-exact gameplay recording for trailers (not a test): the page runs on Playwright's fake clock, so
// each frame is advanced by exactly 1/FPS s and screenshotted. Real-time capture in software rendering
// is far too slow; this gives smooth video at phone resolution. The engine's sound calls are logged per
// frame (window.__snd) so tools/publish/make_video.py can mix the game's own sounds back in.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

exports.open = async ({ buildDir, outDir, fps = 30, vw = 405, vh = 720, dsf = 2.6667 }) => {
  // REC_VW / REC_VH / REC_DSF: another frame shape (640 x 360 at 3 makes 1920 x 1080 landscape for Reddit).
  if (process.env.REC_VW) { vw = +process.env.REC_VW; vh = +process.env.REC_VH; dsf = +(process.env.REC_DSF || 3); }
  fs.mkdirSync(path.join(outDir, 'frames'), { recursive: true });
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    fs.readFile(path.join(buildDir, p), (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.end(d); });
  });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(() => {
    try { localStorage.clear(); localStorage.setItem('survive.settings', JSON.stringify({ introDone: true })); } catch (e) {}
    window.SV_TEST = true; window.SV_TEST_ALL_MAPS = true;
    window.__frame = 0; window.__rec = false; window.__snd = [];
    // A seeded random: every take of the trailer is the same (layouts, animals, rolls).
    let seed = 20261226;
    Math.random = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const hook = () => {
      const S = window.gdjs && gdjs.evtTools && gdjs.evtTools.sound;
      if (!S || S.__hooked) return !!(S && S.__hooked);
      S.__hooked = true;
      for (const fn of ['playSound', 'playSoundOnChannel', 'playMusicOnChannel', 'stopSoundOnChannel', 'setSoundOnChannelVolume', 'stopMusicOnChannel', 'setMusicOnChannelVolume']) {
        const o = S[fn]; if (!o) continue;
        S[fn] = function (...a) { if (window.__rec || fn !== 'playSound') window.__snd.push([window.__frame, fn, ...a.slice(1).map((x) => (typeof x === 'object' ? null : x))]); return o.apply(this, a); };
      }
      return true;
    };
    const t = setInterval(() => { if (hook()) clearInterval(t); }, 5);
  });
  await page.clock.install({ time: new Date('2026-12-20T12:00:00Z') });
  await page.goto(`http://localhost:${server.address().port}/index.html`);
  for (let i = 0; i < 600; i++) {
    await page.clock.runFor(100);
    if (await page.evaluate(() => !!(window.gdjs && gdjs.Survive && gdjs.Survive.game && gdjs.Survive.game.ui))) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  // No Playgama Bridge offline: show the care package as players on Playgama see it (an ad offer, not TEST).
  await page.evaluate(() => { const P = gdjs.Survive.Platform; P.rewardedMode = () => 'platform'; });
  // From here on time moves only when a frame is stepped.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const cdp = await ctx.newCDPSession(page);
  const R = { page, cdp, n: 0, fps, outDir, dt: 1000 / fps, recording: false, speed: 1, speeds: [] };
  // Fast-forward: each saved frame advances the game by speed frames (the video shows it sped up).
  R.setSpeed = (s) => { R.speed = s; R.speeds.push([R.n, s]); };
  R.G = (fn, arg) => page.evaluate(fn, arg);
  // Advance one frame; save it when recording.
  R.frame = async () => {
    // Calls made while this frame is stepped are tagged with its number (effects only while recording).
    await page.evaluate(([n, rec]) => { window.__frame = n; window.__rec = rec; }, [R.n, R.recording]);
    await page.clock.runFor(R.dt * R.speed);
    if (R.recording) {
      await page.screenshot({ path: path.join(outDir, 'frames', String(R.n).padStart(5, '0') + '.png') });
      R.n++;
    }
  };
  // wait(sec) is video time; at speed 2 the game moves on 2 * sec.
  R.wait = async (sec) => { const k = Math.round(sec * fps); for (let i = 0; i < k; i++) await R.frame(); };
  R.skip = async (sec) => { const was = R.recording; R.recording = false; await R.wait(sec); R.recording = was; };
  R.toPage = async (gx, gy) => R.G(([gx, gy]) => { const c = document.querySelector('canvas').getBoundingClientRect(); const g = gdjs.Survive.game.scene.getGame(); return [c.left + gx / g.getGameResolutionWidth() * c.width, c.top + gy / g.getGameResolutionHeight() * c.height]; }, [gx, gy]);
  R.touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  // Tap a button by tag (a short visible press).
  R.tap = async (tag, hold = 3) => {
    const h = await R.G((l) => gdjs.Survive.game.ui.findHit(l), tag);
    if (!h) throw new Error('no button ' + tag);
    const [x, y] = await R.toPage(h.x + h.w / 2, h.y + h.h / 2);
    await R.touch('touchStart', [{ x, y, id: 1 }]);
    for (let i = 0; i < hold; i++) await R.frame();
    await R.touch('touchEnd', []);
    await R.frame();
  };
  // Hold the left stick toward (dx, dy) for sec seconds.
  // Hold the stick (mag 1 sneaks, 2 walks, 3 runs) until done() says stop or sec runs out.
  R.hold = async (dx, dy, mag, sec, done) => {
    const g = await R.G(() => { const g = gdjs.Survive.game.scene.getGame(); return [g.getGameResolutionWidth(), g.getGameResolutionHeight()]; });
    const [x, y] = await R.toPage(g[0] * 0.125, g[1] * 0.82);
    await R.touch('touchStart', [{ x, y, id: 2 }]);
    for (let i = 1; i <= 3; i++) { await R.touch('touchMove', [{ x: x + dx * 30 * mag * i / 3, y: y + dy * 30 * mag * i / 3, id: 2 }]); await R.frame(); }
    for (let i = 0; i < sec * fps; i++) { if (done && (await done())) break; await R.frame(); }
    await R.touch('touchEnd', []);
    await R.frame();
  };
  R.stick = async (dx, dy, sec) => {
    const g = await R.G(() => { const g = gdjs.Survive.game.scene.getGame(); return [g.getGameResolutionWidth(), g.getGameResolutionHeight()]; });
    const [x, y] = await R.toPage(g[0] * 0.125, g[1] * 0.82);
    await R.touch('touchStart', [{ x, y, id: 2 }]);
    for (let i = 1; i <= 3; i++) { await R.touch('touchMove', [{ x: x + dx * 45 * i / 3, y: y + dy * 45 * i / 3, id: 2 }]); await R.frame(); }
    await R.wait(sec);
    await R.touch('touchEnd', []);
    await R.frame();
  };
  R.marks = [];
  R.mark = (text) => R.marks.push([R.n, text]);
  R.close = async () => {
    const snd = await page.evaluate(() => window.__snd);
    fs.writeFileSync(path.join(outDir, 'timeline.json'), JSON.stringify({ fps, frames: R.n, marks: R.marks, speeds: R.speeds, sound: snd }, null, 1));
    await browser.close(); server.close();
  };
  return R;
};
