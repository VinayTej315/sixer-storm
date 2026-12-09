'use strict';
/* Tournaments (2026-12-09, the user: "a tournament like IPL ... for all galaxies ... as well as the normal teams").
   Three cups, opened from TOUR:
     WORLD CUP      you + 5 of Earth's teams: a league (each side once), the top four to the semi-finals, then the final
     GALACTIC CUP   you + the three alien sides: a double league, the top two to the final
     UNIVERSE CUP   you + the three alien sides + four Earth sides: a league, semi-finals, final
   Your games are chases (as in the tours); everyone else's games are played out by the computer, side by side with
   yours, round by round. A win is 2 points; ties on points go to net run rate. Saved in Save.d.cup. */
const CUPS_DEF = {
  world: { n: 'WORLD CUP', col: '#5dd6ff', size: 5, aliens: 0, legs: 1, top: 4, prize: 400 },
  galaxy: { n: 'GALACTIC CUP', col: '#7dffd8', size: 0, aliens: 3, legs: 2, top: 2, prize: 500 },
  universe: { n: 'UNIVERSE CUP', col: '#ffd23f', size: 4, aliens: 3, legs: 1, top: 4, prize: 700 }
};
const CUP_OVERS = 3;
const Cup = {
  team(id) { return id === 'me' ? ME : id[0] === 'P' ? PLANETS[+id.slice(1)] : TEAMS[+id.slice(1)]; },
  power(id) { return id === 'me' ? .5 : id[0] === 'P' ? .55 + +id.slice(1) * .15 : .15 + +id.slice(1) / 11 * .8; },   // how strong a side is (0..1)
  /* a fresh tournament: its sides, and the league fixtures round by round (the circle method; you play every round) */
  start(k) {
    const def = CUPS_DEF[k], earth = TEAMS.map((t, i) => 'E' + i).sort(() => Math.random() - .5).slice(0, def.size);
    const ids = ['me'].concat(earth, [0, 1, 2].slice(0, def.aliens).map(i => 'P' + i)), n = ids.length, rot = ids.slice(1), rounds = [];
    for (let leg = 0; leg < def.legs; leg++) for (let r = 0; r < n - 1; r++) {
      const row = ['me'].concat(rot.slice(r).concat(rot.slice(0, r))), round = [];
      for (let i = 0; i < n / 2; i++) round.push([row[i], row[n - 1 - i]]);
      rounds.push(round);
    }
    const tab = {}; ids.forEach(id => tab[id] = { p: 0, w: 0, l: 0, pts: 0, rf: 0, of: 0, ra: 0, oa: 0 });
    Save.d.cup = { k, ids, rounds, r: 0, tab, ko: null, stage: 'league', last: null, done: null }; Save.save();
    return Save.d.cup;
  },
  get() { return Save.d.cup; },
  nrr(t) { return (t.of ? t.rf / t.of : 0) - (t.oa ? t.ra / t.oa : 0); },
  table(c) { return c.ids.slice().sort((a, b) => { const A = c.tab[a], B = c.tab[b]; return B.pts - A.pts || this.nrr(B) - this.nrr(A); }); },
  /* the next game you play: { opp, stage label } */
  next(c) {
    if (c.done) return null;
    if (c.stage === 'league') { const m = c.rounds[c.r].find(f => f[0] === 'me' || f[1] === 'me'); return { opp: m[0] === 'me' ? m[1] : m[0], label: 'LEAGUE  ·  MATCH ' + (c.r + 1) + ' OF ' + c.rounds.length }; }
    const m = c.ko.find(f => !f.w && (f.a === 'me' || f.b === 'me')); return m ? { opp: m.a === 'me' ? m.b : m.a, label: c.stage === 'semi' ? 'SEMI-FINAL' : 'FINAL' } : null;
  },
  cfg(c) {
    const nx = this.next(c), pw = this.power(nx.opp), opp = this.team(nx.opp), ko = c.stage !== 'league';
    return { mode: 'cup', cupOpp: nx.opp, opp, overs: CUP_OVERS, wk: 3, target: Math.round(CUP_OVERS * (7.5 + pw * 4.5 + (ko ? 1 : 0)) + rand(-2, 3)), d: .3 + pw * 1.5 + (ko ? .2 : 0),
      tod: opp.sp ? 'night' : pick(['day', 'dusk', 'night']), title: CUPS_DEF[c.k].n + '  ·  ' + nx.label };
  },
  /* a game between two computer sides: 20-odd runs an over, the stronger side more likely to win */
  sim(a, b) {
    const ov = CUP_OVERS * 6, pa = this.power(a), pb = this.power(b), wa = Math.random() < clamp(.5 + (pa - pb) * .7, .15, .85);
    const lo = Math.round(CUP_OVERS * rand(6.5, 10)), hi = lo + Math.round(rand(1, 12));
    return wa ? { w: a, l: b, rw: hi, rl: lo, bw: ov, bl: ov } : { w: b, l: a, rw: hi, rl: lo, bw: ov, bl: ov };
  },
  record(c, g) {                                            // into the points table (league games only)
    const W = c.tab[g.w], L = c.tab[g.l]; W.p++; L.p++; W.w++; L.l++; W.pts += 2;
    W.rf += g.rw; W.of += g.bw / 6; W.ra += g.rl; W.oa += g.bl / 6; L.rf += g.rl; L.of += g.bl / 6; L.ra += g.rw; L.oa += g.bw / 6;
  },
  /* your game is over (m: the match): record it, play the rest of the round, and move the tournament on */
  played(m) {
    const c = this.get(); if (!c || c.done) return;
    const me = 'me', op = m.cfg.cupOpp, won = !!m.won;
    const mine = { w: won ? me : op, l: won ? op : me, rw: won ? m.runs : m.cfg.target - 1, rl: won ? m.cfg.target - 1 : m.runs, bw: won ? m.balls : m.total, bl: m.total };
    if (c.stage === 'league') {
      this.record(c, mine);
      for (const [a, b] of c.rounds[c.r]) if (a !== me && b !== me) this.record(c, this.sim(a, b));
      c.last = { won, opp: op }; c.r++;
      if (c.r >= c.rounds.length) {                           // league over: the play-offs
        const T = this.table(c), def = CUPS_DEF[c.k];
        if (def.top === 4) { c.stage = 'semi'; c.ko = [{ a: T[0], b: T[3] }, { a: T[1], b: T[2] }]; } else { c.stage = 'final'; c.ko = [{ a: T[0], b: T[1] }]; }
        if (!c.ko.some(f => f.a === me || f.b === me)) this.finishKO(c);   // you missed the cut: the rest is played out
      }
    } else {
      const f = c.ko.find(f => !f.w && (f.a === me || f.b === me)); f.w = won ? me : op; c.last = { won, opp: op };
      if (!won) this.finishKO(c); else this.advance(c);
    }
    Save.save();
  },
  advance(c) {                                              // after the semis are decided: the final
    for (const f of c.ko) if (!f.w) { const g = this.sim(f.a, f.b); f.w = g.w; }
    if (c.stage === 'semi') { c.stage = 'final'; c.ko = [{ a: c.ko[0].w, b: c.ko[1].w }]; if (c.ko[0].a !== 'me' && c.ko[0].b !== 'me') this.finishKO(c); }
    else c.done = { champ: c.ko[0].w };
  },
  finishKO(c) {                                             // you are out: the computer plays the rest
    let guard = 0;
    while (!c.done && guard++ < 4) { for (const f of c.ko) if (!f.w) { const g = this.sim(f.a, f.b); f.w = g.w; } if (c.stage === 'semi') { c.stage = 'final'; c.ko = [{ a: c.ko[0].w, b: c.ko[1].w }]; } else c.done = { champ: c.ko[0].w }; }
  }
};

