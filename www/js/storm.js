'use strict';
/* DAILY STORM: one batting challenge a day, the same for everyone. The day picks the format (four of them, in turn),
   the opponents, the light and the seed of the bowling, so every player faces exactly the same deliveries
   (ChallengeMatch's seeded bowling). Play as often as you like: the best score of the day counts. Stars pay coins the
   first time each is reached that day; a star on consecutive days builds a streak with a bonus. The result makes a
   share card (a picture of your best, your hero striking the storm, and the day's challenge) for WhatsApp and the rest.
   State: Save.d.dsc = { day, best, got (stars paid today), tries, streak, last (last day with a star) } */
const DS_TYPES = [
  { k: 'blitz', n: 'STORM BLITZ', d: 'TWO OVERS, TWO WICKETS. SCORE ALL YOU CAN.', d2: 'THE STORM METER STARTS HALF FULL', ov: 2, wk: 2, unit: 'RUNS', st: [22, 34, 44], sm0: .5 },
  { k: 'sixes', n: 'SIX STORM', d: 'TWO OVERS. ONLY SIXES COUNT.', d2: 'THE STORM LASTS ALL INNINGS: PERFECT HITS ARE SIXES', ov: 2, wk: 3, unit: 'SIXES', st: [4, 7, 10], sm0: 1, sixes: 1, all: 1 },
  { k: 'stand', n: 'LAST STAND', d: 'THREE OVERS ON ONE WICKET. ONE MISTAKE ENDS IT.', d2: 'FILL THE STORM METER TO CUT LOOSE', ov: 3, wk: 1, unit: 'RUNS', st: [14, 30, 48] },
  { k: 'surge', n: 'STORM SURGE', d: 'THREE OVERS, THREE WICKETS. SCORE ALL YOU CAN.', d2: 'THE STORM METER CHARGES TWICE AS FAST', ov: 3, wk: 3, unit: 'RUNS', st: [36, 54, 68], gain: 2 }
];
const DS_COINS = [40, 60, 100], DS_MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const dsParts = day => day.split('-').map(Number);
function dsDate(day) { const [y, m, d] = dsParts(day); return d + ' ' + DS_MON[m - 1] + ' ' + y; }
function dsYesterday(day) { const [y, m, d] = dsParts(day); return Daily.key(new Date(y, m - 1, d - 1)); }
function dsHash(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ h >>> 15) >>> 0; }
/* the day's challenge: the format turns over each day; the rest comes from a hash of the date */
function dailyDef(day = Daily.key(new Date())) {
  const [y, m, d] = dsParts(day), dn = Math.floor(Date.UTC(y, m - 1, d) / 864e5), h = dsHash('storm:' + day);
  return Object.assign({ day, seed: (h >>> 3) & 0x1FFFFF, tod: ['day', 'dusk', 'night'][(h >>> 9) % 3] }, DS_TYPES[dn % DS_TYPES.length]);
}
function dailyCfg(def) {
  return { mode: 'daily', def, ch: { seed: def.seed, oi: 0, dl: 1, beat: null }, dl: 1, opp: TEAMS[def.seed % TEAMS.length], overs: def.ov, wk: def.wk, target: 0, d: 1, tod: def.tod, title: 'DAILY STORM  ·  ' + def.n };
}
const dsStars = (def, score) => def.st.filter(v => score >= v).length;
const dsUnit = (def, n) => n === 1 ? def.unit.replace(/S$/, '') : def.unit;
/* today's record without changing it (a broken streak reads 0) */
function dsPeek(day) {
  const s = Save.d.dsc || {}, today = s.day === day, live = s.last === day || s.last === dsYesterday(day);
  return { best: today ? s.best : -1, got: today ? s.got : 0, tries: today ? s.tries : 0, streak: live ? s.streak || 0 : 0 };
}
function dsState(day) {
  let s = Save.d.dsc;
  if (!s) s = Save.d.dsc = { day, best: -1, got: 0, tries: 0, streak: 0, last: '' };
  if (s.day !== day) Object.assign(s, { day, best: -1, got: 0, tries: 0 });
  return s;
}

