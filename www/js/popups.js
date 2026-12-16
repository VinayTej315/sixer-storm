'use strict';
/* Pop-up animations: result banners with character cut-ins, floating numbers, ribbons,
   the timing read-out, and helpers the menus use to bring panels and buttons in. */

/* progress 0..1 of item i in a staggered sequence */
function stag(t, i, gap, dur) { return clamp((t - i * gap) / dur, 0, 1); }

/* run fn drawn scaled about (x, y); used to pop panels and cards in */
function popAt(x, y, sc, alpha, fn) {
  if (alpha <= 0 || sc <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y); ctx.globalAlpha *= Math.min(1, alpha); fn(); ctx.restore();
}

/* the big START button on a match's intro card (a tap anywhere still starts): it drops in, then beats, with rings
   rippling out, a shine sweeping across and its arrow nudging forward. t: seconds since it should appear */
function startBtn(y, t, label) {
  const u = clamp(t / .42, 0, 1); if (u <= 0) return;
  const w = 400, h = 104, x = 360, live = t > .5, beat = live ? Math.pow(Math.max(0, Math.sin(t * 4.2)), 6) * .05 : 0;
  ctx.save(); ctx.translate(x, y); ctx.scale(E.back(u) + beat, E.back(u) + beat); ctx.translate(-x, -y); ctx.globalAlpha *= Math.min(1, u * 2);
  if (live) for (let k = 0; k < 2; k++) { const r = (t * .75 + k * .5) % 1, g = r * 34; ctx.strokeStyle = `rgba(255,210,63,${.6 * (1 - r)})`; ctx.lineWidth = 6 * (1 - r) + 1; rr(x - w / 2 - g, y - h / 2 - g * .8, w + g * 2, h + g * 1.6, 34 + g); ctx.stroke(); }
  Btn(x, y, w, h, label || 'START', { fs: 54, dx: 22, nokb: 1 });
  const ax = x - 118 + (live ? Math.sin(t * 8.4) * 5 : 0); ctx.fillStyle = '#1b1440'; ctx.strokeStyle = '#1b1440'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(ax - 13, y - 19); ctx.lineTo(ax + 19, y); ctx.lineTo(ax - 13, y + 19); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (live) { const s = (t % 2.2) / .7; if (s < 1) { rr(x - w / 2, y - h / 2, w, h, h * .3); ctx.clip(); const sx = x - w / 2 - 70 + (w + 140) * s; ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.moveTo(sx - 12, y - h / 2); ctx.lineTo(sx + 34, y - h / 2); ctx.lineTo(sx + 6, y + h / 2); ctx.lineTo(sx - 40, y + h / 2); ctx.fill(); } }
  ctx.restore();
}

/* text whose letters land one after another with an elastic overshoot */
function popText(s, x, y, size, col, t, o) {
  o = o || {}; const gap = o.gap === undefined ? .035 : o.gap, dur = o.dur || .34;
  ctx.font = `italic 900 ${size}px ${FONT}`;
  const ws = []; let w = 0; for (const ch of s) { const cw = ctx.measureText(ch).width; ws.push(cw); w += cw; }
  const k = o.max && w > o.max ? o.max / w : 1, a0 = ctx.globalAlpha; let cx = x - w * k / 2;
  for (let i = 0; i < s.length; i++) {
    const u = clamp((t - i * gap) / dur, 0, 1), cw = ws[i] * k;
    if (u > 0 && s[i] !== ' ') {
      const sc = E.elastic(u);
      ctx.save(); ctx.translate(cx + cw / 2, y + (1 - E.out(u)) * size * .45); ctx.rotate((1 - u) * (i % 2 ? .28 : -.28)); ctx.scale(sc, sc);
      ctx.globalAlpha = a0 * Math.min(1, u * 5);
      T(s[i], 0, 0, size * k, col, 'center', { st: o.st, sw: o.sw, sh: o.sh });
      ctx.restore();
    }
    cx += cw;
  }
  ctx.globalAlpha = a0;
}

function sparkle(x, y, r, col, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .3 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function sunburst(x, y, R, col, a, rot, n) {
  const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * a; ctx.fillStyle = col;
  for (let i = 0; i < n; i++) { const t0 = rot + i / n * TAU, t1 = t0 + TAU / n * .5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(t0) * R, y + Math.sin(t0) * R); ctx.lineTo(x + Math.cos(t1) * R, y + Math.sin(t1) * R); ctx.fill(); }
  ctx.globalAlpha = a0;
}

/* a character rises from behind the banner's lower edge and reacts: the batter for a six or a win, each with his own
   celebration; the umpire making the signal (four, wide, no ball, free hit); the bowler for a wicket */
