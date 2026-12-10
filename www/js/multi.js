'use strict';
/* Multiplayer, with no server:
     1. 2 PLAYERS on one device (DuelMatch): one bats while the other bowls, then they swap. The bowler uses the
        bowling controls at the bottom of the screen; the batter swipes above them.
     2. CHALLENGE A FRIEND (ChallengeMatch): a batting innings whose bowling comes from a seed. The score and the seed
        pack into a short code; a friend who enters it faces exactly the same bowlers, fields and deliveries and has
        to beat the score.
   Scenes: Multi (menu), DuelSetup, DuelResult, ChallengeSetup, ChallengeResult, CodeEntry. */

const ovsOf = b => Math.floor(b / 6) + '.' + b % 6;

/* pause panel shared by the multiplayer matches (their restart and quit go to different places) */
function mpPause(m, restart, quit) {
  const H = G.H, y = H * .26, t = G.t - m.pauseAt, up = clamp(t / .28, 0, 1), bin = i => stag(t - .1, i, .06, .28);
  ctx.fillStyle = `rgba(6,8,30,${.8 * up})`; ctx.fillRect(0, 0, 720, H);
  popAt(360, y + 280, .8 + .2 * E.back(up), up * 2, () => { panel(90, y, 540, 560, 34); popText('PAUSED', 360, y + 66, 54, '#fff', t - .06, { sh: 1, gap: .03 }); });
  if (Btn(360, y + 170, 400, 96, 'RESUME', { in: bin(0) })) m.paused = false;
  if (Btn(360, y + 290, 400, 96, 'RESTART', { c: '#3d8bff', tc: '#fff', in: bin(1) })) G.go(restart);
  if (Btn(360, y + 410, 400, 96, 'QUIT', { c: '#ff5d6e', tc: '#fff', in: bin(2) })) G.go(quit);
  if (Btn(360, y + 506, 300, 60, 'SOUND: ' + (Save.d.sound ? 'ON' : 'OFF'), { c: '#8a6bff', tc: '#fff', fs: 24, in: bin(3) })) { Save.d.sound ^= 1; Save.save(); Sfx.mute(!Save.d.sound); }
}

/* =====================================================================================================
   1. Same-device duel
   ===================================================================================================== */
const DUEL_P = [
  { n: 'PLAYER 1', s: 'P1', c1: ME.c1, c2: ME.c2, hero: 1 },          // Storm XI blue: the hero as rendered
  { n: 'PLAYER 2', s: 'P2', c1: '#ff4f79', c2: '#3d0f24' }
];
/* D: one duel = { overs, first: who bats first (0 | 1), tod, sc: [innings 1, innings 2], win } */
function newDuel(overs, first) { return { overs, first: first || 0, tod: pick(['day', 'dusk', 'night']), sc: [] }; }
function duelCfg(D, inn) {
  return { mode: 'duel', bowl: true, view: 'batter', duel: D, inn, bat: inn === 1 ? D.first : 1 - D.first, opp: DUEL_P[1], overs: D.overs, wk: 3,
    target: inn === 2 ? D.sc[0].runs + 1 : 0, d: 1, tod: D.tod, title: '2 PLAYERS  ·  INNINGS ' + inn };
}

class DuelMatch extends BowlMatch {
  constructor(cfg) { super(cfg); this.batI = BATS[0]; }     // the same plain bat for both players
  get cam() { return 0; }                                   // always the batter's view (two players share the screen)
  get bowlCam() { return false; }
  get humanBat() { return true; }
  get canView() { return false; }
  setView() { }
  get emoWho() { return 'batter'; }
  get batP() { return DUEL_P[this.cfg.bat]; }
  get fldP() { return DUEL_P[1 - this.cfg.bat]; }
  get fc() { return this.fldP.c1; }
  get bc() { return this.batP.hero ? undefined : this.batP.c1; }
  get batSide() { return this.batP; }
  get heroImg() { return this.batP.hero ? Art.img.hero : Art.heroTeam(this.batP.c1); }
  get batWon() { return !!this._bw; }
  nb(i) { return { n: (this.cfg.bat ? RIVALS : NAMES)[i % 11], r: 0, b: 0, look: lookOf(i, this.cfg.bat ? 5 : 0), e: i, lh: this.cfg.bat ? i % 3 === 1 : i === 0 ? !!Save.d.lefty : i % 4 === 2, num: (this.cfg.bat ? RIVAL_JERSEY : JERSEY)[i % 11], fem: heroFem() }; }
  win() { return { pf: 45, gd: 100, ok: 180 }; }            // a human batter's timing windows (batting mode on medium)
  tutDone() { return 1; }                                   // the hand-over panel explains both roles
  aiPlan() { return { leave: 1, human: 1, th: 0, agg: 0, fooled: 0 }; }   // nobody swings for the batter
  choose(i) { const n = this.toasts.length; super.choose(i); for (let k = n; k < this.toasts.length; k++) this.toasts[k].col = this.fc; }
  hudInfo() {
    const c = this.cfg, left = this.total - this.balls;
    return c.inn === 1 ? [this.batP.n + ' BATS  ·  INNINGS 1 OF 2', '#9fe3ff', left + (left === 1 ? ' BALL LEFT' : ' BALLS LEFT')]
      : [this.batP.n + ' NEEDS  ·  TARGET ' + c.target, '#ffd23f', Math.max(0, c.target - this.runs) + ' OFF ' + left];
  }

  /* ---------- input: bowler below, batter above ---------- */
  input(LB) {
    const H = G.H;
    if (this.ph === 'meter' && Input.press && Input.press.y < H - 330) Input.press = null;   // only a touch on the bowler's part of the screen stops the needle
    super.input(LB);
    const s = Input.swipe;
    if (s && this.ph === 'flight' && !this.swung && this.bT > .1) this.swing(s);
  }

