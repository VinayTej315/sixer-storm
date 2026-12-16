'use strict';
/* TEST MATCH (2026-12-16, user: "add test cricket option, two innings one after one, day and night cycle, three days"):
   three days, two innings a side, in turn. The clock is the overs bowled: an over is one session of the day: morning,
   afternoon, evening, night (a long Test has two overs a session), so the light changes as you play and each day ends
   with stumps. The pitch changes too: the new ball swings on a morning, and on day three the cracks help the spinners.
   Each innings is at most F.overs overs, and the last one has all the overs left in the match. As in real Tests, a side
   must be chased down or bowled out: if time runs out first it is a draw (user, 2026-12-16). The match is saved at every
   innings, so it can be left and picked up again (Save.d.test).
   F: a full-match record (full.js) with test: 1, per: overs in a day, used: overs gone, sc: up to four innings */
const SESSIONS = [['MORNING', 'day', '#ffe36b'], ['AFTERNOON', 'day', '#ffd23f'], ['EVENING', 'dusk', '#ff9d5c'], ['NIGHT', 'night', '#9fb8ff']];
function newTest(long, dl, opp) { return { test: 1, per: long ? 8 : 4, overs: long ? 6 : 3, wk: long ? 5 : 4, dl, opp: opp || pick(TEAMS), tod: 'day', sc: [], first: null, used: 0 }; }
const Test = {
  clock(F, ov) { const n = Math.min(F.used + ov, F.per * 3 - 1), day = Math.floor(n / F.per); return { day, ses: Math.floor((n % F.per) / (F.per / 4)) }; },
  tot(F, you) { return F.sc.reduce((a, s) => a + (s.you === you ? s.runs : 0), 0); },
  youBat(F, inn) { return (F.first === 'bat') === (inn % 2 === 1); },
  target(F) { return F.sc[0].runs + F.sc[2].runs - F.sc[1].runs + 1; },
  save(F) { Save.d.test = Object.assign({}, F, { opp: F.opp.n }); Save.save(); },
  clear() { Save.d.test = null; Save.save(); },
  saved() { const s = Save.d.test; if (!s || !s.first || !s.sc) return null; const opp = PLANETS.concat(TEAMS).find(t => t.n === s.opp); return opp ? Object.assign({}, s, { opp, sc: s.sc.slice() }) : null; }
};
function mkTest(F, inn) {
  Test.save(F);
  const bat = Test.youBat(F, inn), ck = Test.clock(F, 0);
  const c = { mode: 'full', maxRate: 12, full: F, inn, bowl: !bat, view: bat ? undefined : Save.d.bview || 'bowler', dl: F.dl, opp: F.opp, overs: inn === 4 ? F.per * 3 - F.used : F.overs, wk: F.wk, target: inn === 4 ? Test.target(F) : 0,
    d: bat ? [.2, 1, 1.8][F.dl] : [.4, 1, 1.8][F.dl], tod: SESSIONS[ck.ses][1], title: 'TEST MATCH  ·  DAY ' + (ck.day + 1) };
  return c.bowl ? new TestBowl(c) : new TestBat(c);
}
const TestMix = Base => class extends Base {
  constructor(c) { super(c); const F = c.full, k = this.ck = Test.clock(F, 0), l = F.sc[F.sc.length - 1];
    if (l) { const was = Math.floor((F.used - Math.ceil(l.balls / 6) + Math.max(0, Math.ceil(l.balls / 6) - 1)) / F.per); if (was < k.day) this.stumps = { at: null, from: was, side: l.you ? ME : c.opp, score: l.runs + '/' + l.wk }; } }   // the day ended with that innings
  get lead() { const F = this.cfg.full, you = !this.bowling; return Test.tot(F, you) + this.runs - Test.tot(F, !you); }   // the batting side's, so far
  /* what the hour and the pitch do for the bowler: 0..1 */
  cond() { const k = this.ck || { day: 0, ses: 0 }, sp = this.bowl && this.bowl.spin; return sp ? [0, .5, 1][k.day] : k.ses === 0 ? 1 : k.ses === 3 ? .6 : 0; }
  condTh() { return this.cond() * .1; }
  win() { const w = super.win(); if (this.bowling) return w; const k = 1 - .1 * this.cond(); return { pf: w.pf * k, gd: w.gd * k, ok: w.ok * k }; }
  hudInfo() {
    const c = this.cfg, k = this.ck, l = this.lead, n = this.total - this.balls;
    const top = 'DAY ' + (k.day + 1) + '  ·  ' + SESSIONS[k.ses][0];
    return [top, SESSIONS[k.ses][2], c.target ? Math.max(0, c.target - this.runs) + ' OFF ' + n : c.inn === 1 ? n + (n === 1 ? ' BALL LEFT' : ' BALLS LEFT') : l > 0 ? 'LEAD BY ' + l : l < 0 ? 'TRAIL BY ' + -l : 'SCORES LEVEL'];
  }
  /* after an over the clock moves on: new light, perhaps stumps */
  nextBall() {
    super.nextBall(); if (this.ph === 'end' || !this.overDone) return;
    const k = Test.clock(this.cfg.full, Math.floor(this.balls / 6)), o = this.ck; if (k.day === o.day && k.ses === o.ses) return;
    this.ck = k; this.toasts = [];
    if (k.day !== o.day) { this.stumps = { at: G.t, from: o.day, score: this.runs + '/' + this.wk }; this.walkDur = Math.max(this.walkDur, STUMPS_T); Sfx.star(); Sfx.cheer(.3, 2); this.relight(); }
    else { this.relight(); this.toast(SESSIONS[k.ses][0], this.condLine(), SESSIONS[k.ses][2], 2.6); }
  }
  condLine() { const k = this.ck; return k.ses === 0 ? 'NEW BALL: PACE SWINGS' : k.day === 2 ? 'CRACKED PITCH: SPIN BITES' : ['', 'GOOD TIME TO BAT', 'THE LIGHT IS FADING', 'UNDER THE LIGHTS: PACE HELPS'][k.ses]; }
  relight() {                                               // fade across to the ground at this hour
    const tod = SESSIONS[this.ck.ses][1]; if (tod === this.cfg.tod) return;
    this.camShot = layer(() => ctx.drawImage(cv, 0, 0, G.W, G.H)); this.camAt = G.t; this.cfg.tod = tod; G.onResize();
  }
  underlay() {                                               // the pitch wears: a few cracks on day two, more on day three
    const n = [0, 5, 12][this.ck ? this.ck.day : 0]; ctx.save(); ctx.strokeStyle = 'rgba(92,62,30,.42)'; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      let x = Math.sin(i * 7.3) * 1.05, z = 2.4 + (i * 1.37 + 1.1) % 10; ctx.lineWidth = Math.max(1, P.s(z) * .012); ctx.beginPath(); ctx.moveTo(P.x(x, z), P.y(0, z));
      for (let j = 0; j < 4; j++) { x += Math.sin(i * 3.1 + j * 2.3) * .16; z += .22; ctx.lineTo(P.x(x, z), P.y(0, z)); } ctx.stroke();
    }
    ctx.restore(); super.underlay();
  }
  frame(dt) {
    const s = this.stumps; if (s && s.at === null) { s.at = G.t; Sfx.star(); } if (s && this.ph === 'intro') this.pt = 0;
    if (s && !this.paused && G.t - s.at < STUMPS_T) { Input.press = null; Input.tap = null; Input.swipe = null; Input.space = 0; Input.enter = 0; Input.num = 0; }
    super.frame(dt);
    if (s) { const e = G.t - s.at; if (e >= STUMPS_T) this.stumps = null; else drawStumpsCard(this, s, e); }
  }
  finish() {
    if (this.ph === 'end') return;
    const c = this.cfg, F = c.full;
    F.sc[c.inn - 1] = { you: !this.bowling, runs: this.runs, wk: this.wk, balls: this.balls, f: this.st.f, s: this.st.s, dot: this.st.dot || 0, sim: !!this.simmed, card: this.batCard(), bowl: this.bowlCard() };
    F.used += Math.ceil(this.balls / 6);
    if (!this.bowling) Records.innings(this.runs, this.balls, this.batCard(), 'TEST MATCH');
    this.hit = null; this.viewT = 0; this.paused = false; this.stumps = null;
    const you = Test.tot(F, true), opp = Test.tot(F, false), d = you - opp, inngs = c.inn === 3 && (this.bowling ? d : -d) > 0;      // the side batting third is still behind: beaten by an innings
    let bn;
    if (c.inn < 4 && !inngs) {
      this.inningsBreak = true; this.react = null; this.won = !this.bowling;
      const sub = c.inn === 3 ? (this.bowling ? 'YOU NEED ' : F.opp.n + ' NEED ') + Test.target(F) + ' TO WIN' : d === 0 ? 'SCORES LEVEL' : c.inn === 1 ? (this.bowling ? F.opp.n : ME.n) + ' MADE ' + this.runs : (d > 0 ? 'YOU LEAD BY ' : 'YOU TRAIL BY ') + Math.abs(d);
      bn = { title: 'INNINGS OVER', sub, col: '#ffd23f', cut: 'umpire' }; Sfx.star(); Sfx.cheer(.5, 2.6);
    } else {
      const draw = F.draw = c.inn === 4 && !inngs && this.runs < c.target && this.wk < c.wk;                                                  // time ran out
      F.win = draw ? 0 : Math.sign(d); const m = Math.abs(d), wl = c.wk - this.wk;
      F.how = draw ? 'TIME RAN OUT  ·  ' + (c.target - this.runs) + ' SHORT, ' + wl + (wl === 1 ? ' WICKET' : ' WICKETS') + ' LEFT' : !d ? 'SCORES LEVEL' : inngs ? 'BY AN INNINGS AND ' + m : c.inn === 4 && (d > 0) === !this.bowling ? 'BY ' + wl + (wl === 1 ? ' WICKET' : ' WICKETS') : 'BY ' + m + (m === 1 ? ' RUN' : ' RUNS');
      this.won = F.win === 0 ? false : (d > 0) === !this.bowling; this.react = F.win === 0 ? null : { a: this.won ? 'sad' : 'cheer', at: G.t }; if (F.win === 0) this.inningsBreak = true;
      bn = draw ? { title: 'MATCH DRAWN', sub: F.how, col: '#9fe3ff', cut: 'umpire' } : !d ? { title: 'TIED TEST!', sub: 'SCORES LEVEL', col: '#9fe3ff', cut: 'umpire' } : d > 0 ? { title: 'TEST WON!', sub: 'WON ' + F.how, col: '#ffd23f', cut: this.bowling ? 'bowler' : 'hero', burst: true } : { title: 'DEFEAT', sub: F.opp.n + ' WON ' + F.how, col: '#ff4d5e', cut: this.bowling ? 'hero' : 'bowler', shake: true };
      if (draw) { Sfx.star(); Sfx.cheer(.4, 2.4); } else if (d > 0) { Sfx.win(); Sfx.cheer(.6, 3.5); this.confetti(); this.cheerT = 3; this.fireworks(10); } else if (d) Sfx.lose();
    }
    this.bn = Object.assign({ t: 0, big: true, dur: 9, team: this.fc, img: this.heroImg, mirror: this.bowl.arm === 'L', who: this.cutCast(this.bt[this.si]), vic: F.win !== undefined && F.win !== 0 }, bn);
    this.setPhase('end'); if (F.win === undefined) Test.save(F); else Test.clear();
  }
  after() { const c = this.cfg, F = c.full; return F.win === undefined ? mkTest(F, c.inn + 1) : new TestResult(F); }
  drawIntro() {
    const c = this.cfg, F = c.full, H = G.H, y = H * .30, t = this.pt, up = clamp(t / .34, 0, 1), you = !this.bowling, k = this.ck;
    ctx.fillStyle = `rgba(6,8,30,${.72 * clamp(t / .25, 0, 1)})`; ctx.fillRect(0, 142, 720, H);
    popAt(360, y + 260, .82 + .18 * E.back(up), up * 2, () => {
      panel(50, y, 620, 520, 34); popText(c.title + '  ·  ' + SESSIONS[k.ses][0], 360, y + 50, 30, SESSIONS[k.ses][2], t - .12, { max: 560, gap: .012, dur: .26 });
      dayBar(360, y + 92, 480, F.used / (F.per * 3));
      ctx.globalAlpha = clamp((t - .2) / .25, 0, 1);
      [[ME, true, 190], [c.opp, false, 530]].forEach(([s, me, x]) => {
        badge(x, y + 178, 46, s); T(s.n, x, y + 246, 20, '#fff', 'center', { max: 250 });
        T(F.sc.filter(q => q.you === me).map(q => q.runs + '/' + q.wk).join('  &  ') || 'YET TO BAT', x, y + 280, 24, '#ffd23f', 'center', { max: 260 });
      });
      ctx.globalAlpha = clamp((t - .45) / .25, 0, 1); T('VS', 360, y + 178, 40, '#fff', 'center', { st: '#141033' });
      const l = this.lead;
      T(c.target ? (you ? 'CHASE ' + c.target : 'DEFEND ' + (c.target - 1)) : you ? 'YOU BAT' : 'YOU BOWL', 360, y + 346, 52, '#fff', 'center', { sh: 1 });
      T(c.target ? (you ? 'OR BAT OUT THE OVERS FOR A DRAW' : 'BOWL THEM OUT, OR IT IS A DRAW') : (c.inn < 3 ? '1ST' : '2ND') + ' INNINGS' + (c.inn === 1 ? '' : '  ·  ' + (you ? 'YOU' : 'THEY') + (l > 0 ? ' LEAD BY ' + l : l < 0 ? ' TRAIL BY ' + -l : ' ARE LEVEL')), 360, y + 396, 21, '#9fd0ff', 'center', { it: false, w: 800, max: 560 });
      T(c.overs + ' OVERS  ·  ' + c.wk + ' WICKETS', 360, y + 432, 22, '#5dff9b', 'center', { max: 560 });
      ctx.globalAlpha = 1; startBtn(y + 520, t - .6);
    });
    const b = this.skipBox();
    Btn(b.x, b.y, b.w, b.h, 'SKIP INNINGS', { c: '#3a4278', tc: '#fff', sub: you ? 'SIMULATE MY BATTING' : 'SIMULATE MY BOWLING', fs: 22, sfs: 12, in: clamp((t - .9) / .3, 0, 1), nokb: 1 });
  }
};
class TestBat extends TestMix(FullBat) { }
class TestBowl extends TestMix(FullBowl) { }