class DailyMatch extends ChallengeMatch {
  constructor(cfg) { super(cfg); this.def = cfg.def; this.sm = this.smV = this.def.sm0 || 0; }
  get score() { return this.def.sixes ? this.st.s : this.runs; }
  chargeStorm(v) { super.chargeStorm(v * (this.def.gain || 1)); }
  startStorm() { super.startStorm(); if (this.def.all) this.storm.n = this.total - this.balls; }   // SIX STORM: it never lets up
  stormLine() { return this.def.all ? 'ALL INNINGS  \u00b7  PERFECT = SIX  \u00b7  GOOD = FOUR' : super.stormLine(); }
  begin() { super.begin(); if (this.sm >= 1 && !this.storm) { this.startStorm(); this.walkDur = Math.max(this.walkDur, 1.9); } }   // SIX STORM: it breaks on ball one
  hudInfo() { const left = this.total - this.balls, d = this.def; return ['DAILY  ·  ' + d.n, '#7fd0ff', this.score + ' ' + dsUnit(d, this.score) + '  ·  ' + left + ' LEFT']; }
  endBanner() { const d = this.def, n = dsStars(d, this.score); return { title: 'INNINGS OVER', sub: this.score + ' ' + dsUnit(d, this.score) + (n ? '  ·  ' + n + (n > 1 ? ' STARS' : ' STAR') : ''), col: '#7fd0ff', cut: 'hero' }; }
  after() { return new DailyResult(this); }
  drawPause() { mpPause(this, () => new DailyMatch(dailyCfg(dailyDef(this.def.day))), () => new Menu()); }
  drawIntro() {
    const d = this.def, s = dsPeek(d.day), H = G.H, y = H * .22, t = this.pt, up = clamp(t / .34, 0, 1);
    ctx.fillStyle = `rgba(6,8,30,${.74 * clamp(t / .25, 0, 1)})`; ctx.fillRect(0, 142, 720, H);
    popAt(360, y + 300, .82 + .18 * E.back(up), up * 2, () => {
      panel(50, y, 620, 600, 34, '#1f2a78', '#10164a', 'rgba(127,208,255,.45)');
      circ(360, y, 40, '#0b1030'); ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(360, y, 40, 0, TAU); ctx.stroke(); stormIcon(360, y, .44, '#ffd23f');
      popText('DAILY STORM', 360, y + 74, 40, '#7fd0ff', t - .1, { max: 560, gap: .02 });
      T(dsDate(d.day) + '  ·  THE SAME FOR EVERYONE', 360, y + 116, 17, '#9fb0ff', 'center', { it: false, w: 800, max: 560 });
      ctx.globalAlpha = clamp((t - .3) / .25, 0, 1);
      T(d.n, 360, y + 180, 56, '#fff', 'center', { sh: 1, max: 560 });
      T(d.d, 360, y + 236, 19, '#ffd23f', 'center', { it: false, w: 900, max: 570 });
      T(d.d2, 360, y + 266, 16, '#9fe3ff', 'center', { it: false, w: 800, max: 570 });
      for (let i = 0; i < 3; i++) {                              // the star targets
        const x = 190 + i * 170, lit = i < s.got;
        for (let k = 0; k <= i; k++) star(x - i * 14 + k * 28, y + 328, 13, lit ? '#ffd23f' : '#ffd23f', lit ? '#fff3a0' : null);
        T(d.st[i] + ' ' + d.unit, x, y + 364, 22, '#fff', 'center', { max: 160 });
      }
      T(s.tries ? 'YOUR BEST TODAY: ' + s.best + ' ' + dsUnit(d, s.best) : 'YOUR FIRST GO TODAY', 360, y + 420, 20, s.tries ? '#5dff9b' : '#c3ccff', 'center', { it: false, w: 800 });
      if (s.streak) T(s.streak + '-DAY STREAK  ·  KEEP IT GOING', 360, y + 452, 17, '#ff9d3d', 'center', { it: false, w: 900 });
      T('STARS PAY ' + DS_COINS.join(' / ') + ' COINS, ONCE A DAY', 360, y + 488, 15, '#c3ccff', 'center', { it: false, w: 800 });
      ctx.globalAlpha = clamp((t - 1.1) / .3, 0, 1) * (.6 + Math.sin(G.t * 5) * .4); T('TAP TO START', 360, y + 552, 30, '#fff'); ctx.globalAlpha = 1;
    });
  }
}