  /* ---------- results, worded for both players ---------- */
  present(o, reg) {
    const dl = this.dl, cd = dl ? dl.cd : {}, r = o.runs || 0, nbs = o.nb ? 'OFF A NO BALL  ·  FREE HIT NEXT' : '';
    if (o.wide) { Sfx.cheer(.14, 1); return { title: 'WIDE', sub: '+1 RUN' + (this.freeHit ? '  ·  STILL A FREE HIT' : ''), col: '#9fe3ff', dur: 1.5, big: true, cut: 'umpire', sign: 'WD' }; }
    if (o.wk) {
      Sfx.cheer(.6, 3); buzz(100); this.cheerT = 2; this.shake = 12;
      return { title: this.wkRow >= 3 ? 'HAT-TRICK!' : 'OUT!', sub: o.wk === 'CAUGHT' ? 'CAUGHT AT ' + reg : o.wk === 'BOWLED' ? 'BOWLED BY THE ' + (cd.full || cd.n || 'BALL') : 'CAUGHT BEHIND', col: '#ff4d5e', dur: 2.1, big: true, cut: 'bowler', shake: true };
    }
    if (o.saved) { Sfx.cheer(.3, 1.6); return { title: 'NOT OUT!', sub: (o.saved === 'BOWLED' ? 'BOWLED' : 'CAUGHT') + ' OFF A ' + (o.nb ? 'NO BALL' : 'FREE HIT'), col: '#ff9d3d', dur: 1.8, big: true, cut: 'umpire', sign: o.nb ? 'NB' : 'FH' }; }
    if (o.six) { Sfx.cheer(.62, 3.2); buzz(60); this.cheerT = 2; this.confetti(); this.fireworks(6); return { title: 'SIX!', col: '#ffd23f', sub: nbs || pick(['INTO THE CROWD!', 'MASSIVE HIT!', 'OVER ' + reg + '!']), dur: 1.9, big: true, cut: 'hero', img: this.heroImg, burst: true }; }
    if (o.four) { Sfx.cheer(.42, 2.4); this.cheerT = 1.2; return { title: 'FOUR!', col: '#5dff9b', sub: nbs || pick(['THROUGH ' + reg + '!', 'RACES AWAY!', 'FINDS THE GAP!']), dur: 1.55, big: true, cut: 'umpire', sign: '4' }; }
    if (o.nb) { Sfx.cheer(.2, 1.2); return { title: 'NO BALL', sub: '+' + (r + 1) + (r ? ' RUNS' : ' RUN') + '  ·  FREE HIT NEXT', col: '#ff9d3d', dur: 1.7, big: true, cut: 'umpire', sign: 'NB' }; }
    if (r > 0) { Sfx.cheer(.12, 1); return { title: r + (r > 1 ? ' RUNS' : ' RUN'), col: '#ffffff', dur: .85 }; }
    this.st.dot++; Sfx.cheer(.18, 1);
    return { title: 'DOT BALL', col: '#c9d1f0', dur: 1, sub: this.tfb && this.tfb.q === 'miss' ? 'BEATEN!' : !this.swung ? 'NO SHOT' : this.hit ? 'STRAIGHT TO THE FIELDER' : '' };
  }
  nextBall() {
    super.nextBall();
    for (const q of this.toasts) if (q.title === 'FREE HIT') q.sub = 'THE BATTER CANNOT BE OUT THIS BALL';
  }
  finish() {                                                 // an innings ends: record it; the second one decides the duel
    const c = this.cfg, D = c.duel, left = this.total - this.balls;
    D.sc[c.inn - 1] = { p: c.bat, runs: this.runs, wk: this.wk, balls: this.balls };
    this.hit = null; this.viewT = 0; this.won = true;
    let bn;
    if (c.inn === 1) {
      this._bw = this.wk < c.wk; this.react = null;
      bn = { title: 'INNINGS OVER', sub: this.fldP.n + ' NEEDS ' + (this.runs + 1) + ' TO WIN', col: '#ffd23f', cut: 'umpire' };
      Sfx.star(); Sfx.cheer(.5, 2.6);
    } else {
      const chased = this.runs >= c.target, tie = !chased && this.runs === c.target - 1, m = c.target - 1 - this.runs;
      D.win = tie ? -1 : chased ? c.bat : 1 - c.bat; this._bw = chased;
      this.react = { a: chased ? 'sad' : 'cheer', at: G.t };
      bn = tie ? { title: 'TIED!', sub: 'SCORES LEVEL ON ' + this.runs, col: '#9fe3ff', cut: 'umpire' }
        : { title: DUEL_P[D.win].n + ' WINS!', sub: chased ? 'CHASED DOWN WITH ' + left + (left === 1 ? ' BALL LEFT' : ' BALLS LEFT') : 'DEFENDED BY ' + m + (m === 1 ? ' RUN' : ' RUNS'), col: '#ffd23f', cut: chased ? 'hero' : 'bowler', burst: true };
      Sfx.win(); Sfx.cheer(.6, 3.5); this.confetti(); this.cheerT = 3; this.fireworks(10);
    }
    this.bn = Object.assign({ t: 0, big: true, dur: 9, team: this.fc, img: this.heroImg, mirror: this.bowl.arm === 'L', who: this.cutCast(this.bt[this.si]), vic: c.inn !== 1 }, bn);
    this.setPhase('end');
  }
  after() { const c = this.cfg; return c.inn === 1 ? new DuelMatch(duelCfg(c.duel, 2)) : new DuelResult(c.duel); }

