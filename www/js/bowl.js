'use strict';
/* Bowling mode: you bowl, a rival batter chases your total.
   Each over you pick a bowler (pace or spin). Each ball you pick a delivery card, drag the marker to
   where the ball should pitch, press BOWL and stop the accuracy needle in the green during the run-up.
   The batter is an AI that reads the length, line and movement, punishes the same ball bowled again,
   gets fooled by a change of pace or a wrong'un, and aims its shots at the gaps in your field. */

const DELIVERIES = {
  pace: [
    { n: 'FAST', d: 'PURE PACE, NO MOVEMENT', t: .93, th: .05 },
    { n: 'IN-SWING', d: 'CURVES IN TOWARD THE STUMPS', mv: -1, sw: -.6, t: 1, th: .1 },
    { n: 'OUT-SWING', d: 'CURVES AWAY FROM THE BAT', mv: 1, sw: .6, t: 1, th: .12 },
    { n: 'SLOWER', d: 'FOOLS THEIR TIMING', t: 1.38, th: 0, slow: 1, full: 'SLOWER BALL' }
  ],
  spin: [
    { n: 'OFF-BREAK', d: 'TURNS IN TOWARD THE STUMPS', mv: -1, turn: 1, t: 1, th: .08 },
    { n: 'LEG-BREAK', d: 'TURNS AWAY FROM THE BAT', mv: 1, turn: 1, t: 1, th: .1 },
    { n: 'GOOGLY', d: 'LOOKS LIKE A LEG-BREAK, TURNS IN', mv: -1, turn: 1, t: 1, th: .1, wrong: 1 },
    { n: 'ARM BALL', d: 'SKIDS ON STRAIGHT AND LOW', t: .88, th: .08, skid: 1 }
  ]
};
/* length zones by where the ball pitches (metres from the batter's stumps) */
const ZONES = [[2.5, 'YORKER', '#5dff9b'], [5, 'FULL', '#ff9d3d'], [8, 'GOOD LENGTH', '#5dff9b'], [9.5, 'SHORT', '#ff9d3d'], [99, 'BOUNCER', '#ffd23f']];
const zoneOf = z => ZONES.findIndex(q => z < q[0]);
/* height of the ball as it reaches the batter, by where it pitched */
function heightAt(z) {
  const zs = [1.3, 2.4, 5, 8, 9.5, 11.6], ys = [.06, .2, .5, .85, 1.15, 1.6];
  for (let i = 1; i < zs.length; i++) if (z <= zs[i]) return lerp(ys[i - 1], ys[i], (z - zs[i - 1]) / (zs[i] - zs[i - 1]));
  return ys[ys.length - 1];
}
function gauss() { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random()); }
/* accuracy needle: 0..1 across the bar. Middle is perfect; the right-hand red end oversteps (no-ball) */
function accOf(u) {
  if (u > .93) return { z: 2, nb: 1, lab: 'NO BALL!', col: '#ff4d5e' };
  if (u < .07) return { z: 3, wild: 1, lab: 'WAYWARD', col: '#ff4d5e' };
  const e = Math.abs(u - .5) * 2;
  return e < .1 ? { z: 0, lab: 'PERFECT!', col: '#ffd23f' } : e < .32 ? { z: 1, lab: 'GOOD', col: '#5dff9b' } : e < .64 ? { z: 2, lab: 'OK', col: '#ff9d3d' } : { z: 3, lab: 'WAYWARD', col: '#ff4d5e' };
}
/* your four bowlers. A bowler can't bowl two overs in a row. Left-armers come in from the other side of the stumps,
   so the ball angles across the batter. */
const BOWLERS = [
  { n: 'R. KHANNA', k: 'PACE', arm: 'R', spin: false, d: 'RIGHT-ARM FAST', c: '#ffb347' },
  { n: 'K. MEHTA', k: 'PACE', arm: 'L', spin: false, d: 'LEFT-ARM FAST', c: '#ffd23f' },
  { n: 'S. IYER', k: 'SPIN', arm: 'R', spin: true, d: 'RIGHT-ARM SPIN', c: '#b6ff7a' },
  { n: 'D. RAO', k: 'SPIN', arm: 'L', spin: true, d: 'LEFT-ARM SPIN', c: '#5dffd0' }
];
const CARD_Y = 232;                                         // delivery cards sit this far above the bottom
const cardX = i => 96 + i * 176;

class BowlMatch extends Match {
  constructor(cfg) {
    super(cfg);
    this.batI = Object.assign({}, BATS[0], { pow: lerp(0, .1, cfg.d / 2) });
    this.mark = { x: .1, z: 6.4 }; this.card = 0; this.hist = []; this.freeHit = false; this.wkRow = 0; this.pickI = 0; this.bi = -1; this.lastB = -1;
    this.st.dot = 0; this.st.ex = 0; this.st.maid = 0;
    this.spells = BOWLERS.map(() => ({ b: 0, r: 0, w: 0 }));
  }
  get bowling() { return true; }
  /* Two cameras: behind the batsman to choose the ball and aim it; then, as the bowler runs in, the view cuts to behind
     the bowler and follows the delivery down the pitch (the world is turned round: see P in render.js). */
  get cam() { return this._cam ? 1 : 0; }
  get canView() { return true; }
  get bowlCam() { return true; }
  setCam(c) {
    c = c ? 1 : 0; if (this.cam === c || !this._bgs) return;
    this.camShot = layer(() => ctx.drawImage(cv, 0, 0, G.W, G.H)); this.camAt = G.t;       // the old view, to fade across from
    this._cam = c; layout(c); this.bgP = this._bgs[c] || (this._bgs[c] = buildPerspBG(this.cfg.tod, this.cfg.opp)); this.lineUp();
  }
  setPhase(p) {
    super.setPhase(p);
    if (this.bowlCam && this._bgs) { if (p === 'runup' || p === 'aim' || p === 'meter') this.setCam(1); else if (p === 'walk' || p === 'pick' || p === 'end') this.setCam(0); }   // aim from the bowler's end (user, 2026-12-09)
  }
  setView(v) { this.cfg.view = v; Save.d.bview = v; Save.save(); G.onResize(); this.lineUp(); }
  get fc() { return ME.c1; }
  get bc() { return this.cfg.opp.c1; }
  get batSide() { return this.cfg.opp; }
  get heroImg() { return Art.heroTeam(this.cfg.opp.c1); }
  get fd() { return 1.15; }                                 // your fielders: steady
  get batWon() { return !this.won; }
  get emoWho() { return 'bowler'; }
  nb(i) { const A = this.cfg.opp.sp; return { n: (A ? this.cfg.opp.names : RIVALS)[i % 11], r: 0, b: 0, look: A ? alienLook(this.cfg.opp, i) : lookOf(i, 5), e: i + 1, lh: i % 3 === 1, num: RIVAL_JERSEY[i % 11], o: i }; }   // about one in three bats left-handed
  get canDive() { return !this.humanBat; }                 // your fielders: you time the dives and the jumps with a tap (not in two-player)
  win() { return { pf: 45, gd: 100, ok: 175 }; }          // the AI batter's timing windows (its skill is in how far off it is)
  tutDone() { return Save.d.tutB; }
  tutPanel(y, t) { return bowlHelpPanel(y, t); }
  markTut() { Save.d.tutB = 1; Save.save(); }
  begin() { this.setPhase('pick'); }
  get set() { return DELIVERIES[this.bowl.spin ? 'spin' : 'pace']; }
  get cd() { return this.set[this.card]; }

