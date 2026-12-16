'use strict';
/* QUICK MATCH: a full match against a rival side. A toss decides who bats first; you bat one innings (swipe, as in
   batting) and bowl the other (cards, aim, needle, as in bowling). Either innings can be skipped, from its start screen
   or the pause menu: it is then played out ball by ball for you, from the two sides' strength. */

/* F: one match = { overs, dl, opp, tod, first: 'bat' | 'bowl' (your first innings), sc: [innings 1, innings 2], win } */
function newFull(ov, dl, opp) { return { overs: ov, dl, opp: opp || pick(TEAMS), tod: opp && opp.sp ? opp.tod || 'night' : pick(['day', 'dusk', 'night']), sc: [], first: null }; }
/* WORLD TOUR: each stage is a full match against that stage's side, at its overs, wickets, strength (d) and time of day */
function newTourFull(i) { const s = STAGES[i]; return { overs: s.overs, wk: s.wk, d: s.d, dl: Math.min(2, Math.round(s.d)), opp: TEAMS[i], tod: s.tod, sc: [], first: null, tour: i }; }
const isTour = F => F.tour !== undefined;
function fullCfg(F, inn) {
  const youBat = (F.first === 'bat') === (inn === 1);
  const tour = isTour(F), car = isCareer(F), stage = tour ? CUPS[F.tour / 3 | 0] + '  ·  MATCH ' + (F.tour % 3 + 1) + '  ·  ' : car ? 'SEASON ' + F.career.s + '  ·  ' + (F.career.fin ? 'FINAL' : 'ROUND ' + (F.career.r + 1)) + '  ·  ' : '';
  return { mode: 'full', full: F, inn, bowl: !youBat, view: youBat ? undefined : Save.d.bview || 'bowler', dl: F.dl, opp: F.opp, overs: F.overs, wk: F.wk || (F.overs >= 5 ? 4 : 3),
    target: inn === 2 ? F.sc[0].runs + 1 : 0, d: tour || car ? F.d : youBat ? [.2, 1, 1.8][F.dl] : [.4, 1, 1.8][F.dl], tod: F.tod,
    title: stage + (inn === 1 ? '1ST INNINGS' : '2ND INNINGS') + (tour ? '' : '  ·  ' + (youBat ? 'YOU BAT' : 'YOU BOWL')) };
}
function mkFull(F, inn) { const c = fullCfg(F, inn); return c.bowl ? new FullBowl(c) : new FullBat(c); }

