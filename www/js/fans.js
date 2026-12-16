'use strict';
/* Guests at the ground (2026-12-16, the user: "we have free rigs ... include them and place them inside the game"):
   twelve characters from the user's free rigs, posed and rendered in build/rigs (assets/fans.webp): fans, two officers
   on duty, robots, a bear and a bird. They stand behind the rope, jump about for a four, a six or a wicket, and one of
   them joins the cheer squad (cheer.js). Looks only; the cricketers stay as they are. */
const Guests = {
  KS: ['cap', 'bear', 'finch', 'jacket', 'pinkbot', 'stripes', 'officer', 'kid', 'cop', 'robot', 'astro', 'hoodie'],
  /* one guest, feet at x, y, h tall; sh: how dark the shadow is */
  draw(k, clip, t, x, y, h, sh = 1) {
    const D = window.FANS, im = Art.img.fans; if (!D || !im) return;
    const L = D.f[k][clip], f = L[Math.floor(Math.max(0, t) * (clip === 'cheer' ? 13 : 3)) % L.length], s = h / D.h;
    ctx.fillStyle = `rgba(0,0,0,${.28 * sh})`; ctx.beginPath(); ctx.ellipse(x, y, h * .2, h * .05, 0, 0, TAU); ctx.fill();
    ctx.drawImage(im, f[0], f[1], f[2], f[3], x - f[4] * s, y - f[5] * s, f[2] * s, f[3] * s);
  },
  /* who is at this match: shuffled once a match, an officer always among the first few */
  cast(m) { if (!m._gst) { const a = this.KS.filter(k => k !== 'cop').map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(v => v[1]); a.splice(2, 0, 'cop'); m._gst = a; } return m._gst; },
  joy(m) { return m.cheerT > 0 || !!m.squad || !!(m.hit && m.hit.done && /^(six|four|catch)$/.test(m.hit.ev.type)); },
  /* behind the boundary, beyond the bowler: three each side, clear of the pitch */
  far(m, rope) {
    const c = this.cast(m), joy = this.joy(m); if (m.cfg.opp && m.cfg.opp.planet) return;      // an alien ground has its own crowd
    [34, 104, 176, 544, 616, 688].forEach((x, i) => { const j = joy ? Math.abs(Math.sin(G.t * 7 + i * 1.3)) * 9 : 0; this.draw(c[i], joy ? 'cheer' : 'idle', G.t + i * .37, x, rope - 5 - j, 58, 1 - j * .05); });
  },
  /* all round the rope in the top view */
  ring(m) {
    const c = this.cast(m), joy = this.joy(m), n = 14; if (m.cfg.opp && m.cfg.opp.planet) return;
    Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * TAU; return [TD.y(FLD.cz) + Math.sin(a) * (FLD.b + 3) * TD.k, 360 + Math.cos(a) * (FLD.a + 3) * TD.k, i]; }).sort((p, q) => p[0] - q[0]).forEach(([y, x, i]) => {
      const j = joy ? Math.abs(Math.sin(G.t * 7 + i * 1.3)) * 6 : 0; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y + 8, 17, 9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = ['#ffd23f', '#5ec8ff', '#ff8fb0', '#7be08a'][i % 4]; ctx.beginPath(); ctx.ellipse(x, y + 8, 14, 7, 0, 0, TAU); ctx.fill();      // a bright mat each, so they stand out from the crowd
      this.draw(c[i % 12], joy ? 'cheer' : 'idle', G.t + i * .37, x, y + 9 - j, 50);
    });
  }
};
