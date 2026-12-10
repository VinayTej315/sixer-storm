'use strict';
/* Career seasons, the squad and its upgrades, scenario challenges, records, the scorecard and player of the match, and
   the glass and storm pieces of the home screen. */

/* ================================================================ glass UI */
function glass(x, y, w, h, r, o = {}) {                     // a dark glass card: soft gradient, hairline border, a sheen on top
  ctx.fillStyle = 'rgba(0,0,0,.28)'; rr(x, y + 6, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, o.c1 || 'rgba(38,50,118,.82)'); g.addColorStop(1, o.c2 || 'rgba(12,16,48,.9)');
  ctx.fillStyle = g; rr(x, y, w, h, r); ctx.fill();
  if (o.bd) ctx.strokeStyle = o.bd; else { const b = ctx.createLinearGradient(0, y, 0, y + h); b.addColorStop(0, 'rgba(190,205,255,.42)'); b.addColorStop(.35, 'rgba(255,255,255,.1)'); b.addColorStop(1, 'rgba(255,255,255,.05)'); ctx.strokeStyle = b; }
  ctx.lineWidth = o.bw || 1.5; ctx.stroke();
  const s = ctx.createLinearGradient(0, y, 0, y + h * .45); s.addColorStop(0, 'rgba(255,255,255,.1)'); s.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = s; rr(x + 2, y + 2, w - 4, h * .45, r * .8); ctx.fill();
}
/* a tappable glass tile: icon, label, optional sub-line; o.accent colours the top bar and icon; o.flat: no card */
function Tile(x, y, w, h, label, icon, o = {}) {
  const a = o.in === undefined ? 1 : clamp(o.in, 0, 1); if (a <= 0) { G.bi++; return false; }
  const live = a > .7 && !o.dis, dn = live && Input.down && inBox(Input, x, y, w, h) && inBox({ x: Input.sx, y: Input.sy }, x, y, w, h);
  ctx.save(); ctx.globalAlpha *= Math.min(1, a * 1.8); ctx.translate(x, y + (1 - E.out(a)) * 26 + (dn ? 3 : 0)); if (dn) ctx.scale(.97, .97);
  if (!o.flat) glass(-w / 2, -h / 2, w, h, o.r || 22, o);
  if (o.accent && !o.flat) { ctx.fillStyle = o.accent; rr(-w / 2 + 18, -h / 2 + 1, w - 36, 4, 2); ctx.fill(); }
  if (icon) icon(0, o.iy !== undefined ? o.iy : -h * .14, o.accent || '#ffd23f', o.is || 1);
  if (label) T(label, 0, o.ly !== undefined ? o.ly : h * (o.sub ? .17 : .27), o.fs || 21, o.tc || '#fff', 'center', { it: false, w: 900, max: w - 18 });
  if (o.sub) T(o.sub, 0, h * .34, o.sfs || 13, '#9fb0ff', 'center', { it: false, w: 800, max: w - 16 });
  if (o.dis) { ctx.fillStyle = 'rgba(8,10,30,.55)'; rr(-w / 2, -h / 2, w, h, o.r || 22); ctx.fill(); lockIcon(o.lockX !== undefined ? o.lockX : 0, o.lockY || 0, '#cfd6ff', .9); }
  ctx.restore();
  if (!live) { G.bi++; return false; }
  return Hot(x, y, w, h, o.r || 22);
}
function newDot(x, y) { const s = 1 + Math.sin(G.t * 5) * .08; ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = '#ff4d5e'; rr(-26, -12, 52, 24, 12); ctx.fill(); T('NEW', 0, 1, 14, '#fff', 'center', { it: false, w: 900 }); ctx.restore(); }

