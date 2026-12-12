'use strict';
/* CHOOSE YOUR PLAYER (2026-12-10, the user: "initially want to choose player ... any avatar, any character he can be like a
   human, a female human and all the galactic things ... he can choose whatever he wants to be").
   Save.d.av = { k, v }: k 'm' (the hero), 'f' (the heroine) or a PLANETS index (that side's species), v the look (0..3).
   Your whole XI bats as what you pick (myLook in data.js); asked once on first launch, and from the home screen any time. */
const AV_TABS = ['HUMANS', 'ALIENS', 'SPOOKY & TOYS'];
const AVATARS = [{ k: 'm', v: 0, n: 'STORM STRIKER', d: 'HUMAN  ·  BOY', tab: 0 }, { k: 'f', v: 0, n: 'STORM STRIKER', d: 'HUMAN  ·  GIRL', tab: 0 }]
  .concat(PLANETS.flatMap((p, pi) => [0, 1, 2, 3].map(v => ({ k: pi, v, n: p.names[v], d: p.n, tab: (p.world || 0) + 1, tm: p }))));
function avOf(a) { return AVATARS.find(q => a && q.k === a.k && q.v === a.v) || AVATARS[heroFem() ? 1 : 0]; }
function avLook(a) { return typeof a.k === 'number' ? alienLook(PLANETS[a.k], a.v) : null; }
/* draw a choice: the hero rig, with an alien's head and body when it is one */
function drawAv(a, clip, t, x, y, h, st) {
  Puppet.draw(a.k === 'f' ? 'heroine' : 'hero', clip, t, x, y, h, { az: 90, el: 6, team: ME.c1, look: avLook(a), asIs: 1, num: 7, st, bat: typeof a.k === 'number' && gearOf(PLANETS[a.k]) ? gearOf(PLANETS[a.k]).bat.c : Save.d.bat ? BATS[Save.d.bat].c : null });
}

class AvatarPick {
  constructor(first) { menuBG(this); this.first = first; this.at = G.t; this.sel = avOf(Save.d.av); this.tab = this.sel.tab; this.selAt = G.t; this.st = {}; }
  back() { if (this.first) return false; G.go(() => new Menu()); }
  frame() {
    const H = G.H, t = G.t - this.at - .1, a = this.sel; drawMenuBG(this);
    if (!this.first && backBtn()) this.back();
    header('CHOOSE YOUR PLAYER');
    // the one you have picked, big
    const py = 150, ph = Math.min(400, H * .3); glass(36, py, 648, ph, 28);
    const u = E.back(clamp((G.t - this.selAt) / .4, 0, 1));
    sunburst(220, py + ph * .55, ph * .7, a.tm ? a.tm.col || '#9fe3ff' : '#ffd23f', .1, G.t * .3, 12);
    groundShadow(220, py + ph - 26, 60, .3);
    drawAv(a, 'nstand', G.t, 220, py + ph - 24, (ph - 60) * (.85 + .15 * u), this.st);
    T(a.n, 400, py + ph * .36, 34, '#fff', 'left', { max: 270 });
    T(a.d, 400, py + ph * .36 + 40, 16, a.tm ? a.tm.col || '#9fb0ff' : '#ffd23f', 'left', { it: false, w: 900, max: 270 });
    T(this.first ? 'YOUR WHOLE TEAM PLAYS AS THIS' : 'YOU CAN CHANGE IT ANY TIME', 400, py + ph * .36 + 74, 13, '#9fb0ff', 'left', { it: false, w: 800, max: 270 });
    // tabs
    const ty = py + ph + 48;
    AV_TABS.forEach((s, i) => { if (Btn(140 + i * 220, ty, 206, 58, s, { c: this.tab === i ? '#7dffd8' : '#3a4380', tc: this.tab === i ? '#141033' : '#fff', fs: 19, in: stag(t, i, .05, .25) })) this.tab = i; });
    // the choices
    const list = AVATARS.filter(q => q.tab === this.tab), cols = 4, rows = Math.ceil(list.length / cols), gy = ty + 46, by = H - 74;
    const cw = 150, ch = Math.min(this.tab ? 190 : 300, (by - 70 - gy) / rows - 10), big = !this.tab;
    list.forEach((q, i) => {
      const w = big ? 300 : cw, x = big ? 360 + (i - .5) * 316 : 360 + ((i % cols) - 1.5) * (cw + 12), y = gy + ch / 2 + (big ? 0 : Math.floor(i / cols) * (ch + 10)) + 8, uu = stag(t - .1, i, .03, .25), on = q === a;
      if (Tile(x, y, w, ch, '', null, { in: uu, accent: on ? '#5dff9b' : q.tm ? q.tm.col || '#cfd6ff' : '#ffd23f', r: 18 })) { this.sel = q; this.selAt = G.t; Sfx.click(); }
      if (uu <= 0) return;
      ctx.save(); ctx.globalAlpha = Math.min(1, uu * 1.8); ctx.beginPath(); rr(x - w / 2 + 4, y - ch / 2 + 4, w - 8, ch - 8, 15); ctx.clip();
      drawAv(q, 'nstand', G.t + i * .4, x, y + ch / 2 - (big ? 40 : 22), (ch - (big ? 64 : 34)) * .98);
      ctx.restore();
      T(big ? q.d : q.n, x, y + ch / 2 - (big ? 22 : 13), big ? 18 : 13, '#fff', 'center', { it: false, w: 900, max: w - 12 });
      if (on) { ctx.strokeStyle = '#5dff9b'; ctx.lineWidth = 4; rr(x - w / 2 - 3, y - ch / 2 - 3, w + 6, ch + 6, 20); ctx.stroke(); }
    });
    if (Btn(360, by, 460, 96, this.first ? "LET'S PLAY!" : 'PLAY AS THIS', { pulse: 1, fs: 38, in: stag(t - .3, 0, 0, .3) })) {
      Save.d.av = { k: a.k, v: a.v }; if (typeof a.k === 'string') Save.d.hero = a.k; else Save.d.hero = 'm'; teamApply();
      Save.save(); Sfx.star(); buzz(20); G.go(() => new Menu());
    }
  }
}

