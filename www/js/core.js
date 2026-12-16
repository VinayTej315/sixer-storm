'use strict';
/* ---------- utils ---------- */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const E = {
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
  io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  elastic: t => t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (TAU / 3)) + 1,
  bounce: t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; }
};
function shade(hex, a) {
  let r, g, b; // accepts '#rrggbb' or 'rgb(r,g,b)'
  if (hex[0] === '#') { const n = parseInt(hex.slice(1), 16); r = n >> 16; g = n >> 8 & 255; b = n & 255; }
  else { const m = hex.match(/\d+/g); r = +m[0]; g = +m[1]; b = +m[2]; }
  const t = a < 0 ? 0 : 255, p = Math.abs(a);
  r = Math.round(r + (t - r) * p); g = Math.round(g + (t - g) * p); b = Math.round(b + (t - b) * p);
  return `rgb(${r},${g},${b})`;
}

/* ---------- canvas ---------- */
const cv = document.getElementById('c'); let ctx = cv.getContext('2d');
const G = { W: 720, H: 1280, t: 0, px: 1, scene: null, next: null, fade: 1, last: 0, onResize: null };
function resize() {
  const iw = innerWidth, ih = innerHeight; if (!iw || !ih) return;
  const ar = clamp(ih / iw, 1180 / 720, 1600 / 720);
  let cw = iw, ch = iw * ar;
  if (ch > ih) { ch = ih; cw = ih / ar; }
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  cv.style.left = (iw - cw) / 2 + 'px'; cv.style.top = (ih - ch) / 2 + 'px';
  const pw = Math.round(clamp(cw * (devicePixelRatio || 1), 540, 1080));
  const H = Math.round(720 * ar);
  const changed = H !== G.H;
  G.H = H; G.px = pw / 720;
  cv.width = pw; cv.height = Math.round(pw * ar);
  if (changed && G.onResize) G.onResize();
}
addEventListener('resize', resize);

