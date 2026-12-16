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
  const H = G.H, st = ART.stadium, im = (opp && opp.planet && Art.img['pl_' + opp.planet]) || (opp && opp.toy && Art.img['toy_' + todK]) || Art.img[todK], rope = P.y(0, P.farRope()), k = 720 / st.size[0];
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
function toyBit(kind, i, x, y, w, rot) {                      // a Toy City building (b) or car (c), w wide, centred
  const [sx, sy, sw, sh] = TOYCITY[kind][i % TOYCITY[kind].length], h = w * sh / sw; ctx.save(); ctx.translate(x, y); if (rot !== undefined) ctx.rotate(rot); ctx.drawImage(Art.img.toycity, sx, sy, sw, sh, -w / 2, -h / 2, w, h); ctx.restore();
}
function drawSurrounds(todK, cx, cy, k, opp) {
  if (opp && opp.planet) return drawPlanetSurrounds(opp.planet, cx, cy, k);
  const toy = opp && opp.toy && window.TOYCITY;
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
    if (toy) {                                               // Toy City: two little houses on a lawn
      ctx.fillStyle = night ? '#1d3a33' : dusk ? '#5c7d48' : '#86cf6b'; rr(x + 4, y + 4, 84, 76, 8); ctx.fill();
      for (let i = 0; i < 2; i++) { const b = Math.floor(R() * 12), s = TOYCITY.b[b], w = s[2] * .56, h = s[3] * .56, bx = x + 25 + i * 42, by = y + 74 - h / 2; ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(bx - w / 2 + 5, by + h / 2 - 12, w, 16, 4); ctx.fill(); toyBit('b', b, bx, by, w); }
      if (night || dusk) { ctx.fillStyle = night ? 'rgba(10,16,48,.55)' : 'rgba(110,40,50,.22)'; ctx.fillRect(x, y - 30, 100, 114); if (night) for (let w = 0; w < 9; w++) { ctx.fillStyle = 'rgba(255,214,120,.9)'; ctx.fillRect(x + rnd(12, 80), y + rnd(22, 70), 3, 3); } }
      continue;
    }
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
/* An alien planet round its stadium, in the top view (2026-12-09: the user saw an Earth city round the alien grounds).
   glorp: a teal-and-violet jungle of glowing mushroom domes and goo pools; volt: a grey moon base of craters, domes,
   solar arrays and a rail ring; magmor: black basalt split by rivers of lava, with volcano cones. Same layout every time. */
function drawPlanetSurrounds(pl, cx, cy, k) {
  const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(55411), rnd = (a, b) => a + (b - a) * R();
  const out = (x, y, m) => { const dx = (x - cx) / ((FLD.a + m) * k), dy = (y - cy) / ((FLD.b + m) * k); return dx * dx + dy * dy > 1; };
  const ell = (m, c, st, lw, dash) => { ctx.beginPath(); ctx.ellipse(cx, cy, (FLD.a + m) * k, (FLD.b + m) * k, 0, 0, TAU); if (c) { ctx.fillStyle = c; ctx.fill(); } if (st) { ctx.strokeStyle = st; ctx.lineWidth = lw; if (dash) ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]); } };
  const glow = (x, y, r, c) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  if (pl === 'glorp') {
    ctx.fillStyle = '#1d1440'; ctx.fillRect(0, 0, 720, G.H);
    for (let i = 0; i < 260; i++) circ(rnd(-20, 740), rnd(-20, G.H + 20), rnd(14, 40), R() < .5 ? '#26195a' : '#1a3f52');   // mossy ground
    for (let i = 0; i < 18; i++) {                            // goo pools
      const x = rnd(0, 720), y = rnd(0, G.H), r = rnd(18, 40); if (!out(x, y, 34)) continue;
      ctx.fillStyle = '#2fd6b0'; ctx.beginPath(); ctx.ellipse(x, y, r, r * .7, rnd(0, 3), 0, TAU); ctx.fill(); glow(x, y, r * 1.6, 'rgba(90,255,210,.35)'); circ(x - r * .3, y - r * .2, r * .25, 'rgba(255,255,255,.35)');
    }
    for (let i = 0; i < 150; i++) {                           // mushroom domes
      const x = rnd(-10, 730), y = rnd(-10, G.H + 10), r = rnd(8, 20), c = ['#a865e8', '#ff7ad9', '#7dffd8', '#ffd166'][Math.floor(R() * 4)]; if (!out(x, y, 33)) continue;
      circ(x + 3, y + 4, r, 'rgba(0,0,0,.35)'); circ(x, y, r, c); circ(x - r * .3, y - r * .3, r * .35, 'rgba(255,255,255,.45)');
      for (let j = 0; j < 3; j++) circ(x + rnd(-r, r) * .6, y + rnd(-r, r) * .6, r * .13, 'rgba(255,255,255,.7)');
    }
    ell(31, null, '#3b2a7a', 22); ell(31, null, 'rgba(125,255,216,.6)', 2, [6, 10]);   // a glowing path round the ground
    ell(19.5, '#2c2160');
  } else if (pl === 'volt') {
    ctx.fillStyle = '#4a4f5c'; ctx.fillRect(0, 0, 720, G.H);
    for (let i = 0; i < 220; i++) circ(rnd(-20, 740), rnd(-20, G.H + 20), rnd(10, 36), R() < .5 ? '#525867' : '#444955');   // dusty regolith
    for (let i = 0; i < 40; i++) {                            // craters
      const x = rnd(0, 720), y = rnd(0, G.H), r = rnd(8, 34); if (!out(x, y, 33)) continue;
      circ(x, y, r, '#3a3e49'); circ(x + r * .12, y + r * .12, r * .82, '#5a606f'); circ(x - r * .1, y - r * .1, r * .6, '#3f4350');
    }
    for (const a of VOLT_DOMES) {                             // base domes and their walkways
      const x = cx + Math.cos(a) * (FLD.a + 48) * k, y = cy + Math.sin(a) * (FLD.b + 46) * k, r = rnd(26, 40);
      ctx.strokeStyle = '#7d8596'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cx + Math.cos(a) * (FLD.a + 31) * k, cy + Math.sin(a) * (FLD.b + 31) * k); ctx.stroke();
      circ(x + 4, y + 5, r, 'rgba(0,0,0,.35)'); circ(x, y, r, '#c9d3e4'); circ(x, y, r * .78, '#9fb4d1'); circ(x - r * .3, y - r * .3, r * .3, 'rgba(255,255,255,.55)');
      ctx.strokeStyle = 'rgba(60,80,110,.5)'; ctx.lineWidth = 1.5; for (let j = -2; j <= 2; j++) { ctx.beginPath(); ctx.ellipse(x, y, r * .78, r * .78 * Math.abs(j) / 3 + .1, 0, 0, TAU); ctx.stroke(); }
    }
    for (let i = 0; i < 26; i++) {                            // solar arrays
      const x = rnd(0, 700), y = rnd(0, G.H); if (!out(x, y, 36)) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rnd(-.3, .3)); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(4, 5, 54, 22); ctx.fillStyle = '#1f3d78'; ctx.fillRect(0, 0, 54, 22);
      ctx.strokeStyle = '#6f9ae0'; ctx.lineWidth = 1; for (let j = 1; j < 6; j++) { ctx.beginPath(); ctx.moveTo(j * 9, 0); ctx.lineTo(j * 9, 22); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(54, 11); ctx.stroke(); ctx.restore();
    }
    ell(31, null, '#2c303b', 24); ell(31, null, 'rgba(159,227,255,.7)', 2, [4, 14]);   // the rail ring
    ell(19.5, '#6c7384');
  } else if (pl === 'castle') {                              // Count Castle: dark heath, graveyard walls, a moat and gothic towers
    ctx.fillStyle = '#1a0f1c'; ctx.fillRect(0, 0, 720, G.H);
    for (let i = 0; i < 240; i++) circ(rnd(-20, 740), rnd(-20, G.H + 20), rnd(12, 40), R() < .5 ? '#22132a' : '#1c1020');
    ell(44, null, 'rgba(120,10,30,.55)', 16);                                   // a blood-red moat
    for (let i = 0; i < 14; i++) {                                              // towers: round tops with a pointed roof seen from above
      const x = rnd(0, 720), y = rnd(0, G.H), r = rnd(18, 32); if (!out(x, y, 48)) continue;
      circ(x + 5, y + 7, r, 'rgba(0,0,0,.45)'); circ(x, y, r, '#3a2438');
      for (let j = 0; j < 8; j++) { const a = j / 8 * TAU; ctx.fillStyle = j % 2 ? '#4a2c48' : '#5a3458'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r * .82, a, a + TAU / 8); ctx.fill(); }
      circ(x, y, r * .12, '#ffb84a'); glow(x, y, r * .9, 'rgba(255,170,60,.25)');
    }
    for (let i = 0; i < 70; i++) { const x = rnd(0, 720), y = rnd(0, G.H); if (!out(x, y, 36)) continue; ctx.fillStyle = '#5a4a58'; rr(x - 4, y - 6, 8, 11, 3); ctx.fill(); }   // gravestones
    ell(31, null, '#2a1626', 22); ell(31, null, 'rgba(255,90,110,.5)', 2, [6, 10]);
    ell(19.5, '#2c1a2a');
  } else if (pl === 'manor') {                                // Ghost Manor: misty marsh, dead trees, tombstones, will-o'-wisp pools
    ctx.fillStyle = '#0f1c1e'; ctx.fillRect(0, 0, 720, G.H);
    for (let i = 0; i < 240; i++) circ(rnd(-20, 740), rnd(-20, G.H + 20), rnd(12, 40), R() < .5 ? '#14262a' : '#112022');
    for (let i = 0; i < 14; i++) { const x = rnd(0, 720), y = rnd(0, G.H), r = rnd(20, 44); if (!out(x, y, 36)) continue; ctx.fillStyle = '#1d3a36'; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, rnd(0, 3), 0, TAU); ctx.fill(); glow(x, y, r * 1.3, 'rgba(140,255,190,.18)'); }
    ctx.lineCap = 'round';
    for (let i = 0; i < 40; i++) {                                              // bare trees from above: a dark trunk, crooked branches
      const x = rnd(0, 720), y = rnd(0, G.H); if (!out(x, y, 36)) continue;
      ctx.strokeStyle = '#2a2420'; for (let j = 0; j < 5; j++) { const a = rnd(0, TAU), L = rnd(10, 22); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.stroke(); }
      circ(x, y, 4, '#3a302a');
    }
    for (let i = 0; i < 90; i++) { const x = rnd(0, 720), y = rnd(0, G.H); if (!out(x, y, 34)) continue; ctx.fillStyle = '#6b7a78'; rr(x - 4, y - 6, 8, 11, 3); ctx.fill(); }
    ell(31, null, '#16282a', 22); ell(31, null, 'rgba(170,255,200,.45)', 2, [3, 9]);
    ell(19.5, '#1a2e2e');
  } else if (pl === 'toyland') {                              // Toyland: a play-mat, scattered building blocks, balls and a toy train track
    ctx.fillStyle = '#ffe3ef'; ctx.fillRect(0, 0, 720, G.H);
    for (let y = 0; y < G.H; y += 60) for (let x = 0; x < 720; x += 60) if ((x + y) / 60 % 2 === 0) { ctx.fillStyle = '#ffd1e4'; ctx.fillRect(x, y, 60, 60); }
    const cols = ['#ff6f7d', '#5aa9ff', '#ffd23f', '#6fdc8c', '#b88aff'];
    for (let i = 0; i < 90; i++) {
      const x = rnd(0, 720), y = rnd(0, G.H), s2 = rnd(14, 26), c = cols[Math.floor(R() * 5)]; if (!out(x, y, 36)) continue;
      if (R() < .6) { ctx.save(); ctx.translate(x, y); ctx.rotate(rnd(0, 1.5)); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-s2 / 2 + 3, -s2 / 2 + 4, s2, s2); ctx.fillStyle = c; rr(-s2 / 2, -s2 / 2, s2, s2, 4); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      else { circ(x + 3, y + 4, s2 * .5, 'rgba(0,0,0,.18)'); circ(x, y, s2 * .5, c); circ(x - s2 * .15, y - s2 * .15, s2 * .15, 'rgba(255,255,255,.7)'); }
    }
    ell(31, null, '#a0704a', 22); ell(31, null, '#6b4a30', 3, [4, 8]);            // the train track
    ell(19.5, '#ffc6dc');
  } else if (pl === 'foundry') {                              // the Robot Foundry: steel plate floor, conveyor belts, molten-metal channels, chimneys
    ctx.fillStyle = '#2b2a2e'; ctx.fillRect(0, 0, 720, G.H);
    for (let y = 0; y < G.H; y += 48) for (let x = 0; x < 720; x += 48) { ctx.strokeStyle = '#1e1d21'; ctx.lineWidth = 2; ctx.strokeRect(x, y, 48, 48); circ(x + 5, y + 5, 2, '#46444a'); }
    ctx.lineCap = 'butt';
    for (let r = 0; r < 4; r++) {                                               // molten channels
      let x = rnd(0, 720), y = R() < .5 ? -20 : G.H + 20; const dir = y < 0 ? 1 : -1, pts = [];
      for (let j = 0; j < 40; j++) { pts.push([x, y]); if (j % 4 === 3) x += rnd(-60, 60); else y += dir * 30; if (!out(x, y, 34)) break; }
      for (const [w, c] of [[18, 'rgba(255,120,20,.25)'], [9, '#ff7a1a'], [4, '#ffd34a']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); }
    }
    for (let i = 0; i < 12; i++) { const x = rnd(0, 720), y = rnd(0, G.H), r = rnd(16, 26); if (!out(x, y, 40)) continue; circ(x + 5, y + 7, r, 'rgba(0,0,0,.45)'); circ(x, y, r, '#5a5258'); circ(x, y, r * .62, '#16141a'); glow(x, y, r * .7, 'rgba(255,140,40,.35)'); }   // chimney tops
    ell(31, null, '#3c3a40', 24); ell(31, null, 'rgba(255,200,60,.7)', 3, [10, 10]);   // a hazard-striped conveyor ring
    ell(19.5, '#38363c');
  } else {
    ctx.fillStyle = '#1c1210'; ctx.fillRect(0, 0, 720, G.H);
    for (let i = 0; i < 240; i++) circ(rnd(-20, 740), rnd(-20, G.H + 20), rnd(12, 40), R() < .5 ? '#2a1a15' : '#22150f');   // basalt
    ctx.lineCap = 'round';
    for (let r = 0; r < 5; r++) {                             // rivers of lava, running in from the edges
      let x = rnd(0, 720), y = R() < .5 ? -20 : G.H + 20, a = y < 0 ? rnd(1.2, 1.9) : rnd(-1.9, -1.2); const pts = [];
      for (let j = 0; j < 40; j++) { pts.push([x, y]); a += rnd(-.35, .35); x += Math.cos(a) * 26; y += Math.sin(a) * 26; if (!out(x, y, 32)) break; }
      for (const [w, c] of [[26, 'rgba(255,90,20,.25)'], [12, '#ff5a1a'], [5, '#ffd34a']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); }
    }
    for (let i = 0; i < 16; i++) {                            // volcano cones
      const x = rnd(0, 720), y = rnd(0, G.H), r = rnd(30, 56); if (!out(x, y, 40)) continue;
      circ(x + 6, y + 8, r, 'rgba(0,0,0,.4)'); circ(x, y, r, '#4a2a1c'); circ(x, y, r * .7, '#5e3522'); circ(x, y, r * .34, '#2a0e06'); circ(x, y, r * .24, '#ff6a20'); glow(x, y, r * .8, 'rgba(255,120,30,.45)');
    }
    for (let i = 0; i < 140; i++) {                           // boulders
      const x = rnd(0, 720), y = rnd(0, G.H), r = rnd(4, 11); if (!out(x, y, 33)) continue;
      circ(x + 2, y + 3, r, 'rgba(0,0,0,.4)'); circ(x, y, r, '#3d2a22'); circ(x - r * .3, y - r * .3, r * .35, '#5a4034');
    }
    ell(31, null, '#2e1a12', 24); ell(31, null, 'rgba(255,150,70,.55)', 2, [8, 12]);
    ell(19.5, '#3a241a');
  }
}
const VOLT_DOMES = [.3, 1.2, 2.0, 2.9, 3.6, 4.5, 5.3, 6.0];
/* What moves round the stadium in the top view, drawn every frame over the still background: cars on the ring road and
   the roads out of town on Earth (lit windows flicking on and off after dark); on the planets, drifting glowing spores
   (glorp), rovers on the rail ring and blinking dome beacons (volt), embers rising off the lava (magmor). */