/* ---------------------------------------------------------------- the menus wear your world
   Pick a creature and every menu stands in its home ground (menuBG in ui.js), tinted its colours, and the home screen
   swaps the rainstorm for the world's own weather: bats over the castle, mist in the manor, balloons in Toyland,
   sparks in the Foundry, stars and shooting stars on the alien planets. */
function myWorld() { const a = Save.d.av; return a && typeof a.k === 'number' ? PLANETS[a.k] || null : null; }
function drawWorldAir(w, H) {
  const t = G.t, k = w.planet;
  if (k === 'castle') {
    const g = ctx.createRadialGradient(560, H * .14, 10, 560, H * .14, 160); g.addColorStop(0, 'rgba(255,60,60,.35)'); g.addColorStop(1, 'rgba(255,60,60,0)'); ctx.fillStyle = g; ctx.fillRect(380, 0, 340, H * .35);
    for (let i = 0; i < 9; i++) { const q = (t * (.05 + i * .008) + i * .137) % 1, x = -60 + q * 840, y = H * (.08 + (i % 5) * .05) + Math.sin(t * 2 + i) * 14, f = Math.sin(t * 14 + i * 2);
      ctx.fillStyle = 'rgba(10,4,14,.85)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 12, y - 10 * f, x - 22, y + 2); ctx.quadraticCurveTo(x - 10, y, x, y + 4); ctx.quadraticCurveTo(x + 10, y, x + 22, y + 2); ctx.quadraticCurveTo(x + 12, y - 10 * f, x, y); ctx.fill(); }
  } else if (k === 'manor') {
    for (let i = 0; i < 7; i++) { const x = ((t * (8 + i * 3) + i * 140) % 980) - 130, y = H * (.3 + (i % 4) * .14) + Math.sin(t * .5 + i) * 20;
      const g = ctx.createRadialGradient(x, y, 4, x, y, 150); g.addColorStop(0, 'rgba(190,255,225,.12)'); g.addColorStop(1, 'rgba(190,255,225,0)'); ctx.fillStyle = g; ctx.fillRect(x - 150, y - 150, 300, 300); }
  } else if (k === 'toyland') {
    const C = ['#ff7aa8', '#ffd23f', '#5dd6ff', '#7dffd8', '#b48cff'];
    for (let i = 0; i < 8; i++) { const q = (t * (.03 + (i % 3) * .01) + i * .131) % 1, x = 50 + ((i * 97) % 620) + Math.sin(t + i) * 16, y = H * (1.05 - q * 1.15);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y + 26); ctx.quadraticCurveTo(x + 6, y + 44, x, y + 62); ctx.stroke();
      ctx.fillStyle = C[i % C.length]; ctx.beginPath(); ctx.ellipse(x, y, 19, 24, 0, 0, TAU); ctx.fill(); circ(x - 6, y - 8, 5, 'rgba(255,255,255,.55)'); }
  } else if (k === 'foundry') {
    for (let i = 0; i < 26; i++) { const q = (t * (.18 + (i % 4) * .05) + i * .071) % 1, x = (i * 53) % 720 + Math.sin(t * 2 + i) * 20, y = H * (1 - q);
      ctx.globalAlpha = (1 - q) * .9; circ(x, y, 2.4, i % 3 ? '#ffb020' : '#ff6a1a'); } ctx.globalAlpha = 1;
  } else {                                                   // the alien planets: twinkling stars and the odd shooting star
    for (let i = 0; i < 40; i++) { const x = (i * 131) % 720, y = (i * 71) % (H * .4), a = .3 + .7 * Math.abs(Math.sin(t * (1 + i % 3) + i)); ctx.globalAlpha = a; circ(x, y, 1.6 + (i % 3) * .5, '#fff'); }
    const q = (t * .35) % 3; if (q < 1) { const x = 700 - q * 500, y = 60 + q * 180; ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#cfe8ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 90, y - 32); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
}
function hexRGB(h) { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16) || 0; return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255); }
