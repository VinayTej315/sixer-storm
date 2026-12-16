'use strict';
function wrap(s, x, y, maxW, size, col, lh) {
  ctx.font = `800 ${size}px ${FONT}`; const words = s.split(' '); let line = '', n = 0;
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { T(line, x, y + n * lh, size, col, 'left', { it: false, w: 800 }); n++; line = w; } else line = t; }
  if (line) T(line, x, y + n * lh, size, col, 'left', { it: false, w: 800 });
}
/* a glossy pill: dark glass, a gold rim lit from above, a soft sheen (the coin and ticket counters) */
function gloss(x, y, w, h, rim) {
  const r = h / 2; ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(x, y + 4, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(34,40,98,.95)'); g.addColorStop(1, 'rgba(8,10,36,.95)'); ctx.fillStyle = g; rr(x, y, w, h, r); ctx.fill();
  const b = ctx.createLinearGradient(0, y, 0, y + h); b.addColorStop(0, rim || '#ffe27a'); b.addColorStop(1, 'rgba(160,110,20,.5)'); ctx.strokeStyle = b; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.08)'; rr(x + 4, y + 3, w - 8, h * .42, r * .8); ctx.fill();
}
function coinPill(x, y) {
  gloss(x, y - 26, 190, 52); if (!ui3d('coin', x + 26, y - 2, 64)) coin(x + 28, y, 21);
  T('' + Save.d.coins, x + 114, y + 1, 26, '#fff', 'center', { it: false, max: 108, sh: 1 });
}
/* back: a round glossy button, a gold ring, a white chevron */
function backBtn() {
  const x = 64, y = 60, dn = Input.down && Math.hypot(Input.x - x, Input.y - y) < 42, s = dn ? .94 : 1;
  ctx.save(); ctx.translate(x, y + (dn ? 3 : 0)); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(0, 6, 38, 0, TAU); ctx.fill();
  const ring = ctx.createLinearGradient(0, -38, 0, 38); ring.addColorStop(0, '#fff2b0'); ring.addColorStop(.5, '#f2b83a'); ring.addColorStop(1, '#8c560c');
  ctx.fillStyle = ring; ctx.beginPath(); ctx.arc(0, 0, 38, 0, TAU); ctx.fill();
  const g = ctx.createLinearGradient(0, -32, 0, 32); g.addColorStop(0, '#a98bff'); g.addColorStop(1, '#4a2fc0'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 32, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(0, -14, 22, 12, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(20,10,60,.45)'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(7, -14); ctx.lineTo(-8, 2); ctx.lineTo(7, 18); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(7, -16); ctx.lineTo(-8, 0); ctx.lineTo(7, 16); ctx.stroke();
  ctx.restore();
  return Hot(x, y, 88, 84, 42);
}
function menuBG(s) {
  layout(); s.world = typeof myWorld === 'function' ? myWorld() : null; const w = s.world;            // your character's world (avatar.js)
  G.onResize = () => { layout(); s.bg = w ? buildPerspBG(w.tod || 'night', w) : buildPerspBG('night', TEAMS[7]); }; G.onResize(); Sfx.crowd(.025); Sfx.music('menu');
}
function drawMenuBG(s) {
  blit(s.bg); const g = ctx.createLinearGradient(0, 0, 0, G.H), w = s.world;
  if (w) { const c = hexRGB(w.c2); g.addColorStop(0, `rgba(${c},.45)`); g.addColorStop(1, `rgba(${c},.94)`); } else { g.addColorStop(0, 'rgba(10,12,48,.6)'); g.addColorStop(1, 'rgba(8,8,34,.93)'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, 720, G.H);
}
/* a sub-page's title: a dark band across the top with a gold edge, the title in gold with a dark outline and a glow,
   a sparkle running along it now and then (the home screen's logo look, carried onto every page) */
function header(title) {
  const g = ctx.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(4,6,26,.85)'); g.addColorStop(1, 'rgba(4,6,26,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 720, 128);
  const e = ctx.createLinearGradient(120, 0, 640, 0); e.addColorStop(0, 'rgba(255,210,63,0)'); e.addColorStop(.5, 'rgba(255,210,63,.75)'); e.addColorStop(1, 'rgba(255,210,63,0)');
  ctx.fillStyle = e; ctx.fillRect(120, 104, 520, 2);
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(380 + s * 262, 105); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-4, -4, 8, 8); ctx.restore(); }
  ctx.save(); ctx.font = `italic 900 46px ${FONT}`; let w = ctx.measureText(title).width; const fs = w > 420 ? 46 * 420 / w : 46; w = Math.min(w, 420);
  const tg = ctx.createLinearGradient(0, 62 - fs * .5, 0, 62 + fs * .5); tg.addColorStop(0, '#fffbe6'); tg.addColorStop(.45, '#ffe27a'); tg.addColorStop(1, '#f59e0b');
  ctx.shadowColor = 'rgba(255,190,40,.55)'; ctx.shadowBlur = 18; T(title, 380, 60, fs, tg, 'center', { st: '#1a1040', sw: 8 }); ctx.shadowBlur = 0;
  ctx.restore();
  const k = ((G.t * .45) % 2.2) / 1.6; if (k < 1) { ctx.save(); ctx.globalAlpha = Math.sin(k * Math.PI) * .7; sparkle(380 - w / 2 + k * w, 46, 9, '#fff', G.t * 4); ctx.restore(); }
  coinPill(516, 150);
}

/* how-to-play panel shared by tutorial + help. t = seconds since it opened. returns true on GOT IT */
function helpPanel(y, t) {
  if (t === undefined) t = 9;
  const up = clamp(t / .3, 0, 1);
  const rows = [
    ['SWIPE TO HIT', 'Swipe in the direction you want the ball to go.'],
    ['TIME IT', 'Swipe just as the ball reaches the bat. Perfect timing means full power.'],
    ['CHARGE THE STORM', 'Clean hits fill the Storm Bar. Storm Over: a perfect hit is a six, a good hit races for four.'],
    ['RUNNING', 'Your batters run by themselves: every run that is safe.'],
    ['FIND THE GAPS', 'The map shows the fielders. Hit the ball where they are not.']
  ];
  popAt(360, y + 400, .84 + .16 * E.back(up), up * 2, () => {
    panel(36, y, 648, 800, 34); popText('HOW TO PLAY', 360, y + 54, 46, '#ffd23f', t - .1, { sh: 1, gap: .025 });
    if (G.kb) T('KEYBOARD:  ARROWS / WASD = HIT     ESC = PAUSE', 360, y + 100, 15, '#9fd0ff', 'center', { it: false, w: 800 });
    rows.forEach((r, i) => {
      const u = E.out(stag(t - .22, i, .1, .34)); if (u <= 0) return;
      const ry = y + 114 + i * 112, ix = 112, iy = ry + 50;
      ctx.save(); ctx.globalAlpha = u; ctx.translate((1 - u) * 110, 0);
      ctx.fillStyle = 'rgba(255,255,255,.07)'; rr(60, ry, 600, 100, 22); ctx.fill();
      circ(ix, iy, 38 * E.back(u), '#2f6bff');
      ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      if (i === 0) { const o = (G.t * 1.5 % 1) * 30; ctx.beginPath(); ctx.moveTo(ix - 18, iy + 20); ctx.lineTo(ix + 16, iy - 16); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ix + 20, iy - 20); ctx.lineTo(ix + 2, iy - 18); ctx.lineTo(ix + 18, iy - 2); ctx.fill(); circ(ix - 20 + o, iy + 22 - o, 9, '#ffd23f'); }
      if (i === 1) { const q = G.t * 1.2 % 1; ctx.strokeStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(ix, iy, 14, 0, TAU); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ix, iy, 14 + (1 - q) * 24, 0, TAU); ctx.stroke(); }
      if (i === 2) stormIcon(ix, iy, .42 * (1 + Math.sin(G.t * 6) * .06), '#ffd23f');
      if (i === 3) { const o = Math.sin(G.t * 4) * 6; ctx.lineWidth = 5; for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(ix - 18 * sg, iy + sg * 9 + o * sg); ctx.lineTo(ix + 18 * sg, iy + sg * 9 + o * sg); ctx.lineTo(ix + 10 * sg, iy + sg * 2 + o * sg); ctx.stroke(); } }   // running both ways
      if (i === 4) { ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(ix, iy, 24, 30, 0, 0, TAU); ctx.stroke(); for (const d of [[-12, -14], [12, -4], [-8, 14], [10, 18]]) circ(ix + d[0], iy + d[1], 5, '#ff4d5e'); }
      T(r[0], 176, ry + 28, 26, '#fff', 'left'); wrap(r[1], 176, ry + 58, 470, 18, '#c3ccff', 23);
      ctx.restore();
    });
  });
  return Btn(360, y + 734, 360, 92, 'GOT IT!', { in: stag(t - .65, 0, 0, .3), pulse: 1 });
}

