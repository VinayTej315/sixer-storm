'use strict';
/* Cut-out rig playback.
   The characters are the original renders, cut into jointed parts by tools/rig_parts.py (head, torso, upper and lower
   limbs, feet; front, three-quarter, side and back views). Their motion is a skeleton animated in Blender
   (tools/blender/rig_export.py): for every frame, where each joint is in 3D. Here each part is laid along its bone as
   seen from the camera, picking the view of the art that matches which way that part faces, and frames are blended so
   it stays smooth at any frame rate. Data: assets/rig.js (window.RIG). */
const Puppet = {
  BAT_LEN: .38, _buf: new Float32Array(73), _tint: {},          // bottom hand to toe, in character heights (as in the batting renders)
  BIAS: { torso: 0, hips: 0, chest: .004, head: .035, uarm: .02, larm: .026, uleg: -.02, lleg: -.016, foot: -.012 },
  /* the part atlas with the kit in a team's colour and, for look = { skin, hair, k }, that player's skin tone and hair
     colour (all recoloured from the art's own shading; cached, a few dozen combinations at most in a match) */
  atlas(rig, team, look) {
    const base = Art.img['rig_' + rig], key = (team || '') + '|' + (look ? look.k : '');
    if (key === '|') return base;
    const list = this._tint[rig] || (this._tint[rig] = []);
    let e = list.find(q => q.c === key);
    if (!e) {
      let img = base; const w = base.width, h = base.height;
      if (team) img = Art._recolour(team, 0, 0, w, h, img, Art.img['rig_' + rig + '_kit']);
      if (look && look.skin) img = Art._recolour(look.skin, 0, 0, w, h, img, Art.img['rig_' + rig + '_skin']);
      if (look && look.hair) img = Art._recolour(look.hair, 0, 0, w, h, img, Art.img['rig_' + rig + '_hair']);
      e = { c: key, img }; list.unshift(e); list.length = Math.min(28, list.length);
    }
    return e.img;
  },
  clip(rig, name) { return RIG[rig].clips[name]; },
  /* Women's cricket: with the female hero picked, everyone on the field is a woman: the rivals' bowlers and fielders
     (the Master Art Bible's female fast bowler), the keepers, and the batters on both sides. The umpire stays. */
  WOMEN: { hero: 'heroine', player: 'playerf', keeper: 'keeperf' },
  /* The batters' faces (the H14 and W1 expression heads, front view): o.expr when given (a number or a name), otherwise
     from what they are doing: a laugh to celebrate, a shout through a shot or a 'come on', surprise when out or beaten,
     a smile for a wave; at rest a steady look with a blink every few seconds. */
  EXPR: { neutral: 0, blink: 1, smile: 2, shout: 3, laugh: 4, surprised: 5 },
  /* the ponytail's swing (radians about where it hangs from): a damped spring. It lags when the head is thrown about
     (a bat swing, a run, a celebration) and settles hanging down, taking back part of the head's tilt. */
  tailSwing(st, x, y, tilt, hpx) {
    if (!st) return 0;
    const dt = clamp(G.t - (st.t === undefined ? G.t : st.t), 0, .05); st.t = G.t;
    const X = x / hpx, Y = y / hpx;
    if (st.x === undefined || !dt) { st.x = X; st.y = Y; st.vx = st.vy = 0; st.th = st.th || 0; st.w = st.w || 0; return st.th; }
    const vx = (X - st.x) / dt, vy = (Y - st.y) / dt, ax = clamp((vx - st.vx) / dt, -80, 80), ay = clamp((vy - st.vy) / dt, -80, 80);
    st.x = X; st.y = Y; st.vx = vx; st.vy = vy;
    const rest = -Math.atan2(Math.sin(tilt), Math.cos(tilt)) * .45;
    const tv = st.tl === undefined ? 0 : clamp(Math.atan2(Math.sin(tilt - st.tl), Math.cos(tilt - st.tl)) / dt, -20, 20); st.tl = tilt;   // the head turning drags it round too
    st.w += (-55 * (st.th - rest) - 6 * st.w + ax * 2.6 - tv * 1.4 + ay * .4 * Math.sign(st.th || 1)) * dt;
    st.th = clamp(st.th + st.w * dt, -.5, .5);
    return st.th;
  },
  exprOf(clip, o) {
    if (o.expr !== undefined) return typeof o.expr === 'number' ? o.expr : this.EXPR[o.expr] || 0;
    if (/^(cheer|victory|emo_dance)/.test(clip)) return 4;
    if (/^emo_(wave|flex)/.test(clip)) return 2;
    if (clip === 'emo_beckon' || (typeof SHOT_CLIPS !== 'undefined' && SHOT_CLIPS.has(clip))) return 3;
    if (/^(sad|bowled|duck)/.test(clip)) return 5;
    const ph = ((o.num === undefined ? 7 : +o.num || 0) * .61) % 2.9; return (G.t + ph) % 2.9 < .14 ? 1 : 0;
  },
  /* a batter's shirt number, in the place of the 7 in the art (drawn in the torso's own frame, so it bends and turns with
     him); flip: the torso is drawn mirrored, so the number is turned back to read the right way round */
  shirtNumber(N, o, flip) {
    const num = String(o.num === undefined ? 7 : o.num), t = o.team ? parseInt(o.team.slice(1), 16) : 0;
    const light = o.team && (.299 * (t >> 16) + .587 * (t >> 8 & 255) + .114 * (t & 255)) > 170;
    ctx.save(); ctx.translate(N[0], N[1]); if (flip) ctx.scale(-1, 1);
    const h = N[2] * (num.length > 1 ? .92 : 1);
    ctx.font = '900 ' + Math.round(h * 1.32) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = h * .1; ctx.strokeStyle = 'rgba(10,20,70,.35)'; ctx.strokeText(num, 0, h * .06, N[2] * 2.2);
    ctx.fillStyle = light ? '#1e2e76' : '#f5cf37'; ctx.fillText(num, 0, h * .06, N[2] * 2.2);
    ctx.restore();
  },
  /* the skeleton at time t of a clip: a smooth (Catmull-Rom) curve through the frames around t, so motion keeps its
     speed through each frame instead of changing direction in steps */
  sample(c, t, out) {
    const n = c.n; if (n === 1) return c.f[0];
    let u = c.loop ? (((t % c.dur) + c.dur) % c.dur) / c.dur * n : clamp(t / c.dur, 0, 1) * (n - 1);
    const i = Math.min(n - 1, Math.floor(u)), at = q => c.loop ? c.f[((q % n) + n) % n] : c.f[clamp(q, 0, n - 1)];
    const a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2), k = u - i, k2 = k * k, k3 = k2 * k, o = out || this._buf;
    for (let q = 0; q < 72; q++) { const p0 = a[q], p1 = b[q], p2 = d[q], p3 = e[q]; o[q] = .5 * (2 * p1 + (p2 - p0) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k2 + (3 * p1 - p0 - 3 * p2 + p3) * k3); }
    o[72] = (k < .5 ? b : d)[72]; return o;
  },
  /* which view of the art suits a part facing (fx, fy) for a camera at azimuth (ca, sa): [view, mirrored] */
  view(fx, fy, ca, sa, head, mem) {
    const raw = Math.atan2(ca * fx + sa * fy, ca * fy - sa * fx) * 57.29578;      // 90 = seen from the front, 0 = from its right, -90 = from behind
    const pick = r => {
      let a = r, flip = 0;
      if (a > 90) { a = 180 - a; flip = 1; } else if (a < -90) { a = -180 - a; flip = 1; }
      if (head && a > 24 && a <= 66) return ['quarter', flip];
      if (a > (head ? 66 : 48)) return ['front', 0];
      if (a < (head ? -15 : -8)) return ['back', 0];            // anything seen from behind the shoulder uses the back view (keeps the shirt number in sight when batting)
      return ['side', flip];
    };
    const v = pick(raw);
    if (mem) {                                                  // hysteresis: keep the last view until the part has turned 7 degrees past the switch
      const p = mem.v;
      if (p && (p[0] !== v[0] || p[1] !== v[1])) { for (const d of [-7, 7]) { const w = pick(raw + d); if (w[0] === p[0] && w[1] === p[1]) return p; } }
      mem.v = v;
    }
    return v;
  },
  /* What sets the Galactic Tour aliens apart below the neck (looks only, 2026-12-09), drawn as extra layers in depth with
     the parts: Bolt-9 has no legs and rolls on a hover ball (a team-coloured band turning as he moves, a cyan glow
     beneath); Rokk swings a spiked tail; Zib has a pair of see-through wings that flutter. */
  alienBody(look, clip, F, items, q) {
    const { hpx, ca, sa, ce, se } = q, sp = look.sp, t = G.t;
    const X = (x, y, z) => (-sa * x + ca * y) * hpx, Y = (x, y, z) => (se * ca * x + se * sa * y - ce * z) * hpx, D = (x, y, z) => ce * ca * x + ce * sa * y + se * z;
    const fl = Math.hypot(F[45], F[46]) || 1, fx = F[45] / fl, fy = F[46] / fl, sx = fy, sy = -fx;          // the pelvis' facing, and its right
    const moving = /run|dive|walk|back|chase|throw|bowl/.test(clip);
    if (sp === 'bolt') {
      const ox = F[0], oy = F[1], oz = Math.max(.2, F[2] - .3), r = .15 * hpx, cx = X(ox, oy, oz), cy = Y(ox, oy, oz);
      const gx = X(ox, oy, 0), gy = Y(ox, oy, 0), ptx = X(F[0], F[1], F[2]), pty = Y(F[0], F[1], F[2]);
      const spin = t * (moving ? 9 : 1.4), bob = Math.sin(t * 3) * .012 * hpx;
      items.push(Object.assign([D(F[0], F[1], F[2]) - .03, null], { fn: () => {
        const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, r * 1.5); g.addColorStop(0, 'rgba(140,240,255,.75)'); g.addColorStop(1, 'rgba(140,240,255,0)');
        ctx.save(); ctx.translate(gx, gy); ctx.scale(1, .32); ctx.translate(-gx, -gy); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r * 1.5, 0, TAU); ctx.fill(); ctx.restore();
        ctx.strokeStyle = '#3a4152'; ctx.lineCap = 'round'; ctx.lineWidth = .075 * hpx; ctx.beginPath(); ctx.moveTo(ptx, pty); ctx.lineTo(cx, cy + bob - r * .6); ctx.stroke();   // the stalk
        ctx.strokeStyle = '#8994a8'; ctx.lineWidth = .03 * hpx; ctx.beginPath(); ctx.moveTo(ptx, pty); ctx.lineTo(cx, cy + bob - r * .6); ctx.stroke();
        const yb = cy + bob, b = ctx.createRadialGradient(cx - r * .4, yb - r * .45, r * .1, cx, yb, r);
        b.addColorStop(0, '#ffffff'); b.addColorStop(.35, '#cfd6e4'); b.addColorStop(1, '#4b5468');
        ctx.fillStyle = b; ctx.beginPath(); ctx.arc(cx, yb, r, 0, TAU); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(cx, yb, r, 0, TAU); ctx.clip();                     // the band, rolling round as he goes
        for (let k = 0; k < 3; k++) { const ph = ((spin / TAU + k / 3) % 1) * 2 - 1, yy = yb + ph * r, w = Math.sqrt(Math.max(0, 1 - ph * ph)) * r;
          ctx.fillStyle = q.team || '#ffb34f'; ctx.globalAlpha *= .9; ctx.fillRect(cx - w, yy - r * .09, w * 2, r * .18); ctx.globalAlpha /= .9; }
        ctx.restore();
        ctx.strokeStyle = 'rgba(20,26,44,.55)'; ctx.lineWidth = Math.max(1.5, .012 * hpx); ctx.beginPath(); ctx.arc(cx, yb, r, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(160,245,255,.9)'; ctx.beginPath(); ctx.arc(cx, yb, r * .2, 0, TAU); ctx.fill();   // the glowing hub
      } }));
    } else if (sp === 'rokk') {
      const bx = F[0] - fx * .08, by = F[1] - fy * .08, bz = F[2] - .04, sw = Math.sin(t * (moving ? 7 : 2.4)) * .1, n = 16, P = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n, back = .05 + .36 * u, z = bz - .2 * Math.sin(u * Math.PI * .8) + .16 * u * u, side = sw * u * u;
        const x = bx - fx * back + sx * side, y = by - fy * back + sy * side; P.push([X(x, y, z), Y(x, y, z), (1 - u * .75) * .05 * hpx]);
      }
      items.push(Object.assign([D(bx, by, bz) - .02, null], { fn: () => {
        for (const [c, e] of [['#7a3a1c', .012 * hpx], [look.skin || '#f08848', 0]]) { ctx.fillStyle = c; for (const p of P) { ctx.beginPath(); ctx.arc(p[0], p[1], p[2] + e, 0, TAU); ctx.fill(); } }
        const a = P[n - 2], b = P[n], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = .07 * hpx;   // the spike at its tip
        ctx.fillStyle = '#5b2a14'; ctx.beginPath(); ctx.moveTo(b[0] + Math.cos(ang) * L, b[1] + Math.sin(ang) * L);
        ctx.lineTo(b[0] + Math.cos(ang + 1.9) * L * .5, b[1] + Math.sin(ang + 1.9) * L * .5); ctx.lineTo(b[0] + Math.cos(ang - 1.9) * L * .5, b[1] + Math.sin(ang - 1.9) * L * .5); ctx.fill();
        ctx.fillStyle = '#5b2a14'; for (let i = 3; i < n - 1; i += 4) { const p = P[i]; ctx.beginPath(); ctx.arc(p[0], p[1] - p[2] * .9, p[2] * .35, 0, TAU); ctx.fill(); }   // ridge plates
      } }));
    } else if (sp === 'zib') {
      const cf = Math.hypot(F[48], F[49]) || 1, cx3 = F[48] / cf, cy3 = F[49] / cf, rx = cy3, ry = -cx3;
      const bx = F[3] * .4 + F[6] * .6 - cx3 * .07, by = F[4] * .4 + F[7] * .6 - cy3 * .07, bz = F[5] * .4 + F[8] * .6, flap = Math.sin(t * 24) * .35;
      const sx0 = X(bx, by, bz), sy0 = Y(bx, by, bz);
      const wing = (side, up, len) => { const a = .55 + flap, x = bx + rx * side * len * Math.cos(a) - cx3 * .1, y = by + ry * side * len * Math.cos(a) - cy3 * .1, z = bz + up + len * Math.sin(a) * .5; return [X(x, y, z), Y(x, y, z)]; };
      items.push(Object.assign([D(bx, by, bz) - .03, null], { fn: () => {
        ctx.save(); ctx.lineWidth = Math.max(1.2, .01 * hpx);
        for (const side of [1, -1]) for (const [up, len, w] of [[.12, .3, .085], [-.02, .22, .06]]) {
          const [tx, ty] = wing(side, up, len), mx = (sx0 + tx) / 2, my = (sy0 + ty) / 2, L = Math.hypot(tx - sx0, ty - sy0) / 2;
          ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.atan2(ty - sy0, tx - sx0));
          ctx.fillStyle = 'rgba(160,255,232,.38)'; ctx.strokeStyle = 'rgba(235,255,250,.85)'; ctx.beginPath(); ctx.ellipse(0, 0, Math.max(2, L), w * hpx * .5, 0, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = 'rgba(235,255,250,.5)'; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L * .8, 0); ctx.stroke(); ctx.restore();
        }
        ctx.restore();
      } }));
    } else if (sp === 'vamp') {                                      // a vampire's cape: from the shoulders, behind him, swaying as he moves
      const back = D(fx, fy, 0) < 0;                                  // seen from behind (the batter's view, 2026-12-13): the cape covers his back, wide and long
      const sh = [[F[9], F[10], F[11]], [F[18], F[19], F[20]]], sw = Math.sin(t * (moving ? 8 : 2)) * (moving ? .08 : .03), L = back ? .78 : .62, wd = back ? .2 : .1;
      const P = []; for (const [x, y, z] of sh) P.push([x - fx * .05, y - fy * .05, z]);
      const hem = P.map(([x, y, z], i) => [x - fx * (.12 + (moving ? .16 : .02)) + sx * (i ? -1 : 1) * wd, y - fy * (.12 + (moving ? .16 : .02)) + sy * (i ? -1 : 1) * wd, Math.max(.06, z - L) + sw * (i ? 1 : -1)]);
      const z = back ? Math.max(D(...P[0]), D(...P[1])) + .12 : Math.min(D(...P[0]), D(...P[1])) - .05;
      items.push(Object.assign([z, null], { fn: () => {
        const pt = a => [X(...a), Y(...a)], a0 = pt(P[0]), a1 = pt(P[1]);
        if (back) {                                                  // from behind: a full cape from the shoulders to the knees, over his back
          const cx = (a0[0] + a1[0]) / 2, cy = Math.min(a0[1], a1[1]) - .02 * hpx, hw = Math.max(Math.abs(a0[0] - a1[0]) / 2, .13 * hpx) + .03 * hpx;
          const by = cy + .5 * hpx, bw = hw * 1.45, s1 = Math.sin(t * (moving ? 8 : 2.2)) * (moving ? .05 : .02) * hpx;
          ctx.fillStyle = '#120812'; ctx.beginPath(); ctx.moveTo(cx - hw, cy); ctx.lineTo(cx + hw, cy);
          ctx.quadraticCurveTo(cx + hw * 1.25, cy + .25 * hpx, cx + bw + s1, by);
          for (let k = 1; k <= 6; k++) { const u = k / 6; ctx.quadraticCurveTo(cx + bw - (k - .5) / 6 * bw * 2 + s1, by - .05 * hpx, cx + bw - u * bw * 2 + s1 * (1 - u), by); }   // a scalloped hem
          ctx.quadraticCurveTo(cx - hw * 1.25, cy + .25 * hpx, cx - hw, cy); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(176,18,46,.55)'; ctx.lineWidth = .012 * hpx; ctx.beginPath(); ctx.moveTo(cx, cy + .04 * hpx); ctx.lineTo(cx + s1 * .5, by - .04 * hpx); ctx.stroke();   // a fold
          ctx.fillStyle = '#b0122e'; ctx.beginPath(); ctx.moveTo(cx - hw * 1.1, cy + .02 * hpx); ctx.lineTo(cx - hw * .9, cy - .09 * hpx); ctx.lineTo(cx + hw * .9, cy - .09 * hpx); ctx.lineTo(cx + hw * 1.1, cy + .02 * hpx); ctx.closePath(); ctx.fill();   // the red-lined collar standing up
          ctx.fillStyle = '#06030a'; ctx.beginPath(); ctx.moveTo(cx - hw * .95, cy + .01 * hpx); ctx.lineTo(cx - hw * .8, cy - .07 * hpx); ctx.lineTo(cx + hw * .8, cy - .07 * hpx); ctx.lineTo(cx + hw * .95, cy + .01 * hpx); ctx.closePath(); ctx.fill();
          return;
        }
        const b0 = pt(hem[0]), b1 = pt(hem[1]), mx = (b0[0] + b1[0]) / 2, my = (b0[1] + b1[1]) / 2;
        ctx.fillStyle = '#120812'; ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]);
        for (let k = 1; k <= 4; k++) { const u = k / 4, x = lerp(b1[0], b0[0], u), y = lerp(b1[1], b0[1], u); ctx.lineTo(x - (b0[0] - b1[0]) / 8, y + (k % 2 ? .05 * hpx : 0)); }   // a scalloped hem
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#b0122e'; ctx.lineWidth = .025 * hpx; ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.quadraticCurveTo(mx, my - .2 * hpx, a1[0], a1[1]); ctx.stroke();   // the red lining showing at the top
      } }));
    } else if (sp === 'ghost') {                                     // a ghost floats: no legs, a sheet tail rippling below the waist
      const bx = F[0], by = F[1], bz = F[2] + .05, N = 7, flow = t * (moving ? 7 : 3);
      const pts = []; for (let i = 0; i <= N; i++) { const u = i / N - .5, x = bx + sx * u * .2 - fx * .04 + Math.sin(flow * .7) * .03 * fx, y = by + sy * u * .2 - fy * .04 + Math.sin(flow * .7) * .03 * fy, z = bz - .36 - (i % 2 ? .05 : 0) + Math.sin(flow + i) * .025; pts.push([X(x, y, z) - fx * 0, Y(x, y, z)]); }
      const l = [X(bx + sx * .17, by + sy * .17, bz), Y(bx + sx * .17, by + sy * .17, bz)], r = [X(bx - sx * .17, by - sy * .17, bz), Y(bx - sx * .17, by - sy * .17, bz)];
      items.push(Object.assign([D(bx, by, bz) - .01, null], { fn: () => {
        const c = look.skin || '#eef6ff', x0 = Math.min(l[0], r[0], pts[0][0], pts[N][0]), x1 = Math.max(l[0], r[0], pts[0][0], pts[N][0]), w = x1 - x0 || 1, yb = Math.max(...pts.map(q => q[1]));
        const shape = () => { ctx.beginPath(); ctx.moveTo(r[0], r[1]); ctx.lineTo(l[0], l[1]); for (let i = N; i >= 0; i--) { const q = pts[i], pr = pts[Math.min(N, i + 1)]; ctx.quadraticCurveTo(pr[0], pr[1] + .03 * hpx, q[0], q[1]); } ctx.closePath(); };
        const g = ctx.createLinearGradient(x0, 0, x1, 0);           // round: dark at the sides, a soft highlight just left of centre
        g.addColorStop(0, shade(c, -.42)); g.addColorStop(.22, shade(c, -.12)); g.addColorStop(.42, '#ffffff'); g.addColorStop(.62, c); g.addColorStop(.86, shade(c, -.25)); g.addColorStop(1, shade(c, -.5));
        ctx.save(); shape(); ctx.fillStyle = g; ctx.fill(); ctx.clip();
        const yt = Math.min(l[1], r[1]);
        for (let f = 0; f < 5; f++) {                               // cloth folds running down, turning slowly round the body
          const a = t * .9 + f * TAU / 5, front = Math.cos(a); if (front < -.1) continue;
          const fx0 = x0 + w * (.5 + .46 * Math.sin(a)), sw = Math.sin(t * 2 + f) * w * .06;
          ctx.strokeStyle = `rgba(60,80,120,${.22 * (front + .1)})`; ctx.lineWidth = Math.max(1, w * .05 * (front + .2));
          ctx.beginPath(); ctx.moveTo(fx0, yt + (yb - yt) * .15); ctx.quadraticCurveTo(fx0 + sw, yt + (yb - yt) * .6, fx0 - sw * .5, yb + 2); ctx.stroke();
        }
        const vg = ctx.createLinearGradient(0, yt, 0, yb); vg.addColorStop(0, 'rgba(20,30,60,.18)'); vg.addColorStop(.25, 'rgba(20,30,60,0)'); vg.addColorStop(.8, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(200,240,255,.35)');
        ctx.fillStyle = vg; ctx.fillRect(x0, yt, w, yb - yt + 4);    // shade under the shirt, a glow on the hem
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; shape(); ctx.stroke();
        const gx = X(bx, by, 0), gy = Y(bx, by, 0), gl = ctx.createRadialGradient(gx, gy, 1, gx, gy, .2 * hpx); gl.addColorStop(0, 'rgba(170,255,210,.4)'); gl.addColorStop(1, 'rgba(170,255,210,0)');
        ctx.save(); ctx.translate(gx, gy); ctx.scale(1, .3); ctx.translate(-gx, -gy); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(gx, gy, .2 * hpx, 0, TAU); ctx.fill(); ctx.restore();   // a soft glow on the grass
      } }));
    } else if (sp === 'teddy') {                                     // a teddy's round little tail
      const x = F[0] - fx * .14, y = F[1] - fy * .14, z = F[2] - .02;
      items.push(Object.assign([D(x, y, z) - .02, null], { fn: () => { circ(X(x, y, z), Y(x, y, z), .055 * hpx, shade(look.skin || '#9a6234', -.15)); circ(X(x, y, z) - .015 * hpx, Y(x, y, z) - .015 * hpx, .03 * hpx, shade(look.skin || '#9a6234', .12)); } }));
    } else if (sp === 'forge') {                                     // a foundry robot's backpack furnace: two exhaust stacks puffing smoke
      const c = [F[3] * .3 + F[6] * .7 - (F[48] / (Math.hypot(F[48], F[49]) || 1)) * .14, F[4] * .3 + F[7] * .7 - (F[49] / (Math.hypot(F[48], F[49]) || 1)) * .14, F[5] * .3 + F[8] * .7];
      const cf = Math.hypot(F[48], F[49]) || 1, rx = F[49] / cf, ry = -F[48] / cf;
      items.push(Object.assign([D(...c) - .04, null], { fn: () => {
        for (const sd of [-1, 1]) {
          const x0 = c[0] + rx * sd * .09, y0 = c[1] + ry * sd * .09, bx = X(x0, y0, c[2]), byy = Y(x0, y0, c[2]), tx = X(x0, y0, c[2] + .32), ty = Y(x0, y0, c[2] + .32);
          ctx.strokeStyle = '#2a2628'; ctx.lineCap = 'butt'; ctx.lineWidth = .06 * hpx; ctx.beginPath(); ctx.moveTo(bx, byy); ctx.lineTo(tx, ty); ctx.stroke();
          ctx.strokeStyle = '#ffb020'; ctx.lineWidth = .065 * hpx; ctx.beginPath(); ctx.moveTo(lerp(bx, tx, .55), lerp(byy, ty, .55)); ctx.lineTo(lerp(bx, tx, .62), lerp(byy, ty, .62)); ctx.stroke();
          circ(tx, ty, .03 * hpx, '#ff8a2a');
          for (let k = 0; k < 3; k++) { const u = (t * .9 + k / 3 + (sd > 0 ? .5 : 0)) % 1; circ(tx + u * .05 * hpx, ty - u * .3 * hpx, (.025 + u * .05) * hpx, `rgba(110,100,100,${(1 - u) * .5})`); }
        }
      } }));
    }
  },
  /* Alien arms (2026-12-09: the user wants them not to move their hands like humans). Each arm runs shoulder - elbow -
     hand on the rig's own joints (so the bat and ball stay in the hands), drawn as the species' own limb:
     zib: a soft tentacle that ripples, with three little finger nubs; bolt: a metal rod arm with ball joints and a
     pincer; rokk: a thick, tapering scaly arm with claws. The items are named uarm/larm so the back-view layering
     (batting from behind) treats them like arms. */
  alienArms(look, F, items, q) {
    const { hpx, ca, sa, ce, se } = q, sp = look.sp, t = G.t, skin = look.skin || '#888';
    const X = i => (-sa * F[i] + ca * F[i + 1]) * hpx, Y = i => (se * ca * F[i] + se * sa * F[i + 1] - ce * F[i + 2]) * hpx, D = i => ce * ca * F[i] + ce * sa * F[i + 1] + se * F[i + 2];
    const dark = shade(skin, -.38), lite = shade(skin, .25);
    for (const [s, sh] of [['r', 9], ['l', 18]]) {
      const el = sh + 3, hd = sh + 6, P = [[X(sh), Y(sh)], [X(el), Y(el)], [X(hd), Y(hd)]], z = (D(sh) + D(hd)) / 2 + this.BIAS.uarm, side = s === 'r' ? 1 : -1;
      const it = Object.assign([z, null, 0, 0, 0, 0, 1, 1, 'uarm' + s], { fn: () => {
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (sp === 'zib') {                                          // a tentacle: a curve through the joints, rippling sideways
          const N = 14, pts = [];
          for (let i = 0; i <= N; i++) {
            const u = i / N, a = u < .5 ? P[0] : P[1], b = u < .5 ? P[1] : P[2], k = u < .5 ? u * 2 : u * 2 - 1;
            let x = lerp(a[0], b[0], k), y = lerp(a[1], b[1], k);
            const dx = P[2][0] - P[0][0], dy = P[2][1] - P[0][1], L = Math.hypot(dx, dy) || 1, w = Math.sin(u * Math.PI) * Math.sin(t * 6 + u * 5 + side) * .025 * hpx;
            pts.push([x - dy / L * w, y + dx / L * w]);
          }
          for (const [c, wd] of [[dark, .075], [skin, .055], [lite, .02]]) {
            ctx.strokeStyle = c; ctx.lineWidth = wd * hpx; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] - (c === lite ? .012 * hpx : 0)) : ctx.moveTo(p[0], p[1] - (c === lite ? .012 * hpx : 0))); ctx.stroke();
          }
          const h = P[2]; for (let k = -1; k <= 1; k++) { const a = Math.atan2(P[2][1] - P[1][1], P[2][0] - P[1][0]) + k * .6; circ(h[0] + Math.cos(a) * .035 * hpx, h[1] + Math.sin(a) * .035 * hpx, .016 * hpx, skin); }
          circ(h[0], h[1], .032 * hpx, skin);
        } else if (sp === 'bolt') {                                  // a robot arm: rods, joints and a pincer
          for (const [c, wd] of [['#2a2f3c', .06], ['#c9d0dd', .042]]) { ctx.strokeStyle = c; ctx.lineWidth = wd * hpx; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); ctx.lineTo(P[1][0], P[1][1]); ctx.lineTo(P[2][0], P[2][1]); ctx.stroke(); }
          ctx.strokeStyle = q.team || '#ffb34f'; ctx.lineWidth = .016 * hpx; ctx.beginPath(); ctx.moveTo(lerp(P[0][0], P[1][0], .3), lerp(P[0][1], P[1][1], .3)); ctx.lineTo(lerp(P[0][0], P[1][0], .7), lerp(P[0][1], P[1][1], .7)); ctx.stroke();
          for (const [p, r] of [[P[0], .045], [P[1], .036]]) { circ(p[0], p[1], r * hpx, '#2a2f3c'); circ(p[0], p[1], r * .62 * hpx, '#8a93a6'); }
          const a = Math.atan2(P[2][1] - P[1][1], P[2][0] - P[1][0]), h = P[2], L = .05 * hpx;
          ctx.strokeStyle = '#2a2f3c'; ctx.lineWidth = .02 * hpx;
          for (const k of [-.55, .55]) { ctx.beginPath(); ctx.moveTo(h[0], h[1]); ctx.lineTo(h[0] + Math.cos(a + k) * L, h[1] + Math.sin(a + k) * L); ctx.lineTo(h[0] + Math.cos(a + k * .2) * L * 1.5, h[1] + Math.sin(a + k * .2) * L * 1.5); ctx.stroke(); }
          circ(h[0], h[1], .03 * hpx, '#c9d0dd'); circ(h[0], h[1], .012 * hpx, 'rgba(120,230,255,.95)');
        } else if (sp === 'vamp') {                                  // a vampire: a black sleeve, a pale wrist and long pointed fingers
          for (const [c, wd] of [['#06030a', .075], ['#1c0f22', .058]]) { ctx.strokeStyle = c; ctx.lineWidth = wd * hpx; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); ctx.lineTo(P[1][0], P[1][1]); ctx.lineTo(lerp(P[1][0], P[2][0], .75), lerp(P[1][1], P[2][1], .75)); ctx.stroke(); }
          const cx2 = lerp(P[1][0], P[2][0], .75), cy2 = lerp(P[1][1], P[2][1], .75); ctx.strokeStyle = '#b0122e'; ctx.lineWidth = .07 * hpx; ctx.beginPath(); ctx.moveTo(cx2, cy2); ctx.lineTo(lerp(cx2, P[2][0], .15), lerp(cy2, P[2][1], .15)); ctx.stroke();   // a red cuff
          ctx.strokeStyle = skin; ctx.lineWidth = .04 * hpx; ctx.beginPath(); ctx.moveTo(lerp(cx2, P[2][0], .1), lerp(cy2, P[2][1], .1)); ctx.lineTo(P[2][0], P[2][1]); ctx.stroke();
          const a = Math.atan2(P[2][1] - P[1][1], P[2][0] - P[1][0]), h = P[2]; circ(h[0], h[1], .032 * hpx, skin);
          ctx.strokeStyle = skin; ctx.lineWidth = .012 * hpx; for (const k of [-.5, -.15, .2, .55]) { ctx.beginPath(); ctx.moveTo(h[0], h[1]); ctx.lineTo(h[0] + Math.cos(a + k) * .075 * hpx, h[1] + Math.sin(a + k) * .075 * hpx); ctx.stroke(); }
          ctx.fillStyle = '#3a0a14'; for (const k of [-.5, -.15, .2, .55]) circ(h[0] + Math.cos(a + k) * .078 * hpx, h[1] + Math.sin(a + k) * .078 * hpx, .007 * hpx, '#3a0a14');   // dark nails
        } else if (sp === 'ghost') {                                 // a ghost: a soft wisp of sheet that trails and flutters
          const N = 12, pts = [];
          for (let i = 0; i <= N; i++) { const u = i / N, a = u < .5 ? P[0] : P[1], b = u < .5 ? P[1] : P[2], k = u < .5 ? u * 2 : u * 2 - 1, dx = P[2][0] - P[0][0], dy = P[2][1] - P[0][1], L = Math.hypot(dx, dy) || 1, w = Math.sin(u * Math.PI) * Math.sin(t * 4 + u * 4 + side) * .02 * hpx; pts.push([lerp(a[0], b[0], k) - dy / L * w, lerp(a[1], b[1], k) + dx / L * w]); }
          for (const [c, wd] of [[shade(skin, -.12), .085], [skin, .068]]) { ctx.strokeStyle = c; ctx.lineWidth = wd * hpx; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); }
          const h = P[2], a = Math.atan2(P[2][1] - P[1][1], P[2][0] - P[1][0]); ctx.fillStyle = skin;
          ctx.beginPath(); ctx.moveTo(h[0] + Math.cos(a - 1.3) * .045 * hpx, h[1] + Math.sin(a - 1.3) * .045 * hpx); ctx.quadraticCurveTo(h[0] + Math.cos(a) * .1 * hpx, h[1] + Math.sin(a) * .1 * hpx + Math.sin(t * 5 + side) * .02 * hpx, h[0] + Math.cos(a + 1.3) * .045 * hpx, h[1] + Math.sin(a + 1.3) * .045 * hpx); ctx.fill();   // a flowing sleeve end
        } else if (sp === 'teddy') {                                 // a teddy: a short, round plush arm with a paw pad
          for (const [c, w0] of [[dark, .12], [skin, .1]]) { ctx.strokeStyle = c; ctx.lineWidth = w0 * hpx; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); ctx.lineTo(P[1][0], P[1][1]); ctx.lineTo(P[2][0], P[2][1]); ctx.stroke(); }
          ctx.strokeStyle = lite; ctx.lineWidth = .025 * hpx; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1] - .02 * hpx); ctx.lineTo(P[1][0], P[1][1] - .02 * hpx); ctx.stroke();
          const h = P[2]; circ(h[0], h[1], .065 * hpx, skin); circ(h[0], h[1], .036 * hpx, look.sp === 'teddy' && look.v === 3 ? '#555' : '#f2d2b0');
          ctx.setLineDash([.012 * hpx, .012 * hpx]); ctx.strokeStyle = dark; ctx.lineWidth = .006 * hpx; ctx.beginPath(); ctx.arc(h[0], h[1], .05 * hpx, 0, TAU); ctx.stroke(); ctx.setLineDash([]);   // a stitched seam
        } else if (sp === 'forge') {                                 // a foundry robot: a heavy piston arm and a clamp
          for (const [c, wd] of [['#1c1a1e', .095], [skin, .072]]) { ctx.strokeStyle = c; ctx.lineCap = 'butt'; ctx.lineWidth = wd * hpx; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); ctx.lineTo(P[1][0], P[1][1]); ctx.stroke(); }
          ctx.strokeStyle = '#c9ccd4'; ctx.lineWidth = .04 * hpx; ctx.beginPath(); ctx.moveTo(P[1][0], P[1][1]); ctx.lineTo(P[2][0], P[2][1]); ctx.stroke();   // the polished piston rod
          ctx.strokeStyle = '#1c1a1e'; ctx.lineWidth = .075 * hpx; ctx.beginPath(); ctx.moveTo(P[1][0], P[1][1]); ctx.lineTo(lerp(P[1][0], P[2][0], .45), lerp(P[1][1], P[2][1], .45)); ctx.stroke();
          for (const [pp, r] of [[P[0], .055], [P[1], .045]]) { circ(pp[0], pp[1], r * hpx, '#1c1a1e'); circ(pp[0], pp[1], r * .55 * hpx, '#ffb020'); }
          const a = Math.atan2(P[2][1] - P[1][1], P[2][0] - P[1][0]), h = P[2], L = .06 * hpx;
          ctx.strokeStyle = '#1c1a1e'; ctx.lineWidth = .03 * hpx; ctx.lineCap = 'round';
          for (const k of [-.7, .7]) { ctx.beginPath(); ctx.moveTo(h[0], h[1]); ctx.lineTo(h[0] + Math.cos(a + k) * L, h[1] + Math.sin(a + k) * L); ctx.lineTo(h[0] + Math.cos(a + k * .15) * L * 1.5, h[1] + Math.sin(a + k * .15) * L * 1.5); ctx.stroke(); }
          circ(h[0], h[1], .04 * hpx, '#5a5458');
        } else {                                                     // rokk: a thick tapering arm, scales and claws
          for (const [c, w0, w1] of [[dark, .11, .085], [skin, .09, .068]]) {
            ctx.fillStyle = c; ctx.strokeStyle = c;
            for (let i = 0; i < 2; i++) { ctx.lineWidth = lerp(w0, w1, i) * hpx; ctx.beginPath(); ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[i + 1][0], P[i + 1][1]); ctx.stroke(); }
          }
          for (let i = 1; i < 5; i++) { const u = i / 5, a = u < .5 ? P[0] : P[1], b = u < .5 ? P[1] : P[2], k = u < .5 ? u * 2 : u * 2 - 1; circ(lerp(a[0], b[0], k) + .01 * hpx, lerp(a[1], b[1], k), .013 * hpx, dark); }
          const a = Math.atan2(P[2][1] - P[1][1], P[2][0] - P[1][0]), h = P[2];
          circ(h[0], h[1], .055 * hpx, skin);
          ctx.fillStyle = '#f2e6c8';
          for (const k of [-.5, 0, .5]) { const bx = h[0] + Math.cos(a + k) * .05 * hpx, by = h[1] + Math.sin(a + k) * .05 * hpx, tx = h[0] + Math.cos(a + k) * .09 * hpx, ty = h[1] + Math.sin(a + k) * .09 * hpx, n = a + k + Math.PI / 2;
            ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx + Math.cos(n) * .013 * hpx, by + Math.sin(n) * .013 * hpx); ctx.lineTo(bx - Math.cos(n) * .013 * hpx, by - Math.sin(n) * .013 * hpx); ctx.fill(); }
        }
        ctx.restore();
      } });
      items.push(it);
    }
  },
  /* The kit, themed by species: a robot's glowing power core and shoulder bolts; a zib's glowing collar and belt; a
     rokk's spiked shoulder pads. Drawn over the jersey on whichever side faces the camera. */
  alienKit(look, F, items, q) {
    const { hpx, ca, sa, ce, se } = q, sp = look.sp, t = G.t;
    const X = (x, y, z) => (-sa * x + ca * y) * hpx, Y = (x, y, z) => (se * ca * x + se * sa * y - ce * z) * hpx, D = (x, y, z) => ce * ca * x + ce * sa * y + se * z;
    const cf = Math.hypot(F[48], F[49]) || 1, fx = F[48] / cf, fy = F[49] / cf, front = D(fx, fy, 0) > 0;   // does his chest face us?
    const mid = k => [F[3] + (F[6] - F[3]) * k, F[4] + (F[7] - F[4]) * k, F[5] + (F[8] - F[5]) * k];
    const zT = D(F[3], F[4], F[5]) * .5 + D(F[6], F[7], F[8]) * .5 + .012;
    const push = (z, fn) => items.push(Object.assign([z, null, 0, 0, 0, 0, 1, 1, 'kit'], { fn }));
    if (sp === 'bolt') {
      if (front) { const c = mid(.55), off = .09, x = X(c[0] + fx * off, c[1] + fy * off, c[2]), y = Y(c[0] + fx * off, c[1] + fy * off, c[2]), p = .7 + .3 * Math.sin(t * 4);
        push(zT + .02, () => { circ(x, y, .05 * hpx, '#2a2f3c'); const g = ctx.createRadialGradient(x, y, 0, x, y, .07 * hpx); g.addColorStop(0, `rgba(170,245,255,${p})`); g.addColorStop(1, 'rgba(90,200,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - .07 * hpx, y - .07 * hpx, .14 * hpx, .14 * hpx); circ(x, y, .026 * hpx, `rgba(220,252,255,${p})`); }); }
      for (const sh of [9, 18]) { const x = X(F[sh], F[sh + 1], F[sh + 2] + .02), y = Y(F[sh], F[sh + 1], F[sh + 2] + .02); push(D(F[sh], F[sh + 1], F[sh + 2]) + .05, () => { circ(x, y, .04 * hpx, '#5a6274'); circ(x - .01 * hpx, y - .01 * hpx, .016 * hpx, '#c9d0dd'); }); }
    } else if (sp === 'zib') {
      const n = mid(.92), x = X(n[0], n[1], n[2]), y = Y(n[0], n[1], n[2]), p = .55 + .35 * Math.sin(t * 3);
      push(zT + .03, () => { ctx.save(); ctx.strokeStyle = `rgba(125,255,216,${p})`; ctx.lineWidth = .022 * hpx; ctx.shadowColor = '#7dffd8'; ctx.shadowBlur = .04 * hpx; ctx.beginPath(); ctx.ellipse(x, y, .08 * hpx, .025 * hpx, 0, 0, TAU); ctx.stroke(); ctx.restore(); });
      if (front) { const b = mid(.08), bx = X(b[0] + fx * .08, b[1] + fy * .08, b[2]), by = Y(b[0] + fx * .08, b[1] + fy * .08, b[2]);
        push(zT + .02, () => { ctx.save(); ctx.fillStyle = `rgba(125,255,216,${p})`; ctx.shadowColor = '#7dffd8'; ctx.shadowBlur = .03 * hpx; ctx.beginPath(); ctx.arc(bx, by, .022 * hpx, 0, TAU); ctx.fill(); ctx.restore(); }); }
    } else if (sp === 'vamp') {                                      // a high red-lined collar
      const n = mid(.95), x = X(n[0], n[1], n[2]), y = Y(n[0], n[1], n[2]);
      push(zT + .03, () => { ctx.fillStyle = '#06030a'; ctx.beginPath(); ctx.moveTo(x - .11 * hpx, y + .02 * hpx); ctx.lineTo(x - .13 * hpx, y - .1 * hpx); ctx.lineTo(x - .03 * hpx, y - .02 * hpx); ctx.lineTo(x + .03 * hpx, y - .02 * hpx); ctx.lineTo(x + .13 * hpx, y - .1 * hpx); ctx.lineTo(x + .11 * hpx, y + .02 * hpx); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#b0122e'; ctx.lineWidth = .012 * hpx; ctx.stroke(); if (front) { circ(x, y + .03 * hpx, .018 * hpx, '#b0122e'); } });
    } else if (sp === 'ghost') {                                     // a faint glow round the chest
      const c = mid(.5), x = X(c[0], c[1], c[2]), y = Y(c[0], c[1], c[2]), p = .18 + .1 * Math.sin(t * 2.5);
      push(zT + .03, () => { const g = ctx.createRadialGradient(x, y, 0, x, y, .2 * hpx); g.addColorStop(0, `rgba(190,255,225,${p})`); g.addColorStop(1, 'rgba(190,255,225,0)'); ctx.fillStyle = g; ctx.fillRect(x - .2 * hpx, y - .2 * hpx, .4 * hpx, .4 * hpx); });
    } else if (sp === 'teddy') {                                     // a bow tie, and two big buttons down the front
      const n = mid(.9), x = X(n[0], n[1], n[2]), y = Y(n[0], n[1], n[2]);
      if (front) push(zT + .03, () => { ctx.fillStyle = q.team || '#ff7aa8'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sd * .06 * hpx, y - .03 * hpx); ctx.lineTo(x + sd * .06 * hpx, y + .03 * hpx); ctx.fill(); } circ(x, y, .016 * hpx, shade(q.team || '#ff7aa8', -.25));
        for (const k of [.55, .3]) { const b = mid(k), bx = X(b[0] + fx * .09, b[1] + fy * .09, b[2]), by = Y(b[0] + fx * .09, b[1] + fy * .09, b[2]); circ(bx, by, .022 * hpx, '#f4e2b8'); circ(bx - .006 * hpx, by, .004 * hpx, '#6a4a2a'); circ(bx + .006 * hpx, by, .004 * hpx, '#6a4a2a'); } });
    } else if (sp === 'forge') {                                     // a hazard-striped chest plate with a furnace grille
      if (front) { const c = mid(.55), x = X(c[0] + fx * .09, c[1] + fy * .09, c[2]), y = Y(c[0] + fx * .09, c[1] + fy * .09, c[2]), p = .65 + .35 * Math.sin(t * 5);
        push(zT + .02, () => { ctx.fillStyle = '#1c1a1e'; rr(x - .07 * hpx, y - .05 * hpx, .14 * hpx, .1 * hpx, .015 * hpx); ctx.fill();
          for (let k = 0; k < 4; k++) { ctx.fillStyle = `rgba(255,${120 + k * 20},30,${p})`; ctx.fillRect(x - .055 * hpx, y - .035 * hpx + k * .022 * hpx, .11 * hpx, .011 * hpx); } }); }
      for (const sh of [9, 18]) { const x = X(F[sh], F[sh + 1], F[sh + 2] + .03), y = Y(F[sh], F[sh + 1], F[sh + 2] + .03);
        push(D(F[sh], F[sh + 1], F[sh + 2]) + .05, () => { ctx.fillStyle = '#ffb020'; rr(x - .05 * hpx, y - .03 * hpx, .1 * hpx, .06 * hpx, .012 * hpx); ctx.fill(); ctx.fillStyle = '#1c1a1e'; for (const k of [-1, 1]) ctx.fillRect(x + k * .022 * hpx - .008 * hpx, y - .03 * hpx, .016 * hpx, .06 * hpx); }); }
    } else if (sp === 'rokk') {
      for (const sh of [9, 18]) { const x = X(F[sh], F[sh + 1], F[sh + 2] + .03), y = Y(F[sh], F[sh + 1], F[sh + 2] + .03);
        push(D(F[sh], F[sh + 1], F[sh + 2]) + .05, () => { ctx.fillStyle = '#4a3a30'; ctx.beginPath(); ctx.ellipse(x, y, .06 * hpx, .035 * hpx, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#e8dcc0'; for (const k of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(x + k * .03 * hpx - .012 * hpx, y - .02 * hpx); ctx.lineTo(x + k * .03 * hpx, y - .075 * hpx); ctx.lineTo(x + k * .03 * hpx + .012 * hpx, y - .02 * hpx); ctx.fill(); } }); }
    }
  },
  /* the cheer squads' heads with their ribbons and headbands in a team's colour */
  cheerHeads(team) {
    const T2 = this._cheer || (this._cheer = []); let e = T2.find(q => q.c === team);
    if (!e) { const im = Art.img.cheer; e = { c: team, img: team ? Art._recolour(team, 0, 0, im.width, im.height, im, Art.img.cheer_kit) : im }; T2.unshift(e); T2.length = Math.min(3, T2.length); }
    return e.img;
  },
  /* the cheer outfit over the team shirt: a white chevron with a gold star, and for the girls a pleated skirt that
     flares as they jump (look.flare: 0..1) */
  cheerKit(look, F, items, q) {
    const { hpx, ca, sa, ce, se } = q, col = q.team || '#2f6bff', girl = look.cheer[0] === 'g';
    const X = p => (-sa * p[0] + ca * p[1]) * hpx, Y = p => (se * ca * p[0] + se * sa * p[1] - ce * p[2]) * hpx, D = p => ce * ca * p[0] + ce * sa * p[1] + se * p[2];
    const mid = k => [F[0] + (F[6] - F[0]) * k, F[1] + (F[7] - F[1]) * k, F[2] + (F[8] - F[2]) * k], zT = (D(mid(0)) + D(mid(1))) / 2;
    const a = mid(.18), b = mid(.82), ax = X(a), ay = Y(a), bx = X(b), by = Y(b), L = Math.hypot(bx - ax, by - ay) || 1, rot = Math.atan2(bx - ax, ay - by), w = .088 * hpx;
    const push = (z, fn) => items.push(Object.assign([z, null, 0, 0, 0, 0, 1, 1, 'kit'], { fn: () => { ctx.save(); ctx.translate(ax, ay); ctx.rotate(rot); fn(); ctx.restore(); } }));
    push(zT + .028, () => {
      const y = -L * .74; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
      for (const [c, d, lw] of [['rgba(10,16,60,.28)', .012, .034], ['#ffffff', 0, .032], ['#ffd23f', .034, .014]]) { ctx.strokeStyle = c; ctx.lineWidth = lw * hpx; ctx.beginPath(); ctx.moveTo(-w, y + d * hpx); ctx.lineTo(0, y + .075 * hpx + d * hpx); ctx.lineTo(w, y + d * hpx); ctx.stroke(); }
      star(0, y + .085 * hpx, .034 * hpx, '#ffd23f', '#a06a00');
    });
    if (!girl) return;
    const n = 9, fl = look.flare || 0, top = .098 * hpx, bot = (.15 + .05 * fl) * hpx, h = (.15 - .035 * fl) * hpx, sw = Math.sin(G.t * 9 + (look.ph || 0)) * .012 * hpx;
    push(zT + .05, () => {
      const at = i => { const u = i / n * 2 - 1, s = Math.sin(u * 1.45) / Math.sin(1.45); return [s * top, s * bot + sw, h * (1 - .13 * s * s) + (.012 + .02 * fl) * hpx * Math.sin(i * 2.1 + G.t * 11)]; };
      for (let i = 0; i < n; i++) {
        const p = at(i), r = at(i + 1), g = ctx.createLinearGradient(p[1], 0, r[1], 0), c = i % 2 ? '#f4f6ff' : col; g.addColorStop(0, shade(c, -.24)); g.addColorStop(.45, c); g.addColorStop(1, i % 2 ? '#ffffff' : shade(c, .16));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(p[0], 0); ctx.lineTo(r[0] + .6, 0); ctx.lineTo(r[1] + .6, r[2]); ctx.quadraticCurveTo((p[1] + r[1]) / 2, Math.max(p[2], r[2]) + .012 * hpx, p[1], p[2]); ctx.fill();
      }
      ctx.fillStyle = '#ffffff'; rr(-top - 1, -.016 * hpx, top * 2 + 2, .032 * hpx, .014 * hpx); ctx.fill(); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-top, -.004 * hpx, top * 2, .009 * hpx);
    });
  },
  /* How a creature moves (2026-12-10, the user: "some characters should hover, not run ... robots smooth ... Toyland
     jumping ... only humans do the hand movements, the others their own actions"). Running and walking become a float
     (ghosts, vampires, the jelly aliens), a glide on thrusters (robots) or a hop (teddies); cheering and moping become each
     kind's own act: a ghost spins up, a vampire swoops, a robot jets up and spins, a teddy bounces, a jelly wobbles, a rock
     beast stomps. Batting, bowling, throwing and catching keep the shared moves. Returns the pose to use and a body motion
     (x, y offset in heights, a lean, a squash) applied round the feet. */
  gait(sp, clip, t, rig) {
    const m = { x: 0, y: 0, r: 0, sx: 1, sy: 1 }, still = rig.clips.stand ? 'stand' : rig.clips.nstand ? 'nstand' : null;
    const loco = /^(run|runb|walk)$/.test(clip), cele = /^(cheer|emo_|victory)/.test(clip), sad = /^sad/.test(clip);
    const S = Math.sin, k = t * TAU, flip = u => { const c = Math.cos(u * TAU); return (c < 0 ? -1 : 1) * (.3 + .7 * Math.abs(c)); };   // a spin: never thinner than a third
    if (sp === 'ghost' || sp === 'vamp' || sp === 'zib') {               // floaters
      m.y = -.05 + S(t * 2.4) * .02;
      if (loco) { m.clip = still; m.t = 0; m.y = -.09 + S(k * .9) * .025; m.r = .1 * (clip === 'runb' ? -1 : 1); }
      else if (cele) { m.clip = still; m.t = 0; const u = t % 1.6 / 1.6;
        if (sp === 'ghost') { m.y = -.12 - S(u * Math.PI) * .18; m.sy = 1 + S(u * TAU) * .04; }                       // floats up (no spin: a 2D cut-out keeps its angle, 2026-12-13)
        else if (sp === 'vamp') { m.y = -.1 - S(u * Math.PI) * .22; m.sy = 1 + S(u * TAU * 2) * .04; }   // swoops up, upright
        else { m.y = -.08 - Math.abs(S(k * .9)) * .1; m.sx = 1 + S(k * 1.8) * .1; m.sy = 1 - S(k * 1.8) * .1; } }   // a happy wobble up
      else if (sad) { m.clip = still; m.t = 0; m.y = -.02 + S(t * 1.2) * .01; m.r = .12; m.sy = .94; }
      if (sp === 'zib') m.y *= .6;
    } else if (sp === 'bolt' || sp === 'forge') {                       // robots: smooth glides on thrusters
      m.y = sp === 'forge' ? 0 : S(t * 3) * .008;
      if (loco) { m.clip = still; m.t = 0; m.r = .08 * (clip === 'runb' ? -1 : 1); m.y = -.03 + S(k * 1.4) * .006; }
      else if (cele) { m.clip = still; m.t = 0; const u = t % 1.4 / 1.4; m.y = -S(u * Math.PI) * .2; m.sy = 1 + S(u * TAU) * .03; }   // jets up, upright
      else if (sad) { m.clip = still; m.t = 0; m.r = .1; m.sy = .95 + S(t * 8) * .01; }   // powers down
    } else if (sp === 'teddy') {                                          // teddies hop everywhere
      if (loco) { m.clip = still; m.t = 0; const h = Math.abs(S(k * 1.3)); m.y = -h * .12; m.sy = .9 + h * .14; m.sx = 1.08 - h * .1; m.r = .06 * (clip === 'runb' ? -1 : 1); }
      else if (cele) { m.clip = still; m.t = 0; const h = Math.abs(S(k * 1.1)); m.y = -h * .26; m.sy = .86 + h * .2; m.sx = 1.12 - h * .14; }
      else if (sad) { m.clip = still; m.t = 0; m.sy = .9; m.y = .01; m.r = S(t * 1.5) * .04; }
    } else if (sp === 'rokk') {                                           // rock beasts stomp
      if (cele) { m.clip = still; m.t = 0; const u = t % .9 / .9; m.y = -S(u * Math.PI) * .1; m.sy = u > .85 ? .92 : 1; m.sx = u > .85 ? 1.06 : 1; }
      else if (sad) { m.clip = still; m.t = 0; m.sy = .92; }
    }
    if (!m.clip) delete m.clip;
    return m;
  },
  /* Draw a character. (X, Y): where its root stands on screen. hpx: pixels per unit of its height (cap top to floor).
     o.az / o.el: camera around the character (az 90 = facing the camera, 0 = facing screen right, -90 = facing away, 180 = screen left)
     o.team: kit colour   o.mirror: flip left to right (left-arm bowler)   o.bat: bat blade colour or null   o.alpha, o.rot, o.sx, o.sy
     o.fem: a batter drawn as the female hero (rig 'heroine': same skeleton and clips, her own art)
     o.look.sp: a Galactic Tour alien (data.js PLANETS): the body as drawn, its own head from assets/aliens.js in place of his */
  draw(rigName, clipName, t, X, Y, hpx, o) {
    o = o || {}; if (rigName === 'hero' && o.fem && RIG.heroine) rigName = 'heroine';
    const AL = o.look && o.look.sp && window.ALIENS && Art.img.aliens ? ALIENS.sp[o.look.sp + (o.look.v || '')] || ALIENS.sp[o.look.sp] : null;   // aliens keep their own look whoever you play as (one of four heads)
    if (!o.asIs && !AL && typeof heroFem === 'function' && heroFem() && RIG[this.WOMEN[rigName]]) rigName = this.WOMEN[rigName];
    const CH = o.look && o.look.cheer && window.CHEER && Art.img.cheer ? CHEER.h[o.look.cheer] : null;      // a cheer girl or boy: her own head and outfit on the shared body
    const rig = RIG[rigName]; let c = rig.clips[clipName] || rig.clips.stand || rig.clips.nstand || rig.clips.wait;
    const mot = AL ? this.gait(o.look.sp, clipName, t, rig) : null;      // creatures move their own way (no human running or arm-waving)
    if (mot && mot.clip) { clipName = mot.clip; c = rig.clips[clipName] || c; t = mot.t; }
    let F = this.sample(c, t);
    let mem = null;
    if (o.st && !o.mix) {                                   // o.st: an object that remembers this character's last clip, so a change of clip blends over 0.25 s
      const s = o.st._pz || (o.st._pz = {}); mem = s.vm || (s.vm = { T: {}, P: {}, H: {} });
      if (s.c !== clipName) { if (s.c && rig.clips[s.c]) { s.pc = s.c; s.pt = s.t; s.at = G.t; } s.c = clipName; }
      s.t = t; if (s.pc && G.t - s.at < .25) o = Object.assign({}, o, { mix: [s.pc, s.pt + (G.t - s.at), 1 - (G.t - s.at) / .25] });   // the old clip keeps playing as it fades
    }
    if (o.mix) {                                            // o.mix: [clip, time, amount] blends toward a second pose (smooth changes between clips)
      const A = this._bufA || (this._bufA = new Float32Array(73)); for (let q = 0; q < 73; q++) A[q] = F[q];
      const F2 = this.sample(rig.clips[o.mix[0]], o.mix[1], this._bufB || (this._bufB = new Float32Array(73))), k = E.io(clamp(o.mix[2], 0, 1)); for (let q = 0; q < 72; q++) A[q] += (F2[q] - A[q]) * k;
      F = A;
    }
    const az = (o.az === undefined ? 90 : o.az) * .0174533, el = (o.el === undefined ? 14 : o.el) * .0174533;
    const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
    const px = i => (-sa * F[i] + ca * F[i + 1]) * hpx, py = i => (se * ca * F[i] + se * sa * F[i + 1] - ce * F[i + 2]) * hpx, dz = i => ce * ca * F[i] + ce * sa * F[i + 1] + se * F[i + 2];
    const img = this.atlas(rigName, o.team, o.look), items = [];
    this.hands = [15, 24].map(h => [X + px(h) * (o.mirror ? -1 : 1) * (o.sx || 1), Y + py(h) * (o.sy || 1)]);   // where the hands are on screen (the cheer squads' pom-poms)
    const ex = rig.views.front && rig.views.front.parts.expr0 ? this.exprOf(clipName, o) : -1;      // which expression head (front view)
    // o.lock: one view of the art for the body and limbs (batting from behind: no part swaps to another view mid-shot)
    const vT = o.lock ? [o.lock, !!o.lockM] : this.view(F[48], F[49], ca, sa, 0, mem && mem.T), vP = o.lock ? [o.lock, !!o.lockM] : this.view(F[45], F[46], ca, sa, 0, mem && mem.P), vH = o.lock ? [o.lock, !!o.lockM] : this.view(F[51], F[52], ca, sa, 1, mem && mem.H);
    const part = (v, name, s, ia, ib, opt) => {
      const V = rig.views[v[0]] || rig.views.front, side = v[0] === 'side' && !!rig.views.side;   // the umpire has a front view only
      if (AL && (o.look.sp === 'bolt' || o.look.sp === 'ghost') && /^(uleg|lleg|foot)/.test(name)) return;   // the robot has no legs: he rolls on a hover ball
      if (AL && /^(uarm|larm)/.test(name)) return;                               // nor human arms: alienArms draws tentacles, robot arms or clawed limbs
      if (CH && name === 'head') v = ['front', 0];
      const ah = (AL || CH) && name === 'head', p = ah ? CH || AL[v[0]] || AL.front : V.parts[(name === 'head' && ex >= 0 && v[0] === 'front' ? 'expr' + ex : name) + (s ? '_' + (side ? 'r' : s) : '')]; if (!p) return;
      const k = hpx / V.H * (ah ? CH ? 1 / CHEER.s : AL.u / ALIENS.ppu : 1); let ax = px(ia), ay = py(ia), dx, dy;      // an alien head: its atlas pixels scaled to the rig's
      if (opt && opt.dir !== undefined) { dx = (-sa * F[opt.dir] + ca * F[opt.dir + 1]); dy = (se * ca * F[opt.dir] + se * sa * F[opt.dir + 1] - ce * F[opt.dir + 2]); } else { dx = px(ib) - ax; dy = py(ib) - ay; }
      const L = Math.hypot(dx, dy), art = Math.atan2(p[7] - p[5], p[6] - p[4]), al = Math.hypot(p[6] - p[4], p[7] - p[5]);
      let ang = art, sA = k;
      if (opt && opt.dir !== undefined) {                     // direction only (head, feet): keep the art's own angle when the vector points at the camera
        if (L > opt.min && (!opt.sideOnly || side)) { ang = Math.atan2(dy, dx); if (opt.damp) { let d = ang - art; d = Math.atan2(Math.sin(d), Math.cos(d)); ang = art + d * opt.damp; } }
      }
      else { if (L > 1e-3) ang = Math.atan2(dy, dx); sA = clamp(L / al, k * (opt ? opt.lo : .34), k * 1.25); }  // bones: foreshorten along the bone
      items.push([(dz(ia) + (ib === undefined ? dz(ia) : dz(ib))) / 2 + this.BIAS[name] + (opt && opt.z || 0), p, ax, ay, ang, art, sA, k * (v[1] ? -1 : 1), name + s, v[0], ah ? CH ? this.cheerHeads(o.team) : Art.img.aliens : null]);
    };
    const split = o.lock === 'back' && (rig.views[vT[0]] || {}).parts && rig.views[vT[0]].parts.chest;   // batting from behind: hips and chest are two bones, so he bends and turns over his legs
    if (split) { part(vP, 'hips', '', 0, 3, { lo: .7 }); part(vT, 'chest', '', 3, 6, { lo: .78 }); } else part(vT, 'torso', '', 0, 6, { lo: .78 });
    part(vH, 'head', '', 6, undefined, { dir: 54, min: .25, damp: .6 });      // big heads read better held a little more upright than the neck
    const hi = items[items.length - 1];                      // her ponytail: hung from the helmet (or cap) and swinging on a spring
    if (hi && hi[8] === 'head' && !CH) {
      const V = rig.views[hi[9]] || {}, tp = V.parts && V.parts.tail, ta = V.tailAt;
      if (tp && ta) {
        const c0 = Math.cos(-hi[5]), s0 = Math.sin(-hi[5]), x = (ta[0] * c0 - ta[1] * s0) * hi[6], y = (ta[0] * s0 + ta[1] * c0) * hi[7];
        const c1 = Math.cos(hi[4]), s1 = Math.sin(hi[4]), rx = hi[2] + x * c1 - y * s1, ry = hi[3] + x * s1 + y * c1;
        const th = this.tailSwing(o.st && (o.st._tail || (o.st._tail = {})), X + rx, Y + ry, hi[4] - hi[5], hpx);
        items.push([hi[0] + (hi[9] === 'back' ? .006 : -.006), tp, rx, ry, hi[4] + th, hi[5], hi[6], hi[7], 'tail', hi[9]]);
      }
    }
    for (const [s, sh, hj] of [['r', 9, 27], ['l', 18, 36]]) {
      part(vT, 'uarm', s, sh, sh + 3); part(vT, 'larm', s, sh + 3, sh + 6);
      part(vP, 'uleg', s, hj, hj + 3); part(vP, 'lleg', s, hj + 3, hj + 6);
      part(vP, 'foot', s, hj + 6, undefined, { dir: s === 'r' ? 57 : 60, min: .32, sideOnly: 1 });   // shoes seen from the front or back keep their drawn angle
    }
    if (AL) { const q = { hpx, ca, sa, ce, se, team: o.team }; this.alienBody(o.look, clipName, F, items, q); this.alienArms(o.look, F, items, q); this.alienKit(o.look, F, items, q); }
    if (CH) this.cheerKit(o.look, F, items, { hpx, ca, sa, ce, se, team: o.team });
    let backHands = null;
    if (o.lock === 'back') {                                 // seen from behind. In the stance his hands (and the bat) are behind his body; in a shot (o.batFront) the gloves and bat come in front of it
      const tz = (items.find(it => it[8] === 'torso' || it[8] === 'chest') || [0])[0], far = dz(9) < dz(18) ? 'r' : 'l';   // the arm on the far side of his body
      for (const it of items) {
        if (!/^(uarm|larm)/.test(it[8])) continue;
        if (it[8].endsWith(far)) { it[0] = Math.min(it[0], tz - .03); continue; }   // the far arm reaches round in front of his chest: from behind it is hidden by his body
        if (o.batFront) {                                         // the near arm comes down his side, in front...
          const short = it[6] / Math.abs(it[7]) < (/^larm/.test(it[8]) ? .68 : .55);               // ...unless it points away into his chest (it would show as a stub): then it is hidden too
          it[0] = short ? Math.min(it[0], tz - .03) : Math.max(it[0], tz + .03 + (/^larm/.test(it[8]) ? .01 : 0)); continue;
        }
        const h = it[8].endsWith('r') ? 15 : 24, ahead = (F[h] - F[3]) * F[48] + (F[h + 1] - F[4]) * F[49] + (F[h + 2] - F[5]) * F[50];
        const low = F[h + 2] < (F[11] + F[20]) / 2 - .09;          // below the shoulders (a raised bat's hands stay in view)
        if (ahead > .03 && low) it[0] = Math.min(it[0], tz - .03);
      }
      const near = items.filter(it => /^larm/.test(it[8]) && !it[8].endsWith(far)).map(it => it[0]);
      backHands = o.batFront && near.length ? near[0] : Math.min(...items.filter(it => /^larm/.test(it[8])).map(it => it[0]));   // the bat goes just under the near glove (shots) or under both (stance): the handle is hidden
    }
    const rk = mem && mem.rk;                                // layering hysteresis: two parts at nearly the same depth keep last frame's order, so an arm
    items.sort((p, q) => { const d = p[0] - q[0]; if (rk && Math.abs(d) < .022) { const a = rk[p[8]], b = rk[q[8]]; if (a !== undefined && b !== undefined) return a - b; } return d; });   // can't flicker in front of and behind the body
    if (mem) { const r = mem.rk = {}; items.forEach((it, i) => { r[it[8]] = i; }); }
    if (mot) for (const h of this.hands) { h[0] += mot.x * hpx; h[1] += mot.y * hpx; }
    ctx.save(); ctx.translate(X, Y);
    if (o.rot) ctx.rotate(o.rot);
    if (o.mirror || o.sx || o.sy) ctx.scale((o.mirror ? -1 : 1) * (o.sx || 1), o.sy || 1);
    if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    if (AL && o.look.sp === 'ghost') ctx.globalAlpha *= .88;                // a ghost: a little see-through
    if (mot) { ctx.translate(mot.x * hpx, mot.y * hpx); if (mot.r) ctx.rotate(mot.r); if (mot.sx !== 1 || mot.sy !== 1) ctx.scale(mot.sx, mot.sy); }
    let bat = null, ball = null;
    if (c.bat && rig.bat) {                                 // the bat: the shop render, laid from the bottom hand to the toe, thinner when seen edge-on
      const bi = 63, gx = px(bi), gy = py(bi), tx = gx + (-sa * F[66] + ca * F[67]) * this.BAT_LEN * hpx, ty = gy + (se * ca * F[66] + se * sa * F[67] - ce * F[68]) * this.BAT_LEN * hpx;
      const b = rig.bat, al = Math.hypot(b[2] - b[0], b[3] - b[1]), kb = this.BAT_LEN * hpx / al, face = Math.abs(ce * ca * F[69] + ce * sa * F[70] + se * F[71]);
      this.tip = [X + tx * (o.mirror ? -1 : 1) * (o.sx || 1), Y + ty * (o.sy || 1)]; this.grip = [X + gx * (o.mirror ? -1 : 1) * (o.sx || 1), Y + gy * (o.sy || 1)];
      bat = { z: dz(bi) + (ce * ca * F[66] + ce * sa * F[67] + se * F[68]) * this.BAT_LEN * .4 - .012, gx, gy,   // layered by the middle of the blade, not the hands
         ang: Math.atan2(ty - gy, tx - gx), art: Math.atan2(b[3] - b[1], b[2] - b[0]), sA: Math.max(kb * .22, Math.hypot(tx - gx, ty - gy) / al), sC: kb * (.5 + .5 * face) };
      if (backHands !== null && isFinite(backHands)) {             // from behind: the gloves cover the handle
        bat.z = backHands - .004;
        const al = Math.hypot(b[2] - b[0], b[3] - b[1]), L = Math.hypot(F[66], F[67], F[68]) || 1, top = Math.max(...[15, 24].map(h => -((F[h] - F[63]) * F[66] + (F[h + 1] - F[64]) * F[67] + (F[h + 2] - F[65]) * F[68]) / L));
        bat.shift = al * .09;                                       // the blade starts at the bottom glove (no bare handle below the hands)
        bat.clip = Math.max(0, top) / this.BAT_LEN * al + al * .03;   // and nothing of the handle beyond the top glove
      }
    }
    this.ballAt = null;
    if (F[72]) {                                            // ball in hand: 1 = right hand, 2 = left (o.noBall hides it while the game draws it in flight)
      const hb = F[72] > 1.5 ? 24 : 15, eb = hb - 3;   // (o.ballK / o.ballZ: the home screen tucks it into the glove, fingers over it)
      const bk = o.ballK !== undefined ? o.ballK : .18; ball = { z: dz(hb) + (o.ballZ !== undefined ? o.ballZ : .03), x: px(hb) + (px(hb) - px(eb)) * bk, y: py(hb) + (py(hb) - py(eb)) * bk };
      this.ballAt = [X + ball.x * (o.mirror ? -1 : 1) * (o.sx || 1), Y + ball.y * (o.sy || 1)];
      if (o.noBall) ball = null;
    }
    const extras = () => {
      if (bat) { const fr = ART.cast.frames.bat, b = rig.bat; ctx.save(); ctx.translate(bat.gx, bat.gy); ctx.rotate(bat.ang); ctx.scale(bat.sA, bat.sC);
        if (bat.clip !== undefined) { ctx.beginPath(); ctx.rect(-bat.clip, -300, 3000, 600); ctx.clip(); ctx.translate(-bat.shift, 0); }
        ctx.rotate(-bat.art); ctx.drawImage(Art.bat(o.bat || null), 0, 0, fr.w, fr.h, -b[0], -b[1], fr.w, fr.h); ctx.restore(); bat = null; }
    };
    for (const it of items) {
      if (bat && bat.z <= it[0]) extras();
      if (ball && ball.z <= it[0]) { drawBall(ball.x, ball.y, Math.max(2, .031 * hpx), o.red !== false, true); ball = null; }
      if (it.fn) { it.fn(); continue; }
      const p = it[1];
      ctx.save(); ctx.translate(it[2], it[3]); ctx.rotate(it[4]); ctx.scale(it[6], it[7]); ctx.rotate(-it[5]);
      ctx.drawImage(it[10] || img, p[0], p[1], p[2], p[3], -p[4], -p[5], p[2], p[3]);
      if ((it[8] === 'torso' || it[8] === 'chest') && it[9] === 'back' && rig.num && !AL) this.shirtNumber(it[8] === 'chest' ? rig.numC : rig.num, o, (it[7] < 0) !== !!o.mirror);   // his number on his back
      ctx.restore();
    }
    extras(); if (ball) drawBall(ball.x, ball.y, Math.max(2, .031 * hpx), o.red !== false, true);
    ctx.restore();
  }
};