const SIGNAL = { '4': 'four', '6': 'six', WD: 'wide', NB: 'noball', FH: 'freehit', OUT: 'out' };
function cutIn(b, t) {
  const uc = E.back(clamp((t - .18) / .34, 0, 1)); if (uc <= 0) return;
  const x = 266, base = 104, h = b.cut === 'hero' ? 214 : 200, ta = Math.max(0, t - .52), a0 = ctx.globalAlpha;
  ctx.save(); ctx.beginPath(); ctx.rect(-480, -460, 960, 460 + base + 6); ctx.clip();
  const y = base + 6 + (1 - uc) * (h * 1.1 + 40), w = (b.who && b.who[b.cut]) || {};
  if (b.cut === 'umpire') Puppet.draw('umpire', SIGNAL[b.sign] || 'nod', ta, x, y, h, { az: 90, el: 4, rot: .04 });
  else {
    const hero = b.cut === 'hero', L = EMOTES[hero ? 'hero' : 'player'].cheer;
    Puppet.draw(hero ? 'hero' : 'player', b.vic ? 'victory' : L[(w.e || 0) % L.length], ta, x, y, h, { az: 90, el: 4, rot: .04, team: hero ? w.team : w.team || b.team, look: w.look, num: w.num, fem: hero && w.fem, mirror: hero ? !!w.lh : !!(w.mirror || b.mirror), bat: hero ? w.bat : null });
  }
  if (b.sign === 'FH') { // free hit: the signal is little known, so the paddle spells it out
    const us = E.elastic(clamp((t - .5) / .5, 0, 1));
    if (us > 0) {
      const px = x - 112, py = base - 236 + Math.sin(G.t * 9) * 5;   // above the title, by the umpire's circling arm
      ctx.save(); ctx.translate(px, py); ctx.scale(us, us); ctx.rotate(.06 + Math.sin(G.t * 9) * .08);
      circ(0, 4, 46, 'rgba(0,0,0,.3)'); circ(0, 0, 46, '#ffffff'); circ(0, 0, 39, b.col);
      T(b.sign, 0, 2, 58, '#141033', 'center', { it: false, max: 66 }); ctx.restore();
    }
  }
  ctx.restore(); ctx.globalAlpha = a0;
}