/* The share card, 1080 x 1350 (drawn at 720 x 900 and scaled): the logo, your hero thrusting the bat into a bolt of
   lightning, and the day's challenge with your best score and stars. */
function dsCard(def, score, stars, streak) {
  const cvs = document.createElement('canvas'); cvs.width = 1080; cvs.height = 1350;
  const old = ctx; ctx = cvs.getContext('2d'); ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
  try {
    let g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#060920'); g.addColorStop(.55, '#17256f'); g.addColorStop(1, '#0a0f30');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 720, 900);
    for (const [x, y, r] of [[70, 260, 200], [300, 220, 170], [560, 270, 210], [690, 170, 150], [170, 350, 160], [470, 380, 180]]) {
      const q = ctx.createRadialGradient(x, y, 10, x, y, r); q.addColorStop(0, 'rgba(64,78,160,.5)'); q.addColorStop(1, 'rgba(20,26,80,0)'); ctx.fillStyle = q; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.strokeStyle = 'rgba(190,210,255,.16)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i < 120; i++) { const x = (i * 97) % 780 - 30, y = (i * 211) % 900; ctx.moveTo(x, y); ctx.lineTo(x - 5, y - 26); } ctx.stroke();
    const fl = ctx.createRadialGradient(200, 860, 10, 200, 860, 330); fl.addColorStop(0, 'rgba(255,210,63,.32)'); fl.addColorStop(1, 'rgba(255,210,63,0)'); ctx.fillStyle = fl; ctx.fillRect(0, 520, 560, 380);
    drawLogo(360, 96, 5, { bolt: null });
    const C = RIG.hero.clips.home; groundShadow(247, 842, 110, .5);
    Puppet.tip = null; Puppet.draw('hero', 'home', C.marks.strike + .05, 240, 842, 470, { az: 80, el: 8, fem: heroFem(), bat: Save.d.bat ? BATS[Save.d.bat].c : null, mirror: !!Save.d.lefty, expr: 'shout' });
    const tp = Puppet.tip; if (tp) { stormBolt(tp[0] + 26, -10, tp[0], tp[1], 7, 2.3, 9); stormBolt(tp[0] + 14, tp[1] * .45, tp[0] + 120, tp[1] * .7, 3, 4.1, 4); stormSparks(tp[0], tp[1], 34, 5); }
    const x = 545;                                               // the right-hand column
    ctx.fillStyle = 'rgba(6,10,40,.62)'; rr(390, 262, 316, 556, 30); ctx.fill(); ctx.strokeStyle = 'rgba(127,208,255,.5)'; ctx.lineWidth = 3; ctx.stroke();
    T('DAILY STORM', x, 302, 30, '#7fd0ff', 'center', { max: 290 });
    T(dsDate(def.day), x, 338, 19, '#9fb0ff', 'center', { it: false, w: 800 });
    T(def.n, x, 392, 40, '#fff', 'center', { sh: 1, max: 290 });
    T(String(Math.max(0, score)), x, 510, 150, '#ffd23f', 'center', { st: '#3a1a00', sw: 12, max: 290 });
    T(dsUnit(def, score), x, 600, 34, '#fff', 'center', { max: 290 });
    for (let i = 0; i < 3; i++) star(x - 74 + i * 74, 668, 30, i < stars ? '#ffd23f' : 'rgba(255,255,255,.16)', i < stars ? '#fff3a0' : null);
    if (streak > 1) T(streak + '-DAY STREAK', x, 724, 20, '#ff9d3d', 'center', { it: false, w: 900 });
    T('CAN YOU BEAT IT?', x, 776, 30, '#fff', 'center', { max: 290 });
    ctx.fillStyle = 'rgba(4,6,24,.78)'; ctx.fillRect(0, 848, 720, 52);
    T("SAME BOWLING FOR EVERYONE TODAY  ·  PLAY TODAY'S DAILY STORM IN SIXER STORM", 360, 874, 16, '#cfe2ff', 'center', { it: false, w: 800, max: 690 });
    ctx.strokeStyle = 'rgba(127,208,255,.55)'; ctx.lineWidth = 4; rr(6, 6, 708, 888, 26); ctx.stroke();
  } finally { ctx = old; }
  return cvs;
}
/* send the card: the Android share sheet (as a picture), the browser's share with files, or save it and copy the message */
function dsShare(cvs, text, done) {
  let b64 = ''; try { b64 = cvs.toDataURL('image/png').split(',')[1] || ''; } catch (e) { }
  try { if (window.AndroidBridge && AndroidBridge.shareImage && b64) { AndroidBridge.shareImage(b64, text); return done('CHOOSE WHERE TO SEND IT'); } } catch (e) { }
  try {
    cvs.toBlob(blob => {
      let file = null; try { file = blob && new File([blob], 'sixer-storm-daily.png', { type: 'image/png' }); } catch (e) { }
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], text }).then(() => done('SHARED!'), () => done('')); return; }
      let saved = false; try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sixer-storm-daily.png'; document.body.appendChild(a); a.click(); a.remove(); saved = true; } catch (e) { }
      mpCopy(text, ok => done((saved ? 'CARD SAVED' : 'CARD READY') + (ok ? '  ·  MESSAGE COPIED' : '')));
    }, 'image/png');
  } catch (e) { mpShare(text, done); }                    // (a browser that will not export the picture)
}