/* ---------- icons: drawn at (x, y), about 30 px across times s, in colour c ---------- */
function icoStyle(c, s, w) { ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = (w || 4) * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; }
function icoCards(x, y, c, s = 1) {                                    // two cards fanned out
  icoStyle(c, s, 3); for (const [dx, a] of [[-5, -.25], [5, .2]]) { ctx.save(); ctx.translate(x + dx * s, y); ctx.rotate(a); rr(-9 * s, -13 * s, 18 * s, 26 * s, 3 * s); ctx.stroke(); ctx.restore(); }
  star(x + 5 * s, y, 5 * s, c);
}
function icoTrophy(x, y, c, s = 1) {
  icoStyle(c, s); ctx.beginPath(); ctx.moveTo(x - 13 * s, y - 15 * s); ctx.lineTo(x + 13 * s, y - 15 * s); ctx.quadraticCurveTo(x + 13 * s, y + 4 * s, x, y + 5 * s); ctx.quadraticCurveTo(x - 13 * s, y + 4 * s, x - 13 * s, y - 15 * s); ctx.fill();
  ctx.beginPath(); ctx.arc(x - 13 * s, y - 8 * s, 6 * s, Math.PI * .5, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 13 * s, y - 8 * s, 6 * s, -Math.PI * .5, Math.PI * .5); ctx.stroke();
  ctx.fillRect(x - 3 * s, y + 4 * s, 6 * s, 8 * s); rr(x - 11 * s, y + 11 * s, 22 * s, 6 * s, 2 * s); ctx.fill();
}
function icoGlobe(x, y, c, s = 1) {
  icoStyle(c, s, 3.4); ctx.beginPath(); ctx.arc(x, y, 15 * s, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, 6.5 * s, 15 * s, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 15 * s, y); ctx.lineTo(x + 15 * s, y); ctx.stroke();
}
function icoBolt(x, y, c, s = 1) {
  icoStyle(c, s); ctx.beginPath(); ctx.moveTo(x + 4 * s, y - 18 * s); ctx.lineTo(x - 10 * s, y + 3 * s); ctx.lineTo(x - 1 * s, y + 3 * s); ctx.lineTo(x - 4 * s, y + 18 * s); ctx.lineTo(x + 11 * s, y - 4 * s); ctx.lineTo(x + 2 * s, y - 4 * s); ctx.closePath(); ctx.fill();
}
function icoTarget(x, y, c, s = 1) { icoStyle(c, s, 3.4); for (const r of [15, 9]) { ctx.beginPath(); ctx.arc(x, y, r * s, 0, TAU); ctx.stroke(); } circ(x, y, 3.5 * s, c); }
function icoFlame(x, y, c, s = 1) {
  icoStyle(c, s); ctx.beginPath(); ctx.moveTo(x, y - 18 * s); ctx.bezierCurveTo(x + 16 * s, y - 4 * s, x + 14 * s, y + 16 * s, x, y + 16 * s); ctx.bezierCurveTo(x - 14 * s, y + 16 * s, x - 14 * s, y, x - 6 * s, y - 6 * s);
  ctx.quadraticCurveTo(x - 4 * s, y + 2 * s, x, y + 2 * s); ctx.quadraticCurveTo(x - 2 * s, y - 8 * s, x, y - 18 * s); ctx.fill();
}
function icoPlanet(x, y, c, s = 1) {
  icoStyle(c, s, 3.4); ctx.beginPath(); ctx.arc(x, y, 11 * s, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, 21 * s, 6 * s, -.38, -.06 * Math.PI, 1.06 * Math.PI); ctx.stroke();    // the ring's front half, across the planet
}
/* an alien's head from the Galactic Tour atlas (front view), h px tall, its middle at (x, y) */
function alienHead(sp, x, y, h, v) {
  const A = window.ALIENS && ALIENS.sp[sp], im = Art.img.aliens; if (!A || !im) return; const f = A[v || 'front'], k = h / f[3];
  ctx.drawImage(im, f[0], f[1], f[2], f[3], x - f[2] * k / 2, y - h / 2, f[2] * k, h);
}
function icoPlayers(x, y, c, s = 1) { icoStyle(c, s); for (const d of [-8, 8]) { circ(x + d * s, y - 8 * s, 6 * s, c); ctx.beginPath(); ctx.arc(x + d * s, y + 13 * s, 10 * s, Math.PI, 0); ctx.fill(); } }
function icoStumps(x, y, c, s = 1) { icoStyle(c, s, 4); for (const d of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(x + d * s, y - 12 * s); ctx.lineTo(x + d * s, y + 16 * s); ctx.stroke(); } ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(x - 10 * s, y - 15 * s); ctx.lineTo(x + 10 * s, y - 15 * s); ctx.stroke(); }
/* switch player: the other hero's face (from the rig's front-view head) in a round frame, with a small swap badge */
function icoSwap(x, y, c, s = 1) {
  const rig = RIG[heroFem() ? 'hero' : 'heroine'], im = Art.img['rig_' + (heroFem() ? 'hero' : 'heroine')], p = rig && (rig.views.front.parts.expr2 || rig.views.front.parts.head), r = 38 * s;   // the other one, smiling
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  const g = ctx.createRadialGradient(x, y - r * .3, 4, x, y, r); g.addColorStop(0, '#3a5bd0'); g.addColorStop(1, '#141c58'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  if (p && im) { const k = r * 2.05 / p[3]; ctx.drawImage(im, p[0], p[1], p[2], p[3], x - p[2] * k / 2, y - r * .9, p[2] * k, p[3] * k); }
  ctx.restore();
  const bx = x + r * .72, by = y + r * .72; circ(bx, by, 14 * s, c); icoStyle('#1b1440', s, 2.6);
  for (const d of [1, -1]) { ctx.beginPath(); ctx.arc(bx, by, 7 * s, d > 0 ? -2.6 : .54, d > 0 ? -.3 : 2.84); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(bx + 7 * s, by - 6 * s); ctx.lineTo(bx + 7.5 * s, by - 1 * s); ctx.lineTo(bx + 2.5 * s, by - 2 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx - 7 * s, by + 6 * s); ctx.lineTo(bx - 7.5 * s, by + 1 * s); ctx.lineTo(bx - 2.5 * s, by + 2 * s); ctx.stroke();
}
function icoHelmet(x, y, c, s = 1) {
  icoStyle(c, s); ctx.beginPath(); ctx.arc(x, y + 2 * s, 15 * s, Math.PI, 0); ctx.lineTo(x + 20 * s, y + 2 * s); ctx.lineTo(x - 15 * s, y + 2 * s); ctx.fill();
  ctx.lineWidth = 2.5 * s; for (const d of [7, 12]) { ctx.beginPath(); ctx.moveTo(x - 10 * s, y + d * s); ctx.lineTo(x + 14 * s, y + d * s); ctx.stroke(); }
}
function icoBat(x, y, c, s = 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(-.7); icoStyle(c, s); rr(-5 * s, -6 * s, 10 * s, 24 * s, 3 * s); ctx.fill(); ctx.fillRect(-2 * s, -18 * s, 4 * s, 13 * s); ctx.restore(); }
function icoChart(x, y, c, s = 1) { icoStyle(c, s); [[-12, 6], [-3, 14], [6, 22]].forEach(([d, h]) => { rr(x + d * s - 4 * s, y + 14 * s - h * s, 9 * s, h * s, 2 * s); ctx.fill(); }); ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(x - 17 * s, y + 16 * s); ctx.lineTo(x + 17 * s, y + 16 * s); ctx.stroke(); }
function icoHelp(x, y, c, s = 1) { icoStyle(c, s, 3.4); ctx.beginPath(); ctx.arc(x, y, 15 * s, 0, TAU); ctx.stroke(); T('?', x, y + 1 * s, 22 * s, c, 'center', { it: false, w: 900 }); }
function icoSound(x, y, c, s = 1, on = true) {
  icoStyle(c, s); ctx.beginPath(); ctx.moveTo(x - 12 * s, y - 5 * s); ctx.lineTo(x - 5 * s, y - 5 * s); ctx.lineTo(x + 3 * s, y - 12 * s); ctx.lineTo(x + 3 * s, y + 12 * s); ctx.lineTo(x - 5 * s, y + 5 * s); ctx.lineTo(x - 12 * s, y + 5 * s); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2.6 * s; if (on) { ctx.beginPath(); ctx.arc(x + 4 * s, y, 8 * s, -.8, .8); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 4 * s, y, 13 * s, -.8, .8); ctx.stroke(); }
  else { ctx.beginPath(); ctx.moveTo(x + 8 * s, y - 6 * s); ctx.lineTo(x + 16 * s, y + 6 * s); ctx.moveTo(x + 16 * s, y - 6 * s); ctx.lineTo(x + 8 * s, y + 6 * s); ctx.stroke(); }
}
function icoMusic(x, y, c, s = 1, on = true) {
  icoStyle(c, s, 3.4); circ(x - 7 * s, y + 9 * s, 5.5 * s, c); circ(x + 9 * s, y + 6 * s, 5.5 * s, c);
  ctx.beginPath(); ctx.moveTo(x - 2 * s, y + 9 * s); ctx.lineTo(x - 2 * s, y - 10 * s); ctx.lineTo(x + 14 * s, y - 13 * s); ctx.lineTo(x + 14 * s, y + 6 * s); ctx.stroke();
  if (!on) { ctx.lineWidth = 4 * s; ctx.strokeStyle = '#ff4d5e'; ctx.beginPath(); ctx.moveTo(x - 15 * s, y - 14 * s); ctx.lineTo(x + 17 * s, y + 15 * s); ctx.stroke(); }
}
function lockIcon(x, y, c, s = 1) { icoStyle(c, s, 3.6); ctx.beginPath(); ctx.arc(x, y - 5 * s, 7 * s, Math.PI, 0); ctx.stroke(); rr(x - 11 * s, y - 5 * s, 22 * s, 17 * s, 3 * s); ctx.fill(); }

/* ================================================================ the storm over the home screen: drifting clouds, rain,
   and now and then a fork of lightning across the sky with a flash */
function stormInit(s) {
  s.clouds = []; for (let i = 0; i < 14; i++) s.clouds.push({ x: rand(-200, 900), y: rand(-40, 300), r: rand(90, 190), sp: rand(6, 18), a: rand(.35, .7) });
  s.rain = []; for (let i = 0; i < 90; i++) s.rain.push({ x: rand(720), y: rand(1600), v: rand(900, 1400), l: rand(14, 28) });
  s.boltAt = G.t + 1.5; s.bolt = null;
}
function drawStorm(s, H, dt) {
  dt = dt || 1 / 60;
  if (G.t > s.boltAt) {                                      // a new fork of lightning
    const x0 = rand(80, 640), pts = [[x0, -10]]; let x = x0, y = -10; while (y < H * rand(.22, .36)) { y += rand(26, 48); x += rand(-38, 38); pts.push([x, y]); }
    const br = []; for (let i = 2; i < pts.length - 1; i += 2) if (Math.random() < .6) { let [bx, by] = pts[i]; const b = [[bx, by]], dir = Math.random() < .5 ? -1 : 1; for (let k = 0; k < 3; k++) { bx += dir * rand(18, 40); by += rand(18, 34); b.push([bx, by]); } br.push(b); }
    s.bolt = { at: G.t, pts, br }; s.boltAt = G.t + rand(2.6, 5); Sfx.thunder && Sfx.thunder();
  }
  const fl = s.bolt ? Math.max(0, 1 - (G.t - s.bolt.at) / .5) : 0, flick = fl > 0 && Math.floor((G.t - s.bolt.at) * 28) % 3 !== 1 ? 1 : .35;
  if (fl > 0) { ctx.fillStyle = `rgba(175,210,255,${.3 * fl * flick})`; ctx.fillRect(0, 0, 720, H); }
  for (const c of s.clouds) {                                // storm clouds rolling across the top
    c.x += c.sp * dt; if (c.x - c.r > 760) { c.x = -c.r - rand(40); c.y = rand(-40, 300); }
    const g = ctx.createRadialGradient(c.x, c.y, c.r * .1, c.x, c.y, c.r); const lit = fl * flick * .35;
    g.addColorStop(0, `rgba(${30 + lit * 160 | 0},${36 + lit * 170 | 0},${78 + lit * 160 | 0},${c.a})`); g.addColorStop(1, 'rgba(14,18,48,0)');
    ctx.fillStyle = g; ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
  }
  if (s.bolt && fl > 0) {
    ctx.save(); ctx.globalAlpha = fl * flick; ctx.shadowColor = '#8fd4ff'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const line = (p, w) => { for (const [lw, col, blur] of [[w * 3, 'rgba(120,190,255,.35)', 36], [w * 1.5, 'rgba(200,232,255,.85)', 20], [w * .6, '#ffffff', 0]]) { ctx.shadowBlur = blur; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (const q of p) ctx.lineTo(q[0], q[1]); ctx.stroke(); } };
    line(s.bolt.pts, 6); for (const b of s.bolt.br) line(b, 2.6); ctx.restore();
  }
  ctx.strokeStyle = 'rgba(190,210,255,.16)'; ctx.lineWidth = 1.6; ctx.beginPath();   // rain, slanting in the wind
  for (const r of s.rain) { r.y += r.v * dt; r.x += r.v * .18 * dt; if (r.y > H + 30) { r.y = -30; r.x = rand(-100, 720); } if (r.x > 740) r.x -= 820; ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.l * .18, r.y - r.l); }
  ctx.stroke();
}