/* what an innings of a full match adds to a batting or bowling match */
const FullMix = Base => class extends Base {
  hudInfo() {
    const c = this.cfg; if (c.target) return super.hudInfo();
    const left = this.total - this.balls;
    return [this.bowling ? '1ST INNINGS  ·  THEY BAT' : '1ST INNINGS  ·  SET A TOTAL', '#9fd0ff', left + (left === 1 ? ' BALL LEFT' : ' BALLS LEFT')];
  }
  /* an innings ends: record it; after the second one the match is decided */
  finish() {
    if (this.ph === 'end') return;
    const c = this.cfg, F = c.full;
    F.sc[c.inn - 1] = { you: !this.bowling, runs: this.runs, wk: this.wk, balls: this.balls, f: this.st.f, s: this.st.s, dot: this.st.dot || 0, sim: !!this.simmed, card: this.batCard(), bowl: this.bowlCard() };
    if (!this.bowling) Records.innings(this.runs, this.balls, this.batCard(), isCareer(F) ? 'CAREER' : isTour(F) ? 'TOUR' : 'QUICK MATCH');
    this.hit = null; this.viewT = 0; this.paused = false;
    let bn;
    if (c.inn === 1) {
      this.inningsBreak = true; this.react = null; this.won = !this.bowling;
      bn = { title: 'INNINGS OVER', sub: (this.bowling ? 'YOU NEED ' : c.opp.n + ' NEED ') + (this.runs + 1) + ' TO WIN', col: '#ffd23f', cut: 'umpire' };
      Sfx.star(); Sfx.cheer(.5, 2.6);
    } else {
      const chased = this.runs >= c.target, tie = !chased && this.runs === c.target - 1, youWin = chased ? !this.bowling : this.bowling;
      F.win = tie ? 0 : youWin ? 1 : -1;
      this.won = this.bowling ? !chased : chased;               // so that batWon says whether the batting side won
      this.react = { a: chased ? 'sad' : 'cheer', at: G.t };
      const left = this.total - this.balls, m = c.target - 1 - this.runs, wl = c.wk - this.wk;
      const how = chased ? 'BY ' + wl + (wl === 1 ? ' WICKET' : ' WICKETS') + '  ·  ' + left + (left === 1 ? ' BALL' : ' BALLS') + ' LEFT' : 'BY ' + m + (m === 1 ? ' RUN' : ' RUNS');
      bn = tie ? { title: 'TIED!', sub: 'SCORES LEVEL ON ' + this.runs, col: '#9fe3ff', cut: 'umpire' }
        : youWin ? { title: 'VICTORY!', sub: 'WON ' + how, col: '#ffd23f', cut: this.bowling ? 'bowler' : 'hero', burst: true }
        : { title: 'DEFEAT', sub: c.opp.n + ' WON ' + how, col: '#ff4d5e', cut: this.bowling ? 'hero' : 'bowler', shake: true };
      if (youWin) { Sfx.win(); Sfx.cheer(.6, 3.5); this.confetti(); this.cheerT = 3; this.fireworks(10); } else if (!tie) Sfx.lose();
    }
    this.bn = Object.assign({ t: 0, big: true, dur: 9, team: this.fc, img: this.heroImg, mirror: this.bowl.arm === 'L', who: this.cutCast(this.bt[this.si]), vic: c.inn === 2 && F.win !== 0 }, bn);
    this.setPhase('end');
  }
  after() { const c = this.cfg; return c.inn === 1 ? mkFull(c.full, 2) : new FullResult(c.full); }

  /* skip: the rest of this innings is played out for you, ball by ball */
  simRest() {
    const c = this.cfg, str = this.bowling ? clamp(.3 + c.d * .25, .2, .85) : .55;   // rival batters by difficulty; you, a steady batter
    while (this.balls < this.total && this.wk < c.wk && !(c.target && this.runs >= c.target)) {
      const left = this.total - this.balls, need = c.target ? (c.target - this.runs) / left * 6 : 8 + c.d, agg = clamp((need - 6) / 8, 0, 1), b = this.bt[this.si];
      if (Math.random() < .03) { this.fig({ wide: 1 }); this.runs++; continue; }                                  // a wide
      this.balls++; b.b++;
      let q = Math.random();
      if ((q -= .05 + agg * .05 - str * .03) < 0) { this.wk++; this.fig({ wk: 'BOWLED' }, this.balls - 1); this.bcard.push({ n: b.n, num: b.num, r: b.r, b: b.b, o: b.o, how: pick(['BOWLED', 'CAUGHT', 'LBW']) }); this.bt[this.si] = this.nb(this.nbi++); continue; }
      const runs = (q -= .04 + agg * .07 + str * .05) < 0 ? 6 : (q -= .09 + agg * .05 + str * .05) < 0 ? 4 : (q -= .08) < 0 ? 2 : (q -= .3 - agg * .05) < 0 ? 1 : 0;
      this.fig({ runs }, this.balls - 1); this.runs += runs; b.r += runs; if (runs === 6) this.st.s++; if (runs === 4) this.st.f++; if (!runs && this.st.dot !== undefined) this.st.dot++;
      if (runs % 2) this.si ^= 1;
    }
    this.simmed = true; this.ov = []; this.finish();
  }
  skipBox() { return { x: 360, y: G.H * .3 + 664, w: 290, h: 62 }; }   // small and well below START, so it isn't hit by mistake (2026-12-16)
  introTap() {
    const b = this.skipBox();
    if (this.pt > .9 && Input.tap && inBox(Input.tap, b.x, b.y, b.w, b.h)) { Input.tap = null; Sfx.click(); this.simRest(); return true; }
    return false;
  }
  drawIntro() {
    const c = this.cfg, F = c.full, H = G.H, y = H * .30, t = this.pt, up = clamp(t / .34, 0, 1), you = !this.bowling;
    ctx.fillStyle = `rgba(6,8,30,${.72 * clamp(t / .25, 0, 1)})`; ctx.fillRect(0, 142, 720, H);
    popAt(360, y + 260, .82 + .18 * E.back(up), up * 2, () => {
      panel(50, y, 620, 520, 34);
      popText(c.title, 360, y + 52, 32, '#ffd23f', t - .12, { max: 560, gap: .012, dur: .26 });
      const ub = E.out(clamp((t - .2) / .34, 0, 1));
      badge(190 - (1 - ub) * 320, y + 160, 62, ME); badge(530 + (1 - ub) * 320, y + 160, 62, c.opp);
      ctx.globalAlpha = ub; T('VS', 360, y + 160, 54, '#fff', 'center', { st: '#141033' });
      T(ME.n, 190, y + 248, 22, '#fff', 'center', { max: 260 }); T(c.opp.n, 530, y + 248, 22, '#fff', 'center', { max: 260 });
      ctx.globalAlpha = clamp((t - .5) / .25, 0, 1);
      if (c.inn === 1) {
        T(you ? 'SET A TOTAL' : 'THEY BAT FIRST', 360, y + 330, 48, '#fff', 'center', { sh: 1 });
        T(you ? 'THEN BOWL TO DEFEND IT' : 'KEEP IT LOW, THEN CHASE IT', 360, y + 384, 22, '#9fd0ff', 'center', { it: false, w: 800 });
      } else {
        const s = F.sc[0];
        T((you ? c.opp.n : ME.n) + ' MADE ' + s.runs + '/' + s.wk, 360, y + 304, 22, '#c3ccff', 'center', { max: 560 });
        T(you ? 'CHASE ' + c.target : 'DEFEND ' + (c.target - 1), 360, y + 360, 56, '#fff', 'center', { sh: 1 });
      }
      T(c.overs + (c.overs > 1 ? ' OVERS' : ' OVER') + '  ·  ' + c.wk + ' WICKETS', 360, y + 430, 24, '#5dff9b', 'center', { max: 560 });
      ctx.globalAlpha = 1; startBtn(y + 520, t - .6);
    });
    const b = this.skipBox();                                // or let the game play this innings out
    Btn(b.x, b.y, b.w, b.h, 'SKIP INNINGS', { c: '#3a4278', tc: '#fff', sub: (you ? 'SIMULATE MY BATTING' : 'SIMULATE MY BOWLING') + (isTour(F) ? '  ·  1 STAR MAX' : ''), fs: 22, sfs: 12, in: clamp((t - .9) / .3, 0, 1), nokb: 1 });
  }
  drawPause() {
    const H = G.H, y = H * .26, t = G.t - this.pauseAt, up = clamp(t / .28, 0, 1), bin = i => stag(t - .1, i, .06, .28);
    ctx.fillStyle = `rgba(6,8,30,${.8 * up})`; ctx.fillRect(0, 0, 720, H);
    popAt(360, y + 280, .8 + .2 * E.back(up), up * 2, () => { panel(90, y, 540, 560, 34); popText('PAUSED', 360, y + 66, 54, '#fff', t - .06, { sh: 1, gap: .03 }); });
    if (Btn(360, y + 170, 400, 96, 'RESUME', { in: bin(0) })) this.paused = false;
    if (Btn(360, y + 290, 400, 96, 'SKIP INNINGS', { c: '#3d8bff', tc: '#fff', sub: 'PLAY OUT THE REST FOR ME', fs: 34, sfs: 13, in: bin(1) })) { this.paused = false; this.simRest(); }
    if (Btn(360, y + 410, 400, 96, 'QUIT', { c: '#ff5d6e', tc: '#fff', in: bin(2) })) G.go(() => isCareer(this.cfg.full) ? new Career() : isTour(this.cfg.full) ? new Tour() : new Menu());
    if (Btn(360, y + 506, 300, 60, 'SOUND: ' + (Save.d.sound ? 'ON' : 'OFF'), { c: '#8a6bff', tc: '#fff', fs: 24, in: bin(3) })) { Save.d.sound ^= 1; Save.save(); Sfx.mute(!Save.d.sound); }
  }
};
class FullBat extends FullMix(Match) { }
class FullBowl extends FullMix(BowlMatch) { }

