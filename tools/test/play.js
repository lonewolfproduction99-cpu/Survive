// Headless play-test of the exported build: portrait phone viewport, console errors, screenshots,
// scripted taps and joystick drags (CDP touch events, so several fingers can be down at once).
// Usage: node tools/test/play.js <buildDir> <outDir> [scenario]
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const buildDir = path.resolve(process.argv[2] || 'docs');
const outDir = path.resolve(process.argv[3] || 'test-out');
const scenario = process.argv[4] || 'smoke';
fs.mkdirSync(outDir, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
  '.wav': 'audio/wav', '.ttf': 'font/ttf', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(buildDir, p);
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
    res.end(d);
  });
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

server.listen(0, async () => {
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // DESKTOP=1 (and the desktop scenario): a mouse and keyboard, no touch screen, a landscape window.
  const desk = !!process.env.DESKTOP || scenario === 'desktop';
  const vw = Number(process.env.VW || (desk ? 1280 : 405)), vh = Number(process.env.VH || 720);
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: Number(process.env.DSF || (desk ? 1 : 1.5)), hasTouch: !desk, isMobile: !desk,
    // ipad: iPadOS Safari's default "desktop" user agent, which Bridge reads as a computer.
    ...(scenario === 'ipad' ? { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15' } : {}) });
  if (scenario === 'ipad') await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }); });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '')));
  // Fresh storage; the intro counts as seen except in the intro scenario (New run then goes straight to the setup).
  await page.addInitScript(({ intro, fake, allMaps }) => {
    window.SV_TEST_ALL_MAPS = allMaps; // every map can be picked, except in the release scenario
    try {
      localStorage.clear();
      if (!intro && !fake) localStorage.setItem('survive.settings', JSON.stringify({ introDone: true }));
    } catch (e) { /* ignore */ }
    window.SV_TEST = true;
    if (fake) {
      // A stand-in platform (scenario bridge): its storage already holds settings and one best run; storage.get
      // answers after 1.5 s, so the menu must wait for it. Every call is recorded in window.__fb.calls.
      const fb = (window.__fb = { calls: [], store: {
        'survive.settings': JSON.stringify({ introDone: true, sound: true, music: true }),
        'survive.board': JSON.stringify([{ score: 4321, outcome: 'rescued', days: 9, miles: 80, map: 'Pine Lake', dif: 'Normal', prof: 'Hunter', at: 1 }]),
      }, on: {} });
      const later = (ms, f) => setTimeout(f, ms);
      const emit = (ev, st) => { if (fb.on[ev]) fb.on[ev](st); };
      window.SV_TEST_BRIDGE = {
        isInitialized: true,
        platform: { id: 'playgama', language: 'de', isAudioEnabled: true, on: (ev, f) => { fb.on[ev] = f; }, sendMessage: (m) => fb.calls.push(['msg', m]) },
        advertisement: {
          isInterstitialSupported: true, isRewardedSupported: true, interstitialState: 'closed',
          on: (ev, f) => { fb.on[ev] = f; },
          showInterstitial: (p) => { fb.calls.push(['interstitial', p]); emit('interstitial_state_changed', 'opened'); later(1500, () => emit('interstitial_state_changed', 'closed')); },
          showRewarded: (p) => { fb.calls.push(['rewarded', p]); emit('rewarded_state_changed', 'opened'); later(600, () => emit('rewarded_state_changed', 'rewarded')); later(800, () => emit('rewarded_state_changed', 'closed')); },
        },
        storage: {
          get: (keys) => { fb.calls.push(['get', keys.slice()]); return new Promise((r) => later(1500, () => r(keys.map((k) => (k in fb.store ? fb.store[k] : null))))); },
          set: (keys, vals) => { fb.calls.push(['set', keys.slice()]); keys.forEach((k, i) => { fb.store[k] = vals[i]; }); return Promise.resolve(); },
          delete: (keys) => { fb.calls.push(['delete', keys.slice()]); keys.forEach((k) => delete fb.store[k]); return Promise.resolve(); },
        },
        leaderboards: { type: 'not_available' },
      };
    }
  }, { intro: scenario === 'intro', fake: scenario === 'bridge', allMaps: scenario !== 'release' });
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.gdjs && gdjs.Survive && gdjs.Survive.game, null, { timeout: 90000 });
  await sleep(1200);
  const cdp = await ctx.newCDPSession(page);
  const shot = async (name) => { await page.screenshot({ path: path.join(outDir, name + '.png') }); };
  const evalG = (fn, arg) => page.evaluate(fn, arg);
  const canvasBox = () => page.evaluate(() => { const c = document.querySelector('canvas'); const b = c.getBoundingClientRect();
    const g = gdjs.Survive.game.scene.getGame(); return { x: b.left, y: b.top, w: b.width, h: b.height, gw: g.getGameResolutionWidth(), gh: g.getGameResolutionHeight() }; });
  const toPage = (r, gx, gy) => ({ x: r.x + (gx / r.gw) * r.w, y: r.y + (gy / r.gh) * r.h });
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const tapCount = () => page.evaluate(() => (window.gdjs && gdjs.Survive && gdjs.Survive.tapCount) || 0);
  // Tap at game coordinates (UI layer); a lost tap is retried once.
  const tapGame = async (gx, gy) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const before = await tapCount();
      const r = await canvasBox();
      const p = toPage(r, gx, gy);
      await touch('touchStart', [{ x: p.x, y: p.y, id: 7 }]);
      await sleep(90);
      await touch('touchEnd', []);
      const t0 = Date.now();
      while (Date.now() - t0 < 2500) {
        if ((await tapCount()) > before) { await sleep(200); return; }
        await sleep(50);
      }
    }
  };
  // A quick unconfirmed tap (rapid tapping).
  const rawTap = async (gx, gy) => {
    const r = await canvasBox();
    const p = toPage(r, gx, gy);
    await touch('touchStart', [{ x: p.x, y: p.y, id: 7 }]);
    await sleep(30);
    await touch('touchEnd', []);
    await sleep(40);
  };
  // Tap the button registered with this tag (SV.UI hit tags).
  const tapLabel = async (tag) => {
    const h = await page.evaluate((l) => gdjs.Survive.game.ui.findHit(l), tag);
    if (!h) throw new Error('no button: ' + tag);
    await tapGame(h.x + h.w / 2, h.y + h.h / 2);
  };
  // Hold the joystick pushed in a direction (dx, dy from -1 to 1) for ms.
  const stick = async (dx, dy, ms) => {
    const r = await canvasBox();
    const s = toPage(r, 160, r.gh - 230);
    const e = toPage(r, 160 + dx * 110, r.gh - 230 + dy * 110);
    await touch('touchStart', [{ x: s.x, y: s.y, id: 3 }]);
    await sleep(60);
    await touch('touchMove', [{ x: e.x, y: e.y, id: 3 }]);
    await sleep(ms);
    await touch('touchEnd', []);
    await sleep(150);
  };
  // Press and hold a button by tag for ms (aiming).
  const hold = async (tag, ms) => {
    const h = await page.evaluate((l) => gdjs.Survive.game.ui.findHit(l), tag);
    if (!h) throw new Error('no button: ' + tag);
    const r = await canvasBox();
    const p = toPage(r, h.x + h.w / 2, h.y + h.h / 2);
    await touch('touchStart', [{ x: p.x, y: p.y, id: 9 }]);
    await sleep(ms);
    await touch('touchEnd', []);
    await sleep(200);
  };
  const state = () => evalG(() => gdjs.Survive.game.debugState());
  const waitFor = async (fn, ms = 20000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await evalG(fn)) return true; await sleep(100); }
    throw new Error('timeout waiting for ' + fn);
  };
  const ctxObj = { page, shot, sleep, tapGame, rawTap, tapLabel, stick, hold, state, evalG, waitFor, errors, outDir };
  try {
    await require(path.resolve(__dirname, 'scenarios', scenario + '.js'))(ctxObj);
  } catch (e) {
    errors.push('scenario error: ' + e.stack);
    await shot('failure');
  }
  fs.writeFileSync(path.join(outDir, 'errors.txt'), errors.join('\n'));
  console.log('ERRORS (' + errors.length + '):\n' + errors.slice(0, 30).join('\n'));
  await browser.close();
  server.close();
});