/* ================================================================ records */
const Records = {
  d() { return Save.d.rec || (Save.d.rec = { top: [], hs: 0, hsN: '', hsB: 0 }); },
  innings(runs, balls, card, mode) {                         // a batting innings of yours: the top five, and the highest single score
    const r = this.d(); r.top.push({ r: runs, b: balls, m: mode }); r.top.sort((a, b) => b.r - a.r); r.top.length = Math.min(5, r.top.length);
    for (const x of card || []) if (x.r > r.hs) { r.hs = x.r; r.hsN = x.n; r.hsB = x.b; }
    Save.save();
  }
};
class RecordsScene {
  constructor() { menuBG(this); this.at = G.t; }
  back() { G.go(() => new Menu()); }
  frame() {
    const H = G.H, t = G.t - this.at - .05, r = Records.d(), cs = Save.d.career || {}, chs = Object.values(Save.d.chal || {}).reduce((a, b) => a + b, 0);
    drawMenuBG(this); if (backBtn()) this.back(); header('RECORDS');
    const i3 = (n, fb) => ico3(n, fb, 76);
    const stats = [['BEST SMASH', Save.d.best || 0, i3('flame', icoFlame), '#ff5d8f'], ['LONGEST SIX', Save.d.long ? Save.d.long + 'M' : '-', i3('quick', icoBolt), '#ffd23f'], ['HIGHEST SCORE', r.hs ? r.hs + (r.hsB ? ' (' + r.hsB + ')' : '') : '-', i3('bat', icoBat), '#5dd6ff'],
      ['TOTAL SIXES', Save.d.sixes || 0, i3('target', icoTarget), '#ffb347'], ['WICKETS', Save.d.wkts || 0, i3('stumps', icoStumps), '#5dff9b'], ['WINS', Save.d.wins || 0, i3('trophy', icoTrophy), '#ffd23f'],
      ['TITLES', (cs.titles || 0) + (Save.d.cupWins || 0), i3('crown', icoTrophy), '#ffd23f'], ['CHALLENGE STARS', chs + '/' + CHAL.length * 3, i3('star', icoTarget), '#ff8fb0'], ['TOUR STARS', Object.values(Save.d.stars).reduce((a, b) => a + b, 0) + '/36', i3('globe', icoGlobe), '#9fe3ff']];
    const y0 = 196, cw = 212, ch = 132;
    stats.forEach((s, i) => {
      const u = E.out(stag(t, i, .04, .3)); if (u <= 0) return; const x = 128 + (i % 3) * 232, y = y0 + Math.floor(i / 3) * (ch + 14);
      ctx.save(); ctx.globalAlpha = u; ctx.translate(0, (1 - u) * 24);
      glass(x - cw / 2, y, cw, ch, 20); s[2](x, y + 38, s[3], 1);
      T('' + s[1], x, y + 90, 28, '#fff', 'center', { max: cw - 20, sh: 1 }); T(s[0], x, y + 116, 13, '#9fb0ff', 'center', { it: false, w: 800, max: cw - 16 });
      ctx.restore();
    });
    const ly = y0 + 3 * (ch + 14) + 10, u = E.out(clamp((t - .35) / .35, 0, 1));
    ctx.save(); ctx.globalAlpha = u; glass(36, ly, 648, 76 + 5 * 50, 24); T('TOP INNINGS', 360, ly + 38, 24, '#ffd23f', 'center', { it: false, w: 900 });
    for (let i = 0; i < 5; i++) {
      const e = r.top[i], ry = ly + 92 + i * 50; ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.07)'; rr(56, ry - 22, 608, 44, 12); ctx.fill();
      T('' + (i + 1), 86, ry, 22, i ? '#9fb0ff' : '#ffd23f', 'center', { it: false });
      if (e) { T(e.r + (e.b ? '  (' + e.b + ' BALLS)' : ''), 120, ry, 22, '#fff', 'left', { it: false, w: 900 }); T(e.m, 640, ry, 15, '#9fb0ff', 'right', { it: false, w: 800 }); }
      else T('-', 120, ry, 20, '#5a6494', 'left', { it: false });
    }
    T('PLAY YOUR FRIENDS FOR REAL: CHALLENGE CODES IN MULTIPLAYER', 360, ly + 76 + 5 * 50 + 34, 14, '#9fb0ff', 'center', { it: false, w: 800, max: 640 });
    ctx.restore();
  }
}