/* ---------- save ---------- */
const Save = {
  key: 'sixerstorm.v1',
  d: { coins: 0, stars: {}, bat: 0, bats: [0], best: 0, sound: 1, vib: 1, tut: 0, tutB: 0, gal: {}, wins: 0, sixes: 0, wkts: 0 },
  load() { try { const s = JSON.parse(localStorage.getItem(this.key)); if (s) Object.assign(this.d, s); } catch (e) { } },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch (e) { } }
};
if (/[?&]new\b/.test(location.search)) { Save.key += '.new'; try { localStorage.removeItem(Save.key); } catch (e) { } }   // ?new: try the game as a new player, on a save of its own (start.js)
Save.load();
const unlockAll = () => !!Save.d.unlockAll;          // every match and mode opened, without changing the stars won (2026-12-09)
function buzz(ms) { try { if (Save.d.vib && navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }

/* ---------- audio (all synthesized) ---------- */
const Sfx = {
  ac: null, base: 0,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; const ac = this.ac = new AC();
      this.out = ac.createGain(); this.out.gain.value = Save.d.sound ? 1 : 0; this.out.connect(ac.destination);
      const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.nb = b;
      /* The crowd is layers, not one hiss: a low murmur, five 'voice' bands that each swell and fade on a slow clock of
         their own (so it babbles and never quite repeats), and a little air on top. They all pass through one filter
         (cf: how bright it is; a cheer opens it up) and one gain (cg: how loud). crowdTick() sprinkles claps, whistles,
         a horn and a drum over the top. */
      const pb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), pd = pb.getChannelData(0); let lp = 0;
      for (let i = 0; i < pd.length; i++) { lp += (Math.random() * 2 - 1 - lp) * .04; pd[i] = lp * 6; }
      for (let i = 0, n = 2000; i < n; i++) { const k = i / n; pd[i] = pd[i] * k + pd[pd.length - n + i] * (1 - k); }   // the loop's ends meet
      this.cf = ac.createBiquadFilter(); this.cf.type = 'lowpass'; this.cf.frequency.value = 1700; this.cf.Q.value = .3;
      this.cg = ac.createGain(); this.cg.gain.value = 0; this.cf.connect(this.cg); this.cg.connect(this.out);
      const lay = (buf, type, f, q, g, lfo) => {
        const sr = ac.createBufferSource(); sr.buffer = buf; sr.loop = true; sr.playbackRate.value = .9 + Math.random() * .2;
        const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        const gn = ac.createGain(); gn.gain.value = g; sr.connect(fl); fl.connect(gn); gn.connect(this.cf); sr.start(0, Math.random() * 1.5);
        const os = ac.createOscillator(), og = ac.createGain(); os.frequency.value = lfo; og.gain.value = g * .7; os.connect(og); og.connect(gn.gain); os.start();
      };
      lay(pb, 'lowpass', 420, .5, .36, .07);
      [[520, 2.2, .11], [760, 2.6, .17], [1050, 3, .23], [1400, 3, .31], [1900, 2.4, .13]].forEach(([f, q, l]) => lay(b, 'bandpass', f, q, .9, l));
      lay(b, 'highpass', 3800, .5, .12, .19);
      /* music: its own gain (mg), tuned notes through a soft low-pass (mf) */
      this.mg = ac.createGain(); this.mg.gain.value = 0; this.mg.connect(this.out);
      this.mf = ac.createBiquadFilter(); this.mf.type = 'lowpass'; this.mf.frequency.value = 2600; this.mf.connect(this.mg);
      /* the celebrations' warm pad: soft notes through a gentle low-pass (sf), a little slow tremolo on top */
      this.sf = ac.createBiquadFilter(); this.sf.type = 'lowpass'; this.sf.frequency.value = 1500; this.sf.Q.value = .4; this.sf.connect(this.out);
      setInterval(() => this.crowdTick(), 260);
      this.crowd(this.base); if (this.mmode) this.music(this.mmode);
    } catch (e) { this.ac = null; }
  },
  mute(m) { if (this.ac) this.out.gain.value = m ? 0 : 1; },
  tone(f, d, o = {}) {
    if (!this.ac) return; const ac = this.ac, t = ac.currentTime + (o.at || 0);
    const os = ac.createOscillator(), g = ac.createGain();
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v || .2, t + (o.a || .005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    os.connect(g); g.connect(this.out); os.start(t); os.stop(t + d + .05);
  },
  /* a soft note for the celebrations: slow in, a long gentle fade, through the warm filter */
  soft(f, d, o = {}) {
    if (!this.ac) return; const ac = this.ac, t = ac.currentTime + (o.at || 0);
    const os = ac.createOscillator(), g = ac.createGain(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); os.detune.value = o.det || 0;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v || .05, t + (o.a || .25)); g.gain.setTargetAtTime(0.0001, t + (o.a || .25), d / 4);
    os.connect(g); g.connect(this.sf); os.start(t); os.stop(t + d + .3);
  },
  /* the cool celebration: a warm major-ninth chord swelling under the crowd, and a few slow bell notes rising over it
     (in place of the bright square-wave fanfare and the whistles, 2026-12-08) */
  chill(level = 1, bells = 3) {
    if (!this.ac) return; const v = .045 * level, root = [146.83, 130.81, 164.81][(this.chi = ((this.chi || 0) + 1) % 3)];   // D, C or E: not the same chord every time
    [1, 1.26, 1.5, 1.888, 2.245].forEach((k, i) => { this.soft(root * k, 2.6 + level, { v: v * (i ? .8 : 1), a: .35 + i * .04 }); this.soft(root * k, 2.6 + level, { v: v * .4, a: .4, det: 7 }); });
    this.soft(root / 2, 2.4 + level, { v: v * 1.2, a: .3, type: 'triangle' });
    [3, 3.78, 4.49, 6].slice(0, bells).forEach((k, i) => this.soft(root * k, 1.4, { v: .022 * level, a: .02, at: .3 + i * .22 }));
  },
  noise(d, o = {}) {
    if (!this.ac) return; const ac = this.ac, t = ac.currentTime + (o.at || 0);
    const s = ac.createBufferSource(); s.buffer = this.nb;
    const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); f.Q.value = o.q || 1;
    if (o.fto) f.frequency.exponentialRampToValueAtTime(o.fto, t + d);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v || .3, t + (o.a || .004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + d + .05);
  },
  crowd(level) { // ambient bed
    this.base = level; if (!this.ac) return;
    const t = this.ac.currentTime; this.cg.gain.cancelScheduledValues(t); this.cg.gain.linearRampToValueAtTime(level, t + .6);
  },
  cheer(v = .5, d = 2.2) {
    if (!this.ac) return; const t = this.ac.currentTime, g = this.cg.gain, f = this.cf.frequency;
    // a warm roar, not a hiss: it swells in, the crowd's filter opened only a little, warm applause under it and the
    // celebration chord on a big moment (no shrill whistles)
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v * .85, t + .4); g.linearRampToValueAtTime(this.base, t + d + .4);
    f.cancelScheduledValues(t); f.setValueAtTime(1700, t); f.linearRampToValueAtTime(2700, t + .45); f.linearRampToValueAtTime(1600, t + d);
    if (v > .35) { this.claps(14, .03, .3); this.chill(v > .55 ? 1 : .7, v > .55 ? 4 : 2); }
  },
  groan() {
    if (!this.ac) return; const t = this.ac.currentTime, g = this.cg.gain, f = this.cf.frequency;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.3, t + .12); g.linearRampToValueAtTime(this.base, t + 1.4);
    f.cancelScheduledValues(t); f.setValueAtTime(1500, t); f.linearRampToValueAtTime(600, t + 1.2); f.linearRampToValueAtTime(1700, t + 1.8);
  },
  click() { this.tone(620, .07, { type: 'triangle', v: .18, to: 900 }); },
  hit(q) { // 2 perfect,1 good,0 ok
    this.noise(.09, { f: 2400 + q * 700, q: .8, v: .5 + q * .15 });
    this.tone(190 + q * 60, .12, { type: 'triangle', v: .45, to: 80 });
    if (q === 2) this.tone(1500, .1, { type: 'square', v: .06, to: 700 });
  },
  bounce() { this.tone(140, .07, { v: .2, to: 70 }); this.noise(.04, { f: 500, v: .1 }); },
  miss() { this.noise(.2, { f: 500, fto: 2200, q: 1.2, v: .16, a: .06 }); },
  stumps() { for (let i = 0; i < 4; i++) this.tone(rand(500, 950), .09, { type: 'square', v: .12, at: i * .035, to: 300 }); this.noise(.15, { f: 1800, v: .3 }); },
  coin() { this.tone(1250, .08, { type: 'square', v: .06 }); this.tone(1700, .14, { type: 'square', v: .06, at: .07 }); },
  star() { this.tone(900, .25, { type: 'triangle', v: .2, to: 1800 }); },
  win() { [261.6, 329.6, 392, 493.9, 587.3].forEach((f, i) => this.soft(f, 2.2, { v: .06, a: .05, at: i * .16 })); this.chill(1, 0); },
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, .4, { type: 'triangle', v: .2, at: i * .16 })); },
  tick() { this.tone(1000, .04, { type: 'square', v: .05 }); },
  whistle() { this.noise(.5, { f: 900, fto: 2200, q: 3, v: .025, a: .2 }); },                    // firework rocket climbing (a soft whoosh)
  /* ---- the crowd's own noises ---- */
  claps(n, v = .05, at = 0) { for (let i = 0; i < n; i++) { at += .07 + Math.random() * .08; this.noise(.03, { f: 1300 + Math.random() * 1100, q: 1.4, v: v * (.6 + Math.random() * .6), at }); } },
  whistle2(at = 0) { const f = 2100 + Math.random() * 700; this.tone(f, .22, { v: .022, to: f * 1.25, at, a: .03 }); this.tone(f * 1.2, .3, { v: .02, to: f * .95, at: at + .26, a: .03 }); },
  horn(at = 0) { const f = 200 + Math.random() * 60; this.tone(f, .5, { type: 'sawtooth', v: .018, a: .06, at }); this.tone(f * 1.5, .5, { type: 'sawtooth', v: .009, a: .06, at }); },
  drums() {                                                  // a dhol somewhere in the stands: a bar or two of dha-dhin
    if (this.drumOn) return; this.drumOn = 1; setTimeout(() => { this.drumOn = 0; }, 9000);
    const P = [1, 0, 2, 1, 0, 1, 2, 0, 1, 0, 2, 1, 0, 1, 2, 2], st = .17, bars = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < 16 * bars; i++) { const k = P[i % 16], at = i * st;
      if (k === 1) this.tone(105, .15, { v: .09, to: 52, at }); else if (k === 2) this.noise(.05, { f: 900, q: 3, v: .05, at }); }
    this.claps(6, .035, 16 * bars * st);
  },
  crowdTick() {                                              // now and then: hands, a whistle, a horn, the drum (busier in a match than on the menus)
    if (!this.ac || this.ac.state !== 'running' || this.base < .02 || !Save.d.sound || document.hidden) return;
    const r = Math.random(), match = this.base >= .045;
    if (r < (match ? .05 : .02)) this.claps(3 + Math.floor(Math.random() * 5), .03 + Math.random() * .03);
    else if (r < (match ? .064 : .024)) this.whistle2();
    else if (match && r < .072) this.horn();
    else if (match && r < .079) this.drums();
  },
  /* a batter's fifty or hundred: a slow warm arpeggio and the celebration chord (the hundred longer and fuller) */
  fanfare(big, mine = true) {
    const v = mine ? .06 : .035, n = big ? [293.7, 370, 440, 554.4, 659.3, 740] : [293.7, 370, 440, 554.4], st = big ? .2 : .18;   // a slow, warm rising arpeggio
    n.forEach((f, i) => this.soft(f, 1.8, { v, a: .04, at: i * st }));
    this.chill(mine ? (big ? 1.2 : .9) : .5, 0);
  },
  /* ---- music, made here note by note (no audio files): a bright loop in C over a kick-and-clap groove.
     'menu': the whole band. 'match': drums, bass and a few plucked notes, kept well under the crowd and the bat. ---- */
  music(mode) {
    if (mode !== undefined) this.mmode = mode || ''; if (!this.ac) return;
    const on = !!this.mmode && Save.d.music !== 0, t = this.ac.currentTime;
    this.mg.gain.cancelScheduledValues(t); this.mg.gain.setTargetAtTime(on ? (this.mmode === 'match' ? .2 : .42) : 0, t, .35);
    if (on && !this.mtimer) { this.mstep = 0; this.mnext = t + .12; this.mtimer = setInterval(() => this.musicTick(), 90); }
    if (!on && this.mtimer) { clearInterval(this.mtimer); this.mtimer = 0; }
  },
  musicTick() {
    const ac = this.ac; if (!ac || ac.state !== 'running') return;
    if (this.mnext < ac.currentTime - .4) this.mnext = ac.currentTime + .05;               // back from a pause: pick up from now
    while (this.mnext < ac.currentTime + .25) { this.musicStep(this.mstep++, this.mnext); this.mnext += 60 / 112 / 4; }   // sixteenths at 112 bpm
  },
  mnote(f, t, d, type, v, o = {}) {
    const ac = this.ac, os = ac.createOscillator(), g = ac.createGain(); os.type = type; os.frequency.setValueAtTime(f, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .006)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    os.connect(g); g.connect(o.dry ? this.mg : this.mf); os.start(t); os.stop(t + d + .05);
  },
  mhit(t, d, f, q, v, type = 'bandpass') {
    const ac = this.ac, sr = ac.createBufferSource(); sr.buffer = this.nb; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    sr.connect(fl); fl.connect(g); g.connect(this.mg); sr.start(t, Math.random()); sr.stop(t + d + .05);
  },
  musicStep(i, t) {
    const s = i % 16, bar = Math.floor(i / 16) % 8, full = this.mmode !== 'match', hz = n => 261.63 * Math.pow(2, n / 12);
    const CH = [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12], [0, 4, 7], [7, 11, 14], [5, 9, 12], [7, 11, 14]][bar];   // C G Am F | C G F G
    if (s === 0 || s === 6 || s === 8 || (s === 14 && bar % 2)) this.mnote(120, t, .16, 'sine', .5, { to: 45, dry: 1 });      // kick
    if (s === 4 || s === 12) this.mhit(t, .09, 1700, 1.2, .16);                                                              // clap
    if (s % 2 === 0) this.mhit(t, .03, 7000, .8, s % 4 === 2 ? .05 : .028, 'highpass');                                       // hat
    if (bar % 4 === 3 && s >= 12) this.mnote(190 - (s - 12) * 16, t, .1, 'sine', .3, { to: 90, dry: 1 });                     // a tom roll into the next four bars
    if (s % 4 === 0 || s === 6 || s === 14) this.mnote(hz(CH[0] - 24 + (s === 6 || s === 14 ? 12 : 0)), t, .2, 'triangle', .26);   // bass
    if (full ? s % 2 === 0 : s === 0 || s === 6 || s === 10) this.mnote(hz(CH[(s / 2 | 0) % 3] + (full && s % 8 >= 4 ? 12 : 0)), t, .2, 'square', full ? .045 : .03);   // plucked chord
    if (full && bar % 4 < 2) {                                                                                                // the tune: a two-bar hook
      const M = [12, -1, 16, -1, 19, -1, 16, 14, 12, -1, -1, 9, 12, -1, -1, -1, 14, -1, 16, -1, 19, -1, 21, 19, 16, -1, -1, 14, 16, -1, -1, -1][(bar % 2) * 16 + s];
      if (M >= 0) this.mnote(hz(M), t, .3, 'triangle', .1);
    }
  },
  zap() {                                                                                       // lightning striking close: a crack, then the thunder
    this.noise(.16, { f: 5200, fto: 900, q: .9, v: .24 }); this.noise(1.5, { type: 'lowpass', f: 520, fto: 50, q: .6, v: .6, a: .03, at: .06 });
  },
  rumble() { this.noise(1.9, { type: 'lowpass', f: 260, fto: 48, q: .5, v: .32, a: .3 }); },      // distant thunder
  boom() {                                                                                      // ...and bursting, with a crackle
    this.noise(.7, { type: 'lowpass', f: 900, fto: 70, q: .7, v: .5 });
    for (let i = 0; i < 6; i++) this.noise(.05, { f: rand(3500, 7000), q: 2, v: .07, at: .22 + i * rand(.05, .11) });
  }
};
document.addEventListener('visibilitychange', () => { const s = G.scene; if (document.hidden && s && s.ph && s.ph !== 'intro' && s.ph !== 'end') s.paused = true; if (Sfx.ac) { if (document.hidden) Sfx.ac.suspend(); else Sfx.ac.resume(); } });