class DailyResult {
  constructor(m) {
    const d = m.def, s = dsState(d.day), score = m.score, stars = dsStars(d, score);
    this.m = m; this.d = d; this.score = score; this.stars = stars; this.t = 0; this.msg = ''; this.msgAt = -9; this.bonus = 0;
    this.newBest = score > s.best; if (this.newBest) s.best = score; s.tries++;
    let coins = Math.floor(m.runs / 3); const was = s.got;
    for (let i = was; i < stars; i++) coins += DS_COINS[i];                       // each star pays once a day
    if (!was && stars > 0) { s.streak = s.last === dsYesterday(d.day) ? (s.streak || 0) + 1 : 1; s.last = d.day; this.bonus = Math.min(100, 10 * s.streak); coins += this.bonus; }
    s.got = Math.max(was, stars); this.coins = coins; Save.d.coins += coins; Save.d.tut2 = 1; Fame.add(10 + stars * 10 + Math.floor(m.runs / 4)); Save.save();
    this.bestN = s.best; this.bestStars = dsStars(d, s.best); this.streak = dsPeek(d.day).streak;
    this.card = dsCard(d, s.best, this.bestStars, this.streak);
    const st = '★'.repeat(this.bestStars) + '☆'.repeat(3 - this.bestStars);
    this.text = 'Sixer Storm · Daily Storm ' + dsDate(d.day) + ': ' + d.n + '. My best today: ' + s.best + ' ' + dsUnit(d, s.best).toLowerCase() + ' ' + st + (this.streak > 1 ? ' (' + this.streak + '-day streak)' : '') + '. Everyone faces the same bowling today. Can you beat it?';
    G.onResize = null; Sfx.crowd(.03); if (stars) Sfx.win();
  }
  back() { G.go(() => new Menu()); }
  say(s) { this.msg = s; this.msgAt = G.t; }
  frame(dt) {
    this.t += dt; const m = this.m, d = this.d, H = G.H, t = this.t, y = Math.max(40, (H - 1180) / 2);
    blit(m.bgP); ctx.fillStyle = 'rgba(6,8,34,.88)'; ctx.fillRect(0, 0, 720, H);
    const ut = clamp(t / .28, 0, 1);
    if (this.stars && t > .28) sunburst(360, y + 46, 420, '#7fd0ff', .1 * clamp((t - .28) / .4, 0, 1), G.t * .35, 14);
    ctx.globalAlpha = ut; T('DAILY STORM', 360, y + 46, 70 * lerp(3, 1, E.out(ut)), '#7fd0ff', 'center', { st: '#0b1a5c', sw: 8, max: 660 }); ctx.globalAlpha = 1;
    T(dsDate(d.day) + '  ·  ' + d.n, 360, y + 100, 19, '#9fb0ff', 'center', { it: false, w: 800, max: 640 });
    const su = clamp((t - .25) / .3, 0, 1); ctx.globalAlpha = su;                     // this go: the score and its stars
    T('THIS GO: ' + this.score + ' ' + dsUnit(d, this.score), 250, y + 150, 30, '#fff', 'center', { max: 380 });
    for (let i = 0; i < 3; i++) { const k = i < this.stars ? E.back(clamp((t - .5 - i * .14) / .28, 0, 1)) : 1; star(500 + i * 52, y + 150, 21 * k, i < this.stars ? '#ffd23f' : 'rgba(255,255,255,.14)', i < this.stars ? '#fff3a0' : null); }
    if (this.newBest && t > .7) { const p = 1 + Math.sin(G.t * 6) * .05; ctx.save(); ctx.translate(360, y + 192); ctx.scale(p, p); ctx.fillStyle = '#ff4d5e'; rr(-110, -16, 220, 32, 16); ctx.fill(); T('NEW BEST TODAY!', 0, 1, 18, '#fff', 'center', { it: false, w: 900 }); ctx.restore(); }
    else T('BEST TODAY: ' + this.bestN, 360, y + 192, 18, '#5dff9b', 'center', { it: false, w: 800 });
    ctx.globalAlpha = 1;
    const cu = E.back(clamp((t - .45) / .4, 0, 1)), cw = 400, ch = 500;              // the card itself, as it will be sent
    if (cu > 0) { ctx.save(); ctx.translate(360, y + 220 + ch / 2); ctx.scale(cu, cu); ctx.rotate(-.025 * (1 - cu)); ctx.fillStyle = 'rgba(0,0,0,.45)'; rr(-cw / 2 + 6, -ch / 2 + 10, cw, ch, 18); ctx.fill(); ctx.drawImage(this.card, -cw / 2, -ch / 2, cw, ch); ctx.restore(); }
    const ccu = Math.round(this.coins * E.out(clamp((t - .9) / .8, 0, 1)));
    ctx.fillStyle = 'rgba(255,210,63,.14)'; rr(230, y + 740, 260, 64, 24); ctx.fill(); coin(284, y + 772, 22); T('+' + ccu, 390, y + 774, 36, '#ffd23f', 'center', { sh: 1 });
    if (this.bonus) T(this.streak + '-DAY STREAK  ·  +' + this.bonus + ' BONUS', 360, y + 826, 17, '#ff9d3d', 'center', { it: false, w: 900 });
    const mu = clamp((G.t - this.msgAt) / 2.6, 0, 1);
    if (this.msg && mu < 1) { ctx.globalAlpha = Math.min(1, (1 - mu) * 4); T(this.msg, 360, y + 856, 17, '#5dff9b', 'center', { it: false, w: 800, max: 600 }); ctx.globalAlpha = 1; }
    const bin = i => stag(t - 1, i, .08, .3);
    if (Btn(360, y + 930, 520, 108, 'SHARE CARD', { c: '#19c37d', tc: '#fff', fs: 44, sub: 'CHALLENGE YOUR FRIENDS', sfs: 14, in: bin(0), pulse: 1 })) dsShare(this.card, this.text, s => { if (s) this.say(s); });
    if (Btn(225, y + 1056, 250, 84, 'TRY AGAIN', { c: '#3d8bff', tc: '#fff', fs: 28, in: bin(1) })) G.go(() => new DailyMatch(dailyCfg(dailyDef(d.day === Daily.key(new Date()) ? d.day : undefined))));
    if (Btn(495, y + 1056, 250, 84, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(2) })) G.go(() => new Menu());
  }
}
