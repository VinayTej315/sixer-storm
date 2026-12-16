'use strict';
/* THE FIRST MATCHES (2026-12-16, the user: "First-match flow"). A new player opens straight into a 6-ball chase, and the
   rest of the game opens one piece at a time, one step for every match finished (won or lost: nobody gets stuck).
   Save.d.ff = { n: matches finished (up to the last step), seen: steps already shown on the home screen }
   A player who already had a save keeps everything open (n: 99). Add ?new to the address to try it with a save of its own. */
const FIRST_STEPS = [
  { k: ['tour', 'av', 'help'], n: 'TOUR', d: 'TWELVE TEAMS ON EARTH, THEN SEVEN WORLDS', go: 'FIRST MATCH', ico: () => ico3('globe', icoGlobe, 150), col: '#5dd6ff', make: () => new Match(tourCfg(0)) },
  { k: ['career', 'gift'], n: 'CAREER', d: 'YOU BAT AND BOWL: PLAY A WHOLE SEASON. PLUS A GIFT EVERY DAY', go: 'START CAREER', ico: () => ico3('medal', icoTrophy, 150), col: '#ffd23f', make: () => new Career() },
  { k: ['quick', 'multi', 'ms'], n: 'QUICK MATCH', d: 'ANY TEAM, ANY LENGTH. PLUS 2 PLAYERS AND DAILY MISSIONS', go: 'PLAY ONE', ico: () => ico3('quick', icoBolt, 150), col: '#7dffd8', make: () => new Quick('full') },
  { k: ['squad', 'bats'], n: 'SQUAD & BATS', d: 'SPEND YOUR COINS: STRONGER PLAYERS AND NEW BATS', go: 'SEE MY SQUAD', ico: () => ico3('squad', icoHelmet, 150), col: '#5dff9b', make: () => new Squad() },
  { k: ['cards', 'spin'], n: 'CARDS', d: 'OPEN THE PACKS YOU HAVE WON. PLUS A FREE LUCKY SPIN', go: 'OPEN PACKS', ico: () => ico3('cards', icoCards, 150), col: '#b48cff', make: () => new CardsScene() },
  { k: ['cup', 'daily'], n: 'TOURNAMENTS', d: 'FIFTEEN CUPS TO WIN. PLUS THE DAILY STORM CHALLENGE', go: 'SEE THE CUPS', ico: () => ico3('trophy', icoTrophy, 150), col: '#ffd23f', make: () => new CupScene() },
  { k: ['chal', 'smash', 'records'], n: 'CHALLENGES', d: 'TWELVE TARGETS TO HIT. PLUS SUPER SMASH AND YOUR RECORDS', go: 'TAKE ONE ON', ico: () => ico3('target', icoTarget, 150), col: '#ff8fb0', make: () => new Challenges() }
];
const First = {
  get d() {
    if (!Save.d.ff) Save.d.ff = { n: 99, seen: 99 };
    return Save.d.ff;
  },
  boot() {                                                   // once, as the game loads: is this a new player?
    if (Save.d.ff) return; let raw = 1; try { raw = localStorage.getItem(Save.key); } catch (e) { }
    Save.d.ff = raw ? { n: 99, seen: 99 } : { n: 0, seen: 0 }; Save.save();
  },
  get fresh() { return !unlockAll() && this.d.n === 0; },
  open(k) { if (unlockAll()) return true; const i = FIRST_STEPS.findIndex(s => s.k.includes(k)); return i < 0 || this.d.n > i; },
  get next() { return unlockAll() ? null : FIRST_STEPS[this.d.n] || null; },           // what the next match opens
  get due() { return unlockAll() ? null : this.d.seen < Math.min(this.d.n, FIRST_STEPS.length) ? FIRST_STEPS[this.d.seen] : null; },   // opened, not yet shown
  /* the main loop tells us about every new screen: a result screen means a match was finished */
  on(s) {
    if (unlockAll() || this.d.n >= FIRST_STEPS.length || !s) return;
    if (![ResultScene, FullResult, TestResult, ChalResult, ChallengeResult, DailyResult, DuelResult].some(C => s instanceof C)) return;
    this.pop = { s: FIRST_STEPS[this.d.n], t: G.t + 2.6 }; this.d.n++; Save.save();
  },
  /* a toast over the result: what has just opened */
  draw() {
    const p = this.pop; if (!p) return; const t = G.t - p.t; if (t < 0) { if (G.scene instanceof Menu) this.pop = null; return; } if (t > 4 || G.scene instanceof Menu || G.scene instanceof Match) { this.pop = null; return; }
    if (!p.snd) { p.snd = 1; Sfx.star(); buzz(15); }
    const u = E.back(clamp(t / .4, 0, 1)) * (1 - E.io(clamp((t - 3.6) / .4, 0, 1))), w = 470, h = 92, y = -h + u * (h + 22);
    ctx.save(); gloss(360 - w / 2, y, w, h, p.s.col); p.s.ico()(360 - w / 2 + 52, y + h / 2, p.s.col, .5);
    T(p.s.n + ' UNLOCKED!', 390, y + 35, 27, p.s.col, 'center', { max: w - 130 }); T('WAITING FOR YOU ON THE HOME SCREEN', 390, y + 65, 14, '#fff', 'center', { it: false, w: 900, max: w - 130 }); ctx.restore();
  },
  /* the home screen's card for a step that has just opened. s: the menu */
  panel(s, H) {
    const q = this.due; if (s.ffq !== q) { s.ffq = q; s.ffAt = G.t; G.focus = 0; Sfx.star(); }
    const t = G.t - s.ffAt, up = clamp(t / .3, 0, 1), y = H * .5 - 330;
    ctx.fillStyle = `rgba(6,8,30,${.84 * clamp(t / .25, 0, 1)})`; ctx.fillRect(0, 0, 720, H);
    sunburst(360, y + 200, 420, q.col, .16 * up, G.t * .3, 14);
    popAt(360, y + 290, .8 + .2 * E.back(up), up * 2, () => {
      panel(60, y, 600, 620, 34); T('NEW!', 360, y + 54, 30, '#ff8fb0', 'center');
      q.ico()(360, y + 190 + Math.sin(G.t * 2.4) * 6, q.col, 1.2);
      popText(q.n, 360, y + 330, 58, q.col, t - .15, { sh: 1, gap: .02, max: 540 });
      const ln = []; for (const w of q.d.split(' ')) { const c = ln.length ? ln[ln.length - 1] + ' ' + w : w; if (!ln.length || c.length > 34) ln.push(w); else ln[ln.length - 1] = c; }
      ln.forEach((l, i) => T(l, 360, y + 390 + i * 28, 20, '#dfe5ff', 'center', { it: false, w: 800, max: 540 }));
    });
    const done = () => { this.d.seen++; Save.save(); s.dpAuto = 1; s.ffq = null; G.focus = s.defFocus; };
    if (Btn(360, y + 520, 460, 100, q.go, { in: stag(t - .45, 0, 0, .3), pulse: 1, fs: 40 })) { done(); G.go(q.make); }
    if (Btn(360, y + 670, 260, 68, 'LATER', { c: '#8a6bff', tc: '#fff', fs: 24, in: stag(t - .6, 0, 0, .3) })) done();
  }
};
First.boot();