/* ---------- input ---------- */
const Input = { down: false, x: 0, y: 0, sx: 0, sy: 0, tap: null, swipe: null, press: null, swiped: false, keys: {} };
function ptr(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * G.W, y: (e.clientY - r.top) / r.height * G.H }; }
cv.addEventListener('pointerdown', e => {
  Sfx.init(); G.kb = false; const p = ptr(e);
  Object.assign(Input, { down: true, x: p.x, y: p.y, sx: p.x, sy: p.y, swiped: false, press: { x: p.x, y: p.y } });
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  e.preventDefault();
});
cv.addEventListener('pointermove', e => {
  if (!Input.down) return; const p = ptr(e); Input.x = p.x; Input.y = p.y;
  const dx = p.x - Input.sx, dy = p.y - Input.sy;
  if (!Input.swiped && Math.hypot(dx, dy) > 36) { Input.swiped = true; Input.swipe = { dx, dy, t: performance.now(), sx: Input.sx, sy: Input.sy }; }
});
function ptrUp(e) {
  if (!Input.down) return; const p = ptr(e); Input.down = false;
  if (!Input.swiped && Math.hypot(p.x - Input.sx, p.y - Input.sy) < 26) Input.tap = { x: p.x, y: p.y };
}
cv.addEventListener('pointerup', ptrUp); cv.addEventListener('pointercancel', () => { Input.down = false; });
G.kb = !('ontouchstart' in window) && !navigator.maxTouchPoints; G.focus = 0; G.bi = 0; G.bn = 0; G.nav = 0;
addEventListener('keydown', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1] }[k];
  if (d || k === ' ') e.preventDefault();
  if (e.repeat) return; Sfx.init(); Input.keys[k] = 1; G.kb = true;
  const play = G.scene && G.scene.playing && G.scene.playing();
  if (d) {
    if (play) { // batting: key = shot direction; hold a second key for diagonals
      let dx = d[0], dy = d[1];
      if (dx === 0) { if (Input.keys.ArrowLeft || Input.keys.a) dx = -1; if (Input.keys.ArrowRight || Input.keys.d) dx = 1; }
      else if (dy === 0) { if (Input.keys.ArrowUp || Input.keys.w) dy = -1; if (Input.keys.ArrowDown || Input.keys.s) dy = 1; }
      Input.swipe = { dx: dx * 60, dy: dy * 60, t: performance.now(), sx: 360, sy: G.H * .6, key: 1 };
    } else G.nav = d[1] || d[0]; // menus: move the highlight
  }
  if (k === ' ') { if (play) Input.space = 1; else Input.enter = 1; }
  if (/^[1-9]$/.test(k)) Input.num = +k;                  // bowling: pick a delivery card
  if (k === 'l' || k === 'Shift') Input.space = 1;
  if (k === 'Enter') Input.enter = 1;
  if (k === 'Escape' || k === 'p' || k === 'Backspace') window.onBack && window.onBack();
});
addEventListener('keyup', e => { Input.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = 0; });
/* keyboard-focusable hot zone; returns true on tap or Enter while highlighted */
function Hot(x, y, w, h, r) {
  const idx = G.bi++, foc = G.kb && idx === G.focus && !G.next;
  if (foc) { ctx.lineWidth = 6; ctx.strokeStyle = `rgba(255,255,255,${.65 + Math.sin(G.t * 7) * .35})`; rr(x - w / 2 - 7, y - h / 2 - 7, w + 14, h + 18, (r || 20) + 6); ctx.stroke(); }
  if (foc && Input.enter) { Input.enter = 0; Sfx.click(); return true; }
  if (inBox(Input.tap, x, y, w, h + 8)) { Input.tap = null; Sfx.click(); buzz(8); return true; }
  return false;
}
window.onBack = () => (G.scene && G.scene.back) ? G.scene.back() !== false : false;

