'use strict';
/* Daily login calendar, lucky spin and daily missions.
   Calendar and spin: see LOGIN and SPIN below.
   Missions: three a day, picked from the date (the same three all day), at most one of them a bowling one. Progress
   counts in single-player matches (not 2-player duels); a finished mission is claimed for coins on the home screen.
   State lives in Save.d.dly = { day, streak, got, ms: [{ k, n, r, p, c }] }   k kind, n goal, r reward, p progress, c claimed */
const MISSIONS = {
  six: { t: n => `HIT ${n} SIXES`, ns: [3, 5, 8], r: [60, 90, 130] },
  four: { t: n => `HIT ${n} FOURS`, ns: [4, 7, 10], r: [50, 80, 120] },
  runs: { t: n => `SCORE ${n} RUNS`, ns: [40, 80, 150], r: [50, 90, 140] },
  perfect: { t: n => `PLAY ${n} PERFECT SHOTS`, ns: [5, 10, 15], r: [60, 100, 140] },
  long: { best: 1, t: n => `HIT A SIX OF ${n}M OR MORE`, ns: [85, 92, 98], r: [70, 110, 160] },
  fire: { t: () => 'GO ON FIRE: 3 PERFECTS IN A ROW', ns: [1], r: [100] },
  win: { t: n => n > 1 ? `WIN ${n} MATCHES` : 'WIN A MATCH', ns: [1, 2, 3], r: [70, 120, 170] },
  wkts: { bowl: 1, t: n => `TAKE ${n} WICKETS`, ns: [2, 4, 6], r: [60, 100, 150] },
  dots: { bowl: 1, t: n => `BOWL ${n} DOT BALLS`, ns: [5, 10, 15], r: [50, 90, 130] }
};
const Daily = {
  key(d) { return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); },
  /* today's state, starting a new day (and its missions) when the date has changed */
  check() {
    const day = this.key(new Date()); let d = Save.d.dly;
    if (d && d.day === day) return d;
    const y = new Date(); y.setDate(y.getDate() - 1);
    const streak = d && d.day === this.key(y) && d.got ? d.streak + 1 : 1;     // collected yesterday: the run continues
    Save.d.dly = d = { day, streak, got: 0, ms: this.gen(day) }; Save.save();
    return d;
  },
  gen(day) {
    let h = 2166136261; for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
    const keys = Object.keys(MISSIONS), out = []; let bowl = 0;
    for (let g = 0; out.length < 3 && g < 200; g++) {
      const k = keys[Math.floor(rnd() * keys.length)], M = MISSIONS[k];
      if (out.some(m => m.k === k) || (M.bowl && bowl)) continue;
      if (M.bowl) bowl = 1;
      const i = Math.floor(rnd() * M.ns.length); out.push({ k, n: M.ns[i], r: M.r[i], p: 0, c: 0 });
    }
    return out;
  },
  on(m) { return !!(m && m.cfg && m.cfg.mode !== 'duel' && First.open('ms')); },   // does this match count toward missions?
  add(k, v = 1) { this.bump(k, v); },
  best(k, v) { this.bump(k, v, true); },
  bump(k, v, best) {
    const d = this.check(); let ch = 0;
    for (const m of d.ms) {
      if (m.k !== k || m.p >= m.n) continue;
      m.p = best ? Math.max(m.p, v) : m.p + v; ch = 1;
      if (m.p >= m.n) {                                      // done: tell the player now, collect it on the home screen
        if (!MISSIONS[k].best) m.p = m.n;
        const s = G.scene; if (s && s.toast) s.toast('MISSION COMPLETE!', MISSIONS[k].t(m.n) + '  ·  +' + m.r + ' COINS', '#5dff9b', 3);
        Sfx.star();
      }
    }
    if (ch) Save.save();
  },
  /* finished missions waiting to be collected */
  claimable() { const d = this.check(); return d.ms.filter(m => m.p >= m.n && !m.c).length; },
  left() { const n = new Date(), m = new Date(n); m.setHours(24, 0, 0, 0); const s = Math.max(0, (m - n) / 1000); return Math.floor(s / 3600) + 'H ' + Math.floor(s / 60 % 60) + 'M'; }
};