  /* ---------- drawing ---------- */
  drawPick(H) { const c = ME.c1; ME.c1 = this.fc; try { super.drawPick(H); } finally { ME.c1 = c; } }   // the bowlers on the cards wear the fielding player's kit
  controls(LB, H) {
    if (this.tfb && this.lock && this.lock.t < 1.3) this.lock.t = 1.3;   // the batter has swung: clear the needle away for the timing read-out
    super.controls(LB, H);                                   // cards, BOWL button, needle, bowler choice
    const ph = this.ph; if (ph === 'pick') return;
    drawTiming(this, H - 268);
    if (G.kb) T('BATTER: ARROWS / WASD = HIT', 24, 520, 13, '#fff', 'left', { it: false, w: 800, st: '#141033', sw: 4 });
    if (ph === 'aim') { badge(92, LB.y - 8, 36, this.fldP); T('BOWLS', 92, LB.y + 44, 15, '#fff', 'center', { it: false, w: 900, st: '#141033', sw: 4 }); }
  }
  drawIntro() {                                              // hand-over panel: who bats, who bowls, and the target in the second innings
    const c = this.cfg, D = c.duel, H = G.H, y = Math.max(160, H * .2), t = this.pt, up = clamp(t / .34, 0, 1), b = this.batP, f = this.fldP;
    ctx.fillStyle = `rgba(6,8,30,${.8 * clamp(t / .25, 0, 1)})`; ctx.fillRect(0, 142, 720, H);
    popAt(360, y + 330, .82 + .18 * E.back(up), up * 2, () => {
      panel(50, y, 620, 660, 34);
      popText('INNINGS ' + c.inn + ' OF 2', 360, y + 52, 34, '#ffd23f', t - .12, { gap: .012, dur: .26 });
      ctx.globalAlpha = clamp((t - .3) / .25, 0, 1);
      if (c.inn === 1) {
        T(c.overs + (c.overs > 1 ? ' OVERS' : ' OVER') + ' EACH  ·  ' + c.wk + ' WICKETS', 360, y + 112, 28, '#fff');
        T('HIGHEST SCORE WINS', 360, y + 152, 19, '#9fb0ff', 'center', { it: false, w: 800 });
      } else {
        const s = D.sc[0];
        T(DUEL_P[s.p].n + ' MADE ' + s.runs + '/' + s.wk, 360, y + 104, 23, '#c3ccff');
        T(b.n + ' NEEDS ' + c.target + ' TO WIN', 360, y + 150, 38, '#fff', 'center', { sh: 1, max: 570 });
      }
      const ub = E.out(clamp((t - .35) / .34, 0, 1));           // the two roles slide in from the sides
      [[b, 'BATS', '#5dff9b', ['SWIPE TO HIT THE BALL', 'CLEAN HITS CHARGE THE STORM BAR', 'STORM OVER: PERFECT = SIX'], -1], [f, 'BOWLS', '#ffb347', ['PICK A BALL AND AIM IT', 'STOP THE NEEDLE IN THE GREEN'], 1]].forEach(r => {
        const x = 360 + r[4] * 150 + r[4] * (1 - ub) * 330;
        ctx.globalAlpha = ub;
        ctx.fillStyle = 'rgba(255,255,255,.07)'; rr(x - 140, y + 196, 280, 290, 22); ctx.fill();
        badge(x, y + 262, 46, r[0]);
        T(r[0].n, x, y + 336, 22, '#fff');
        T(r[1], x, y + 380, 40, r[2], 'center', { st: '#141033', sw: 6 });
        r[3].forEach((s, i) => T(s, x, y + 428 + i * 24, 14, '#c3ccff', 'center', { it: false, w: 800, max: 262 }));
      });
      ctx.globalAlpha = clamp((t - .8) / .25, 0, 1);
      T('BOWLER USES THE BOTTOM OF THE SCREEN  ·  BATTER SWIPES ABOVE IT', 360, y + 528, 15, '#9fd0ff', 'center', { it: false, w: 800, max: 580 });
      if (G.kb) T('KEYS    BOWLER: ARROWS, 1-4, SPACE      BATTER: ARROWS / WASD', 360, y + 556, 14, '#9fd0ff', 'center', { it: false, w: 800, max: 590 });
      ctx.globalAlpha = clamp((t - 1) / .3, 0, 1) * (.6 + Math.sin(G.t * 5) * .4); T('TAP TO START', 360, y + 610, 30, '#fff'); ctx.globalAlpha = 1;
    });
  }
  drawPause() { const D = this.cfg.duel; mpPause(this, () => new DuelMatch(duelCfg(newDuel(D.overs, D.first), 1)), () => new Multi()); }
}

class DuelSetup {
  constructor() { menuBG(this); this.ov = 1; this.defFocus = 4; this.at = G.t; }
  back() { G.go(() => new Multi()); }
  frame() {
    const H = G.H, y = H * .22, t = G.t - this.at - .1, up = clamp(t / .32, 0, 1);
    drawMenuBG(this); if (backBtn()) this.back(); header('2 PLAYERS');
    ctx.globalAlpha = up; T('ONE BATS WHILE THE OTHER BOWLS  ·  THEN YOU SWAP', 360, y - 44, 19, '#5dff9b', 'center', { it: false, w: 800, max: 640 }); ctx.globalAlpha = 1;
    popAt(360, y + 320, .84 + .16 * E.back(up), up * 2, () => {
      panel(50, y, 620, 640, 34);
      T('OVERS EACH', 360, y + 58, 28, '#9fb0ff');
      const ub = E.out(clamp((t - .3) / .35, 0, 1)); ctx.globalAlpha = ub;
      [[DUEL_P[0], 'BATS FIRST', -1], [DUEL_P[1], 'BOWLS FIRST', 1]].forEach(r => {
        const x = 360 + r[2] * 150 + r[2] * (1 - ub) * 200;
        ctx.fillStyle = 'rgba(255,255,255,.07)'; rr(x - 136, y + 220, 272, 200, 22); ctx.fill();
        badge(x, y + 282, 44, r[0]); T(r[0].n, x, y + 352, 22, '#fff'); T(r[1], x, y + 386, 18, r[2] < 0 ? '#5dff9b' : '#ffb347', 'center', { it: false, w: 900 });
      });
      T('VS', 360, y + 300, 34, '#fff', 'center', { st: '#141033' });
      T('3 WICKETS EACH  ·  HIGHEST SCORE WINS', 360, y + 452, 18, '#c3ccff', 'center', { it: false, w: 800 });
    });
    [1, 2, 3].forEach((o, i) => { if (Btn(180 + i * 180, y + 136, 160, 96, '' + o, { c: this.ov === i ? '#ffc21a' : '#4a5296', tc: this.ov === i ? '#1b1440' : '#fff', fs: 50, in: stag(t - .15, i, .06, .28), pulse: this.ov === i })) this.ov = i; });
    if (Btn(360, y + 548, 460, 120, 'START', { fs: 58, in: stag(t - .5, 0, 0, .32), pulse: 1 })) { const ov = this.ov + 1; G.go(() => new DuelMatch(duelCfg(newDuel(ov, 0), 1))); }
  }
}

