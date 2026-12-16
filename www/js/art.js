'use strict';
/* Art bible integration (art/Sixer_Storm_Art_Bible.pdf).
   Atlases are baked by tools/bake_art.py into www/assets and described by assets/atlas.js (window.ART):
     hero   - batting frames, 512 cells, pivot (0.5, 0.9)                       [SS1]
     props  - bat / ball / stumps, 512 cells                                    [SS2]
     cast   - turnaround views of hero, bowler, fielder + umpire, 256 cells
     kit    - shading + mask of the magenta kit, laid over cast to recolour rivals per team
   Character animation is done in code on top of those renders: every figure is posed each frame
   (squash, stretch, lean, hop) from a named animation, and the hero blends between his frames. */
const Art = {
  img: {}, n: 0, total: 0, ready: false, failed: null, _tint: [], _bat: {}, _hero: null,
  load(done) {
    const A = window.ART, list = { hero: A.hero.img, hkit: A.hero.kit, props: A.props.img, cast: A.cast.img, kit: A.cast.kit, day: A.stadium.day, dusk: A.stadium.dusk, night: A.stadium.night };
    for (const n of ['bat3d', 'bat3df', 'bat3dv', 'bat3dvf']) { const D = window[n.toUpperCase()]; if (D) for (let p = 0; p < D.pages; p++) { list[n + '_' + p] = n + '_' + p + '.webp'; list[n + '_' + p + '_m'] = n + '_' + p + '_m.webp'; } }   // the 3D batter's frames (bat3d.js)
    for (const r in window.RIG) for (const k of ['img', 'kit', 'skin', 'hair']) list['rig_' + r + (k === 'img' ? '' : '_' + k)] = RIG[r][k];   // cut-out rig parts and their recolour masks (puppet.js)     // cut-out rig parts (see puppet.js)
    if (window.ALIENS) list.aliens = ALIENS.img;
    if (window.FANS) { list.fans = FANS.img; list.toycity = TOYCITY.img; for (const k of ['day', 'dusk', 'night']) list['toy_' + k] = 'toy_' + k + '.jpg'; }   // the guests (fans.js) and Toy City (render.js)
    if (window.CHEER) { list.cheer = CHEER.img; list.cheer_kit = CHEER.kit; }        // the cheer girls' and boys' heads (cheer.js)
    if (window.UI3D) list.ui3d = UI3D.img;                                         // the 3D logo, icons and badges (modes.js ui3d)                                   // the Galactic Tour's alien heads (puppet.js)
    for (const p of PLANETS) list['pl_' + p.planet] = 'planet_' + p.planet + '.jpg';   // and their home stadiums (render.js)
    this.total = Object.keys(list).length;
    for (const k in list) {
      const im = new Image();
      im.onload = () => { if (++this.n === this.total) { this.ready = true; this.mips(); done(); } };
      im.onerror = () => { this.failed = list[k]; };
      im.src = 'assets/' + list[k]; this.img[k] = im;
    }
    for (const k of ['day', 'dusk', 'night']) { TOD[k].g1 = A.stadium.grass[k][0]; TOD[k].g2 = A.stadium.grass[k][1]; }
  },
  /* small copies of the ball so it stays crisp when drawn a few pixels wide */
  mips() {
    const mk = (img, fr) => { const c = document.createElement('canvas'); c.width = c.height = 96; const b = fr.box; c.getContext('2d').drawImage(img, fr.x + b[0], fr.y + b[1], b[2], b[3], 0, 0, 96, 96); return c; };
    this.ballRed = mk(this.img.props, ART.props.frames.ball_red);
    this.ballWhite = mk(this.img.cast, ART.cast.frames.ball_white);
  },
  /* the white ball in a world's colour, kept for reuse */
  ballTint(col) {
    const T = this.tints || (this.tints = {}); if (T[col]) return T[col];
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
    x.drawImage(this.ballWhite, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, 96, 96);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(this.ballWhite, 0, 0); return (T[col] = c);
  },
  /* Recolour: team colour, modulated by the kit's shading with 'hard-light', kept only where the kit mask is,
     then the untouched render underneath. No pixel reads, so it also works from file:// on Android. */
  _recolour(color, sx, sy, w, h, base, kit) {
    base = base || this.img.cast; kit = kit || this.img.kit;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'hard-light'; x.drawImage(kit, sx, sy, w, h, 0, 0, w, h);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(kit, sx, sy, w, h, 0, 0, w, h);
    x.globalCompositeOperation = 'destination-over'; x.drawImage(base, sx, sy, w, h, 0, 0, w, h);
    return c;
  },
  /* the whole cast atlas with the kits converted to one team colour. A bowling match shows two teams
     at once (your fielders, their batters), so the last three colours are kept. */
  team(color) {
    let e = this._tint.find(q => q.c === color);
    if (!e) { e = { c: color, img: this._recolour(color, 0, 0, this.img.cast.width, this.img.cast.height) }; this._tint.unshift(e); this._tint.length = Math.min(3, this._tint.length); }
    return e.img;
  },
  /* the hero batting frames in another team's kit: he plays the rival batter in bowling matches */
  heroTeam(color) {
    if (!color) return this.img.hero;
    if (!this._hero || this._hero.c !== color) this._hero = { c: color, img: this._recolour(color, 0, 0, this.img.hero.width, this.img.hero.height, this.img.hero, this.img.hkit) };
    return this._hero.img;
  },
  /* shop bat: the Willow Classic render with its blade recoloured (null = as rendered) */
  bat(color) {
    const fr = ART.cast.frames.bat, key = color || 'x';
    if (!this._bat[key]) {
      if (color) this._bat[key] = this._recolour(color, fr.x, fr.y, fr.w, fr.h);
      else { const c = document.createElement('canvas'); c.width = fr.w; c.height = fr.h; c.getContext('2d').drawImage(this.img.cast, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h); this._bat[key] = c; }
    }
    return this._bat[key];
  }
};