/* the home screen's button: a checklist */
function missionIcon(x, y) {
  ctx.fillStyle = '#ffffff'; rr(x - 17, y - 21, 34, 40, 6); ctx.fill();
  ctx.strokeStyle = '#19c37d'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const yy = y - 9 + i * 11;
    ctx.beginPath(); ctx.moveTo(x - 10, yy); ctx.lineTo(x - 7, yy + 3); ctx.lineTo(x - 2, yy - 3); ctx.stroke();
    ctx.fillStyle = '#9fb0c8'; ctx.fillRect(x + 2, yy - 1.5, 10, 3);
  }
}
function tickMark(x, y, s, col) {
  ctx.strokeStyle = col; ctx.lineWidth = s * .28; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - s * .45, y); ctx.lineTo(x - s * .1, y + s * .35); ctx.lineTo(x + s * .5, y - s * .4); ctx.stroke();
}

/* ---------------------------------------------------------------- the login calendar and the lucky spin
   (2026-12-10, the user: "add daily login calendar and lucky spin")
   CALENDAR: a week of prizes, one a day, growing to a premium pack on day 7. Miss a day and your place is kept.
     Save.d.cal = { i: the next day to collect (0..6), n: days collected in all }; today's is collected when Save.d.dly.got.
   SPIN: one free spin a day, more from the calendar's day 4 (tokens), and up to 3 more a day by watching an ad.
     Save.d.spin = { day, free: today's free spin used, ad: ad spins today, tok: saved spins }.
   A prize: { c coins, t tickets, s spins, p pack 'n'|'p', f fame, j jackpot } */
const LOGIN = [{ c: 100 }, { t: 1 }, { c: 200 }, { s: 1 }, { p: 'n' }, { c: 300, t: 1 }, { c: 500, p: 'p' }];
const SPIN = [
  { c: 50, w: 22, col: '#ff4d6d' }, { t: 1, w: 14, col: '#f5a300' }, { c: 100, w: 20, col: '#3d7bff' }, { p: 'n', w: 9, col: '#22b866' },
  { c: 250, w: 12, col: '#9a4dff' }, { f: 40, w: 12, col: '#ff7a1a' }, { c: 500, w: 5, col: '#12b5d6' }, { c: 1500, p: 'p', j: 1, w: 1.5, col: '#ff4fa8' }];
function prizeIco(r) { return r.j || r.p === 'p' ? 'gift' : r.p ? 'cards' : r.s ? 'wheel' : r.f ? 'medal' : r.t && !r.c ? 'ticket' : 'coin'; }
function prizeTxt(r) {
  const a = []; if (r.c) a.push(r.c + ' COINS'); if (r.t) a.push(r.t + ' TICKET' + (r.t > 1 ? 'S' : '')); if (r.s) a.push('A FREE SPIN');
  if (r.p) a.push(r.p === 'p' ? 'PREMIUM PACK' : 'CARD PACK'); if (r.f) a.push(r.f + ' FAME'); return a.join(' + ');
}
function givePrize(r) {
  if (r.c) Save.d.coins += r.c; const cd = Cards.d; if (r.t) cd.tix += r.t; if (r.p) cd.packs[r.p]++; if (r.s) Spin.st().tok += r.s; if (r.f) Fame.add(r.f, 1); Save.save();
}
const Login = {
  get d() {                                                  // a returning player carries on from the old streak
    let c = Save.d.cal; if (!c) { const dl = Save.d.dly; c = Save.d.cal = { i: dl ? Math.max(0, dl.streak - (dl.got ? 0 : 1)) % 7 : 0, n: 0 }; } return c;
  },
  ready() { return !Daily.check().got; },
  claim() { const d = Daily.check(), c = this.d, r = LOGIN[c.i]; if (d.got) return null; givePrize(r); d.got = 1; c.i = (c.i + 1) % 7; c.n++; Save.save(); return r; }
};
const Spin = {
  AD: 3,
  st() { const k = Daily.key(new Date()); let s = Save.d.spin; if (!s) s = Save.d.spin = { day: k, free: 0, ad: 0, tok: 0 }; if (s.day !== k) { s.day = k; s.free = 0; s.ad = 0; } return s; },
  free() { const s = this.st(); return (s.free ? 0 : 1) + s.tok; },
  adLeft() { return Math.max(0, Math.min(this.AD - this.st().ad, Ads.left())); },
  roll() { const tot = SPIN.reduce((a, q) => a + q.w, 0); let r = Math.random() * tot; for (let i = 0; i < SPIN.length; i++) { r -= SPIN[i].w; if (r < 0) return i; } return 0; },
  /* use a spin (today's free one, then a saved one; ad: one earned by an ad). The prize is paid now; the wheel then lands on it */
  go(s, ad) {
    const st = this.st(); if (ad) st.ad++; else if (!st.free) st.free = 1; else if (st.tok > 0) st.tok--; else return;
    const i = this.roll(), seg = TAU / SPIN.length, from = s.wr || 0; givePrize(SPIN[i]);
    let to = -(i + .5 + (Math.random() - .5) * .7) * seg; while (to < from + TAU * 5) to += TAU;
    s.sp = { from, to, at: G.t, i, tk: Math.floor(from / seg) }; Sfx.click(); buzz(15);
  }
};
function spinLbl(q) { return q.j ? 'JACKPOT' : q.c ? '' + q.c : q.t ? 'TICKET' : q.p ? 'PACK' : q.f + ' FAME'; }