class DuelResult {
  constructor(D) { menuBG(this); this.D = D; this.at = G.t; this.defFocus = 0; }
  back() { G.go(() => new Multi()); }
  frame() {
    const D = this.D, H = G.H, y = H * .12, t = G.t - this.at - .1, w = D.win, a = D.sc[0], b = D.sc[1];
    drawMenuBG(this);
    const ut = clamp(t / .28, 0, 1), title = w < 0 ? "IT'S A TIE!" : DUEL_P[w].n + ' WINS!';
    if (t > .28) sunburst(360, y + 50, 470, w < 0 ? '#9fe3ff' : DUEL_P[w].c1, .14 * clamp((t - .28) / .4, 0, 1), G.t * .35, 14);
    ctx.globalAlpha = ut; T(title, 360, y + 50, 84 * lerp(3, 1, E.out(ut)), '#ffd23f', 'center', { st: '#fff', sw: 5, max: 660 }); ctx.globalAlpha = 1;
    const up = E.out(clamp((t - .2) / .38, 0, 1));
    ctx.save(); ctx.translate(0, (1 - up) * 80); ctx.globalAlpha = up;
    panel(50, y + 140, 620, 520, 34);
    [a, b].forEach((s, i) => {                                // one row per innings; the winner's row is lit
      const ry = y + 240 + i * 170, pl = DUEL_P[s.p], won = s.p === w, ur = E.out(stag(t - .5, i, .16, .36));
      ctx.save(); ctx.globalAlpha = up * ur; ctx.translate((i ? 1 : -1) * (1 - ur) * 120, 0);
      ctx.fillStyle = won ? 'rgba(255,210,63,.16)' : 'rgba(255,255,255,.06)'; rr(84, ry - 66, 552, 132, 24); ctx.fill();
      if (won) { ctx.strokeStyle = `rgba(255,210,63,${.6 + Math.sin(G.t * 5) * .3})`; ctx.lineWidth = 4; ctx.stroke(); }
      badge(152, ry, 44, pl);
      T(pl.n, 216, ry - 22, 24, '#fff', 'left'); T((i ? 'CHASED' : 'BATTED FIRST') + '  ·  ' + ovsOf(s.balls) + ' OVERS', 216, ry + 16, 15, '#9fb0ff', 'left', { it: false, w: 800 });
      T(Math.round(s.runs * E.out(stag(t - .6, i, .16, .6))) + '/' + s.wk, 610, ry - 2, 62, won ? '#ffd23f' : '#fff', 'right', { sh: 1 });
      if (won && ur >= 1) star(600, ry - 54, 17 * E.back(clamp((t - 1.2) / .3, 0, 1)), '#ffd23f', '#a06a00');
      ctx.restore();
    });
    const m = a.runs - b.runs, left = D.overs * 6 - b.balls;
    ctx.globalAlpha = up * clamp((t - 1.1) / .3, 0, 1);
    T(w < 0 ? 'SCORES LEVEL  ·  PLAY IT AGAIN' : w === b.p ? 'WON WITH ' + left + (left === 1 ? ' BALL' : ' BALLS') + ' TO SPARE' : 'WON BY ' + m + (m === 1 ? ' RUN' : ' RUNS'), 360, y + 578, 26, '#5dff9b', 'center', { max: 560 });
    T('REMATCH SWAPS WHO BATS FIRST', 360, y + 622, 15, '#9fb0ff', 'center', { it: false, w: 800 });
    ctx.restore();
    const by = Math.min(H - 150, y + 760), bin = i => stag(t - 1.2, i, .09, .32);
    if (Btn(360, by, 520, 110, 'REMATCH', { in: bin(0), pulse: 1 })) G.go(() => new DuelMatch(duelCfg(newDuel(D.overs, 1 - D.first), 1)));
    if (Btn(360, by + 112, 300, 80, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(1) })) G.go(() => new Menu());
  }
}

/* =====================================================================================================
   2. Challenge a friend with a code
   ===================================================================================================== */
const CH_ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', CH_OVERS = [2, 3, 5], CH_DIFF = ['EASY', 'MEDIUM', 'HARD'], CH_VER = 1;
/* code = 45 data bits (9 characters) + a 10-bit checksum (2 characters), shown as XXXX-XXXX-XXX */
const CH_FIELDS = [['ver', 3], ['oi', 2], ['dl', 2], ['seed', 21], ['runs', 9], ['wk', 3], ['balls', 5]];
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function chMix(a, b, c) { let h = (a ^ Math.imul(b + 1, 0x9E3779B1) ^ Math.imul(c + 1, 0x85EBCA6B)) >>> 0; h = Math.imul(h ^ h >>> 16, 0x7FEB352D); h = Math.imul(h ^ h >>> 15, 0x846CA68B); return (h ^ h >>> 16) >>> 0; }
function chHash(d) { let h = 2166136261; for (const v of d) { h ^= v + 17; h = Math.imul(h, 16777619); } h ^= h >>> 13; return (h >>> 0) % 1024; }
function chEncode(c) {
  const v = Object.assign({}, c, { ver: CH_VER, runs: Math.min(511, c.runs) }), bits = [];
  for (const [k, n] of CH_FIELDS) for (let i = n - 1; i >= 0; i--) bits.push(v[k] >>> i & 1);
  const d = []; for (let i = 0; i < 45; i += 5) d.push(bits.slice(i, i + 5).reduce((a, b) => a * 2 + b, 0));
  const h = chHash(d); d.push(h >> 5, h & 31);
  const s = d.map(q => CH_ABC[q]).join('');
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8) + (c.stake !== undefined && c.stake !== null ? '-' + stakeEnc(c.stake) : '');
}
/* returns { seed, oi, dl, runs, wk, balls } or { err: why } */
function chDecode(str) {
  let s = String(str || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0').replace(/U/g, 'V');
  if (!s) return { err: '' };
  let stake = null;
  if (s.length === 14) { stake = stakeDec(s.slice(11)); if (stake === null) return { err: 'THAT CODE IS NOT RIGHT  ·  CHECK FOR A TYPO' }; s = s.slice(0, 11); }
  if (s.length !== 11) return { err: s.length < 11 ? 'KEEP GOING: A CODE HAS 11 CHARACTERS' : 'TOO LONG: A CODE HAS 11 CHARACTERS' };
  const d = [...s].map(ch => CH_ABC.indexOf(ch)), h = chHash(d.slice(0, 9));
  if (d[9] !== h >> 5 || d[10] !== (h & 31)) return { err: 'THAT CODE IS NOT RIGHT  ·  CHECK FOR A TYPO' };
  const bits = []; for (let i = 0; i < 9; i++) for (let k = 4; k >= 0; k--) bits.push(d[i] >> k & 1);
  const o = {}; let p = 0; for (const [k, n] of CH_FIELDS) { let v = 0; for (let i = 0; i < n; i++) v = v * 2 + bits[p++]; o[k] = v; }
  if (o.ver !== CH_VER) return { err: 'THIS CODE IS FROM ANOTHER VERSION OF THE GAME' };
  if (o.oi > 2 || o.dl > 2 || o.balls > CH_OVERS[o.oi] * 6 || o.wk > (CH_OVERS[o.oi] >= 5 ? 4 : 3)) return { err: 'THAT CODE IS NOT RIGHT  ·  CHECK FOR A TYPO' };
  o.stake = stake; return o;
}
/* pull a code out of pasted text (a whole shared message works) */
function chFind(text) {
  const t = String(text || ''), m = t.match(/[0-9A-Za-z]{4}-[0-9A-Za-z]{4}-[0-9A-Za-z]{3}(?:-[0-9A-Za-z]{3})?(?![0-9A-Za-z])/g) || [];
  for (const q of m) if (!chDecode(q).err) return q.toUpperCase();
  return t.trim().slice(0, 16);
}
/* ch: { seed, oi, dl, beat: null | { runs, wk, balls } } */
function challengeCfg(ch) {
  const ov = CH_OVERS[ch.oi];
  return { mode: 'challenge', ch, dl: ch.dl, opp: TEAMS[ch.seed % TEAMS.length], overs: ov, wk: ov >= 5 ? 4 : 3, target: ch.beat ? ch.beat.runs + 1 : 0, d: [.2, 1, 1.8][ch.dl],
    tod: ['day', 'dusk', 'night'][(ch.seed >> 5) % 3], title: ch.beat ? "A FRIEND'S CHALLENGE" : 'CHALLENGE  ·  ' + CH_DIFF[ch.dl] };
}
function mpExecCopy(text) {
  try { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } catch (e) { return false; }
}
function mpCopy(text, done) {
  try { if (window.AndroidBridge && AndroidBridge.copy) { AndroidBridge.copy(text); return done(true); } } catch (e) { }
  if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(() => done(true), () => done(mpExecCopy(text))); return; }
  done(mpExecCopy(text));
}
function mpShare(text, done) {
  try { if (window.AndroidBridge && AndroidBridge.share) { AndroidBridge.share(text); return done('CHOOSE WHERE TO SEND IT'); } } catch (e) { }
  if (navigator.share) { navigator.share({ text }).then(() => done('SENT!'), () => done('')); return; }
  mpCopy(text, ok => done(ok ? 'MESSAGE COPIED  ·  PASTE IT TO YOUR FRIEND' : 'READ THE CODE OUT TO YOUR FRIEND'));
}

