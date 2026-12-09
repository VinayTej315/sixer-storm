'use strict';
/* Daily reward and daily missions.
   Reward: coins for each day in a row you play, growing over a 7-day cycle (miss a day and it starts again).
   Missions: three a day, picked from the date (the same three all day), at most one of them a bowling one. Progress
   counts in single-player matches (not 2-player duels); a finished mission is claimed for coins on the home screen.
   State lives in Save.d.dly = { day, streak, got, ms: [{ k, n, r, p, c }] }   k kind, n goal, r reward, p progress, c claimed */
const DAILY_GIFT = [50, 75, 100, 125, 150, 200, 300];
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
  on(m) { return !!(m && m.cfg && m.cfg.mode !== 'duel'); },   // does this match count toward missions?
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
  /* things waiting to be collected: today's reward and finished missions */
  claimable() { const d = this.check(); return (d.got ? 0 : 1) + d.ms.filter(m => m.p >= m.n && !m.c).length; },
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

/* The daily panels over the home screen. s: the menu (s.dp is 'gift' or 'ms'; s.dpAt when it opened) */
function drawDaily(s, H) {
  const t = G.t - s.dpAt, up = clamp(t / .25, 0, 1), d = Daily.check(), y = Math.max(150, H * .17), bin = i => clamp((t - .25 - i * .06) / .3, 0, 1);
  ctx.fillStyle = `rgba(6,8,30,${.86 * up})`; ctx.fillRect(0, 0, 720, H);
  if (s.dp === 'gift') {
    const di = (d.streak - 1) % 7, amt = DAILY_GIFT[di];
    popAt(360, y + 280, .8 + .2 * E.back(up), up * 2, () => {
      panel(50, y, 620, 560, 34);
      popText('DAILY REWARD', 360, y + 66, 50, '#ffd23f', t - .05, { sh: 1, gap: .025 });
      T(d.streak > 1 ? 'DAY ' + d.streak + ' IN A ROW!' : 'PLAY EVERY DAY: THE REWARD GROWS', 360, y + 118, 21, '#9fd0ff', 'center', { it: false, w: 800, max: 560 });
      for (let i = 0; i < 7; i++) {                          // the week: done days ticked, today glowing, day 7 the big one
        const x = 102 + i * 86, yy = y + 238, past = i < di || (i === di && d.got), cur = i === di, u = E.back(clamp((t - .15 - i * .05) / .3, 0, 1));
        if (u <= 0) continue;
        ctx.save(); ctx.translate(x, yy); ctx.scale(u, u);
        ctx.fillStyle = cur ? '#33419a' : past ? 'rgba(93,255,155,.14)' : 'rgba(255,255,255,.06)'; rr(-38, -64, 76, 128, 16); ctx.fill();
        if (cur && !d.got) { ctx.strokeStyle = `rgba(255,210,63,${.6 + Math.sin(G.t * 6) * .35})`; ctx.lineWidth = 4; rr(-38, -64, 76, 128, 16); ctx.stroke(); }
        T('DAY ' + (i + 1), 0, -44, 14, '#c3ccff', 'center', { it: false, w: 800 });
        coin(0, -4, i === 6 ? 22 : 17); T('' + DAILY_GIFT[i], 0, 38, 20, i === 6 ? '#ffd23f' : '#fff');
        if (past) tickMark(22, -42, 18, '#5dff9b');
        ctx.restore();
      }
      T(d.got ? 'COME BACK TOMORROW FOR DAY ' + (d.streak + 1) : 'MISS A DAY AND IT STARTS AGAIN', 360, y + 344, 17, '#cfd6ff', 'center', { it: false, w: 800, max: 560 });
    });
    if (!d.got) {
      if (Btn(360, y + 438, 400, 104, 'CLAIM', { sub: '+' + amt + ' COINS', fs: 48, sfs: 19, in: bin(2), pulse: 1 })) { Save.d.coins += amt; d.got = 1; Save.save(); Sfx.coin(); Sfx.star(); buzz(30); s.gotAt = G.t; }
    } else if (Btn(360, y + 438, 400, 96, 'DAILY MISSIONS', { c: '#19c37d', tc: '#fff', fs: 32, in: bin(2) })) { s.dp = 'ms'; s.dpAt = G.t; }
    if (Btn(360, y + 532, 220, 60, 'CLOSE', { c: '#8a6bff', tc: '#fff', fs: 24, in: bin(3) })) s.dp = 0;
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
  if (s.gotAt && G.t - s.gotAt < 1) {                        // coins burst out of the claim button
    const k = (G.t - s.gotAt) / 1;
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU, dd = 40 + E.out(k) * 220; coin(360 + Math.cos(an) * dd, y + 438 + Math.sin(an) * dd * .7 + k * k * 120, 14 * (1 - k * .6)); }
  }
}