/* ================================================================ the squad: your eleven, each with power and timing to upgrade */
const SQ_COST = [80, 180, 320, 500], SQ_MAX = 4;
function squadLvl(i) { const s = Save.d.squad; return (s && s[i]) || { p: 0, t: 0 }; }
class Squad {
  constructor(sel = 0) { menuBG(this); this.at = G.t; this.sel = sel; this.bump = { k: '', at: -9 }; }
  back() { G.go(() => new Menu()); }
  up(i, k) {
    const s = Save.d.squad || (Save.d.squad = {}), L = s[i] || (s[i] = { p: 0, t: 0 }), cost = SQ_COST[L[k]];
    if (L[k] >= SQ_MAX || Save.d.coins < cost) { Sfx.miss(); buzz(30); return; }
    Save.d.coins -= cost; L[k]++; Save.save(); Sfx.coin(); Sfx.star(); buzz(15); this.bump = { k: i + k, at: G.t };
  }
  frame() {
    const H = G.H, t = G.t - this.at - .05, i = this.sel, L = squadLvl(i), lh = i === 0 ? !!Save.d.lefty : i % 4 === 2;
    drawMenuBG(this); if (backBtn()) this.back(); header('SQUAD');
    const ed = k => G.go(() => new EditField(teamField(k, i), () => new Squad(i)));      // team.js: the fields in dashed frames can be changed
    if (editChip(36, 124, 440, 52)) ed('team');
    badge(66, 150, 19, ME); T(ME.n, 96, 151, 24, '#fff', 'left', { max: 320 });
    // the selected batter
    glass(36, 196, 648, 330, 26);
    const u = E.back(clamp((G.t - (this.selAt || this.at)) / .4, 0, 1));
    groundShadow(176, 486, 50, .3);
    Puppet.draw('hero', 'nstand', G.t, 176, 488, 260 * (.85 + .15 * u), { az: 90, el: 6, look: myLook(i), num: JERSEY[i], fem: heroFem(), mirror: lh, team: ME.c1, bat: i === 0 && Save.d.bat ? BATS[Save.d.bat].c : null });
    if (editChip(322, 218, 150, 52)) ed('num');
    T('#' + JERSEY[i], 334, 245, 38, '#ffd23f', 'left');
    if (editChip(322, 276, 350, 42)) ed('name');
    T(NAMES[i], 334, 298, 26, '#fff', 'left', { max: 296 });
    T((lh ? 'LEFT' : 'RIGHT') + '-HANDED  ·  ' + ['OPENER', 'OPENER', 'TOP ORDER', 'TOP ORDER', 'MIDDLE ORDER', 'MIDDLE ORDER', 'MIDDLE ORDER', 'ALL-ROUNDER', 'ALL-ROUNDER', 'TAIL', 'TAIL'][i], 330, 338, 14, '#9fb0ff', 'left', { it: false, w: 800 });
    [['POWER', 'p', '+6% DISTANCE A LEVEL', '#ff8a2a'], ['TIMING', 't', '+7% TIMING WINDOW A LEVEL', '#5dd6ff']].forEach(([nm, k, d, col], j) => {
      const y = 380 + j * 74, lv = L[k], fresh = this.bump.k === i + k && G.t - this.bump.at < .5;
      T(nm, 330, y, 18, '#fff', 'left', { it: false, w: 900 }); T(d, 330, y + 22, 11, '#7f8bc4', 'left', { it: false, w: 800 });
      for (let q = 0; q < SQ_MAX; q++) { ctx.fillStyle = q < lv ? (fresh && q === lv - 1 ? '#fff' : col) : 'rgba(255,255,255,.12)'; rr(430 + q * 30, y - 10, 24, 14, 5); ctx.fill(); }
      const max = lv >= SQ_MAX, cost = SQ_COST[lv];
      if (Btn(610, y + 4, 120, 56, max ? 'MAX' : '', { c: max ? '#4a5380' : Save.d.coins >= cost ? '#ffc21a' : '#5a6494', tc: '#fff', fs: 20, dis: max, icon: max ? null : (x, yy) => { coin(x - 26, yy, 11); T('' + cost, x + 10, yy + 1, 20, Save.d.coins >= cost ? '#1b1440' : '#cfd6ff', 'center', { it: false }); } })) this.up(i, k);
    });
    // the eleven
    const y0 = 556, rh = Math.min(78, (H - y0 - 30) / 6);
    for (let n = 0; n < 11; n++) {
      const col = n < 6 ? 0 : 1, row = n < 6 ? n : n - 6, x = 36 + col * 330, y = y0 + row * rh, Ln = squadLvl(n), on = n === i, uu = E.out(stag(t, n, .03, .25));
      if (uu <= 0) continue;
      ctx.save(); ctx.globalAlpha = uu;
      glass(x, y, 318, rh - 10, 16, on ? { bd: '#ffd23f', bw: 3, c1: 'rgba(70,84,170,.9)', c2: 'rgba(30,36,96,.92)' } : {});
      circ(x + 34, y + (rh - 10) / 2, 22, on ? '#ffd23f' : '#2a3577'); T('' + JERSEY[n], x + 34, y + (rh - 10) / 2 + 1, 18, on ? '#141033' : '#fff', 'center', { it: false });
      T(NAMES[n], x + 66, y + (rh - 10) / 2 - 10, 18, '#fff', 'left', { it: false, w: 900, max: 160 });
      for (let q = 0; q < SQ_MAX; q++) { ctx.fillStyle = q < Ln.p ? '#ff8a2a' : 'rgba(255,255,255,.1)'; rr(x + 66 + q * 18, y + (rh - 10) / 2 + 9, 14, 7, 3); ctx.fill(); ctx.fillStyle = q < Ln.t ? '#5dd6ff' : 'rgba(255,255,255,.1)'; rr(x + 154 + q * 18, y + (rh - 10) / 2 + 9, 14, 7, 3); ctx.fill(); }
      T('★'.repeat(1 + Math.floor((Ln.p + Ln.t) / 2)), x + 302, y + (rh - 10) / 2, 16, '#ffd23f', 'right', { it: false });
      ctx.restore();
      if (Hot(x + 159, y + (rh - 10) / 2, 318, rh - 10, 16) && n !== i) { this.sel = n; this.selAt = G.t; }
    }
  }
}