class ChallengeMatch extends Match {
  constructor(cfg) { super(cfg); this.batI = BATS[0]; }     // everyone bats with the same plain bat, so the code is a fair test
  /* The bowling comes from the seed: Math.random is swapped for a seeded generator while the base class picks the
     bowler and field (per over) and the delivery (per legal ball, and per re-bowl after a wide), then put back.
     Keying by ball number keeps two players in step even when one leaves a wide and the other swings at it. */
  seeded(key, fn) { const mr = Math.random; Math.random = mulberry32(key); try { return fn(); } finally { Math.random = mr; } }
  newOver(spin, arm) { return this.seeded(chMix(this.cfg.ch.seed, 7000 + Math.floor((this.balls || 0) / 6), 0), () => super.newOver(spin, arm)); }
  changeField() { return this.seeded(chMix(this.cfg.ch.seed, 9000 + (this.balls || 0), 0), () => super.changeField()); }   // field changes in step too
  genDeliv() {
    if (this._gb !== this.balls) { this._gb = this.balls; this._ga = 0; } else this._ga++;
    return this.seeded(chMix(this.cfg.ch.seed, this.balls, this._ga), () => super.genDeliv());
  }
  hudInfo() {
    const left = this.total - this.balls;
    return this.cfg.target ? super.hudInfo() : ['CHALLENGE  ·  SET A SCORE', '#5dff9b', left + (left === 1 ? ' BALL LEFT' : ' BALLS LEFT')];
  }
  finish(won) { super.finish(this.cfg.target ? won : true); }     // setting a score: the innings simply ends
  endBanner(won) {
    const c = this.cfg, b = c.ch.beat, left = this.total - this.balls;
    if (!b) return { title: 'INNINGS OVER', sub: this.runs + (this.runs === 1 ? ' RUN' : ' RUNS') + ' FOR YOUR FRIEND TO BEAT', col: '#ffd23f', cut: 'hero' };
    if (won) return { title: 'BEATEN IT!', sub: 'PASSED ' + b.runs + ' WITH ' + left + (left === 1 ? ' BALL' : ' BALLS') + ' TO SPARE', col: '#ffd23f', cut: 'hero' };
    return this.runs === b.runs ? { title: 'TIED!', sub: 'LEVEL ON ' + b.runs, col: '#9fe3ff', cut: 'bowler' } : { title: 'NOT THIS TIME', sub: 'FELL SHORT BY ' + (c.target - this.runs), col: '#ff4d5e', cut: 'bowler' };
  }
  after() { return new ChallengeResult(this); }
  drawIntro() {
    const c = this.cfg, b = c.ch.beat, H = G.H, y = H * .28, t = this.pt, up = clamp(t / .34, 0, 1);
    ctx.fillStyle = `rgba(6,8,30,${.72 * clamp(t / .25, 0, 1)})`; ctx.fillRect(0, 142, 720, H);
    popAt(360, y + 270, .82 + .18 * E.back(up), up * 2, () => {
      panel(50, y, 620, 540, 34);
      popText(c.title, 360, y + 52, 32, '#ffd23f', t - .12, { max: 560, gap: .012, dur: .26 });
      const ub = E.out(clamp((t - .2) / .34, 0, 1));
      badge(190 - (1 - ub) * 320, y + 150, 58, ME); badge(530 + (1 - ub) * 320, y + 150, 58, c.opp);
      ctx.globalAlpha = ub; T('VS', 360, y + 150, 46, '#fff', 'center', { st: '#141033' });
      T(ME.n, 190, y + 232, 21, '#fff', 'center', { max: 260 }); T(c.opp.n, 530, y + 232, 21, '#fff', 'center', { max: 260 });
      const ut = clamp((t - .66) / .55, 0, 1);
      ctx.globalAlpha = clamp((t - .58) / .2, 0, 1);
      if (b) {
        T('YOUR FRIEND MADE ' + b.runs + '/' + b.wk + ' IN ' + ovsOf(b.balls) + ' OVERS', 360, y + 284, 20, '#9fb0ff', 'center', { it: false, w: 800, max: 560 });
        T('BEAT ' + Math.round(b.runs * E.out(ut)), 360, y + 340, 68, '#fff', 'center', { sh: 1 });
      } else {
        T('SET A SCORE', 360, y + 290, 22, '#9fb0ff', 'center', { it: false, w: 800 });
        T('SCORE ALL YOU CAN', 360, y + 340, 50, '#fff', 'center', { sh: 1, max: 560 });
      }
      ctx.globalAlpha = clamp((t - 1) / .25, 0, 1);
      T(`${c.overs} OVERS  ·  ${c.wk} WICKETS  ·  ${CH_DIFF[c.dl]}`, 360, y + 404, 24, '#5dff9b', 'center', { max: 560 });
      T(b ? 'YOU FACE THE SAME BOWLING YOUR FRIEND DID' : 'YOUR FRIEND WILL FACE THE SAME BOWLING', 360, y + 440, 15, '#c3ccff', 'center', { it: false, w: 800 });
      ctx.globalAlpha = clamp((t - 1.15) / .3, 0, 1) * (.6 + Math.sin(G.t * 5) * .4); T('TAP TO START', 360, y + 494, 30, '#fff'); ctx.globalAlpha = 1;
    });
  }
  drawPause() { const ch = this.cfg.ch; mpPause(this, () => new ChallengeMatch(challengeCfg(ch)), () => new Multi()); }
}