/* the wheel: eight bright wedges with their prizes, a gold rim of running lights, a hub, the pointer on top */
function drawWheel(cx, cy, R, rot, s, busy) {
  const seg = TAU / SPIN.length;
  circ(cx, cy + 14, R + 24, 'rgba(0,0,0,.35)');
  const rg = ctx.createLinearGradient(0, cy - R - 24, 0, cy + R + 24); rg.addColorStop(0, '#fff2b0'); rg.addColorStop(.45, '#f2b83a'); rg.addColorStop(1, '#8c560c');
  circ(cx, cy, R + 24, rg); circ(cx, cy, R + 3, '#4a2c06');
  SPIN.forEach((q, i) => {
    const a0 = -Math.PI / 2 + rot + i * seg, g = ctx.createRadialGradient(cx, cy, R * .1, cx, cy, R);
    g.addColorStop(0, shade(q.col, .5)); g.addColorStop(1, q.col);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a0 + seg); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a0 + seg / 2 + Math.PI / 2);
    if (!ui3d(prizeIco(q), 0, -R * .56, R * .38)) coin(0, -R * .56, R * .1);
    T(spinLbl(q), 0, -R * .85, R * (q.j || q.f ? .072 : .095), '#fff', 'center', { it: false, w: 900, st: 'rgba(20,10,50,.75)', sw: 4, max: R * .5 });
    ctx.restore();
  });
  const sh = ctx.createLinearGradient(0, cy - R, 0, cy + R); sh.addColorStop(0, 'rgba(255,255,255,.22)'); sh.addColorStop(.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.18)');
  circ(cx, cy, R, sh);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, on = (Math.floor(G.t * (busy ? 12 : 3)) + i) % 2; if (on) circ(cx + Math.cos(a) * (R + 12), cy + Math.sin(a) * (R + 12), 9, 'rgba(255,240,170,.35)'); circ(cx + Math.cos(a) * (R + 12), cy + Math.sin(a) * (R + 12), 5.5, on ? '#fffbe0' : '#a8741a'); }
  const hg = ctx.createLinearGradient(0, cy - R * .2, 0, cy + R * .2); hg.addColorStop(0, '#fff2b0'); hg.addColorStop(1, '#b8780f'); circ(cx, cy, R * .2, hg);
  const pg = ctx.createLinearGradient(0, cy - R * .15, 0, cy + R * .15); pg.addColorStop(0, '#a98bff'); pg.addColorStop(1, '#3a1fa8'); circ(cx, cy, R * .155, pg);
  stormIcon(cx, cy, R * .0019, '#ffd23f');
  const kk = s.kick ? Math.max(0, 1 - (G.t - s.kick) / .12) : 0;              // the pointer flicks as each peg goes past
  ctx.save(); ctx.translate(cx, cy - R - 14); ctx.rotate(-kk * .4);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(-26, -26); ctx.lineTo(26, -26); ctx.lineTo(0, 34); ctx.closePath(); ctx.fill();
  const tg = ctx.createLinearGradient(0, -30, 0, 30); tg.addColorStop(0, '#ff7a8a'); tg.addColorStop(1, '#c4102a');
  ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(-26, -32); ctx.lineTo(26, -32); ctx.lineTo(0, 28); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke(); circ(0, -18, 7, '#ffe27a');
  ctx.restore();
}

