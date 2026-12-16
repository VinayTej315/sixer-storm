'use strict';
const SLIDE = .7;                                // and the slide on the grass after it
const DIVE_R = 6.2;                              // a full-length dive, in metres of field as drawn (the figures are bigger than life)
const RUN_T = 2;                                 // hit-clock seconds per run
const SCOOP_PHI = 2.75;                          // a swipe straight back (|phi| past this): the scoop over the keeper
const VIEW_T = .5;                               // seconds the move between the field camera and the overhead view takes
/* ---------- the storm ----------
   The storm bar is the batter's one power mechanic (there is no separate loft). Batting: perfect and good timing, and
   boundaries, charge it. When it is full a STORM OVER starts with the next ball: lightning strikes the bat and for six
   balls a PERFECT hit flies over the rope for six (+5 coins) and a GOOD hit is almost a six: high over the field, it
   comes down just inside the rope and bounces once over it for four. Nobody stops it on the ground; only a deep fielder
   standing right where it comes down can get under it, and even then he drops it more often than not. An edge is half as likely, so
   the storm over is the batter's free over: fewer ways out, more runs. Anything less than good is an ordinary shot.
   Bowling: dot balls and wickets charge it; when full the next three balls are STORM BALLS the batter can barely read. */
const STORM_BAT = 6, STORM_BOWL = 3, STORM_COINS = 5;
const STORM_GAIN = { dot: .12, wkt: .25 };                 // bowling: what a dot ball and a wicket add to the bar
/* batting (2026-12-09): the bar is 100 points and starts at 0; each hit adds its points, boundaries add nothing extra.
   Late 1-2, good 5-10, perfect 10-20. A wicket empties it (and ends a storm over) for the new batter. */
const STORM_HIT = [[.01, .02], [.05, .10], [.10, .20]];
/* a fork of lightning from (x0, y0) to (x1, y1): a wide soft glow, a bright body and a white core; it crackles (its
   kinks move every frame) */
function stormBolt(x0, y0, x1, y1, w, sd, n) {
  const P = [[x0, y0]]; for (let i = 1; i < n; i++) { const k = i / n; P.push([lerp(x0, x1, k) + Math.sin(i * sd + G.t * 37) * 26 * (1 - k * .6), lerp(y0, y1, k)]); } P.push([x1, y1]);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const [lw, col, blur] of [[w * 3.2, 'rgba(120,190,255,.35)', 40], [w * 1.6, 'rgba(190,230,255,.8)', 24], [w * .7, '#ffffff', 0]]) {
    ctx.shadowColor = '#7fd0ff'; ctx.shadowBlur = blur; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
  }
  ctx.restore();
}
/* electricity round a point: a blue glow and a few little arcs that jump about */
function stormSparks(x, y, r, n = 3) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r * 2.2); g.addColorStop(0, 'rgba(225,242,255,.8)'); g.addColorStop(.35, 'rgba(110,180,255,.42)'); g.addColorStop(1, 'rgba(60,120,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, TAU); ctx.fill();
  ctx.save(); ctx.strokeStyle = '#eaf7ff'; ctx.lineWidth = Math.max(1.5, r * .12); ctx.shadowColor = '#7fd0ff'; ctx.shadowBlur = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < n; i++) { let a = Math.random() * TAU, px = x, py = y; ctx.beginPath(); ctx.moveTo(px, py); for (let k = 0; k < 4; k++) { a += (Math.random() - .5) * 1.8; px += Math.cos(a) * r * .55; py += Math.sin(a) * r * .55; ctx.lineTo(px, py); } ctx.stroke(); }
  ctx.restore();
}
/* the bolt icon (the one through the X of the logo) */
function stormIcon(x, y, s, col) {
  const P = [[10, -64], [-20, 2], [-2, 2], [-14, 60], [24, -10], [4, -10], [18, -64]];
  ctx.fillStyle = col; ctx.beginPath(); P.forEach(([a, b], i) => i ? ctx.lineTo(x + (a - 2) * s, y + b * s) : ctx.moveTo(x + (a - 2) * s, y + b * s)); ctx.closePath(); ctx.fill();
}
/* The storm meter: a capsule up the side of the screen that fills with electric blue. Full, it shows STORM READY; during
   a storm its segments count down the storm's balls. */