class ChallengeSetup {
  constructor() { menuBG(this); this.ov = 0; this.dl = 1; this.defFocus = 7; this.at = G.t; }
  back() { G.go(() => new Multi()); }
  frame() {
    const H = G.H, y = H * .24, t = G.t - this.at - .1, up = clamp(t / .32, 0, 1);
    drawMenuBG(this); if (backBtn()) this.back(); header('CHALLENGE');
    ctx.globalAlpha = up; T('BAT AN INNINGS  ·  SEND THE CODE  ·  THEY FACE THE SAME BOWLING', 360, y - 44, 17, '#5dff9b', 'center', { it: false, w: 800, max: 650 }); ctx.globalAlpha = 1;
    popAt(360, y + 300, .84 + .16 * E.back(up), up * 2, () => { panel(50, y, 620, 600, 34); T('OVERS', 360, y + 60, 28, '#9fb0ff'); T('DIFFICULTY', 360, y + 250, 28, '#9fb0ff'); });
    CH_OVERS.forEach((o, i) => { if (Btn(180 + i * 180, y + 140, 160, 100, '' + o, { c: this.ov === i ? '#ffc21a' : '#4a5296', tc: this.ov === i ? '#1b1440' : '#fff', fs: 50, in: stag(t - .15, i, .06, .28), pulse: this.ov === i })) this.ov = i; });
    CH_DIFF.forEach((o, i) => { if (Btn(180 + i * 180, y + 330, 166, 100, o, { c: this.dl === i ? ['#2fd67b', '#ffc21a', '#ff5d6e'][i] : '#4a5296', tc: this.dl === i ? '#1b1440' : '#fff', fs: 28, in: stag(t - .33, i, .06, .28), pulse: this.dl === i })) this.dl = i; });
    const prem = (typeof Cards !== 'undefined') ? Cards.owned().filter(c => c.prem) : [], sk = this.sk === undefined ? -1 : this.sk;    // a premium card at stake: whoever beats your score wins a copy
    if (prem.length && Btn(360, y + 640, 560, 74, sk < 0 ? 'STAKE A PREMIUM CARD?' : 'AT STAKE: ' + prem[sk].n, { c: sk < 0 ? '#4a5296' : '#ffc21a', tc: sk < 0 ? '#fff' : '#1b1440', fs: 22, sub: 'TAP TO CHANGE', sfs: 12, in: stag(t - .6, 0, 0, .3) })) this.sk = sk + 1 >= prem.length ? -1 : sk + 1;
    if (Btn(360, y + 490, 460, 120, 'PLAY', { fs: 58, in: stag(t - .55, 0, 0, .32), pulse: 1 })) { const ch = { seed: Math.floor(Math.random() * 2097152), oi: this.ov, dl: this.dl, beat: null, stake: sk >= 0 ? prem[sk].id : null }; G.go(() => new ChallengeMatch(challengeCfg(ch))); }
  }
}