  /* ---------- flow ---------- */
  newOver(spin, arm) {
    super.newOver(!!spin, arm || 'R');
    this.R = this.bowl.spin ? 1.2 : 1.5;                     // a longer run-up than the AI bowlers: time to stop the needle
    this.lineUp();
  }
  /* from behind the bowler he runs in close to the stumps (the batter's view keeps him wide, clear of the umpire) */
  lineUp() { if (this.bowlF) this.bowlF.x = this.bowlF.hx = this.bowl.side * (this.cam ? 1 : 1.75); }
  get relX() { return this.bowl.side * (this.cam ? .8 : 1.35); }
  choose(i) {                                               // bowler for this over (index into BOWLERS)
    if (i === this.lastB) { Sfx.miss(); buzz(30); this.restAt = G.t; return; }   // bowled the last over: resting
    const b = BOWLERS[i], s = this.spells[i];
    this.newOver(b.spin, b.arm); this.bi = i; this.bowlF.look = myLook(i + 1, 3); this.bowlF.e = i; this.card = 0; this.pickI = i; Sfx.click(); buzz(10);
    this.toast(b.n + ' TO BOWL', b.d + (s.b ? '  ·  ' + Math.floor(s.b / 6) + ' OV  ' + s.r + ' RUNS  ' + s.w + ' WKT' : ''), ME.c1);
    this.walkDur = .5; this.setPhase('walk');
  }
  /* ---------- your field: you pick it (twelve sets); the game does not change it for you ---------- */
  get fieldPick() { return true; }
  figName(bc) { return (BOWLERS[this.bi] || BOWLERS[Math.floor(bc / 6) % 4]).n; }   // (a simulated innings: the four bowl in turn)
  emoteOK() { return !this.fieldUI && super.emoteOK(); }       // no emote button over the field picker
  pickField() { return this.myField || 'BALANCED FIELD'; }
  placeField(name, moving) { super.placeField(name, moving); this.fset.left = 1e9; }
  fieldCard(i) { return { x: 148 + (i % 3) * 212, y: 352 + Math.floor(i / 3) * 214 }; }
  fieldInput() {
    const p = Input.press; Input.tap = null; Input.swipe = null; if (!p) return; Input.press = null;
    if (Math.hypot(p.x - 650, p.y - 206) < 42) { this.fieldUI = false; Sfx.click(); return; }
    FIELD_LIST.forEach((n, i) => {
      const c = this.fieldCard(i);
      if (inBox(p, c.x, c.y, 200, 204)) { this.myField = n; this.placeField(n, true); this.fieldUI = false; this.toast('YOUR FIELD', n, '#5dd6ff', 1.4); Sfx.click(); buzz(10); }
    });
  }
  drawFieldPicker() {
    const u = E.back(clamp((G.t - this.fieldAt) / .3, 0, 1)), hd = this.hand;
    ctx.fillStyle = `rgba(5,8,24,${.6 * u})`; ctx.fillRect(0, 0, 720, G.H);
    popAt(360, 650, .85 + .15 * u, u * 2, () => {
      panel(26, 160, 668, 1010, 34); T('CHOOSE YOUR FIELD', 360, 214, 38, '#ffd23f', 'center', { sh: 1 });
      circ(650, 206, 26, '#ff4d5e'); T('X', 650, 208, 26, '#fff', 'center');
      FIELD_LIST.forEach((n, i) => {
        const c = this.fieldCard(i), cur = this.fset && this.fset.name === n, k = .86;
        panel(c.x - 100, c.y - 102, 200, 204, 20, cur ? '#3a4bb8' : '#232c63', cur ? '#1f2a7a' : '#141a40', cur ? '#ffd23f' : 'rgba(255,255,255,.16)');
        const ox = c.x, oy = c.y - 20;
        ctx.beginPath(); ctx.ellipse(ox, oy, FLD.a * k, FLD.b * k, 0, 0, TAU); ctx.fillStyle = '#2f9d4c'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(ox, oy, 27.4 * k, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#e2cd96'; ctx.fillRect(ox - 2.5, oy - 9 * k, 5, 18 * k);
        for (const [deg, rf] of FIELDS[n]) {
          const th = deg * Math.PI / 180, x = FLD.a * rf * Math.sin(th) * hd, z = FLD.cz + FLD.b * rf * Math.cos(th);
          circ(ox + x * k, oy - (z - 10) * k, 5, '#10143a'); circ(ox + x * k, oy - (z - 10) * k, 3.8, '#ffd23f');
        }
        circ(ox, oy + 10 * k, 3.6, '#fff');
        const far = FIELDS[n].filter(s => s[1] > .7).length, near = FIELDS[n].filter(s => s[1] < .28).length;
        T(far + ' DEEP  ·  ' + (9 - far - near) + ' RING' + (near ? '  ·  ' + near + ' CATCHING' : ''), c.x, c.y + 62, 10.5, '#9fd0ff', 'center', { it: false, w: 800, max: 186 });   // what the set is for
        T(n, c.x, c.y + 84, 15, cur ? '#ffd23f' : '#fff', 'center', { it: false, w: 900, max: 186 });
      });
    });
  }
  startBall() { this.resetBall(); this.dl = null; this.ai = null; this.lock = null; this.duck = false; this.loft = false; this.pwK = 1; this.drag = null; this.setPhase('aim'); }
  setCard(i) { if (i !== this.card) { this.card = i; Sfx.click(); buzz(8); } }
  /* BOWL: the bowler waits at his mark while you stop the needle (take your time); then he runs in and bowls */
  startRunup() { if (this.ph !== 'aim') return; Sfx.click(); buzz(12); this.lock = null; this.drag = null; this.setPhase('meter'); }
  meterU(t) { const p = this.bowl.spin ? 1.3 : 1.15, q = (t / p) % 1; return q < .5 ? q * 2 : 2 - q * 2; }
  lockMeter(auto) {
    const u = this.meterU(this.pt), a = accOf(u);
    if (auto) Object.assign(a, { z: 3, nb: 0, wild: 0, lab: 'TOO SLOW', col: '#ff4d5e' });   // never stopped it: a loose ball
    this.lock = Object.assign({ u, t: 0 }, a);
    if (a.z === 0) Sfx.star(); else Sfx.click();
    buzz(a.z === 0 ? 24 : 10);
  }
  release() {
    if (!this.lock) this.lockMeter(true);
    this.dl = this.genDeliv();
    const sb = this.storm && this.storm.k === 'bowl';
    if (sb) {                                               // a storm ball: always a fair delivery, and the batter can barely read it
      const dl = this.dl, hd = this.hand; dl.storm = true; dl.nb = false;
      if (dl.wide) { const d = clamp(dl.xc * hd, -.6, .75) * hd - dl.xc; dl.xc += d; dl.xb += d; dl.wide = false; }
    }
    this.ai = this.aiPlan(); this.duck = !!this.ai.duck;
    if (sb && !this.ai.leave) { const a = this.ai; a.th = Math.min(1.1, a.th + .4); const sg = a.dms >= 0 ? 1 : -1; a.dms = Math.random() < .3 ? sg * rand(190, 260) : a.dms * 1.25 + sg * 30; a.at = this.dl.T + a.dms / 1000; a.pw = (a.pw || 1) * .85; }   // beaten about a third of the time, otherwise just a little late or early
    super.release();
  }
  genDeliv() {
    const sp = this.bowl.spin, cd = this.cd, a = this.lock, m = this.mark;
    const err = [[.03, .15], [.1, .55], [.26, 1.25], [.45, 2.1]][a.z];
    const zb = clamp(m.z + gauss() * err[1], 1.3, 11.6);
    const xb = m.x + gauss() * err[0] + (a.wild ? rand(.35, .7) * (Math.random() < .7 ? 1 : -1) : 0);
    const T = (sp ? rand(1.2, 1.32) : rand(.8, .88)) * cd.t;
    const hd = this.hand, drift = (cd.turn ? (cd.mv || 0) * rand(.28, .5) : cd.sw ? cd.mv * rand(.16, .3) : cd.skid ? rand(-.04, .04) : rand(-.05, .05)) * hd;   // in / away: relative to the batter
    const xc = xb + drift, yc = heightAt(zb) * (sp ? .88 : 1) * (cd.skid ? .72 : 1);
    const nb = !!a.nb, wide = !nb && (xc * hd > 1.02 || xc * hd < -.82);
    const v1 = ((19.3 - zb) + (zb - 1) / .88) / T, t1 = (19.3 - zb) / v1, v2 = v1 * .88, t2 = T - t1;
    return { T, type: cd.n, cd, zb, yc, xc, xb, x0: this.relX, wide, nb, free: this.freeHit, acc: a.z, t1, t2, v2, vy: (yc + 4.9 * t2 * t2) / t2, loop: sp ? 2.2 : .4, sw: cd.sw ? cd.sw * rand(.8, 1.1) * hd : 0 };
  }

  /* ---------- the AI batter ---------- */
  aiPlan() {
    const dl = this.dl, cd = dl.cd, k = this.d / 2, zi = zoneOf(dl.zb), hd = this.hand, x = dl.xc * hd, c = this.cfg;   // x: + is his off side
    const left = Math.max(1, this.total - this.balls), rrr = c.target ? (q => c.maxRate ? q > 18 ? 5 : Math.min(c.maxRate, q) : q)((c.target - this.runs) / left * 6) : 7.5 + c.d * 1.5, wl = c.wk - this.wk;   // batting first: a par rate
    // how hard this ball is to play
    let th = [.8, .3, .55, .32, .55][zi];
    if (Math.abs(x) < .16) th += .08; else if (x > .16 && x < .62) th += .14; else if (x < -.2) th -= .2; else th -= .1;
    th += (this.condTh ? this.condTh() : 0) + cd.th + [.18, .04, -.08, -.2][dl.acc];
    if (this.bowl.arm !== this.lastArm) th += .05;                 // a new angle to get used to
    if ((this.bowl.arm === 'L') === (hd > 0) && x > .16 && x < .62) th += .04;   // angled across him (left-armer to a right-hander, or the other way)
    this.lastArm = this.bowl.arm;
    // variation: the same ball again gets read (same card and length counts double); a change of pace or a wrong'un can fool them
    const key = cd.n + zi, h = this.hist, prev = h[h.length - 1] || '';
    const seen = h.slice(-3).reduce((a, q) => a + (q === key ? 1 : q.startsWith(cd.n) ? .5 : 0), 0);
    th -= seen * .09;
    if (prev && !prev.startsWith(cd.n)) th += .05;
    let fooled = 0;
    if (cd.slow && prev && !prev.startsWith('SLOWER')) fooled = 1;
    if (cd.wrong && prev.startsWith('LEG-BREAK')) fooled = 1;
    if (cd.skid && (prev.startsWith('OFF') || prev.startsWith('LEG'))) fooled = 1;
    if (fooled && Math.random() < .3 + k * .35) fooled = 0;   // good batters pick it
    th = clamp(th + fooled * .2, .05, 1.1);
    h.push(key); if (h.length > 6) h.shift();
    // intent: chase the rate, slog on a free hit, careful when the last pair is in
    const agg = clamp(clamp((rrr - 6.5) / 7, 0, 1) * .8 + (left <= 6 ? .15 : 0) + (dl.free ? .7 : 0) - (wl <= 1 ? .2 : 0), 0, 1);
    const plan = { th, agg, fooled };
    if (dl.wide) return Object.assign(plan, { leave: 1 });
    if (x > .55 && !dl.free && Math.random() < .75 - agg * .6) return Object.assign(plan, { leave: 1 });
    if (zi === 4 && dl.yc > 1.2 && Math.random() < .6 - agg * .45) return Object.assign(plan, { leave: 1, duck: 1 });
    if (fooled && cd.skid && Math.random() < .35) return Object.assign(plan, { leave: 1 });     // shoulders arms to the arm ball
    // timing: further off on a harder ball, and early against a slower ball they didn't see coming
    const sig = lerp(125, 62, k) * (.45 + th * .75) * (fooled ? 1.4 : 1) * Math.max(.6, 1 - seen * .12);
    const dms = (cd.slow && fooled ? -sig * .9 : 0) + gauss() * sig;
    // shot: pull or cut the short ball, dig out the yorker, flick, drive; then look for a gap
    const men = this.field.filter(f => f.role === 'deep').length;               // he sees your field: few men out, he goes over the top; plenty, he keeps it down
    const loft = Math.random() < clamp(.12 + (4 - men) * .06 + agg * .62 + [-.3, .16, 0, .1, .05][zi] - th * .15, 0, .95) * .65;   // lofts are rarer now (players have to earn theirs)
    let phi;
    if (zi >= 3) phi = x > .25 ? rand(1.1, 1.6) : rand(-1.5, -.9);
    else if (zi === 0) phi = rand(-.25, .25);
    else if (x < -.15) phi = rand(-1.15, -.6);
    else if (x > .3) phi = rand(.45, 1.05);
    else phi = rand(-.5, .5);
    phi *= hd;                                               // from his side to the field's
    if (Math.random() < .3 + k * .55) phi = this.findGap(phi, loft);
    if (cd.wrong && fooled) phi += rand(.35, .6) * (Math.random() < .5 ? 1 : -1);   // plays for turn that isn't there
    const pw = !loft && th > .62 && agg < .35 ? .55 : 1 + k * .06;                    // blocks a tough ball, otherwise goes through with it
    return Object.assign(plan, { at: dl.T + dms / 1000, dms, phi, loft, pw });
  }
  /* the AI batter's running: every safe run, and when chasing hard sometimes one more */
  aiRuns(ev) {
    const a = this.ai ? this.ai.agg || 0 : 0, margin = ev.total - (ev.runs + 1) * RUN_T;      // how close one more run would be
    const extra = ev.runs < 3 && margin > -.25 && Math.random() < .15 + a * .4 ? 1 : 0;      // only a close call, and more often when chasing hard
    return Math.min(3, ev.runs + extra);
  }
  findGap(phi, loft) {
    const fs = this.field.filter(f => loft ? f.role === 'deep' : f.role === 'ring');
    let best = phi, bs = -1;
    for (let j = -4; j <= 4; j++) {
      const a = phi + j * .13; if (Math.abs(a) > 1.9) continue;
      let gap = 9; for (const f of fs) gap = Math.min(gap, Math.abs(Math.atan2(f.x, f.z) - a));
      const s = gap - Math.abs(j) * .03; if (s > bs) { bs = s; best = a; }
    }
    return best;
  }
  edgeP() {
    const x = this.dl.xc * this.hand, away = (this.dl.cd.mv || 0) > 0 ? .1 : 0;
    return (1 + .45 * this.slips()) * (x > .12 && x < .75 ? .15 + away : Math.abs(x) <= .12 ? .07 : .03) + (this.ai ? this.ai.th * .1 : 0) + (this.dl.storm ? .1 : 0);
  }
  update(dt) {
    super.update(dt);
    if (this.lock) this.lock.t += dt;
    const a = this.ai;
    if (this.ph === 'flight' && a && !a.leave && !this.swung && this.bT >= a.at) { this.loft = a.loft; this.pwK = a.pw; this.strike(a.dms, a.phi); }
  }

  /* ---------- results ---------- */
  outcome(o) {
    const dl = this.dl; o = Object.assign({}, o);
    if (dl && dl.nb && !o.wide) o.nb = 1;
    if (o.wk && o.wk !== 'RUN OUT' && dl && (dl.free || o.nb)) o = { runs: 0, nb: o.nb, saved: o.wk };   // can't be out off a no-ball or a free hit (except run out)
    const sp = this.spells[this.bi] || {}, ex = o.wide || o.nb ? 1 : 0;
    const bw = o.wk && o.wk !== 'RUN OUT';                   // a run-out is not the bowler's wicket
    if (!ex) sp.b = (sp.b || 0) + 1; sp.r = (sp.r || 0) + ex + (o.runs || 0); if (bw) sp.w = (sp.w || 0) + 1; this.st.ex += ex;
    if (bw) this.wkRow++; else if (!ex) this.wkRow = 0;
    super.outcome(o);
    this.freeHit = o.nb ? true : o.wide ? this.freeHit : false;                             // a free hit carries over a wide
  }
  present(o, reg) {
    const dl = this.dl, cd = dl ? dl.cd : {};
    if (o.wide) { Sfx.groan(); return { title: 'WIDE', sub: '+1 RUN' + (this.freeHit ? '  ·  STILL A FREE HIT' : ''), col: '#9fe3ff', dur: 1.5, big: true, cut: 'umpire', sign: 'WD' }; }
    if (o.wk) {
      const ht = this.wkRow >= 3; Sfx.cheer(.62, 3); buzz(80); this.cheerT = 2; this.confetti(); this.shake = 8;
      return { title: ht ? 'HAT-TRICK!' : o.wk === 'BOWLED' ? 'BOWLED!' : o.wk === 'CAUGHT BEHIND' ? 'EDGED!' : 'WICKET!', sub: o.wk === 'CAUGHT' ? 'CAUGHT AT ' + reg : o.wk === 'BOWLED' ? (this.ai && this.ai.fooled ? 'FOOLED BY THE ' + (cd.full || cd.n) : 'CLEAN BOWLED') : 'CAUGHT BEHIND', col: '#ffd23f', dur: 2.2, big: true, cut: 'bowler', burst: true };
    }
    const r = o.runs || 0, nbs = o.nb ? 'OFF A NO BALL  ·  FREE HIT NEXT' : '';
    if (o.saved) { Sfx.groan(); return { title: 'NOT OUT!', sub: (o.saved === 'BOWLED' ? 'BOWLED' : 'CAUGHT') + ' OFF A ' + (o.nb ? 'NO BALL' : 'FREE HIT'), col: '#ff9d3d', dur: 1.8, big: true, cut: 'umpire', sign: o.nb ? 'NB' : 'FH' }; }
    if (o.six) { Sfx.groan(); buzz(40); this.fireworks(5); return { title: 'SIX!', col: '#ff4d5e', sub: nbs || pick(['OVER ' + reg + '!', 'INTO THE STANDS', 'THAT ONE HURTS']), dur: 1.9, big: true, cut: 'hero', img: this.heroImg }; }
    if (o.four) { Sfx.groan(); return { title: 'FOUR!', col: '#ff9d3d', sub: nbs || 'THROUGH ' + reg, dur: 1.55, big: true, cut: 'umpire', sign: '4' }; }
    if (o.nb) { Sfx.groan(); return { title: 'NO BALL', sub: '+' + (r + 1) + (r ? ' RUNS' : ' RUN') + '  ·  FREE HIT NEXT', col: '#ff9d3d', dur: 1.7, big: true, cut: 'umpire', sign: 'NB' }; }
    if (r > 0) { Sfx.tick(); return { title: r + (r > 1 ? ' RUNS' : ' RUN'), col: '#ffffff', dur: .85 }; }
    this.st.dot++; Sfx.cheer(.22, 1.1);
    const a = this.ai || {};
    const how = a.duck ? 'DUCKED UNDER IT' : a.leave ? 'LEFT ALONE' : this.tfb && this.tfb.q === 'miss' ? (a.fooled ? 'FOOLED BY THE ' + (cd.full || cd.n) : 'BEATEN!') : 'GREAT STOP';
    return { title: 'DOT BALL', col: '#5dff9b', dur: 1, sub: how };
  }
  overEnd(rs) { if (rs === 0) { this.st.maid++; this.toast('MAIDEN OVER!', 'NOT A RUN CONCEDED', '#ffd23f', 2.6); } }
  nextBall() {
    super.nextBall();
    if (this.ph === 'end') return;
    const o = this.lastO || {}, r = Math.random();             // the batter shows off after a boundary, or asks for more after a dot
    if (!this.outB && (o.four || o.six) && r < .55) this.emote('batter', pick(['emo_flex', 'emo_dance']), .9);
    else if (!o.wk && !o.wide && !o.nb && !o.runs && r < .22) this.emote('batter', 'emo_beckon', .9);
    if (this.overDone) {                                    // new over: the last bowler rests; suggest the other kind of bowler
      this.lastB = this.bi; const was = BOWLERS[this.bi] || BOWLERS[0];
      this.pickI = BOWLERS.findIndex((b, j) => j !== this.lastB && b.spin !== was.spin); this.setPhase('pick');
    }
    if (this.freeHit) this.toast('FREE HIT', 'THEY CANNOT BE OUT THIS BALL', '#ff9d3d');
    if (this.wkRow === 2) this.toast('ON A HAT-TRICK!', 'ONE MORE WICKET', '#ffd23f');
  }
  finish(won) {
    if (won && this.runs >= this.cfg.target - 1) won = false;                              // a tie is not a win
    super.finish(won);
  }
  endBanner(won) {
    const c = this.cfg, allOut = this.wk >= c.wk, m = c.target - 1 - this.runs, tie = !won && this.runs === c.target - 1;
    if (won) return { title: 'VICTORY!', sub: allOut ? 'ALL OUT FOR ' + this.runs : 'DEFENDED BY ' + m + (m === 1 ? ' RUN' : ' RUNS'), col: '#ffd23f', cut: 'bowler' };
    return { title: tie ? 'TIED!' : 'DEFEAT', sub: tie ? 'SO CLOSE' : 'THEY WON WITH ' + (this.total - this.balls) + ' BALLS LEFT', col: '#ff4d5e', cut: 'hero' };
  }

  /* ---------- input ---------- */
  pickX(i) { return 196 + (i % 2) * 328; }                  // bowler cards, two by two
  pickY(i) { return Math.max(150, G.H * .19) + 250 + (i >> 1) * 330; }
  markScreen() { return { x: P.x(this.mark.x, this.mark.z), y: P.y(0, this.mark.z) }; }
  setMarkScreen(sx, sy) {                                    // ground point under the finger, kept on the pitch
    const lo = P.y(0, P.cam ? 1.3 : 11.5), hi = P.y(0, P.cam ? 11.5 : 1.3), g = P.ground(sx, clamp(sy, Math.min(lo, hi), Math.max(lo, hi)));
    this.mark.z = clamp(g.z, 1.3, 11.5); this.mark.x = clamp(g.x, -1.2, 1.5);
  }
  input(LB) {
    const H = G.H, ph = this.ph, s = Input.swipe;
    if (ph === 'hit') { if (this.hit && this.hit.tr && !this.hit.tr.res && (Input.press || Input.space || Input.enter)) { this.diveTap = true; Input.press = null; Input.tap = null; } return; }
    if (this.fieldUI) { if (ph !== 'aim') this.fieldUI = false; else { this.fieldInput(); return; } }
    if (ph === 'aim' && (inBox(Input.press, 86, 257, 152, 206) || Input.keys.f)) { this.fieldUI = true; this.fieldAt = G.t; Input.press = null; Input.keys.f = false; Sfx.click(); return; }
    if (ph === 'pick') {
      if (s && s.key) { if (s.dx) this.pickI ^= 1; if (s.dy) this.pickI ^= 2; Sfx.tick(); }
      if (Input.num >= 1 && Input.num <= 4) this.choose(Input.num - 1);
      else if (Input.space || Input.enter) this.choose(this.pickI);
      else if (this.pt > .45) for (let i = 0; i < 4; i++) if (inBox(Input.tap, this.pickX(i), this.pickY(i), 300, 310)) { Input.tap = null; this.choose(i); }
      return;
    }
    if (ph === 'aim') {
      if (Input.num >= 1 && Input.num <= 4) this.setCard(Input.num - 1);
      for (let i = 0; i < 4; i++) if (inBox(Input.press, cardX(i), H - CARD_Y, 166, 116)) { this.setCard(i); Input.press = null; }
      if (s && s.key) {                                      // arrows move the marker the way they point on screen
        const k = P.cam ? -1 : 1;
        this.mark.x = clamp(this.mark.x + Math.sign(s.dx) * .12 * k, -1.2, 1.5); this.mark.z = clamp(this.mark.z - Math.sign(s.dy) * .45 * k, 1.3, 11.5); Sfx.tick();
      }
      const pr = Input.press;
      if (pr && pr.y > 150 && pr.y < H - 300) {                     // drag the marker (or tap somewhere to move it there)
        const ms = this.markScreen(); this.drag = { ox: ms.x - pr.x, oy: ms.y - pr.y };
        if (Math.hypot(this.drag.ox, this.drag.oy) > 110) this.drag.ox = this.drag.oy = 0;
      }
      if (this.drag && Input.down) this.setMarkScreen(Input.x + this.drag.ox, Input.y + this.drag.oy);
      if (!Input.down) this.drag = null;
      if (inBox(Input.press, LB.x, LB.y, 400, LB.h + 14) || Input.space || Input.enter) this.startRunup();
      return;
    }
    if (ph === 'meter' && this.pt > .15 && (Input.press || Input.space || Input.enter)) { this.lockMeter(); this.setPhase('runup'); }   // needle set: he runs in
  }

  /* ---------- drawing ---------- */
  underlay() {                                               // length bands on the pitch while aiming
    const ph = this.ph; if (ph !== 'aim' && ph !== 'runup') return;
    const a = ph === 'aim' ? 1 : Math.max(0, 1 - this.pt * 2), zi = zoneOf(this.mark.z); if (a <= 0) return;
    const q = (x, z) => [P.x(x, z), P.y(0, z)], b = [1.3, 2.5, 5, 8, 9.5, 11.6];
    ctx.save(); ctx.globalAlpha = a;
    const p = [q(-1.5, b[zi]), q(1.5, b[zi]), q(1.5, b[zi + 1]), q(-1.5, b[zi + 1])];
    ctx.fillStyle = ZONES[zi][2]; ctx.globalAlpha = a * (.2 + Math.sin(G.t * 4) * .06);
    ctx.beginPath(); p.forEach(v => ctx.lineTo(v[0], v[1])); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = a * .7; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([6, 7]);
    for (const z of b.slice(1, 5)) { ctx.beginPath(); ctx.moveTo(...q(-1.5, z)); ctx.lineTo(...q(1.5, z)); ctx.stroke(); }
    ctx.setLineDash([]);
    ZONES.forEach((zn, i) => {
      const zc = (b[i] + b[i + 1]) / 2, on = i === zi;
      ctx.globalAlpha = a * (on ? 1 : .6);
      T(zn[1] === 'GOOD LENGTH' ? 'GOOD' : zn[1], P.x(P.cam ? -1.62 : 1.62, zc) + 8, P.y(0, zc), Math.max(12, P.s(zc) * .19) * (on ? 1.15 : 1), on ? zn[2] : '#fff', 'left', { st: '#141033', sw: 4 });
    });
    ctx.restore();
  }
  overlay() {                                                // the aiming marker and where the ball will go after it bounces
    const ph = this.ph; if (ph !== 'aim' && ph !== 'runup') return;
    const hd = this.hand, m = this.mark, cd = this.cd, drift = (cd.turn ? cd.mv * .38 : cd.sw ? cd.mv * .22 : 0) * hd, xe = m.x + drift, xr = xe * hd;
    const hits = Math.abs(xe) < .14, wide = xr > 1.02 || xr < -.82, a = ph === 'aim' ? 1 : .55;
    ctx.save(); ctx.globalAlpha = a;
    ctx.strokeStyle = wide ? '#ff4d5e' : hits ? '#5dff9b' : '#ffffff'; ctx.lineWidth = 4; ctx.setLineDash([9, 8]); ctx.lineDashOffset = -G.t * 40;
    ctx.beginPath(); for (let i = 0; i <= 12; i++) { const u = i / 12, z = lerp(m.z, 0, u), x = m.x + drift * (cd.turn ? Math.min(1, u * 1.6) : u * u); ctx.lineTo(P.x(x, z), P.y(0, z)); } ctx.stroke();
    ctx.setLineDash([]);
    const ms = this.markScreen(), s = P.s(m.z), pu = 1 + Math.sin(G.t * 6) * .08, held = this.drag && Input.down ? 1.25 : 1, rx = Math.max(30, .46 * s) * pu * held, ry = rx * Math.max(.3, P.h / P.dep(m.z));
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(ms.x, ms.y + 3, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,210,63,.32)'; ctx.beginPath(); ctx.ellipse(ms.x, ms.y, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ms.x - rx * 1.35, ms.y); ctx.lineTo(ms.x - rx * .45, ms.y); ctx.moveTo(ms.x + rx * .45, ms.y); ctx.lineTo(ms.x + rx * 1.35, ms.y); ctx.stroke();
    circ(ms.x, ms.y, 6, '#fff'); circ(ms.x, ms.y, 3, '#ff4d5e');
    if (ph === 'aim') {                                       // tag above the marker: length and line
      const ln = wide ? 'WIDE!' : hits ? 'HITTING THE STUMPS' : xr > 0 ? (xr > .6 ? 'WIDE OF OFF STUMP' : 'OUTSIDE OFF') : 'DOWN LEG';
      const lab = ZONES[zoneOf(m.z)][1] + '  ·  ' + ln, ty = P.cam ? G.H - CARD_Y - 125 : ms.y - ry - 34;   // from the bowler's end it would hide the full lengths: park it above the cards
      ctx.font = `italic 900 19px ${FONT}`; const w = Math.min(560, ctx.measureText(lab).width + 34), tx = P.cam ? 360 : clamp(ms.x, w / 2 + 10, 710 - w / 2);
      ctx.fillStyle = 'rgba(8,12,40,.82)'; rr(tx - w / 2, ty - 19, w, 38, 19); ctx.fill();
      T(lab, tx, ty + 1, 19, wide ? '#ff8f8f' : hits ? '#5dff9b' : '#fff', 'center', { max: w - 24 });
    }
    ctx.restore();
  }
  cardIcon(cd, x, y, col) {                                  // little diagram of the ball's path, bowler at the top, batter at the bottom
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round';
    const mv = cd.mv || 0;
    ctx.fillStyle = 'rgba(226,205,150,.35)'; ctx.fillRect(-14, -26, 28, 52); ctx.fillStyle = col;
    if (cd.wrong) { ctx.globalAlpha = .35; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 6); ctx.lineTo(16, 24); ctx.stroke(); ctx.globalAlpha = 1; }
    if (cd.slow) ctx.setLineDash([5, 6]);
    ctx.beginPath(); ctx.moveTo(-mv * 2, -26);
    if (cd.sw) { ctx.quadraticCurveTo(-mv * 18, -6, 0, 6); ctx.lineTo(mv * 12, 24); }
    else if (cd.turn) { ctx.lineTo(0, 6); ctx.lineTo(mv * 18, 24); }
    else ctx.lineTo(0, 24);
    ctx.stroke(); ctx.setLineDash([]);
    if (cd.turn) { ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 6, 7, -2.5, 1.2); ctx.stroke(); }
    if (cd.t < .95) for (let i = -1; i <= 1; i += 2) { ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(i * 12, -20); ctx.lineTo(i * 12, -4); ctx.stroke(); }
    const ex = cd.sw ? mv * 12 : cd.turn ? mv * 18 : 0; circ(ex, 24, 6, '#ff4d5e');
    ctx.restore();
  }
  drawCards(H) {
    const y = H - CARD_Y, t = this.pt, set = this.set;
    set.forEach((cd, i) => {
      const u = E.back(stag(t, i, .05, .3)); if (u <= 0) return;
      const sel = i === this.card, x = cardX(i), lift = sel ? -12 - Math.sin(G.t * 4) * 2 : 0;
      const seen = this.hist.slice(-2).filter(k => k.startsWith(cd.n)).length >= 2;
      ctx.save(); ctx.translate(x, y + lift + (1 - u) * 70); ctx.scale(.7 + .3 * u, .7 + .3 * u); ctx.globalAlpha *= Math.min(1, u * 2);
      if (sel) { ctx.fillStyle = 'rgba(255,210,63,.25)'; rr(-90, -64, 180, 128, 24); ctx.fill(); }
      panel(-80, -56, 160, 112, 18, sel ? '#3a4bb8' : '#232c63', sel ? '#1f2a7a' : '#141a40', sel ? '#ffd23f' : 'rgba(255,255,255,.18)');
      this.cardIcon(cd, 0, -14, sel ? '#ffd23f' : '#cfd6ff');
      T(cd.n, 0, 34, 19, '#fff', 'center', { max: 146 });
      if (G.kb) T('' + (i + 1), -62, -38, 16, '#9fb0ff', 'center', { it: false });
      if (seen) { ctx.rotate(.12); ctx.fillStyle = '#ff4d5e'; rr(16, -70, 74, 26, 13); ctx.fill(); T('READ IT', 53, -57, 13, '#fff', 'center', { it: false, w: 900 }); }
      ctx.restore();
    });
    const cd = this.cd; ctx.globalAlpha = clamp(t / .3, 0, 1);
    T(cd.d, 360, y - 82, 17, '#cfd6ff', 'center', { it: false, w: 800, st: '#141033', sw: 4 }); ctx.globalAlpha = 1;
  }
  drawMeter(H) {
    const lk = this.lock, live = this.ph === 'meter', fade = live ? 1 : lk ? 1 - clamp((lk.t - .9) / .4, 0, 1) : 0; if (fade <= 0) return;
    const y = P.cam ? 330 : H - CARD_Y, w = 560, x0 = 80, u = lk ? lk.u : this.meterU(this.pt), ui = live ? E.back(clamp(this.pt / .22, 0, 1)) : 1;   // from the bowler's end the meter sits up top, clear of the bowler
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(360, y); ctx.scale(ui, ui); ctx.translate(-360, -y);
    panel(40, y - 74, 640, 150, 26);
    const g = ctx.createLinearGradient(x0, 0, x0 + w, 0), st = [[0, '#ff4d5e'], [.07, '#ff4d5e'], [.07, '#ff9d3d'], [.18, '#ff9d3d'], [.18, '#ffd84a'], [.34, '#ffd84a'], [.34, '#3ddc84'], [.45, '#3ddc84'], [.45, '#b6ff7a'], [.55, '#b6ff7a'], [.55, '#3ddc84'], [.66, '#3ddc84'], [.66, '#ffd84a'], [.82, '#ffd84a'], [.82, '#ff9d3d'], [.93, '#ff9d3d'], [.93, '#ff4d5e'], [1, '#ff4d5e']];
    st.forEach(s => g.addColorStop(s[0], s[1]));
    ctx.fillStyle = '#141033'; rr(x0 - 5, y - 5, w + 10, 40, 20); ctx.fill();
    ctx.fillStyle = g; rr(x0, y, w, 30, 15); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; rr(x0 + 6, y + 3, w - 12, 9, 5); ctx.fill();
    T('WAYWARD', x0 + 4, y + 50, 13, '#ff8f8f', 'left', { it: false, w: 800 }); T('PERFECT', 360, y + 50, 13, '#b6ff7a', 'center', { it: false, w: 800 }); T('NO BALL', x0 + w - 4, y + 50, 13, '#ff8f8f', 'right', { it: false, w: 800 });
    const nx = x0 + u * w, bump = lk ? 1 + Math.sin(clamp(lk.t / .25, 0, 1) * Math.PI) * .35 : 1;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#141033'; ctx.lineWidth = 3;
    ctx.save(); ctx.translate(nx, y + 15); ctx.scale(bump, bump); rr(-7, -27, 14, 54, 6); ctx.fill(); ctx.stroke(); ctx.restore();
    if (lk) {
      if (lk.z === 0 && lk.t < .6) for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, d = 18 + E.out(lk.t / .6) * 60; sparkle(nx + Math.cos(an) * d, y + 15 + Math.sin(an) * d * .6, 10 * (1 - lk.t / .6) + 2, i % 2 ? '#fff' : '#ffe36b', lk.t * 6); }
      popText(lk.lab, 360, y - 40, 34, lk.col, lk.t, { st: '#141033', gap: .02, dur: .26 });
    } else T('TAP IN THE GREEN!', 360, y - 40, 28 * (1 + Math.sin(G.t * 14) * .04), '#fff', 'center', { st: '#141033' });
    ctx.restore();
  }
  drawPick(H) {
    const t = this.pt, y = H * .24, up = clamp(t / .3, 0, 1), c = this.cfg;
    ctx.fillStyle = `rgba(6,8,30,${.78 * up})`; ctx.fillRect(0, 142, 720, H - 142);
    const ty = Math.max(150, H * .19) + 20;
    popText('OVER ' + (Math.floor(this.balls / 6) + 1) + ' OF ' + c.overs, 360, ty, 28, '#9fb0ff', t, { gap: .015 });
    popText('CHOOSE YOUR BOWLER', 360, ty + 50, 44, '#fff', t - .08, { sh: 1, gap: .018, max: 640 });
    BOWLERS.forEach((b, i) => {
      const u = stag(t - .2, i, .07, .34), x = this.pickX(i), cy = this.pickY(i), sel = i === this.pickI, sp = this.spells[i], rest = i === this.lastB;
      const shake = rest && this.restAt ? Math.sin((G.t - this.restAt) * 50) * 9 * Math.max(0, 1 - (G.t - this.restAt) / .35) : 0;
      popAt(x, cy, .6 + .4 * E.back(u), u * 2, () => {
        ctx.save(); ctx.translate(shake, 0);
        if (sel && !rest) { ctx.strokeStyle = `rgba(255,210,63,${.6 + Math.sin(G.t * 6) * .35})`; ctx.lineWidth = 6; rr(x - 156, cy - 156, 312, 312, 28); ctx.stroke(); }
        panel(x - 150, cy - 150, 300, 300, 24, sel && !rest ? '#33419a' : '#232c63', sel && !rest ? '#1b2466' : '#141a40');
        const gl = ctx.createRadialGradient(x, cy - 50, 10, x, cy - 50, 110); gl.addColorStop(0, b.c + '55'); gl.addColorStop(1, b.c + '00'); ctx.fillStyle = gl; ctx.fillRect(x - 150, cy - 150, 300, 200);
        groundShadow(x, cy + 30, 36, .3);                   // each bowler is his own man: the rig of the player art, in your kit
        Puppet.draw('player', sel ? 'ready' : 'stand', G.t + i * 1.3, x, cy + 30, 136, { az: 90, el: 6, team: ME.c1, look: myLook(i + 1, 3), mirror: b.arm === 'L' });
        T(b.k, x, cy + 62, 34, b.c, 'center', { st: '#141033', sw: 5 });
        T(b.n + '  ·  ' + b.d, x, cy + 96, 14, '#fff', 'center', { it: false, w: 800, max: 276 });
        T(sp.b ? Math.floor(sp.b / 6) + '.' + sp.b % 6 + ' OV  ·  ' + sp.r + ' RUNS  ·  ' + sp.w + ' WKT' : 'FRESH', x, cy + 124, 14, sp.w ? '#ffd23f' : '#cfd6ff', 'center', { it: false, w: 800, max: 270 });
        if (G.kb) T('' + (i + 1), x - 128, cy - 128, 18, '#9fb0ff', 'center', { it: false });
        if (rest) { ctx.fillStyle = 'rgba(10,12,36,.62)'; rr(x - 150, cy - 150, 300, 300, 24); ctx.fill(); ctx.save(); ctx.translate(x, cy - 30); ctx.rotate(-.12); ctx.fillStyle = '#ff4d5e'; rr(-84, -20, 168, 40, 20); ctx.fill(); T('RESTING', 0, 1, 22, '#fff'); ctx.restore(); T('BOWLED THE LAST OVER', x, cy + 20, 13, '#cfd6ff', 'center', { it: false, w: 800 }); }
        ctx.restore();
      });
    });
    ctx.globalAlpha = clamp((t - .6) / .3, 0, 1) * (.65 + Math.sin(G.t * 5) * .35);
    T(G.kb ? 'ARROWS TO CHOOSE  ·  ENTER' : 'TAP A BOWLER', 360, this.pickY(2) + 190, 22, '#fff', 'center', { it: false, w: 800 }); ctx.globalAlpha = 1;
  }
  controls(LB, H) {
    const ph = this.ph;
    if (ph === 'aim') {
      this.drawCards(H);
      Btn(LB.x, LB.y, 400, LB.h, 'BOWL!', { c: '#ffc21a', sub: 'THEN STOP THE NEEDLE IN THE GREEN', fs: 50, sfs: 15, nokb: 1, pulse: 1, in: clamp(this.pt / .3, 0, 1) });
      if (G.kb) T('ARROWS = AIM     1-4 = BALL     SPACE = BOWL     ESC = PAUSE', 360, H - 18, 15, '#9fd0ff', 'center', { it: false, w: 800 });
    }
    if (ph === 'meter' || this.lock) this.drawMeter(H);
    if (ph === 'meter' && G.kb) T('SPACE = STOP THE NEEDLE', 360, H - 18, 15, '#9fd0ff', 'center', { it: false, w: 800 });
    if (ph === 'pick') this.drawPick(H);
    if (this.fieldUI && ph === 'aim') this.drawFieldPicker();
  }
}