function drawLiveSurrounds(opp, todK, cx, cy, k) {
  const t = G.t, pl = opp && opp.planet, night = todK === 'night' || todK === 'dusk';
  const inside = (x, y, m) => { const dx = (x - cx) / ((FLD.a + m) * k), dy = (y - cy) / ((FLD.b + m) * k); return dx * dx + dy * dy < 1; };
  const onRing = (u, m) => { const a = u * TAU; return [cx + Math.cos(a) * (FLD.a + m) * k, cy + Math.sin(a) * (FLD.b + m) * k, a]; };
  let cn = 0; const toy = !pl && opp && opp.toy && window.TOYCITY;
  const car = (x, y, a, c, w = 12, h = 6) => {
    if (toy) { toyBit('c', cn++, x, y, 11, a - Math.PI / 2); if (night) spot(x + Math.cos(a) * 14, y + Math.sin(a) * 14, 10, 'rgba(255,240,180,.55)'); return; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w, h);
    ctx.fillStyle = c; rr(-w / 2, -h / 2, w, h, 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(w * .05, -h / 2 + 1, w * .25, h - 2);
    if (night) { ctx.fillStyle = 'rgba(255,240,180,.95)'; ctx.fillRect(w / 2 - 1, -h / 2, 2, 2); ctx.fillRect(w / 2 - 1, h / 2 - 2, 2, 2); }
    ctx.restore();
  };
  const spot = (x, y, r, c) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  if (!pl) {
    const cols = ['#e8483a', '#2f6bff', '#f4f4f4', '#26262e', '#f2c230', '#3aa86a'];
    for (let i = 0; i < 16; i++) {                            // round the ring road, both ways
      const dir = i % 2 ? 1 : -1, u = ((i * .0713 + t * .016 * dir) % 1 + 1) % 1, [x, y, a] = onRing(u, 31 + dir * 3.2);
      car(x, y, a + Math.PI / 2 * dir, cols[i % cols.length]);
    }
    for (let r = 0; r < 4; r++) for (let j = 0; j < 4; j++) { // in and out along the four roads
      const a = r * Math.PI / 2, u = (t * .07 + j / 4 + r * .17) % 1, away = j % 2, d = away ? u : 1 - u;
      const sx = cx + Math.cos(a) * (FLD.a + 31) * k, sy = cy + Math.sin(a) * (FLD.b + 31) * k, side = away ? 5 : -5;
      car(sx + Math.cos(a) * d * 700 - Math.sin(a) * side, sy + Math.sin(a) * d * 700 + Math.cos(a) * side, a + (away ? 0 : Math.PI), cols[(r * 4 + j) % cols.length]);
    }
    if (night) for (let i = 0; i < 40; i++) {                 // windows going on and off
      const x = (i * 137) % 720, y = (i * 271) % G.H, tw = .5 + .5 * Math.sin(t * 1.7 + i * 7.3); if (tw < .75 || inside(x, y, 24)) continue;
      ctx.fillStyle = `rgba(255,214,120,${(tw - .75) * 3.6})`; ctx.fillRect(x, y, 3, 2);
    }
  } else if (pl === 'glorp') {
    for (let i = 0; i < 46; i++) {
      const x = ((i * 97.3 + t * (6 + i % 5 * 3)) % 760) - 20, y = (((i * 211.7 - t * (10 + i % 4 * 4)) % (G.H + 40)) + G.H + 40) % (G.H + 40) - 20;
      if (inside(x, y, 20)) continue; spot(x, y, 9, `rgba(160,255,225,${.45 + .4 * Math.sin(t * 3 + i)})`);
    }
  } else if (pl === 'volt') {
    for (let i = 0; i < 6; i++) { const u = (i / 6 + t * .022) % 1, [x, y, a] = onRing(u, 31); car(x, y, a + Math.PI / 2, i % 2 ? '#ffb34f' : '#d7dde8', 20, 9); }   // rovers on the rail
    VOLT_DOMES.forEach((a, i) => { if (((t * 1.3 + i * .37) % 1) < .18) spot(cx + Math.cos(a) * (FLD.a + 48) * k, cy + Math.sin(a) * (FLD.b + 46) * k, 26, 'rgba(255,90,90,.95)'); });
  } else if (pl === 'castle') {                              // bats flapping across
    for (let i = 0; i < 14; i++) {
      const x = ((i * 131 + t * (40 + i % 4 * 12)) % 820) - 50, y = (i * 197) % G.H + Math.sin(t * 2 + i) * 20, f = Math.sin(t * 16 + i) * 6;
      if (inside(x, y, 20)) continue; ctx.fillStyle = 'rgba(10,4,10,.9)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9, y - 3 - f); ctx.lineTo(x - 4, y + 1); ctx.lineTo(x, y + 3); ctx.lineTo(x + 4, y + 1); ctx.lineTo(x + 9, y - 3 - f); ctx.fill();
    }
  } else if (pl === 'manor') {                                // will-o'-wisps drifting
    for (let i = 0; i < 30; i++) {
      const x = (i * 157.3 + Math.sin(t * .4 + i) * 40) % 720, y = (i * 233.1 + Math.cos(t * .3 + i * 2) * 30) % G.H;
      if (inside(x, y, 20)) continue; spot(x, y, 14, `rgba(170,255,210,${.3 + .3 * Math.sin(t * 2 + i)})`);
    }
  } else if (pl === 'toyland') {                              // a toy train round the track and balloons floating up
    for (let i = 0; i < 5; i++) { const u = (t * .03 + i * .012) % 1, [x, y, a] = onRing(u, 31); car(x, y, a + Math.PI / 2, i ? ['#ff6f7d', '#5aa9ff', '#ffd23f', '#6fdc8c'][i % 4] : '#333', 16, 10); }
    for (let i = 0; i < 12; i++) {
      const life = (t * .06 + i * .083) % 1, x = (i * 173) % 720 + Math.sin(t + i) * 10, y = G.H + 20 - life * (G.H + 60);
      if (inside(x, y, 20)) continue; ctx.strokeStyle = 'rgba(80,80,80,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 9); ctx.lineTo(x, y + 22); ctx.stroke();
      ctx.fillStyle = ['#ff6f7d', '#5aa9ff', '#ffd23f', '#6fdc8c', '#b88aff'][i % 5]; ctx.beginPath(); ctx.ellipse(x, y, 7, 9, 0, 0, TAU); ctx.fill();
    }
  } else if (pl === 'foundry') {                              // sparks and smoke
    for (let i = 0; i < 50; i++) {
      const life = (t * .5 + i * .137) % 1, x = (i * 151.7) % 720 + Math.sin(t * 3 + i) * 12, y = (i * 263.9) % G.H - life * 50;
      if (inside(x, y, 20)) continue; ctx.fillStyle = i % 3 ? `rgba(255,210,90,${1 - life})` : `rgba(120,110,110,${(1 - life) * .4})`; ctx.fillRect(x, y, i % 3 ? 2 : 8, i % 3 ? 2 : 8);
    }
  } else {
    for (let i = 0; i < 60; i++) {
      const life = (t * .35 + i * .137) % 1, x = (i * 151.7) % 720 + Math.sin(t + i) * 8, y = (i * 263.9) % G.H - life * 70;
      if (inside(x, y, 20)) continue; ctx.fillStyle = `rgba(255,${150 + (i % 3) * 30},60,${(1 - life) * .9})`; ctx.fillRect(x, y, 3, 3);
    }
  }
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
    drawSurrounds(todK, cx, cy, k, opp);                    // the city round the ground (or the planet's own land)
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