/* ================================================================ scenario challenges */
const CHAL = [
  { n: 'LAST OVER BLITZ', d: 'NEED 16 OFF THE LAST OVER. THE STORM IS UP: PERFECT HITS ARE SIXES.', ov: 1, wk: 2, target: 16, dl: 1, sm: 1 },
  { n: 'SURVIVE THE OVER', d: 'A HOSTILE OVER OF PACE. DO NOT GET OUT.', ov: 1, wk: 1, goal: 'survive', dl: 2, spin: false },
  { n: 'SIX HITTER', d: 'HIT 2 SIXES IN 2 OVERS. FILL THE STORM BAR, THEN TIME IT PERFECTLY.', ov: 2, wk: 3, goal: 'sixes', n2: 2, dl: 1, sm: .6 },
  { n: 'CHASE 30 OFF 12', d: '30 TO WIN OFF TWO OVERS. THREE WICKETS LEFT.', ov: 2, wk: 3, target: 30, dl: 1, sm: .5 },
  { n: 'TAIL-END HERO', d: 'LAST MAN IN. 10 OFF 6 TO WIN IT.', ov: 1, wk: 1, target: 10, dl: 1 },
  { n: 'SPIN TEST', d: 'TWO OVERS OF SPIN. SCORE 20.', ov: 2, wk: 3, target: 20, dl: 1, spin: true },
  { n: 'BOUNDARY RUSH', d: 'HIT THREE FOURS IN TWO OVERS.', ov: 2, wk: 3, goal: 'fours', n2: 3, dl: 1 },
  { n: 'PACE BARRAGE', d: 'FAST AND HOSTILE. 24 OFF 12.', ov: 2, wk: 2, target: 24, dl: 2, spin: false, sm: .4 },
  { n: 'DEFEND 8', d: 'BOWL THE LAST OVER. DEFEND 8 RUNS.', ov: 1, wk: 2, target: 9, dl: 1, bowl: true },
  { n: 'BIG FINISH', d: '36 OFF THE LAST TWO OVERS. THE STORM IS UP: GO BIG.', ov: 2, wk: 3, target: 36, dl: 2, sm: 1 },
  { n: 'WICKET HUNT', d: 'TAKE TWO WICKETS IN TWO OVERS.', ov: 2, wk: 2, target: 99, dl: 1, bowl: true, goal: 'wkts', n2: 2 },
  { n: 'NIGHT CHASE', d: 'UNDER LIGHTS. 45 OFF THREE OVERS.', ov: 3, wk: 3, target: 45, dl: 2, tod: 'night', sm: .5 }
];
function chalCfg(i) {
  const c = CHAL[i];
  return { mode: 'chal', ch: i, bowl: !!c.bowl, view: c.bowl ? Save.d.bview || 'bowler' : undefined, dl: c.dl, opp: TEAMS[(i * 5 + 3) % TEAMS.length], overs: c.ov, wk: c.wk, target: c.target || 0, sm0: c.bowl ? 0 : c.sm || 0,
    d: c.bowl ? [.4, 1, 1.8][c.dl] : [.3, 1, 1.7][c.dl], tod: c.tod || ['day', 'dusk', 'night'][i % 3], title: 'CHALLENGE ' + (i + 1) + '  ·  ' + c.n };
}
const ChalMix = Base => class extends Base {
  get ch() { return CHAL[this.cfg.ch]; }
  newOver(spin, arm) { const c = this.ch; return super.newOver(c.spin !== undefined && !this.bowling ? c.spin : spin, arm); }
  goalMet() { const c = this.ch; return c.goal === 'sixes' ? this.st.s >= c.n2 : c.goal === 'fours' ? this.st.f >= c.n2 : false; }
  nextBall() { if (this.ph !== 'end' && this.goalMet()) return this.finish(true); return super.nextBall(); }
  finish(won) {
    const c = this.ch;
    if (c.goal === 'survive') won = this.wk < this.cfg.wk; else if (c.goal === 'sixes' || c.goal === 'fours') won = this.goalMet(); else if (c.goal === 'wkts') won = this.wk >= c.n2;
    super.finish(won);
  }
  endBanner(won) { return { title: won ? 'CHALLENGE DONE!' : 'CHALLENGE FAILED', sub: this.ch.n, col: won ? '#ffd23f' : '#ff4d5e', cut: won === !this.bowling ? 'hero' : 'bowler' }; }
  hudInfo() {
    const c = this.ch, left = this.total - this.balls;
    if (c.goal === 'sixes') return [c.n, '#ffd23f', 'SIXES ' + this.st.s + '/' + c.n2 + '  ·  ' + left + ' BALLS'];
    if (c.goal === 'fours') return [c.n, '#ffd23f', 'FOURS ' + this.st.f + '/' + c.n2 + '  ·  ' + left + ' BALLS'];
    if (c.goal === 'survive') return [c.n, '#ffd23f', left + (left === 1 ? ' BALL TO SURVIVE' : ' BALLS TO SURVIVE')];
    if (c.goal === 'wkts') return [c.n, '#ffd23f', 'WICKETS ' + this.wk + '/' + c.n2 + '  ·  ' + left + ' BALLS'];
    return super.hudInfo();
  }
  drawIntro() {
    const c = this.ch, H = G.H, y = H * .3, t = this.pt, up = clamp(t / .34, 0, 1);
    ctx.fillStyle = `rgba(6,8,30,${.72 * clamp(t / .25, 0, 1)})`; ctx.fillRect(0, 142, 720, H);
    popAt(360, y + 230, .82 + .18 * E.back(up), up * 2, () => {
      glass(50, y, 620, 460, 34, { bd: 'rgba(255,210,63,.6)', bw: 2.5 });
      T('CHALLENGE ' + (this.cfg.ch + 1), 360, y + 50, 22, '#9fb0ff', 'center', { it: false, w: 900 });
      popText(c.n, 360, y + 104, 46, '#ffd23f', t - .1, { max: 560, gap: .02 });
      ctx.globalAlpha = clamp((t - .4) / .3, 0, 1); icoTarget(360, y + 196, '#ffd23f', 1.6);
      wrapC(c.d, 360, y + 272, 540, 26, '#fff', 34);
      const best = (Save.d.chal || {})[this.cfg.ch] || 0; for (let k = 0; k < 3; k++) star(316 + k * 44, y + 360, 16, k < best ? '#ffd23f' : 'rgba(255,255,255,.15)');
      ctx.globalAlpha = clamp((t - .9) / .3, 0, 1) * (.6 + Math.sin(G.t * 5) * .4); T('TAP TO START', 360, y + 420, 28, '#fff'); ctx.globalAlpha = 1;
    });
  }
  after() { return new ChalResult(this); }
};
class ChalBat extends ChalMix(Match) { }
class ChalBowl extends ChalMix(BowlMatch) { }
function wrapC(s, x, y, maxW, size, col, lh) {               // centred, wrapped text
  ctx.font = `800 ${size}px ${FONT}`; const words = s.split(' '), lines = []; let line = '';
  for (const w of words) { const tt = line ? line + ' ' + w : w; if (ctx.measureText(tt).width > maxW && line) { lines.push(line); line = w; } else line = tt; }
  if (line) lines.push(line); lines.forEach((l, i) => T(l, x, y + (i - (lines.length - 1) / 2) * lh, size, col, 'center', { it: false, w: 800 }));
}
class Challenges {
  constructor() { menuBG(this); this.at = G.t; Save.d.chalSeen = 1; Save.save(); }
  back() { G.go(() => new Menu()); }
  frame() {
    const H = G.H, t = G.t - this.at - .05, S = Save.d.chal || {}, tot = Object.values(S).reduce((a, b) => a + b, 0);
    drawMenuBG(this); if (backBtn()) this.back(); header('CHALLENGES');
    T('★ ' + tot + ' / ' + CHAL.length * 3, 360, 150, 22, '#ffd23f', 'center', { it: false, w: 900 });
    const y0 = 196, rh = Math.min(150, (H - y0 - 30) / 6), cw = 316;
    CHAL.forEach((c, i) => {
      const x = 196 + (i % 2) * 328, y = y0 + Math.floor(i / 2) * rh + (rh - 12) / 2, st = S[i] || 0, open = unlockAll() || i === 0 || (S[i - 1] || 0) > 0;
      const hit = Tile(x, y, cw, rh - 12, '', null, { in: stag(t, i, .035, .28), dis: !open, lockX: cw / 2 - 30, lockY: 8, accent: c.bowl ? '#5dff9b' : '#ffd23f', r: 18 });
      ctx.save(); ctx.globalAlpha = clamp(stag(t, i, .035, .28) * 1.8, 0, 1) * (open ? 1 : .45);
      T((i + 1) + '. ' + c.n, x - cw / 2 + 18, y - (rh - 12) * .2, 19, '#fff', 'left', { it: false, w: 900, max: cw - 40 });
      T(c.bowl ? 'BOWLING' : 'BATTING', x - cw / 2 + 18, y + 4, 12, c.bowl ? '#5dff9b' : '#ffd23f', 'left', { it: false, w: 900 });
      ctx.font = `800 12px ${FONT}`; T(c.d, x - cw / 2 + 18, y + (rh - 12) * .22, 12, '#9fb0ff', 'left', { it: false, w: 800, max: cw - 36 });
      for (let k = 0; k < 3; k++) star(x + cw / 2 - 72 + k * 24, y - (rh - 12) * .2, 9, k < st ? '#ffd23f' : 'rgba(255,255,255,.15)');
      ctx.restore();
      if (hit && open) G.go(() => { const cf = chalCfg(i); return cf.bowl ? new ChalBowl(cf) : new ChalBat(cf); });
    });
  }
}
class ChalResult {
  constructor(m) {
    const c = m.ch, i = m.cfg.ch, won = m.won, S = Save.d.chal || (Save.d.chal = {}), spare = m.total - m.balls;
    let st = 0;
    if (won) {
      st = 1;
      if (c.goal === 'survive' ? m.runs >= 6 : spare >= Math.ceil(m.total * .25)) st++;
      if (c.bowl ? (c.goal === 'wkts' ? m.runs <= 10 : m.runs <= Math.floor((c.target - 1) / 2)) : m.wk === 0) st++;
    }
    const gained = Math.max(0, st - (S[i] || 0)); if (st > (S[i] || 0)) S[i] = st;
    this.coins = (won ? 15 : 0) + gained * 30; Save.d.coins += this.coins; Fame.add(Fame.forMatch(won, m.runs, m.st && m.st.s, m.bowling ? m.wk : 0)); if (won) { Save.d.wins++; if (Daily.on(m)) Daily.add('win'); }
    if (!m.bowling) Records.innings(m.runs, m.balls, m.batCard(), 'CHALLENGE');
    Save.save(); this.m = m; this.won = won; this.stars = st; this.at = G.t; this.sn = 0; G.onResize = null; Sfx.crowd(.03);
  }
  back() { G.go(() => new Challenges()); }
  frame() {
    const m = this.m, c = m.ch, H = G.H, y = H * .16, t = G.t - this.at;
    blit(m.bgP); ctx.fillStyle = 'rgba(8,8,34,.86)'; ctx.fillRect(0, 0, 720, H);
    const ut = clamp(t / .28, 0, 1);
    if (this.won && t > .28) sunburst(360, y + 40, 460, '#ffd23f', .1 * clamp((t - .28) / .4, 0, 1), G.t * .35, 14);
    ctx.globalAlpha = ut; T(this.won ? 'COMPLETE!' : 'FAILED', 360, y + 40, 86 * lerp(3, 1, E.out(ut)), this.won ? '#ffd23f' : '#ff5d6e', 'center', { st: '#fff', sw: 5 }); ctx.globalAlpha = 1;
    const up = E.out(clamp((t - .2) / .38, 0, 1));
    ctx.save(); ctx.translate(0, (1 - up) * 80); ctx.globalAlpha = up;
    glass(50, y + 120, 620, 440, 34);
    T(c.n, 360, y + 176, 30, '#fff', 'center', { max: 560 });
    T((m.bowling ? 'THEY MADE ' : '') + m.runs + '/' + m.wk + '  ·  ' + ovsOf(m.balls) + ' OVERS', 360, y + 230, 24, '#9fb0ff', 'center', { it: false, w: 800 });
    for (let k = 0; k < 3; k++) {
      const on = k < this.stars, at = .6 + k * .3, u = clamp((t - at) / .3, 0, 1), sx = 240 + k * 120, sy = y + 330 - (k === 1 ? 14 : 0);
      if (on && t >= at && this.sn <= k) { this.sn = k + 1; Sfx.star(); }
      star(sx, sy, 44, 'rgba(255,255,255,.14)');
      if (on && u > 0) { ctx.save(); ctx.translate(sx, sy); ctx.rotate((1 - E.out(u)) * -1.2); star(0, 0, 44 * E.elastic(u), '#ffd23f', '#a06a00'); ctx.restore(); }
    }
    T(['', 'WIN', 'WIN WITH BALLS TO SPARE', 'A PERFECT RUN'][this.stars] || 'TRY AGAIN', 360, y + 420, 20, '#c3ccff', 'center', { it: false, w: 800 });
    coin(300, y + 490, 22); T('+' + Math.round(this.coins * E.out(clamp((t - 1) / .8, 0, 1))), 336, y + 492, 40, '#ffd23f', 'left', { sh: 1 });
    ctx.restore();
    const by = Math.min(H - 160, y + 640), bin = i => stag(t - 1, i, .09, .32), i = m.cfg.ch, nxt = this.won && i < CHAL.length - 1;
    if (Btn(360, by, 520, 104, nxt ? 'NEXT CHALLENGE' : 'TRY AGAIN', { in: bin(0), pulse: 1 })) G.go(() => { const cf = chalCfg(nxt ? i + 1 : i); return cf.bowl ? new ChalBowl(cf) : new ChalBat(cf); });
    if (Btn(360, by + 108, 300, 78, 'CHALLENGES', { c: '#8a6bff', tc: '#fff', fs: 26, in: bin(1) })) this.back();
  }
}

