'use strict';
/* field: metres. origin = striker's stumps, +z towards bowler, +x = off side (screen right) */
const FLD = { a: 64, b: 72, cz: 10 };
const outF = (x, z) => (x * x) / (FLD.a * FLD.a) + ((z - FLD.cz) * (z - FLD.cz)) / (FLD.b * FLD.b) >= 1;
/* field camera. cam 0: behind the batter, looking down the pitch at the bowler (batting, and bowling's batter view).
   cam 1: behind the bowler's stumps, looking at the batter (bowling mode's bowler view); the world is turned round,
   so the off side (+x) is on the left of the screen. dep(z) is the distance in front of the camera. */
const P = {
  f: 1350, D: 12.5, h: 4.2, hz: 400, k: .40, cam: 0, zb: 20.12,
  set(cam) { this.cam = cam ? 1 : 0; Object.assign(this, cam ? { f: 2150, D: 12.5, h: 5, k: .29 } : { f: 1350, D: 12.5, h: 4.2, k: .40 }); },
  dep(z) { return this.cam ? this.zb - z + this.D : z + this.D; },
  s(z) { return this.f / this.dep(z); },
  x(x, z) { return 360 + (this.cam ? -x : x) * this.s(z); },
  y(y, z) { return this.hz + (this.h - y) * this.s(z); },
  ground(sx, sy) { const s = (sy - this.hz) / this.h, d = this.f / s; return { x: (sx - 360) / s * (this.cam ? -1 : 1), z: this.cam ? this.zb + this.D - d : d - this.D }; },
  farRope() { return this.cam ? FLD.cz - FLD.b : FLD.cz + FLD.b; }      // the boundary straight ahead of the camera
};
/* top-down tracker camera */
const TD = { k: 4.55, cy: 700, x(x) { return 360 + x * this.k; }, y(z) { return this.cy - (z - FLD.cz) * this.k; } };
function layout(cam) { P.set(cam); P.hz = Math.round(G.H * P.k); TD.cy = 150 + (G.H - 150) / 2; }

function layer(fn) {
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
  const old = ctx; ctx = c.getContext('2d'); ctx.setTransform(G.px, 0, 0, G.px, 0, 0);
  try { fn(); } finally { ctx = old; }
  return c;
}
function blit(c) { ctx.drawImage(c, 0, 0, G.W, G.H); }
const CROWD = ['#f4d35e', '#ee964b', '#f95738', '#e8e8f0', '#5bc0eb', '#9bc53d', '#c98b6b', '#7d5a44', '#ffffff', '#d16ba5'];

function buildPerspBG(todK, opp) {
  /* Art bible E1: the stadium render supplies sky, stands and outfield; the game draws the pitch on top
     so the ball's flight lines up exactly. The render is pinned so its boundary rope sits on the field's far edge.
     An alien side (Galactic Tour) plays at home: its planet's stadium (build/aliens/planets.py). */
  const H = G.H, st = ART.stadium, im = (opp && opp.planet && Art.img['pl_' + opp.planet]) || Art.img[todK], rope = P.y(0, P.farRope()), k = 720 / st.size[0];
  return layer(() => {
    ctx.fillStyle = '#0b1030'; ctx.fillRect(0, 0, 720, H);
    ctx.drawImage(im, 0, 0, st.size[0], st.rope, 0, rope - st.rope * k, 720, st.rope * k);                   // sky + stands
    ctx.drawImage(im, 0, st.rope - 1, st.size[0], st.size[1] - st.rope + 1, 0, rope - 1, 720, H - rope + 2); // outfield, stretched to the screen
    // 30-yard circle
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3; ctx.setLineDash([14, 12]); ctx.beginPath();
    for (let a = -110; a <= 110; a += 3) { const th = (a + (P.cam ? 180 : 0)) * Math.PI / 180, x = 27.4 * Math.sin(th), z = 10 + 27.4 * Math.cos(th); if (P.dep(z) > 3.5) ctx.lineTo(P.x(x, z), P.y(0, z)); }
    ctx.stroke(); ctx.setLineDash([]);
    // pitch
    const q = (x, z) => [P.x(x, z), P.y(0, z)];
    const poly = (pts, c) => { ctx.beginPath(); pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); };
    const strip = [q(-1.62, -1.7), q(1.62, -1.7), q(1.62, 21.8), q(-1.62, 21.8)];
    poly(strip.map(p => [p[0], p[1] + 5]), 'rgba(0,0,0,.16)');
    const g = ctx.createLinearGradient(0, P.y(0, 21.6), 0, P.y(0, -1.6)); g.addColorStop(0, '#d2b97a'); g.addColorStop(1, '#ecd69c');
    poly(strip, g);
    poly([q(-.5, 2), q(.5, 2), q(.45, 6.5), q(-.45, 6.5)], 'rgba(150,120,70,.2)');
    poly([q(-.4, 14), q(.4, 14), q(.4, 18), q(-.4, 18)], 'rgba(150,120,70,.18)');
    if (todK !== 'day') poly(strip, todK === 'dusk' ? 'rgba(120,50,60,.16)' : 'rgba(10,30,90,.24)');
    const ln = (x1, z1, x2, z2) => { const w = Math.max(1.5, .05 * P.s((z1 + z2) / 2)); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(P.x(x1, z1), P.y(0, z1)); ctx.lineTo(P.x(x2, z2), P.y(0, z2)); ctx.stroke(); };
    ctx.strokeStyle = '#fff';
    ln(-1.62, 1.22, 1.62, 1.22); ln(-1.32, 0, 1.32, 0); ln(-1.32, -1.2, -1.32, 1.22); ln(1.32, -1.2, 1.32, 1.22);
    ln(-1.62, 18.9, 1.62, 18.9); ln(-1.32, 20.12, 1.32, 20.12); ln(-1.32, 18.9, -1.32, 21.3); ln(1.32, 18.9, 1.32, 21.3);
    if (!P.cam) drawStumps(20.12, 0);                       // the far stumps; from the bowler's end they are drawn live, in front of the bowler
  });
}