function tourCfg(i) { const s = STAGES[i]; return { mode: 'tour', stage: i, opp: TEAMS[i], overs: s.overs, wk: s.wk, target: s.target, d: s.d, tod: s.tod, title: `${CUPS[i / 3 | 0]}  ·  MATCH ${i % 3 + 1}` }; }
/* Galactic Tour: three planets, three chases on each against the home side (data.js PLANETS) */
function galCfg(i) { const s = GAL_STAGES[i], p = PLANETS[i / 3 | 0]; return { mode: 'galaxy', stage: i, opp: p, overs: s.overs, wk: s.wk, target: s.target, d: s.d, tod: p.tod || 'night', title: p.pn + '  ·  MATCH ' + (i % 3 + 1) }; }
function quickCfg(ov, dl, opp) { return { mode: 'quick', dl, opp: opp || pick(TEAMS), overs: ov, wk: ov >= 5 ? 4 : 3, target: Math.round(ov * [7, 9.5, 12][dl] + rand(-2, 3)), d: [.2, 1, 1.8][dl], tod: opp && opp.sp ? 'night' : pick(['day', 'dusk', 'night']), title: 'BATTING PRACTICE  ·  ' + ['EASY', 'MEDIUM', 'HARD'][dl] }; }   // targets: lofts are earned, so fewer sixes
function smashCfg() { return { mode: 'smash', opp: pick(TEAMS), overs: 0, wk: 7, target: 0, d: 0, tod: 'night', title: 'SUPER SMASH' }; }   // beat your best: 7 wickets
/* bowling: the rivals chase a total you defend */
function bowlCfg(ov, dl, opp) { return { mode: 'bowl', bowl: true, dl, view: Save.d.bview || 'bowler', opp: opp || pick(TEAMS), overs: ov, wk: ov >= 5 ? 4 : 3, target: Math.round(ov * [7, 10.5, 9.5][dl] + rand(-1, 2)), d: [.4, 1, 1.8][dl], tod: opp && opp.sp ? 'night' : pick(['day', 'dusk', 'night']), title: 'BOWLING PRACTICE  ·  ' + ['EASY', 'MEDIUM', 'HARD'][dl] }; }
/* LAST OVER: six balls, one target, and straight back in. Each win in a row makes the next chase a little bigger and
   the bowling a little better; a loss ends the streak. The storm meter starts half full. */
function lastCfg() {
  const st = Save.d.lastSt || 0, k = Math.min(st, 8);
  return { mode: 'last', opp: pick(TEAMS), overs: 1, wk: 2, target: Math.round(11 + k * 1.4 + rand(-1, 2)), d: Math.min(1.8, .5 + k * .16), tod: pick(['dusk', 'night']), sm0: .5,
    title: 'LAST OVER  ·  ' + (st ? 'STREAK ' + st : 'CHASE IT DOWN') };
}
function mkMatch(cfg) { return cfg.mode === 'first' ? new FirstMatch(cfg) : cfg.bowl ? new BowlMatch(cfg) : new Match(cfg); }

/* the logo: SIXER in heavy metallic gold with a bolt of lightning through the X (it flashes with the storm), and STORM
   on an electric-blue ribbon underneath. t: seconds since the screen opened; s: the scene (for the storm's flashes). */