class ChallengeResult {
  constructor(m) {
    const c = m.cfg, ch = c.ch, b = ch.beat;
    this.m = m; this.c = c; this.t = 0; this.msg = ''; this.msgAt = -9;
    this.mine = { runs: m.runs, wk: m.wk, balls: m.balls };
    this.code = chEncode(Object.assign({ seed: ch.seed, oi: ch.oi, dl: ch.dl, stake: b ? null : ch.stake }, this.mine));   // your score on this bowling: send it (or send it back)
    this.won = b ? m.runs > b.runs : null; this.tie = !!b && m.runs === b.runs;
    this.coins = Math.floor(m.runs / 2) + (this.won ? 40 : 0); Save.d.coins += this.coins; Save.d.tut2 = 1; Fame.add(Fame.forMatch(!!this.won, m.runs, m.st && m.st.s));
    if (b && this.won && ch.stake !== null && ch.stake !== undefined && (typeof Cards !== 'undefined') && !ch.paid) { ch.paid = 1; Cards.add(ch.stake); this.wonCard = CARD_BY[ch.stake]; }   // you beat a card challenge: the card is yours
    Save.save();
    this.text = 'Sixer Storm challenge! I made ' + m.runs + '/' + m.wk + ' in ' + ovsOf(m.balls) + ' overs (' + CH_DIFF[ch.dl].toLowerCase() + '). Can you beat it? Enter this code in Multiplayer: ' + this.code;
    G.onResize = null; Sfx.crowd(.03);
  }
  back() { G.go(() => new Multi()); }
  say(s) { this.msg = s; this.msgAt = G.t; }
  frame(dt) {
    this.t += dt; const m = this.m, c = this.c, b = c.ch.beat, H = G.H, y = H * .09, t = this.t, good = this.won !== false;
    blit(m.bgP); ctx.fillStyle = 'rgba(8,8,34,.86)'; ctx.fillRect(0, 0, 720, H);
    const title = !b ? 'CHALLENGE SET!' : this.won ? 'YOU BEAT IT!' : this.tie ? 'TIED!' : 'NOT BEATEN', ut = clamp(t / .28, 0, 1);
    if (good && t > .28) sunburst(360, y + 44, 460, '#ffd23f', .1 * clamp((t - .28) / .4, 0, 1), G.t * .35, 14);
    ctx.globalAlpha = ut; T(title, 360, y + 44, 84 * lerp(3, 1, E.out(ut)), good ? '#ffd23f' : '#ff5d6e', 'center', { st: '#fff', sw: 5, max: 660 }); ctx.globalAlpha = 1;
    const up = E.out(clamp((t - .2) / .38, 0, 1));
    ctx.save(); ctx.translate(0, (1 - up) * 80); ctx.globalAlpha = up;
    panel(50, y + 116, 620, 690, 34);
    T(Math.round(m.runs * E.out(clamp((t - .35) / .55, 0, 1))) + '/' + m.wk, 360, y + 194, 80, '#fff', 'center', { sh: 1 });
    T('YOUR SCORE  ·  ' + ovsOf(m.balls) + ' OVERS  ·  ' + CH_DIFF[c.dl], 360, y + 254, 19, '#9fb0ff', 'center', { it: false, w: 800 });
    if (this.wonCard) T('YOU WON ' + this.wonCard.n + '! (PREMIUM CARD)', 360, y + 292, 24, '#ffd23f', 'center', { max: 580 });
    else if (b) T('YOUR FRIEND MADE ' + b.runs + '/' + b.wk + (c.ch.stake !== null && c.ch.stake !== undefined ? '  ·  ' + CARD_BY[c.ch.stake].n + ' AT STAKE' : ''), 360, y + 292, 24, this.won ? '#5dff9b' : '#ffb347', 'center', { max: 580 });
    else T('NOW SEND THE CODE TO A FRIEND', 360, y + 292, 22, '#5dff9b');
    // the code, big enough to read out
    const uc = E.back(clamp((t - .6) / .34, 0, 1));
    if (uc > 0) popAt(360, y + 400, uc, 1, () => {
      ctx.fillStyle = '#0b1030'; rr(84, y + 330, 552, 140, 24); ctx.fill(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
      T(!b ? 'YOUR CHALLENGE CODE' : this.won ? 'YOUR SCORE AS A CODE  ·  SEND IT BACK' : 'YOUR SCORE AS A CODE', 360, y + 356, 15, '#ffd23f', 'center', { it: false, w: 900 });
      T(this.code, 360, y + 414, 58, '#fff', 'center', { it: false, max: 510 });
    });
    const mu = clamp((G.t - this.msgAt) / 2.6, 0, 1);
    if (this.msg && mu < 1) { ctx.globalAlpha = up * Math.min(1, (1 - mu) * 4); T(this.msg, 360, y + 596, 18, '#5dff9b', 'center', { it: false, w: 800, max: 560 }); ctx.globalAlpha = up; }
    const cu = Math.round(this.coins * E.out(clamp((t - .8) / .8, 0, 1)));
    ctx.fillStyle = 'rgba(255,210,63,.14)'; rr(230, y + 632, 260, 70, 24); ctx.fill(); coin(286, y + 667, 24); T('+' + cu, 392, y + 669, 40, '#ffd23f', 'center', { sh: 1 });
    T('EVERYONE WHO ENTERS THE CODE FACES THE SAME BOWLING', 360, y + 752, 14, '#9fb0ff', 'center', { it: false, w: 800, max: 570 });
    ctx.restore();
    const bin = i => stag(t - .9, i, .08, .3);
    if (Btn(222, y + 530, 256, 84, 'COPY CODE', { c: '#3d8bff', tc: '#fff', fs: 28, in: bin(0) })) mpCopy(this.code, ok => this.say(ok ? 'CODE COPIED' : 'COULD NOT COPY  ·  READ IT OUT INSTEAD'));
    if (Btn(498, y + 530, 256, 84, 'SHARE', { c: '#19c37d', tc: '#fff', fs: 30, in: bin(1), pulse: !b })) mpShare(this.text, s => { if (s) this.say(s); });
    const by = Math.min(H - 150, y + 900), ch = c.ch;
    if (b && !this.won) { if (Btn(360, by, 520, 110, 'TRY AGAIN', { in: bin(2), pulse: 1 })) G.go(() => new ChallengeMatch(challengeCfg(ch))); }
    else if (Btn(360, by, 520, 110, 'NEW CHALLENGE', { in: bin(2) })) G.go(() => new ChallengeSetup());
    if (Btn(360, by + 112, 300, 80, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(3) })) G.go(() => new Menu());
  }
}

