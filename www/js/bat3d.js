'use strict';
/* THE 3D BATTER. The striker seen from behind (the batting camera) is drawn from frames rendered in Blender from a
   rigged 3D model of the hero (art/3d/Sixer_Storm_Batter_v2.blend, tools/blender/batter3d_*.py), so his arms, bat and
   body always overlap correctly: no cut-out seams. Frames come with a recolour mask (assets/bat3d_<n>_m.webp: R the
   shading, G the material), so every batter still wears his team's kit, his own skin tone and hair, and the shop bat.
   Two sets: bat3d (him) and bat3df (her: the same model with her ponytail). The puppet (puppet.js) still draws the
   batter everywhere else: walking in and out, emotes, and from the bowler's end. */
const Bat3D = {
  _cache: new Map(), _cv: null,
  SETS: ['bat3d', 'bat3df', 'bat3dv', 'bat3dvf'],
  /* fem: her set; v: from the bowler's end (bat3dv, bat3dvf: the stick-style shots) rather than from behind */
  data(fem, v) { const n = 'bat3d' + (v ? 'v' : '') + (fem ? 'f' : ''); return { D: window[n.toUpperCase()], n }; },
  ok(fem, v) { const { D, n } = this.data(fem, v); if (!D) return false; for (let p = 0; p < D.pages; p++) { const a = Art.img[n + '_' + p], b = Art.img[n + '_' + p + '_m']; if (!a || !a.complete || !a.naturalWidth || !b || !b.complete) return false; } return true; },
  has(clip, fem, v) { const { D } = this.data(fem, v); return !!(D && D.clips[clip]); },
  LOOPS: { stance: 1, wait: 1, ready: 1 },
  /* the frame of a clip at time t: loops wrap, the rest hold their last frame */
  pick(D, clip, t) {
    const C = D.clips[clip], F = C.f; if (F.length === 1) return F[0];
    if (this.LOOPS[clip]) t = ((t % C.dur) + C.dur) % C.dur;
    let best = F[0];
    for (const f of F) { if (f[0] <= t + .001) best = f; else break; }
    return best;
  },
  /* a frame in a team's kit, a player's skin and hair and a bat's colour (cached: a few dozen frames in play at most) */
  tinted(S, f, o) {
    const look = o.look || {}, num = o.num === undefined || o.num === null ? '' : String(o.num);
    const key = S.n + f[1] + ':' + f[2] + ':' + f[3] + '|' + (o.team || '') + '|' + (look.skin || '') + (look.hair || '') + '|' + (o.bat || '') + '|' + num + (o.mirror ? 'm' : '');
    let c = this._cache.get(key);
    if (c) { this._cache.delete(key); this._cache.set(key, c); return c; }
    const w = f[4], h = f[5], img = Art.img[S.n + '_' + f[1]], msk = Art.img[S.n + '_' + f[1] + '_m'];
    c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.drawImage(img, f[2], f[3], w, h, 0, 0, w, h);
    const cols = { 40: o.team, 90: look.skin, 140: look.hair, 190: o.bat };
    const N = num && f.length >= 20 ? this.numberLayer(S.D, f, num, o) : null;
    if (cols[40] || cols[90] || cols[140] || cols[190] || N) {
      const m = this._cv || (this._cv = document.createElement('canvas')); if (m.width < w) m.width = w; if (m.height < h) m.height = h;
      const mx = m.getContext('2d', { willReadFrequently: true }); mx.clearRect(0, 0, w, h); mx.drawImage(msk, f[2], f[3], w, h, 0, 0, w, h);
      const M = mx.getImageData(0, 0, w, h).data, I = x.getImageData(0, 0, w, h), P = I.data, rgb = {};
      for (const k in cols) if (cols[k]) { const v = parseInt(cols[k].slice(1), 16); rgb[k] = [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; }
      for (let i = 0; i < P.length; i += 4) {
        const id = M[i + 1]; if (!id) continue;
        const cc = rgb[id < 65 ? 40 : id < 115 ? 90 : id < 165 ? 140 : 190];
        if (cc) {
          const s = M[i] / 255;                                  // hard light: the colour, darkened or lifted by the shading
          for (let j = 0; j < 3; j++) { const b = cc[j]; P[i + j] = 255 * (s < .5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s)); }
        }
        if (N && M[i + 2] && N[i + 3]) {                         // his number, where the back of his shirt shows, shaded with it
          const a = N[i + 3] / 255, sh = Math.min(1.25, .55 + M[i] / 255 * .9);
          for (let j = 0; j < 3; j++) P[i + j] = P[i + j] * (1 - a) + Math.min(255, N[i + j] * sh) * a;
        }
      }
      x.putImageData(I, 0, 0);
    }
    this._cache.set(key, c);
    if (this._cache.size > 48) this._cache.delete(this._cache.keys().next().value);
    return c;
  },
  /* his shirt number laid on the frame's number plate (the four corners the bake recorded), as pixels to blend in */
  numberLayer(D, f, num, o) {
    const k = D.scale, q = i => [(f[12 + i * 2] - f[6]) * k, (f[13 + i * 2] - f[7]) * k];
    const BL = q(0), BR = q(1), TL = q(2), ax = [BR[0] - BL[0], BR[1] - BL[1]], ay = [BL[0] - TL[0], BL[1] - TL[1]];
    if (ax[0] * ay[1] - ax[1] * ay[0] < 40) return null;           // the back turned away from us, or edge-on
    const w = f[4], h = f[5], cv = this._nc || (this._nc = document.createElement('canvas')); if (cv.width < w) cv.width = w; if (cv.height < h) cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(ax[0] / 100, ax[1] / 100, ay[0] / 100, ay[1] / 100, TL[0], TL[1]);   // a 100 x 100 square on the plate
    if (o.mirror) { g.translate(100, 0); g.scale(-1, 1); }       // drawn mirrored, so it reads right once the frame is flipped
    const t = o.team ? parseInt(o.team.slice(1), 16) : 0, light = o.team && (.299 * (t >> 16) + .587 * (t >> 8 & 255) + .114 * (t & 255)) > 170;
    g.font = '900 ' + (num.length > 1 ? 70 : 78) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = 'rgba(10,20,70,.35)'; g.strokeText(num, 50, 54, 96);
    g.fillStyle = light ? '#1e2e76' : '#f5cf37'; g.fillText(num, 50, 54, 96);
    g.setTransform(1, 0, 0, 1, 0, 0);
    return g.getImageData(0, 0, w, h).data;
  },
  /* draw the batter at the game position (X, Y) of his feet. o: fem (her set), team, look, bat (blade colour), num, mirror (left-hander),
     alpha. Sets Puppet.tip / Puppet.grip (the bat's toe and bottom hand) as the puppet does. */
  draw(clip, t, X, Y, o) {
    const S = this.data(o.fem, o.v), D = S.D, f = this.pick(D, clip, t), k = 1 / D.scale, dx = X - D.x0, dy = Y - D.y0;
    const img = this.tinted(S, f, o), w = f[4] * k, h = f[5] * k;
    const at = (px, py) => o.mirror ? [720 - px + (X - (720 - D.x0)), py + dy] : [px + dx, py + dy];
    ctx.save(); if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    if (o.mirror) { const p = at(f[6], f[7]); ctx.translate(p[0], p[1]); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w, h); }
    else ctx.drawImage(img, f[6] + dx, f[7] + dy, w, h);
    ctx.restore();
    Puppet.tip = at(f[8], f[9]); Puppet.grip = at(f[10], f[11]);
  }
};