/* the three days as a bar: each from dawn to night, filled as far as the match has gone */
function dayBar(x, y, w, u) {
  const dw = w / 3;
  for (let d = 0; d < 3; d++) {
    const x0 = x - w / 2 + d * dw + 3, g = ctx.createLinearGradient(x0, 0, x0 + dw - 6, 0); g.addColorStop(0, '#ffe36b'); g.addColorStop(.5, '#ffb347'); g.addColorStop(.72, '#e0628a'); g.addColorStop(1, '#3b4bb8');
    ctx.fillStyle = 'rgba(255,255,255,.12)'; rr(x0, y - 7, dw - 6, 14, 7); ctx.fill(); ctx.save(); rr(x0, y - 7, dw - 6, 14, 7); ctx.clip(); ctx.fillStyle = g; ctx.fillRect(x0, y - 7, clamp(u * 3 - d, 0, 1) * (dw - 6), 14); ctx.restore();
    T('DAY ' + (d + 1), x0 + (dw - 6) / 2, y + 20, 13, u * 3 >= d && u * 3 < d + 1 ? '#fff' : '#8f9bd8', 'center', { it: false, w: 900 });
  }
  const px = x - w / 2 + u * w; circ(px, y, 11, '#141033'); circ(px, y, 8, '#fff');
}
/* stumps: the night passes over the ground and the sun comes up on the next day */
const STUMPS_T = 3.8;
function drawStumpsCard(m, s, e) {
  const H = G.H, al = clamp(e / .35, 0, 1) * clamp((STUMPS_T - e) / .4, 0, 1), u = E.io(clamp((e - .9) / 2.1, 0, 1)), cy = H * .42, mix = (a, b) => Math.round(lerp(a, b, u));
  ctx.save(); ctx.globalAlpha = al;
  const g = ctx.createLinearGradient(0, 142, 0, H); g.addColorStop(0, `rgb(${mix(8, 74)},${mix(12, 150)},${mix(52, 232)})`); g.addColorStop(1, `rgb(${mix(26, 255)},${mix(30, 206)},${mix(92, 140)})`);
  ctx.fillStyle = g; ctx.fillRect(0, 142, 720, H - 142);
  for (let i = 0; i < 40; i++) { ctx.globalAlpha = al * (1 - u) * (.4 + .6 * Math.abs(Math.sin(i * 3 + G.t * 2))); circ((i * 173) % 720, 160 + (i * 97) % Math.round(H * .4), 1.6 + i % 3 * .7, '#fff'); }
  ctx.globalAlpha = al; ctx.save(); ctx.beginPath(); ctx.rect(0, 142, 720, H - 142); ctx.clip();
  const arc = (p, r, c, halo) => { const a = Math.PI * (1 - p), x = 360 + Math.cos(a) * 300, y = cy + 120 - Math.sin(a) * 250; ctx.globalAlpha = al * .25; circ(x, y, r * 1.7, halo); ctx.globalAlpha = al; circ(x, y, r, c); return [x, y]; };
  if (u < .6) { const q = arc(.5 + u, 40, '#eef2ff', '#9fb8ff'); circ(q[0] + 14, q[1] - 8, 32, `rgb(${mix(10, 74)},${mix(14, 150)},${mix(58, 232)})`); }
  if (u > .3) arc((u - .3) * .7, 48, '#ffe36b', '#ffd23f');
  ctx.restore(); ctx.globalAlpha = al;
  ctx.fillStyle = 'rgba(10,14,46,.8)'; rr(70, cy + 60, 580, 250, 30); ctx.fill();
  popText(u < .5 ? 'STUMPS' : 'DAY ' + (s.from + 2), 360, cy + 128, 72, '#ffd23f', u < .5 ? e - .2 : e - 1.95, { st: '#141033', sw: 8, max: 520 });
  T(u < .5 ? 'END OF DAY ' + (s.from + 1) + '  ·  ' + (s.side || m.batSide).n + ' ' + s.score : s.from === 1 ? 'THE PITCH IS CRACKING: SPIN BITES' : 'A NEW MORNING: PACE SWINGS', 360, cy + 190, 22, '#fff', 'center', { it: false, w: 900, max: 530 });
  dayBar(360, cy + 244, 480, (s.from + 1) / 3);
  ctx.restore();
}