/* result banner. b: {title, sub, col, t, dur, big, cut, team, sign, burst, shake} */
function drawBanner(m) {
  const b = m.bn; if (!b) return;
  const H = G.H, y = lerp(H * .4, Math.max(262, TD.cy - 84 * TD.k - 60), m.view), t = b.t, dur = b.dur || 1.2;
  const out = E.in(clamp((t - dur + .22) / .22, 0, 1));
  ctx.save();
  if (b.big) {
    const u = E.out(clamp(t / .22, 0, 1)), jx = b.shake ? Math.sin(t * 64) * 13 * Math.exp(-t * 6) : 0;
    ctx.translate(360 + jx + out * 110, y); ctx.rotate(-.06); ctx.globalAlpha = 1 - out;
    const cx = b.cut ? -84 : 0, mw = b.sign ? 420 : b.cut ? 470 : 650;
    ctx.save(); ctx.beginPath(); ctx.rect(-480, -104, 960 * u, 218); ctx.clip();          // stripe wipes in from the left
    ctx.fillStyle = 'rgba(20,16,51,.94)'; ctx.fillRect(-480, -96, 960, 200);
    if (b.burst) sunburst(cx, 0, 560, b.col, .14, G.t * .5, 14);
    ctx.fillStyle = b.col; ctx.fillRect(-480, -100, 960, 10); ctx.fillRect(-480, 100, 960, 10);
    const hx = -480 + ((t * .9) % 1) * 1100 - 140;                                        // glint running along the edges
    const g = ctx.createLinearGradient(hx, 0, hx + 140, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(hx, -100, 140, 10); ctx.fillRect(hx, 100, 140, 10);
    ctx.restore();
    popText(b.title, cx, -14, 124, b.col, t - .1, { st: '#fff', sw: 5, max: mw });
    const ft = t - .1 - b.title.length * .035 - .12;                                      // flash as the last letter lands
    if (ft > 0 && ft < .24) { ctx.globalAlpha = (1 - out) * .85 * (1 - ft / .24); T(b.title, cx, -14, 124, '#fff', 'center', { max: mw }); ctx.globalAlpha = 1 - out; }
    if (b.sub) { const us = E.out(clamp((t - .34) / .26, 0, 1)); ctx.globalAlpha = (1 - out) * us; T(b.sub, cx + (1 - us) * 80, 68, 30, '#fff', 'center', { max: mw }); ctx.globalAlpha = 1 - out; }
    if (b.cut) cutIn(b, t);
  } else {
    ctx.translate(360, y - out * 30); ctx.globalAlpha = 1 - out;
    popText(b.title, 0, 0, 70, b.col, t, { st: '#141033', gap: .028, dur: .3 });
    if (b.sub) { const us = E.out(clamp((t - .2) / .2, 0, 1)); ctx.globalAlpha = (1 - out) * us; T(b.sub, 0, 58 + (1 - us) * 16, 28, '#fff', 'center', { st: '#141033' }); }
  }
  ctx.restore();
}

/* fireworks over the stands for a six or a win: rockets climb on a sparkling trail and burst into a ring of sparks
   that droop and twinkle out. Screen space, so they show over the field view and the top-down view alike. */
const FW_COLS = [['#ffd23f', '#fff3a0'], ['#ff4f79', '#ffc2d4'], ['#5ec8ff', '#d6f3ff'], ['#5dff9b', '#d8ffe8'], ['#c08bff', '#eadcff'], ['#ff8a2a', '#ffd9b0']];
function fwLaunch(m, n) {
  const top = m.view > .5 || m.viewT > .5;                   // overhead view: the banner sits up top, so burst over the side stands
  for (let i = 0; i < n; i++) {
    const x = top ? (i % 2 ? rand(40, 150) : rand(570, 680)) : rand(80, 640), y1 = top ? rand(G.H * .4, G.H * .74) : rand(175, Math.max(260, G.H * .3));
    m.fw.push({ x, y0: top ? y1 + rand(200, 260) : G.H * rand(.42, .5), y1, t: -i * rand(.16, .3) - rand(.06), dur: rand(.5, .72), c: pick(FW_COLS), n: randi(28, 42), big: Math.random() < .35 });
  }
}
function fwUpdate(m, dt) {
  for (const r of m.fw) {
    const was = r.t; r.t += dt;
    if (was < 0 && r.t >= 0) Sfx.whistle();
    if (r.t >= r.dur) {                                        // burst
      r.done = true; Sfx.boom();
      const R = r.big ? 330 : 230, x = r.x, y = r.y1;
      for (let k = 0; k < r.n; k++) { const an = k / r.n * TAU + rand(-.06, .06), v = R * rand(.8, 1.05), L = rand(1.1, 1.6); m.fsp.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, life: L, L, c: r.c[k % 3 ? 0 : 1] }); }
      if (r.big) for (let k = 0; k < 14; k++) { const an = rand(TAU), v = rand(40, 120), L = rand(.8, 1.2); m.fsp.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, life: L, L, c: '#ffffff' }); }
      m.fsp.push({ x, y, flash: 1, life: .28, L: .28, c: r.c[0] });
    }
  }
  m.fw = m.fw.filter(r => !r.done);
  const drag = Math.pow(.18, dt);
  for (const s of m.fsp) { s.life -= dt; if (s.flash) continue; s.vx *= drag; s.vy = s.vy * drag + 150 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
  m.fsp = m.fsp.filter(s => s.life > 0);
}
function fwDraw(m) {
  if (!m.fw.length && !m.fsp.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const r of m.fw) if (r.t >= 0) {
    const u = E.out(r.t / r.dur), x = r.x + Math.sin(r.t * 19) * 3, y = lerp(r.y0, r.y1, u);
    for (let j = 0; j < 7; j++) { ctx.globalAlpha = .75 - j * .1; circ(x + rand(-1.5, 1.5), y + j * 10 * (1 - u * .6), 3.4 - j * .4, j ? r.c[1] : '#ffffff'); }
  }
  for (const s of m.fsp) {
    const a = clamp(s.life / s.L * 1.5, 0, 1);
    if (s.flash) { const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 90); g.addColorStop(0, `rgba(255,255,255,${.85 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(s.x - 90, s.y - 90, 180, 180); continue; }
    ctx.globalAlpha = a * (s.life < .45 && Math.random() < .35 ? .25 : 1);     // twinkle out
    ctx.strokeStyle = s.c; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(s.x - s.vx * .05, s.y - s.vy * .05); ctx.lineTo(s.x, s.y); ctx.stroke();
    circ(s.x, s.y, 2.4, s.c);
  }
  ctx.restore();
}

/* floating numbers and call-outs: spring in, drift up, shrink away */
function drawPops(m) {
  for (const p of m.pops) {
    const a = clamp((p.d - p.t) / .22, 0, 1), sc = E.elastic(clamp(p.t / .42, 0, 1)) * (.55 + .45 * a);
    ctx.save(); ctx.translate(p.x, p.y - E.out(p.t / p.d) * 34); ctx.rotate(Math.sin(p.t * 14) * .05 * Math.exp(-p.t * 4)); ctx.scale(sc, sc); ctx.globalAlpha = a;
    T(p.s, 0, 0, p.size, p.col, 'center', { st: '#141033' }); ctx.restore();
  }
}

/* ribbons that slide in from the right under the scoreboard (new batter, end of over, streaks) */
function drawToasts(m) {
  let y = 160;
  for (const q of m.toasts) {
    const uin = E.back(clamp(q.t / .34, 0, 1)), uout = E.in(clamp((q.t - q.d + .26) / .26, 0, 1)), w = 318, h = q.sub ? 68 : 50;
    const x = 720 - (w + 12) * uin + (w + 40) * uout;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(x, y + 6, w, h, 16); ctx.fill();
    const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, q.col); g.addColorStop(1, shade(q.col, -.4));
    ctx.fillStyle = g; rr(x, y, w, h, 16); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.2)'; rr(x + 5, y + 4, w - 10, h * .34, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; rr(x + 10, y + 10, 6, h - 20, 3); ctx.fill();
    T(q.title, x + 30, y + (q.sub ? 23 : h / 2 + 1), 23, '#fff', 'left', { max: w - 46, sh: 1 });
    if (q.sub) T(q.sub, x + 30, y + 48, 16, 'rgba(255,255,255,.92)', 'left', { it: false, w: 800, max: w - 46 });
    ctx.restore(); y += (h + 10) * (1 - uout);
  }
}

/* timing read-out after a swing: label pops letter by letter, the meter slides up, the marker drops in */
function drawTiming(m, y) {
  const f = m.tfb; if (!f || f.t >= 1.5 || m.view >= .5) return;
  const al = (f.t > 1.2 ? (1.5 - f.t) / .3 : 1) * (1 - m.view * 2), t = f.t, w = 300;
  const lab = f.q === 'perfect' ? 'PERFECT!' : f.q === 'good' ? 'GOOD' : f.q === 'miss' ? (f.dms < 0 ? 'TOO EARLY' : 'TOO LATE') : f.dms < 0 ? 'EARLY' : 'LATE';
  const col = f.q === 'perfect' ? '#ffd23f' : f.q === 'good' ? '#5dff9b' : f.q === 'miss' ? '#ff4d5e' : '#ff9d3d';
  ctx.save(); ctx.globalAlpha = al;
  if (f.q === 'perfect') for (let i = 0; i < 7; i++) {                                    // sparkles fly off a perfect hit
    const u = clamp(t / .6, 0, 1), an = i / 7 * TAU + .4, d = 40 + E.out(u) * (70 + (i % 3) * 22);
    if (u < 1) sparkle(360 + Math.cos(an) * d * 1.5, y - 36 + Math.sin(an) * d * .6, 11 * (1 - u) + 2, i % 2 ? '#ffffff' : '#ffe36b', t * 5 + i);
  }
  const shakeX = f.q === 'miss' ? Math.sin(t * 60) * 7 * Math.exp(-t * 7) : 0;
  popText(lab + (f.q === 'perfect' && m.streak > 1 ? ' x' + m.streak : ''), 360 + shakeX, y - 34, 46, col, t, { st: '#141033', gap: .022, dur: .28 });
  const ub = E.out(clamp(t / .2, 0, 1)), by = y + (1 - ub) * 18;
  ctx.globalAlpha = al * ub;
  ctx.fillStyle = '#141033'; rr(360 - w / 2 - 4, by - 4, w + 8, 22, 11); ctx.fill();
  const g = ctx.createLinearGradient(360 - w / 2, 0, 360 + w / 2, 0);
  g.addColorStop(0, '#ff4d5e'); g.addColorStop(.28, '#ff9d3d'); g.addColorStop(.42, '#5dff9b'); g.addColorStop(.5, '#ffd23f'); g.addColorStop(.58, '#5dff9b'); g.addColorStop(.72, '#ff9d3d'); g.addColorStop(1, '#ff4d5e');
  ctx.fillStyle = g; rr(360 - w / 2, by, w, 14, 7); ctx.fill();
  const mx = 360 + clamp(f.dms / (f.ok * 1.4), -1, 1) * w / 2, drop = (1 - E.bounce(clamp((t - .08) / .4, 0, 1))) * 46;
  ctx.fillStyle = '#fff'; rr(mx - 5, by - 7 - drop, 10, 28, 4); ctx.fill(); ctx.strokeStyle = '#141033'; ctx.lineWidth = 2.5; ctx.stroke();
  T('EARLY', 360 - w / 2, by + 30, 13, '#cfd6ff', 'left', { it: false }); T('LATE', 360 + w / 2, by + 30, 13, '#cfd6ff', 'right', { it: false });
  ctx.restore();
}
