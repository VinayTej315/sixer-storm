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
  galaxy: { n: 'GALACTIC CUP', col: '#7dffd8', size: 0, aliens: 5, legs: 1, top: 4, prize: 500, kinds: 1 },
  universe: { n: 'UNIVERSE CUP', col: '#ffd23f', size: 4, aliens: 3, legs: 1, top: 4, prize: 700 },
  get weekly() { return Cup.weekDef(); }
};
/* the weekly cup (2026-12-10, the user: "frequent tournaments"): a new format every week, Monday to Sunday.
   The big prize once a week; after that it can be played again for a smaller one. */
const WEEKLY = [
  { n: 'METEOR WEEKLY', col: '#ff8a5c', size: 3, aliens: 2, legs: 1, top: 2 },
  { n: 'COMET CLASH', col: '#5ec8ff', size: 7, aliens: 0, legs: 1, top: 4 },
  { n: 'NEBULA NIGHTS', col: '#c08bff', size: 2, aliens: 3, legs: 1, top: 4 },
  { n: 'SUPERNOVA SERIES', col: '#ff4f79', size: 5, aliens: 2, legs: 1, top: 4, kinds: 1 }
];
const CUP_OVERS = 3;
const Cup = {
  week() { return Math.floor((Date.now() / 864e5 + 3) / 7); },          // Monday-to-Sunday weeks
  weekDef() { const w = this.week(); return Object.assign({ weekly: 1, wk: w, prize: Save.d.wkWon === w ? 250 : 900 }, WEEKLY[w % WEEKLY.length]); },
  weekLeft() { const s = Math.max(0, (this.week() + 1) * 7 - 3 - Date.now() / 864e5) * 86400; return Math.floor(s / 86400) + 'D ' + Math.floor(s / 3600 % 24) + 'H'; },
  def(c) { return c.def || CUPS_DEF[c.k]; },
  /* how far into the cup you are: 0 for the first game, 1 for the final (the games get harder as it goes) */
  step(c) { const L = c.rounds.length, n = L + (this.def(c).top === 4 ? 2 : 1); return { i: c.stage === 'league' ? c.r : L + (c.stage === 'final' ? n - L - 1 : 0), n }; },
  level(c) { const s = this.step(c); return { lv: s.i + 1, of: s.n, k: s.n > 1 ? s.i / (s.n - 1) : 1 }; },
  team(id) { return id === 'me' ? ME : id[0] === 'P' ? PLANETS[+id.slice(1)] : TEAMS[+id.slice(1)]; },
  power(id) { return id === 'me' ? .5 : id[0] === 'P' ? .45 + +id.slice(1) * .07 : .15 + +id.slice(1) / 11 * .8; },   // how strong a side is (0..1)
  /* a fresh tournament: its sides, and the league fixtures round by round (the circle method; you play every round) */
  start(k) {
    const def = Object.assign({}, CUPS_DEF[k]);
    if (def.kinds) {                                           // one side of every kind (2026-12-10, the user): you as the kind you picked, one human side, each creature side
      const mw = Save.d.av && typeof Save.d.av.k === 'number' ? Save.d.av.k : -1; def.size = mw >= 0 ? 1 : 0; def.aliens = PLANETS.length - (mw >= 0 ? 1 : 0);
      def.skip = mw >= 0 ? 'P' + mw : null;
    }
    const earth = TEAMS.map((t, i) => 'E' + i).sort(() => Math.random() - .5).slice(0, def.size);
    const ids = ['me'].concat(earth, PLANETS.map((p, i) => 'P' + i).filter(id => id !== def.skip).sort(() => Math.random() - .5).slice(0, def.aliens)), n = ids.length, rot = ids.slice(1), rounds = [];
    for (let leg = 0; leg < def.legs; leg++) for (let r = 0; r < n - 1; r++) {
      const row = ['me'].concat(rot.slice(r).concat(rot.slice(0, r))), round = [];
      for (let i = 0; i < n / 2; i++) round.push([row[i], row[n - 1 - i]]);
      rounds.push(round);
    }
    const tab = {}; ids.forEach(id => tab[id] = { p: 0, w: 0, l: 0, pts: 0, rf: 0, of: 0, ra: 0, oa: 0 });
    Save.d.cup = { k, def, ids, rounds, r: 0, tab, ko: null, stage: 'league', last: null, done: null }; Save.save();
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
    /* every game a step harder (2026-12-10, the user: "increase the difficulty level for each match"): the target and the
       bowling both climb from the first game to the final; the side you face still counts a little */
    const nx = this.next(c), pw = this.power(nx.opp), opp = this.team(nx.opp), L = this.level(c), k = L.k;
    return { mode: 'cup', cupOpp: nx.opp, opp, overs: CUP_OVERS, wk: 3, cupLv: L.lv, target: Math.round(CUP_OVERS * (7 + k * 4.4) + pw * 2), d: Math.min(2, .3 + k * 1.4 + pw * .2),
      tod: opp.sp ? opp.tod || 'night' : pick(['day', 'dusk', 'night']), title: this.def(c).n + '  ·  ' + nx.label + '  ·  LV ' + L.lv };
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
        const T = this.table(c), def = this.def(c);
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
    const def = Cup.def(c); header(def.n);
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
    const nx = Cup.next(c), by = Math.min(H - 170, y + 200);
    if (nx) this.meter(c, y + 64);
    if (nx) {
      const o = Cup.team(nx.opp); T(nx.label, 360, by - 76, 18, '#9fb0ff', 'center', { it: false, w: 800 }); T('NEXT:  ' + o.n, 360, by - 46, 24, '#fff', 'center', { max: 620 });
      if (Btn(360, by + 24, 460, 96, 'PLAY', { pulse: 1, in: stag(t - .3, 0, 0, .3) })) { const cfg = Cup.cfg(c); G.go(() => new Match(cfg)); }
    }
    if (Btn(360, by + 116, 300, 64, 'QUIT CUP', { c: '#4a5380', tc: '#fff', fs: 22, in: stag(t - .4, 0, 0, .3) })) { Save.d.cup = null; Save.save(); }
  }
  pick(t) {
    header('TOURNAMENTS'); const H = G.H, h = Math.min(215, (H - 400) / 4 - 18);
    walletPill(24, 150);                                       // tickets to enter: win matches, claim missions, or watch an ad
    if (Btn(360, 220 + 4 * (h + 24) + 30, 520, 76, 'WATCH AD: +1 TICKET', { c: '#8a6bff', tc: '#fff', fs: 26, sub: Ads.left() + ' ADS LEFT TODAY', sfs: 12, dis: !Ads.left(), in: stag(t, 4, .08, .3) })) Ads.show('ONE TOURNAMENT TICKET', () => { Cards.d.tix++; });
    if (this.need && G.t - this.need < 2.4) T('NOT ENOUGH TICKETS  ·  WIN MATCHES, CLAIM MISSIONS OR WATCH AN AD', 360, 196, 15, '#ff8fb0', 'center', { it: false, w: 900, max: 680 });
    Object.entries(CUPS_DEF).forEach(([k, d], i) => {
      const y = 220 + h / 2 + i * (h + 24), u = stag(t, i, .08, .3);
      const cost = CUP_TIX[k] || 1;
      if (Tile(360, y, 620, h, '', null, { in: u, accent: d.col, r: 28 })) { if (Cards.d.tix >= cost) { Cards.d.tix -= cost; Cup.start(k); Sfx.click(); } else { Sfx.miss(); this.need = G.t; } }
      if (u <= 0) return; ctx.save(); ctx.globalAlpha = clamp(u * 1.8, 0, 1);
      T(d.n, 360, y - h * .18, 40, '#fff', 'center', { max: 560 });
      const sides = d.kinds ? PLANETS.length + 1 : d.size + d.aliens + 1;
      T(sides + ' TEAMS  ·  ' + (d.legs > 1 ? 'DOUBLE LEAGUE' : 'LEAGUE') + '  ·  ' + (d.top === 4 ? 'SEMIS + FINAL' : 'FINAL'), 360, y + h * .05, 17, '#9fb0ff', 'center', { it: false, w: 800, max: 560 });
      T(d.weekly ? 'THIS WEEK ONLY  ·  ENDS IN ' + Cup.weekLeft() : k === 'world' ? "EARTH'S BEST SIDES" : d.kinds ? 'ONE TEAM OF EVERY KIND  ·  YOU PLAY AS YOURS' : 'EARTH AND THE ALIENS TOGETHER', 360, y + h * .2, 17, d.col, 'center', { it: false, w: 800, max: 560 });
      if (d.weekly) { ctx.fillStyle = d.col; rr(560, y - h / 2 + 14, 96, 30, 15); ctx.fill(); T('WEEKLY', 608, y - h / 2 + 29, 16, '#141033', 'center', { it: false, w: 900 }); }
      ticketIcon(560, y + h * .36, .8); T('' + cost, 584, y + h * .36, 18, '#ff8fb0', 'left', { it: false, w: 900 });
      T('WIN IT: +' + d.prize + ' COINS' + (d.weekly && Save.d.wkWon === d.wk ? '  (WON THIS WEEK)' : ''), 360, y + h * .36, 18, '#ffd23f', 'center', { it: false, w: 900 });
      ctx.restore();
    });
  }
  /* the difficulty climb: one pip a game, lit up to the one you play next */
  meter(c, y) {
    const L = Cup.level(c), n = L.of, w = Math.min(44, 520 / n), x0 = 360 - (n - 1) * w / 2;
    T('DIFFICULTY  LV ' + L.lv + ' / ' + n, 360, y - 22, 15, '#9fb0ff', 'center', { it: false, w: 800 });
    for (let i = 0; i < n; i++) {
      const f = i / Math.max(1, n - 1), on = i < L.lv, col = f < .4 ? '#5dff9b' : f < .75 ? '#ffd23f' : '#ff5d6c', h = 8 + f * 14;
      ctx.fillStyle = on ? col : 'rgba(255,255,255,.14)'; rr(x0 + i * w - w * .32, y + 12 - h, w * .64, h, 3); ctx.fill();
      if (i === L.lv - 1) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; rr(x0 + i * w - w * .32 - 3, y + 9 - h, w * .64 + 6, h + 6, 4); ctx.stroke(); }
    }
  }
  finished(c, def, t) {
    const H = G.H, champ = c.done.champ, me = champ === 'me', tm = Cup.team(champ);
    if (me && !c.paid) {
      c.paid = 1; Save.d.coins += def.prize; Save.d.cupWins = (Save.d.cupWins || 0) + 1;
      const tr = Save.d.trophies || (Save.d.trophies = {}); tr[c.k] = (tr[c.k] || 0) + 1; if (def.weekly) Save.d.wkWon = def.wk; Cards.d.packs.p++;
      Save.save(); Sfx.win(); Sfx.cheer(.6, 4);
    }
    if (me) return this.champions(c, def, t);
    const y = H * .3;
    T('TOURNAMENT OVER', 360, y - 120, 52, '#fff', 'center', { st: '#141033', sw: 4 });
    badge(360, y + 10, 80, tm); T(tm.n + ' WON THE CUP', 360, y + 130, 30, '#fff', 'center', { max: 620 });
    T('BETTER LUCK NEXT TIME', 360, y + 180, 22, '#9fb0ff', 'center', { it: false, w: 800 });
    if (Btn(360, Math.min(H - 220, y + 330), 480, 100, 'NEW TOURNAMENT', { pulse: 1, in: stag(t - .3, 0, 0, .3) })) { Save.d.cup = null; Save.save(); }
    if (Btn(360, Math.min(H - 110, y + 440), 300, 72, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 26, in: stag(t - .4, 0, 0, .3) })) G.go(() => new Menu());
  }
  /* the cup is yours (2026-12-10, the user: "when he wins the tournament, some celebration screen should come, like he won the cup"):
     the trophy rises out of a burst of light, fireworks go up, confetti falls the whole time, and the win goes in the cabinet */
  champions(c, def, t) {
    const H = G.H, dt = clamp(G.t - (this.lt || G.t), 0, .05); this.lt = G.t;
    if (!this.fw) { this.fw = []; this.fsp = []; this.view = 0; this.viewT = 0; this.conf = []; this.fwT = 0; }
    this.fwT -= dt; if (t > .6 && this.fwT <= 0) { fwLaunch(this, t < 2 ? 4 : 2); this.fwT = t < 2 ? 1.2 : 2.4; }
    if (this.conf.length < 140) for (let i = 0; i < 3; i++) this.conf.push({ x: rand(720), y: rand(-60, -10), vx: rand(-40, 40), vy: rand(120, 260), ro: rand(6), vr: rand(-6, 6), c: pick(['#ffd23f', '#ff4d5e', '#5dff9b', '#5ec8ff', '#ffffff', '#ff8a2a', '#c08bff']), s: rand(6, 11) });
    for (const p of this.conf) { p.x += (p.vx + Math.sin(G.t * 2 + p.ro) * 30) * dt; p.y += p.vy * dt; p.ro += p.vr * dt; }
    this.conf = this.conf.filter(p => p.y < H + 20);
    fwUpdate(this, dt);
    const ty = H * .36, e = clamp(t / 1.1, 0, 1), rise = 1 - Math.pow(1 - e, 3), pop = 1 + Math.sin(clamp((t - 1) / .35, 0, 1) * Math.PI) * .08;
    sunburst(360, ty - 40, 460, def.col, .14 * rise, G.t * .3, 16); sunburst(360, ty - 40, 300, '#ffd23f', .16 * rise, -G.t * .22, 12);
    fwDraw(this);
    ctx.save(); ctx.globalAlpha = rise; ctx.translate(360, ty + (1 - rise) * 180); ctx.scale(pop * 1.2, pop * 1.2); drawTrophy(def); ctx.restore();
    for (const p of this.conf) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ro); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    const u = clamp((t - .9) / .4, 0, 1), sc = 1 + (1 - u) * .6;
    ctx.save(); ctx.globalAlpha = u; ctx.translate(360, ty - 250); ctx.scale(sc, sc);
    T('CHAMPIONS!', 0, 0, 76, '#ffd23f', 'center', { st: '#141033', sw: 5 }); ctx.restore();
    const v = clamp((t - 1.4) / .4, 0, 1); ctx.save(); ctx.globalAlpha = v;
    T('YOU WON THE ' + def.n, 360, ty + 205, 30, '#fff', 'center', { max: 640 });
    const r = c.tab.me; T('LEAGUE  ' + r.w + ' WON  ·  ' + r.l + ' LOST' + (c.last ? '  ·  BEAT ' + Cup.team(c.last.opp).n + ' IN THE FINAL' : ''), 360, ty + 245, 16, '#9fb0ff', 'center', { it: false, w: 800, max: 640 });
    const ay = ty + 305, nW = (Save.d.trophies || {})[c.k] || 1;          // the achievement strip
    glass(110, ay - 36, 500, 72, 20, { bd: '#ffd23f', bw: 2 }); icoTrophy(160, ay, '#ffd23f', 1.1);
    T(nW === 1 ? 'ACHIEVEMENT: FIRST ' + def.n : def.n + ' WINNER  x' + nW, 200, ay - 11, 18, '#fff', 'left', { it: false, w: 900, max: 390 });
    T('+' + def.prize + ' COINS  ·  +1 PREMIUM PACK  ·  ' + (Save.d.cupWins || 1) + ((Save.d.cupWins || 1) > 1 ? ' CUPS' : ' CUP') + ' IN YOUR CABINET', 200, ay + 14, 15, '#ffd23f', 'left', { it: false, w: 800, max: 390 });
    ctx.restore();
    if (Btn(360, Math.min(H - 200, ay + 125), 480, 96, 'NEW TOURNAMENT', { pulse: 1, in: stag(t - 2, 0, 0, .3) })) { Save.d.cup = null; Save.save(); this.fw = null; }
    if (Btn(360, Math.min(H - 90, ay + 230), 300, 72, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 26, in: stag(t - 2.1, 0, 0, .3) })) G.go(() => new Menu());
  }
}

