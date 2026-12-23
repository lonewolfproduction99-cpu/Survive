// Collects layout problems in the UI layer as it is now: labels shrunk well below the size asked for (or to
// under MIN px), text off the screen, text running out of the button it sits in, and texts overlapping.
module.exports = (evalG, where, MIN) => evalG(([where, MIN]) => {
  const ui = gdjs.Survive.game.ui;
  const W = ui.W();
  const H = ui.H();
  const texts = [];
  for (const [g, objs] of Object.entries(ui.groups)) {
    if (g === 'toast') continue;
    for (const o of objs) {
      if (!o.getText || !o.getText() || !o.isVisible() || o.getOpacity() < 30) continue;
      texts.push({ g, o, t: o.getText(), x: o.getX(), y: o.getY(), w: o.getWidth(), h: o.getHeight(), size: o.getCharacterSize(), req: o.__req || o.getCharacterSize() });
    }
  }
  const bad = [];
  const say = (k, a, extra) => bad.push(where + ' · ' + k + ' · "' + a.t.replace(/\n/g, ' ').slice(0, 70) + '" (' + a.size + '/' + a.req + 'px)' + (extra || ''));
  for (const a of texts) {
    if (a.size < a.req * 0.8 || a.size < MIN) say('small', a);
    if (a.x < -1 || a.x + a.w > W + 1 || a.y + a.h > H + 1) say('off screen', a);
    // The smallest tap area holding the text's top-left corner (its button) must hold all of it.
    let best = null;
    for (const h of ui.hits) {
      if (h.tag.startsWith('blocker') || h.w * h.h > W * H * 0.5 || (h.group !== a.g && h.group !== 'fishbtn')) continue;
      if (a.x + 1 >= h.x && a.x + 1 <= h.x + h.w && a.y + 1 >= h.y && a.y + 1 <= h.y + h.h && (!best || h.w * h.h < best.w * best.h)) best = h;
    }
    if (best && (a.x + a.w > best.x + best.w + 2 || a.y + a.h > best.y + best.h + 2)) say('out of button ' + best.tag, a);
  }
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i];
    const b = texts[j];
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ox > 4 && oy > 4 && Math.abs(a.o.getZOrder() - b.o.getZOrder()) < 50) say('overlaps "' + b.t.slice(0, 30) + '"', a);
  }
  return bad;
}, [where, MIN || 18]);
