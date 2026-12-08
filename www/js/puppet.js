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
  /* Draw a character. (X, Y): where its root stands on screen. hpx: pixels per unit of its height (cap top to floor).
     o.az / o.el: camera around the character (az 90 = facing the camera, 0 = facing screen right, -90 = facing away, 180 = screen left)
     o.team: kit colour   o.mirror: flip left to right (left-arm bowler)   o.bat: bat blade colour or null   o.alpha, o.rot, o.sx, o.sy
     o.fem: a batter drawn as the female hero (rig 'heroine': same skeleton and clips, her own art)
     o.look.sp: a Galactic Tour alien (data.js PLANETS): the body as drawn, its own head from assets/aliens.js in place of his */
  draw(rigName, clipName, t, X, Y, hpx, o) {
    o = o || {}; if (rigName === 'hero' && o.fem && RIG.heroine) rigName = 'heroine';
    const AL = o.look && o.look.sp && window.ALIENS && Art.img.aliens ? ALIENS.sp[o.look.sp] : null;   // aliens keep their own look whoever you play as
    if (!o.asIs && !AL && typeof heroFem === 'function' && heroFem() && RIG[this.WOMEN[rigName]]) rigName = this.WOMEN[rigName];
    const rig = RIG[rigName], c = rig.clips[clipName] || rig.clips.stand || rig.clips.nstand || rig.clips.wait; let F = this.sample(c, t);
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
    const ex = rig.views.front && rig.views.front.parts.expr0 ? this.exprOf(clipName, o) : -1;      // which expression head (front view)
    // o.lock: one view of the art for the body and limbs (batting from behind: no part swaps to another view mid-shot)
    const vT = o.lock ? [o.lock, !!o.lockM] : this.view(F[48], F[49], ca, sa, 0, mem && mem.T), vP = o.lock ? [o.lock, !!o.lockM] : this.view(F[45], F[46], ca, sa, 0, mem && mem.P), vH = o.lock ? [o.lock, !!o.lockM] : this.view(F[51], F[52], ca, sa, 1, mem && mem.H);
    const part = (v, name, s, ia, ib, opt) => {
      const V = rig.views[v[0]] || rig.views.front, side = v[0] === 'side' && !!rig.views.side;   // the umpire has a front view only
      const ah = AL && name === 'head', p = ah ? AL[v[0]] || AL.front : V.parts[(name === 'head' && ex >= 0 && v[0] === 'front' ? 'expr' + ex : name) + (s ? '_' + (side ? 'r' : s) : '')]; if (!p) return;
      const k = hpx / V.H * (ah ? AL.u / ALIENS.ppu : 1); let ax = px(ia), ay = py(ia), dx, dy;      // an alien head: its atlas pixels scaled to the rig's
      if (opt && opt.dir !== undefined) { dx = (-sa * F[opt.dir] + ca * F[opt.dir + 1]); dy = (se * ca * F[opt.dir] + se * sa * F[opt.dir + 1] - ce * F[opt.dir + 2]); } else { dx = px(ib) - ax; dy = py(ib) - ay; }
      const L = Math.hypot(dx, dy), art = Math.atan2(p[7] - p[5], p[6] - p[4]), al = Math.hypot(p[6] - p[4], p[7] - p[5]);
      let ang = art, sA = k;
      if (opt && opt.dir !== undefined) {                     // direction only (head, feet): keep the art's own angle when the vector points at the camera
        if (L > opt.min && (!opt.sideOnly || side)) { ang = Math.atan2(dy, dx); if (opt.damp) { let d = ang - art; d = Math.atan2(Math.sin(d), Math.cos(d)); ang = art + d * opt.damp; } }
      }
      else { if (L > 1e-3) ang = Math.atan2(dy, dx); sA = clamp(L / al, k * (opt ? opt.lo : .34), k * 1.25); }  // bones: foreshorten along the bone
      items.push([(dz(ia) + (ib === undefined ? dz(ia) : dz(ib))) / 2 + this.BIAS[name] + (opt && opt.z || 0), p, ax, ay, ang, art, sA, k * (v[1] ? -1 : 1), name + s, v[0], ah ? Art.img.aliens : null]);
    };
    const split = o.lock === 'back' && (rig.views[vT[0]] || {}).parts && rig.views[vT[0]].parts.chest;   // batting from behind: hips and chest are two bones, so he bends and turns over his legs
    if (split) { part(vP, 'hips', '', 0, 3, { lo: .7 }); part(vT, 'chest', '', 3, 6, { lo: .78 }); } else part(vT, 'torso', '', 0, 6, { lo: .78 });
    part(vH, 'head', '', 6, undefined, { dir: 54, min: .25, damp: .6 });      // big heads read better held a little more upright than the neck
    const hi = items[items.length - 1];                      // her ponytail: hung from the helmet (or cap) and swinging on a spring
    if (hi && hi[8] === 'head') {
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
    ctx.save(); ctx.translate(X, Y);
    if (o.rot) ctx.rotate(o.rot);
    if (o.mirror || o.sx || o.sy) ctx.scale((o.mirror ? -1 : 1) * (o.sx || 1), o.sy || 1);
    if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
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
      const hb = F[72] > 1.5 ? 24 : 15, eb = hb - 3;
      ball = { z: dz(hb) + .03, x: px(hb) + (px(hb) - px(eb)) * .18, y: py(hb) + (py(hb) - py(eb)) * .18 };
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
      const p = it[1];
      ctx.save(); ctx.translate(it[2], it[3]); ctx.rotate(it[4]); ctx.scale(it[6], it[7]); ctx.rotate(-it[5]);
      ctx.drawImage(it[10] || img, p[0], p[1], p[2], p[3], -p[4], -p[5], p[2], p[3]);
      if ((it[8] === 'torso' || it[8] === 'chest') && it[9] === 'back' && rig.num) this.shirtNumber(it[8] === 'chest' ? rig.numC : rig.num, o, (it[7] < 0) !== !!o.mirror);   // his number on his back
      ctx.restore();
    }
    extras(); if (ball) drawBall(ball.x, ball.y, Math.max(2, .031 * hpx), o.red !== false, true);
    ctx.restore();
  }
};