/* the result: both sides' two innings, who won and how, coins */
class TestResult {
  constructor(F) {
    menuBG(this); this.F = F; this.at = G.t; this.defFocus = 0; this.page = 0;
    const sum = (you, k) => F.sc.reduce((a, s) => a + (s.you === you ? s[k] || 0 : 0), 0);
    this.coins = sum(true, 'runs') + sum(true, 'f') * 2 + sum(true, 's') * 4 + sum(false, 'wk') * 8 + sum(false, 'dot') + (F.win > 0 ? 100 + F.dl * 50 : F.win === 0 ? 40 : 15);
    Save.d.coins += this.coins; Save.d.sixes += sum(true, 's'); Save.d.wkts += sum(false, 'wk'); if (F.win > 0) { Save.d.wins++; Daily.add('win'); }
    Fame.add(Fame.forMatch(F.win > 0, sum(true, 'runs'), sum(true, 's'), sum(false, 'wk'))); this.potm = potmOf(F); Test.clear();
  }
  back() { G.go(() => new Menu()); }
  frame() {
    const F = this.F, H = G.H, y = H * .11, t = G.t - this.at - .1, w = F.win, ut = clamp(t / .28, 0, 1), up = E.out(clamp((t - .2) / .38, 0, 1));
    drawMenuBG(this); if (w >= 0) sunburst(360, y + 50, 470, '#ffd23f', .12 * clamp((t - .28) / .4, 0, 1), G.t * .35, 14);
    ctx.globalAlpha = ut; T(w > 0 ? 'TEST WON!' : w < 0 ? 'DEFEAT' : F.draw ? 'MATCH DRAWN' : 'TIED TEST!', 360, y + 44, 80 * lerp(3, 1, E.out(ut)), w > 0 ? '#ffd23f' : w < 0 ? '#ff5d6e' : '#9fe3ff', 'center', { st: '#fff', sw: 5, max: 660 }); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(0, (1 - up) * 80); ctx.globalAlpha = up; panel(50, y + 120, 620, 590, 34);
    T('TEST MATCH  ·  FINISHED ON DAY ' + (Math.floor((F.used - 1) / F.per) + 1), 360, y + 158, 18, '#9fb0ff', 'center', { it: false, w: 800, max: 560 });
    [[ME, true], [F.opp, false]].forEach(([s, me], i) => {
      const ry = y + 256 + i * 168, won = me ? w > 0 : w < 0, L = F.sc.filter(q => q.you === me);
      ctx.fillStyle = won ? 'rgba(255,210,63,.16)' : 'rgba(255,255,255,.06)'; rr(84, ry - 70, 552, 148, 24); ctx.fill(); if (won) { ctx.strokeStyle = 'rgba(255,210,63,.8)'; ctx.lineWidth = 4; ctx.stroke(); }
      badge(150, ry - 12, 42, s); T(s.n, 212, ry - 38, 24, '#fff', 'left', { max: 260 });
      L.forEach((q, j) => { T((j ? '2ND' : '1ST') + ' INNINGS', 212, ry - 2 + j * 34, 14, '#9fb0ff', 'left', { it: false, w: 800 }); T(q.runs + '/' + q.wk, 420, ry - 2 + j * 34, 26, '#fff', 'right'); if (q.sim) T('SIM', 432, ry - 2 + j * 34, 11, '#8f9bd8', 'left', { it: false, w: 800 }); });
      T('' + L.reduce((a, q) => a + q.runs, 0), 612, ry + 4, 60, won ? '#ffd23f' : '#fff', 'right', { sh: 1 });
    });
    T(w === 0 ? F.how : (w > 0 ? 'YOU WON ' : F.opp.n + ' WON ') + F.how, 320, y + 556, 23, w > 0 ? '#5dff9b' : '#fff', 'center', { max: 470 });
    coin(240, y + 620, 22); T('+' + Math.round(this.coins * E.out(clamp((t - 1) / .8, 0, 1))), 276, y + 622, 40, '#ffd23f', 'left', { sh: 1 }); ctx.restore();
    const uh = E.back(clamp((t - .3) / .38, 0, 1));
    if (uh > 0) { groundShadow(590, y + 700, 44 * uh, .3); Puppet.draw('hero', w > 0 ? 'victory' : w < 0 ? 'sad' : 'wait', Math.max(0, t - .7), 588, y + 702, 140 * uh, { az: 80, el: 6, look: null, fem: heroFem(), mirror: !!Save.d.lefty, bat: myBatC() }); }
    if (this.page) {                                         // the scorecard, an innings each at a time
      const p = this.page, two = F.sc.length > 2; if (drawScorecard(Object.assign({}, F, { sc: F.sc.slice(p * 2 - 2, p * 2) }), this.potm, G.t - this.scAt, p === 1 && two ? 'SECOND INNINGS' : null)) { this.page = p === 1 && two ? 2 : 0; this.scAt = G.t; } return;
    }
    const bh = Math.min(H - 150, y + 790), bin = i => stag(t - 1, i, .09, .32);
    if (Btn(600, Math.max(60, y - 50), 200, 60, 'SCORECARD', { c: '#3d8bff', tc: '#fff', fs: 22, in: bin(2) })) { this.page = 1; this.scAt = G.t; }
    if (Btn(360, bh, 520, 110, 'PLAY AGAIN', { in: bin(0), pulse: 1 })) G.go(() => new Toss(newTest(F.per > 4, F.dl, F.opp)));
    if (Btn(360, bh + 112, 300, 80, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(1) })) this.back();
  }
}