/* the tournaments screen: pick a cup, or carry on with the one under way */
class CupScene {
  constructor() { menuBG(this); this.at = G.t; this.defFocus = 1; if (!Save.d.cupSeen) { Save.d.cupSeen = 1; Save.save(); } }
  back() { G.go(() => new TourHub()); }
  frame() {
    const H = G.H, t = G.t - this.at - .1, c = Cup.get(); drawMenuBG(this); if (backBtn()) this.back();
    if (!c) return this.pick(t);
    const def = CUPS_DEF[c.k]; header(def.n);
    if (c.done) return this.finished(c, def, t);
    // the points table
    const T0 = Cup.table(c), y0 = 200, rh = Math.min(64, (H * .52 - 60) / T0.length), cut = def.top;
    panel(30, y0, 660, 70 + rh * T0.length, 26);
    const cols = [['P', 440], ['W', 500], ['L', 550], ['PTS', 610], ['NRR', 670]];
    cols.forEach(([s, x]) => T(s, x - 10, y0 + 32, 16, '#9fb0ff', 'right', { it: false, w: 800 })); T(c.stage === 'league' ? 'POINTS TABLE' : 'LEAGUE FINAL TABLE', 60, y0 + 32, 18, def.col, 'left', { it: false, w: 900 });
    T0.forEach((id, i) => {
      const ry = y0 + 70 + i * rh + rh / 2, tm = Cup.team(id), r = c.tab[id], me = id === 'me', u = stag(t, i, .05, .3); if (u <= 0) return;
      ctx.save(); ctx.globalAlpha = u;
      if (me) { ctx.fillStyle = 'rgba(255,210,63,.16)'; rr(40, ry - rh / 2 + 3, 640, rh - 6, 12); ctx.fill(); }
      if (i === cut - 1 && c.stage === 'league') { ctx.strokeStyle = 'rgba(93,255,155,.5)'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(50, ry + rh / 2); ctx.lineTo(670, ry + rh / 2); ctx.stroke(); ctx.setLineDash([]); }
      T((i + 1) + '', 62, ry, 20, '#9fb0ff', 'center', { it: false, w: 800 }); badge(104, ry, rh * .34, tm);
      T(tm.n, 136, ry, 19, me ? '#ffd23f' : '#fff', 'left', { it: false, w: 800, max: 250 });
      [r.p, r.w, r.l, r.pts].forEach((v, k) => T('' + v, cols[k][1] - 10, ry, 20, k === 3 ? '#fff' : '#c3ccff', 'right', { it: false, w: 900 }));
      const n = Cup.nrr(r); T((n >= 0 ? '+' : '') + n.toFixed(2), 670, ry, 16, n >= 0 ? '#5dff9b' : '#ff8f8f', 'right', { it: false, w: 800 });
      ctx.restore();
    });
    let y = y0 + 90 + rh * T0.length;
    if (c.ko) {                                               // the play-offs so far
      T(c.stage === 'semi' ? 'SEMI-FINALS' : 'FINAL', 360, y + 10, 22, def.col, 'center', { it: false, w: 900 }); y += 34;
      for (const f of c.ko) { const A = Cup.team(f.a), B = Cup.team(f.b); T(A.n + '   v   ' + B.n + (f.w ? '   ·   ' + Cup.team(f.w).s + ' WON' : ''), 360, y + 10, 17, '#fff', 'center', { it: false, w: 800, max: 640 }); y += 30; }
    }
    if (c.last) T(c.last.won ? 'YOU BEAT ' + Cup.team(c.last.opp).n : 'YOU LOST TO ' + Cup.team(c.last.opp).n, 360, y + 14, 18, c.last.won ? '#5dff9b' : '#ff8f8f', 'center', { it: false, w: 900, max: 640 });
    const nx = Cup.next(c), by = Math.min(H - 170, y + 130);
    if (nx) {
      const o = Cup.team(nx.opp); T(nx.label, 360, by - 76, 18, '#9fb0ff', 'center', { it: false, w: 800 }); T('NEXT:  ' + o.n, 360, by - 46, 24, '#fff', 'center', { max: 620 });
      if (Btn(360, by + 24, 460, 96, 'PLAY', { pulse: 1, in: stag(t - .3, 0, 0, .3) })) { const cfg = Cup.cfg(c); G.go(() => new Match(cfg)); }
    }
    if (Btn(360, by + 116, 300, 64, 'QUIT CUP', { c: '#4a5380', tc: '#fff', fs: 22, in: stag(t - .4, 0, 0, .3) })) { Save.d.cup = null; Save.save(); }
  }
  pick(t) {
    header('TOURNAMENTS'); const H = G.H, h = Math.min(250, (H - 300) / 3 - 20);
    Object.entries(CUPS_DEF).forEach(([k, d], i) => {
      const y = 220 + h / 2 + i * (h + 24), u = stag(t, i, .08, .3);
      if (Tile(360, y, 620, h, '', null, { in: u, accent: d.col, r: 28 })) { Cup.start(k); Sfx.click(); }
      if (u <= 0) return; ctx.save(); ctx.globalAlpha = clamp(u * 1.8, 0, 1);
      T(d.n, 360, y - h * .18, 40, '#fff', 'center', { max: 560 });
      const sides = d.size + d.aliens + 1;
      T(sides + ' TEAMS  ·  ' + (d.legs > 1 ? 'DOUBLE LEAGUE' : 'LEAGUE') + '  ·  ' + (d.top === 4 ? 'SEMIS + FINAL' : 'FINAL'), 360, y + h * .05, 17, '#9fb0ff', 'center', { it: false, w: 800, max: 560 });
      T(k === 'world' ? "EARTH'S BEST SIDES" : k === 'galaxy' ? 'THE THREE ALIEN PLANETS' : 'EARTH AND THE ALIENS TOGETHER', 360, y + h * .2, 17, d.col, 'center', { it: false, w: 800, max: 560 });
      T('WIN IT: +' + d.prize + ' COINS', 360, y + h * .36, 18, '#ffd23f', 'center', { it: false, w: 900 });
      ctx.restore();
    });
  }
  finished(c, def, t) {
    const H = G.H, champ = c.done.champ, me = champ === 'me', tm = Cup.team(champ);
    if (me && !c.paid) { c.paid = 1; Save.d.coins += def.prize; Save.d.cupWins = (Save.d.cupWins || 0) + 1; Save.save(); Sfx.star(); }
    const y = H * .3; if (me) sunburst(360, y, 420, '#ffd23f', .12, G.t * .35, 14);
    T(me ? 'CHAMPIONS!' : 'TOURNAMENT OVER', 360, y - 120, me ? 72 : 52, me ? '#ffd23f' : '#fff', 'center', { st: '#141033', sw: 4 });
    badge(360, y + 10, 80, tm); T(tm.n + (me ? '' : ' WON THE CUP'), 360, y + 130, 30, '#fff', 'center', { max: 620 });
    if (me) T('+' + def.prize + ' COINS', 360, y + 180, 30, '#ffd23f', 'center');
    else T('BETTER LUCK NEXT TIME', 360, y + 180, 22, '#9fb0ff', 'center', { it: false, w: 800 });
    if (Btn(360, Math.min(H - 220, y + 330), 480, 100, 'NEW TOURNAMENT', { pulse: 1, in: stag(t - .3, 0, 0, .3) })) { Save.d.cup = null; Save.save(); }
    if (Btn(360, Math.min(H - 110, y + 440), 300, 72, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 26, in: stag(t - .4, 0, 0, .3) })) G.go(() => new Menu());
  }
}