/* a prize, big: the 3D piece pops out of a burst of light */
function drawPrize(s, H) {
  const p = s.prize, t = G.t - p.at, u = E.back(clamp(t / .45, 0, 1)), cy = H * .42, big = p.r.j || p.r.p === 'p';
  ctx.fillStyle = `rgba(6,8,30,${.9 * clamp(t / .2, 0, 1)})`; ctx.fillRect(0, 0, 720, H);
  sunburst(360, cy, 560, big ? '#ffd23f' : '#9fd0ff', .16 * clamp(t / .3, 0, 1), G.t * .5, 18);
  const gl = ctx.createRadialGradient(360, cy, 10, 360, cy, 260); gl.addColorStop(0, `rgba(255,220,120,${.5 * u})`); gl.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = gl; ctx.fillRect(100, cy - 260, 520, 520);
  if (!ui3d(prizeIco(p.r), 360, cy + Math.sin(G.t * 2) * 6, 280 * u)) coin(360, cy, 80 * u);
  for (let i = 0; i < 8; i++) { const q = (G.t * .4 + i / 8) % 1, an = i * .8 + 1; sparkle(360 + Math.cos(an) * (150 + q * 60), cy + Math.sin(an) * (130 + q * 50), 14 * Math.sin(q * Math.PI), i % 2 ? '#fff' : '#ffe36b', G.t + i); }
  popText(p.r.j ? 'JACKPOT!' : 'YOU WON!', 360, cy - 220, 66, '#ffd23f', t - .15, { sh: 1, gap: .03 });
  ctx.globalAlpha = clamp((t - .35) / .3, 0, 1); T(prizeTxt(p.r), 360, cy + 190, 34, '#fff', 'center', { max: 640, sh: 1 }); ctx.globalAlpha = 1;
  if (Btn(360, cy + 310, 320, 96, 'COLLECT', { in: clamp((t - .6) / .3, 0, 1), pulse: 1, fs: 40 })) { s.prize = null; s.dpAt = G.t - 1; Sfx.coin(); }
}