function drawLogo(cx, ly, t, s) {
  const u1 = E.bounce(clamp(t / .62, 0, 1)), u2 = E.back(clamp((t - .25) / .45, 0, 1)), size = 108, y = ly - (1 - u1) * (ly + 160);
  const glow = ctx.createRadialGradient(cx, ly + 40, 20, cx, ly + 40, 320); glow.addColorStop(0, 'rgba(80,140,255,.3)'); glow.addColorStop(1, 'rgba(80,140,255,0)'); ctx.fillStyle = glow; ctx.fillRect(0, ly - 250, 720, 560);
  if (Art.img.ui3d && window.UI3D) {                        // the 3D logo (build/ui3d/icons.py): drops in, settles, a flash when the storm strikes
    const fl = s.bolt ? Math.max(0, 1 - (G.t - s.bolt.at) / .5) : 0, sc = (.7 + .3 * u1) * (1 + fl * .04);
    ctx.save(); ctx.translate(cx - 8, y + 78); ctx.scale(sc, sc); if (ui3d('logo', 0, 0, 350)) { ctx.restore(); return; } ctx.restore();
  }
  ctx.font = `italic 900 ${size}px ${FONT}`; const W = ctx.measureText('SIXER').width, x0 = cx - W / 2, xX = x0 + ctx.measureText('SI').width + ctx.measureText('X').width / 2;
  T('SIXER', cx + 4, y + 9, size, '#0b0826', 'center', { st: '#0b0826', sw: 24 });                    // a deep drop shadow
  const g = ctx.createLinearGradient(0, y - size * .48, 0, y + size * .42);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(.38, '#ffd84a'); g.addColorStop(.52, '#f59a12'); g.addColorStop(.7, '#ffc93a'); g.addColorStop(1, '#ffe98a');
  T('SIXER', cx, y, size, g, 'center', { st: '#3a1a00', sw: 9 });
  ctx.save(); ctx.globalAlpha = .45; ctx.beginPath(); ctx.rect(0, y - size * .5, 720, size * .22); ctx.clip(); T('SIXER', cx, y, size, '#ffffff', 'center'); ctx.restore();   // a bright band across the top
  const fl = s.bolt ? Math.max(0, 1 - (G.t - s.bolt.at) / .5) : 0, k = .8 + fl * .6;                     // the bolt through the X
  ctx.save(); ctx.translate(xX + 4, y - 4); ctx.rotate(.12); ctx.shadowColor = '#7fd0ff'; ctx.shadowBlur = 16 + fl * 30;
  ctx.fillStyle = `rgba(235,248,255,${.95})`; ctx.beginPath(); const P = [[10, -64], [-20, 2], [-2, 2], [-14, 60], [24, -10], [4, -10], [18, -64]];
  P.forEach(([a, b], i) => i ? ctx.lineTo(a * k * .9, b * k * .9) : ctx.moveTo(a * k * .9, b * k * .9)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2f6bff'; ctx.lineWidth = 3; ctx.shadowBlur = 0; ctx.stroke(); ctx.restore();
  if (u2 > 0) {                                                                                           // STORM on its ribbon
    const ry = ly + 86, rx = cx + (1 - u2) * 520, rw = 400, rh = 70;
    ctx.save(); ctx.globalAlpha = clamp((t - .25) / .15, 0, 1); ctx.translate(rx, ry); ctx.transform(1, 0, -.22, 1, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(-rw / 2 + 6, -rh / 2 + 8, rw, rh, 12); ctx.fill();
    const rg = ctx.createLinearGradient(0, -rh / 2, 0, rh / 2); rg.addColorStop(0, '#4f9bff'); rg.addColorStop(1, '#1d3fc8');
    ctx.fillStyle = rg; rr(-rw / 2, -rh / 2, rw, rh, 12); ctx.fill(); ctx.strokeStyle = '#a8d8ff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(-rw / 2 + 6, -rh / 2 + 5, rw - 12, rh * .36, 8); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.globalAlpha = clamp((t - .25) / .15, 0, 1);
    const letters = 'STORM', sp = 70; letters.split('').forEach((ch, i) => T(ch, rx - sp * 2 + i * sp, ry + 2, 58, '#ffffff', 'center', { st: '#10237a', sw: 8 }));
    ctx.restore();
  }
}

class Menu {
  /* A team-mate behind the hero, with a ball of her own (a girl beside the male hero; a boy beside the female one).
     In step with the hero's loop (u: his clip time): she tosses the ball up and catches it, twice; watches the lightning
     strike; then throws the ball high into the storm, claps, and picks up another. */
  drawMate(u, x, y, hk) {
    const rig = heroFem() ? 'player' : 'playerf', C = RIG[rig] && RIG[rig].clips; if (!C || hk < 30) return;
    const T0 = 3.45, rel = Math.max(1, C.throw.f.findIndex(f => !f[72])) / 30;           // rel: when the ball leaves her hand in the throw
    let clip = 'standb', ct = G.t, toss = -1;
    if (u >= T0 && u < T0 + C.throw.dur) { clip = 'throw'; ct = u - T0; }
    else if (u >= T0 + C.throw.dur && u < 4.7) { clip = 'cheer_clap'; ct = u - T0 - C.throw.dur; }
    else if (u >= 4.7) { clip = 'pickup'; ct = (u - 4.7) / .5 * C.pickup.dur; }
    else for (const t0 of [.25, 1.3]) if (u > t0 && u < t0 + .8) toss = (u - t0) / .8;
    groundShadow(x, y, hk * .2, .3);
    Puppet.ballAt = null;
    Puppet.draw(rig, clip, ct, x, y, hk, { az: 112, el: 8, team: ME.c1, asIs: 1, look: Save.d.av && typeof Save.d.av.k === 'number' ? myLook(1) : undefined, st: this.mateSt || (this.mateSt = {}), noBall: toss >= 0 });
    const r = Math.max(2, .033 * hk), bp = Puppet.ballAt;
    if (toss >= 0 && bp) drawBall(bp[0], bp[1] - hk * 1.7 * toss * (1 - toss), r, true);            // up, and back into her hand
    if (bp && clip !== 'pickup') this.mateBall = bp.slice();
    const fl = u - T0 - rel;                                                                        // thrown: up and away into the storm
    if (fl > 0 && fl < .8 && this.mateBall) { const k = fl / .8, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * (1 - k * k); drawBall(this.mateBall[0] - 330 * fl, this.mateBall[1] - 900 * fl + 420 * fl * fl, r * (1 - .45 * k), true); ctx.globalAlpha = a0; }
  }
  constructor() { menuBG(this); stormInit(this); this.help = false; this.defFocus = 2 + ['ms', 'spin', 'gift'].filter(k => First.open(k)).length; this.at = G.t; }   // focus: missions, spin, calendar, sound, music, then PLAY
  /* the modes that are open, in order, then (while the game is still opening up) the next one, locked */
  modes() {
    const cupNow = Save.d.cup, K = ['tour', 'cup', 'quick', 'chal', 'smash', 'multi'], nx = First.next;
    const all = [
      ['TOUR', 'TEAMS ON EARTH & IN SPACE', ico3('globe', icoGlobe, 78), '#5dd6ff', () => new TourHub(), !Save.d.galSeen],
      ['TOURNAMENTS', cupNow ? 'CUP IN PROGRESS' : 'WIN CUPS & BIG PRIZES', ico3('trophy', icoTrophy, 78), '#ffd23f', () => new CupScene()],
      ['QUICK MATCH', 'ONE FAST GAME', ico3('quick', icoBolt, 78), '#7dffd8', () => new Quick('full')],
      ['CHALLENGES', '★ ' + Object.values(Save.d.chal || {}).reduce((a, b) => a + b, 0) + '/' + CHAL.length * 3 + '  HIT THE TARGETS', ico3('target', icoTarget, 74), '#ff8fb0', () => new Challenges(), !Save.d.chalSeen],
      ['SUPER SMASH', 'NO LIMIT  ·  BEST ' + Save.d.best, ico3('flame', icoFlame, 80), '#ff6b5a', () => new Match(smashCfg())],
      ['2 PLAYERS', 'PLAY WITH A FRIEND', ico3('players', icoPlayers, 80), '#b48cff', () => new Multi(), !Save.d.mpSeen]];
    const L = all.filter((m, i) => First.open(K[i]));
    if (nx) L.push([nx.n, First.fresh ? 'PLAY YOUR FIRST MATCH' : 'OPENS AFTER 1 MORE MATCH', (x, y) => lockIcon(x, y, '#9fb0ff', 1.5), '#9fb0ff', null]);
    return L;
  }
  back() { if (this.prize) { this.prize = null; return; } if (this.dp) { if (!this.sp) this.dp = 0; return; } if (!this.help) return false; this.help = false; }
  frame(dt) {
    const H = G.H, t = G.t - this.at - .12; drawMenuBG(this); if (this.world) drawWorldAir(this.world, H); else drawStorm(this, H, dt);
    /* layout from the bottom up: the bar of extras, two rows of modes, the career card, then the hero under the logo */
    const navY = H - 50, g2 = navY - 104, modes = this.modes(), g1 = modes.length > 3 ? g2 - 102 : g2, playY = g1 - 112, ly = Math.max(118, H * .1);   /* bottom up: extras bar, two rows of mode cards, PLAY, the hero, the logo */   /* bottom up: extras bar, the row of modes, PLAY, the hero, the logo */
    drawLogo(360, ly, t, this);
    /* The hero plays the game's signature moment on a loop: bat on his shoulder, tosses the ball, then thrusts the bat to the
       sky and the storm strikes it. */
    const hy = playY - 76, hh = clamp(hy - (ly + 190), 170, 390), uh = E.back(clamp((t - .4) / .5, 0, 1));
    if (uh > 0) {
      const C = RIG.hero.clips.home, u = Math.max(0, t - .9) % C.dur, since = u - C.marks.strike, hx = 372, hp = hh * .9;
      const tip = this.tip || [hx - hp * .2, hy - hp * 1.25], tipX = tip[0], tipY = tip[1];   // where the bat's toe was last frame
      const flash = since > 0 && since < .5 ? 1 - since / .5 : 0;
      const ga = clamp((t - .4) / .4, 0, 1) * (.86 + Math.sin(G.t * 2.2) * .14 + flash * .8);
      const gl = ctx.createRadialGradient(360, hy - hh * .5, 10, 360, hy - hh * .5, hh * .95); gl.addColorStop(0, `rgba(255,210,63,${.34 * ga})`); gl.addColorStop(.5, `rgba(47,107,255,${.18 * ga})`); gl.addColorStop(1, 'rgba(47,107,255,0)');
      ctx.fillStyle = gl; ctx.fillRect(0, hy - hh * 1.5, 720, hh * 2);
      if (since > 0 && since < .6) {                            // the storm answers: a big fork of lightning strikes the raised bat
        const f = 1 - since / .6, fl = Math.floor(since * 26) % 3 === 1 ? .45 : 1;
        ctx.fillStyle = `rgba(200,228,255,${.42 * f * fl})`; ctx.fillRect(0, 0, 720, H);                 // the whole sky lights up
        const g = ctx.createRadialGradient(tipX, tipY, 4, tipX, tipY, 220 * (1.2 - f * .2)); g.addColorStop(0, `rgba(255,255,255,${.9 * f})`); g.addColorStop(.25, `rgba(150,210,255,${.55 * f})`); g.addColorStop(1, 'rgba(80,140,255,0)');
        ctx.fillStyle = g; ctx.fillRect(tipX - 260, tipY - 260, 520, 520);                                // a burst of light at the bat
        ctx.save(); ctx.globalAlpha = f * fl; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        const bolt = (x0, y0, x1, y1, w, sd, n) => { const P = [[x0, y0]]; for (let i = 1; i < n; i++) { const k = i / n; P.push([lerp(x0, x1, k) + Math.sin(i * sd + this.at * 3) * 30, lerp(y0, y1, k)]); } P.push([x1, y1]);
          for (const [lw, col, blur] of [[w * 3.2, 'rgba(120,190,255,.35)', 40], [w * 1.6, 'rgba(190,230,255,.8)', 24], [w * .7, '#ffffff', 0]]) { ctx.shadowColor = '#7fd0ff'; ctx.shadowBlur = blur; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); } };
        bolt(tipX + 140, -20, tipX, tipY, 6, 2.3, 9); bolt(tipX + 80, tipY * .38, tipX + 250, tipY * .8, 3, 4.1, 5); bolt(tipX - 20, tipY * .5, tipX - 180, tipY * .9, 3, 5.7, 5); bolt(tipX + 30, tipY * .2, tipX - 90, tipY * .35, 2.4, 3.3, 4);
        ctx.restore();
      }
      if (t > .9) for (let i = 0; i < 5; i++) {                // slow sparkles drifting around him
        const q = (G.t * .35 + i * .2) % 1, an = i * 1.9 + 1; sparkle(360 + Math.cos(an) * hh * (.42 + q * .22), hy - hh * .5 + Math.sin(an) * hh * .42 - q * 30, 9 * Math.sin(q * Math.PI), i % 2 ? '#ffffff' : '#ffe36b', G.t + i);
      }
      groundShadow(hx + 6, hy - 2, hh * .3 * uh, .35);
      ctx.save(); ctx.globalAlpha = clamp((t - .4) / .14, 0, 1);
      const sw = this.swapAt ? clamp((G.t - this.swapAt) / .42, 0, 1) : 1, pop = sw < 1 ? 1 - .22 * Math.sin(sw * Math.PI) * (1 - sw) : 1;   // switching player: a squash and a pop
      const hk = hp * (.45 + .55 * uh) * pop, toss = u > C.marks.toss && u < C.marks.catch;      // the ball goes up from the free hand and drops back into it
      Puppet.tip = null; const M = C.marks, ex = u < M.toss ? undefined : u < M.catch ? 0 : u < M.strike - .35 ? 2 : u < M.strike + .9 ? 3 : u < M.strike + 2 ? 4 : u < C.dur - .5 ? 2 : undefined;   // his face follows the moment: focus on the toss, a grin, a roar into the strike, a laugh, then a smile
      Puppet.draw('hero', 'home', u, hx, hy, hk, { az: 80, el: 8, bat: myBatC(), st: this, noBall: toss, mirror: !!Save.d.lefty, fem: heroFem(), look: myLook(0), sx: 2 - pop, expr: ex, ballK: -.06 });
      if (myGear()) batGlow(myGear().bat.glow);
      if (sw < 1) { const g = ctx.createRadialGradient(hx, hy - hh * .5, 8, hx, hy - hh * .5, hh * .8); g.addColorStop(0, `rgba(255,255,255,${.75 * (1 - sw)})`); g.addColorStop(1, 'rgba(160,210,255,0)'); ctx.fillStyle = g; ctx.fillRect(hx - hh, hy - hh * 1.4, hh * 2, hh * 1.6); }
      if (toss && Puppet.ballAt) { const k = (u - C.marks.toss) / (C.marks.catch - C.marks.toss); drawBall(Puppet.ballAt[0], Puppet.ballAt[1] - hk * .42 * 4 * k * (1 - k), Math.max(2, .031 * hk), true); }
      if (Puppet.tip && since > -.05 && since < 1.1) this.tip = Puppet.tip;   // the strike and its sparks follow the bat
      ctx.restore();
      if (since > 0 && since < 1.1) {                           // the charged bat throws off sparks
        const k = since / 1.1;
        for (let i = 0; i < 9; i++) { const an = i / 9 * TAU + this.at, d = 20 + E.out(k) * (90 + (i % 3) * 30); sparkle(tipX + Math.cos(an) * d, tipY + Math.sin(an) * d * .8 + k * k * 60, 13 * (1 - k) + 1, i % 2 ? '#ffffff' : '#ffe36b', since * 6 + i); }
      }
    }
    // top bar: coins, missions, sound
    ctx.globalAlpha = clamp(t / .3, 0, 1); coinPill(24, 52); ctx.globalAlpha = 1;
    const done = STAGES.findIndex((q, i) => !Save.d.stars[i]), nxt = done < 0 ? 12 : done + 1;
    const ts = Object.values(Save.d.stars).reduce((a, b) => a + b, 0), bin = i => stag(t - .62, i, .06, .32);
    if (!this.dpAuto && t > 1.4 && !this.help && !this.dp && First.open('gift') && !First.due && !Daily.check().got) { this.dpAuto = 1; this.dp = 'gift'; this.dpAt = G.t; G.focus = 0; }   // today's reward pops up once
    if (this.dp) { drawDaily(this, H); return; }
    if (First.due && t > .5) { First.panel(this, H); return; }      // something new has opened (start.js)
    if (this.help) {
      const th = G.t - this.helpAt; ctx.fillStyle = `rgba(6,8,30,${.82 * clamp(th / .25, 0, 1)})`; ctx.fillRect(0, 0, 720, H);
      const hy = Math.max(150, H * .16);                         // batting page, then the bowling page
      if (this.helpPg ? bowlHelpPanel(hy, th) : helpPanel(hy, th)) { if (this.helpPg) this.help = false; else { this.helpPg = 1; this.helpAt = G.t; G.focus = 1; } }
      ctx.globalAlpha = clamp((th - .5) / .3, 0, 1); T((this.helpPg ? 2 : 1) + ' / 2', 360, hy - 28, 18, '#9fb0ff', 'center', { it: false, w: 800 }); ctx.globalAlpha = 1;
      return;
    }
    const oMs = First.open('ms'), oSp = First.open('spin'), oGi = First.open('gift'), cl = oMs && Daily.claimable();
    if (oMs && Tile(584, 52, 64, 64, '', (x, y) => missionIcon(x, y), { in: stag(t, 0, 0, .3), r: 32 })) { this.dp = 'ms'; this.dpAt = G.t; G.focus = 0; }
    // the login calendar and the lucky spin (daily.js), a red dot when something is waiting
    const lr = oGi && Login.ready(), sf = oSp && Spin.free();
    if (oSp && Tile(356, 52, 64, 64, '', (x, y) => { if (!ui3d('wheel', x, y + 2, 62)) stormIcon(x, y, .3, '#ffd23f'); }, { in: stag(t, 4, 0, .3), r: 32, iy: 0 })) { this.dp = 'spin'; this.dpAt = G.t; G.focus = 0; }
    const sh = oMs ? 0 : 76;                                // before the missions open, the icons close up the gap
    if (oGi && Tile(432 + sh, 52, 64, 64, '', (x, y) => { if (!ui3d('calendar', x, y + 2, 58)) missionIcon(x, y); }, { in: stag(t, 3, 0, .3), r: 32, iy: 0 })) { this.dp = 'gift'; this.dpAt = G.t; G.focus = 0; }
    if (t > .4) { const sc = 1 + Math.sin(G.t * 6) * .08; if (sf) { circ(382, 28, 13 * sc, '#ff4d5e'); T('' + sf, 382, 29, 15, '#fff', 'center', { it: false }); } if (lr) { circ(458 + sh, 28, 13 * sc, '#ff4d5e'); T('!', 458 + sh, 29, 16, '#fff', 'center', { it: false }); } }
    if (cl && t > .4) { const sc = 1 + Math.sin(G.t * 6) * .08; circ(610, 28, 13 * sc, '#ff4d5e'); T('' + cl, 610, 29, 15, '#fff', 'center', { it: false }); }
    if (Tile(660, 52, 64, 64, '', (x, y, c) => icoSound(x, y, '#ffffff', .9, !!Save.d.sound), { in: stag(t, 1, 0, .3), r: 32 })) { Save.d.sound ^= 1; Save.save(); Sfx.mute(!Save.d.sound); }
    if (Tile(508 + sh, 52, 64, 64, '', (x, y, c) => icoMusic(x, y - 1, '#ffffff', .9, Save.d.music !== 0), { in: stag(t, 2, 0, .3), r: 32 })) { Save.d.music = Save.d.music === 0 ? 1 : 0; Save.save(); Sfx.music(); }
    // PLAY: the career, one big gold button
    const cu = bin(0), car = First.open('career'), C = car ? careerData() : null;
    const tn = STAGES.findIndex((q, i) => !Save.d.stars[i]), sub = !car ? (First.fresh ? 'YOUR FIRST CHASE  ·  6 BALLS' : 'WORLD TOUR  ·  MATCH ' + (tn < 0 ? 12 : tn + 1) + '  ·  ' + TEAMS[tn < 0 ? 11 : tn].n) : C.done ? 'SEASON ' + C.s + ' COMPLETE  ·  START THE NEXT' : C.r >= 5 ? 'CAREER  ·  SEASON ' + C.s + '  ·  THE FINAL' : 'CAREER  ·  SEASON ' + C.s + '  ·  ROUND ' + (C.r + 1) + ' OF 5';
    if (Btn(360, playY, 600, 112, 'PLAY', { sub, fs: 52, sfs: 16, in: cu, pulse: 1, r: 34 })) G.go(() => car ? new Career() : First.fresh ? new FirstMatch(firstCfg()) : new Match(tourCfg(tn < 0 ? 11 : tn)));
    if (car && !Save.d.careerSeen && cu > .7) newDot(632, playY - 54);
    // the modes: six clear cards, each says what it is
    modes.forEach((m, i) => {
      const N = modes.length, top = N > 3 ? Math.ceil(N / 2) : N, r2 = i >= top, nr = r2 ? N - top : top;       // one row of up to three, or two
      const x = 360 + ((r2 ? i - top : i) - (nr - 1) / 2) * 236, y = r2 ? g2 : g1, u = bin(1 + i), lock = !m[4];
      if (Tile(x, y, 226, 92, '', null, { in: u, accent: lock ? null : m[3], r: 22 })) { if (lock) { Sfx.miss(); this.nudge = G.t; } else G.go(m[4]); }
      if (u <= 0) return;
      ctx.save(); ctx.globalAlpha = Math.min(1, u * 1.8) * (lock ? .75 : 1); if (lock && G.t - (this.nudge || -9) < .4) ctx.translate(Math.sin((G.t - this.nudge) * 45) * 6 * (1 - (G.t - this.nudge) / .4), 0);   // still locked: a little shake
      m[2](x - 76, y, m[3], 1);
      T(m[0], x - 44, y - 14, 19, '#fff', 'left', { max: 150 });
      T(m[1], x - 44, y + 17, 11, m[3], 'left', { it: false, w: 900, max: 150 });
      ctx.restore();
      if (m[5] && u > .7) newDot(x + 100, y - 38);
    });
    // the extras: a slim bar
    const nu = bin(7);
    if (nu > 0 && First.open('help')) { ctx.save(); ctx.globalAlpha = Math.min(1, nu * 1.8); ctx.fillStyle = 'rgba(6,9,30,.82)'; rr(18, navY - 38, 684, 76, 38); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); }
    [['CARDS', ico3('cards', icoCards, 74), () => new CardsScene()], ['BATS', ico3('bat', icoBat, 78), () => new Shop()], ['SQUAD', ico3('squad', icoHelmet, 74), () => new Squad()], ['RECORDS', ico3('records', icoChart, 74), () => new RecordsScene()], ['HOW TO PLAY', ico3('help', icoHelp, 70), null]].filter((m, i) => First.open(['cards', 'bats', 'squad', 'records', 'help'][i])).forEach((m, i, A) => {
      if (Tile(360 + (i - (A.length - 1) / 2) * 136, navY, 130, 70, m[0], m[1], { flat: 1, accent: '#cfd6ff', in: nu, iy: -10, ly: 20, fs: 13, is: .72 })) {
        if (m[2]) G.go(m[2]); else { this.help = true; this.helpAt = G.t; this.helpPg = 0; G.focus = 1; }
      }
    });
    // CHOOSE YOUR PLAYER: boy, girl, aliens, ghosts, teddies, robots (avatar.js)
    const hy2 = playY - 76, hh2 = clamp(hy2 - (ly + 190), 170, 390), sy = hy2 - hh2 * .46;
    if (Tile(84, sy, 92, 92, '', (x, y, c) => icoSwap(x, 0, c, 1), { in: stag(t - .9, 0, 0, .3) * First.open('av'), r: 46, accent: '#ffd23f' })) G.go(() => new AvatarPick());
    if (First.open('av')) {
    if (!Save.d.av && t > 1.2) newDot(118, sy - 42);
    if (t > 1.1) { ctx.globalAlpha = clamp((t - 1.1) / .3, 0, 1); T('CHOOSE YOUR', 84, sy + 64, 13, '#fff', 'center', { it: false, w: 900 }); T('PLAYER', 84, sy + 83, 13, '#9fb0ff', 'center', { it: false, w: 800 }); ctx.globalAlpha = 1; }
    }
    if (First.open('daily')) {
    // the DAILY STORM: today's challenge, the same for everyone (storm.js), opposite the switch
    const ds = dsPeek(Daily.key(new Date())), du = stag(t - .95, 0, 0, .3);
    if (Tile(636, sy, 92, 92, '', (x, y) => { if (!ds.tries) { const q = (G.t * 1.2) % 1; ctx.strokeStyle = `rgba(127,208,255,${.7 * (1 - q)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, 0, 40 + q * 14, 0, TAU); ctx.stroke(); } stormIcon(x, 0, .4, '#ffd23f'); }, { in: du, r: 46, accent: '#7fd0ff' })) G.go(() => new DailyMatch(dailyCfg(dailyDef())));
    if (t > 1.1) { ctx.globalAlpha = clamp((t - 1.1) / .3, 0, 1); T('DAILY', 636, sy + 64, 15, '#fff', 'center', { it: false, w: 900 }); for (let i = 0; i < 3; i++) star(618 + i * 18, sy + 84, 7.5, i < ds.got ? '#ffd23f' : 'rgba(255,255,255,.25)'); ctx.globalAlpha = 1; }
    if (!ds.tries && t > 1.2) newDot(670, sy - 42);
    }
    if (G.kb && t > 1) T('ARROW KEYS = MOVE     ENTER = SELECT     ESC = BACK', 360, H - 8, 13, '#9fd0ff', 'center', { it: false, w: 800 });
  }
}

/* TOUR: both tours in one place, the World Tour (Earth's teams) and the Galactic Tour (the alien planets) */
class TourHub {
  constructor() { menuBG(this); this.defFocus = 1; this.at = G.t; }
  back() { G.go(() => new Menu()); }
  frame() {
    const H = G.H, t = G.t - this.at - .1; drawMenuBG(this); if (backBtn()) this.back(); header('TOUR');
    const ws = Object.values(Save.d.stars).reduce((a, b) => a + b, 0), gs = Object.values(Save.d.gal || {}).reduce((a, b) => a + b, 0);
    const h = Math.min(330, (H - 260) / 3 - 20), y1 = 200 + h / 2, y2 = y1 + h + 30, y3 = y2 + h + 30, cu = Cup.get();
    const card = (y, i, name, sub, stars, ico, col, make, isNew) => {
      if (Tile(360, y, 620, h, '', null, { in: stag(t, i, .08, .3), accent: col, r: 30 })) G.go(make);
      const u = clamp(stag(t, i, .08, .3) * 1.8, 0, 1); if (u <= 0) return;
      ctx.save(); ctx.globalAlpha = u; ico(360, y - h * .16, col, 3);
      T(name, 360, y + h * .14, 44, '#fff', 'center', { max: 560 }); T(sub, 360, y + h * .27, 17, '#9fb0ff', 'center', { it: false, w: 800, max: 560 });
      T('★ ' + stars, 360, y + h * .38, 20, '#ffd23f', 'center', { it: false, w: 900 }); ctx.restore();
      if (isNew && u > .7) newDot(610, y - h / 2 + 30);
    };
    card(y1, 0, 'WORLD TOUR', "12 MATCHES AGAINST EARTH'S TEAMS", ws + ' / 36', ico3('globe', icoGlobe, 44), '#5dd6ff', () => new Tour(), false);
    card(y2, 1, 'GALACTIC TOUR', GAL_STAGES.length + ' MATCHES ON ' + PLANETS.length + ' WORLDS', gs + ' / ' + GAL_STAGES.length * 3, ico3('planet', icoPlanet, 44), '#7dffd8', () => new GalacticTour(), !Save.d.galSeen);
    if (First.open('cup')) card(y3, 2, 'TOURNAMENTS', (Object.keys(CUPS_DEF).length - 1) + ' CUPS IN 4 TIERS  ·  A NEW WEEKLY CUP', cu && !cu.done ? Cup.def(cu).n + ' UNDER WAY' : (Save.d.cupWins || 0) + ' CUPS WON', ico3('trophy', icoTrophy, 44), '#ffd23f', () => new CupScene(), !Save.d.cupSeen);
  }
}
class Tour {
  constructor() { menuBG(this); let n = 0; while (n < 11 && Save.d.stars[n] > 0) n++; this.defFocus = 1 + n; this.at = G.t; }
  back() { G.go(() => new TourHub()); }
  frame() {
    const H = G.H, t = G.t - this.at - .1; drawMenuBG(this); if (backBtn()) this.back(); header('WORLD TOUR');
    const top = 196, rh = Math.min(300, (H - top - 30) / 4);
    for (let i = 0; i < 12; i++) {
      const r = i / 3 | 0, col = i % 3, x = 130 + col * 230, y = top + r * rh + rh / 2 + 14, s = STAGES[i], st = Save.d.stars[i] || 0, open = unlockAll() || i === 0 || Save.d.stars[i - 1] > 0, w = 212, h = rh - 44;
      const u = stag(t, i, .04, .32);                         // cards deal out one after another
      if (col === 0) { ctx.globalAlpha = u; T(CUPS[r], 28, top + r * rh + 12, 20, '#ffd23f', 'left'); ctx.globalAlpha = 1; }
      if (u <= 0) { if (open) G.bi++; continue; }
      popAt(x, y, .6 + .4 * E.back(u), u * 2, () => {
        panel(x - w / 2, y - h / 2, w, h, 22, open ? '#2a3580' : '#1c2040', open ? '#161d55' : '#131632', st ? 'rgba(255,210,63,.7)' : 'rgba(255,255,255,.14)');
        if (open && !st) { ctx.strokeStyle = `rgba(255,210,63,${.55 + Math.sin(G.t * 5) * .35})`; ctx.lineWidth = 5; rr(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 25); ctx.stroke(); }   // the next match to play glows
        const a0 = ctx.globalAlpha; if (!open) ctx.globalAlpha = a0 * .4;
        badge(x - 58, y - h / 2 + 46, 30, TEAMS[i]);
        T(s.overs + ' OV', x + 30, y - h / 2 + 40, 40, '#fff'); T(s.wk + ' WICKETS', x + 30, y - h / 2 + 76, 16, '#9fb0ff', 'center', { it: false, w: 800 });
        T(TEAMS[i].n, x, y - h / 2 + 108, 16, '#fff', 'center', { max: w - 20 });
        for (let k = 0; k < 3; k++) { const su = k < st ? E.back(stag(t - .35 - i * .04, k, .08, .3)) : 1; star(x - 44 + k * 44, y + h / 2 - 34, 19 * su, k < st ? '#ffd23f' : 'rgba(255,255,255,.14)', k < st ? '#a06a00' : null); }
        ctx.globalAlpha = a0;
        if (!open) { const ly = y + h / 2 - 34; ctx.fillStyle = '#1c2040'; rr(x - 70, ly - 26, 140, 52, 10); ctx.fill(); ctx.fillStyle = '#cfd6ff'; rr(x - 15, ly - 6, 30, 24, 6); ctx.fill(); ctx.strokeStyle = '#cfd6ff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, ly - 8, 9, Math.PI, 0); ctx.stroke(); }
        else if (u < .7) G.bi++;
        else if (Hot(x, y, w, h - 10, 22)) G.go(() => new Toss(newTourFull(i)));      // a full match: toss, then bat and bowl
      });
    }
  }
}

/* GALACTIC TOUR: a planet to a row. On the left the home side (their alien in front of the planet, its name, the team);
   on the right its three matches, each opening when the one before is won. */
class GalacticTour {
  /* One world at a time (2026-12-10, the user: "open one at a time on screen"): its home ground and its players up top,
     its three matches below; arrows (or a swipe) to the next world. pg: which world (PLANETS index). */
  constructor(pg) {
    menuBG(this); let n = 0; while (n < GAL_STAGES.length - 1 && Save.d.gal[n] > 0) n++;
    this.pg = clamp(pg === undefined ? (Save.d.galW === undefined ? Math.min(PLANETS.length - 1, Math.floor(n / 3)) : Save.d.galW) : pg, 0, PLANETS.length - 1);
    this.defFocus = 1; this.at = G.t; this.swAt = -9; this.dir = 1; if (!Save.d.galSeen) { Save.d.galSeen = 1; Save.save(); }
  }
  back() { G.go(() => new TourHub()); }
  turn(d) { const n = clamp(this.pg + d, 0, PLANETS.length - 1); if (n === this.pg) return; this.pg = n; this.dir = d; this.swAt = G.t; Save.d.galW = n; Sfx.click(); }
  frame() {
    const H = G.H, t = G.t - this.at - .1, p = PLANETS[this.pg], r = this.pg, gal = Save.d.gal; drawMenuBG(this); if (backBtn()) this.back(); header('GALACTIC TOUR');
    const sw = Input.swipe; if (sw && Math.abs(sw.dx) > Math.abs(sw.dy) * 1.4 && Math.abs(sw.dx) > 50) { this.turn(sw.dx < 0 ? 1 : -1); Input.swipe = null; }
    const su = E.out(clamp((G.t - this.swAt) / .35, 0, 1)), slide = (1 - su) * this.dir * 260, fa = Math.min(1, su * 1.5);
    // the world: its home ground, its name, four of its players
    const sx = 36, sy = 150, sw2 = 648, sh = Math.min(560, H * .44), im = Art.img['pl_' + p.planet];
    ctx.save(); ctx.globalAlpha = fa; ctx.translate(slide, 0);
    ctx.save(); rr(sx, sy, sw2, sh, 28); ctx.clip();
    if (im) { const k = Math.max(sw2 / im.width, sh / im.height) * 1.05; ctx.drawImage(im, 360 - im.width * k / 2, sy + sh * .52 - im.height * k * .42, im.width * k, im.height * k); }
    else { ctx.fillStyle = p.c2; ctx.fillRect(sx, sy, sw2, sh); }
    const g = ctx.createLinearGradient(0, sy, 0, sy + sh); g.addColorStop(0, 'rgba(6,8,30,.55)'); g.addColorStop(.3, 'rgba(6,8,30,0)'); g.addColorStop(.75, 'rgba(6,8,30,0)'); g.addColorStop(1, 'rgba(6,8,30,.8)');
    ctx.fillStyle = g; ctx.fillRect(sx, sy, sw2, sh);
    for (let v = 0; v < 4; v++) {                                  // four of the side, front on, each moving its own way
      const x = 360 + (v - 1.5) * 150, y = sy + sh - 36 - (v === 1 || v === 2 ? 10 : 0);
      groundShadow(x, y, 46, .35);
      Puppet.draw('player', v % 2 ? 'stand' : 'cheer', G.t * .9 + v * .7, x, y, sh * .42, { az: 90, el: 8, team: p.c1, look: alienLook(p, v), asIs: 1 });
    }
    ctx.restore();
    ctx.strokeStyle = p.col; ctx.lineWidth = 3; rr(sx, sy, sw2, sh, 28); ctx.stroke();
    T(p.pn, 360, sy + 44, 36, '#fff', 'center', { st: '#141033', sw: 5, max: 600 });
    T(p.n, 360, sy + 80, 17, p.col, 'center', { it: false, w: 900, max: 600 });
    ctx.restore();
    // arrows and dots
    if (r > 0 && Btn(64, sy + sh / 2, 76, 96, '<', { c: 'rgba(20,26,70,.9)', tc: '#fff', fs: 40, r: 24 })) this.turn(-1);
    if (r < PLANETS.length - 1 && Btn(656, sy + sh / 2, 76, 96, '>', { c: 'rgba(20,26,70,.9)', tc: '#fff', fs: 40, r: 24, pulse: 1 })) this.turn(1);
    const dy = sy + sh + 26;
    PLANETS.forEach((q, i) => circ(360 + (i - (PLANETS.length - 1) / 2) * 26, dy, i === r ? 8 : 5, i === r ? q.col : 'rgba(255,255,255,.3)'));
    T('WORLD ' + (r + 1) + ' OF ' + PLANETS.length, 360, dy + 26, 13, '#9fb0ff', 'center', { it: false, w: 800 });
    // its three matches
    const top = dy + 60, h = Math.min(250, H - top - 30), w = 200;
    for (let c = 0; c < 3; c++) {
      const i = r * 3 + c, s = GAL_STAGES[i], st = gal[i] || 0, open = unlockAll() || i === 0 || gal[i - 1] > 0 || (p.world && c === 0), x = 360 + (c - 1) * 216, y = top + h / 2;
      const uc = Math.min(stag(t - .1, c, .06, .32), su); if (uc <= 0) { if (open) G.bi++; continue; }
      popAt(x, y, .6 + .4 * E.back(uc), uc * 2, () => {
        panel(x - w / 2, y - h / 2, w, h, 20, open ? '#2a3580' : '#1c2040', open ? '#161d55' : '#131632', st ? 'rgba(255,210,63,.7)' : 'rgba(255,255,255,.14)');
        if (open && !st) { ctx.strokeStyle = `rgba(125,255,216,${.55 + Math.sin(G.t * 5) * .35})`; ctx.lineWidth = 5; rr(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 23); ctx.stroke(); }   // the next match glows
        const a0 = ctx.globalAlpha; if (!open) ctx.globalAlpha = a0 * .4;
        T('MATCH ' + (c + 1), x, y - h / 2 + 28, 17, p.col, 'center', { it: false, w: 900 });
        T('' + s.target, x, y - h * .1, 52, '#fff', 'center'); T('RUNS TO WIN', x, y + h * .08, 13, '#9fb0ff', 'center', { it: false, w: 800 });
        T(s.overs + ' OVERS  ·  ' + s.wk + ' WICKETS', x, y + h * .2, 13, '#c3ccff', 'center', { it: false, w: 800, max: w - 16 });
        for (let k = 0; k < 3; k++) star(x - 40 + k * 40, y + h / 2 - 30, 15, k < st ? '#ffd23f' : 'rgba(255,255,255,.14)', k < st ? '#a06a00' : null);
        ctx.globalAlpha = a0;
        if (!open) { const ly = y + h / 2 - 30; ctx.fillStyle = '#1c2040'; rr(x - 50, ly - 22, 100, 44, 10); ctx.fill(); ctx.fillStyle = '#cfd6ff'; rr(x - 13, ly - 5, 26, 20, 5); ctx.fill(); ctx.strokeStyle = '#cfd6ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, ly - 7, 8, Math.PI, 0); ctx.stroke(); }
        else if (uc < .7) G.bi++;
        else if (Hot(x, y, w, h - 10, 20)) { Save.d.galW = r; G.go(() => new Match(galCfg(i))); }
      });
    }
  }
}

/* Match setup. kind 'full': QUICK MATCH, both innings (toss next). 'bat' / 'bowl': practice, one innings. */
class Quick {
  constructor(kind) { menuBG(this); this.kind = kind === true ? 'bowl' : kind || 'full'; this.ov = 0; this.tl = 0; this.dl = 0; this.op = Save.d.qOpp || 0; this.defFocus = 9; this.at = G.t; }
  back() { G.go(() => new Menu()); }
  frame() {
    const H = G.H, k = this.kind, b = k === 'bowl', y = H * .17, t = G.t - this.at - .1, up = clamp(t / .32, 0, 1), r = [56, 130, 226, 300, 396, 482, 760];   // row positions
    drawMenuBG(this); if (backBtn()) this.back(); header(k === 'full' ? 'QUICK MATCH' : b ? 'BOWLING PRACTICE' : 'BATTING PRACTICE');
    const sub = k === 'full' ? 'YOU BAT AND BOWL  ·  SKIP AN INNINGS IF YOU LIKE' : b ? 'THEY CHASE YOUR TOTAL  ·  YOU BOWL EVERY BALL' : 'YOU BAT  ·  CHASE THE TARGET';
    ctx.globalAlpha = up; T(sub, 360, Math.max(y - 44, 196), 19, b ? '#5dff9b' : '#9fd0ff', 'center', { it: false, w: 800, max: 640 }); ctx.globalAlpha = 1;
    popAt(360, y + 300, .84 + .16 * E.back(up), up * 2, () => {
      panel(50, y, 620, 670, 34);
      if (!(k === 'full' && this.ov === 3)) T(k === 'full' ? 'OVERS EACH' : 'OVERS', 360, y + r[0], 28, '#9fb0ff'); T('DIFFICULTY', 360, y + r[2], 28, '#9fb0ff'); T('OPPONENT', 360, y + r[4], 28, '#9fb0ff');
    });
    const sv = k === 'full' && Test.saved();                          // a Test left half way: carry on with it
    if (sv && Btn(360, Math.min(H - 44, y + r[6] + 108), 460, 64, 'RESUME TEST  ·  ' + sv.opp.n, { c: '#19c37d', tc: '#fff', fs: 22, sub: 'DAY ' + (Test.clock(sv, 0).day + 1) + '  ·  INNINGS ' + (sv.sc.length + 1) + ' OF 4', sfs: 12, nokb: 1 })) { G.go(() => mkTest(sv, sv.sc.length + 1)); return; }
    // who you play: a team from Earth (picked at random) or one of the Galactic Tour's alien sides, in their own stadium
    [null, ...PLANETS].forEach((p, i) => {
      const x = 138 + (i % 4) * 148, yy = y + r[5] + (i >> 2) * 122, sel = this.op === i;
      if (Btn(x, yy, 136, 112, '', { c: sel ? (p ? p.c1 : '#5dd6ff') : '#4a5296', in: stag(t - .45, i, .06, .28), pulse: sel })) { this.op = i; Save.d.qOpp = i; }
      if (stag(t - .45, i, .06, .28) > .6) {
        if (p) alienHead(p.sp, x, yy - 14, 62); else icoGlobe(x, yy - 14, sel ? '#1b1440' : '#fff', .95);
        T(p ? p.n.split(' ')[0] : 'EARTH', x, yy + 36, 15, sel ? '#1b1440' : '#fff', 'center', { it: false, w: 900, max: 124 });
      }
    });
    const full = k === 'full', test = full && this.ov === 3;
    if (full) {                                              // the fourth choice: a three-day Test match, short or long
      if (Btn(576, y + r[1], 146, 92, 'TEST', { c: test ? '#ffc21a' : '#4a5296', tc: test ? '#1b1440' : '#fff', fs: 34, sub: '3 DAYS', sfs: 14, in: stag(t - .15, 3, .06, .28), pulse: test })) this.ov = 3;
      if (test) ['3 OVERS AN INNINGS', '6 OVERS AN INNINGS'].forEach((s, i) => { if (Btn(226 + i * 268, y + r[0] + 2, 256, 50, s, { c: this.tl === i ? '#5dd6ff' : '#39427e', tc: this.tl === i ? '#1b1440' : '#fff', fs: 17 })) this.tl = i; });
    }
    [2, 3, 5].forEach((o, i) => { if (Btn(full ? 144 + i * 144 : 180 + i * 180, y + r[1], full ? 130 : 160, 92, '' + o, { c: this.ov === i ? '#ffc21a' : '#4a5296', tc: this.ov === i ? '#1b1440' : '#fff', fs: 50, in: stag(t - .15, i, .06, .28), pulse: this.ov === i })) this.ov = i; });
    ['EASY', 'MEDIUM', 'HARD'].forEach((o, i) => { if (Btn(180 + i * 180, y + r[3], 166, 92, o, { c: this.dl === i ? ['#2fd67b', '#ffc21a', '#ff5d6e'][i] : '#4a5296', tc: this.dl === i ? '#1b1440' : '#fff', fs: 28, in: stag(t - .33, i, .06, .28), pulse: this.dl === i })) this.dl = i; });
    if (Btn(360, y + r[6], 460, 120, k === 'full' ? 'TOSS' : b ? 'BOWL' : 'PLAY', { fs: 58, in: stag(t - .55, 0, 0, .32), pulse: 1 })) {
      if (test) { const dl = this.dl, tl = this.tl, op = this.op ? PLANETS[this.op - 1] : null; G.go(() => new Toss(newTest(tl, dl, op))); return; }
      const ov = [2, 3, 5][this.ov], dl = this.dl, op = this.op ? PLANETS[this.op - 1] : null;
      G.go(() => k === 'full' ? new Toss(newFull(ov, dl, op)) : mkMatch(b ? bowlCfg(ov, dl, op) : quickCfg(ov, dl, op)));
    }
  }
}

class Shop {
  constructor() { menuBG(this); this.at = G.t; this.fl = { i: -1, at: -9 }; }
  back() { G.go(() => new Menu()); }
  frame() {
    const H = G.H, t = G.t - this.at - .1; drawMenuBG(this); if (backBtn()) this.back(); header('BATS');
    if (Btn(196, 150, 300, 54, Save.d.lefty ? 'LEFT-HANDED' : 'RIGHT-HANDED', { c: Save.d.lefty ? '#19c37d' : '#3d8bff', tc: '#fff', fs: 22, sub: 'TAP TO SWITCH', sfs: 11 })) { Save.d.lefty = Save.d.lefty ? 0 : 1; Save.save(); Sfx.click(); }   // which way you bat
    const top = 200, rh = Math.min(200, (H - top - 20) / 5);
    BATS.forEach((b, i) => {
      const y = top + i * rh, h = rh - 18, own = Save.d.bats.includes(i), eq = Save.d.bat === i, u = E.out(stag(t, i, .07, .36));
      if (u <= 0) { if (!eq) G.bi++; return; }
      ctx.save(); ctx.translate((1 - u) * 420, 0); ctx.globalAlpha = u;                     // cards slide in from the right
      panel(30, y, 660, h, 24, eq ? '#33419a' : '#232c63', eq ? '#1b2466' : '#141a40', eq ? '#ffd23f' : 'rgba(255,255,255,.14)');
      const fu = clamp((G.t - this.fl.at) / .5, 0, 1), fl = this.fl.i === i && fu < 1;
      if (fl) { ctx.fillStyle = `rgba(255,255,255,${.5 * (1 - fu)})`; rr(30, y, 660, h, 24); ctx.fill(); }   // flash on equip / purchase
      const bf = ART.cast.frames.bat, bb = bf.box, bk = h * .96 / bb[3] * (fl ? 1 + Math.sin(fu * Math.PI) * .18 : 1);
      ctx.save(); ctx.translate(92, y + h / 2); ctx.rotate(.42 + (eq ? Math.sin(G.t * 3) * .09 : 0) + (fl ? (1 - E.out(fu)) * TAU : 0));
      ctx.drawImage(Art.bat(i ? b.c : null), 0, 0, bf.w, bf.h, -(bb[0] + bb[2] / 2) * bk, -(bb[1] + bb[3] / 2) * bk, bf.w * bk, bf.h * bk); ctx.restore();
      T(b.n, 160, y + h * .24, 28, '#fff', 'left', { max: 300 });
      [['POWER', b.pow / .16], ['TIMING', b.tim / .18]].forEach((st, k) => {
        const by = y + h * .5 + k * h * .24, bu = E.out(stag(t - .25 - i * .07, k, .1, .45)); T(st[0], 160, by, 15, '#9fb0ff', 'left', { it: false, w: 800 });
        ctx.fillStyle = 'rgba(255,255,255,.12)'; rr(236, by - 8, 200, 16, 8); ctx.fill(); ctx.fillStyle = k ? '#5dff9b' : '#ff8a2a'; rr(236, by - 8, Math.max(16, 200 * (.25 + .75 * st[1]) * bu), 16, 8); ctx.fill();   // stat bars fill up
      });
      if (eq) T('EQUIPPED', 572, y + h / 2, 24 * (1 + Math.sin(G.t * 4) * .03), '#ffd23f');
      else if (own) { if (Btn(572, y + h / 2 - 4, 190, 76, 'EQUIP', { c: '#3d8bff', tc: '#fff', fs: 28 })) { Save.d.bat = i; Save.save(); this.fl = { i, at: G.t }; } }
      else if (Btn(572, y + h / 2 - 4, 190, 76, '' + b.cost, { dx: 18, fs: 30, dis: Save.d.coins < b.cost, icon: (x, yy) => coin(x - 62, yy, 19) })) { Save.d.coins -= b.cost; Save.d.bats.push(i); Save.d.bat = i; Save.save(); Sfx.coin(); this.fl = { i, at: G.t }; }
      ctx.restore();
    });
  }
}

/* the result screen's batter and bowler: the winner runs through his celebrations, the loser through his dejection, each held a moment */
function resultClip(rig, win, t, seed) {
  const E2 = EMOTES[rig === 'hero' ? 'hero' : 'player'], L = win ? ['victory'].concat(E2.cheer) : E2.sad, C = RIG[rig].clips;
  let i = seed % L.length;
  for (let n = 0; n < 60; n++) {
    const c = C[L[i]], d = c ? Math.max(1.8, c.dur + .5) : 1.8;
    if (t < d) return [L[i], c && c.loop ? t : Math.min(t, c ? c.dur : t)];
    t -= d; i = (i + 1) % L.length;
  }
  return [L[i], 0];
}
class ResultScene {
  constructor(m) {
    const c = m.cfg; this.m = m; this.c = c; this.t = 0; this.won = m.won; this.stars = 0; this.sn = 0;
    let coins = m.runs + m.st.f * 2 + m.st.s * 4 + m.st.p;
    if (c.mode === 'bowl') { coins = m.wk * 8 + m.st.dot * 2 + m.st.maid * 10 + (m.won ? 30 + c.dl * 25 : 0); Save.d.wkts += m.wk; }
    else if ((c.mode === 'tour' || c.mode === 'galaxy') && m.won) {
      const left = m.total - m.balls, S = c.mode === 'galaxy' ? Save.d.gal : Save.d.stars; this.stars = 1 + (m.wk <= 1 ? 1 : 0) + (left >= Math.ceil(m.total * .15) ? 1 : 0);
      coins += c.mode === 'galaxy' ? 60 + c.stage * 15 : 40 + c.stage * 12; if (this.stars > (S[c.stage] || 0)) S[c.stage] = this.stars;
    } else if (c.mode === 'quick' && m.won) coins += 30 + c.dl * 25;
    else if (c.mode === 'cup') { if (m.won) coins += 40; Cup.played(m); }
    else if (c.mode === 'last') { Save.d.lastSt = m.won ? (Save.d.lastSt || 0) + 1 : 0; if (m.won) coins += 15 + Math.min(Save.d.lastSt, 10) * 5; if (Save.d.lastSt > (Save.d.lastBest || 0)) Save.d.lastBest = Save.d.lastSt; }
    else if (c.mode === 'smash') { this.newBest = m.runs > Save.d.best; if (this.newBest) Save.d.best = m.runs; coins += Math.floor(m.runs / 2); }
    if (!m.bowling) Records.innings(m.runs, m.balls, m.batCard(), { smash: 'SUPER SMASH', tour: 'WORLD TOUR', galaxy: 'GALACTIC TOUR', quick: 'PRACTICE', cup: 'TOURNAMENT' }[c.mode] || 'MATCH');
    if (m.won) { Save.d.wins++; if (Daily.on(m)) Daily.add('win'); } if (!m.bowling) { Save.d.sixes += m.st.s; Save.d.tut2 = 1; }
    coins += m.pBonus || 0;                                       // perfect-streak bonus (match.js)
    if (m.cardCoins) coins = Math.round(coins * (1 + m.cardCoins));
    this.rew = (typeof Cards !== 'undefined') ? Cards.reward(m) : null;            // cards.js: a pack (and a ticket) for a win
    this.fame = Fame.add(Fame.forMatch(m.won, m.bowling ? 0 : m.runs, m.bowling ? 0 : m.st.s, m.bowling ? m.wk : 0), 1);   // cup.js
    this.coins = coins; Save.d.coins += coins; Save.save(); G.onResize = null; Sfx.crowd(.03);
  }
  back() { G.go(() => new Menu()); }
  frame(dt) {
    this.t += dt; const m = this.m, c = this.c, H = G.H, y = H * .13, t = this.t, good = this.won || this.newBest;
    blit(m.bgP); ctx.fillStyle = 'rgba(8,8,34,.84)'; ctx.fillRect(0, 0, 720, H);
    const smash = c.mode === 'smash', title = smash ? (this.newBest ? 'NEW BEST!' : 'GAME OVER') : this.won ? 'VICTORY!' : 'DEFEAT';
    // title slams down, then the panel rises under it
    const ut = clamp(t / .28, 0, 1), jx = t > .28 && t < .52 ? Math.sin(t * 90) * 7 * (1 - (t - .28) / .24) : 0;
    if (good && t > .28) sunburst(360, y + 40, 460, '#ffd23f', .1 * clamp((t - .28) / .4, 0, 1), G.t * .35, 14);
    ctx.globalAlpha = ut; T(title, 360 + jx, y + 40, 96 * lerp(3.2, 1, E.out(ut)), good ? '#ffd23f' : '#ff5d6e', 'center', { st: '#fff', sw: 5 }); ctx.globalAlpha = 1;
    const up = E.out(clamp((t - .2) / .38, 0, 1));
    ctx.save(); ctx.translate(0, (1 - up) * 80); ctx.globalAlpha = up;
    panel(50, y + 120, 620, 640, 34);
    badge(150, y + 200, 46, ME); badge(570, y + 200, 46, c.opp);
    T(Math.round(m.runs * E.out(clamp((t - .35) / .55, 0, 1))) + '/' + m.wk, 360, y + 190, 74, '#fff', 'center', { sh: 1 });
    T((m.bowling ? c.opp.n + ' MADE   ·   ' : '') + 'OVERS ' + Math.floor(m.balls / 6) + '.' + m.balls % 6 + (c.target ? '   ·   TARGET ' + c.target : ''), 360, y + 248, 20, '#9fb0ff', 'center', { it: false, w: 800, max: 560 });
    if (c.mode === 'tour' || c.mode === 'galaxy') for (let k = 0; k < 3; k++) {
      const on = k < this.stars, at = .6 + k * .35, u = clamp((t - at) / .3, 0, 1), sx = 240 + k * 120, sy = y + 340 - (k === 1 ? 14 : 0);
      if (on && t >= at && this.sn <= k) { this.sn = k + 1; Sfx.star(); }
      star(sx, sy, 46, 'rgba(255,255,255,.12)');
      if (on && u > 0) {
        if (u < 1) for (let q = 0; q < 8; q++) { const an = q / 8 * TAU; sparkle(sx + Math.cos(an) * (30 + u * 62), sy + Math.sin(an) * (30 + u * 62), 12 * (1 - u), q % 2 ? '#fff' : '#ffe36b', t * 6); }   // burst as each star lands
        ctx.save(); ctx.translate(sx, sy); ctx.rotate((1 - E.out(u)) * -1.2); star(0, 0, 46 * E.elastic(u), '#ffd23f', '#a06a00'); ctx.restore();
      }
    } else if (this.rew && this.rew.bet) {                    // a card bet: the pot is yours, or your card is gone
      const bt = this.rew.bet, a = CARD_BY[bt.mine], b = CARD_BY[bt.theirs], ub = E.back(clamp((t - .5) / .35, 0, 1));
      if (ub > 0) popAt(360, y + 335, ub, 1, () => T(bt.won ? 'YOU WON ' + b.n + '\u2019S CARD!' : 'YOU LOST ' + a.n + '\u2019S CARD', 360, y + 335, 30, bt.won ? '#5dff9b' : '#ff5d6e', 'center', { max: 560, sh: 1 }));
    } else T(smash ? 'BEST  ' + Save.d.best : c.title, 360, y + 335, 30, '#ffd23f', 'center', { max: 560 });
    const rows = m.bowling ? [['WICKETS', m.wk], ['DOT BALLS', m.st.dot], ['BOUNDARIES CONCEDED', m.st.f + m.st.s]] : [['FOURS', m.st.f], ['SIXES', m.st.s], ['PERFECT HITS', m.st.p]];
    rows.forEach((r, i) => {                                  // stat rows slide in and count up
      const ry = y + 430 + i * 56, ur = E.out(stag(t - .75, i, .11, .32)); if (ur <= 0) return;
      ctx.save(); ctx.globalAlpha = up * ur; ctx.translate((1 - ur) * -90, 0);
      ctx.fillStyle = 'rgba(255,255,255,.06)'; rr(100, ry - 24, 520, 48, 14); ctx.fill(); T(r[0], 124, ry, 22, '#c3ccff', 'left', { it: false, w: 800 });
      T('' + Math.round(r[1] * E.out(stag(t - .85, i, .11, .5))), 596, ry, 28, '#fff', 'right'); ctx.restore();
    });
    const cu = Math.round(this.coins * E.out(clamp((t - .6) / 1, 0, 1))), uc = E.back(clamp((t - .55) / .3, 0, 1)), spin = t < 1.6 ? Math.abs(Math.cos(t * 9)) : 1;
    if (t > .6 && t < 1.6 && Math.floor(t * 14) !== Math.floor((t - dt) * 14)) Sfx.tick();
    if (uc > 0) popAt(360, y + 660, uc, 1, () => {
      ctx.fillStyle = 'rgba(255,210,63,.14)'; rr(190, y + 618, 340, 84, 26); ctx.fill();
      ctx.save(); ctx.translate(250, y + 660); ctx.scale(Math.max(.12, spin), 1); coin(0, 0, 30); ctx.restore();   // coin spins while the total counts up
      T('+' + cu, 390, y + 662, 48 * (t > 1.6 && t < 1.85 ? 1 + Math.sin((t - 1.6) / .25 * Math.PI) * .16 : 1), '#ffd23f', 'center', { sh: 1 });
    });
    if (t > 1.7) {                                             // what else came in: fame, and a pack (and a ticket) for a win
      ctx.globalAlpha = up * clamp((t - 1.7) / .3, 0, 1); const parts = First.open('cup') ? ['+' + this.fame + ' FAME'] : [];
      if (this.rew && this.rew.bet) parts.push(this.rew.bet.won ? '+2 CARDS' : '-1 CARD');
      else if (this.rew && First.open('cards')) parts.push('+' + this.rew.pack + ' CARD PACK' + (this.rew.tix ? '  ·  +' + this.rew.tix + ' TICKET' : ''));
      ctx.font = `900 18px ${FONT}`; const tx = parts.join('  ·  '), tw = Math.min(400, ctx.measureText(tx).width); if (First.open('cup')) ui3d('medal', 318 - tw / 2 - 20, y + 727, 32);
      T(tx, 324, y + 728, 18, '#7dffd8', 'center', { it: false, w: 900, max: 400 }); ctx.globalAlpha = 1;
    }
    ctx.restore();
    {                                                         // the batter and the bowler of this match: the winner celebrates, the loser hangs his head (2026-12-15)
      const bw = m.bowling, me = bw ? m.bowlF || {} : m.bt[m.si] || {}, them = bw ? m.bt[m.si] || {} : m.bowlF || {};
      const cast = [                                          // you on the left, your rival on the right
        { x: 94, rig: bw ? 'player' : 'hero', p: me, win: good, team: bw ? ME.c1 : m.bc, bat: !bw && Save.d.bat ? BATS[Save.d.bat].c : null, at: .3 },
        { x: 626, rig: bw ? 'hero' : 'player', p: them, win: !good && !smash, team: c.opp.c1, bat: null, at: .45 }];
      if (smash) cast.pop();
      for (const q of cast) {
        const u = E.back(clamp((t - q.at) / .38, 0, 1)); if (u <= 0) continue;
        const cl = resultClip(q.rig, q.win, Math.max(0, t - q.at - .4), q.p.e || 0), hop = q.win ? Math.abs(Math.sin(t * 4.2)) * 10 * clamp((t - q.at - .4) / .4, 0, 1) : 0;
        const bx = q.x, byy = y + 774;
        if (q.win && t > q.at + .4) for (let k = 0; k < 5; k++) { const an = t * 1.6 + k * TAU / 5, rr2 = 70 + Math.sin(t * 3 + k) * 10; sparkle(bx + Math.cos(an) * rr2, byy - 100 + Math.sin(an) * rr2 * .7, 9, k % 2 ? '#fff' : '#ffe36b', t * 5 + k); }
        groundShadow(bx + 4, byy - 2, 52 * u * (1 - hop / 40), .3);
        Puppet.draw(q.rig, cl[0], cl[1], bx, byy - hop, 172 * u, { az: q.x < 360 ? 100 : 80, el: 6, team: q.team, look: q.p.look, fem: q.rig === 'hero' && !!q.p.fem, mirror: q.rig === 'hero' ? !!q.p.lh : !!q.p.mirror, bat: q.bat });
      }
    }
    const by = Math.min(H - 150, y + 850), bin = i => stag(t - 1.15, i, .09, .32);
    const gx = c.mode === 'galaxy', nx = gx ? galCfg : tourCfg;
    if (c.mode === 'first') {                                // the first chase: on to what it opened, or another go
      if (Btn(360, by, 520, 110, 'CONTINUE', { in: bin(0), pulse: 1 })) this.back();
      if (!this.won && Btn(360, by + 112, 300, 80, 'TRY AGAIN', { c: '#3d8bff', tc: '#fff', fs: 28, in: bin(1) })) { Save.d.ff.n = Math.min(Save.d.ff.n, 0); Save.save(); G.go(() => new FirstMatch(firstCfg())); }
    } else if (c.mode === 'bet') {                                  // a card bet: another, or your collection
      if (Btn(360, by, 520, 110, 'BET AGAIN', { in: bin(0), pulse: 1 })) G.go(() => Cards.owned().length ? new CardBet() : new CardsScene());
      if (Btn(222, by + 112, 244, 80, 'MY CARDS', { c: '#3d8bff', tc: '#fff', fs: 28, in: bin(1) })) G.go(() => new CardsScene(0, 2));
      if (Btn(498, by + 112, 244, 80, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(2) })) this.back();
    } else if (c.mode === 'cup') {                                  // a tournament: back to its table
      if (Btn(360, by, 520, 110, 'CONTINUE', { in: bin(0), pulse: 1 })) G.go(() => new CupScene());
      if (Btn(360, by + 112, 300, 80, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(1) })) this.back();
    } else if ((c.mode === 'tour' || gx) && this.won && c.stage < (gx ? GAL_STAGES.length : 12) - 1) {
      if (Btn(360, by, 520, 110, 'NEXT MATCH', { in: bin(0), pulse: 1 })) G.go(() => new Match(nx(c.stage + 1)));
      if (Btn(222, by + 112, 244, 80, 'REPLAY', { c: '#3d8bff', tc: '#fff', fs: 28, in: bin(1) })) G.go(() => new Match(nx(c.stage)));
      if (Btn(498, by + 112, 244, 80, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(2) })) this.back();
    } else {
      if (Btn(360, by, 520, 110, c.mode === 'last' && this.won ? 'NEXT CHASE' : this.won ? 'PLAY AGAIN' : 'TRY AGAIN', { in: bin(0), pulse: 1 })) G.go(() => mkMatch(c.mode === 'last' ? lastCfg() : c.mode === 'tour' ? tourCfg(c.stage) : gx ? galCfg(c.stage) : c.mode === 'quick' ? quickCfg(c.overs, c.dl) : c.mode === 'bowl' ? bowlCfg(c.overs, c.dl) : smashCfg()));
      if (Btn(360, by + 112, 300, 80, 'HOME', { c: '#8a6bff', tc: '#fff', fs: 28, in: bin(1) })) this.back();
    }
  }
}

/* boot: show a loading screen while the art atlases load */
(function boot() {
  if (!innerWidth || !innerHeight) return setTimeout(boot, 50);
  resize(); layout();
  G.scene = {
    frame() {
      const H = G.H; ctx.fillStyle = '#0b1030'; ctx.fillRect(0, 0, 720, H);
      T('SIXER', 350, H * .4, 110, '#ffd23f', 'center', { st: '#1a1040', sw: 18 }); T('STORM', 372, H * .4 + 90, 92, '#ffffff', 'center', { st: '#2f6bff', sw: 16 });
      ctx.fillStyle = 'rgba(255,255,255,.14)'; rr(210, H * .58, 300, 14, 7); ctx.fill();
      ctx.fillStyle = '#ffd23f'; rr(210, H * .58, 300 * Math.max(.04, Art.n / Math.max(1, Art.total)), 14, 7); ctx.fill();
      T(Art.failed ? 'COULD NOT LOAD ' + Art.failed : 'LOADING', 360, H * .58 + 44, 22, Art.failed ? '#ff8f8f' : '#9fd0ff', 'center', { it: false, w: 800 });
    }
  };
  Art.load(() => G.go(() => First.fresh ? new FirstMatch(firstCfg()) : new Menu()));
  requestAnimationFrame(loop);
})();