/* ================================================================ career: a season in a league of six, the top two meet in the final */
function isCareer(F) { return !!(F && F.career); }
function careerData() { return Save.d.career || (Save.d.career = Career.newSeason(1, 0)); }
class Career {
  static newSeason(s, titles) {
    const pool = TEAMS.map((_, i) => i).sort(() => Math.random() - .5).slice(0, 5), teams = [-1].concat(pool), tbl = {};
    for (const k of teams) tbl[k] = { p: 0, w: 0, l: 0, pts: 0, rd: 0 };
    return { s, titles: titles || 0, teams, fx: pool.slice().sort(() => Math.random() - .5), r: 0, tbl, fin: null, done: false, champ: null };
  }
  static strength(s) { return clamp(.45 + (s - 1) * .25, .45, 1.8); }
  static next() {                                            // the next match for you, as a full match
    const C = careerData(), fin = C.r >= 5, opp = fin ? C.fin : C.fx[C.r];
    return { overs: 3, wk: 3, d: Career.strength(C.s), dl: 1, opp: TEAMS[opp], tod: fin ? 'night' : ['day', 'dusk', 'night'][C.r % 3], sc: [], first: null, career: { s: C.s, r: C.r, fin, opp } };
  }
  static table() { const C = careerData(); return C.teams.slice().sort((a, b) => C.tbl[b].pts - C.tbl[a].pts || C.tbl[b].rd - C.tbl[a].rd); }
  static res(C, a, b, win, rd) {                             // a played b: win 1 (a won), -1 (b won), 0 (tie); rd: run difference
    const A = C.tbl[a], B = C.tbl[b]; A.p++; B.p++;
    if (win > 0) { A.w++; B.l++; A.pts += 2; } else if (win < 0) { B.w++; A.l++; B.pts += 2; } else { A.pts++; B.pts++; }
    A.rd += rd * (win >= 0 ? 1 : -1); B.rd -= rd * (win >= 0 ? 1 : -1);
  }
  static record(F, res) {                                    // after one of your career matches
    const C = careerData(), k = F.career, you = F.sc.find(s => s.you) || { runs: 0 }, opp = F.sc.find(s => !s.you) || { runs: 0 }, rd = Math.abs(you.runs - opp.runs);
    if (k.s !== C.s || k.r !== C.r || C.done) return null;       // an old fixture: already counted
    const out = { coins: 0, final: k.fin };
    if (!k.fin) {
      Career.res(C, -1, k.opp, F.win || 0, rd);
      const rest = C.teams.filter(x => x !== -1 && x !== k.opp).sort(() => Math.random() - .5);   // the round's other two matches
      for (let i = 0; i < rest.length; i += 2) Career.res(C, rest[i], rest[i + 1], Math.random() < .5 ? 1 : -1, randi(1, 30));
      C.r++; out.coins = F.win > 0 ? 25 : 0;
      if (C.r >= 5) {                                        // the league is done: are you in the final?
        const t = Career.table();
        if (t[0] === -1 || t[1] === -1) C.fin = t[0] === -1 ? t[1] : t[0];
        else { C.done = true; C.champ = Math.random() < .5 ? t[0] : t[1]; }
      }
    } else {
      C.done = true; C.r = 6; C.champ = F.win > 0 ? -1 : k.opp;
      if (F.win > 0) { C.titles++; out.coins = 250; out.title = true; }
    }
    Save.d.coins += out.coins; res.coins += out.coins; Save.save();
    return out;
  }
  constructor() { menuBG(this); this.at = G.t; Save.d.careerSeen = 1; Save.save(); }
  back() { G.go(() => new Menu()); }
  frame() {
    const H = G.H, t = G.t - this.at - .05, C = careerData(), tb = Career.table();
    drawMenuBG(this); if (backBtn()) this.back(); header('CAREER');
    T('SEASON ' + C.s, 360, 150, 24, '#ffd23f', 'center', { it: false, w: 900 });
    if (C.titles) { icoTrophy(560, 150, '#ffd23f', .7); T('× ' + C.titles, 580, 152, 20, '#ffd23f', 'left', { it: false }); }
    // league table
    const ty = 190, rh = 58, up = E.out(clamp(t / .35, 0, 1));
    ctx.save(); ctx.globalAlpha = up; ctx.translate(0, (1 - up) * 30);
    glass(36, ty, 648, 64 + rh * 6, 24);
    const cols = [['P', 452], ['W', 502], ['L', 552], ['PTS', 612], ['+/-', 662]];
    T('TEAM', 120, ty + 32, 14, '#9fb0ff', 'left', { it: false, w: 900 }); for (const [h, x] of cols) T(h, x, ty + 32, 14, '#9fb0ff', 'center', { it: false, w: 900 });
    tb.forEach((k, i) => {
      const y = ty + 64 + i * rh + rh / 2, me = k === -1, tm = me ? ME : TEAMS[k], r = C.tbl[k], top2 = i < 2;
      if (me) { ctx.fillStyle = 'rgba(255,210,63,.14)'; rr(46, y - rh / 2 + 4, 628, rh - 8, 12); ctx.fill(); ctx.strokeStyle = 'rgba(255,210,63,.6)'; ctx.lineWidth = 2; ctx.stroke(); }
      T('' + (i + 1), 68, y, 20, top2 ? '#5dff9b' : '#9fb0ff', 'center', { it: false });
      badge(102, y, 18, tm); T(tm.n, 130, y, 17, '#fff', 'left', { it: false, w: 900, max: 270 });
      [r.p, r.w, r.l, r.pts, (r.rd > 0 ? '+' : '') + r.rd].forEach((v, j) => T('' + v, cols[j][1], y, j === 3 ? 20 : 17, j === 3 ? '#ffd23f' : '#fff', 'center', { it: false, w: j === 3 ? 900 : 800 }));
    });
    T('TOP TWO PLAY THE FINAL', 360, ty + 64 + rh * 6 + 22, 13, '#5dff9b', 'center', { it: false, w: 800 });
    ctx.restore();
    // next match / season result
    const ny = ty + 64 + rh * 6 + 54, u2 = E.out(clamp((t - .2) / .35, 0, 1));
    ctx.save(); ctx.globalAlpha = u2; ctx.translate(0, (1 - u2) * 30);
    glass(36, ny, 648, 280, 26, { bd: 'rgba(255,210,63,.55)', bw: 2.5 });
    if (!C.done) {
      const fin = C.r >= 5, opp = TEAMS[fin ? C.fin : C.fx[C.r]];
      T(fin ? 'THE FINAL' : 'ROUND ' + (C.r + 1) + ' OF 5', 360, ny + 40, 24, '#ffd23f', 'center', { it: false, w: 900 });
      badge(190, ny + 100, 40, ME); badge(530, ny + 100, 40, opp); T('VS', 360, ny + 100, 36, '#fff', 'center', { st: '#141033' });
      T(ME.n, 190, ny + 156, 16, '#fff', 'center', { it: false, w: 900, max: 220 }); T(opp.n, 530, ny + 156, 16, '#fff', 'center', { it: false, w: 900, max: 220 });
      ctx.restore();
      if (Btn(360, ny + 226, 300, 70, fin ? 'PLAY FINAL' : 'PLAY', { in: clamp((t - .4) / .3, 0, 1), pulse: 1, fs: 34 })) G.go(() => new Toss(Career.next()));
    } else {
      const won = C.champ === -1, ch = won ? ME : TEAMS[C.champ];
      if (won) { sunburst(360, ny + 92, 200, '#ffd23f', .12, G.t * .4, 12); icoTrophy(360, ny + 86, '#ffd23f', 2.2); }
      else badge(360, ny + 86, 44, ch);
      T(won ? 'CHAMPIONS!' : ch.n + ' WIN THE TITLE', 360, ny + 156, won ? 34 : 24, won ? '#ffd23f' : '#fff', 'center', { max: 600 });
      ctx.restore();
      if (Btn(360, ny + 226, 320, 70, 'NEW SEASON', { in: clamp((t - .4) / .3, 0, 1), pulse: 1, fs: 30 })) { Save.d.career = Career.newSeason(C.s + 1, C.titles); Save.save(); this.at = G.t; Sfx.star(); }
    }
  }
}