function drawStormMeter(m, x, y) {
  const st = m.storm, full = !st && m.sm >= 1, Hm = 196, W = 38, top = y - Hm / 2, fl = clamp(1 - (G.t - m.smAt) / .45, 0, 1), hot = st || full;
  const pulse = hot ? .5 + .5 * Math.sin(G.t * 7) : 0;
  if (hot) { const g = ctx.createRadialGradient(x, y, 10, x, y, Hm * .75); g.addColorStop(0, `rgba(90,170,255,${.28 + .16 * pulse})`); g.addColorStop(1, 'rgba(60,120,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - Hm, y - Hm, Hm * 2, Hm * 2); }
  ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(x - W / 2, top + 5, W, Hm, W / 2); ctx.fill();
  ctx.fillStyle = 'rgba(8,12,40,.82)'; rr(x - W / 2, top, W, Hm, W / 2); ctx.fill();
  ctx.strokeStyle = hot ? `rgba(170,225,255,${.7 + .3 * pulse})` : 'rgba(127,208,255,.38)'; ctx.lineWidth = hot ? 3 : 2; ctx.stroke();
  const ix = x - W / 2 + 5, iw = W - 10, ih = Hm - 10, iy = top + 5;
  if (st) {                                                  // the storm's balls left, one segment each, top down
    const N = st.k === 'bat' ? STORM_BAT : STORM_BOWL, gap = 5, sh = (ih - gap * (N - 1)) / N;
    for (let i = 0; i < N; i++) {
      const lit = i >= N - st.n, sy = iy + i * (sh + gap), g = ctx.createLinearGradient(0, sy, 0, sy + sh);
      if (lit) { g.addColorStop(0, '#dff3ff'); g.addColorStop(1, '#3d8bff'); } else { g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,.05)'); }
      ctx.fillStyle = g; rr(ix, sy, iw, sh, Math.min(iw / 2, sh / 2)); ctx.fill();
    }
  } else if (m.smV > .005) {                                 // the charge, rising from the bottom
    const h = Math.max(iw, ih * Math.min(1, m.smV)), sy = iy + ih - h, g = ctx.createLinearGradient(0, sy, 0, iy + ih);
    g.addColorStop(0, full ? '#ffffff' : '#bfe8ff'); g.addColorStop(.3, '#4f9bff'); g.addColorStop(1, '#1d3fc8');
    ctx.save(); rr(ix, sy, iw, h, iw / 2); ctx.clip(); ctx.fillStyle = g; ctx.fillRect(ix, sy, iw, h);
    ctx.strokeStyle = 'rgba(230,246,255,.55)'; ctx.lineWidth = 2; ctx.beginPath();            // a little current running up it
    for (let k = 0; k <= 10; k++) { const py = iy + ih - (k / 10) * ih, px = x + Math.sin(k * 2.1 + G.t * 9) * iw * .28; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
    ctx.restore();
    if (fl > 0) { ctx.fillStyle = `rgba(255,255,255,${.6 * fl})`; rr(ix, sy, iw, Math.min(h, 26), iw / 2); ctx.fill(); }
  }
  const cy = top - 22, cr = 26 * (1 + (fl * .18) + pulse * .06);        // the cap: a bolt in a coin
  circ(x, cy + 3, cr, 'rgba(0,0,0,.35)'); circ(x, cy, cr, hot ? '#ffd23f' : '#1a2466'); ctx.strokeStyle = hot ? '#fff3a0' : 'rgba(127,208,255,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, cy, cr, 0, TAU); ctx.stroke();
  stormIcon(x, cy, cr / 80, hot ? '#1b1440' : m.sm > 0 ? '#9fd8ff' : 'rgba(159,216,255,.5)');
  if (hot) stormSparks(x, cy, cr * .7, 2);
  const lab = st ? (st.k === 'bat' ? 'STORM OVER' : 'STORM BALLS') : full ? 'READY!' : 'STORM', sub = st ? st.n + ' LEFT' : full ? 'NEXT BALL' : Math.floor(m.sm * 100) + '%';
  T(lab, x, top + Hm + 20, 15, hot ? '#ffd23f' : '#cfe9ff', 'center', { it: false, w: 900, st: '#0b0f2e', sw: 5, max: 118 });
  T(sub, x, top + Hm + 40, 13, '#9fd0ff', 'center', { it: false, w: 800, st: '#0b0f2e', sw: 4 });
}
/* Field sets. Each places the nine fielders (not bowler or keeper): [angle round from straight down the ground, off side
   positive, distance as a fraction of the boundary]. Deep is beyond the ring; the closest are slips, gully, short leg.
   The fielding captain (the game, when you bat) changes the set every three balls, twice an over, picking one that suits
   the bowler; when you bowl, you choose your own field from all twelve (BowlMatch). */
const FIELDS = {
  'BALANCED FIELD': [[15, .88], [-15, .88], [-70, .88], [155, .88], [22, .4], [-22, .4], [60, .4], [100, .4], [-95, .4]],
  'ATTACKING FIELD': [[171.5, .253], [165.6, .252], [149, .243], [-156, .152], [25, .4], [-25, .4], [60, .4], [100, .4], [-150, .88]],
  'DEFENSIVE FIELD': [[15, .88], [-15, .88], [75, .88], [110, .88], [-70, .88], [-110, .88], [25, .4], [-25, .4], [95, .4]],
  'OFF-SIDE TRAP': [[171.5, .253], [100, .4], [60, .4], [40, .4], [20, .4], [80, .88], [115, .88], [-20, .4], [-150, .88]],
  'LEG-SIDE TRAP': [[-100, .88], [-150, .88], [-65, .88], [-156, .152], [-95, .4], [-55, .4], [-20, .4], [22, .4], [100, .4]],
  'DEATH OVERS': [[12, .88], [-12, .88], [70, .88], [-65, .88], [-105, .88], [-145, .4], [145, .4], [100, .4], [55, .4]],
  'SPIN SQUEEZE': [[171.5, .253], [-156, .152], [153.4, .14], [50, .4], [-55, .4], [20, .4], [-20, .4], [-15, .88], [-70, .88]],
  'POWERPLAY': [[171.5, .253], [150, .3], [22, .4], [-22, .4], [55, .4], [95, .4], [-65, .4], [-100, .4], [-150, .88]],
  'SLIP CORDON': [[171.5, .253], [165.6, .252], [160, .26], [149, .243], [100, .4], [55, .4], [20, .4], [-25, .4], [-150, .88]],
  'BOUNCER PLAN': [[-150, .88], [-105, .88], [-70, .88], [-156, .152], [-120, .4], [-25, .4], [25, .4], [100, .4], [171.5, .253]],
  'SAVE THE SINGLE': [[15, .32], [-15, .32], [50, .32], [90, .3], [130, .3], [-50, .32], [-90, .3], [-130, .3], [171.5, .253]],
  'BOUNDARY RIDERS': [[12, .88], [-12, .88], [65, .88], [-65, .88], [-110, .88], [150, .88], [22, .4], [-22, .4], [100, .4]],
};
const FIELD_LIST = Object.keys(FIELDS);
const FIELDS_PACE = ['BALANCED FIELD', 'ATTACKING FIELD', 'DEFENSIVE FIELD', 'OFF-SIDE TRAP', 'LEG-SIDE TRAP', 'DEATH OVERS', 'POWERPLAY', 'SLIP CORDON', 'BOUNCER PLAN', 'BOUNDARY RIDERS'];
const FIELDS_SPIN = ['BALANCED FIELD', 'ATTACKING FIELD', 'DEFENSIVE FIELD', 'OFF-SIDE TRAP', 'SPIN SQUEEZE', 'SAVE THE SINGLE', 'POWERPLAY'];
/* this-over entries: runs (number), 'W', 'wd', or 'nb' plus runs off the bat ('nb', 'nb4') */
const JERSEY = [7, 18, 10, 45, 33, 3, 12, 21, 9, 99, 1], RIVAL_JERSEY = [14, 22, 8, 63, 27, 5, 11, 30, 42, 88, 17];   // shirt numbers: yours, then the rivals'
const legalBall = v => v !== 'wd' && !(typeof v === 'string' && v.startsWith('nb'));
const ballRuns = v => v === 'wd' ? 1 : v === 'W' ? 0 : typeof v === 'string' ? 1 + (+v.slice(2) || 0) : v;
class Match {
  constructor(cfg) {
    this.cfg = cfg; layout(this.cam);
    G.onResize = () => { layout(this.cam); this._bgs = []; this.bgP = this._bgs[P.cam] = buildPerspBG(cfg.tod, cfg.opp); this.bgT = buildTopBG(cfg.tod, cfg.opp); };
    G.onResize();
    this.runs = 0; this.wk = 0; this.balls = 0; this.ov = []; this.total = cfg.overs ? cfg.overs * 6 : 1e9;
    this.bt = [this.nb(0), this.nb(1)]; this.si = 0; this.nbi = 2;
    this.st = { f: 0, s: 0, p: 0 }; this.streak = 0;
    this.batI = BATS[Save.d.bat] || BATS[0];
    const gg = myGear(), og = gearOf(cfg.opp); if (gg) this.batI = Object.assign({}, this.batI, { tr: gg.bat.tr });   // world gear: your world's bat trail; the ball of the world you play on (or as)
    this.ballG = og ? og.ball : gg ? gg.ball : null;
    if ((typeof Cards !== 'undefined')) Cards.boost(this);                 // the equipped card (cards.js): timing, power, storm or coins
    this.loft = false; this.bcard = []; this.bfig = {};   // bcard: batters out, in order; bfig: bowling figures by name          // lb: the loft bar, filled by perfect shots
    this.view = 0; this.viewT = 0; this.pops = []; this.parts = []; this.bn = null;
    this.shake = 0; this.hs = 0; this.paused = false; this.tutOpen = false; this.cheerT = 0; this.trail = [];
    this.fw = []; this.fsp = [];                                          // fireworks: rockets and sparks
    this.toasts = []; this.impact = null; this.react = null; this.bumpAt = this.wkAt = this.ovAt = -9; this.dustT = 0; this.walkDur = .5;
    this.sm = this.smV = cfg.sm0 !== undefined ? cfg.sm0 : 0; this.smAt = -9; this.storm = null; this.sky = null; this.skyA = 0;   // the storm meter (0..1) and a storm in progress
    this.fsalt = 3 + Math.floor(Math.random() * 9); this.ust = {};    // the fielding side's faces; the umpire's clip memory
    this._stk = this.bt[this.si];
    this.field = []; this.newOver(); this.setPhase('intro');
    Sfx.crowd(.05); Sfx.music('match');
  }
  nb(i) { return { n: NAMES[i % NAMES.length], r: 0, b: 0, look: myLook(i), e: i, lh: i === 0 ? !!Save.d.lefty : i % 4 === 2, num: JERSEY[i % 11], sq: i % 11, o: i, fem: heroFem() }; }   // look: skin and hair; e: his own celebration; lh: left-handed
  get hand() { const b = this.bt && this.bt[this.si]; return b && b.lh ? -1 : 1; }   // 1 right-handed striker, -1 left-handed: his off side is the other side of the field
  get d() { return this.cfg.mode === 'smash' ? Math.min(2, Math.floor(this.balls / 6) * .22) : this.cfg.d; }
  /* who is batting and who is fielding. A batting match: you bat, the rivals field. BowlMatch flips these. */
  get bowling() { return false; }
  get cam() { return 0; }          // field camera (see P in render.js): behind the batsman (the bowler's-end view is parked for now, 2026-12-07)
  get canView() { return false; }
  get humanBat() { return !this.bowling; }      // is a player batting? (loft bar and the RUN button are theirs)
  get stormOn() { return true; }                 // the storm bar
  stormLine() { return 'NEXT 6 BALLS  \u00b7  PERFECT = SIX  \u00b7  GOOD = FOUR'; }
  /* charge the storm meter (not while a storm is on); full, the storm breaks with the next ball */
  chargeStorm(v) {
    if (!this.stormOn || this.storm || !(v > 0) || this.sm >= 1) return;
    if (this.humanBat && this.cardStorm) v *= 1 + this.cardStorm;
    const bat = this.humanBat, tip = bat ? 'stormTip' : 'stormTipB';
    if (!Save.d[tip]) { Save.d[tip] = 1; Save.save(); this.toast('STORM BAR', bat ? 'LATE +1-2  GOOD +5-10  PERFECT +10-20' : 'DOT BALLS AND WICKETS CHARGE IT', '#5ec8ff', 2.6); }
    this.sm = Math.min(1, this.sm + v); this.smAt = G.t;
    if (bat) this.pop('+' + Math.max(1, Math.round(v * 100)), 610, Math.max(560, G.H * .47) - 40, 30, '#7fd0ff', .8);   // the points this hit adds
    if (this.sm >= 1) { Sfx.star(); buzz(30); this.toast('STORM INCOMING!', bat ? 'STORM OVER: PERFECT = SIX, GOOD = FOUR' : 'THE NEXT 3 BALLS ARE STORM BALLS', '#7fd0ff', 2.6); }
  }
  /* a wicket: the bar empties for the new batter, and a storm over in progress ends */
  stormReset() {
    this.sm = 0;
    if (this.storm && this.storm.k === 'bat') { this.storm = null; this.toast('THE STORM PASSES', this.stormCoins ? '+' + this.stormCoins + ' STORM COINS' : '', '#7fd0ff', 2); this.stormCoins = 0; }
  }
  startStorm() {
    const bat = this.humanBat; this.storm = { k: bat ? 'bat' : 'bowl', n: bat ? STORM_BAT : STORM_BOWL, at: G.t }; this.sm = 0; this.smV = 0;
    this.sky = {}; stormInit(this.sky); this.sky.boltAt = G.t + 2.4; this.stormCoins = this.stormCoins || 0;
    Sfx.zap(); buzz(90); this.shake = 12;
  }
  setView(v) { this.cfg.view = v; Save.d.cview = v; Save.save(); G.onResize(); this.lineUp(); }
  lineUp() { if (this.bowlF) this.bowlF.x = this.bowlF.hx = this.bowl.side * (this.cam ? 1 : 1.75); }   // from behind him the bowler runs in closer to the stumps
  get emoWho() { return 'batter'; }             // who you are on the field, for emotes
  /* an emote in progress: { c: clip, t: time into it, k: 0..1 how far he has turned to the camera } */
  emoteNow(who) {
    const e = this.emos && this.emos[who]; if (!e) return null;
    const t = G.t - e.at, ph = this.ph, d = e.dur || 2;
    if (t < 0 || t > d || ph === 'runup' || ph === 'flight' || ph === 'hit' || ph === 'end' || ph === 'intro' || (this.outB && ph === 'result')) return null;
    return { c: e.c, t, k: E.io(clamp(Math.min(t, d - t) / .3, 0, 1)) };
  }
  emote(who, c, delay, dur) { this.emos = this.emos || {}; if (this.emoteNow(who)) return; this.emos[who] = { c, at: G.t + (delay || 0), dur }; }
  emoteOK() { return false; }
  emoteOK0() { const ph = this.ph; return this.view < .5 && !this.tutOpen && (ph === 'walk' || ph === 'aim' || (ph === 'result' && !this.outB)); }
  /* the emote button (and its menu): true when it took this tap */
  emoteInput() {
    if (!this.emoteOK()) { this.emoOpen = false; return false; }
    const p = Input.press; if (!p) return false;
    const take = () => { Input.press = null; Input.tap = null; Input.swipe = null; this.drag = null; Sfx.click(); buzz(10); return true; };
    if (Math.hypot(p.x - 58, p.y - 400) < 46) { this.emoOpen = !this.emoOpen; this.emoAt = G.t; return take(); }
    if (this.emoOpen) {
      this.emoOpen = false;
      for (let i = 0; i < EMOTE_LIST.length; i++) if (inBox(p, 98, 466 + i * 64, 176, 56)) { this.emote(this.emoWho, EMOTE_LIST[i][0]); return take(); }
    }
    return false;
  }
  drawEmoteUI() {
    if (!this.emoteOK() || this.paused) return;
    const x = 58, y = 400, op = this.emoOpen;
    circ(x, y + 5, 36, 'rgba(0,0,0,.3)'); circ(x, y, 36, op ? '#ffffff' : '#ffc21a'); circ(x, y, 30, op ? '#ffe36b' : '#ffd23f');
    circ(x - 10, y - 7, 4.5, '#1b1440'); circ(x + 10, y - 7, 4.5, '#1b1440');                       // a smiley
    ctx.strokeStyle = '#1b1440'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y + 1, 14, .18 * Math.PI, .82 * Math.PI); ctx.stroke();
    if (!op) return;
    EMOTE_LIST.forEach((e, i) => {                          // the menu pops out under the button
      const u = E.back(clamp((G.t - this.emoAt - i * .04) / .2, 0, 1)); if (u <= 0) return;
      const cy = 466 + i * 64; ctx.save(); ctx.translate(98, cy); ctx.scale(u, u);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(-84, -20, 168, 50, 25); ctx.fill(); ctx.fillStyle = '#fff'; rr(-84, -25, 168, 50, 25); ctx.fill();
      T(e[1], 0, 1, 22, '#1b1440'); ctx.restore();
    });
  }
  /* your player emoting in a card at the side, when the camera can't see him; returns where the bubble goes */
  drawEmoteCard(who, e) {
    const k = E.back(clamp(e.t / .25, 0, 1)) * (1 - E.in(clamp((e.t - 1.7) / .3, 0, 1))), x = 24 - (1 - k) * 230, y = 492, bw = who === 'bowler';
    const p = bw ? this.bowlF : this.bt[this.si];
    ctx.save(); ctx.globalAlpha = clamp(k * 1.6, 0, 1);
    panel(x, y, 180, 230, 22); ctx.beginPath(); rr(x + 4, y + 4, 172, 222, 18); ctx.clip();
    groundShadow(x + 90, y + 214, 40, .3);
    Puppet.draw(bw ? 'player' : 'hero', e.c, e.t, x + 90, y + 214, 172, { az: 90, el: 4, team: bw ? this.fc : this.bc, look: p && p.look, fem: !bw && !!(p && p.fem), mirror: bw ? this.bowl.arm === 'L' : !!(p && p.lh), bat: !bw && !this.bowling && Save.d.bat ? this.batI.c : null });
    ctx.restore();
    return { x: x + 90, y: y + 6 };
  }
  /* speech bubbles over whoever is emoting */
  drawEmoteBubbles() {
    if (this.view > .5 || !this._emA) return;
    for (const who of ['batter', 'bowler']) {
      const e = this.emoteNow(who); let A = this._emA[who]; if (!e) continue;
      if (!A) { if (who !== this.emoWho) continue; A = this.drawEmoteCard(who, e); }   // you are off screen (behind the camera): a card shows you
      const L = EMOTE_LIST.find(q => q[0] === e.c), txt = L ? L[2] : '', s = E.back(clamp(e.t / .25, 0, 1)) * (1 - E.in(clamp((e.t - 1.75) / .25, 0, 1)));
      if (s <= 0 || !txt) continue;
      ctx.save(); ctx.translate(clamp(A.x, 110, 610), Math.max(190, A.y)); ctx.scale(s, s);
      ctx.font = `italic 900 22px ${FONT}`; const w = ctx.measureText(txt).width + 36;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(-w / 2, -48, w, 44, 22); ctx.fill();
      ctx.fillStyle = '#fff'; rr(-w / 2, -52, w, 44, 22); ctx.fill(); ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(10, -10); ctx.lineTo(0, 4); ctx.fill();
      T(txt, 0, -29, 22, '#1b1440'); ctx.restore();
    }
  }
  get fc() { return this.cfg.opp.c1; }          // fielding side's kit colour
  get bc() { return undefined; }                // batting side's kit colour (undefined = the hero as rendered)
  get batSide() { return ME; }
  get heroImg() { return Art.img.hero; }
  get fd() { return this.d; }                   // fielding skill
  get batWon() { return this.won; }
  win() { const k = this.d / 2, m = 1 + this.batI.tim; return { pf: lerp(60, 30, k) * m, gd: lerp(130, 72, k) * m, ok: lerp(220, 145, k) * m }; }
  setPhase(p) { this.ph = p; this.pt = 0; }
  toast(title, sub, col, d = 2.3) { this.toasts.push({ title, sub, col, t: 0, d }); }
  /* what a rival player is doing right now: [animation, its clock] */
  /* the bowler's run-up and delivery as rig clips: [clip, time], lined up so the ball leaves the hand as the flight starts */
  bowlClip() {
    const ph = this.ph, C = RIG.player.clips, name = this.bowl.spin ? 'bowl_spin' : 'bowl', rel = C[name].marks.rel;
    if (ph === 'runup') { const left = this.R - this.pt; return left <= rel ? [name, rel - left] : ['runb', this.pt * ((this.z0 - 19.6) / this.R) / RUN_STRIDE * C.runb.dur]; }
    if (ph === 'flight' && rel + this.bT < C[name].dur) return [name, rel + this.bT];
    return null;
  }
  /* the keeper crouches as the bowler runs in, rises with the ball and takes it; once the ball is hit he plays like any fielder */
  keepClip(f) {
    const ph = this.ph, dl = this.dl;
    if (f.act || f.mv || this.hit) return null;
    if (ph === 'aim' || ph === 'walk' || ph === 'runup' || ph === 'pick') return ['keep', G.t + f.ph];
    if ((ph === 'flight' || ph === 'result') && dl) {   // the take (0.28 s into the clip) lands as the ball reaches his gloves
      const t = this.bT - (dl.T + (1 - f.z) / dl.v2) + .28; return t < 0 ? ['keep', G.t + f.ph] : ['keep_take', t];
    }
    return null;
  }
  rivalAnim(f, stride, live) {
    if (f.act) { const e = this.actTime(f.act), lim = { catch: .8, throw: .5, pickup: .6, dive: 1.5 }[f.act.a]; if (!lim || e < lim) return [f.act.a, e]; }
    if (f.mv && (live || this.fmove)) return ['run', stride];
    if (this.react) return [this.react.a, G.t - this.react.at];
    return [this.ph === 'runup' || f.set && this.ph === 'hit' ? 'ready' : 'idle', 0];
  }
  back() { if (this.tutOpen) return; this.paused = !this.paused; G.focus = 0; }
  playing() { return !this.paused && !this.tutOpen && this.ph !== 'intro' && this.ph !== 'end'; }

  /* ---------- setup ---------- */
  newOver(spin, arm) {
    /* every bowler comes over the wicket: a right-armer from the off side of the stumps, a left-armer (about one in three)
       from the leg side, with his sprite mirrored so the ball is in his left hand */
    arm = arm || (Math.random() < .3 ? 'L' : 'R');
    const d = this.d; this.bowl = { spin: spin === undefined ? Math.random() < .4 : spin, arm, side: arm === 'L' ? -1 : 1 };
    this.R = this.bowl.spin ? .9 : 1.2; this.z0 = this.bowl.spin ? 22.5 : 27;
    const f = this.field = []; this.fset = null;
    for (let i = 0; i < 9; i++) f.push({ x: 0, z: 0, hx: 0, hz: 0, role: 'ring', ph: rand(6), chase: 0, look: this.fLook(i + 1), e: i });
    this.placeField(this.pickField(), false);
    const bx = this.bowl.side * 1.75;
    const ob = Math.floor(this.balls / 6);
    this.bowlF = { x: bx, z: this.z0, hx: bx, hz: 18.8, role: 'bowl', ph: 0, chase: 0, look: this.fLook(ob + 9), e: ob + 2 }; f.push(this.bowlF);
    const kz = this.bowl.spin ? -2.6 : -8, kx = this.bowl.spin ? .5 : .75;           // keeper: just outside off stump, back for pace, up close for spin
    f.push({ x: kx, z: kz, hx: kx, hz: kz, role: 'wk', ph: 0, chase: 0, look: this.fLook(11), e: 3 });
    this.lineUp();
  }
  genDeliv() {
    const d = this.d, k = d / 2, sp = this.bowl.spin; let T, type = '';
    if (sp) T = rand(lerp(1.3, 1.1, k), lerp(1.5, 1.3, k));
    else { T = rand(lerp(.98, .74, k), lerp(1.12, .92, k)); if (d >= .8 && Math.random() < .14) { T *= 1.4; type = 'SLOWER BALL'; } }
    const r = Math.random(); let zb, yc;
    if (r < .12 && d >= .5) { zb = rand(1.7, 2.4); yc = rand(.08, .2); type = type || 'YORKER'; }
    else if (r < .24 && !sp && d >= .5) { zb = rand(9.5, 11); yc = rand(1.15, 1.5); type = type || 'BOUNCER'; }
    else if (r < .6) { zb = rand(5.5, 8); yc = rand(.55, .85); }
    else { zb = rand(3.5, 5.5); yc = rand(.35, .6); }
    let xc = rand(-.3, .46), wide = false;
    if (d >= .5 && Math.random() < .045) { xc = Math.random() < .5 ? rand(1.0, 1.25) : rand(-1.15, -.95); wide = true; }
    const turn = sp ? rand(.2, .5) * (Math.random() < .5 ? -1 : 1) : rand(-.08, .08);
    const xb = xc - turn, x0 = this.bowl.side * 1.35;
    const v1 = ((19.3 - zb) + (zb - 1) / .88) / T, t1 = (19.3 - zb) / v1, v2 = v1 * .88, t2 = T - t1;
    const hd = this.hand;                                   // a left-hander gets the same lines, mirrored
    return { T, type, zb, yc, xc: xc * hd, xb: xb * hd, x0, wide, t1, t2, v2, vy: (yc + 4.9 * t2 * t2) / t2, loop: sp ? 2.2 : .4, sw: sp ? 0 : rand(-.5, .5) * k * hd };
  }
  delivPos(dl, t) {
    if (t < dl.t1) { const u = t / dl.t1; return { x: lerp(dl.x0, dl.xb, u) + dl.sw * (u * u - u), y: 2.15 * (1 - u) + dl.loop * u * (1 - u), z: lerp(19.3, dl.zb, u) }; }
    const q = t - dl.t1; return { x: dl.xb + (dl.xc - dl.xb) / dl.t2 * q, y: Math.max(.04, dl.vy * q - 4.9 * q * q), z: dl.zb - dl.v2 * q };
  }
  resetBall() {
    this.bT = 0; this.swung = false; this.sw = null; this.lift = 0; this.hit = null; this.tfb = null;
    this.stB = 0; this.bounced = false; this.chk = false; this.bp = null; this.trail = []; this.spd = null; this.pring = null;
    const wk = this.field.find(f => f.role === 'wk'); if (wk) wk.hx = Math.abs(wk.hx) * this.hand;     // the keeper stands on the striker's off side
    for (const f of this.field) { f.x = f.hx; f.z = f.hz; f.chase = 0; f.go = null; f.set = false; f.lift = 0; f.mv = false; f.dx = 0; f.dz = -1; f.act = null; f.fx = undefined; }
    this.react = null; this.impact = null; this.fmove = null;
    this.bowlF.z = this.z0;
  }
  startBall() { this.resetBall(); this.dl = this.genDeliv(); this.setPhase('runup'); }
  /* ---------- field sets ---------- */
  pickField() {                                            // a set that suits the bowler, not the one in use
    const list = (this.bowl && this.bowl.spin ? FIELDS_SPIN : FIELDS_PACE).filter(n => !this.fset || n !== this.fset.name);
    return list[Math.floor(Math.random() * list.length)];
  }
  /* Put the fielders in a set, each to the nearest free spot (mirrored for a left-handed striker). moving: they run
     there between balls; otherwise they are simply there (a new over). Changes again in two or three balls. */
  placeField(name, moving) {
    const hd = this.hand, spots = FIELDS[name].map(([deg, rf]) => {
      const th = (deg + rand(-4, 4)) * Math.PI / 180; return { x: FLD.a * rf * Math.sin(th) * hd, z: FLD.cz + FLD.b * rf * Math.cos(th), role: rf > .7 ? 'deep' : 'ring' };
    });
    const men = this.field.filter(f => f.role === 'deep' || f.role === 'ring'), free = spots.slice(), pairs = [];
    for (const f of men) for (const sp of spots) pairs.push([Math.hypot(f.hx - sp.x, f.hz - sp.z), f, sp]);
    pairs.sort((a, b) => a[0] - b[0]); const done = new Set();
    for (const [, f, sp] of pairs) {
      if (done.has(f) || !free.includes(sp)) continue;
      done.add(f); free.splice(free.indexOf(sp), 1);
      f.fx = f.x; f.fz = f.z; f.hx = sp.x; f.hz = sp.z; f.role = sp.role;
      if (!moving) { f.x = f.hx; f.z = f.hz; }
    }
    this.fset = { name, hand: hd, left: 3 };
    const far = Math.max(0, ...men.map(f => Math.hypot(f.hx - f.fx, f.hz - f.fz)));
    this.fmove = moving ? { t: 0, d: clamp(far / 13, 1.6, 2.4) } : null;      // a jog, not a sprint
  }
  changeField() { this.placeField(this.pickField(), true); this.toast('FIELD CHANGE', this.fset.name, '#5dd6ff', 1.7); }
  /* the fielders running to a new field set, between balls */
  moveField(dt) {
    const m = this.fmove; if (!m) return; m.t += dt; const k = clamp(m.t / m.d, 0, 1), u = k * k * (3 - 2 * k);
    for (const f of this.field) {
      if (f.fx === undefined || (f.role !== 'deep' && f.role !== 'ring')) continue;
      const px = f.x, pz = f.z; f.x = lerp(f.fx, f.hx, u); f.z = lerp(f.fz, f.hz, u);
      f.mv = m.t < m.d && Math.hypot(f.hx - f.fx, f.hz - f.fz) > .5;
      if (f.mv && Math.hypot(f.x - px, f.z - pz) > 1e-4) { f.dx = f.x - px; f.dz = f.z - pz; f.stp = (f.stp || 0) + Math.hypot(f.dx, f.dz) * TAU / RUN_STRIDE; }
    }
    if (m.t >= m.d) { for (const f of this.field) f.mv = false; this.fmove = null; }
  }
  /* the ball leaves the bowler's hand */
  release() {
    this.setPhase('flight');
    this.spd = { v: Math.round(113 / this.dl.T + rand(-1.5, 1.5)), t: 0 };            // speed gun
  }

  /* ---------- batting ---------- */
  swing(s) {
    const age = Math.min(.05, (performance.now() - s.t) / 1000);
    const dms = (this.bT - age - this.dl.T) * 1000; let phi = Math.atan2(this.cam ? -s.dx : s.dx, -s.dy);   // from behind the bowler, screen left is the off side
    if (s.key && s.dy === 0 && phi > 1.3 && phi < 1.8) phi = this.offShot(dms);   // D / right arrow: one of three off-side shots, by the ball and the timing
    this.strike(dms, phi);
  }
  /* the off-side key (2026-12-09, the user: two or three off-side shots for D, by timing and where the ball pitches):
     late on it, or a short ball: the cut; a full ball: the cover drive or the off drive; a good length: any of the three */
  offShot(dms) {
    const zb = this.dl.zb, late = dms > 35, CUT = rand(1.15, 1.45), COVER = rand(.68, .9), OFF = rand(.32, .55);
    if (late || zb > 8) return CUT;
    if (zb < 5) return Math.random() < .55 ? COVER : OFF;
    return [CUT, COVER, OFF][Math.floor(Math.random() * 3)];
  }
  slips() { return this.field.filter(f => f.role === 'ring' && f.hz < -2 && f.hx * this.hand > 0 && Math.hypot(f.hx, f.hz) < 24).length; }   // men waiting for the edge
  edgeP(q) { return lerp(.02, .13, this.d / 2); }   // chance an "ok" contact is an edge to the keeper
  /* bat meets (or misses) ball. dms: timing error in ms (negative = early), phi: shot direction (0 straight, + off side) */
  strike(dms, phi) {
    const dl = this.dl, w = this.winSq(), ad = Math.abs(dms);
    this.swung = true;
    this.sw = { t: 0, phi, tips: [] };
    if (ad > w.ok) { this.tfb = { dms, q: 'miss', t: 0, ok: w.ok }; Sfx.miss(); this.streak = 0; return; }
    const q = ad <= w.pf ? 2 : ad <= w.gd ? 1 : 0;
    this.tfb = { dms, q: ['ok', 'good', 'perfect'][q], t: 0, ok: w.ok }; this.sw.t = .11;
    const bp = this.bp || this.delivPos(dl, this.bT);
    const st = this.humanBat && this.storm && this.storm.k === 'bat';
    let edged = false;
    if (q === 0 && !st && Math.random() < this.edgeP(q)) {
      const sl = this.slips(); Sfx.hit(0); this.hs = .05; this.streak = 0;
      if (Math.random() < .5 + sl * .17) { const s = sl && Math.random() < sl * .25; this.outcome({ wk: 'CAUGHT BEHIND' }); if (s) this.bn.sub = 'TAKEN AT SLIP'; return; }
      edged = true; phi = this.hand * rand(2.5, 2.8); this.pop('EDGED!', 360, G.H * .34, 54, '#ffd23f');      // past the keeper: no slip there to take it
    }
    let Pw = [.45, .7, 1][q] * (1 + this.batI.pow) * (this.pwK || 1) * this.powSq(); if (dl.wide) Pw *= .85;
    if (q === 0 && !(this.loft && !this.humanBat)) Pw *= .68;                       // a late (mistimed) push along the ground: a single, maybe two
    let loft = this.loft && !this.humanBat;   // only an AI batter chooses to loft; yours come with the storm
    if (loft && dl.type === 'YORKER') Pw *= .8;
    if (st && q === 2) { loft = true; Pw = Math.max(Pw, 1) * rand(1.04, 1.24); }   // perfect in a storm over: over the rope
    const sl = !!(st && q >= 1), s4 = st && q === 1;                                  // good: lofted over the ring, on to the rope
    const a = phi + clamp(dms / w.ok, -1, 1) * .4 + rand(-.05, .05) * (3 - q);
    if (edged) { loft = false; Pw = rand(.5, .75); }
    const scoop = !edged && Math.abs(phi) > SCOOP_PHI && !(st && q === 2);   // the scoop: lifted over the keeper (perfect: one bounce over the rope; good: into the gap for runs)
    if (scoop) loft = true;
    const path = s4 ? this.stormFour(bp.x, Math.max(.2, bp.y), Math.max(.6, bp.z), a) : scoop ? this.scoopPath(bp.x, Math.max(.2, bp.y), Math.max(.6, bp.z), a, q) : !loft && q ? this.groundShot(bp.x, Math.max(.6, bp.z), a, q, Pw / [.45, .7, 1][q])
      : this.buildPath(bp.x, Math.max(.2, bp.y), Math.max(.6, bp.z), a, loft, Pw, q);
    path.safe = st; let ev = this.plan(path); if (q === 0 && !loft) for (const e of [ev, ev.tr && ev.tr.win]) if (e && e.runs > 1) e.runs--;      // late off the bat: the batters are slow to start, one run fewer
    if (st) {                                                                        // the storm over: never out, and only twos, fours and sixes
      if (ev.type === 'catch') ev = Object.assign(this.fieldEv(ev.f, ev.p, ev.t + .9, 'drop'), { how: ev.how, act: ev.act });
      if (ev.runs !== undefined) { ev.runs = 2; ev.total = Math.max(ev.total, 2 * RUN_T + .8); ev.end = Math.max(ev.end, 2 * RUN_T + .6); }
    }
    this.hit = { path, q, a, loft, ev, tr: ev.tr, near: ev.near, done: false, shown: 0, s0: this.si, storm: sl };
    if (this.humanBat) this.chargeStorm(rand(...STORM_HIT[q]));
    this.startRuns(this.hit);
    this.hT = 0; this.hReal = 0; this.setPhase('hit');
    this.hs = .05; this.shake = q ? 6 : 4; Sfx.hit(q); buzz(q === 2 ? 30 : 14);   // a perfect hit plays like any other: no slow motion, no extra hit-stop or shake (2026-12-08)
    if (q === 2) {
      this.st.p++; this.streak++; if (this.streak === 3 && !this.bowling) this.toast('ON FIRE!', '3 PERFECT HITS IN A ROW', '#ff7a3d');
      if (this.streak >= 2 && this.humanBat) {                // perfect after perfect: a bonus that grows with the streak (storm bar, and coins at the end)
        const b = Math.min(4, this.streak - 1), sm = this.sm; this.chargeStorm(b * .1); this.pBonus = (this.pBonus || 0) + b * 5;
        this.pop('PERFECT x' + this.streak + '  BONUS +' + (Math.round((this.sm - sm) * 100) || b * 5), 360, Math.max(520, G.H * .42), 30, '#ffe36b', 1.1);
      }
      if (!this.bowling && Daily.on(this)) { Daily.add('perfect'); if (this.streak === 3) Daily.add('fire'); }
    } else this.streak = 0;
    const bx = P.x(bp.x, bp.z), by = P.y(bp.y, bp.z);
    this.impact = { x: bx, y: by, t: 0, q };
    for (let i = 0; i < 8 + q * 8; i++) { const an = rand(TAU), v = rand(120, 520); this.parts.push({ x: bx, y: by, vx: Math.cos(an) * v, vy: Math.sin(an) * v, g: 0, life: rand(.2, .45), c: q === 2 ? '#ffe36b' : '#ffffff', r: rand(2, 5) }); }
  }
  /* outside a storm over, a well-timed shot is along the ground (2026-12-09): PERFECT races away for four (pierces the
     field: nobody stops it on the ground), GOOD runs on to near the rope, where a man in the deep cuts it off for two or
     three; in a gap it trickles over for four. bk: the bat's and the batter's extra power */
  groundShot(x, z, phi, q, bk) {
    const sn = Math.sin(phi), cs = Math.cos(phi); let rope = 0;
    while (rope < 120 && !outF(x + sn * rope, z + cs * rope)) rope += .5;
    const D = q === 2 ? rope * rand(1.25, 1.5) : rope * rand(.8, 1.0) * Math.min(1.12, bk), drag = 5.5;
    const p = this.buildPath(x, .3, z, phi, false, (Math.sqrt(2 * drag * D) - 10) / 27, q);
    if (q === 2) p.thru = true; else p.deep = true; return p;
  }
  /* the scoop, over the keeper's head: PERFECT lands inside the rope and bounces over it (four), GOOD drops in the
     deep for runs, a mistimed one balloons up for the fielders */
  scoopPath(x, y, z, phi, q) {
    if (q === 2) return this.stormFour(x, y, z, phi);
    const sn = Math.sin(phi), cs = Math.cos(phi); let rope = 0;
    while (rope < 120 && !outF(x + sn * rope, z + cs * rope)) rope += .5;
    return this.buildPath(x, y, z, phi, true, rope * (q ? rand(.55, .75) : rand(.25, .4)) / 88, q, { hang: q ? 2.4 : 2.0 });
  }
  /* a storm four: high over the field, down just inside the rope and one bounce over it */
  stormFour(x, y, z, phi) {
    const sn = Math.sin(phi), cs = Math.cos(phi); let rope = 0;
    while (rope < 120 && !outF(x + sn * rope, z + cs * rope)) rope += .5;     // the boundary that way
    const R = rope * rand(.86, .95), hang = rand(2.8, 3.1), p = this.buildPath(x, y, z, phi, true, R / 88, 1, { hang, roll: true });
    p.storm = true; return p;
  }
  buildPath(x, y, z, phi, loft, Pw, q, o = {}) {
    const pts = [], sn = Math.sin(phi), cs = Math.cos(phi), h = 1 / 30; let vx, vz, vy, t = 0, b = !loft, end = 'stop';
    if (loft) { const R = Pw * 88, hang = o.hang || [3.6, 3.2, 3.0][q], sp = R / hang; vx = sn * sp; vz = cs * sp; vy = 4.9 * hang - y / hang; }
    else { const v = 10 + 27 * Pw; vx = sn * v; vz = cs * v; vy = 0; y = Math.min(y, .3); }
    const keep = o.roll ? .85 : .62, drag = o.roll ? 1.6 : 5.5;            // a storm four keeps its pace off the turf
    for (let i = 0; i < 700; i++) {
      pts.push({ t, x, y, z, b });
      if (outF(x, z)) { end = (!b && y > .4) ? 'six' : 'four'; break; }
      x += vx * h; z += vz * h; t += h;
      if (y > 0 || vy > 0) {
        vy -= 9.8 * h; y += vy * h;
        if (y <= 0) { y = 0; b = true; if (Math.abs(vy) > 3) { vy = -vy * .3; vx *= keep; vz *= keep; } else vy = 0; }
      } else {
        b = true; const sp = Math.hypot(vx, vz), ns = Math.max(0, sp - drag * h);
        if (ns <= .3) { pts.push({ t, x, y: 0, z, b }); break; }
        vx *= ns / sp; vz *= ns / sp;
      }
    }
    let land = null, exit = null;
    if (end === 'six') {                                     // where it comes down in the stands: the six's distance from the stumps
      const tl = (vy + Math.sqrt(vy * vy + 19.6 * Math.max(0, y))) / 9.8, lx = x + vx * tl, lz = z + vz * tl;
      land = { x: lx, z: lz, tl, d: Math.round(Math.hypot(lx, lz)) }; exit = { x, y, z, vx, vy, vz };
    }
    return { pts, end, land, exit };
  }
  /* Who gets to the ball, and how. The field set decides it (2026-12-16, user: "the field setup is not so affecting"):
     each man covers the ground round where he stands. A GOOD shot along the ground beats the ring unless it goes near a
     ring man, who can dive at it; a PERFECT one races past the ring, and only a man in the deep almost on its line can
     throw himself at it. In the air: standing catch, a jump for the high ones, a dive for the far ones. A dive or a jump
     can miss: the ball goes on and the others field it. FIELD_K: sharpness (1.3: 30% sharper, user 2026-12-15).
     ex: the man who has already dived and missed. */
  plan(path, ex) {
    const pts = path.pts, d = this.fd, K = FIELD_K, sp = lerp(6, 7.2, d / 2) * K, reach = .9 * K, sf = path.storm, safe = path.safe || sf; let best = null;
    for (const f of this.field) {
      f.it = null; f.chase = 0; if (f === ex) continue; f.go = null;
      const re = f.role === 'wk' ? .5 : .35, deep = f.role === 'deep', spec = f.role === 'wk' || f.role === 'bowl';
      const fs = sf ? sp * .3 : sp, past = path.thru ? !deep : path.deep && !deep, gs = path.thru || past ? 0 : sp;   // past: the shot is through him before he can run to it
      let st = null, dv = null;
      for (const p of pts) {
        const dx = p.x - f.x, dz = p.z - f.z, air = !p.b, v = air ? fs : gs, run = Math.max(0, p.t - re) * v, dist = Math.hypot(dx, dz);
        if (!st && p.y <= 2.4 && dist <= run + reach && (air || !(sf || path.thru && !deep || past && spec))) { st = { p, how: 'stand' }; break; }
        if (dv || safe || ex || spec || p.t < .75) continue;
        if (air && p.t > 1.5 && deep && p.y > 2.4 && p.y <= 9 && path.end === 'six' && dist <= run * .55 + .8) { dv = { p, how: 'jump' }; continue; }
        if (p.y > 1.5 || (!air && path.thru && !deep)) continue;
        const off = Math.min(DIVE_R, (p.t - re) * 5), need = Math.hypot(Math.max(0, Math.abs(dx) - off), dz);           // full length, sideways on the screen
        if (Math.abs(dx) > 2.2 && off > 3 && need <= run + .9) dv = { p, how: 'dive' };
      }
      if (dv && st && !(dv.p.b === false && st.p.b) && st.p.t - dv.p.t < .7) dv = null;                                   // on his feet if he can
      const c = dv || st;
      if (c) { f.it = c.p; f.how = c.how; }
      else if (path.end === 'stop') { const l = pts[pts.length - 1], dist = Math.hypot(l.x - f.x, l.z - f.z); f.it = { x: l.x, y: 0, z: l.z, b: true, t: Math.max(l.t, re + dist / sp) }; f.how = 'stand'; }
      if (f.it && (!best || f.it.t < best.it.t)) best = f;
    }
    const last = pts[pts.length - 1], tgt = best ? best.it : last;
    this.field.filter(f => f !== best && f !== ex && f.role !== 'wk' && f.role !== 'bowl')
      .sort((p, q) => Math.hypot(p.x - tgt.x, p.z - tgt.z) - Math.hypot(q.x - tgt.x, q.z - tgt.z)).slice(0, 2).forEach(f => f.chase = 2);
    if (!best) return { t: last.t, type: path.end, p: last };
    const it = best.it, how = best.how, f = best; f.chase = 1;
    if (how !== 'stand') return this.planDive(path, f, it, how);
    f.go = this.runTo(f, it.x, it.z, it.t, sp);
    if (!it.b) {
      const dist = Math.hypot(it.x - f.x, it.z - f.z), margin = Math.max(0, it.t - .35) * sp + reach - dist;
      const pc = sf ? .35 : clamp(.62 + margin * .07, .62, .95) - (d < .5 ? .14 : 0);   // under a storm four he usually spills it
      const ok = Math.random() < pc, ev = ok ? { t: it.t, type: 'catch', f, p: it } : this.fieldEv(f, it, it.t + .9, 'drop');
      ev.how = 'stand'; ev.act = { f, a: 'catch', hc: it.t, ct: .32 }; return ev;
    }
    const ev = this.fieldEv(f, it, it.t + .15, 'field'); ev.how = 'stand'; ev.act = { f, a: 'pickup', hc: it.t, ct: .2 }; return ev;
  }
  /* where a fielder runs to and when: off at a sprint once he has seen it, there in good time if he can be */
  runTo(f, x, z, by, sp) { const d = Math.hypot(x - f.x, z - f.z), t0 = f.role === 'wk' ? .5 : .35; return { x0: f.x, z0: f.z, x, z, t0, t1: Math.max(t0 + .05, Math.min(by, t0 + d / sp * 1.08)) }; }
  /* a dive or a jump: timed so his hands meet the ball (hc: when they do, ct: how far into the clip that is). When you
     are bowling it is yours to time: ev.tr, a tap as the ring closes (tryStep). Otherwise his own skill decides. */
  planDive(path, f, it, how) {
    const d = this.fd, s = it.x - f.x < 0 ? -1 : 1, sp = lerp(6, 7.2, d / 2) * FIELD_K, off = clamp(Math.abs(it.x - f.x), 3.4, DIVE_R), jump = how === 'jump';
    const ct = jump ? .34 : clamp((off - 2.2) / 17, .07, .27), ht = it.t - ct * 1.35, go = jump ? this.runTo(f, it.x, it.z, ht, sp) : this.runTo(f, it.x - s * off, it.z, ht, sp);
    const win = it.b ? this.fieldEv(f, it, it.t + .75, 'field') : { t: it.t, type: 'catch', f, p: it }; win.how = how;
    const pc = (jump ? .5 : it.b ? .62 : .45) * (.8 + .12 * d), act = { f, a: jump ? 'catch' : 'dive', s, hc: it.t, ct, ht, jump };
    const lose = this.plan(path, f); f.go = go; f.chase = 1; f.it = it;
    if (this.canDive && ht > 1.15) { lose.tr = { win, act, f, ht: ht - .12, hc: it.t, pc, how, air: !it.b, res: null }; return lose; }
    if (Math.random() < pc) { win.act = act; return win; }
    act.ht += .2; act.hc = 0; lose.near = act; return lose;                                 // a moment late: it beats him
  }
  /* how far in front of where he took off the diver's hands are, e seconds into the dive */
  diveHand(e) { const H = [1.4, 3.9, 5.6, 6.7, 7.4, 8.7], i = clamp(e * 10, 0, 4.99), k = Math.floor(i); return lerp(H[k], H[k + 1], i - k); }
  inDive(ev, t) { const a = ev.act, e = this.actTime(Object.assign({}, a, { ht: a.ht })); return { x: ev.p.x + a.s * (this.diveHand(e) - this.diveHand(a.ct) + SLIDE * E.out(clamp((t - a.hc) / .5, 0, 1))), y: lerp(ev.p.y, 1.2, clamp((t - ev.t) / .2, 0, 1)), z: ev.p.z }; }
  get canDive() { return false; }                          // do you time the dives? (when you bowl: BowlMatch)
  /* your dive: the ring closes on him; a tap as it meets him is a clean take, a little out is a half chance */
  tryStep(h, t) {
    const tr = h.tr; if (!tr || tr.res) { this.diveTap = false; return; }
    const e = t - tr.ht; let pc = -1, lab = '';
    if (this.diveTap && e > -.75) { const a = Math.abs(e); pc = a <= .17 ? 1 : a <= .33 ? .55 : 0; lab = a <= .17 ? 'PERFECT TIMING!' : e < 0 ? 'EARLY' : 'LATE'; }
    else if (e > .3) { pc = tr.pc * .45; lab = ''; }
    this.diveTap = false; if (pc < 0) return;
    const ok = Math.random() < pc, act = tr.act; tr.res = ok ? 'win' : 'lose'; tr.at = t; act.ht = t; if (!ok) act.hc = 0;
    this.startAct(act, t);
    if (ok) {
      const ev = h.ev = tr.win, rs = h.rs; act.on = 1; ev.act = act; buzz(30); Sfx.star();
      if (rs && ev.runs !== undefined) rs.q = Math.min(rs.q, Math.max(0, ev.runs - rs.done - (rs.cur !== null ? 1 : 0)));   // they see it stopped and stay
    }
    if (lab) this.pop(lab, 360, G.H * .3, 44, ok ? '#5dff9b' : '#ffb347', .9);
  }
  /* an action on the hit clock: started at ht, hands on the ball at hc (ct seconds into the clip) */
  startAct(a, t) { const f = a.f; f.act = { a: a.a, ht: t, hc: a.hc, ct: a.ct, jump: a.jump }; f.mv = false; if (a.s) { f.dx = a.s; f.dz = 0; } }
  actTime(a) {
    const t = this.hT; if (a.ht === undefined) return G.t - a.at;
    return a.hc > a.ht ? t < a.hc ? (t - a.ht) / (a.hc - a.ht) * a.ct : a.ct + (t - a.hc) / 1.35 : (t - a.ht) / 1.35;
  }
  fieldEv(f, it, tp, type) {
    const e1 = Math.hypot(it.x, it.z + 1), e2 = Math.hypot(it.x, it.z - 21), dist = Math.min(e1, e2);
    const total = tp + .4 + dist / (30 * FIELD_K), runs = Math.min(3, Math.floor(total / RUN_T));   // runs that are safe: home before the throw arrives
    return { t: it.t, tp, type, f, p: it, runs, total, end: Math.max(tp + .55, Math.min(total, runs * 3 + .25)), to: e1 > e2 ? { x: 0, z: 21 } : { x: 0, z: -1 } };
  }
  ballAt(t) {
    const h = this.hit, pts = h.path.pts, ev = h.ev, n = pts.length - 1;
    if (t <= ev.t || ev.type === 'six' || ev.type === 'four') {
      const e = h.path.exit;
      if (t > ev.t && ev.type === 'six' && e) { const q = Math.min(t - ev.t, h.path.land.tl); return { x: e.x + e.vx * q, y: Math.max(0, e.y + e.vy * q - 4.9 * q * q), z: e.z + e.vz * q }; }   // on into the stands
      if (t > ev.t) { const l = pts[n], k = pts[Math.max(0, n - 1)], ex = (t - ev.t) * 30; return { x: l.x + (l.x - k.x) * ex, y: Math.max(0, l.y + (l.y - k.y) * ex), z: l.z + (l.z - k.z) * ex }; }
      const i = Math.min(n, t * 30), i0 = Math.floor(i), a = pts[i0], b = pts[Math.min(n, i0 + 1)], u = i - i0;
      let y = lerp(a.y, b.y, u); const hy = this.handY(ev); if (hy && t > ev.t - .4) y = lerp(y, Math.max(hy, y), this.view * (1 - (ev.t - t) / .4));   // into his hands, up where the figure's hands are
      return { x: lerp(a.x, b.x, u), y, z: lerp(a.z, b.z, u) };
    }
    if (ev.how === 'dive' && ev.act && (ev.type === 'catch' || t < ev.tp + .4)) return this.inDive(ev, t);      // in his hands as he lands
    if (ev.type === 'catch') return { x: ev.p.x, y: this.handY(ev) || ev.p.y, z: ev.p.z };
    if (t < ev.tp + .4) return { x: ev.p.x, y: t < ev.tp ? Math.max(0, ev.p.y * (1 - (t - ev.t) / .3)) : 1, z: ev.p.z };
    const u = clamp((t - ev.tp - .4) / Math.max(.1, ev.total - ev.tp - .4), 0, 1);
    return { x: lerp(ev.p.x, ev.to.x, u), y: 1 + Math.sin(u * Math.PI) * 4, z: lerp(ev.p.z, ev.to.z, u) };
  }
  handY(ev) { return ev.act && ev.act.a === 'catch' || ev.how === 'jump' ? ev.how === 'jump' ? 12 : 8.6 : 0; }   // in ball-height metres as the overhead view draws them
  /* the ball is in a man's hands, and his clip shows it there */
  ballHeld(h, t) { const ev = h.ev; return ev.how && ev.how !== 'dive' && t > ev.t + .05 && (ev.type === 'catch' || (ev.type === 'field' && t < ev.tp + .4)); }
  simHit(dt) {
    const h = this.hit; this.hT += dt * 1.35; this.hReal += dt; const t = this.hT; if (this.ph === 'hit') this.tryStep(h, t); const ev = h.ev;
    if (this.hReal > .2) this.viewT = 1;
    this.bp = this.ballAt(t);
    const sp = 6.5 * 1.35 * dt;
    for (const f of this.field) {
      const px = f.x, pz = f.z;
      if (f.go) {                                             // off the mark, flat out, and set before the ball arrives
        const g = f.go, u = clamp((t - g.t0) / (g.t1 - g.t0), 0, 1), k = lerp(u, u * u * (3 - 2 * u), .35), sl = f.act && f.act.a === 'dive' && f.act.hc ? SLIDE * E.out(clamp((t - f.act.hc) / .5, 0, 1)) * Math.sign(f.dx) : 0;   // and the slide after a dive
        f.x = lerp(g.x0, g.x, k) + sl; f.z = lerp(g.z0, g.z, k); f.mv = !f.act && u > 0 && u < 1; f.set = u >= 1;
        if (f.act) continue;
      }
      else if (f.chase === 2 && t > .4) { const dx = this.bp.x - f.x, dz = this.bp.z - f.z, dd = Math.hypot(dx, dz); f.mv = dd > 5 && !h.done; if (f.mv) { f.x += dx / dd * sp * .8; f.z += dz / dd * sp * .8; } }
      if (f.mv && Math.hypot(f.x - px, f.z - pz) > 1e-4) { f.dx = f.x - px; f.dz = f.z - pz; f.stp = (f.stp || 0) + Math.hypot(f.dx, f.dz) * TAU / RUN_STRIDE; }   // which way he is running; strides taken
    }
    if (this.view > .5) { this.trail.push([TD.x(this.bp.x), TD.y(this.bp.z) - this.bp.y * TD.k * .8]); if (this.trail.length > 16) this.trail.shift(); }
    this.stepActs(h, t);
    if (this.ph !== 'hit') return;
    if (!h.done && t >= h.ev.t) {
      h.done = true;
      if (ev.type === 'six') this.outcome({ runs: 6, six: 1 });
      else if (ev.type === 'four') {
        for (const f of this.field) if (f.chase === 2 && !f.act && Math.hypot(f.x - this.bp.x, f.z - this.bp.z) < 11) this.startAct({ f, a: 'dive', s: this.bp.x < f.x ? -1 : 1 }, t);   // despairing dive as it beats him
        this.outcome({ runs: 4, four: 1 });
      }
      else if (ev.type === 'catch') { this.outcome({ wk: 'CAUGHT' }); if (ev.how !== 'stand') { this.bn.title = ev.how === 'dive' ? 'DIVING CATCH!' : 'FLYING CATCH!'; this.shake = 10; } }
      else if (ev.type === 'drop') { ev.f.act = { a: 'sad', at: G.t }; this.pop('DROPPED!', 360, G.H * .36, 58, '#ffd23f'); Sfx.cheer(.3, 1.4); }
    }
    if (ev.runs !== undefined && !h.over) this.runStep(h, t);
  }
  /* start each man's dive, jump, catch or pick-up in time for the ball */
  stepActs(h, t) {
    for (const a of [h.ev.act, h.near]) if (a && !a.on && t >= (a.ht !== undefined ? a.ht : a.hc - a.ct * 1.35)) { a.on = 1; this.startAct(a, a.ht !== undefined ? a.ht : a.hc - a.ct * 1.35); }
    for (const f of this.field) f.lift = f.act && f.act.jump ? 1.15 * Math.sin(Math.PI * clamp(this.actTime(f.act) / (f.act.ct * 2), 0, 1)) : 0;
    if (h.ev.how === 'dive' && h.ev.type === 'field' && !h.cheered && t >= h.ev.t) { h.cheered = 1; this.pop('WHAT A STOP!', 360, G.H * .3, 54, '#5dd6ff'); Sfx.cheer(.3, 1.4); this.shake = 5; }
  }
  /* ---------- running between the wickets ----------
     A run takes RUN_T on the hit clock. Your batters run by themselves: every run that is safe (home before the throw
     reaches the stumps at ev.total). An AI batter plans its own runs, now and then risking one more and being run out. */
  startRuns(h) {
    const w = h.tr && h.tr.win, ev = h.ev.runs === undefined && w && w.runs !== undefined ? w : h.ev; if (ev.runs === undefined) return;   // (racing to the rope past your diving man: they run till it is over)
    const rs = h.rs = { done: 0, cur: null, q: 0, stop: 0 };
    let want = this.humanBat ? Math.min(3, ev.runs) : this.aiRuns(ev);                    // the batters take every run that is safe
    if (want > 0) { rs.cur = 0; rs.q = want - 1; }
  }
  aiRuns(ev) { return Math.min(3, ev.runs); }             // the AI batter's plan (BowlMatch adds a little daring)
  runStep(h, t) {
    const ev = h.ev, rs = h.rs;
    if (!h.thrown && t >= ev.tp + .02) { h.thrown = true; this.startAct({ f: ev.f, a: 'throw', s: ev.to.x < ev.f.x ? -1 : 1 }, t); }   // the ball leaves his hand at tp + .4
    if (rs.cur !== null && t - rs.cur >= RUN_T && t < ev.total + .001) {            // home: one more run
      rs.done++; rs.cur = null; rs.stop = t; this.pop('' + rs.done, 360, G.H * .34, 90, '#fff'); Sfx.tick();
      if (rs.q > 0 && rs.done < 3) { rs.q--; rs.cur = t; } else rs.q = 0;
    }
    if (t >= ev.total) {                                     // the ball is back at the stumps
      if (rs.cur !== null) {
        const short = rs.cur + RUN_T - ev.total;
        if (short < .35 && Math.random() < .3) { rs.done++; rs.cur = null; rs.q = 0; this.pop('SAFE!', 360, G.H * .36, 70, '#5dff9b'); Sfx.cheer(.3, 1.2); }   // fumbled: he makes it
        else { h.over = true; return this.runOut(h); }
      }
      if (t >= ev.total + .25) { h.over = true; this.outcome({ runs: rs.done }); }
      return;
    }
    if (rs.cur === null && rs.q === 0 && t >= ev.tp + .5 && t >= rs.stop + .6) { h.over = true; this.outcome({ runs: rs.done }); }   // they stay put
  }
  runOut(h) {
    const rs = h.rs, k = rs.done + 1, toBowler = h.ev.to.z > 10, idx = (toBowler === (k % 2 === 1)) ? h.s0 : h.s0 ^ 1;   // the batter running to the end the ball went to
    this.shake = 10;
    this.outcome({ wk: 'RUN OUT', runs: rs.done, out: idx });
  }
  /* o: { runs, four, six } | { wk: how } | { wide } ; o.nb marks a no-ball (one extra, not a legal ball) */
  outcome(o) {
    this.fig(o);
    const so = this.storm, legal = !o.wide && !o.nb;
    if (so && legal) so.n--;                                // a storm lasts so many legal balls
    if (this.humanBat) { if (o.wk) this.stormReset(); }
    else this.chargeStorm(o.wk && o.wk !== 'RUN OUT' ? STORM_GAIN.wkt : legal && !o.wk && !(o.runs > 0) ? STORM_GAIN.dot : 0);
    const b = this.bt[this.si], reg = this.hit ? REGION(this.hit.a * 180 / Math.PI * this.hand) : '', land = o.six && this.hit && this.hit.path.land;
    if (o.wide) { this.runs++; this.ov.push('wd'); }
    else {
      if (!o.nb) this.balls++; b.b++;
      if (o.wk) {
        this.wk++; this.ov.push('W'); this.outB = true; this.wkHow = o.wk;
        const r = o.runs || 0; if (r) { this.runs += r; b.r += r; }                 // runs completed before a run-out count
        this.outIdx = o.out !== undefined ? o.out : this.si; if (r % 2) this.si ^= 1;
      }
      else {
        const r = o.runs || 0; this.runs += r + (o.nb ? 1 : 0); b.r += r; this.ov.push(o.nb ? 'nb' + (r || '') : r);
        if (o.six) this.st.s++; if (o.four) this.st.f++;
        if (r % 2) this.si ^= 1;
      }
    }
    const msN = b.r >= 100 ? 100 : b.r >= 50 ? 50 : 0;                                     // a batter's fifty or hundred: a moment of its own, after the ball's banner
    if (msN > (b.ms || 0)) { b.ms = msN; this.mile = { n: msN, b, at: null, dur: msN === 100 ? 4.8 : 3.2 }; }
    this.react = o.wk ? { a: 'cheer', at: G.t } : (o.six || o.four) ? { a: 'sad', at: G.t } : null;      // how the fielding side takes it
    if (o.wk) this.wkAt = G.t; else if (o.wide || o.nb || o.runs) this.bumpAt = G.t;
    this.ovAt = this.umpAt = G.t; this.lastO = o;
    this.sig = { c: o.wk ? 'out' : o.six ? 'six' : o.four ? 'four' : o.wide ? 'wide' : o.nb ? 'noball' : 'nod', at: G.t };   // the umpire's signal
    this.bn = Object.assign({ t: 0, sub: '', dur: 1.2, team: this.fc, mirror: this.bowl.arm === 'L', who: this.cutCast(b) }, this.present(o, reg));
    this.cheerOn(o);
    if (so && so.k === 'bat' && o.six) { this.bn.title = 'STORM SIX!'; this.bn.col = '#9fe3ff'; if (this.cfg.mode !== 'duel') { this.bn.sub = '+' + STORM_COINS + ' COINS'; Save.d.coins += STORM_COINS; this.stormCoins += STORM_COINS; Sfx.coin(); } }
    if (so && so.k === 'bowl' && o.wk) this.bn.sub = 'STORM BALL!' + (this.bn.sub ? '  ·  ' + this.bn.sub : '');
    if (land) {                                              // how far it went
      this.bn.sub = land.d + 'M' + (this.bn.sub ? '  ·  ' + this.bn.sub : '');
      if (!this.bowling && land.d > (Save.d.long || 0)) { Save.d.long = land.d; Save.save(); this.toast('LONGEST SIX EVER!', land.d + ' METRES', '#ffd23f', 2.8); }
    }
    if (Daily.on(this)) {                                    // daily missions
      const r = o.runs || 0;
      if (!this.bowling) { if (o.six) Daily.add('six'); if (o.four) Daily.add('four'); if (r) Daily.add('runs', r); if (land) Daily.best('long', land.d); }
      else if (o.wk) Daily.add('wkts'); else if (!r && !o.wide && !o.nb) Daily.add('dots');
    }
    this.rDur = o.wk ? Math.max(this.bn.dur, batExit(this)) : this.bn.dur;
    if (this.mile && this.mile.at === null) { this.mile.at = G.t + this.bn.dur * .7; this.rDur = Math.max(this.rDur, this.bn.dur * .7 + this.mile.dur); }
    this.setPhase('result');   // a dismissed batter walks all the way off
  }
  /* who appears in a banner's cut-in: the batter (b) or the bowler, each with his own look and celebration */
  cutCast(b) {
    const w = this.bowlF;
    return { hero: { team: this.bc, look: b.look, e: b.e, lh: b.lh, fem: !!b.fem, bat: !this.bowling ? (myGear() ? myGear().bat.c : Save.d.bat ? this.batI.c : null) : null }, bowler: { team: this.fc, look: w.look, e: w.e, mirror: this.bowl.arm === 'L' } };
  }
  /* what the umpire is doing: his signal after a ball, the free-hit sign before one, otherwise standing easy */
  umpSig() {
    const s = this.sig, ph = this.ph;
    if (s && ph === 'result' && G.t - s.at < 2.2) { const e = G.t - s.at - .25; return e < 0 ? ['stand', G.t] : [s.c, e]; }
    if (this.freeHit && (ph === 'walk' || ph === 'pick' || ph === 'aim')) return ['freehit', G.t];
    return ['stand', G.t + 2];
  }
  /* banner, sound and crowd for a ball's outcome, told from your side */
  present(o, reg) {
    if (o.wide) return { title: 'WIDE', sub: '+1 RUN', col: '#9fe3ff' };
    if (o.wk) { Sfx.groan(); buzz(120); this.shake = 14; return { title: o.wk === 'RUN OUT' ? 'RUN OUT!' : 'OUT!', sub: o.wk === 'CAUGHT' ? 'CAUGHT AT ' + reg : o.wk === 'RUN OUT' ? (o.runs ? o.runs + (o.runs > 1 ? ' RUNS' : ' RUN') + ' COMPLETED' : 'GONE FOR ONE TOO MANY') : o.wk, col: '#ff4d5e', dur: 1.75, big: true, cut: 'bowler', shake: true }; }
    const r = o.runs || 0;
    if (o.six) { Sfx.cheer(.62, 3.2); buzz(60); this.cheerT = 2; this.confetti(); this.fireworks(6); return { title: 'SIX!', col: '#ffd23f', sub: pick(this.bowling ? ['INTO THE CROWD!', 'MASSIVE HIT!', 'OVER ' + reg + '!'] : ['INTO THE CROWD!', 'OUT OF THE PARK!', 'OVER ' + reg + '!', 'SEE YOU LATER, BALL!', 'THAT ONE NEEDS A PASSPORT!', 'SOMEBODY CALL THE BALL BOY!', 'THE BALL HAS LEFT THE CHAT']), dur: 1.65, big: true, cut: 'hero', img: this.heroImg, burst: true }; }
    if (o.four) { Sfx.cheer(.42, 2.4); this.cheerT = 1.2; return { title: 'FOUR!', col: '#5dff9b', sub: pick(this.bowling ? ['THROUGH ' + reg + '!', 'RACES AWAY!', 'FINDS THE GAP!'] : ['THROUGH ' + reg + '!', 'RACES AWAY!', 'FINDS THE GAP!', 'NO NEED TO RUN!', 'THE FIELDERS JUST WAVED', 'ROPE, MEET BALL']), dur: 1.35, big: true, cut: 'umpire', sign: '4' }; }
    if (r > 0) { Sfx.cheer(.12, 1); return { title: r + (r > 1 ? ' RUNS' : ' RUN'), col: '#ffffff', dur: .8, sub: this.bowling ? '' : pick(r > 1 ? ['QUICK FEET!', 'RUN, RUN, RUN!', 'LEGS LIKE LIGHTNING'] : ['KEEP IT TICKING', 'SNEAKY SINGLE', 'EVERY RUN COUNTS']) }; }
    if (this.bowling) return { title: 'DOT BALL', col: '#c9d1f0', dur: .8, sub: this.dl && this.dl.type && !this.hit ? this.dl.type : '' };
    const miss = this.tfb && this.tfb.q === 'miss';        // batting: a cheeky line for a ball that got nothing
    return { title: 'DOT BALL', col: '#c9d1f0', dur: .8, sub: pick(miss ? ['FRESH AIR!', 'SWING AND A MISS!', 'THE BALL SAYS HI', 'ANYONE SEEN THE BALL?', 'NICE BREEZE THOUGH']
      : this.hit ? ['STRAIGHT TO THE FIELDER', 'NO RUN. NO FUN.', 'THEY WERE WAITING FOR THAT'] : ['JUST LOOKING', 'WELL LEFT... PROBABLY', 'SAVING IT FOR THE NEXT ONE']) };
  }
  nextBall() {
    let fresh = null, freshI = -1; if (this.outB) { const oi = this.outIdx !== undefined ? this.outIdx : this.si, ob = this.bt[oi]; this.bcard.push({ n: ob.n, num: ob.num, r: ob.r, b: ob.b, o: ob.o, how: this.wkHow || 'OUT' }); this.bt[oi] = this.nb(this.nbi++); this.outB = false; this.outIdx = undefined; fresh = this.bt[oi].n; freshI = oi; }
    this.bn = null; this.viewT = 0; this.stB = 0; this.overDone = false; const c = this.cfg;
    if (this.balls >= 6 && !Save.d.tut2 && !this.bowling) { Save.d.tut2 = 1; Save.save(); }
    if (c.target && this.runs >= c.target) return this.finish(!this.bowling);
    if (this.wk >= c.wk && this.balls < this.total && this.canRevive()) { this.setPhase('revive'); this.revAt = G.t; return; }
    if (this.wk >= c.wk || this.balls >= this.total) return this.finish(this.bowling);
    if (this.ov.filter(legalBall).length >= 6) {
      const rs = this.ov.reduce((a, v) => a + ballRuns(v), 0), ws = this.ov.filter(v => v === 'W').length;
      this.overEnd(rs, ws);
      this.toast('END OF OVER ' + (this.balls / 6), rs + (rs === 1 ? ' RUN' : ' RUNS') + (ws ? '  ·  ' + ws + (ws > 1 ? ' WICKETS' : ' WICKET') : ''), '#8a6bff');
      this.ov = []; this.si ^= 1; this.newOver(); this.overDone = true;
    }
    const walksIn = fresh && freshI === this.si;                 // the new batter is on strike: he walks in to the crease
    if (fresh) { this.entT = walksIn ? 0 : undefined; this.toast('NEW BATTER', fresh, this.batSide.c1); }
    this.walkDur = walksIn ? batEntry(this) + .25 : .5;
    if (!this.overDone && this.fset) {
      if (--this.fset.left <= 0) this.changeField();                                         // a new field every two or three balls
      else if (this.fset.hand !== this.hand) this.placeField(this.fset.name, true);          // the same field, mirrored for a striker of the other hand
      if (this.fmove) this.walkDur = Math.max(this.walkDur, this.fmove.d + .15);
    }
    if (this.storm && this.storm.n <= 0) { this.storm = null; this.toast('THE STORM PASSES', this.stormCoins ? '+' + this.stormCoins + ' STORM COINS' : '', '#7fd0ff', 2); this.stormCoins = 0; }
    else if (!this.storm && this.sm >= 1 && this.stormOn) { this.startStorm(); this.walkDur = Math.max(this.walkDur, 1.9); }
    const lo = this.lastO;                                     // a boundary: as the camera comes back to him, he celebrates it (the 3D batter's own clips, from either end)
    if (lo && (lo.six || lo.four) && !lo.wk && !fresh && !this.overDone) this.emote('batter', lo.six ? 'cele_six' : 'cele_four', .2, lo.six ? 1.75 : 1.5);
    const stk = this.bt[this.si]; if (this._stk && this._stk !== stk) this.stkAt = G.t; this._stk = stk;   // the strike has changed hands: say so
    this.lift = 0; this.sw = null;                             // back to the stance between balls
    this.hit = null; this.setPhase('walk');
  }
  overEnd(rs, ws) { }
  endBanner(won) {
    const c = this.cfg, tie = !won && c.target && this.runs === c.target - 1;
    return { title: won ? 'VICTORY!' : c.mode === 'smash' ? 'GAME OVER' : tie ? 'SO CLOSE!' : 'DEFEAT', sub: won ? 'TARGET CHASED DOWN' : c.mode === 'smash' ? this.runs + ' RUNS' : 'FELL SHORT BY ' + (c.target - this.runs), col: won ? '#ffd23f' : '#ff4d5e', cut: won ? 'hero' : 'bowler' };
  }
  /* all out with balls left: one more wicket for watching an ad (once a match; single-player chases, not duels or friends' challenges) */
  canRevive() { const m = this.cfg.mode; return !this.bowling && !this.revived && !!this.cfg.target && !/duel|challenge|daily|full/.test(m || '') && !this.cfg.full && (typeof Ads !== 'undefined') && Ads.left() > 0; }
  drawRevive() {
    const H = G.H, u = E.back(clamp((G.t - this.revAt) / .35, 0, 1)), c = this.cfg;
    ctx.fillStyle = `rgba(6,8,30,${.7 * Math.min(1, u)})`; ctx.fillRect(0, 0, 720, H);
    popAt(360, H * .45, u, 1, () => {
      panel(80, H * .45 - 220, 560, 440, 30);
      T('ALL OUT!', 360, H * .45 - 160, 54, '#ff5d6e', 'center', { st: '#141033', sw: 4 });
      T((c.target - this.runs) + ' MORE TO WIN  ·  ' + (this.total - this.balls) + ' BALLS LEFT', 360, H * .45 - 100, 20, '#fff', 'center', { it: false, w: 900, max: 520 });
      T('WATCH A SHORT AD FOR ONE MORE WICKET', 360, H * .45 - 56, 17, '#9fb0ff', 'center', { it: false, w: 800, max: 520 });
    });
    if (u < .7) return;
    if (Btn(360, H * .45 + 40, 440, 100, 'EXTRA WICKET', { pulse: 1, fs: 36, sub: 'WATCH AD', sfs: 15, c: '#5dff9b', tc: '#141033' }))
      Ads.show('ONE MORE WICKET', () => { this.revived = true; this.cfg = Object.assign({}, this.cfg, { wk: this.cfg.wk + 1 }); this.toast('ONE MORE WICKET!', 'YOUR INNINGS GOES ON', '#5dff9b', 2.4); this.nextBall(); });
    if (Btn(360, H * .45 + 150, 300, 70, 'NO THANKS', { c: '#4a5380', tc: '#fff', fs: 24 })) { this.revived = true; this.finish(this.bowling); }
  }
  finish(won) {
    this.won = won; this.hit = null; this.viewT = 0;
    if (won || this.cfg.mode !== 'smash') this.cheerOn({ win: this.bowling ? !won : !!won });
    this.bn = Object.assign({ t: 0, big: true, dur: 9, team: this.fc, img: this.heroImg, burst: won, shake: !won, mirror: this.bowl.arm === 'L', who: this.cutCast(this.bt[this.si]), vic: true }, this.endBanner(won));
    if (won) this.fireworks(10);
    this.react = { a: this.batWon ? 'sad' : 'cheer', at: G.t };
    if (won) { Sfx.win(); Sfx.cheer(.6, 3.5); this.confetti(); this.cheerT = 3; } else Sfx.lose();
    this.setPhase('end');
  }
  fireworks(n) { fwLaunch(this, n); }
  /* ---------- scorecard ---------- */
  figName(bc) { return (this.alienSide ? this.cfg.opp.names : RIVALS)[7 + Math.floor(bc / 6) % 4]; }
  get alienSide() { return !!(this.cfg.opp.sp && !this.cfg.bowl); }   // Galactic Tour: the fielding side are aliens
  fLook(i) { return this.bowling ? myLook(i, this.fsalt) : this.alienSide ? alienLook(this.cfg.opp, i) : lookOf(i, this.fsalt); }   // you field: your side, as the player you picked   // the rivals' bowlers take an over each in turn
  fig(o, bc) {                                               // the bowler's figures for this ball (bc: legal balls before it)
    const n = this.figName(bc === undefined ? this.balls : bc), f = this.bfig[n] || (this.bfig[n] = { b: 0, r: 0, w: 0 });
    if (!o.wide && !o.nb) f.b++; f.r += (o.wide ? 1 : 0) + (o.nb ? 1 : 0) + (o.runs || 0); if (o.wk && o.wk !== 'RUN OUT') f.w++;
  }
  batCard() { const allOut = this.wk >= this.cfg.wk; return this.bcard.concat(this.bt.filter(x => !allOut || x.b > 0).map(x => ({ n: x.n, num: x.num, r: x.r, b: x.b, o: x.o, how: null }))).sort((a, b) => (a.o || 0) - (b.o || 0)); }   // in batting order
  bowlCard() { return Object.keys(this.bfig).map(n => Object.assign({ n }, this.bfig[n])); }
  /* squad upgrades: your batter's timing widens the windows, his power adds distance */
  winSq() { const w = this.win(), b = this.bt && this.bt[this.si]; if (!this.humanBat || !b || b.sq === undefined) return w; const k = 1 + .07 * squadLvl(b.sq).t; return { pf: w.pf * k, gd: w.gd * k, ok: w.ok * k }; }
  powSq() { const b = this.bt && this.bt[this.si]; return this.humanBat && b && b.sq !== undefined ? 1 + .06 * squadLvl(b.sq).p : 1; }
  pop(s, x, y, size, col, d = .9) { this.pops.push({ s, x, y, size, col, t: 0, d }); }
  confetti() { for (let i = 0; i < 90; i++) this.parts.push({ x: rand(720), y: rand(-200, 0), vx: rand(-60, 60), vy: rand(200, 520), g: 120, life: rand(1.6, 2.8), c: pick(['#ffd23f', '#ff4d5e', '#5dff9b', '#5ec8ff', '#ffffff', '#ff8a2a']), r: rand(5, 10), cf: 1, ro: rand(6) }); }

  /* ---------- update ---------- */
  update(dt) {
    this.smV += (this.sm - this.smV) * Math.min(1, dt * 5);
    if (this.hs > 0) { this.hs -= dt; return; }
    this.pt += dt; const ph = this.ph;
    if (this.sw) this.sw.t += dt; if (this.tfb) this.tfb.t += dt; if (this.stB) this.stB += dt; if (this.bn) this.bn.t += dt;
    if (this.impact) this.impact.t += dt; if (this.entT !== undefined) this.entT += dt;
    if (this.spd) this.spd.t += dt; if (this.pring) this.pring.t += dt;
    this.moveField(dt);                                       // fielders on their way to a new field
    if (ph === 'walk') { this.bowlF.z = lerp(this.bowlF.z, this.z0, Math.min(1, dt * 6)); this.bowlF.x = this.bowlF.hx; if (this.pt > this.walkDur && !(!this.bowling && this.emoteNow('batter'))) this.startBall(); }
    else if (ph === 'runup') {
      this.bowlF.z = lerp(this.z0, 19.6, this.pt / this.R);
      this.dustT -= dt;
      if (this.dustT <= 0) {                                 // dust kicked up by the run-up
        this.dustT = .1; const dx = P.x(this.bowlF.x, this.bowlF.z), dy = P.y(0, this.bowlF.z);
        for (let i = 0; i < 2; i++) this.parts.push({ x: dx + rand(-9, 9), y: dy, vx: rand(-26, 26), vy: rand(-46, -12), g: 60, life: rand(.25, .45), c: 'rgba(238,226,186,.7)', r: rand(2.5, 5) });
      }
      if (this.pt >= this.R) this.release();
    }
    else if (ph === 'flight') {
      this.bT += dt; this.lift = Math.min(1, this.lift + dt * 5); this.bowlF.z = Math.max(18.8, this.bowlF.z - dt * 3);
      const dl = this.dl, p = this.bp = this.delivPos(dl, this.bT);
      if (!this.bounced && this.bT >= dl.t1) {
        this.bounced = true; Sfx.bounce(); const bx = P.x(dl.xb, dl.zb), by = P.y(0, dl.zb); this.pring = { x: dl.xb, z: dl.zb, t: 0 };
        for (let i = 0; i < 6; i++) this.parts.push({ x: bx, y: by, vx: rand(-60, 60), vy: rand(-90, -20), g: 200, life: .35, c: 'rgba(226,205,150,.9)', r: rand(2, 4) });
      }
      if (p.z <= 0 && !this.chk) {
        this.chk = true;
        if (Math.abs(p.x) < .15 && p.y < .76 && !(this.humanBat && this.storm && this.storm.k === 'bat')) {   // (never bowled in your storm over)
          this.stB = .001; Sfx.stumps(); const sx = P.x(0, 0), sy = P.y(.7, 0);
          for (let i = 0; i < 10; i++) this.parts.push({ x: sx, y: sy, vx: rand(-260, 260), vy: rand(-520, -120), g: 1100, life: .9, c: '#ffe9a8', r: rand(3, 6), cf: 1, ro: rand(6) });
          this.streak = 0; this.outcome({ wk: 'BOWLED' }); return;
        }
      }
      if (p.z < -5) { if (dl.wide && !this.swung) this.outcome({ wide: 1 }); else this.outcome({ runs: 0 }); }
    }
    else if (ph === 'hit') this.simHit(dt);
    else if (ph === 'result') { if (this.hit) this.simHit(dt); else if (this.bp && this.bT) { this.bT += dt; if (this.bp.z > -9) this.bp = this.delivPos(this.dl, this.bT); } if (this.pt > this.rDur) this.nextBall(); }
    else if (ph === 'end') { if (this.pt > 2.2) G.go(() => this.after()); }
  }
  after() { return new ResultScene(this); }                 // the scene that follows the match (multiplayer modes go elsewhere)
  hudInfo() {
    const c = this.cfg;
    if (c.target) return [this.bowling ? 'THEY NEED  ·  TARGET ' + c.target : 'TARGET ' + c.target, this.bowling ? '#9fe3ff' : '#ffd23f', Math.max(0, c.target - this.runs) + ' OFF ' + (this.total - this.balls)];
    if (this.cfg.mode === 'last') return ['LAST OVER', '#5dff9b', 'STREAK ' + (Save.d.lastSt || 0)];
    return ['SUPER SMASH', '#ff8fb0', 'BEST ' + Math.max(Save.d.best, this.runs)];
  }
  fx(dt) {
    this.shake *= Math.exp(-9 * dt); this.cheerT = Math.max(0, this.cheerT - dt);
    for (const p of this.parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d);
    for (const q of this.toasts) q.t += dt; this.toasts = this.toasts.filter(q => q.t < q.d);
    fwUpdate(this, dt);
  }
  /* ---------- frame ---------- */
  tutDone() { return Save.d.tut; }
  tutPanel(y, t) { return helpPanel(y, t); }
  markTut() { Save.d.tut = 1; Save.save(); }
  begin() {                                                // first ball, after the intro (and the how-to-play the first time)
    this.setPhase('walk');
    if (this.sm >= 1 && !this.storm && this.stormOn) { this.startStorm(); this.walkDur = Math.max(this.walkDur, 1.9); }   // a match that starts with the storm up
  }
  input(LB) {                                              // batting: the swipe
    const s = Input.swipe;
    if (s && this.ph === 'flight' && !this.swung && this.bT > .1) this.swing(s);
  }
  frame(dt) {
    const H = G.H, LB = { x: 360, y: H - 112, w: 150, h: 132 };
    if (this.paused !== this._wp) { this._wp = this.paused; this.pauseAt = G.t; }             // clocks for the panel entrances
    if (this.tutOpen !== this._wt) { this._wt = this.tutOpen; this.tutAt = G.t; }
    if (!this.paused && !this.tutOpen) {
      if (this.ph === 'intro') { if (this.introTap && this.introTap()) { } else if (Input.tap || Input.enter) { Input.tap = null; Input.enter = 0; Sfx.click(); if (!this.tutDone()) this.tutOpen = true; else this.begin(); } }
      else if (this.ph === 'revive') { }
      else if (this.ph !== 'end') {
        if (inBox(Input.press, 668, 50, 90, 90)) { this.paused = true; G.focus = 0; Sfx.click(); Input.swipe = null; Input.press = null; Input.tap = null; }
        else if (!this.emoteInput()) this.input(LB);
      }
      const ts = this.timeScale(); this.stepView(dt); this.update(dt * ts); this.fx(dt * ts);
    }
    ctx.save();
    if (this.shake > .4) ctx.translate(rand(-1, 1) * this.shake, rand(-1, 1) * this.shake);
    this.drawViews();
    for (const p of this.parts) {
      ctx.globalAlpha = clamp(p.life * 3, 0, 1); ctx.fillStyle = p.c;
      if (p.cf) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ro + p.life * 7); ctx.fillRect(-p.r / 2, -p.r / 3, p.r, p.r * .66); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1; fwDraw(this); ctx.restore();
    if (this.camShot) {
      const e = (G.t - this.camAt) / .3;
      if (e >= 1) this.camShot = null;
      else { ctx.save(); ctx.beginPath(); ctx.rect(0, 142, 720, H - 142); ctx.clip(); ctx.globalAlpha = 1 - E.io(Math.max(0, e)); blit(this.camShot); ctx.restore(); }
    }
    this.drawStormSky(dt);
    this.drawSquad(dt);
    this.drawHUD(LB); this.drawEmoteUI();
    if (this.ph !== 'intro' && this.ph !== 'end') drawToasts(this);
    drawPops(this);
    drawBanner(this);
    if (this.ph === 'revive') this.drawRevive();
    this.drawStormFx();
    this.drawMilestone();
    if (this.ph === 'intro') this.drawIntro();
    if (this.tutOpen) this.drawTut();
    if (this.paused) this.drawPause();
  }
  /* A batter's fifty or hundred: the play stops for a moment of its own, quite unlike a boundary's banner.
     FIFTY: the bat raised to the crowd, a burst of light, confetti, a short fanfare.
     CENTURY: bigger and longer: the bat thrust to the sky and struck by lightning (the game's own signature moment),
     fireworks, a roar turning to a laugh, the full flourish. A rival's milestone (when you bowl) gets a quieter card. */
  drawMilestone() {
    const ml = this.mile; if (!ml || ml.at === null) return; const e = G.t - ml.at; if (e < 0) return;
    if (e > ml.dur) { this.mile = null; return; }
    const H = G.H, big = ml.n >= 100, b = ml.b, mine = this.humanBat, al = clamp(e / .25, 0, 1) * clamp((ml.dur - e) / .35, 0, 1), cy = 142 + (H - 142) * .5;
    if (!ml.on) {
      ml.on = 1; Sfx.fanfare(big, mine); Sfx.cheer(mine ? (big ? .75 : .6) : .3, ml.dur + .6); buzz(big ? 120 : 60);
      if (mine) { this.confetti(); this.cheerT = ml.dur; if (big) this.fireworks(12); }
    }
    const col = mine ? (big ? '#ffd23f' : '#9fe3ff') : '#ffb0b0', C = RIG.hero.clips, st = C.home.marks.strike;
    ctx.save(); ctx.globalAlpha = al;
    ctx.fillStyle = 'rgba(5,8,30,.84)'; ctx.fillRect(0, 142, 720, H - 142);
    sunburst(360, cy, 600, col, (big ? .2 : .13) * al, G.t * (big ? .5 : .3), big ? 18 : 14);
    T('' + ml.n, 360, cy - 20, big ? 330 : 360, mine ? 'rgba(255,210,63,.12)' : 'rgba(255,255,255,.07)', 'center', { max: 700 });   // the number, huge, behind him
    const hk = Math.min(430, (H - 142) * .36) * (.6 + .4 * E.back(clamp(e / .4, 0, 1))), hy = cy + hk * .6;
    let clip = 'cheer_salute', ct = e, ex = 'laugh';
    if (big) { clip = 'home'; ct = e < 1.35 ? st - .5 + e : Math.min(st + 1.4, st + .85 + (e - 1.35) * .22); ex = e < .45 ? 'smile' : e < 1.7 ? 'shout' : 'laugh'; }   // the bat to the sky, and held there
    groundShadow(360, hy, hk * .28, .4);
    Puppet.tip = null;
    Puppet.draw('hero', clip, ct, 360, hy, hk, { az: 84, el: 6, team: this.bc, look: b.look, num: b.num, fem: !!b.fem, mirror: !!b.lh, bat: mine && !this.bowling ? (myGear() ? myGear().bat.c : Save.d.bat ? this.batI.c : null) : null, expr: ex, noBall: true });
    if (big && Puppet.tip) {                                   // the storm answers a hundred
      const tp = Puppet.tip, q = e - .5;
      if (q > 0 && !ml.zap) { ml.zap = 1; Sfx.zap(); this.shake = 10; }
      if (q > 0 && q < .75) {
        const f = 1 - q / .75, fl = Math.floor(q * 26) % 3 === 1 ? .45 : 1;
        ctx.fillStyle = `rgba(215,235,255,${.4 * f * fl})`; ctx.fillRect(0, 142, 720, H - 142);
        ctx.save(); ctx.globalAlpha = al * f * fl; stormBolt(tp[0] + 120, 150, tp[0], tp[1], 7, 2.3, 9); stormBolt(tp[0] + 40, tp[1] * .5, tp[0] + 210, tp[1] * .85, 3, 4.1, 5); stormBolt(tp[0] - 10, tp[1] * .6, tp[0] - 170, tp[1] * .95, 3, 5.7, 5); ctx.restore();
      }
      if (q > 0 && q < 2.6) stormSparks(tp[0], tp[1], 22 * (1 + Math.max(0, 1 - q)), 3);
    }
    const ty = Math.max(232, cy - hk * .66 - 104);
    popText(big ? 'CENTURY!' : mine ? 'HALF-CENTURY!' : 'FIFTY', 360, ty, big ? 100 : 76, col, e - .08, { st: '#0b1030', sw: 10, max: 670 });
    ctx.globalAlpha = al * clamp((e - .5) / .3, 0, 1);
    T(b.n, 360, hy + 52, 36, '#fff', 'center', { sh: 1, max: 640 });
    T(b.r + ' RUNS  \u00b7  ' + b.b + ' BALLS', 360, hy + 96, 23, col, 'center', { it: false, w: 900 });
    ctx.restore();
  }
  /* a storm: the sky darkens, clouds roll in with rain and lightning (the home screen's storm), fading in and out */
  drawStormSky(dt) {
    this.skyA = this.storm ? Math.min(1, this.skyA + dt * 1.6) : Math.max(0, this.skyA - dt * .7);
    if (!this.skyA || !this.sky) return;
    const H = G.H; ctx.save(); ctx.globalAlpha = this.skyA;
    const g = ctx.createLinearGradient(0, 140, 0, H); g.addColorStop(0, 'rgba(6,10,40,.78)'); g.addColorStop(.27, 'rgba(10,16,56,.5)'); g.addColorStop(.5, 'rgba(12,20,64,.24)'); g.addColorStop(1, 'rgba(10,16,50,.12)');
    ctx.fillStyle = g; ctx.fillRect(0, 140, 720, H - 140);   // dark storm sky over the stands, the pitch kept readable
    const prev = this.sky.bolt; drawStorm(this.sky, H, dt); if (this.sky.bolt !== prev && this.storm) Sfx.rumble();
    ctx.strokeStyle = 'rgba(215,228,255,.24)'; ctx.lineWidth = 2; ctx.beginPath();       // heavier rain than the home screen's, to read over a sunny field
    for (const r of this.sky.rain) { ctx.moveTo(r.x + 9, r.y + 40); ctx.lineTo(r.x + 9 - r.l * .2, r.y + 40 - r.l * 1.1); } ctx.stroke();
    ctx.restore();
  }
  /* the storm breaking: a flash, a bolt down onto your bat (or your bowler) and the words */
  drawStormFx() {
    const st = this.storm; if (!st) return; const e = G.t - st.at; if (e > 2.5) return;
    const H = G.H, bat = st.k === 'bat';
    if (e < .5) { ctx.fillStyle = `rgba(220,236,255,${.65 * (1 - e / .5)})`; ctx.fillRect(0, 0, 720, H); }
    const tg = bat ? this._grip : this._bowlTop;          // the bolt finds the bat in his hands
    if (tg && e < .75 && this.view < .5) {
      const f = 1 - e / .75, fl = Math.floor(e * 26) % 3 === 1 ? .45 : 1; ctx.save(); ctx.globalAlpha = f * fl;
      stormBolt(tg[0] + 150, 150, tg[0], tg[1], 6, 2.3, 9); stormBolt(tg[0] + 60, 260, tg[0] - 150, tg[1] - 170, 3, 4.1, 5); stormBolt(tg[0] + 110, 200, tg[0] + 260, tg[1] - 90, 2.4, 3.3, 4);
      ctx.restore(); stormSparks(tg[0], tg[1], 30 * (1 + f), 4);
    }
    const out = clamp((e - 2.05) / .45, 0, 1), y = Math.max(360, H * .3); ctx.save(); ctx.globalAlpha = 1 - out;
    const bu = clamp((e - .05) / .3, 0, 1), bg = ctx.createLinearGradient(0, y - 70, 0, y + 110);          // a dark band so the words read over the crowd
    bg.addColorStop(0, 'rgba(6,10,40,0)'); bg.addColorStop(.25, 'rgba(6,10,40,.78)'); bg.addColorStop(.75, 'rgba(6,10,40,.78)'); bg.addColorStop(1, 'rgba(6,10,40,0)');
    ctx.globalAlpha = (1 - out) * bu; ctx.fillStyle = bg; ctx.fillRect(0, y - 70, 720, 180); ctx.globalAlpha = 1 - out;
    popText(bat ? 'STORM OVER!' : 'STORM BALLS!', 360, y, 88, '#cdeeff', e - .1, { st: '#0b1a5c', sw: 10, max: 600 });
    if (e > .45) { ctx.globalAlpha = (1 - out) * clamp((e - .45) / .25, 0, 1); T(bat ? this.stormLine() : "NEXT 3 BALLS  ·  THEY CAN'T READ THEM", 360, y + 68, 24, '#ffd23f', 'center', { it: false, w: 900, st: '#0b0f2e', sw: 6, max: 600 }); }
    ctx.restore();
  }
  /* Which way a standing fielder faces: toward the play (the striker). So those close to the bat stand side-on or
     three-quarter to us, watching him, and only those straight down the ground, behind the bowler, look our way.
     The keeper and anyone running, diving or throwing keep their own facing. Returns the puppet's azimuth, or undefined. */
  lookAz(f, mv, an) {
    if (mv || f.role === 'wk' || !/^(idle|ready|cheer|sad|appeal)$/.test(an)) return undefined;
    const dx = -f.x, dz = .6 - f.z, cam = P.cam;
    return Math.atan2(cam ? dz : -dz, cam ? -dx : dx) * 57.29578;
  }
  drawPersp() {
    const c = this.cfg, ph = this.ph, dl = this.dl, cam = P.cam; blit(this.bgP); this._emA = {};
    const rope = P.y(0, P.farRope());
    if (this.cheerT > 0) for (let i = 0; i < 7; i++) circ(rand(720), rand(rope - 270, rope - 50), rand(2, 5), 'rgba(255,255,255,.9)');
    Guests.far(this, rope);
    this.underlay();
    const pr = this.pring;                                   // ring where the ball pitched
    if (pr && pr.t < .8) {
      const u = pr.t / .8, s = P.s(pr.z), r = (.14 + E.out(u) * .5) * s;
      ctx.strokeStyle = `rgba(255,255,255,${.9 * (1 - u)})`; ctx.lineWidth = 4 * (1 - u) + 1;
      ctx.beginPath(); ctx.ellipse(P.x(pr.x, pr.z), P.y(0, pr.z), r, r * P.h / P.dep(pr.z), 0, 0, TAU); ctx.stroke();
    }
    /* everyone and everything on the field, sorted far to near. From the bowler's end the world is turned round:
       screen directions flip (sdx), and players facing the batter show their backs. */
    const bw = this.bowlF, live = ph === 'hit' || ph === 'result' || ph === 'end', items = [];
    const sdx = dx => cam ? -dx : dx, face = (dx, dz) => cam ? faceFor(-dx, -dz) : faceFor(dx, dz);
    const lean = (f, a) => a === 'dive' || a === 'throw' ? (sdx(f.dx) < 0 ? -1 : 1) : undefined;
    const add = (z, X, o) => { const d = P.dep(z); if (d > 3.2 && X > -90 && X < 810) items.push([d, () => fig(X, P.y(0, z), P.s(z), o)]); };
    for (const f of this.field) {
      if (f.role === 'bowl' || (!cam && (f.role === 'wk' || f.z <= -5))) continue;
      const an = this.rivalAnim(f, (f.stp || G.t * 14) + f.ph, live), mv = an[0] === 'run' || an[0] === 'dive', kc = f.role === 'wk' ? this.keepClip(f) : null;
      add(f.z, P.x(f.x, f.z), { who: f.role === 'wk' ? 'keeper' : 'fielder', clip: kc ? kc[0] : undefined, ct: kc ? kc[1] : 0, team: this.fc, az: this.lookAz(f, mv, an[0]), face: mv ? face(f.dx, f.dz) : cam && f.z > 1.5 ? 'back' : 'front', dx: sdx(f.dx), anim: an[0], t: an[1], ph: f.ph, lean: lean(f, an[0]), look: f.look, emote: f.e, st: f });
    }
    if (!cam) { const sg = this.umpSig(); add(22.6, P.x(0, 22.6), { who: 'umpire', clip: sg[0], ct: sg[1], st: this.ust }); }
    const ns = this.bt[this.si ^ 1];                         // the non-striker, backing up as the bowler runs in
    add(19.4, P.x(-this.bowl.side * (cam ? 2.3 : 2.7), 19.4), { who: 'hero', team: this.bc, look: ns.look, num: ns.num, fem: ns.fem, emote: ns.e, st: ns, mirror: ns.lh, face: cam ? 'back' : 'front', anim: ph === 'runup' ? 'backup' : ph === 'end' ? (this.batWon ? 'cheer' : 'sad') : 'idle', t: this.pt, ph: 4, lean: 0 });
    // bowler: walks back to his mark, runs in, leaps, lands, then reacts with the rest of his side
    const toward = cam ? 'back' : 'front', away = cam ? 'front' : 'back';   // running in to bowl / walking back to the mark
    const bc = this.bowlClip(), be = !bc && this.emoteNow('bowler'); let ba = ['idle', 0], bface = toward;
    if (bc) { /* run-up and delivery play as rig clips */ }
    else if (ph === 'walk' && Math.abs(bw.z - this.z0) > .4) { ba = ['walk', G.t * 10]; bface = away; }
    else { ba = this.rivalAnim(bw, G.t * 14, live); if (ba[0] === 'run') bface = face(bw.dx, bw.dz); }
    this._bowlTop = [P.x(bw.x, bw.z), P.y(FIG_H * .8, bw.z)];
    if (be && P.dep(bw.z) > 3.2) this._emA.bowler = { x: P.x(bw.x, bw.z), y: P.y(FIG_H + .3, bw.z) };      // he turns to the camera to emote
    add(bw.z, P.x(bw.x, bw.z), { who: 'bowler', team: this.fc, face: bface, dx: sdx(bw.dx), mirror: this.bowl.arm === 'L', clip: be ? be.c : bc ? bc[0] : (ph === 'aim' || ph === 'walk' || ph === 'meter') && ba[0] === 'idle' ? 'standb' : undefined, ct: be ? be.t : bc ? bc[1] : 0,
      az: be ? lerp(bface === 'back' ? -90 : 90, 90, be.k) : undefined,
      anim: ba[0], t: ba[1], ph: 1, lean: lean(bw, ba[0]), red: c.tod === 'day', look: bw.look, emote: bw.e, st: bw });
    // stumps, batter, ball
    const red = c.tod === 'day', bp = this.bp; let showBall = bp && (ph === 'flight' || ph === 'hit' || ph === 'result') && P.dep(bp.z) > 2 && this.view < .9;
    const wkF = cam && !this.hit && this.field.find(f => f.role === 'wk');
    if (wkF && bp && bp.z <= wkF.z + .25) showBall = false;                          // in the keeper's gloves

    items.push([P.dep(0) - .02, () => drawStumps(0, this.stB)]);
    if (cam) items.push([P.dep(20.12), () => drawStumps(20.12, 0)]);
    items.push([P.dep(cam ? 1 : BAT_Z), () => {
      Puppet.tip = Puppet.grip = null; drawBatterRig(this); this._tip = Puppet.tip; const gr = this._grip = Puppet.grip;
      if (this.storm && this.storm.k === 'bat' && this._tip && gr) {          // the charged bat: blue fire along the blade, sparks at the toe
        const tp = this._tip; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (const [lw, a] of [[16, .18], [8, .35], [3, .8]]) { ctx.strokeStyle = `rgba(120,190,255,${a * (.75 + .25 * Math.sin(G.t * 20))})`; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(gr[0], gr[1]); ctx.lineTo(tp[0], tp[1]); ctx.stroke(); }
        ctx.restore(); stormSparks(tp[0], tp[1], 13, 2);
      }
    }]);
    if (showBall) items.push([P.dep(bp.z) - .01, () => {
      const s = P.s(bp.z), sx = P.x(bp.x, bp.z), r = Math.max(3.5, .115 * s);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(sx, P.y(0, bp.z), r * 1.1, r * .4, 0, 0, TAU); ctx.fill();
      if ((dl && dl.storm && !this.hit) || (this.hit && this.hit.storm)) stormSparks(sx, P.y(bp.y, bp.z), r * 2.2, 2);   // a storm ball, or a storm hit, crackles
      drawBall(sx, P.y(bp.y, bp.z), r, red);
    }]);
    items.sort((p, q) => q[0] - p[0]).forEach(i => i[1]());
    if (this.stkAt && G.t - this.stkAt < 2.2 && this._emA.batter && this.view < .5) {      // who is on strike now
      const e = G.t - this.stkAt, al = clamp(e / .2, 0, 1) * clamp((2.2 - e) / .3, 0, 1), sb = this.bt[this.si], p = this._emA.batter, lab = '#' + sb.num + '  ' + sb.n + '  ON STRIKE';
      ctx.save(); ctx.globalAlpha = al; ctx.font = `italic 900 17px ${FONT}`; const w = ctx.measureText(lab).width + 30, x = 360, y = 168 - (1 - E.out(clamp(e / .25, 0, 1))) * 14;
      ctx.fillStyle = 'rgba(10,14,40,.82)'; rr(x - w / 2, y - 16, w, 32, 16); ctx.fill(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke(); T(lab, x, y + 1, 17, '#ffd23f'); ctx.restore();
    }
    this.drawEmoteBubbles();
    if ((ph === 'walk' || ph === 'runup' || ph === 'aim') && !cam) {                // what kind of bowler is coming in
      const lab = (this.bowl.arm === 'L' ? 'LEFT-ARM ' : '') + (this.bowl.spin ? 'SPIN' : 'PACE'), lx = P.x(bw.x, bw.z), ly = P.y(FIG_H + .45, bw.z);
      ctx.font = `italic 900 16px ${FONT}`; const w = ctx.measureText(lab).width + 26;
      ctx.globalAlpha = .9; ctx.fillStyle = 'rgba(10,14,40,.7)'; rr(lx - w / 2, ly - 14, w, 26, 13); ctx.fill(); T(lab, lx, ly, 16, this.bowl.spin ? '#b6ff7a' : '#ffb347'); ctx.globalAlpha = 1;
    }
    if (this.impact) drawImpact(this.impact);
    if (ph === 'flight' && !this.swung && !this.bowling && (this.d <= .45 || !Save.d.tut2)) {          // timing ring assist on easy
      const cx = P.x(dl.xc, 1), cy = P.y(dl.yc, 1), rem = (dl.T - this.bT) / dl.T, inw = Math.abs(dl.T - this.bT) < this.win().gd / 1000;
      if (rem > -.15) { ctx.lineWidth = 5; ctx.strokeStyle = inw ? '#5dff9b' : 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(cx, cy, 24 + Math.max(0, rem) * 150, 0, TAU); ctx.stroke(); ctx.strokeStyle = inw ? '#5dff9b' : '#ffd23f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 24, 0, TAU); ctx.stroke(); }
    }
    this.overlay();
  }
  underlay() { }                                           // drawn on the pitch, under everyone (bowling: length bands)
  overlay() { }                                            // drawn over the field view (bowling: the aiming marker)
  /* slow motion: from just after a perfect or huge six is struck, for a second or so */
  timeScale() {
    const tr = this.ph === 'hit' && this.hit && this.hit.tr; if (tr && this.hT > tr.ht - .7 && this.hT < tr.hc + .1) return .5;   // your dive: time to see the ring close
    const s = this.slowmo; if (!s) return 1; const e = G.t - s.at;
    if (e > 2) { this.slowmo = null; return 1; }
    return e < .12 ? 1 : e < 1.35 ? .3 : lerp(.3, 1, (e - 1.35) / .65);
  }
  /* The cut between the field camera and the overhead view is a camera move, not a fade: the field view pushes in on the
     bat and lifts away, and at the top of the move (under a flash) the overhead view takes over, starting close in on the
     striker and pulling back to the whole ground. Going back for the next ball runs the same move in reverse. vp is the
     move's progress, on the real clock (a slow-motion moment doesn't drag it out); view, which the rest of the scene
     reads, is how much of the overhead view shows, and only crosses over in the middle of the move. */
  stepView(dt) {
    const vp = this.vp || 0, to = this.viewT ? 1 : 0;
    this.vp = to ? Math.min(1, vp + dt / VIEW_T) : Math.max(0, vp - dt / VIEW_T);
    this.view = E.io(clamp((this.vp - .42) / .2, 0, 1));
  }
  drawViews() {
    const vp = this.vp || 0, H = G.H;
    if (this.view < .98) {
      const k = E.in(clamp(vp / .62, 0, 1)), px = P.x(0, .6), py = P.y(.8, .6);       // push in on the bat, lifting toward the sky
      if (k > .001) { ctx.save(); ctx.translate(px, py - k * 120); ctx.scale(1 + k * .9, 1 + k * .9); ctx.translate(-px, -py); }
      this.drawPersp();
      if (k > .001) ctx.restore();
    }
    if (this.view > .02) {
      const k = 1 - E.out(clamp((vp - .42) / .58, 0, 1)), sx = TD.x(0), sy = TD.y(0);  // drop in close over the striker, then pull back
      ctx.save(); ctx.globalAlpha = this.view;
      if (k > .001) { ctx.translate(sx, sy + k * 90); ctx.scale(1 + k * 1.4, 1 + k * 1.4); ctx.translate(-sx, -sy); }
      this.drawTop(); ctx.restore(); ctx.globalAlpha = 1;
    }
    const f = 1 - Math.abs(vp - .52) / .14;                                                 // the flash that covers the change of camera
    if (f > 0) { ctx.save(); ctx.globalAlpha = f * f * .55; ctx.fillStyle = '#eaf4ff'; ctx.fillRect(0, 0, 720, H); ctx.restore(); }
  }
  /* the dive, the jump or the catch in close-up: the view pushes in on him in time to see it */
  diveCam(h) {
    const a = h.tr ? h.tr.act : h.ev.how && h.ev.how !== 'stand' ? h.ev.act : h.near || (h.ev.act && h.ev.act.a === 'catch' ? h.ev.act : null); if (!a) return null;
    const hc = h.tr ? h.tr.hc : a.hc || a.ht + .4, t = this.hT, k = E.io(clamp((t - hc + 1.25) / .5, 0, 1)) * (1 - E.io(clamp((t - hc - .9) / .5, 0, 1))); if (k <= .001) return null;
    const H = G.H, g = a.f.go || a.f, z = 1 + 1.2 * k, bx = TD.x(g.x + (a.s || 0) * 3), by = TD.y(g.z) - 14, ay = H * .5;
    return { z, fx: clamp(lerp(360, bx, k), 360 / z, 720 - 360 / z), fy: clamp(lerp(H * .5, by, k), ay / z, H - (H - ay) / z), ax: 360, ay };
  }
  /* the ring that closes on your man, and TAP! */
  drawTry(h, t) {
    const tr = h.tr; if (!tr || t > tr.hc + .2) return; const f = tr.f, e = tr.ht - t, x = TD.x(f.x), y = TD.y(f.z) - 14;
    if (tr.res) { if (tr.res === 'win') { const u = clamp((t - tr.at) / .35, 0, 1); ctx.strokeStyle = `rgba(93,255,155,${1 - u})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 22 + u * 26, 0, TAU); ctx.stroke(); } return; }
    if (e > .8) return; const hot = Math.abs(e) <= .17, c = hot ? '#5dff9b' : '#ffd23f';
    ctx.globalAlpha = clamp((.8 - e) / .15, 0, 1); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,12,40,.55)'; ctx.beginPath(); ctx.arc(x, y, 22, 0, TAU); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = hot ? '#5dff9b' : '#fff'; ctx.beginPath(); ctx.arc(x, y, 22, 0, TAU); ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(x, y, 22 + Math.max(0, e) * 62, 0, TAU); ctx.stroke();
    T(hot ? 'TAP!' : tr.how === 'jump' ? 'JUMP' : 'DIVE', x, y - 38, hot ? 21 : 16, c, 'center', { st: '#0b0f2e', sw: 5 }); ctx.globalAlpha = 1;
  }
  /* ball-cam: on a six the top-down view zooms in and follows the ball over the rope and into the stands */
  ballCam() {
    const h = this.hit; if (h) { const c = this.diveCam(h); if (c) return c; }
    if (!h || h.ev.type !== 'six' || !h.path.land || !this.bp) return null;
    const tl = h.ev.t + h.path.land.tl, t = this.hT, k = E.io(clamp((t - .3) / .6, 0, 1)) * (1 - E.io(clamp((t - tl - .7) / .8, 0, 1)));
    if (k <= .001) return null;
    const H = G.H, bx = TD.x(this.bp.x), by = TD.y(this.bp.z) - this.bp.y * TD.k * .8;
    const z = 1 + .8 * k, ay = lerp(H * .5, H * .44, k);       // follow the ball, but never past the edge of the drawn ground (beyond it is blank)
    return { z, fx: clamp(lerp(360, bx, k), 360 / z, 720 - 360 / z), fy: clamp(lerp(H * .5, by, k), ay / z, H - (H - ay) / z), ax: 360, ay };
  }
  drawTop() {
    const bc = this.ballCam();
    if (bc) { ctx.save(); ctx.translate(bc.ax, bc.ay); ctx.scale(bc.z, bc.z); ctx.translate(-bc.fx, -bc.fy); }
    this.drawTop0();
    if (bc) ctx.restore();
  }
  drawTop0() {
    blit(this.bgT); drawLiveSurrounds(this.cfg.opp, this.cfg.tod, 360, TD.cy, TD.k); const o = this.cfg.opp, h = this.hit; if (!h) return; const ev = h.ev, t = this.hT;
    if (h.loft) { const l = h.path.pts.find(p => p.b); if (l && t < l.t) { const u = (G.t * 3) % 1; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(TD.x(l.x), TD.y(l.z), 8 + u * 12, 0, TAU); ctx.stroke(); } }
    const cast = [], lean = (f, a) => a === 'dive' || a === 'throw' ? (f.dx < 0 ? -1 : 1) : undefined;
    for (const f of this.field) {
      const an = this.rivalAnim(f, (f.stp || G.t * 16) + f.ph, true), mv = an[0] === 'run' || an[0] === 'dive';
      cast.push([f.z, f.x, { who: f.role === 'bowl' ? 'bowler' : f.role === 'wk' ? 'keeper' : 'fielder', team: this.fc, face: mv ? faceFor(f.dx, f.dz) : f.role === 'wk' ? 'back' : 'front', dx: f.dx, anim: an[0], t: an[1], ph: f.ph, lean: lean(f, an[0]), look: f.look, emote: f.e, lift: f.lift }]);
    }
    cast.push([23.8, 0, { who: 'umpire', ph: 2 }]);
    const rs = h.rs, pr = rs ? rs.done + (rs.cur !== null ? clamp((t - rs.cur) / RUN_T, 0, 1) : 0) : 0, fr = pr % 2, u = fr <= 1 ? fr : 2 - fr, mvg = !!(rs && rs.cur !== null && !h.over), up = fr <= 1;
    const joy = h.done && (ev.type === 'six' || ev.type === 'four'), ba = mvg ? 'run' : joy ? 'cheer' : 'idle', bt = mvg ? G.t * 18 : G.t - (this.react ? this.react.at : 0);
    const b0 = this.bt[h.s0], b1 = this.bt[h.s0 ^ 1];                                  // who was on strike when the ball was hit
    cast.push([lerp(1.2, 18.9, u), -1.2 * (b0.lh ? -1 : 1), { who: 'hero', team: this.bc, look: b0.look, fem: b0.fem, emote: b0.e, mirror: b0.lh, face: mvg && !up ? 'front' : 'back', anim: ba, t: bt, ph: 0, lean: 0 }]);            // striker
    cast.push([lerp(18.9, 1.2, u), 1.2, { who: 'hero', team: this.bc, look: b1.look, fem: b1.fem, emote: b1.e, mirror: b1.lh, face: mvg && !up ? 'back' : 'front', anim: ba, t: bt + 2, ph: 3, lean: 0 }]);          // non-striker
    Guests.ring(this);
    cast.sort((p, q) => q[0] - p[0]).forEach(a => tdMan(TD.x(a[1]), TD.y(a[0]), a[2]));
    const ld = h.path.land;                                  // where a six came down, and how far
    if (ev.type === 'six' && ld && t > ev.t + ld.tl * .8) {
      const u = E.back(clamp((t - ev.t - ld.tl * .8) / .3, 0, 1)), lx = TD.x(ld.x), ly = TD.y(ld.z);
      ctx.save(); ctx.globalAlpha = this.view; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(lx, ly, 14 * u, 9 * u, 0, 0, TAU); ctx.stroke();
      ctx.translate(lx, ly - 30); ctx.scale(u, u); ctx.fillStyle = 'rgba(10,12,40,.86)'; rr(-50, -21, 100, 42, 21); ctx.fill(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
      T(ld.d + 'M', 0, 1, 26, '#ffd23f'); ctx.restore();
    }
    const tr = this.trail;
    for (let i = 1; i < tr.length; i++) { ctx.strokeStyle = this.batI.tr; ctx.globalAlpha = this.view * i / tr.length * .7; ctx.lineWidth = 2 + i / tr.length * 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tr[i - 1][0], tr[i - 1][1]); ctx.lineTo(tr[i][0], tr[i][1]); ctx.stroke(); }
    ctx.globalAlpha = this.view;
    this.drawTry(h, t);
    const bp = this.bp; if (!bp || this.ballHeld(h, t)) return; const gx = TD.x(bp.x), gy = TD.y(bp.z);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(gx + 2, gy + 2, 5, 3.5, 0, 0, TAU); ctx.fill();
    drawBall(gx, gy - bp.y * TD.k * .8, 5 + bp.y * .4, this.cfg.tod === 'day');
  }
  drawHUD(LB) {
    const c = this.cfg, H = G.H;
    let g = ctx.createLinearGradient(0, 0, 0, 140); g.addColorStop(0, '#1b2260'); g.addColorStop(1, '#10143a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 720, 140); ctx.fillStyle = ME.c2; ctx.fillRect(0, 138, 720, 4);
    badge(48, 50, 32, this.batSide);
    const bu = clamp((G.t - this.bumpAt) / .36, 0, 1), wu = clamp((G.t - this.wkAt) / .7, 0, 1), ssc = 1 + (1 - E.out(Math.min(bu, wu))) * .36;   // score kicks when it changes
    ctx.save(); ctx.translate(92, 44); ctx.scale(ssc, ssc);
    T(this.runs + '/' + this.wk, 0, 0, 50, wu < 1 ? `rgb(255,${Math.round(90 + 165 * wu)},${Math.round(104 + 151 * wu)})` : bu < 1 ? '#ffe36b' : '#fff', 'left', { sh: 1 });
    ctx.restore();
    const ovs = Math.floor(this.balls / 6) + '.' + this.balls % 6;
    T('OVERS ' + ovs + (c.overs ? ' / ' + c.overs : ''), 94, 84, 18, '#9fb0ff', 'left', { it: false, w: 800 });
    const hi = this.hudInfo();                               // the box beside the score: [label, label colour, big line]
    ctx.fillStyle = 'rgba(255,255,255,.08)'; rr(318, 14, 290, 76, 16); ctx.fill();
    T(hi[0], 463, 34, 18, hi[1], 'center', { it: false, w: 800, max: 270 });
    T(hi[2], 463, 66, 30, '#fff', 'center', { max: 270 });
    // pause
    ctx.fillStyle = 'rgba(255,255,255,.12)'; rr(636, 18, 64, 64, 18); ctx.fill(); ctx.fillStyle = '#fff'; rr(655, 36, 9, 28, 3); ctx.fill(); rr(672, 36, 9, 28, 3); ctx.fill();
    // this over
    for (let i = 0; i < Math.max(6, this.ov.length); i++) {
      const v = this.ov[i], x = 34 + i * 40, y = 114;
      if (v === undefined) { circ(x, y, 15, 'rgba(255,255,255,.1)'); continue; }
      const pu = i === this.ov.length - 1 ? E.back(clamp((G.t - this.ovAt) / .34, 0, 1)) : 1;                 // newest ball pops in
      const nbv = typeof v === 'string' && v.startsWith('nb');
      circ(x, y, 16 * pu, v === 'W' ? '#ff4d5e' : v === 6 ? '#ffd23f' : v === 4 ? '#3ddc84' : v === 'wd' ? '#5ec8ff' : nbv ? '#ff9d3d' : '#e9ecff');
      T(v === 0 ? '•' : nbv ? 'NB' : ('' + v).toUpperCase(), x, y + 1, (v === 'wd' || nbv ? 13 : 18) * pu, v === 'W' ? '#fff' : '#141033', 'center', { it: false });
    }
    const b = this.bt[this.si], nsb = this.bt[this.si ^ 1];                                    // the two batters in: the striker marked and bright
    T(nsb.n + '  ' + nsb.r + ' (' + nsb.b + ')', 704, 114, 15, '#8f9bd6', 'right', { it: false, w: 800, max: 168 });
    T(b.n + '  ' + b.r + ' (' + b.b + ')', 524, 114, 18, '#fff', 'right', { it: false, w: 800, max: 172 });
    { ctx.font = `800 18px ${FONT}`; const w = Math.min(172, ctx.measureText(b.n + '  ' + b.r + ' (' + b.b + ')').width), x = 524 - w - 14, k = this.stkAt && G.t - this.stkAt < .5 ? 1 + Math.sin((G.t - this.stkAt) / .5 * Math.PI) * .5 : 1;
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(x - 5 * k, 114 - 7 * k); ctx.lineTo(x + 6 * k, 114); ctx.lineTo(x - 5 * k, 114 + 7 * k); ctx.closePath(); ctx.fill(); }
    if (this.ph === 'intro' || this.ph === 'end') return;
    // radar
    const a = Math.max(0, 1 - this.view * 1.4);
    if (a > 0) {
      ctx.globalAlpha = a; const rx = 86, ry = 246, k = 1.0;
      ctx.fillStyle = 'rgba(8,12,40,.72)'; rr(10, 154, 152, this.fset ? 206 : 186, 18); ctx.fill();
      if (this.fset) T(this.fset.name, rx, this.fieldPick ? 336 : 347, 13, '#9fe3ff', 'center', { it: false, w: 800, max: 140 });
      if (this.fieldPick && this.ph === 'aim') T('TAP TO CHANGE', rx, 352, 11, '#ffd23f', 'center', { it: false, w: 800 });
      ctx.beginPath(); ctx.ellipse(rx, ry, FLD.a * k, FLD.b * k, 0, 0, TAU); ctx.fillStyle = '#2f9d4c'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(rx, ry, 27.4 * k, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#e2cd96'; ctx.fillRect(rx - 3, ry - 11 * k, 6, 22 * k);
      for (const f of this.field) { if (f.role === 'wk' || f.role === 'bowl') continue; const fx = this.fmove ? f.x : f.hx, fz = this.fmove ? f.z : f.hz; circ(rx + fx * k, ry - (fz - 10) * k, 6, '#10143a'); circ(rx + fx * k, ry - (fz - 10) * k, 4.5, this.fc); }
      circ(rx, ry + 10 * k, 4.5, '#fff');
      ctx.globalAlpha = 1;
    }
    const sp = this.spd;                                     // speed gun read-out, slides in after the release
    if (sp && sp.t < 2.2 && this.view < .5) {
      const u = E.back(clamp(sp.t / .3, 0, 1)), uo = E.in(clamp((sp.t - 1.9) / .3, 0, 1)), x = 712 - 168 * u + 190 * uo, y = 172;
      ctx.fillStyle = 'rgba(8,12,40,.78)'; rr(x, y - 22, 168, 44, 22); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.stroke();
      T(sp.v + '', x + 66, y + 1, 28, '#fff', 'right'); T('KM/H', x + 74, y + 3, 15, '#9fd0ff', 'left', { it: false, w: 800 });
    }
    if (this.stormOn) drawStormMeter(this, 656, Math.max(560, H * .47));
    this.controls(LB, H);
  }
  controls(LB, H) {                                        // batting: timing read-out, hints
    drawTiming(this, H - 268);
    if (G.kb) { ctx.fillStyle = 'rgba(8,12,40,.72)'; rr(160, H - 60, 400, 34, 17); ctx.fill(); T('ARROWS / WASD = HIT     ESC = PAUSE', 360, H - 42, 16, '#fff', 'center', { it: false, w: 800 }); }
    if (this.ph === 'flight' && !Save.d.tut2 && !this.swung && Math.abs(this.dl.T - this.bT) < .16) T('SWIPE!', 360, H * .52, 70 * (1 + Math.sin(G.t * 22) * .07), '#fff', 'center', { st: '#141033' });
  }
  drawIntro() {
    const c = this.cfg, H = G.H, y = H * .30, t = this.pt, up = clamp(t / .34, 0, 1);
    ctx.fillStyle = `rgba(6,8,30,${.72 * clamp(t / .25, 0, 1)})`; ctx.fillRect(0, 142, 720, H);
    popAt(360, y + 260, .82 + .18 * E.back(up), up * 2, () => {
      panel(50, y, 620, 520, 34);
      popText(c.title, 360, y + 52, 32, '#ffd23f', t - .12, { max: 560, gap: .012, dur: .26 });
      const ub = E.out(clamp((t - .2) / .34, 0, 1)), uv = clamp((t - .52) / .24, 0, 1);
      badge(190 - (1 - ub) * 320, y + 160, 62, ME); badge(530 + (1 - ub) * 320, y + 160, 62, c.opp);          // the two sides slide in and meet
      if (uv > 0) {
        if (uv < 1) sunburst(360, y + 160, 60 + 130 * uv, '#ffd23f', .55 * (1 - uv), 0, 10);
        ctx.globalAlpha = uv; T('VS', 360, y + 160, 54 * lerp(3.2, 1, E.out(uv)), '#fff', 'center', { st: '#141033' }); ctx.globalAlpha = 1;
      }
      ctx.globalAlpha = ub; if (c.opp.toy || c.opp.pn) T('AT ' + (c.opp.pn || 'TOY CITY'), 360, y + 274, 16, '#ffe36b', 'center', { it: false, w: 800 }); T(ME.n, 190, y + 248, 22, '#fff', 'center', { max: 260 }); T(c.opp.n, 530, y + 248, 22, '#fff', 'center', { max: 260 });
      const ut = clamp((t - .66) / .55, 0, 1), land = t > 1.21 ? 1 + (1 - E.out(clamp((t - 1.21) / .22, 0, 1))) * .14 : 1;
      ctx.globalAlpha = clamp((t - .58) / .2, 0, 1);
      if (c.target) {
        const tv = this.bowling ? c.target - 1 : c.target;
        T(this.bowling ? 'YOU BOWL  ·  DEFEND' : 'CHASE', 360, y + 300, 22, '#9fb0ff', 'center', { it: false, w: 800 });
        T(Math.round(tv * E.out(ut)) + ' RUNS', 360, y + 352, 68 * land, '#fff', 'center', { sh: 1 });          // target counts up, then lands
        ctx.globalAlpha = clamp((t - 1.0) / .25, 0, 1); T((this.bowling ? 'THEY HAVE ' : '') + (c.overs === 1 ? "6 BALLS" : c.overs + " OVERS") + `  ·  ${c.wk} WICKET${c.wk === 1 ? "" : "S"}`, 360, y + 416, 26, '#5dff9b', 'center', { max: 560 });
      } else {
        T('SCORE AS MANY AS YOU CAN', 360, y + 318, 28, '#fff'); T(c.wk + ' WICKETS  ·  BOWLERS GET TOUGHER', 360, y + 366, 22, '#ff8fb0');
        ctx.globalAlpha = clamp((t - 1.0) / .25, 0, 1); T('BEST ' + Save.d.best, 360, y + 416, 34, '#ffd23f');
      }
      ctx.globalAlpha = 1; startBtn(y + 510, t - .6);
    });
  }
  drawTut() {
    const H = G.H, y = H * .16, t = G.t - this.tutAt; ctx.fillStyle = `rgba(6,8,30,${.82 * clamp(t / .25, 0, 1)})`; ctx.fillRect(0, 0, 720, H);
    if (this.tutPanel(y, t)) { this.tutOpen = false; this.markTut(); this.begin(); }
  }
  drawPause() {
    const H = G.H, y = H * .26, t = G.t - this.pauseAt, up = clamp(t / .28, 0, 1), bin = i => stag(t - .1, i, .06, .28);
    ctx.fillStyle = `rgba(6,8,30,${.8 * up})`; ctx.fillRect(0, 0, 720, H);
    popAt(360, y + 280, .8 + .2 * E.back(up), up * 2, () => { panel(90, y, 540, 560, 34); popText('PAUSED', 360, y + 66, 54, '#fff', t - .06, { sh: 1, gap: .03 }); });
    if (Btn(360, y + 170, 400, 96, 'RESUME', { in: bin(0) })) this.paused = false;
    if (Btn(360, y + 290, 400, 96, 'RESTART', { c: '#3d8bff', tc: '#fff', in: bin(1) })) { G.go(() => mkMatch(this.cfg)); }
    if (Btn(360, y + 410, 400, 96, 'QUIT', { c: '#ff5d6e', tc: '#fff', in: bin(2) })) { G.go(() => new Menu()); }
    const cv = this.canView;                                 // the camera: behind the batsman or behind the bowler
    if (Btn(cv ? 228 : 360, y + 506, cv ? 248 : 300, 60, 'SOUND: ' + (Save.d.sound ? 'ON' : 'OFF'), { c: '#8a6bff', tc: '#fff', fs: 24, in: bin(3) })) { Save.d.sound ^= 1; Save.save(); Sfx.mute(!Save.d.sound); }
    if (cv && Btn(492, y + 506, 248, 60, 'VIEW: ' + (this.cam ? 'BOWLER' : 'BATSMAN'), { c: '#19c37d', tc: '#fff', fs: 24, in: bin(4) })) this.setView(this.cam ? 'batter' : 'bowler');
  }
}
