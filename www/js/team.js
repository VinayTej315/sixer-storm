'use strict';
/* YOUR TEAM. Its name, and each player's name and shirt number, are yours to change (on the Squad screen: every field
   that can be changed has a dashed frame and a pencil). The changes live in Save.d.team = { n, names: { i }, nums: { i } }
   and are laid over the built-in ones at start-up and after each edit, so everything that shows a name or a number (the
   scoreboard, the shirts, the scorecard, the bowler cards, the toss, the banners) uses the same ones. */
const TEAM_DEF = { n: ME.n, s: ME.s, names: NAMES.slice(), nums: JERSEY.slice() }, BOWL_SQ = [1, 3, 2, 4];   // BOWL_SQ: which squad member each of your four bowlers is
function teamData() { const t = Save.d.team || (Save.d.team = {}); t.names = t.names || {}; t.nums = t.nums || {}; return t; }
/* the two letters on the team's badge: the initials of its first two words, or its first two letters */
function teamShort(n) { const w = n.trim().split(/\s+/).filter(Boolean); return ((w.length > 1 ? w[0][0] + w[1][0] : n.replace(/\s/g, '').slice(0, 2)) || 'XI').toUpperCase(); }
function teamApply() {
  const t = Save.d.team || {}, nm = t.names || {}, nu = t.nums || {};
  ME.n = t.n || TEAM_DEF.n; ME.s = t.n ? teamShort(t.n) : TEAM_DEF.s;
  const av = Save.d.av, sp = av && typeof av.k === 'number' && PLANETS[av.k] ? PLANETS[av.k].sp : '', def = MY_NAMES[sp] || TEAM_DEF.names;   // a creature side gets creature names; names you typed still win
  for (let i = 0; i < 11; i++) { NAMES[i] = nm[i] || def[i]; JERSEY[i] = nu[i] !== undefined && nu[i] !== null ? nu[i] : TEAM_DEF.nums[i]; }
  if (typeof BOWLERS !== 'undefined') BOWL_SQ.forEach((si, k) => { if (BOWLERS[k]) BOWLERS[k].n = NAMES[si]; });
}
teamApply();

