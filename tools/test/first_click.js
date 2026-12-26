// The first tap a player (or Playgama's content check) makes: a real mouse click on "New run" half a
// second after the title appears, while Bridge's loading overlay may still be fading. It must open the
// intro. (The play-tests tap with CDP touch events, which pass through DOM overlays, so they can't see this.)
// node tools/test/first_click.js docs
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.resolve(process.argv[2] || 'docs');
const srv = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); });
}).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await p.addInitScript(() => localStorage.clear());
  await p.goto('http://localhost:' + srv.address().port + '/');
  await p.waitForFunction(() => window.gdjs && gdjs.Survive && gdjs.Survive.game && gdjs.Survive.game.debugState().screen === 'title', null, { timeout: 120000 });
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const h = gdjs.Survive.game.ui.findHit('new');
    const c = document.querySelector('canvas').getBoundingClientRect();
    const g = gdjs.Survive.game.scene.getGame();
    return [c.left + ((h.x + h.w / 2) / g.getGameResolutionWidth()) * c.width, c.top + ((h.y + h.h / 2) / g.getGameResolutionHeight()) * c.height];
  });
  const top = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && (e.id || e.tagName); }, r);
  await p.mouse.move(r[0], r[1]);
  await p.mouse.down();
  await p.waitForTimeout(100);
  await p.mouse.up();
  await p.waitForTimeout(2000);
  const screen = await p.evaluate(() => gdjs.Survive.game.debugState().screen);
  const ok = screen !== 'title';
  console.log((ok ? 'PASS' : 'FAIL') + ' first click: element on top ' + top + ', screen after ' + screen);
  await b.close();
  srv.close();
  process.exit(ok ? 0 : 1);
})();