/* the daily panels over the home screen. s: the menu (s.dp: 'gift' the calendar, 'spin' the wheel, 'ms' the missions; s.dpAt when it opened) */
function drawDaily(s, H) {
  const t = G.t - s.dpAt, up = clamp(t / .25, 0, 1), d = Daily.check(), y = Math.max(150, H * .17), bin = i => clamp((t - .25 - i * .06) / .3, 0, 1);
  if (s.prize) { drawPrize(s, H); return; }
  ctx.fillStyle = `rgba(6,8,30,${.86 * up})`; ctx.fillRect(0, 0, 720, H);
  if (s.dp === 'gift') {
    const c = Login.d, ready = Login.ready(), have = ready ? c.i : (c.i || 7), wk = Math.floor((c.n - (ready ? 0 : 1)) / 7) + 1, y0 = Math.max(120, H * .13);
    popAt(360, y0 + 340, .8 + .2 * E.back(up), up * 2, () => {
      panel(40, y0, 640, 720, 34);
      if (!ui3d('calendar', 360, y0 - 4, 132)) missionIcon(360, y0);
      popText('DAILY LOGIN', 360, y0 + 96, 48, '#ffd23f', t - .05, { sh: 1, gap: .025 });
      T('WEEK ' + wk + '  ·  A PRIZE EVERY DAY  ·  MISS ONE, KEEP YOUR PLACE', 360, y0 + 140, 15, '#9fd0ff', 'center', { it: false, w: 800, max: 580 });
      for (let i = 0; i < 7; i++) {                          // days 1-4, then 5, 6 and the big day 7
        const big = i === 6, col = i % 4, row = i >> 2, w = big ? 286 : 134, h = 172, x = 71 + col * 148 + w / 2, yy = y0 + 172 + row * 186 + h / 2;
        const got = i < have, cur = ready && i === c.i, r = LOGIN[i], u = E.back(clamp((t - .15 - i * .05) / .3, 0, 1));
        if (u <= 0) continue;
        ctx.save(); ctx.translate(x, yy); ctx.scale(u, u);
        if (cur || big) { ctx.save(); rr(-w / 2, -h / 2, w, h, 20); ctx.clip(); sunburst(0, 4, h, '#ffd23f', cur ? .16 : .08, G.t * .4, 12); ctx.restore(); }
        glass(-w / 2, -h / 2, w, h, 20, got ? { bd: 'rgba(93,255,155,.55)', bw: 2 } : big ? { bd: 'rgba(255,210,63,.7)', bw: 2.5 } : {});
        if (cur) { ctx.strokeStyle = `rgba(255,210,63,${.6 + Math.sin(G.t * 6) * .35})`; ctx.lineWidth = 5; rr(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 22); ctx.stroke(); }
        T(big ? 'DAY 7  ·  BIG PRIZE' : 'DAY ' + (i + 1), 0, -h / 2 + 22, 15, cur ? '#ffd23f' : '#c3ccff', 'center', { it: false, w: 900 });
        ctx.globalAlpha *= got ? .45 : 1;
        if (big) { ui3d('coin', -60, 8, 92); ui3d('gift', 52, 4, 112); } else if (!ui3d(prizeIco(r), 0, 6, r.p ? 86 : 84)) coin(0, 6, 22);
        T(r.c && !r.t && !r.p ? r.c + ' COINS' : big ? '500 + PREMIUM PACK' : r.c ? r.c + ' + TICKET' : r.t ? 'TICKET' : r.s ? 'FREE SPIN' : 'CARD PACK', 0, h / 2 - 22, big ? 17 : 15, got ? '#cfd6ff' : '#fff', 'center', { it: false, w: 900, max: w - 14 });
        ctx.globalAlpha = 1;
        if (got) { circ(w / 2 - 22, -h / 2 + 22, 17, '#19c37d'); tickMark(w / 2 - 22, -h / 2 + 22, 18, '#fff'); }
        ctx.restore();
      }
      T(ready ? 'DAY ' + (c.i + 1) + ' IS READY!' : 'NEXT PRIZE IN ' + Daily.left() + '  ·  DAY ' + (c.i + 1), 360, y0 + 560, 19, ready ? '#5dff9b' : '#cfd6ff', 'center', { it: false, w: 900, max: 580 });
    });
    if (ready) {
      if (Btn(360, y0 + 630, 420, 100, 'COLLECT', { sub: prizeTxt(LOGIN[c.i]), fs: 46, sfs: 18, in: bin(2), pulse: 1 })) { const r = Login.claim(); if (r) { s.prize = { at: G.t, r }; Sfx.star(); buzz(30); } }
    } else if (Spin.free()) { if (Btn(360, y0 + 630, 420, 96, 'LUCKY SPIN', { sub: 'YOUR FREE SPIN IS WAITING', c: '#ff4fa8', tc: '#fff', fs: 36, sfs: 15, in: bin(2), pulse: 1 })) { s.dp = 'spin'; s.dpAt = G.t; } }
    else if (Btn(360, y0 + 630, 420, 96, 'DAILY MISSIONS', { c: '#19c37d', tc: '#fff', fs: 32, in: bin(2) })) { s.dp = 'ms'; s.dpAt = G.t; }
    if (Btn(360, y0 + 726, 220, 60, 'CLOSE', { c: '#8a6bff', tc: '#fff', fs: 24, in: bin(3) })) s.dp = 0;
  } else if (s.dp === 'spin') {
    const sp = s.sp, seg = TAU / SPIN.length, y0 = Math.max(120, H * .13); let rot = s.wr || 0, busy = false;
    if (sp) {
      const k = clamp((G.t - sp.at) / 4.6, 0, 1); rot = lerp(sp.from, sp.to, 1 - Math.pow(1 - k, 4));
      const tk = Math.floor(rot / seg); if (tk !== sp.tk) { sp.tk = tk; Sfx.tick(); s.kick = G.t; }
      if (k >= 1) { s.wr = sp.to % TAU; s.sp = null; s.prize = { at: G.t, r: SPIN[sp.i] }; Sfx.star(); if (SPIN[sp.i].j && Sfx.fanfare) Sfx.fanfare(); buzz(40); } else busy = true;
    }
    popAt(360, y0 + 340, .8 + .2 * E.back(up), up * 2, () => {
      panel(40, y0, 640, 740, 34);
      popText('LUCKY SPIN', 360, y0 + 62, 50, '#ffd23f', t - .05, { sh: 1, gap: .025 });
      T('ONE FREE SPIN EVERY DAY  ·  WIN THE JACKPOT', 360, y0 + 106, 16, '#9fd0ff', 'center', { it: false, w: 800, max: 580 });
      drawWheel(360, y0 + 384, 194, rot, s, busy);
    });
    const st = Spin.st(), fr = Spin.free(), al = Spin.adLeft();
    if (busy) { ctx.globalAlpha = .7 + Math.sin(G.t * 8) * .3; T('GOOD LUCK!', 360, y0 + 664, 36, '#fff', 'center', { sh: 1 }); ctx.globalAlpha = 1; }
    else if (fr) { if (Btn(360, y0 + 664, 420, 100, 'SPIN!', { sub: !st.free ? 'FREE TODAY' : fr + ' SAVED SPIN' + (fr > 1 ? 'S' : ''), fs: 48, sfs: 17, in: bin(2), pulse: 1 })) Spin.go(s); }
    else if (al) { if (Btn(360, y0 + 664, 420, 100, 'WATCH AD', { sub: 'SPIN AGAIN  ·  ' + al + ' LEFT TODAY', c: '#19c37d', tc: '#fff', fs: 40, sfs: 16, in: bin(2) })) Ads.show('A LUCKY SPIN', () => Spin.go(s, 1)); }
    else Btn(360, y0 + 664, 420, 100, 'COME BACK', { sub: 'NEXT FREE SPIN IN ' + Daily.left(), dis: 1, fs: 38, sfs: 16, in: bin(2) });
    if (!busy && Btn(360, y0 + 760, 220, 60, 'CLOSE', { c: '#8a6bff', tc: '#fff', fs: 24, in: bin(3) })) s.dp = 0;
  } else {
    popAt(360, y + 290, .8 + .2 * E.back(up), up * 2, () => {
      panel(50, y, 620, 580, 34);
      popText('DAILY MISSIONS', 360, y + 62, 46, '#5dff9b', t - .05, { sh: 1, gap: .022 });
      T('NEW MISSIONS IN ' + Daily.left(), 360, y + 110, 18, '#9fb0ff', 'center', { it: false, w: 800 });
    });
    d.ms.forEach((m, i) => {
      const M = MISSIONS[m.k], ry = y + 140 + i * 128, done = m.p >= m.n, u = E.out(bin(i));
      if (u <= 0) { G.bi++; return; }
      ctx.save(); ctx.globalAlpha = u; ctx.translate((1 - u) * 80, 0);
      ctx.fillStyle = m.c ? 'rgba(93,255,155,.10)' : 'rgba(255,255,255,.07)'; rr(78, ry, 564, 112, 20); ctx.fill();
      T(M.t(m.n), 100, ry + 30, 21, '#fff', 'left', { max: 340 });
      const pr = clamp(m.p / m.n, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(100, ry + 60, 320, 26, 13); ctx.fill();
      if (pr > 0) { ctx.fillStyle = done ? '#5dff9b' : '#ffd23f'; rr(100, ry + 60, Math.max(26, 320 * pr), 26, 13); ctx.fill(); }
      T(M.best ? (m.p ? 'BEST ' + m.p + 'M' : 'NOT YET') : Math.min(m.p, m.n) + ' / ' + m.n, 260, ry + 74, 16, pr > .45 ? '#141033' : '#fff', 'center', { it: false, w: 800 });
      coin(470, ry + 30, 15); T('' + m.r, 494, ry + 31, 22, '#ffd23f', 'left');
      ctx.restore();
      if (m.c) { tickMark(560, ry + 72, 30, '#5dff9b'); G.bi++; }
      else if (done) { if (Btn(560, ry + 72, 132, 54, 'CLAIM', { fs: 24, in: bin(i), pulse: 1 })) { Save.d.coins += m.r; m.c = 1; if ((typeof Cards !== 'undefined')) { const cd = Cards.d; cd.packs.n++; cd.tix++; if (d.ms.every(q => q.c)) cd.packs.p++; } Save.save(); Sfx.coin(); buzz(20); } }
      else { T('PLAY TO', 560, ry + 62, 14, '#9fb0ff', 'center', { it: false, w: 800 }); T('COMPLETE', 560, ry + 82, 14, '#9fb0ff', 'center', { it: false, w: 800 }); G.bi++; }
    });
    if (Btn(360, y + 532, 260, 70, 'CLOSE', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(4) })) s.dp = 0;
  }

}