/* how-to-play for bowling (first bowling match, and from the menu) */
function bowlHelpPanel(y, t) {
  if (t === undefined) t = 9;
  const up = clamp(t / .3, 0, 1);
  const rows = [
    ['PICK A BALL', 'Choose a delivery card. Mix them up: a batter who sees the same ball twice starts to read it.'],
    ['AIM IT', 'Drag the marker to where the ball should land. The dotted line shows where it goes after the bounce.'],
    ['HIT THE GREEN', 'Press BOWL, then tap as the needle crosses the green. Too far right is a no-ball and a free hit.'],
    ['TAKE WICKETS', 'Hit the stumps, find the edge, or tempt a big shot to a fielder. Keep them short of the target.']
  ];
  popAt(360, y + 400, .84 + .16 * E.back(up), up * 2, () => {
    panel(36, y, 648, 800, 34); popText('HOW TO BOWL', 360, y + 54, 46, '#ffd23f', t - .1, { sh: 1, gap: .025 });
    if (G.kb) T('KEYBOARD:  ARROWS = AIM     1-4 = BALL     SPACE = BOWL / STOP', 360, y + 100, 15, '#9fd0ff', 'center', { it: false, w: 800 });
    rows.forEach((r, i) => {
      const u = E.out(stag(t - .22, i, .1, .34)); if (u <= 0) return;
      const ry = y + 120 + i * 142, ix = 112, iy = ry + 56;
      ctx.save(); ctx.globalAlpha = u; ctx.translate((1 - u) * 110, 0);
      ctx.fillStyle = 'rgba(255,255,255,.07)'; rr(60, ry, 600, 128, 22); ctx.fill();
      circ(ix, iy, 44 * E.back(u), '#2f6bff');
      ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      if (i === 0) { const f = Math.sin(G.t * 3) * .15; for (let k = -1; k <= 1; k++) { ctx.save(); ctx.translate(ix + k * 13, iy + 6); ctx.rotate(k * .32 + (k === 0 ? f : 0)); ctx.fillStyle = k === 0 ? '#ffd23f' : '#cfd6ff'; rr(-11, -30, 22, 34, 5); ctx.fill(); ctx.restore(); } }
      if (i === 1) { const q = Math.sin(G.t * 2.4) * 8; ctx.strokeStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(ix + q, iy - 4, 17, 8, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([5, 5]); ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(ix + q, iy - 4); ctx.lineTo(ix + q * .3, iy + 26); ctx.stroke(); ctx.setLineDash([]); }
      if (i === 2) { const n = (G.t * 1.1 % 1), m = n < .5 ? n * 2 : 2 - n * 2; ctx.fillStyle = '#ff4d5e'; rr(ix - 30, iy - 6, 60, 12, 6); ctx.fill(); ctx.fillStyle = '#3ddc84'; rr(ix - 9, iy - 6, 18, 12, 4); ctx.fill(); ctx.fillStyle = '#fff'; rr(ix - 30 + m * 60 - 3, iy - 14, 6, 28, 3); ctx.fill(); }
      if (i === 3) { const k = Math.max(0, Math.sin(G.t * 2.5)); for (let s = -1; s <= 1; s++) { ctx.save(); ctx.translate(ix + s * 10, iy + 24); ctx.rotate(s * k * .5); ctx.fillStyle = '#ffe9a8'; rr(-3, -42, 6, 42, 2); ctx.fill(); ctx.restore(); } circ(ix + 22 - k * 14, iy - 2, 6, '#ff4d5e'); }
      T(r[0], 176, ry + 30, 27, '#fff', 'left'); wrap(r[1], 176, ry + 64, 470, 19, '#c3ccff', 25);
      ctx.restore();
    });
  });
  return Btn(360, y + 734, 360, 92, 'GOT IT!', { in: stag(t - .65, 0, 0, .3), pulse: 1 });
}