/* ENTER A CODE: a real text field laid over the canvas, so the phone keyboard and paste both work */
class CodeEntry {
  constructor() {
    menuBG(this); this.at = G.t; this.defFocus = 2; this.msg = ''; this.key = '';
    const el = this.el = document.createElement('input');
    el.type = 'text'; el.maxLength = 300; el.autocomplete = 'off'; el.spellcheck = false; el.placeholder = 'XXXX-XXXX-XXX';
    el.setAttribute('autocapitalize', 'characters'); el.setAttribute('autocorrect', 'off'); el.setAttribute('enterkeyhint', 'go'); el.setAttribute('aria-label', 'Challenge code');
    el.style.cssText = 'position:absolute;z-index:5;box-sizing:border-box;margin:0;padding:0 6px;text-align:center;text-transform:uppercase;font-weight:900;font-family:"Arial Black",Roboto,system-ui,sans-serif;letter-spacing:.06em;color:#fff;background:#0b1030;border:3px solid #ffd23f;border-radius:14px;outline:none;caret-color:#ffd23f;-webkit-user-select:text;user-select:text;touch-action:manipulation';
    el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); this.submit(); } else if (e.key === 'Escape') this.back(); });   // keep the game's own key handling out of the field
    el.addEventListener('keyup', e => e.stopPropagation());
    el.addEventListener('input', () => { if (el.value.length > 17) el.value = chFind(el.value); });                     // a pasted message: keep just the code
    document.body.appendChild(el);
    if (G.kb) setTimeout(() => { if (this.el) this.el.focus(); }, 350);
  }
  close() { if (this.el) { this.el.remove(); this.el = null; } }
  leave(make) { this.close(); G.go(make); }
  back() { this.leave(() => new Multi()); }
  get value() { return this.el ? this.el.value : this.last || ''; }
  submit() {
    const o = chDecode(this.value);
    if (o.err !== undefined) { this.msg = o.err || 'TYPE THE CODE FIRST'; this.msgAt = G.t; Sfx.miss(); buzz(30); return; }
    this.last = this.value; Sfx.click();
    this.leave(() => new ChallengeMatch(challengeCfg({ seed: o.seed, oi: o.oi, dl: o.dl, stake: o.stake, beat: { runs: o.runs, wk: o.wk, balls: o.balls } })));
  }
  paste() {
    const set = s => { if (this.el && s) { this.el.value = chFind(s); this.msg = ''; } else if (!s) { this.msg = 'NOTHING TO PASTE'; this.msgAt = G.t; } };
    try { if (window.AndroidBridge && AndroidBridge.paste) return set(AndroidBridge.paste()); } catch (e) { }
    if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(set, () => { this.msg = 'TAP THE BOX AND PASTE THERE'; this.msgAt = G.t; });
    else { this.msg = 'TAP THE BOX AND PASTE THERE'; this.msgAt = G.t; }
  }
  place(y) {                                                 // keep the field over its spot as the canvas moves and scales
    const el = this.el; if (!el) return;
    const r = cv.getBoundingClientRect(), k = r.width / 720, key = [r.left, r.top, k, y].join();
    el.style.opacity = Math.max(0, 1 - G.fade * 1.5);
    if (key === this.key) return; this.key = key;
    Object.assign(el.style, { left: r.left + 110 * k + 'px', top: r.top + y * k + 'px', width: 500 * k + 'px', height: 92 * k + 'px', fontSize: 40 * k + 'px', borderWidth: Math.max(2, 3 * k) + 'px', borderRadius: 16 * k + 'px' });
  }
  frame() {
    const H = G.H, y = Math.max(230, H * .2), t = G.t - this.at - .1, up = clamp(t / .32, 0, 1), o = chDecode(this.value), ok = o.err === undefined;
    drawMenuBG(this); if (backBtn()) this.back(); header('ENTER A CODE');
    ctx.globalAlpha = up; T('TYPE OR PASTE THE CODE YOUR FRIEND SENT YOU', 360, y, 19, '#9fd0ff', 'center', { it: false, w: 800, max: 640 }); ctx.globalAlpha = 1;
    this.place(y + 40);
    if (Btn(360, y + 200, 300, 76, 'PASTE', { c: '#8a6bff', tc: '#fff', fs: 28, in: stag(t - .2, 0, 0, .3) })) this.paste();
    popAt(360, y + 370, .84 + .16 * E.back(up), up * 2, () => {
      panel(70, y + 270, 580, 200, 28, ok ? '#1e4a3a' : '#232c63', ok ? '#102a26' : '#141a40', ok ? '#5dff9b' : 'rgba(255,255,255,.14)');
      if (ok) {
        T('BEAT ' + o.runs + '/' + o.wk, 360, y + 336, 60, '#fff', 'center', { sh: 1 });
        T(CH_OVERS[o.oi] + ' OVERS  ·  ' + CH_DIFF[o.dl] + '  ·  THEY USED ' + ovsOf(o.balls) + ' OVERS', 360, y + 400, 19, '#5dff9b', 'center', { it: false, w: 800, max: 540 });
        T('YOU FACE THE SAME BOWLING THEY DID', 360, y + 434, 15, '#c3ccff', 'center', { it: false, w: 800 });
      } else {
        const fresh = this.msg && G.t - this.msgAt < 3, e = fresh ? this.msg : o.err, sh = fresh ? Math.sin((G.t - this.msgAt) * 50) * 8 * Math.max(0, 1 - (G.t - this.msgAt) / .35) : 0;
        T(e || 'WAITING FOR A CODE', 360 + sh, y + 350, 24, e ? '#ff8f8f' : '#9fb0ff', 'center', { max: 530 });
        T('11 LETTERS AND NUMBERS, LIKE 7K2P-QM4X-9TA', 360, y + 400, 16, '#9fb0ff', 'center', { it: false, w: 800 });
      }
    });
    if (Btn(360, y + 560, 460, 120, 'PLAY', { fs: 58, dis: !ok, in: stag(t - .4, 0, 0, .32), pulse: ok })) this.submit();
  }
}

/* =====================================================================================================
   Multiplayer menu
   ===================================================================================================== */
class Multi {
  constructor() { menuBG(this); this.defFocus = 1; this.at = G.t; if (!Save.d.mpSeen) { Save.d.mpSeen = 1; Save.save(); } }
  back() { G.go(() => new Menu()); }
  frame() {
    const H = G.H, t = G.t - this.at - .1, y = Math.max(236, H * .26), bin = i => stag(t - .1, i, .09, .32);
    drawMenuBG(this); if (backBtn()) this.back(); header('MULTIPLAYER');
    ctx.globalAlpha = clamp(t / .3, 0, 1); T('PLAY YOUR FRIENDS  ·  NO INTERNET NEEDED', 360, y, 20, '#9fd0ff', 'center', { it: false, w: 800, max: 640 }); ctx.globalAlpha = 1;
    if (Btn(360, y + 116, 610, 156, '2 PLAYERS', { sub: 'SAME DEVICE  ·  ONE BATS, ONE BOWLS', fs: 56, sfs: 20, in: bin(0), pulse: 1, icon: (x, yy) => { badge(x - 244, yy - 8, 34, DUEL_P[0]); badge(x + 244, yy - 8, 34, DUEL_P[1]); } })) G.go(() => new DuelSetup());
    if (Btn(360, y + 304, 610, 140, 'CHALLENGE A FRIEND', { c: '#19c37d', tc: '#fff', sub: 'SET A SCORE  ·  SEND THEM THE CODE', fs: 40, sfs: 19, in: bin(1) })) G.go(() => new ChallengeSetup());
    if (Btn(360, y + 476, 610, 140, 'ENTER A CODE', { c: '#3d8bff', tc: '#fff', sub: "PLAY A FRIEND'S CHALLENGE", fs: 44, sfs: 19, in: bin(2) })) G.go(() => new CodeEntry());
    const u = E.out(stag(t - .5, 0, 0, .4));                  // how a challenge works, in three steps
    if (u > 0 && H - (y + 580) > 200) {
      ctx.save(); ctx.globalAlpha = u; ctx.translate(0, (1 - u) * 40);
      const py = y + 590; panel(55, py, 610, 170, 26);
      [['1', 'BAT AN INNINGS'], ['2', 'SEND THE CODE'], ['3', 'THEY TRY TO BEAT IT']].forEach((r, i) => {
        const x = 160 + i * 200; circ(x, py + 62, 30, '#19c37d'); T(r[0], x, py + 64, 32, '#fff'); T(r[1], x, py + 122, 15, '#c3ccff', 'center', { it: false, w: 800, max: 186 });
        if (i < 2) { ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 62, py + 62); ctx.lineTo(x + 132, py + 62); ctx.moveTo(x + 118, py + 50); ctx.lineTo(x + 134, py + 62); ctx.lineTo(x + 118, py + 74); ctx.stroke(); }
      });
      ctx.restore();
    }
    if (G.kb && t > 1) T('ARROW KEYS = MOVE     ENTER = SELECT     ESC = BACK', 360, H - 36, 17, '#9fd0ff', 'center', { it: false, w: 800 });
  }
}