/* ================================================================ scorecard and player of the match */
function potmOf(F) {
  let best = null;
  const consider = (v, o) => { if (!best || v > best.v) best = Object.assign({ v }, o); };
  F.sc.forEach(s => {
    if (!s) return;
    const batWon = (s.you && F.win > 0) || (!s.you && F.win < 0), bowlWon = (!s.you && F.win > 0) || (s.you && F.win < 0);
    (s.card || []).forEach(x => consider((x.r + (x.r >= 30 ? 10 : 0) + (x.b ? x.r / x.b * 4 : 0)) * (batWon ? 1.15 : 1), { n: x.n, num: x.num, you: s.you, line: x.r + (x.how ? '' : '*') + ' (' + x.b + ')', what: 'RUNS' }));
    (s.bowl || []).forEach(f => consider((f.w * 22 + Math.max(0, f.b * 1.2 - f.r)) * (bowlWon ? 1.15 : 1), { n: f.n, you: !s.you, line: f.w + '/' + f.r + ' (' + ovsOf(f.b) + ')', what: 'BOWLING' }));
  });
  return best;
}
function drawScorecard(F, potm, t) {
  const H = G.H, u = E.out(clamp(t / .3, 0, 1));
  ctx.fillStyle = `rgba(5,8,26,${.9 * u})`; ctx.fillRect(0, 0, 720, H);
  ctx.save(); ctx.globalAlpha = u; ctx.translate(0, (1 - u) * 40);
  T('SCORECARD', 360, 60, 40, '#fff', 'center', { sh: 1 });
  let y = 100;
  if (potm) {                                                // player of the match
    glass(36, y, 648, 104, 22, { bd: 'rgba(255,210,63,.7)', bw: 2.5, c1: 'rgba(90,70,20,.85)', c2: 'rgba(40,28,8,.9)' });
    star(86, y + 52, 26, '#ffd23f', '#a06a00');
    T('PLAYER OF THE MATCH', 130, y + 30, 14, '#ffd23f', 'left', { it: false, w: 900 });
    T(potm.n, 130, y + 62, 26, '#fff', 'left', { max: 300 }); T((potm.you ? ME : F.opp).n, 130, y + 88, 12, '#d9c79a', 'left', { it: false, w: 800 });
    T(potm.line, 650, y + 52, 32, '#ffd23f', 'right', { sh: 1 }); T(potm.what, 650, y + 82, 12, '#d9c79a', 'right', { it: false, w: 800 });
    y += 120;
  }
  const room = (H - y - 110) / 2;
  F.sc.forEach((s, i) => {
    if (!s) return; const side = s.you ? ME : F.opp, card = (s.card || []).slice(0, 7), bowl = (s.bowl || []).filter(f => f.b > 0).slice(0, 4), rows = card.length + bowl.length, rh = Math.min(30, (room - 86) / Math.max(1, rows));
    glass(36, y, 648, room - 12, 20);
    badge(70, y + 30, 18, side); T(side.n, 98, y + 30, 20, '#fff', 'left', { it: false, w: 900, max: 330 });
    T(s.runs + '/' + s.wk + '  (' + ovsOf(s.balls) + ')', 664, y + 30, 22, '#ffd23f', 'right', { it: false, w: 900 });
    let ry = y + 66;
    for (const x of card) {
      T(x.n, 60, ry, 15, '#fff', 'left', { it: false, w: 800, max: 200 }); T(x.how ? x.how : 'NOT OUT', 290, ry, 12, x.how ? '#9fb0ff' : '#5dff9b', 'left', { it: false, w: 800, max: 220 });
      T(x.r + '', 600, ry, 16, '#fff', 'right', { it: false, w: 900 }); T('(' + x.b + ')', 664, ry, 13, '#9fb0ff', 'right', { it: false, w: 800 }); ry += rh;
    }
    if (bowl.length) {
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(56, ry - rh * .45, 608, 1.5);
      for (const f of bowl) { T(f.n, 60, ry + 4, 14, '#c3ccff', 'left', { it: false, w: 800, max: 220 }); T(ovsOf(f.b) + ' OV   ' + f.r + ' RUNS   ' + f.w + ' WKT', 664, ry + 4, 13, '#c3ccff', 'right', { it: false, w: 800 }); ry += rh; }
    }
    y += room;
  });
  ctx.restore();
  return Btn(360, H - 62, 300, 76, 'CLOSE', { c: '#8a6bff', tc: '#fff', fs: 28, in: clamp((t - .2) / .3, 0, 1) });
}

/* 3D UI art (assets/ui3d.webp, rendered by build/ui3d/icons.py): draw piece n centred at (x, y), size px across. False if not loaded. */
function ui3d(n, x, y, size) {
  const U = window.UI3D, im = Art.img.ui3d, r = U && U.r[n]; if (!r || !im || !im.complete || !im.naturalWidth) return false;
  const k = size / Math.max(r[2], r[3]); ctx.drawImage(im, r[0], r[1], r[2], r[3], x - r[2] * k / 2, y - r[3] * k / 2, r[2] * k, r[3] * k); return true;
}
/* an icon function (x, y, c, s) that draws the 3D piece, or the old line icon if the art is missing */
function ico3(n, fb, size) { return (x, y, c, s = 1) => { if (!ui3d(n, x, y, size * s)) fb(x, y, c, s); }; }