/* the toss: call it; the winner chooses to bat or bowl */
class Toss {
  constructor(F) { menuBG(this); this.F = F; this.at = G.t; this.st = 'call'; this.defFocus = 1; }
  back() { G.go(() => isCareer(this.F) ? new Career() : isTour(this.F) ? new Tour() : new Quick('full')); }
  start() { Save.d.fullSeen = 1; Save.save(); const F = this.F; G.go(() => F.test ? mkTest(F, 1) : mkFull(F, 1)); }
  frame() {
    const H = G.H, t = G.t - this.at - .1, F = this.F, y = Math.max(240, H * .26), up = E.out(clamp(t / .4, 0, 1));
    drawMenuBG(this); if (backBtn()) this.back(); header('THE TOSS');
    if (isTour(F)) T(CUPS[F.tour / 3 | 0] + '  ·  MATCH ' + (F.tour % 3 + 1), 360, y - 92, 22, '#ffd23f', 'center', { max: 600 });
    if (F.test) T('TEST MATCH  ·  3 DAYS  ·  2 INNINGS EACH', 360, y - 92, 22, '#ffd23f', 'center', { max: 600 });
    if (isCareer(F)) T('SEASON ' + F.career.s + '  ·  ' + (F.career.fin ? 'THE FINAL' : 'ROUND ' + (F.career.r + 1) + ' OF 5'), 360, y - 92, 22, '#ffd23f', 'center', { max: 600 });
    ctx.globalAlpha = up; badge(170, y, 50, ME); badge(550, y, 50, F.opp); T('VS', 360, y, 44, '#fff', 'center', { st: '#141033' });
    T(ME.n, 170, y + 78, 20, '#fff', 'center', { max: 250 }); T(F.opp.n, 550, y + 78, 20, '#fff', 'center', { max: 250 }); ctx.globalAlpha = 1;
    // the coin spins up and lands on the result face
    let cy = y + 300, ang = 0;
    if (this.st === 'flip') {
      const u = clamp((G.t - this.ft) / 1.6, 0, 1); cy -= Math.sin(u * Math.PI) * 230; ang = E.out(u) * 8 * TAU;
      if (u >= 1) { this.st = 'done'; this.doneAt = G.t; Sfx.star(); buzz(20); }
    }
    const sc = Math.max(.08, Math.abs(Math.cos(ang))), face = !this.res ? 'H' : Math.cos(ang) >= 0 ? this.res : this.res === 'H' ? 'T' : 'H';
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(360, y + 380, 60 * (1 - (y + 300 - cy) / 400), 12, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(360, cy); ctx.scale(1, sc);
    circ(0, 0, 76, '#a06a00'); circ(0, 0, 70, '#ffc21a'); circ(0, 0, 58, '#ffd84a'); T(face, 0, 4, 66, '#a06a00');
    ctx.restore();
    if (this.st === 'call') {
      ctx.globalAlpha = up; T('CALL IT', 360, y + 450, 30, '#fff'); ctx.globalAlpha = 1;
      [['H', 'HEADS'], ['T', 'TAILS']].forEach((c, i) => {
        if (Btn(225 + i * 270, y + 540, 240, 100, c[1], { c: i ? '#3d8bff' : '#ffc21a', tc: i ? '#fff' : '#1b1440', fs: 36, in: stag(t - .2, i, .08, .3) })) {
          this.call = c[0]; this.res = Math.random() < .5 ? 'H' : 'T'; this.st = 'flip'; this.ft = G.t; Sfx.click();
        }
      });
    } else if (this.st === 'done') {
      const u = clamp((G.t - this.doneAt) / .3, 0, 1), won = this.call === this.res, bin = i => clamp((G.t - this.doneAt - .25 - i * .08) / .3, 0, 1);
      ctx.globalAlpha = u; T(this.res === 'H' ? 'HEADS!' : 'TAILS!', 360, y + 440, 30, '#ffd23f');
      if (won) {
        popText('YOU WON THE TOSS', 360, y + 494, 40, '#5dff9b', G.t - this.doneAt, { sh: 1, gap: .02 }); ctx.globalAlpha = 1;
        if (Btn(225, y + 600, 240, 100, 'BAT FIRST', { c: '#3d8bff', tc: '#fff', fs: 30, in: bin(0) })) { F.first = 'bat'; this.start(); }
        if (Btn(495, y + 600, 240, 100, 'BOWL FIRST', { c: '#19c37d', tc: '#fff', fs: 30, in: bin(1) })) { F.first = 'bowl'; this.start(); }
      } else {
        this.opc = this.opc || (Math.random() < .5 ? 'bat' : 'bowl');
        T(F.opp.n + ' WON THE TOSS', 360, y + 494, 32, '#ff8fb0', 'center', { max: 600 });
        T('THEY CHOSE TO ' + (this.opc === 'bat' ? 'BAT' : 'BOWL') + ' FIRST', 360, y + 540, 22, '#fff', 'center', { it: false, w: 800 }); ctx.globalAlpha = 1;
        if (Btn(360, y + 640, 380, 100, 'PLAY', { fs: 44, in: bin(0), pulse: 1 })) { F.first = this.opc === 'bat' ? 'bowl' : 'bat'; this.start(); }
      }
      ctx.globalAlpha = 1;
    }
  }
}

/* the result of a full match: both innings, who won and by how much, coins */
class FullResult {
  constructor(F) {
    menuBG(this); this.F = F; this.at = G.t; this.defFocus = 0;
    const you = F.sc.find(s => s.you) || {}, opp = F.sc.find(s => !s.you) || {};
    const bonus = F.win > 0 ? 40 + (isTour(F) ? F.tour * 12 : F.dl * 25) : F.win === 0 ? 15 : 0;
    this.coins = (you.runs || 0) + (you.f || 0) * 2 + (you.s || 0) * 4 + (opp.wk || 0) * 8 + (opp.dot || 0) + bonus;
    this.stars = 0; this.sn = 0;
    if (isTour(F) && F.win > 0) {                            // stars: the win; losing one wicket or none; a big win (chasing with balls to spare, or defending by a margin)
      this.stars = 1;
      if (!you.sim && !opp.sim) {
        if (you.wk <= 1) this.stars++;
        const first = F.sc[0].you, big = first ? you.runs - opp.runs >= Math.max(5, Math.ceil(you.runs * .15)) : F.overs * 6 - you.balls >= Math.ceil(F.overs * 6 * .15);
        if (big) this.stars++;
      }
      if (this.stars > (Save.d.stars[F.tour] || 0)) Save.d.stars[F.tour] = this.stars;
    }
    Save.d.coins += this.coins; Save.d.sixes += you.s || 0; Save.d.wkts += opp.wk || 0;
    if (F.win > 0) { Save.d.wins++; Daily.add('win'); }
    Fame.add(Fame.forMatch(F.win > 0, you.runs, you.s, opp.wk));
    if (isCareer(F)) this.cr = Career.record(F, this);       // the season table, and the coins for a career match
    this.potm = potmOf(F);
    Save.save();
  }
  back() { G.go(() => isCareer(this.F) ? new Career() : isTour(this.F) ? new Tour() : new Menu()); }
  frame() {
    const F = this.F, H = G.H, y = H * .11, t = G.t - this.at - .1, w = F.win, a = F.sc[0], b = F.sc[1];
    drawMenuBG(this);
    const ut = clamp(t / .28, 0, 1), title = w > 0 ? 'VICTORY!' : w < 0 ? 'DEFEAT' : "IT'S A TIE!";
    if (t > .28 && w >= 0) sunburst(360, y + 50, 470, '#ffd23f', .12 * clamp((t - .28) / .4, 0, 1), G.t * .35, 14);
    ctx.globalAlpha = ut; T(title, 360, y + 50, 88 * lerp(3, 1, E.out(ut)), w > 0 ? '#ffd23f' : w < 0 ? '#ff5d6e' : '#9fe3ff', 'center', { st: '#fff', sw: 5, max: 660 }); ctx.globalAlpha = 1;
    if (isTour(F)) for (let k = 0; k < 3; k++) {             // tour stars land one by one
      const on = k < this.stars, at = .7 + k * .3, u = clamp((t - at) / .3, 0, 1), sx = 290 + k * 70, sy = y + 112 - (k === 1 ? 8 : 0);
      if (on && t >= at && this.sn <= k) { this.sn = k + 1; Sfx.star(); }
      star(sx, sy, 26, 'rgba(255,255,255,.14)');
      if (on && u > 0) { ctx.save(); ctx.translate(sx, sy); ctx.rotate((1 - E.out(u)) * -1.2); star(0, 0, 26 * E.elastic(u), '#ffd23f', '#a06a00'); ctx.restore(); }
    }
    const up = E.out(clamp((t - .2) / .38, 0, 1));
    ctx.save(); ctx.translate(0, (1 - up) * 80); ctx.globalAlpha = up;
    panel(50, y + 140, 620, 560, 34);
    [a, b].forEach((s, i) => {                                // one row per innings; the winner's row is lit
      const ry = y + 240 + i * 170, side = s.you ? ME : F.opp, won = (s.you && w > 0) || (!s.you && w < 0), ur = E.out(stag(t - .5, i, .16, .36));
      ctx.save(); ctx.globalAlpha = up * ur; ctx.translate((i ? 1 : -1) * (1 - ur) * 120, 0);
      ctx.fillStyle = won ? 'rgba(255,210,63,.16)' : 'rgba(255,255,255,.06)'; rr(84, ry - 66, 552, 132, 24); ctx.fill();
      if (won) { ctx.strokeStyle = `rgba(255,210,63,${.6 + Math.sin(G.t * 5) * .3})`; ctx.lineWidth = 4; ctx.stroke(); }
      badge(152, ry, 44, side);
      T(side.n, 216, ry - 22, 24, '#fff', 'left', { max: 250 });
      T((i ? 'CHASED' : 'BATTED FIRST') + '  ·  ' + ovsOf(s.balls) + ' OV' + (s.sim ? '  ·  SIMULATED' : ''), 216, ry + 16, 14, '#9fb0ff', 'left', { it: false, w: 800, max: 300 });
      T(Math.round(s.runs * E.out(stag(t - .6, i, .16, .6))) + '/' + s.wk, 610, ry - 2, 58, won ? '#ffd23f' : '#fff', 'right', { sh: 1 });
      ctx.restore();
    });
    const left = F.overs * 6 - b.balls, wl = (F.overs >= 5 ? 4 : 3) - b.wk, m = a.runs - b.runs;
    const by = w === 0 ? 'SCORES LEVEL' : (w > 0 ? 'YOU WON ' : F.opp.n + ' WON ') + (b.runs > a.runs ? 'BY ' + wl + (wl === 1 ? ' WICKET' : ' WICKETS') + ' (' + left + (left === 1 ? ' BALL' : ' BALLS') + ' LEFT)' : 'BY ' + m + (m === 1 ? ' RUN' : ' RUNS'));
    ctx.globalAlpha = up * clamp((t - 1.1) / .3, 0, 1);
    T(by, 300, y + 580, 22, w > 0 ? '#5dff9b' : '#fff', 'center', { max: 420 });
    coin(230, y + 640, 22); T('+' + Math.round(this.coins * E.out(clamp((t - 1.2) / .8, 0, 1))), 266, y + 642, 40, '#ffd23f', 'left', { sh: 1 });
    ctx.restore();
    const uh = E.back(clamp((t - .3) / .38, 0, 1));             // your batsman bounds in: the victory jump, or his head goes down
    if (uh > 0) {
      const L = EMOTES.hero.sad, clip = w > 0 ? 'victory' : w < 0 ? L[F.dl % L.length] : 'wait';
      groundShadow(586, y + 694, 46 * uh, .3);
      Puppet.draw('hero', clip, Math.max(0, t - .7), 582, y + 696, 150 * uh, { az: 80, el: 6, look: null, fem: heroFem(), mirror: !!Save.d.lefty, bat: myBatC() });
    }
    const bh = Math.min(H - 150, y + 790), bin = i => stag(t - 1.2, i, .09, .32);
    if (Btn(600, Math.max(60, y - 50), 200, 60, 'SCORECARD', { c: '#3d8bff', tc: '#fff', fs: 22, in: bin(3) })) { this.sc = true; this.scAt = G.t; }
    if (this.sc) { if (drawScorecard(this.F, this.potm, G.t - this.scAt)) this.sc = false; return; }
    if (isCareer(F)) {                                       // career: back to the season table
      if (Btn(360, bh, 520, 110, 'CONTINUE SEASON', { in: bin(0), pulse: 1 })) G.go(() => new Career());
      if (Btn(360, bh + 112, 300, 80, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(1) })) G.go(() => new Menu());
    } else if (isTour(F)) {                                         // tour: on to the next match, or play this one again
      const next = F.win > 0 && F.tour < 11;
      if (Btn(360, bh, 520, 110, next ? 'NEXT MATCH' : 'PLAY AGAIN', { in: bin(0), pulse: 1 })) G.go(() => new Toss(newTourFull(next ? F.tour + 1 : F.tour)));
      if (next && Btn(222, bh + 112, 244, 80, 'REPLAY', { c: '#3d8bff', tc: '#fff', fs: 28, in: bin(1) })) G.go(() => new Toss(newTourFull(F.tour)));
      if (Btn(next ? 498 : 360, bh + 112, next ? 244 : 300, 80, 'TOUR', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(2) })) this.back();
    } else {
      if (Btn(360, bh, 520, 110, 'PLAY AGAIN', { in: bin(0), pulse: 1 })) G.go(() => new Toss(newFull(F.overs, F.dl)));
      if (Btn(360, bh + 112, 300, 80, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(1) })) this.back();
    }
  }
}