/* The first match: 16 to win off six balls, no menu, no how-to-play. The very first ball waits at the bat until it is
   hit, so the first swipe is always a good one; that hit fills the storm bar, and the other five balls are a storm over. */
function firstCfg() { return { mode: 'first', opp: TEAMS[0], overs: 1, wk: 4, target: 16, d: 0, tod: 'night', sm0: .92, title: 'YOUR FIRST CHASE' }; }
class FirstMatch extends Match {
  tutDone() { return 1; }
  canRevive() { return false; }
  genDeliv() { let d, n = 0; do d = super.genDeliv(); while ((d.wide || Math.abs(d.xc) > .3) && ++n < 40); return d; }
  get held() { return !this.taught && this.ph === 'flight' && !this.swung && this.bT >= this.dl.T - .004; }     // the ball waits for the swipe
  timeScale() { return this.held ? 0 : super.timeScale(); }
  swing(s) { super.swing(s); if (this.tfb && this.tfb.q !== 'miss') this.taught = 1; }
  strike(dms, phi) { super.strike(this.held ? 0 : dms, this.held && Math.abs(phi) > 1.5 ? Math.sign(phi) * 1.2 : phi); }                          // (a downward swipe on the first ball still goes square)
  finish(won) { super.finish(won); if (!Save.d.tut) this.markTut(); }
  after() { return new ResultScene(this); }
  drawIntro() {                                              // a title over the ground for a moment, then straight in
    const t = this.pt, H = G.H, y = H * .4, a = clamp(t / .25, 0, 1) * (1 - clamp((t - 2.1) / .3, 0, 1));
    ctx.save(); ctx.globalAlpha = a; const g = ctx.createLinearGradient(0, y - 190, 0, y + 190); g.addColorStop(0, 'rgba(6,8,30,0)'); g.addColorStop(.25, 'rgba(6,8,30,.85)'); g.addColorStop(.75, 'rgba(6,8,30,.85)'); g.addColorStop(1, 'rgba(6,8,30,0)'); ctx.fillStyle = g; ctx.fillRect(0, y - 190, 720, 380);
    T('LAST OVER', 360, y - 84, 34, '#ffd23f', 'center'); popText(this.cfg.target + ' TO WIN', 360, y - 12, 92, '#fff', t - .15, { sh: 1, gap: .03, max: 660 });
    T('6 BALLS. CAN YOU DO IT?', 360, y + 72, 30, '#5dff9b', 'center'); ctx.restore();
    if (t > 2.4 && !this.paused) this.begin();
  }
  controls(LB, H) {
    if (!this.held) return super.controls(LB, H);
    /* a finger shows the swipe, again and again, until the ball is hit */
    const q = (G.t * .9) % 1, k = E.io(clamp(q / .6, 0, 1)), a = 1 - clamp((q - .7) / .3, 0, 1), y = H * .62, x0 = 330, x1 = 480, y1 = y - 210, fx = lerp(x0, x1, k), fy = lerp(y, y1, k);
    ctx.save(); ctx.fillStyle = 'rgba(6,8,30,.45)'; ctx.fillRect(0, 142, 720, H);
    ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineWidth = 22; const g = ctx.createLinearGradient(x0, y, fx, fy + .1); g.addColorStop(0, 'rgba(255,210,63,0)'); g.addColorStop(1, 'rgba(255,210,63,.9)'); ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(fx, fy); ctx.stroke();
    circ(fx, fy, 34, 'rgba(255,255,255,.35)'); circ(fx, fy, 22, '#fff'); ctx.restore();
    T(G.kb ? 'PRESS AN ARROW KEY!' : 'SWIPE TO HIT!', 360, H * .34, 62 * (1 + Math.sin(G.t * 6) * .03), '#fff', 'center', { st: '#141033', max: 660 });
    T('ANY DIRECTION YOU LIKE', 360, H * .34 + 56, 24, '#ffe36b', 'center', { st: '#141033', max: 600 });
  }
}