/* Draw a frame so its content stands hpx tall with the centre of its base at (x, y).
   o: flip, rot, sx / sy (squash and stretch about the feet), alpha */
function spr(img, fr, x, y, hpx, o) {
  o = o || {}; const b = fr.box, k = hpx / b[3];
  ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot);
  ctx.scale((o.flip ? -k : k) * (o.sx || 1), k * (o.sy || 1));
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  ctx.drawImage(img, fr.x, fr.y, fr.w, fr.h, -(b[0] + b[2] / 2), -(b[1] + b[3]), fr.w, fr.h);
  ctx.restore();
}
function groundShadow(x, y, w, a) { ctx.fillStyle = `rgba(0,0,0,${a || .24})`; ctx.beginPath(); ctx.ellipse(x, y, w, w * .27, 0, 0, TAU); ctx.fill(); }

/* ---------- props ---------- */
const STUMP_H = .98;   // drawn height in metres (chibi scale; the bowled check still uses the real .71 m)
function drawStumps(z, br) {
  const s = P.s(z), x = P.x(0, z), y = P.y(0, z), fr = ART.props.frames.stumps, b = fr.box, hpx = STUMP_H * s, k = hpx / b[3], img = Art.img.props;
  if (!br) { spr(img, fr, x, y, hpx); return; }
  const sw = b[2] / 3, top = b[1] + b[3] * .11, sh = b[3] * .89;       // three stumps without the bails
  for (let i = -1; i <= 1; i++) {
    ctx.save(); ctx.translate(x + i * sw * k, y);
    ctx.rotate((i * Math.min(.55, br * 2.4) + (i === 0 ? Math.min(.28, br * 1.1) : 0)) * (1 + Math.sin(br * 22) * .12 * Math.exp(-br * 5)));   // they rattle as they fall
    ctx.drawImage(img, fr.x + b[0] + (i + 1) * sw, fr.y + top, sw, sh, -sw * k / 2, -sh * k, sw * k, sh * k);
    ctx.restore();
  }
}
function drawBall(x, y, r, red, still) {
  const s = G.scene, g = s && s.ballG !== undefined ? s.ballG : (myGear() || {}).ball;   // a world's ball (data.js GEAR)
  ctx.save(); ctx.translate(x, y);
  if (g && g.glow) { const k = 2.8 + Math.sin(G.t * 9) * .3, gl = ctx.createRadialGradient(0, 0, r * .4, 0, 0, r * k); gl.addColorStop(0, g.glow + 'cc'); gl.addColorStop(1, g.glow + '00');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gl; ctx.fillRect(-r * k, -r * k, r * k * 2, r * k * 2); ctx.globalCompositeOperation = 'source-over'; }
  if (!still) ctx.rotate(G.t * 9);   // still: held in a hand
  ctx.drawImage(g ? Art.ballTint(g.c) : red ? Art.ballRed : Art.ballWhite, -r, -r, r * 2, r * 2);
  ctx.restore();
}
/* a glow along the bat, grip to toe, for the world bats that have one (Puppet.grip / Puppet.tip: set by the last draw) */
function batGlow(col, a = 1) {
  const p = Puppet.grip, q = Puppet.tip; if (!col || !p || !q) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; const pu = .85 + Math.sin(G.t * 6) * .15;
  for (const [w, al] of [[26, .12], [14, .22], [6, .45]]) { ctx.globalAlpha = al * a * pu; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
  ctx.restore();
}

/* ---------- character animation ----------
   Pose for a named animation at time t (seconds since it began). ph is a per-figure phase so a crowd of
   figures never moves in step. Returns lift y (fraction of height), lean r, squash sx / sy. */
function figPose(a, t, ph, dir) {
  const p = { y: 0, r: 0, sx: 1, sy: 1 }, br = Math.sin(G.t * 2.6 + ph), bell = u => Math.sin(Math.PI * clamp(u, 0, 1));
  switch (a) {
    case 'run': {                                           // t is the stride phase
      const s = Math.sin(t), c = Math.abs(Math.cos(t));
      p.y = c * .05; p.r = s * .09 + (dir || 0) * .07; p.sy = 1 + (c - .5) * .05; p.sx = 1 - (c - .5) * .035; break;
    }
    case 'walk': { const s = Math.sin(t), c = Math.abs(Math.cos(t)); p.y = c * .028; p.r = s * .05; break; }
    case 'ready':                                           // fielders walking in, on their toes
      p.y = Math.abs(Math.sin(G.t * 5 + ph)) * .014; p.sy = .972 + br * .01; p.sx = 1.012 - br * .006; break;
    case 'hop':                                             // bowler's delivery leap; t is 0..1 height
      p.y = t * .2; p.sy = 1 + t * .08; p.sx = 1 - t * .045; break;
    case 'follow': {                                        // landing after the delivery, then settling
      const u = bell(t / .28); p.sy = 1 - u * .1; p.sx = 1 + u * .07; p.r = (dir || 1) * u * .1; break;
    }
    case 'cheer': {                                         // celebration jumps
      const j = Math.abs(Math.sin(t * 8.5 + ph * .2)); p.y = j * .17; p.sy = 1 + (j - .5) * .09; p.sx = 1 - (j - .5) * .055; break;   // upright: no rocking (2026-12-13)
    }
    case 'sad': {                                           // slump
      const u = E.out(clamp(t / .35, 0, 1)); p.sy = 1 - u * .06; p.sx = 1 + u * .02; p.r = u * .075 + Math.sin(G.t * 1.6 + ph) * .012; break;
    }
    case 'catch': { const u = bell(t / .45); p.y = u * .26; p.sy = 1 + u * .11; p.sx = 1 - u * .055; break; }
    case 'throw': { const u = bell(t / .3); p.r = u * .3 * (dir || 1); p.y = u * .04; p.sy = 1 + u * .04; break; }
    case 'dive': {                                          // full-length dive, stays down
      const u = E.out(clamp(t / .35, 0, 1)); p.r = (dir || 1) * 1.3 * u; p.y = bell(t / .3) * .1; break;
    }
    case 'nod': p.r = Math.sin(t * 11) * .05 * Math.exp(-t * 3); p.sy = 1 + br * .01; break;
    case 'backup': p.r = .045 + br * .006; p.sy = .985; break;   // non-striker leaning out of his crease
    default: p.sy = 1 + br * .014; p.sx = 1 - br * .008;         // idle: breathing
  }
  return p;
}

/* ---------- bowler / fielder / umpire / non-striker ----------
   o.who: 'bowler' | 'fielder' | 'umpire' | 'hero'    o.face: 'front' | 'side' | 'back'    o.team: rival kit colour
   o.anim + o.t: named animation and its clock    o.ph: per-figure phase    o.dx: travel direction (side view flips) */
const FIG_H = 2.45, RUN_STRIDE = 4 * .17 * FIG_H;   // RUN_STRIDE: metres covered by one cycle of the run clip (feet don't skate)
const _FIG_H_NOTE = 0;    // drawn height in metres (chibi figures are big-headed and read small otherwise)
/* named animation -> [rig clip, time into it] */
function figClip(rig, a, t, ph, emote) {
  const C = RIG[rig].clips, idle = rig === 'hero' ? 'nstand' : 'stand';
  switch (a) {
    case 'run': return ['run', t / TAU * C.run.dur];        // t is the stride phase
    case 'walk': return ['walk', t / TAU * C.walk.dur];
    case 'ready': return [C.ready ? 'ready' : idle, G.t + ph];
    case 'cheer': case 'sad': {                             // each player has his own celebration and his own way of taking a blow
      const L = EMOTES[rig === 'hero' ? 'hero' : 'player'][a], n = L[(emote || 0) % L.length]; return [C[n] ? n : C[a] ? a : idle, t];
    }
    case 'catch': case 'throw': case 'dive': case 'pickup': case 'appeal': return [C[a] ? a : idle, t];
    default: return [idle, 0];
  }
}
/* Everyone on the field is a cut-out rig of the original renders (puppet.js).
   o.clip / o.ct: play a rig clip directly   o.az: camera angle round the figure, overriding o.face
   o.look: skin tone and hair colour   o.emote: which celebration / dejection is his   o.st: object that remembers his clip (smooth blends) */
function fig(X, Y, s, o) {
  const who = o.who || 'fielder', hpx = (o.h || FIG_H) * s, side = o.face === 'side';
  if (who === 'umpire') {                                   // the umpire faces the batter: from the batting end we see him from the front
    groundShadow(X, Y, hpx * .2, .2 * (o.alpha === undefined ? 1 : o.alpha));
    Puppet.draw('umpire', o.clip || 'stand', o.clip ? o.ct || 0 : G.t + (o.ph || 0), X + (o.ox || 0), Y, hpx, { az: 90, el: o.el, alpha: o.alpha, st: o.st });
    return;
  }
  const rig = who === 'hero' ? 'hero' : who === 'keeper' ? 'keeper' : 'player', cl = o.clip ? [o.clip, o.ct || 0] : figClip(rig, o.anim || 'idle', o.t || 0, o.ph || 0, o.emote);
  const az = o.az !== undefined ? o.az : o.face === 'back' ? -90 : side ? (o.dx < 0 ? 180 : 0) : 90;
  let mirror = !!o.mirror, sy = 1, rot = 0;
  if (cl[0] === 'dive') {                                   // the dive clip goes to the figure's right: turn it to the side the ball went
    if (side) cl[0] = 'divef'; else if ((o.face === 'back' ? -1 : 1) * (o.lean || 1) > 0) mirror = !mirror;
  }
  if (!o.clip && (o.anim || 'idle') === 'idle') sy = 1 + Math.sin(G.t * 2.6 + (o.ph || 0)) * .012;      // breathing
  if (o.anim === 'backup') rot = .045;
  groundShadow(X, Y, hpx * .2, .2 * (o.alpha === undefined ? 1 : o.alpha));
  Puppet.draw(rig, cl[0], cl[1], X + (o.ox || 0), Y - (o.lift || 0) * s, hpx, { az, el: o.el, team: o.team, look: o.look, num: o.num, mirror, alpha: o.alpha, rot, sy, bat: o.bat, red: o.red, st: o.st, fem: o.fem });
}
/* which turnaround view suits a direction of travel (dz > 0 is away from the camera / up the screen) */
function faceFor(dx, dz) { return Math.abs(dx) > Math.abs(dz) * .9 ? 'side' : dz > 0 ? 'back' : 'front'; }
/* mini figure for the top-down field view */
function tdMan(x, y, o) { fig(x, y + 4, 15.5, Object.assign({ h: 2.5 }, o)); }

/* ---------- batter (cut-out rig) ----------
   Shots by direction: phi 0 is straight, positive is the off side. */
function shotFor(phi, loft) {                               // the off side and straight (2026-12-08): each region has its own shot
  if (Math.abs(phi) > SCOOP_PHI) return 'scoop'; if (phi < -2.15) return 'sweep';      // behind the wicket (2026-12-09): straight back over the keeper, or swept fine
  if (phi > 1.9) return loft ? 'upper' : 'late'; if (phi > 1.0) return loft ? 'upper' : 'cut';
  if (phi > .6) return loft ? 'loftcover' : 'cover'; if (phi > .25) return loft ? 'loftcover' : 'offdrive';
  if (phi >= -.3) return loft ? 'loft' : 'drive'; if (phi > -1.0) return loft ? 'pull' : 'flick'; if (phi > -1.9) return 'pull';
  return 'glance';
}
/* What the striker is doing. As in mobile cricket games: he waits easy between balls, crouches with the bat held high as
   the bowler runs in, swings straight down through the ball into a high, held finish, then relaxes and watches it. */
function batterClip(m) {
  const ph = m.ph, sw = m.sw, C = RIG.hero.clips, b = m.bt && m.bt[m.si], e = b ? b.e || 0 : 0;
  const idle = P.cam ? 'wait' : 'ready';                    // from behind he waits between balls in his ready stance (knees bent, bat out by the stumps), not standing up
  if (ph === 'end') { if (m.inningsBreak) return [idle, G.t]; if (m.batWon) {                                          // the win: the 3D batter's own six and four celebrations, one after the other (smooth, no cut-out arms hidden by the helmet)
    const fem = !!(b && b.fem), c3 = (m.pt % 4) < 2 ? 'cele_six' : 'cele_four';
    if (!(b && b.look && b.look.sp) && Bat3D.has(c3, fem, !!P.cam) && Bat3D.ok(fem, !!P.cam)) return [c3, m.pt % 2];
    return ['victory', m.pt]; } const L = EMOTES.hero.sad; return [L[e % L.length], m.pt]; }
  if (m.outB && ph === 'result') return ['bowled', m.pt];   // head drops, still facing down the pitch, then he walks off
  const em = m.emoteNow && m.emoteNow('batter'); if (em) return [em.c, em.t];   // an emote between balls
  if (sw) { const miss = m.tfb && m.tfb.q === 'miss'; return [shotFor(sw.phi * (m.hand || 1), (m.hit ? m.hit.loft : m.loft) && !miss), miss ? sw.t * .9 : sw.t + .02]; }   // a hit starts at the moment of contact (shots named from the striker's side)
  if (m.duck && m.dl && (ph === 'flight' || ph === 'result') && m.bT > m.dl.T - .32) return ['duck', m.bT - m.dl.T + .32];
  const guard = m.bowling && P.cam;                         // you bowl, seen from your end: he waits with his bat already up, knees bent, eyes on you (user's reference, 2026-12-15)
  if (guard && (ph === 'runup' || ph === 'flight' || ph === 'aim' || ph === 'meter' || ph === 'walk' || ph === 'pick')) return ['backlift', 9];
  if (m.lift > 0 && ph === 'flight') return ['backlift', m.lift * C.backlift.dur];
  if (ph === 'runup' || ph === 'flight') return ['ready', G.t];
  if (ph === 'result' && m.dl && !m.hit && !m.duck) return ['leave', m.bT - m.dl.T + .3];
  return guard ? ['backlift', 9] : [idle, G.t];
}
/* The striker, from behind (batting) or from the bowler's end. He stands side-on: the camera is by his right shoulder, a
   little behind his back, or looks at his left side from the far end. */
const BAT_LOCK = new Set(['stance', 'wait', 'ready', 'backlift', 'drive', 'offdrive', 'cover', 'loftcover', 'cut', 'late', 'upper', 'pull', 'flick', 'glance', 'loft', 'sweep', 'scoop', 'bowled', 'duck', 'leave', 'cele_six', 'cele_four']);
const BAT_CELE = { cele_six: 'cheer_two', cele_four: 'cheer' };   // the 3D batter's celebrations, and the puppet's own cheer if his frames aren't there
/* squash and stretch for the batter's shots (height scale; the width keeps his volume): he sinks as the bat comes down,
   is back to size at contact and stretches up through the follow-through, then settles */
const SHOT_CLIPS = new Set(['drive', 'offdrive', 'cover', 'loftcover', 'cut', 'late', 'upper', 'pull', 'flick', 'glance', 'loft', 'sweep', 'scoop']);
const SHOT_ALT = { offdrive: 'cover', loftcover: 'loft', upper: 'cut', sweep: 'glance', scoop: 'glance' };   // the nearest older shot, for a set that lacks the new ones (the cut-out puppet, the bowler's-end frames)
function batSquash(clip, t) {
  if (clip === 'backlift') return 1 - .03 * clamp(t / .3, 0, 1);
  if (!SHOT_CLIPS.has(clip)) return 1;
  if (t < .07) return .97 - .025 * E.io(t / .07);
  if (t < .13) return .945 + .055 * E.io((t - .07) / .06);
  if (t < .5) return 1 + .045 * Math.sin(Math.PI * (t - .13) / .37);
  return 1;
}
/* walking off and on: a brisk walk (the walk cycle at 1.9x) straight off the side of the screen and in again, no fading */
const BAT_WALK = 620, BAT_OFF = 110, BAT_OUT_WAIT = .3;     // pixels a second; how far off screen he starts / ends; head-down time before he leaves
const BAT_STAND = -.97, BAT_Z = 1.25;                       // where he takes guard from behind: on the popping crease, just wide of the stumps on the leg side (his bat clear of them)
function batSpot(m) { return P.x((P.cam ? -.82 : BAT_STAND) * (m.hand || 1), P.cam ? .9 : BAT_Z); }
function batEntry(m) { return (batSpot(m) + BAT_OFF) / BAT_WALK + .15; }   // seconds for the new batter to reach his crease
function batExit(m) { const x = batSpot(m); return BAT_OUT_WAIT + ((m.hand || 1) > 0 ? 720 + BAT_OFF - x : x + BAT_OFF) / BAT_WALK + .3; }   // by his own side
function drawBatterRig(m) {
  const cam = P.cam, ph = m.ph, z = cam ? .9 : BAT_Z, s = P.s(z), hpx = (cam ? FIG_H : 2.62) * s;
  const hd = m.hand || 1;                                    // a left-hander stands on the other side of the stumps: the mirror image
  let X = P.x((cam ? -.82 : BAT_STAND) * hd, z), Y = P.y(0, z), alpha = 1, az = cam ? 152 : -38, k = 1, cl = batterClip(m);   // from behind, a little to the leg side: his back to us, legs apart, bat beside his back leg
  const away = cam ? 1 : -1, b = m.bt && m.bt[m.si];        // which way is off the field on screen; who is batting
  const al3 = !!(b && b.look && b.look.sp);                  // an alien batter: always the cut-out body (the 3D batter frames are human)
  let walkLock, walkM;
  const leaving = m.outB && ph === 'result' && m.pt > BAT_OUT_WAIT && (m.outIdx === undefined || m.outIdx === m.si), arriving = m.entT !== undefined && m.entT < batEntry(m);
  const em0 = !leaving && !arriving && m.emoteNow && m.emoteNow('batter'), em = em0 && !BAT_CELE[em0.c] ? em0 : null;
  if (em) az = lerp(az, cam ? 108 : 72, em.k);              // turns to the camera to emote (a celebration he plays from behind, his back still to us)
  if (em0 && BAT_CELE[em0.c] && (al3 || !Bat3D.has(em0.c, !!(b && b.fem), !!cam) || !Bat3D.ok(!!(b && b.fem), !!cam))) cl = [BAT_CELE[em0.c], em0.t];
  if (leaving) {                                             // out: he stands a moment, then walks straight off the side of the screen: a right-hander to the right, a left-hander to the left
    const w = m.pt - BAT_OUT_WAIT, d = w < .35 ? BAT_WALK * w * w / .7 : BAT_WALK * (w - .175);
    X += hd * d; if (X > 720 + BAT_OFF || X < -BAT_OFF) return;
    cl = ['walk', w * 3.4]; az = 0; walkLock = 'side'; walkM = false;   // side-on, facing the way he walks (mirrored for a left-hander)
  }
  if (arriving) {                                            // the new batter walks in from the side, slows, and settles into his stance
    const r = batEntry(m) - m.entT, d = r > .3 ? BAT_WALK * (r - .15) : BAT_WALK * r * r / .6;
    X -= d; cl = ['walk', m.entT * 3.4]; az = hd < 0 ? 180 : 0; walkLock = 'side'; walkM = az === 180;
  }
  if (alpha <= 0) return;
  if (cam && m.bowling && cl[0] === 'backlift' && cl[1] >= 9) Y += Math.sin(G.t * 2.6) * 1.6;   // held up and ready: he breathes and settles, never frozen
  groundShadow(X, Y, hpx * k * .2, .2 * alpha);
  const lock = walkLock || (!cam && !em && BAT_LOCK.has(cl[0]) ? 'back' : undefined);   // batting from behind: his back view throughout, no flips; side-on walking
  const sq = batSquash(cl[0], cl[1]);                       // squash into the shot, stretch on the follow-through
  const fem = !!(b && b.fem);
  if (SHOT_ALT[cl[0]] && !(lock === 'back' && !al3 && Bat3D.has(cl[0], fem) && Bat3D.ok(fem))) cl = [SHOT_ALT[cl[0]], cl[1]];
  const v3 = cam && !al3 && !walkLock && !em && BAT_LOCK.has(cl[0]) && Bat3D.has(cl[0], fem, true) && Bat3D.ok(fem, true);   // from the bowler's end: the 3D batter's stick-style set
  Puppet.grip = Puppet.tip = null;
  if (v3 || (lock === 'back' && !al3 && Bat3D.has(cl[0], fem) && Bat3D.ok(fem))) {     // from behind: the 3D batter (bat3d.js)
    Bat3D.draw(cl[0], cl[1], X, Y, { v: v3, fem, team: m.bc, look: b ? b.look : null, num: b ? b.num : 7, bat: !m.bowling ? (myGear() ? myGear().bat.c : Save.d.bat ? m.batI.c : null) : null, mirror: hd < 0, alpha });
  } else
  Puppet.draw('hero', cl[0], cl[1], X, Y, hpx * k, { az, el: cam ? 11 : 21, lock, lockM: walkM, batFront: lock === 'back' && SHOT_CLIPS.has(cl[0]), sx: 1 / Math.sqrt(sq), sy: sq, team: m.bc, look: b ? b.look : null, num: b ? b.num : undefined, fem: !!(b && b.fem), alpha, mirror: hd < 0, st: m._bst || (m._bst = {}), bat: !m.bowling ? (myGear() ? myGear().bat.c : Save.d.bat ? m.batI.c : null) : null });
  if (!m.bowling && myGear()) batGlow(myGear().bat.glow, alpha);   // a world bat's glow
  if (m._emA) m._emA.batter = { x: X, y: Y - hpx * k * 1.12 };
  const sw = m.sw;
  if (!cam && sw && sw.t < .26) {                            // motion streak following the bat
    const p = Math.min(1, sw.t / .15), fade = sw.t < .15 ? 1 : 1 - (sw.t - .15) / .11, phr = sw.phi * hd;
    ctx.save(); ctx.translate(X, 0); ctx.scale(hd, 1); ctx.translate(-X, 0);         // mirrored for a left-hander
    const leg = phr < -.45, off = phr > .6, a0 = leg ? -.5 : off ? -2.9 : -2.5, a1 = leg ? -3.6 : off ? .5 : 1.25;
    const cx = X + 30, cy = Y - hpx * .5, R = hpx * .42, head = lerp(a0, a1, E.out(p)), n = 12, span = (a1 - a0) * .5 * p;
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const u0 = head - span * (i + 1) / n, u1 = head - span * i / n;
      ctx.strokeStyle = m.batI.tr; ctx.globalAlpha = .4 * fade * (1 - i / n); ctx.lineWidth = 22 * (1 - i / n * .6);
      ctx.beginPath(); ctx.arc(cx, cy, R, Math.min(u0, u1), Math.max(u0, u1)); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.restore();
  }
}

/* impact burst where bat meets ball: a ring that opens out, with spikes for a well-timed hit */
function drawImpact(im) {
  const u = im.t / .32; if (u >= 1) return;
  const r = 14 + E.out(u) * (46 + im.q * 26), a = 1 - u;
  ctx.strokeStyle = im.q === 2 ? `rgba(255,227,107,${a})` : `rgba(255,255,255,${a})`; ctx.lineWidth = 7 * (1 - u) + 1;
  ctx.beginPath(); ctx.arc(im.x, im.y, r, 0, TAU); ctx.stroke();
  if (im.q > 0) {
    ctx.lineWidth = 5 * (1 - u) + 1; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + .3, r0 = r * .65, r1 = r * (1.25 + im.q * .15); ctx.moveTo(im.x + Math.cos(an) * r0, im.y + Math.sin(an) * r0); ctx.lineTo(im.x + Math.cos(an) * r1, im.y + Math.sin(an) * r1); }
    ctx.stroke();
  }
}