/* the cup itself, drawn about its middle: a gold bowl on a stem, two handles, a dark plinth with the cup's name on a plaque */
function drawTrophy(def) {
  const gold = ctx.createLinearGradient(-92, 0, 92, 0); gold.addColorStop(0, '#a86a10'); gold.addColorStop(.3, '#ffe27a'); gold.addColorStop(.5, '#fff6c8'); gold.addColorStop(.7, '#f2b83a'); gold.addColorStop(1, '#8c560c');
  ctx.save(); ctx.shadowColor = 'rgba(255,210,63,.75)'; ctx.shadowBlur = 40;
  ctx.lineWidth = 14; ctx.strokeStyle = gold;                                                      // the handles
  ctx.beginPath(); ctx.arc(-86, -70, 34, Math.PI * .45, Math.PI * 1.55); ctx.stroke(); ctx.beginPath(); ctx.arc(86, -70, 34, -Math.PI * .55, Math.PI * .55); ctx.stroke();
  ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(-92, -118); ctx.lineTo(92, -118); ctx.bezierCurveTo(92, -20, 50, 10, 0, 14); ctx.bezierCurveTo(-50, 10, -92, -20, -92, -118); ctx.fill();   // the bowl
  ctx.restore();
  ctx.fillStyle = '#7a4a0a'; ctx.beginPath(); ctx.ellipse(0, -118, 92, 14, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, -118, 92, 14, 0, 0, Math.PI); ctx.stroke();
  ctx.fillStyle = gold; ctx.fillRect(-12, 10, 24, 44); ctx.beginPath(); ctx.ellipse(0, 30, 26, 9, 0, 0, TAU); ctx.fill();   // the stem and its knot
  ctx.beginPath(); ctx.moveTo(-50, 70); ctx.lineTo(50, 70); ctx.lineTo(34, 52); ctx.lineTo(-34, 52); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(-48, -74, 9, 30, .25, 0, TAU); ctx.fill();            // the shine
  star(0, -64, 26, '#fff6c8');
  ctx.fillStyle = '#2a1d4a'; rr(-80, 70, 160, 58, 8); ctx.fill(); ctx.strokeStyle = def.col || '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();   // the plinth
  ctx.fillStyle = gold; rr(-62, 84, 124, 30, 5); ctx.fill();
  T(def.n, 0, 99, 14, '#3a2200', 'center', { it: false, w: 900, max: 110 });
}
