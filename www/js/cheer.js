'use strict';
/* Cheer squads and emoji reactions (2026-12-10, the user: "cheer girls and cheer boys when he hits a 4 and a 6, and the
   bowling team ... and emojis coming").
   On a four or a six the batting side's squad springs up from the bottom corners and dances with pom-poms; on a wicket
   it is the fielding side's squad. A win brings out the winners' squad. The dancers are never the cricketers (2026-12-16):
   cheer girls and cheer boys with their own heads (assets/cheer.webp, build/cheer) and outfits in the team's colour, four
   of the six picked each time, with two creature mascots jumping behind them: from any world for an Earth side, its own
   kind for a creature side, which also has one of its own in the front row.
   A shower of emoji reactions floats up the screen with them. Drawn over the field, under the HUD and the banner. */
const CHEER_EMO = {
  six: ['🔥', '🤩', '🎉', '💥', '🙌', '😱', '🚀', '💯'],
  four: ['👏', '😍', '🎊', '👍', '🔥', '⚡', '🙌'],
  wk: ['😱', '😮', '💔', '🙈', '🎯', '👋', '🤯'],
  win: ['🏆', '🎉', '🥳', '🎊', '👑', '🤩', '💯']
};
const CHEER_CLIPS = ['cheer_wide', 'cheer', 'cheer_clap', 'cheer_fist', 'cheer_point'];
const CHEER_CAST = { g0: ['#f0c4a2', 1], g1: ['#875234', 4], g2: ['#f0c4a2', 1], b0: ['#d49a6e', 2], b1: ['#5a3622', 5], b2: ['#b07650', 3] };   // their skin (arms)
function cheerCast(sp) {                                     // who comes out: front row of four, then the two mascots
  const sh = a => a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(v => v[1]), g = sh(['g0', 'g1', 'g2']), b = sh(['b0', 'b1', 'b2']);
  const p = k => ({ rig: k[0] === 'g' ? 'playerf' : 'player', look: { cheer: k, skin: CHEER_CAST[k][0], k: 'ch' + CHEER_CAST[k][1], ph: Math.random() * 6 } }), al = (t, i) => ({ rig: 'player', look: alienLook(t, i) }), v = randi(0, 3);
  const row = [p(g[0]), p(b[0]), p(g[1]), p(b[1])], mk = sp ? [sp, sp] : sh(PLANETS.slice()).slice(0, 2);
  if (Math.random() < .5) row.reverse();
  if (sp) row[Math.random() < .5 ? 0 : 3] = al(sp, v + 2);
  const back = mk.map((t, i) => al(t, v + i)); if (!sp && window.FANS) back[randi(0, 1)] = { guest: pick(Guests.KS) };   // an Earth side: one creature mascot and one guest (fans.js)
  return { row, back };
}
/* a fluffy pom-pom: layered ribbons, dark at the heart and bright at the tips (drawn once per colour) */
const POMS = {};
function pomPom(col) {
  if (POMS[col]) return POMS[col];
  const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'); x.translate(80, 80); x.lineCap = 'round';
  for (let ring = 0; ring < 4; ring++) for (let i = 0; i < 46; i++) {
    const a = i / 46 * TAU + ring * .4 + Math.random() * .12, r = [74, 62, 48, 32][ring] * (.82 + Math.random() * .2), b = (Math.random() - .5) * .7, w = (i + ring) % 3 === 0, e = ring * .09 - .22;
    x.strokeStyle = w ? ['#c9d0ea', '#dfe4f6', '#f3f5ff', '#ffffff'][ring] : (i + ring) % 7 === 1 ? '#ffd23f' : shade(col, e + Math.random() * .12); x.lineWidth = 6.5 - ring * .6;
    x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(Math.cos(a) * r * .55, Math.sin(a) * r * .55, Math.cos(a + b * .5) * r, Math.sin(a + b * .5) * r); x.stroke();
  }
  return (POMS[col] = c);
}
Object.assign(Match.prototype, {
  /* whose squad comes out for this ball (o: the outcome), or for the result (o.win: did the batting side win) */
  cheerOn(o) {
    const kind = o.six ? 'six' : o.four ? 'four' : o.wk ? 'wk' : o.win !== undefined ? 'win' : null; if (!kind) return;
    const batSide = kind === 'wk' ? false : kind === 'win' ? o.win : true;                   // does the batting side cheer?
    const youBat = !this.bowling, yours = batSide === youBat, opp = this.cfg.opp || {};
    const sq = { kind, t: 0, dur: kind === 'six' || kind === 'win' ? 2.6 : 2.1, col: batSide ? (this.bc || ME.c1) : this.fc, sp: !yours && opp.sp ? opp : null, salt: randi(0, 50), cl: randi(0, 5) };
    const av = Save.d.av; if (yours && av && typeof av.k === 'number' && PLANETS[av.k]) sq.sp = PLANETS[av.k];      // you play as a creature: so does your squad's mascot
    if (this.cfg.mode === 'duel') sq.sp = null;
    Object.assign(sq, cheerCast(sq.sp));
    this.squad = sq;
    const n = kind === 'six' || kind === 'win' ? 16 : 11, E2 = CHEER_EMO[kind];
    this.emo = (this.emo || []).concat(Array.from({ length: n }, (_, i) => ({ e: E2[i % E2.length], x: rand(40, 680), y: G.H + rand(10, 140), vy: -rand(220, 360), sw: rand(0, 6), s: rand(34, 56), t: -i * .06 })));
  },
  drawSquad(dt) {
    const H = G.H;
    if (this.emo && this.emo.length) {                                                       // the emoji reactions, floating up and fading
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const e of this.emo) {
        e.t += dt; if (e.t < 0) continue;
        e.y += e.vy * dt; e.x += Math.sin(e.t * 3 + e.sw) * 40 * dt;
        const a = clamp(1.6 - e.t * .7, 0, 1), sc = Math.min(1, e.t * 5);
        ctx.globalAlpha = a; ctx.font = `${Math.round(e.s * sc)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; ctx.fillText(e.e, e.x, e.y);
      }
      ctx.restore(); this.emo = this.emo.filter(e => e.t < 2.4 && e.y > -60);
    }
    const sq = this.squad; if (!sq) return;
    sq.t += dt; if (sq.t > sq.dur) { this.squad = null; return; }
    const up = E.out(clamp(sq.t / .32, 0, 1)) * (1 - E.io(clamp((sq.t - sq.dur + .35) / .35, 0, 1))), hp = 250, base = H - 18 + (1 - up) * 300;
    const pom = pomPom(sq.col), dance = (m, i, x, lift, hp, poms) => {                       // m: who, i: their place in the routine
      const cr = !!m.look.sp, L = CHEER_CLIPS, clip = L[(sq.cl + (i >> 1) + Math.floor(sq.t / .95)) % L.length], C = RIG[m.rig].clips, R = C[clip] ? clip : 'cheer', dur = (C[R] || { dur: 1 }).dur || 1;
      const ph = sq.t * 7.4 + (i % 2) * Math.PI / 2, j = Math.abs(Math.sin(ph)), land = Math.max(0, 1 - j * 4), hop = j * (cr ? 20 : 30) * up, Y = base - lift - hop;      // they jump in turn and squash as they land
      if (m.look.cheer) m.look.flare = clamp(.25 + .75 * Math.max(0, -Math.sin(ph * 2)), 0, 1);
      ctx.save(); ctx.globalAlpha = .28 * up * (1 - j * .4); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, base - lift + 4, 48 - j * 12, 12 - j * 3, 0, 0, TAU); ctx.fill(); ctx.restore();
      Puppet.draw(m.rig, R, (sq.t * 1.15 + (i % 2) * .21) % dur, x, Y, hp, { az: x < 360 ? 80 : 100, el: 8, team: sq.col, look: m.look, asIs: 1, sx: 1 + land * .05, sy: 1 - land * .06 });
      if (poms) for (const [hx, hy] of (Puppet.hands || []).map(h => h.slice())) { const s = hp * .27 * (1 + .1 * Math.sin(sq.t * 21 + hx)); ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.sin(sq.t * 17 + i) * .5); ctx.drawImage(pom, -s / 2, -s / 2, s, s); ctx.restore(); }
    };
    sq.back.forEach((m, i) => {
      if (!m.guest) return dance(m, i + 5, i ? 594 : 126, 96, 196, false);
      const j = Math.abs(Math.sin(sq.t * 7.4 + i * 1.6)); Guests.draw(m.guest, 'cheer', sq.t, i ? 594 : 126, base - 168 - j * 24 * up, 214, 1 - j * .3);
    });                // the mascots, up behind each pair
    [[66, 0], [186, 22], [534, 22], [654, 0]].forEach(([x, lift], i) => dance(sq.row[i], i, x, lift, 250, true));
  }
});