/* ---------- drawing primitives ---------- */
const FONT = '"Arial Black","Segoe UI Black",Roboto,"Segoe UI",system-ui,sans-serif';
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function circ(x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); if (c) { ctx.fillStyle = c; ctx.fill(); } }
function T(s, x, y, size, col = '#fff', al = 'center', o = {}) {
  ctx.font = `${o.it === false ? '' : 'italic '}${o.w || 900} ${size}px ${FONT}`;
  ctx.textAlign = al; ctx.textBaseline = 'middle';
  if (o.max) { const w = ctx.measureText(s).width; if (w > o.max) { size *= o.max / w; ctx.font = `${o.it === false ? '' : 'italic '}${o.w || 900} ${size}px ${FONT}`; } }
  if (o.st) { ctx.lineWidth = o.sw || size * .2; ctx.strokeStyle = o.st; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y + (o.sh ? size * .06 : 0)); }
  else if (o.sh) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillText(s, x, y + Math.max(2, size * .07)); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function star(x, y, r, col, st) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill(); if (st) { ctx.lineWidth = r * .14; ctx.strokeStyle = st; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function coin(x, y, r) {
  circ(x, y, r, '#b9770e'); circ(x, y - r * .08, r * .92, '#ffcf3a'); circ(x, y - r * .08, r * .66, '#f5a623');
  T('$', x, y - r * .04, r * 1.05, '#ffe9a3', 'center', { it: false });
}
function panel(x, y, w, h, r, c1 = '#232c63', c2 = '#141a40', bd = 'rgba(255,255,255,.14)') {
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(x, y + 8, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; rr(x, y, w, h, r); ctx.fill(); ctx.lineWidth = 3;
  if (bd === 'rgba(255,255,255,.14)') { const b = ctx.createLinearGradient(0, y, 0, y + h); b.addColorStop(0, 'rgba(190,205,255,.45)'); b.addColorStop(.3, 'rgba(255,255,255,.12)'); b.addColorStop(1, 'rgba(255,255,255,.06)'); ctx.strokeStyle = b; } else ctx.strokeStyle = bd;
  ctx.stroke(); const s = ctx.createLinearGradient(0, y, 0, y + Math.min(h, 160)); s.addColorStop(0, 'rgba(255,255,255,.08)'); s.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = s; rr(x + 3, y + 3, w - 6, Math.min(h, 160) - 3, r * .9); ctx.fill();
}
function inBox(p, x, y, w, h) { return p && Math.abs(p.x - x) < w / 2 && Math.abs(p.y - y) < h / 2; }
/* immediate-mode button, x/y = centre. returns true when tapped */
function Btn(x, y, w, h, label, o = {}) {
  /* o.in: 0..1 entrance (slides up, grows and fades in; not clickable until it has mostly arrived)   o.pulse: gentle idle throb */
  const a = o.in === undefined ? 1 : clamp(o.in, 0, 1);
  if (a <= 0) { if (!o.nokb) G.bi++; return false; }
  const c = o.c || '#ffc21a', r = o.r || h * .3, live = a > .7 && !o.dis;
  const dn = live && Input.down && inBox(Input, x, y, w, h) && inBox({ x: Input.sx, y: Input.sy }, x, y, w, h);
  const yy = y + (dn ? 5 : 0), sc = (a < 1 ? .78 + .22 * E.back(a) : 1) * (o.pulse ? 1 + Math.sin(G.t * 3.2) * .014 : 1);
  ctx.save();
  if (sc !== 1 || a < 1) { ctx.translate(x, y + (1 - E.out(a)) * 34); ctx.scale(sc, sc); ctx.translate(-x, -y); ctx.globalAlpha *= Math.min(1, a * 1.8); }
  ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(x - w / 2, y - h / 2 + 12, w, h, r); ctx.fill();
  ctx.fillStyle = shade(c, -.45); rr(x - w / 2, y - h / 2 + 7, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(0, yy - h / 2, 0, yy + h / 2); g.addColorStop(0, shade(c, .22)); g.addColorStop(1, c);
  ctx.fillStyle = g; rr(x - w / 2, yy - h / 2, w, h, r); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.2)'; rr(x - w / 2 + 7, yy - h / 2 + 5, w - 14, h * .36, r * .7); ctx.fill();
  const tc = o.tc || '#1b1440';
  if (label) T(label, x + (o.dx || 0), yy + (o.sub ? -h * .13 : 2), o.fs || h * .4, tc, 'center', { max: w - 30 - Math.abs(o.dx || 0) * 2 });
  if (o.sub) T(o.sub, x + (o.dx || 0), yy + h * .24, o.sfs || h * .19, tc, 'center', { w: 700, it: false, max: w - 30 });
  if (o.icon) o.icon(x, yy);
  let hit = false;
  if (o.dis) { ctx.fillStyle = 'rgba(15,18,40,.55)'; rr(x - w / 2, y - h / 2, w, h + 7, r); ctx.fill(); if (!o.nokb) G.bi++; }
  else if (!o.nokb) { if (live) hit = Hot(x, y, w, h, r); else G.bi++; }
  ctx.restore();
  return hit;
}
G.go = function (make) { if (!G.next) G.next = make; };

function loop(now) {
  const dt = clamp((now - G.last) / 1000 || 0, 0, .05); G.last = now; G.t += dt;      // (never backwards, e.g. a stale timestamp after a resume)
  ctx.setTransform(G.px, 0, 0, G.px, 0, 0);
  if (G.next) { Input.tap = null; Input.swipe = null; }
  G.bi = 0; if ((typeof Ads !== 'undefined') && Ads.on) Ads.frame(dt); else if (G.scene) G.scene.frame(dt);
  if (typeof Fame !== 'undefined' && First.open('cup')) Fame.draw(); if (typeof First !== 'undefined') First.draw();                      // the fame toast, over any screen (cup.js)
  G.bn = G.bi; if (G.nav && G.bn) G.focus = ((G.focus + G.nav) % G.bn + G.bn) % G.bn; if (G.focus >= G.bn) G.focus = Math.max(0, G.bn - 1); G.nav = 0;
  if (G.next) { G.fade = Math.min(1, G.fade + dt * 5); if (G.fade >= 1) { G.scene = G.next(); G.next = null; First.on(G.scene); G.focus = G.scene.defFocus || 0; } }
  else if (G.fade > 0) G.fade = Math.max(0, G.fade - dt * 3.5);
  if (G.fade > 0) { ctx.fillStyle = `rgba(5,8,20,${G.fade})`; ctx.fillRect(0, 0, G.W, G.H); }
  Input.tap = null; Input.swipe = null; Input.press = null; Input.space = 0; Input.enter = 0; Input.num = 0;
  requestAnimationFrame(loop);
}