/* What lies round the stadium in the top view (seen when the ball-cam follows a six out of the ground): a ring road with
   car parks, trees, city blocks and floodlight masts; lit windows and street lights after dark. Same layout every time. */
function drawSurrounds(todK, cx, cy, k) {
  const night = todK === 'night', dusk = todK === 'dusk', R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(91237), rnd = (a, b) => a + (b - a) * R();
  const ell = (m, c, st, lw, dash) => { ctx.beginPath(); ctx.ellipse(cx, cy, (FLD.a + m) * k, (FLD.b + m) * k, 0, 0, TAU); if (c) { ctx.fillStyle = c; ctx.fill(); } if (st) { ctx.strokeStyle = st; ctx.lineWidth = lw; if (dash) ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]); } };
  const C = night ? { land: '#141b2e', park: '#1c2436', road: '#262d3f', line: 'rgba(255,220,120,.35)', tree: '#0f2a22', tree2: '#18402f', plaza: '#2a3146', roofs: ['#2b3247', '#323a52', '#262c40', '#3a4058'], car: ['#5a6a8a', '#7a3a3a', '#3a5a7a', '#8a8a96'] }
    : dusk ? { land: '#3d5a3a', park: '#4a5748', road: '#4c4f5c', line: 'rgba(255,240,200,.55)', tree: '#28502c', tree2: '#3c6e3a', plaza: '#8d8a90', roofs: ['#7d6f74', '#8a7d80', '#6c6470', '#9a8a84'], car: ['#c84a3a', '#3a6ac8', '#e8e4dc', '#2a2a34', '#e8b43a'] }
    : { land: '#6aa257', park: '#7c8a86', road: '#6d7280', line: 'rgba(255,255,255,.75)', tree: '#2f7a37', tree2: '#4c9c45', plaza: '#cfd3dc', roofs: ['#b9bdc8', '#d4cfc6', '#a8afbd', '#c9b8a8', '#9aa6b5'], car: ['#e8483a', '#2f6bff', '#f4f4f4', '#26262e', '#ffc21a', '#3fae5a'] };
  ctx.fillStyle = C.land; ctx.fillRect(0, 0, 720, G.H);
  // city blocks round the edges, beyond the ring road
  for (let y = -20; y < G.H + 40; y += 96) for (let x = -20; x < 760; x += 104) {
    const dx = (x + 42 - cx) / ((FLD.a + 30) * k), dy = (y + 40 - cy) / ((FLD.b + 30) * k); if (dx * dx + dy * dy < 1) continue;   // the stadium grounds
    ctx.fillStyle = C.park; ctx.fillRect(x, y, 92, 84);
    if (R() < .22) { for (let i = 0; i < 7; i++) tree(x + rnd(10, 82), y + rnd(10, 74), rnd(7, 12)); continue; }   // a little park
    for (let i = 0; i < 3; i++) {                            // two or three buildings to a block
      const bw = rnd(26, 44), bh = rnd(24, 38), bx = x + rnd(4, 92 - bw - 4), by = y + rnd(4, 84 - bh - 4), roof = C.roofs[Math.floor(R() * C.roofs.length)];
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(bx + 5, by + 6, bw, bh);   // shadow
      ctx.fillStyle = roof; ctx.fillRect(bx, by, bw, bh); ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1.5; ctx.strokeRect(bx + .75, by + .75, bw - 1.5, bh - 1.5);
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(bx + 4, by + 4, rnd(6, 10), rnd(5, 8));   // a rooftop unit
      if (night || dusk) for (let w = 0; w < 5; w++) if (R() < (night ? .7 : .35)) { ctx.fillStyle = night ? 'rgba(255,214,120,.85)' : 'rgba(255,230,170,.55)'; ctx.fillRect(bx + rnd(3, bw - 6), by + rnd(3, bh - 5), 3, 2); }
    }
  }
  // ring road, its car parks and the plaza round the stadium
  ell(31, null, C.road, 24); ell(31, null, C.line, 2, [14, 12]);
  for (const a of [.62, 2.52, 3.76, 5.66]) {                // car parks in the four quarters between road and stadium
    const px = cx + Math.cos(a) * (FLD.a + 23) * k, py = cy + Math.sin(a) * (FLD.b + 23) * k;
    ctx.save(); ctx.translate(px, py); ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = C.road; rr(-46, -18, 92, 36, 4); ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 10, -18); ctx.lineTo(i * 10, -4); ctx.moveTo(i * 10, 4); ctx.lineTo(i * 10, 18); ctx.stroke(); }
    for (let i = -4; i < 4; i++) for (const row of [-11, 11]) if (R() < .7) { ctx.fillStyle = C.car[Math.floor(R() * C.car.length)]; rr(i * 10 + 2, row - 5, 6, 10, 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(i * 10 + 3, row - 2, 4, 3); }
    ctx.restore();
  }
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {   // roads out to the city
    ctx.strokeStyle = C.road; ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (FLD.a + 31) * k, cy + Math.sin(a) * (FLD.b + 31) * k); ctx.lineTo(cx + Math.cos(a) * 1400, cy + Math.sin(a) * 1400); ctx.stroke();
  }
  ell(19.5, C.plaza);
  for (let i = 0; i < 46; i++) { const a = i / 46 * TAU + .03; tree(cx + Math.cos(a) * (FLD.a + 25.5) * k + rnd(-4, 4), cy + Math.sin(a) * (FLD.b + 25.5) * k + rnd(-4, 4), rnd(8, 11)); }   // an avenue of trees
  if (night || dusk) for (let i = 0; i < 28; i++) {         // street lights along the ring road
    const a = i / 28 * TAU, lx = cx + Math.cos(a) * (FLD.a + 31) * k, ly = cy + Math.sin(a) * (FLD.b + 31) * k;
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 22); g.addColorStop(0, night ? 'rgba(255,210,120,.55)' : 'rgba(255,220,150,.3)'); g.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = g; ctx.fillRect(lx - 22, ly - 22, 44, 44);
  }
  function tree(x, y, r) { ctx.fillStyle = 'rgba(0,0,0,.25)'; circ(x + 3, y + 4, r, 'rgba(0,0,0,.25)'); circ(x, y, r, C.tree); circ(x - r * .28, y - r * .3, r * .55, C.tree2); }
}
/* the stadium's roof over the back of the stands, and the floodlight masts */
function drawRoof(todK, cx, cy, k) {
  const lit = todK !== 'day';
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, (FLD.a + 17.5) * k, (FLD.b + 17.5) * k, 0, 0, TAU); ctx.ellipse(cx, cy, (FLD.a + 13.4) * k, (FLD.b + 13.4) * k, 0, 0, TAU, true); ctx.clip('evenodd');
  ctx.fillStyle = lit ? '#3a4366' : '#e9edf7'; ctx.fillRect(0, 0, 720, G.H);
  ctx.strokeStyle = lit ? 'rgba(10,14,40,.5)' : 'rgba(120,130,160,.45)'; ctx.lineWidth = 2;
  for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (FLD.a + 13.4) * k, cy + Math.sin(a) * (FLD.b + 13.4) * k); ctx.lineTo(cx + Math.cos(a) * (FLD.a + 17.5) * k, cy + Math.sin(a) * (FLD.b + 17.5) * k); ctx.stroke(); }
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(cx, cy, (FLD.a + 17.5) * k, (FLD.b + 17.5) * k, 0, 0, TAU); ctx.strokeStyle = lit ? '#59628a' : '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  for (const a of [.62, 1.57, 2.52, 3.76, 4.71, 5.66]) {     // floodlight masts, lamps turned to the field
    const mx = cx + Math.cos(a) * (FLD.a + 19) * k, my = cy + Math.sin(a) * (FLD.b + 19) * k;
    if (lit) { const g = ctx.createRadialGradient(mx, my, 0, mx, my, 70); g.addColorStop(0, 'rgba(255,250,220,.55)'); g.addColorStop(1, 'rgba(255,250,220,0)'); ctx.fillStyle = g; ctx.fillRect(mx - 70, my - 70, 140, 140); }
    ctx.save(); ctx.translate(mx, my); ctx.rotate(a + Math.PI / 2);
    circ(3, 4, 7, 'rgba(0,0,0,.3)'); circ(0, 0, 6, '#8a92a8');
    ctx.fillStyle = '#2a3048'; rr(-17, 4, 34, 12, 3); ctx.fill();
    ctx.fillStyle = lit ? '#fffbe0' : '#e8edf6'; for (let i = 0; i < 4; i++) { rr(-15 + i * 8, 6, 6, 8, 2); ctx.fill(); }
    ctx.restore();
  }
}
function buildTopBG(todK, opp) {
  const td = opp && opp.planet ? Object.assign({}, TOD[todK], { g1: opp.g[0], g2: opp.g[1], stand: opp.stand }) : TOD[todK], k = TD.k, cx = 360, cy = TD.cy;   // a planet's own grass and stands
  return layer(() => {
    drawSurrounds(todK, cx, cy, k);                         // the city round the ground
    const el = (m, c, st, lw) => { ctx.beginPath(); ctx.ellipse(cx, cy, (FLD.a + m) * k, (FLD.b + m) * k, 0, 0, TAU); if (c) { ctx.fillStyle = c; ctx.fill(); } if (st) { ctx.strokeStyle = st; ctx.lineWidth = lw; ctx.stroke(); } };
    el(15.3, '#dfe5fb'); el(13.8, td.stand);
    const pal = CROWD.concat([opp.c1, opp.c1, ME.c1, ME.c1]);
    for (let i = 0; i < 3400; i++) { const th = rand(TAU), m = rand(3.6, 13.2); circ(cx + (FLD.a + m) * k * Math.cos(th), cy + (FLD.b + m) * k * Math.sin(th), 2.4, pick(pal)); }
    ctx.strokeStyle = 'rgba(8,10,35,.55)'; ctx.lineWidth = 5;
    for (let i = 0; i < 14; i++) { const th = i / 14 * TAU + .2; ctx.beginPath(); ctx.moveTo(cx + (FLD.a + 3) * k * Math.cos(th), cy + (FLD.b + 3) * k * Math.sin(th)); ctx.lineTo(cx + (FLD.a + 14) * k * Math.cos(th), cy + (FLD.b + 14) * k * Math.sin(th)); ctx.stroke(); }
    drawRoof(todK, cx, cy, k);
    ctx.fillStyle = `rgba(6,8,34,${td.dim * .6})`; ctx.fillRect(0, 0, 720, G.H);
    el(3, '#10163f'); ctx.setLineDash([30, 8]); el(2, null, opp.c1, 6); ctx.setLineDash([]);
    ctx.save(); el(0); ctx.clip();
    ctx.fillStyle = td.g1; ctx.fillRect(0, 0, 720, G.H);
    ctx.fillStyle = td.g2; for (let i = -8; i < 8; i += 2) ctx.fillRect(cx + i * 9 * k, 0, 9 * k, G.H);
    const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, FLD.b * k * 1.05); g.addColorStop(0, 'rgba(255,255,200,.2)'); g.addColorStop(.6, 'rgba(255,255,200,0)'); g.addColorStop(1, 'rgba(0,20,30,.35)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 720, G.H);
    ctx.restore();
    el(0, null, '#fff', 3.5);
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 9]); ctx.beginPath(); ctx.ellipse(cx, cy, 27.4 * k, 27.4 * k, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#dcc68e'; ctx.fillRect(TD.x(-1.6), TD.y(21.7), 3.2 * k, 23.4 * k);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    for (const z of [1.22, 18.9]) { ctx.beginPath(); ctx.moveTo(TD.x(-1.6), TD.y(z)); ctx.lineTo(TD.x(1.6), TD.y(z)); ctx.stroke(); }
    ctx.fillStyle = '#5a4020'; ctx.fillRect(TD.x(-.25), TD.y(0) - 1, .5 * k + 1, 3); ctx.fillRect(TD.x(-.25), TD.y(20.12) - 1, .5 * k + 1, 3);
  });
}

function badge(x, y, r, tm) {
  circ(x, y + 3, r, 'rgba(0,0,0,.35)'); circ(x, y, r, '#fff'); circ(x, y, r * .9, tm.c2); circ(x, y, r * .74, tm.c1);
  T(tm.s, x, y + 1, r * .68, '#fff', 'center', { st: tm.c2, sw: r * .16 });
}