/* what can be edited: [title, hint, current value, longest, digits only, check (returns what is wrong, or ''), store] */
function teamField(kind, i) {
  if (kind === 'team') return { title: 'TEAM NAME', sub: '2 TO 14 LETTERS OR NUMBERS', value: ME.n, max: 14,
    ok: v => /^[A-Z0-9 .'&-]{2,14}$/.test(v) ? '' : 'USE 2 TO 14 LETTERS OR NUMBERS', done: v => { teamData().n = v && v !== TEAM_DEF.n ? v : ''; } };
  if (kind === 'name') return { title: 'PLAYER NAME', sub: 'SHIRT #' + JERSEY[i] + '  ·  2 TO 12 LETTERS', value: NAMES[i], max: 12,
    ok: v => /^[A-Z0-9 .'-]{2,12}$/.test(v) ? '' : 'USE 2 TO 12 LETTERS', done: v => { const d = teamData(); if (v && v !== TEAM_DEF.names[i]) d.names[i] = v; else delete d.names[i]; } };
  return { title: 'SHIRT NUMBER', sub: NAMES[i] + '  ·  A NUMBER FROM 0 TO 99', value: '' + JERSEY[i], max: 2, num: 1,
    ok: v => { if (!/^\d{1,2}$/.test(v)) return 'TYPE A NUMBER FROM 0 TO 99'; const k = JERSEY.findIndex((q, j) => j !== i && q === +v); return k >= 0 ? v + ' IS ' + NAMES[k] + "'S NUMBER" : ''; },
    done: v => { const d = teamData(); if (v !== '' && +v !== TEAM_DEF.nums[i]) d.nums[i] = +v; else delete d.nums[i]; } };
}

/* a pencil: marks a field that can be edited */
function icoPencil(x, y, c, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-.78); ctx.fillStyle = c;
  rr(-3.5 * s, -12 * s, 7 * s, 17 * s, 1.5 * s); ctx.fill(); ctx.beginPath(); ctx.moveTo(-3.5 * s, 7 * s); ctx.lineTo(3.5 * s, 7 * s); ctx.lineTo(0, 13 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(20,16,51,.55)'; ctx.fillRect(-3.5 * s, -8 * s, 7 * s, 2 * s); ctx.restore();
}
/* the frame round an editable field (dashed, with the pencil at its right end); returns true when it is tapped */
function editChip(x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2, dn = Input.down && inBox(Input, cx, cy, w, h);
  ctx.fillStyle = dn ? 'rgba(255,210,63,.2)' : 'rgba(255,255,255,.07)'; rr(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,.6)'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
  icoPencil(x + w - 20, cy, '#ffd23f', .82);
  return Hot(cx, cy, w, h, 12);
}

/* One field being edited: a real text box laid over the canvas (so the phone keyboard works), SAVE, DEFAULT, CANCEL. */
class EditField {
  constructor(o, back) {
    menuBG(this); this.o = o; this.mk = back; this.at = G.t; this.msg = ''; this.msgAt = -9; this.key = ''; this.defFocus = 1;
    const el = this.el = document.createElement('input');
    el.type = 'text'; el.maxLength = o.max; el.value = o.value; el.autocomplete = 'off'; el.spellcheck = false;
    if (o.num) { el.setAttribute('inputmode', 'numeric'); el.setAttribute('pattern', '[0-9]*'); }
    el.setAttribute('autocapitalize', 'characters'); el.setAttribute('autocorrect', 'off'); el.setAttribute('enterkeyhint', 'done'); el.setAttribute('aria-label', o.title);
    el.style.cssText = 'position:absolute;z-index:5;box-sizing:border-box;margin:0;padding:0 6px;text-align:center;text-transform:uppercase;font-weight:900;font-family:"Arial Black",Roboto,system-ui,sans-serif;letter-spacing:.04em;color:#fff;background:#0b1030;border:3px solid #ffd23f;border-radius:14px;outline:none;caret-color:#ffd23f';
    el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); this.submit(); } else if (e.key === 'Escape') this.back(); });   // keep the game's own key handling out of the field
    el.addEventListener('keyup', e => e.stopPropagation());
    el.addEventListener('input', () => { if (o.num) el.value = el.value.replace(/\D/g, '').slice(0, 2); this.msg = ''; });
    document.body.appendChild(el);
    if (G.kb) setTimeout(() => { if (this.el) { this.el.focus(); this.el.select(); } }, 350);
  }
  close() { if (this.el) { this.el.remove(); this.el = null; } }
  leave() { this.close(); G.go(this.mk); }
  back() { this.leave(); }
  get value() { return (this.el ? this.el.value : '').toUpperCase().replace(/\s+/g, ' ').trim(); }
  store(v) { this.o.done(v); Save.save(); teamApply(); }
  submit() {
    const v = this.value, e = this.o.ok(v);
    if (e) { this.msg = e; this.msgAt = G.t; Sfx.miss(); buzz(30); return; }
    this.store(v); Sfx.star(); buzz(15); this.leave();
  }
  place(y) {                                                 // keep the box over its spot as the canvas moves and scales
    const el = this.el; if (!el) return;
    const r = cv.getBoundingClientRect(), k = r.width / 720, key = [r.left, r.top, k, y].join();
    el.style.opacity = Math.max(0, 1 - G.fade * 1.5);
    if (key === this.key) return; this.key = key;
    Object.assign(el.style, { left: r.left + 110 * k + 'px', top: r.top + y * k + 'px', width: 500 * k + 'px', height: 92 * k + 'px', fontSize: 40 * k + 'px', borderWidth: Math.max(2, 3 * k) + 'px', borderRadius: 16 * k + 'px' });
  }
  frame() {
    const H = G.H, o = this.o, y = Math.max(230, H * .2), t = G.t - this.at - .1, up = clamp(t / .32, 0, 1);
    drawMenuBG(this); if (backBtn()) this.back(); header(o.title);
    ctx.globalAlpha = up; T(o.sub, 360, y, 19, '#9fd0ff', 'center', { it: false, w: 800, max: 640 }); ctx.globalAlpha = 1;
    this.place(y + 40);
    const fresh = this.msg && G.t - this.msgAt < 3.5, sh = fresh ? Math.sin((G.t - this.msgAt) * 50) * 8 * Math.max(0, 1 - (G.t - this.msgAt) / .35) : 0;
    T(fresh ? this.msg : 'TAP THE BOX TO TYPE', 360 + sh, y + 168, 20, fresh ? '#ff8f8f' : '#9fb0ff', 'center', { it: false, w: 800, max: 620 });
    if (Btn(360, y + 262, 440, 104, 'SAVE', { fs: 50, in: stag(t - .15, 0, 0, .3), pulse: 1 })) this.submit();
    if (Btn(238, y + 384, 230, 76, 'DEFAULT', { c: '#4a5296', tc: '#fff', fs: 26, in: stag(t - .25, 0, 0, .3) })) { this.store(''); Sfx.click(); this.leave(); }
    if (Btn(482, y + 384, 230, 76, 'CANCEL', { c: '#8a6bff', tc: '#fff', fs: 26, in: stag(t - .3, 0, 0, .3) })) this.back();
    T('SHOWN ON THE SCOREBOARD, THE SHIRTS AND THE SCORECARD', 360, y + 458, 14, '#7f8bc4', 'center', { it: false, w: 800, max: 640 });
  }
}
