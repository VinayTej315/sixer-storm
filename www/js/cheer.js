'use strict';
/* Cheer squads and emoji reactions (2026-12-10, the user: "cheer girls and cheer boys when he hits a 4 and a 6, and the
   bowling team ... and emojis coming").
   On a four or a six the batting side's squad springs up from the bottom corners and dances with pom-poms; on a wicket
   it is the fielding side's squad. A win brings out the winners' squad. Each squad is its own side: Earth sides have
   cheer girls and cheer boys in the team's kit, the alien and themed sides cheer as themselves (teddies, ghosts ...).
   A shower of emoji reactions floats up the screen with them. Drawn over the field, under the HUD and the banner. */
const CHEER_EMO = {
  six: ['🔥', '🤩', '🎉', '💥', '🙌', '😱', '🚀', '💯'],
  four: ['👏', '😍', '🎊', '👍', '🔥', '⚡', '🙌'],
  wk: ['😱', '😮', '💔', '🙈', '🎯', '👋', '🤯'],
  win: ['🏆', '🎉', '🥳', '🎊', '👑', '🤩', '💯']
};
const CHEER_CLIPS = ['cheer_wide', 'cheer', 'cheer_clap', 'cheer_fist', 'cheer_point'];
Object.assign(Match.prototype, {
  /* whose squad comes out for this ball (o: the outcome), or for the result (o.win: did the batting side win) */
  cheerOn(o) {
    const kind = o.six ? 'six' : o.four ? 'four' : o.wk ? 'wk' : o.win !== undefined ? 'win' : null; if (!kind) return;
    const batSide = kind === 'wk' ? false : kind === 'win' ? o.win : true;                   // does the batting side cheer?
    const youBat = !this.bowling, yours = batSide === youBat, opp = this.cfg.opp || {};
    const sq = { kind, t: 0, dur: kind === 'six' || kind === 'win' ? 2.6 : 2.1, col: batSide ? (this.bc || ME.c1) : this.fc, sp: !yours && opp.sp ? opp : null, salt: randi(0, 50), cl: randi(0, 5) };
    if (this.cfg.mode === 'duel') sq.sp = null;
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
    const spots = [[70, 0, 1], [180, 30, 0], [540, 30, 1], [650, 0, 0]];                     // two dancers in each bottom corner: [x, lift, girl?]
    spots.forEach(([x, lift, girl], i) => {
      const rig = sq.sp ? 'player' : girl ? 'playerf' : 'player', look = sq.sp ? alienLook(sq.sp, i + sq.salt) : lookOf(i + sq.salt, 3);
      const clip = CHEER_CLIPS[(sq.cl + i) % CHEER_CLIPS.length], R = RIG[rig] && RIG[rig].clips[clip] ? clip : 'cheer', dur = (RIG[rig].clips[R] || { dur: 1 }).dur || 1;
      const ct = (sq.t * 1.15 + i * .21) % dur, hop = Math.abs(Math.sin(sq.t * 7 + i)) * 16 * up;
      const X = x, Y = base - lift - hop;
      ctx.save(); ctx.globalAlpha = .25 * up; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(X, base - lift + 4, 46, 12, 0, 0, TAU); ctx.fill(); ctx.restore();
      Puppet.draw(rig, R, ct, X, Y, hp, { az: x < 360 ? 70 : 110, el: 10, team: sq.col, look, asIs: 1 });
      const hs = Puppet.hands || [];                                                          // pom-poms in both hands
      for (const [hx, hy] of hs) {
        for (let k = 0; k < 14; k++) { const a = k / 14 * TAU + sq.t * 6, r = 17 + (k % 3) * 4; ctx.strokeStyle = k % 2 ? '#ffffff' : sq.col; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r); ctx.stroke(); }
        circ(hx, hy, 7, shade(sq.col, .3));
      }
    });
  }
});
