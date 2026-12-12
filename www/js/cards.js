'use strict';
/* Cards, tickets and test ads (2026-12-10, the user: "a card system ... normal cards, premium cards ... premium cards they
   can trade and play the challenge with other players ... to earn them he has to play some tasks or win some games, and for
   tournaments he has to earn some points ... an ad system, for those points, or for a new wicket").
   Offline for now (no server yet):
   - CARDS: one per player: every Earth side's star, and each alien and themed side's four looks. Each side's captain
     (and a few Earth stars) are PREMIUM. A card has a perk; equip one and it helps you in every single-player match.
     Copies level a card up (up to 5), making its perk stronger.
   - PACKS: a NORMAL pack holds 3 cards (each with a small chance of premium); a PREMIUM pack holds 1 premium + 2 more.
     Won by winning matches, claiming daily missions (all three in a day: a premium pack), winning a cup, from the shop,
     or by watching an ad.
   - GIFT CODES: give a premium card to a friend: it leaves your collection and becomes a code they redeem. Two gifts = a trade.
     A challenge code can carry a premium card at stake: beat that score and the card is yours.
   - TICKETS: a tournament costs tickets to enter. Earned by winning matches and claiming missions, or by watching an ad.
   - ADS: placeholder test ads (5 seconds, then the reward), for: an extra wicket when you are all out, a ticket, a pack.
     Real ad network IDs go in later (Ads.show is the one place to wire them). */
const CARD_PERK = {
  coins: v => '+' + Math.round(v * 100) + '% COINS',
  tim: v => '+' + Math.round(v * 100) + '% TIMING',
  pow: v => '+' + Math.round(v * 100) + '% POWER',
  storm: v => 'STORM BAR +' + Math.round(v * 100) + '% FASTER'
};
const CARD_BASE = { n: { coins: .06, tim: .04, pow: .04 }, p: { coins: .15, tim: .08, pow: .08, storm: .25 } };
/* the catalogue. Ids stay fixed (Earth stars 0.., the planets' players 100 + planet * 4 + look) so codes and saves keep working as sides are added */
const CARDS = (() => {
  const L = [];
  TEAMS.forEach((tm, i) => { const prem = i % 4 === 0, pk = prem ? ['coins', 'tim', 'pow', 'storm'][(i / 4) % 4] : ['coins', 'tim', 'pow'][i % 3];
    L.push({ id: i, n: i < RIVALS.length ? RIVALS[(i * 3) % RIVALS.length] : ['S. PATEL', 'N. OKORO'][i - RIVALS.length], tm, prem, perk: pk, look: lookOf(i * 5 + 1, 2) }); });
  PLANETS.forEach((p, pi) => { for (let v = 0; v < 4; v++) { const prem = v === 0, pk = prem ? ['storm', 'tim', 'pow', 'coins'][pi % 4] : ['coins', 'tim', 'pow'][(pi + v) % 3];
    L.push({ id: 100 + pi * 4 + v, n: p.names[v], tm: p, prem, perk: pk, look: alienLook(p, v) }); } });
  return L;
})();
const CARD_BY = {}; CARDS.forEach(c => CARD_BY[c.id] = c);
/* card values (2026-12-13, the user: "each card has a value ... sell it, he gets the points, otherwise keeps it ... put cards as a bet").
   A card's value in coins: premium cards are worth far more, the worlds' players a little more than Earth's; a spread so no two feel alike.
   SELL: one copy goes, its value in coins comes in. BET: your card goes in the pot against a rival's card of about the same value. */
CARDS.forEach(c => { c.val = (c.prem ? 300 : 60) + ((c.id * 37) % 5) * (c.prem ? 25 : 8) + (c.id >= 100 ? (c.prem ? 50 : 10) : 0); });
const PACK_COST = { n: 250, p: 900 }, CUP_TIX = { world: 1, galaxy: 2, universe: 3, weekly: 2 };

const Cards = {
  get d() { const s = Save.d; if (!s.cards) s.cards = {}; if (!s.packs) s.packs = { n: 1, p: 0 }; if (s.tix === undefined) s.tix = 3; return s; },
  count(id) { return this.d.cards[id] || 0; },
  lv(id) { return Math.min(5, this.count(id)); },
  perkV(c, lv) { return CARD_BASE[c.prem ? 'p' : 'n'][c.perk] * (1 + ((lv || 1) - 1) * .25); },
  add(id) { const d = this.d; const isNew = !d.cards[id]; d.cards[id] = (d.cards[id] || 0) + 1; if (d.cardOn === undefined) d.cardOn = id; return isNew; },
  owned() { return CARDS.filter(c => this.count(c.id) > 0); },
  /* the equipped card's perk: { k, v } or null */
  perk() { const id = this.d.cardOn, c = CARD_BY[id]; return c && this.count(id) ? { k: c.perk, v: this.perkV(c, this.lv(id)), c } : null; },
  /* a match starts: the equipped card helps (single-player only: duels and friends' challenges stay fair) */
  boost(m) {
    const p = this.perk(), mode = m.cfg.mode; if (!p || /duel|challenge|daily/.test(mode || '')) return;
    if (p.k === 'tim' || p.k === 'pow') m.batI = Object.assign({}, m.batI, { [p.k]: (m.batI[p.k] || 0) + p.v });
    if (p.k === 'storm') m.cardStorm = p.v;
    m.cardCoins = p.k === 'coins' ? p.v : 0;
  },
  /* open a pack: its card ids (kind 'n' or 'p'); they go straight into the collection */
  open(kind) {
    const prem = CARDS.filter(c => c.prem), norm = CARDS.filter(c => !c.prem), out = [];
    for (let i = 0; i < 3; i++) out.push(pick((kind === 'p' && i === 0) || Math.random() < (kind === 'p' ? .2 : .1) ? prem : norm).id);
    return out.map(id => ({ id, isNew: this.add(id) }));
  },
  /* one copy out of the collection (sold, bet or gifted); the equipped card moves on if it was the last */
  take(id) { const d = this.d; if (!this.count(id)) return false; d.cards[id]--; if (!d.cards[id]) { delete d.cards[id]; if (d.cardOn === id) d.cardOn = (this.owned()[0] || {}).id; } return true; },
  sell(id) { const c = CARD_BY[id]; if (!c || !this.take(id)) return 0; Save.d.coins += c.val; Save.save(); return c.val; },
  /* a rival's card for the pot: the same kind (normal or premium), worth about the same, not the one you put in */
  rival(id, not) { const c = CARD_BY[id], L = CARDS.filter(q => q.prem === c.prem && q.id !== id && q.id !== not && Math.abs(q.val - c.val) <= c.val * .3); return pick(L.length ? L : CARDS.filter(q => q.prem === c.prem && q.id !== id)).id; },
  /* a card bet starts: yours leaves the collection now (so quitting loses it); the match is against the rival card's side */
  betStart(mine, theirs) {
    const a = CARD_BY[mine], b = CARD_BY[theirs]; if (!a || !b || !this.take(mine)) return null;
    Save.d.bet = { mine, theirs }; Save.save();
    return Object.assign(quickCfg(2, a.prem ? 2 : 1, b.tm), { mode: 'bet', bet: { mine, theirs }, title: 'CARD BET  ·  ' + b.n });
  },
  betEnd(m) {
    const b = Save.d.bet; Save.d.bet = null; if (!b) return null;
    if (m.won) { this.add(b.mine); this.add(b.theirs); }
    return { won: !!m.won, mine: b.mine, theirs: b.theirs };
  },
  /* a reward after a match: a pack and a ticket for a win (single-player); a card bet pays out its pot instead */
  reward(m) {
    const mode = m.cfg.mode; if (mode === 'bet') return { bet: this.betEnd(m) };
    if (!m.won || /duel|challenge/.test(mode || '')) return null;
    const d = this.d; d.packs.n++; if (mode !== 'cup') d.tix++;
    return { pack: 1, tix: mode !== 'cup' ? 1 : 0 };
  },
  /* gift codes: CARD-XXXX-XXX. 25 bits (card id 10, a random tag 15) + a 10-bit check */
  enc(id) {
    const tag = Math.floor(Math.random() * 32768), v = id * 32768 + tag, d = [];
    for (let i = 4; i >= 0; i--) d.push(Math.floor(v / Math.pow(32, i)) % 32);
    const h = chHash(d.concat([7])); d.push(h >> 5, h & 31);
    const s = d.map(q => CH_ABC[q]).join(''); return 'CARD-' + s.slice(0, 4) + '-' + s.slice(4);
  },
  dec(str) {
    const s = String(str || '').toUpperCase().replace(/^.*?CARD/, '').replace(/[^0-9A-Z]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0').replace(/U/g, 'V');
    if (!s) return { err: '' };
    if (s.length !== 7) return { err: s.length < 7 ? 'KEEP GOING: CARD-XXXX-XXX' : 'TOO LONG: CARD-XXXX-XXX' };
    const d = [...s].map(ch => CH_ABC.indexOf(ch)), h = chHash(d.slice(0, 5).concat([7]));
    if (d[5] !== h >> 5 || d[6] !== (h & 31)) return { err: 'THAT CODE IS NOT RIGHT  ·  CHECK FOR A TYPO' };
    const v = d.slice(0, 5).reduce((a, q) => a * 32 + q, 0), id = Math.floor(v / 32768);
    if (!CARD_BY[id]) return { err: 'THAT CARD IS NOT IN THIS VERSION OF THE GAME' };
    return { id, key: s };
  },
  gift(id) {
    const d = this.d; if (!this.count(id) || !CARD_BY[id].prem) return null;
    this.take(id);
    const code = this.enc(id); (d.sent || (d.sent = [])).push(code.replace(/[^0-9A-Z]/g, '').slice(4)); Save.save(); return code;
  },
  redeem(str) {
    const o = this.dec(str), d = this.d; if (o.err !== undefined) return o;
    if ((d.sent || []).includes(o.key)) return { err: 'THAT IS YOUR OWN GIFT  ·  SEND IT TO A FRIEND' };
    if ((d.redeemed || []).includes(o.key)) return { err: 'THIS CODE HAS ALREADY BEEN USED' };
    (d.redeemed || (d.redeemed = [])).push(o.key); this.add(o.id); Save.save(); return o;
  }
};
/* challenge stakes: three extra characters on a challenge code (XXXX-XXXX-XXX-SSS): the card id and a 5-bit check */
function stakeEnc(id) { const h = chHash([id >> 5, id & 31, 3]) & 31; return [id >> 5, id & 31, h].map(q => CH_ABC[q]).join(''); }
function stakeDec(s) { const d = [...s].map(ch => CH_ABC.indexOf(ch)); if (d.length !== 3 || d.some(q => q < 0)) return null; const id = d[0] * 32 + d[1]; return (chHash([d[0], d[1], 3]) & 31) === d[2] && CARD_BY[id] && CARD_BY[id].prem ? id : null; }

/* ---------------------------------------------------------------- the test ads */
const Ads = {
  on: null, LIMIT: 8,
  left() { const k = Daily.key(new Date()), a = Save.d.ads; return a && a.day === k ? Math.max(0, this.LIMIT - a.n) : this.LIMIT; },
  /* show an ad; done() runs only if it was watched to the end. (Wire a real rewarded ad here later.) */
  show(what, done) {
    if (!this.left()) return false;
    this.on = { what, done, t: 0, at: G.t }; Input.tap = null; Sfx.click(); return true;
  },
  frame(dt) {
    const a = this.on, H = G.H; a.t += dt; const left = Math.max(0, 5 - a.t);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1060'); g.addColorStop(1, '#0a2a50'); ctx.fillStyle = g; ctx.fillRect(0, 0, 720, H);
    sunburst(360, H * .4, 520, '#7fd0ff', .08, G.t * .4, 16);
    T('TEST AD', 360, 120, 22, '#9fb0ff', 'center', { it: false, w: 900 });
    T('YOUR AD HERE', 360, H * .32, 64, '#fff', 'center', { st: '#141033', sw: 5 });
    stormIcon(360, H * .45, 1.2, '#ffd23f');
    T('REWARD:  ' + a.what, 360, H * .58, 28, '#ffd23f', 'center', { max: 620 });
    const k = clamp(a.t / 5, 0, 1); ctx.fillStyle = 'rgba(255,255,255,.15)'; rr(160, H * .64, 400, 16, 8); ctx.fill(); ctx.fillStyle = '#5dff9b'; rr(160, H * .64, 400 * k, 16, 8); ctx.fill();
    if (left > 0) { T(Math.ceil(left) + '', 640, 80, 34, '#fff'); T('REWARD IN ' + Math.ceil(left) + 's', 360, H * .69, 20, '#c3ccff', 'center', { it: false, w: 800 });
      if (Btn(80, 80, 90, 60, 'X', { c: '#4a5380', tc: '#fff', fs: 26 })) { this.on = null; Sfx.click(); } }
    else if (Btn(360, H * .75, 460, 110, 'CLAIM REWARD', { pulse: 1, fs: 40 })) {
      const k2 = Daily.key(new Date()); if (!Save.d.ads || Save.d.ads.day !== k2) Save.d.ads = { day: k2, n: 0 }; Save.d.ads.n++;
      this.on = null; Sfx.coin(); Sfx.star(); a.done(); Save.save();
    }
  }
};

/* ---------------------------------------------------------------- drawing a card */
function drawCard(x, y, w, h, c, o = {}) {
  const n = Cards.count(c.id), own = n > 0 || o.show, k = w / 200;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(x + 4 * k, y + 6 * k, w, h, 16 * k); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  if (c.prem) { g.addColorStop(0, '#fff2a8'); g.addColorStop(.35, '#ffc21a'); g.addColorStop(.7, '#c47a00'); g.addColorStop(1, '#ffe27a'); }
  else { g.addColorStop(0, '#dfe6ff'); g.addColorStop(.5, '#8b97c9'); g.addColorStop(1, '#c9d1f0'); }
  ctx.fillStyle = g; rr(x, y, w, h, 16 * k); ctx.fill();
  const ig = ctx.createLinearGradient(x, y, x, y + h); ig.addColorStop(0, c.tm.c2 || '#1c2350'); ig.addColorStop(1, shade(c.tm.c1 || '#2f6bff', -.45));
  ctx.fillStyle = ig; rr(x + 8 * k, y + 8 * k, w - 16 * k, h - 16 * k, 11 * k); ctx.fill();
  ctx.save(); rr(x + 8 * k, y + 8 * k, w - 16 * k, h - 16 * k, 11 * k); ctx.clip();
  sunburst(x + w / 2, y + h * .42, h * .6, c.prem ? '#ffd23f' : '#9fb0ff', c.prem ? .16 : .08, G.t * .3 + c.id, 10);
  if (own) Puppet.draw('player', 'stand', G.t * .7 + c.id * .37, x + w / 2, y + h * .74, h * .5, { az: 78, el: 8, team: c.tm.c1, look: c.look, asIs: 1 });
  else { T('?', x + w / 2, y + h * .45, 90 * k, 'rgba(255,255,255,.25)'); }
  if (c.prem) { const s = ((G.t * .5 + c.id * .13) % 1.6) - .3, hx = x + w * s; const hg = ctx.createLinearGradient(hx - 40 * k, y, hx + 40 * k, y + h * .3); hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(.5, 'rgba(255,255,255,.35)'); hg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = hg; ctx.fillRect(x, y, w, h); }   // the holo shine
  ctx.restore();
  ctx.fillStyle = 'rgba(8,10,34,.82)'; rr(x + 8 * k, y + h * .73, w - 16 * k, h * .27 - 8 * k, 10 * k); ctx.fill();
  T(own ? c.n : '???', x + w / 2, y + h * .79, 20 * k, '#fff', 'center', { max: w - 24 * k });
  T(c.tm.n, x + w / 2, y + h * .855, 11 * k, c.tm.col || '#9fb0ff', 'center', { it: false, w: 800, max: w - 24 * k });
  T(CARD_PERK[c.perk](Cards.perkV(c, Math.max(1, Cards.lv(c.id)))), x + w / 2, y + h * .92, 12 * k, c.prem ? '#ffd23f' : '#9fe3ff', 'center', { it: false, w: 900, max: w - 24 * k });
  if (ui3d(c.prem ? 'badge_p' : 'badge_n', x + 32 * k, y + 32 * k, 52 * k)) {          // the 3D crest (premium) or emblem (normal)
    T(c.prem ? 'PREMIUM' : 'NORMAL', x + 60 * k, y + 32 * k, 12 * k, c.prem ? '#ffe27a' : '#e4e9ff', 'left', { it: false, w: 900, st: '#141033', sw: 3 * k });
  } else { ctx.fillStyle = c.prem ? '#ffd23f' : '#cfd6ff'; rr(x + 12 * k, y + 12 * k, (c.prem ? 82 : 70) * k, 22 * k, 11 * k); ctx.fill();
    T(c.prem ? 'PREMIUM' : 'NORMAL', x + (c.prem ? 53 : 47) * k, y + 23 * k, 11 * k, '#141033', 'center', { it: false, w: 900 }); }
  if (!o.noVal) { const vx = x + w - 16 * k, vy = y + (n > 1 ? 56 : 26) * k; ctx.font = `900 ${13 * k}px ${FONT}`; const tw = ctx.measureText('' + c.val).width;
    ctx.fillStyle = 'rgba(8,10,34,.8)'; rr(vx - tw - 34 * k, vy - 12 * k, tw + 40 * k, 24 * k, 12 * k); ctx.fill(); coin(vx - tw - 18 * k, vy, 8 * k); T('' + c.val, vx - 4 * k, vy + 1 * k, 13 * k, '#ffd23f', 'right', { it: false, w: 900 }); }   // its value in coins
  if (n > 1) { circ(x + w - 24 * k, y + 24 * k, 15 * k, '#ff4f79'); T('x' + n, x + w - 24 * k, y + 25 * k, 12 * k, '#fff', 'center', { it: false, w: 900 }); }
  if (own) for (let i = 0; i < 5; i++) star(x + w / 2 - 36 * k + i * 18 * k, y + h * .69, 7 * k, i < Cards.lv(c.id) ? '#ffd23f' : 'rgba(255,255,255,.25)');
  if (o.on) { const oc = o.onC || '#5dff9b'; ctx.strokeStyle = oc; ctx.lineWidth = 5; rr(x - 4, y - 4, w + 8, h + 8, 18 * k); ctx.stroke(); ctx.fillStyle = oc; rr(x + w / 2 - 44 * k, y - 14 * k, 88 * k, 24 * k, 12 * k); ctx.fill(); T(typeof o.on === 'string' ? o.on : 'EQUIPPED', x + w / 2, y - 2 * k, 11 * k, '#141033', 'center', { it: false, w: 900 }); }
  ctx.restore();
}
function ticketIcon(x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-.18); ctx.fillStyle = '#ff8fb0'; rr(-18 * s, -11 * s, 36 * s, 22 * s, 4 * s); ctx.fill();
  ctx.fillStyle = '#141033'; circ(-18 * s, 0, 4 * s, '#141033'); circ(18 * s, 0, 4 * s, '#141033'); ctx.fillRect(-1 * s, -8 * s, 2 * s, 16 * s); ctx.restore();
}
/* the tickets and packs you hold, as a pill (top left, under the back button) */
function walletPill(x, y) {
  const d = Cards.d; gloss(x, y - 22, 206, 44, '#ff8fb0');
  if (!ui3d('ticket', x + 28, y, 50)) ticketIcon(x + 28, y); T('' + d.tix, x + 54, y + 1, 22, '#fff', 'left', { it: false, w: 900 });
  ctx.fillStyle = '#cfd6ff'; rr(x + 104, y - 14, 20, 28, 4); ctx.fill(); ctx.fillStyle = '#ffd23f'; rr(x + 112, y - 12, 20, 28, 4); ctx.fill();
  T('' + (d.packs.n + d.packs.p), x + 144, y + 1, 22, '#fff', 'left', { it: false, w: 900 });
}

/* ---------------------------------------------------------------- the collection */
class CardsScene {
  constructor(pg = 0, tab = 0) { menuBG(this); this.at = G.t; this.pg = pg; this.tab = tab; this.msg = ''; this.msgAt = -9; this.defFocus = 3; Cards.d; }
  back() { G.go(() => new Menu()); }
  say(s) { this.msg = s; this.msgAt = G.t; }
  frame() {
    const H = G.H, t = G.t - this.at - .1, d = Cards.d; drawMenuBG(this); if (backBtn()) this.back(); header('CARDS');
    walletPill(24, 150);
    if (Btn(590, 152, 230, 60, 'CARD BET', { c: '#ff5d6e', tc: '#fff', fs: 24, pulse: Cards.owned().length > 0, in: stag(t, 0, .05, .25) })) {
      if (Cards.owned().length) G.go(() => new CardBet()); else { Sfx.miss(); this.say('OPEN A PACK FIRST: YOU NEED A CARD TO BET'); } }
    T(Cards.owned().length + ' / ' + CARDS.length + ' COLLECTED', 360, 196, 17, '#9fb0ff', 'center', { it: false, w: 800 });
    // packs
    const pb = (x, kind, label) => {
      const n = d.packs[kind];
      if (Btn(x, 262, 300, 84, n ? 'OPEN ' + label : 'BUY ' + label, { c: kind === 'p' ? '#ffc21a' : '#5aa9ff', tc: kind === 'p' ? '#1b1440' : '#fff', fs: 22, sub: n ? n + ' WAITING' : PACK_COST[kind] + ' COINS', sfs: 14, pulse: n > 0, in: stag(t, kind === 'p' ? 1 : 0, .06, .3) })) {
        if (n) { d.packs[kind]--; Save.save(); G.go(() => new PackOpen(kind)); }
        else if (d.coins >= PACK_COST[kind]) { d.coins -= PACK_COST[kind]; Save.save(); Sfx.coin(); G.go(() => new PackOpen(kind)); }
        else { Sfx.miss(); this.say('NOT ENOUGH COINS  ·  WIN MATCHES OR WATCH AN AD'); }
      }
    };
    pb(200, 'n', 'NORMAL PACK'); pb(520, 'p', 'PREMIUM PACK');
    // tabs
    ['ALL', 'PREMIUM', 'MINE'].forEach((s, i) => { if (Btn(170 + i * 190, 340, 170, 50, s, { c: this.tab === i ? '#7dffd8' : '#3a4380', tc: this.tab === i ? '#141033' : '#fff', fs: 18, in: stag(t, 2 + i, .05, .25) })) { this.tab = i; this.pg = 0; } });
    const list = CARDS.filter(c => this.tab === 0 || (this.tab === 1 ? c.prem : Cards.count(c.id) > 0)), per = 9, pages = Math.max(1, Math.ceil(list.length / per));
    this.pg = Math.min(this.pg, pages - 1);
    const cw = 196, ch = Math.min(270, (H - 640) / 3), gx = 360 - cw * 1.5 - 14, gy = 384;
    list.slice(this.pg * per, this.pg * per + per).forEach((c, i) => {
      const x = gx + (i % 3) * (cw + 14), y = gy + Math.floor(i / 3) * (ch + 16), u = E.out(stag(t - .15, i, .04, .3));
      if (u <= 0) { G.bi++; return; }
      ctx.save(); ctx.globalAlpha = u; ctx.translate(x + cw / 2, y + ch / 2); ctx.scale(.8 + .2 * u, .8 + .2 * u); ctx.translate(-x - cw / 2, -y - ch / 2);
      drawCard(x, y, cw, ch, c, { on: d.cardOn === c.id && Cards.count(c.id) > 0 }); ctx.restore();
      if (Hot(x + cw / 2, y + ch / 2, cw, ch, 16)) G.go(() => new CardDetail(c.id, this.pg, this.tab));
    });
    if (!list.length) T('NO CARDS YET  ·  OPEN A PACK', 360, gy + 200, 22, '#9fb0ff', 'center', { it: false, w: 800 });
    const by = gy + 3 * (ch + 16) + 30;
    if (pages > 1) {
      if (Btn(110, by, 120, 64, '<', { c: '#3a4380', tc: '#fff', fs: 32, dis: this.pg === 0 })) this.pg--;
      T((this.pg + 1) + ' / ' + pages, 360, by, 22, '#fff', 'center', { it: false, w: 900 });
      if (Btn(610, by, 120, 64, '>', { c: '#3a4380', tc: '#fff', fs: 32, dis: this.pg >= pages - 1 })) this.pg++;
    }
    if (Btn(200, by + 88, 300, 72, 'REDEEM A CODE', { c: '#19c37d', tc: '#fff', fs: 22, sub: 'A GIFT FROM A FRIEND', sfs: 12 })) G.go(() => new CardRedeem());
    if (Btn(520, by + 88, 300, 72, 'WATCH AD', { c: '#8a6bff', tc: '#fff', fs: 22, sub: 'FREE NORMAL PACK  ·  ' + Ads.left() + ' LEFT TODAY', sfs: 12, dis: !Ads.left() }))
      Ads.show('A FREE NORMAL PACK', () => { Cards.d.packs.n++; this.say('+1 NORMAL PACK'); });
    const mu = clamp((G.t - this.msgAt) / 2.6, 0, 1); if (this.msg && mu < 1) { ctx.globalAlpha = Math.min(1, (1 - mu) * 4); T(this.msg, 360, by + 150, 18, '#5dff9b', 'center', { it: false, w: 800, max: 640 }); ctx.globalAlpha = 1; }
  }
}

/* one card, big: equip it, or (premium) gift it to a friend */
class CardDetail {
  constructor(id, pg, tab) { menuBG(this); this.id = id; this.pg = pg; this.tab = tab; this.at = G.t; this.code = null; this.msg = ''; this.msgAt = -9; this.ask = false; }
  back() { G.go(() => new CardsScene(this.pg, this.tab)); }
  say(s) { this.msg = s; this.msgAt = G.t; }
  frame() {
    const H = G.H, t = G.t - this.at - .1, c = CARD_BY[this.id], d = Cards.d, n = Cards.count(c.id), u = E.back(clamp(t / .4, 0, 1));
    drawMenuBG(this); if (backBtn()) this.back(); header(c.prem ? 'PREMIUM CARD' : 'CARD');
    const w = 380, h = 540, x = 360 - w / 2, y = 190;
    ctx.save(); ctx.translate(360, y + h / 2); ctx.scale(u, u); ctx.rotate(Math.sin(G.t * 1.2) * .02); ctx.translate(-360, -y - h / 2); drawCard(x, y, w, h, c, { on: d.cardOn === c.id && n > 0 }); ctx.restore();
    let yy = y + h + 40;
    if (!n) { T('NOT IN YOUR COLLECTION YET', 360, yy, 22, '#9fb0ff', 'center', { it: false, w: 800 }); T('OPEN PACKS, WIN CUPS OR WIN IT IN A CARD CHALLENGE', 360, yy + 32, 15, '#c3ccff', 'center', { it: false, w: 800, max: 640 }); return; }
    T('LEVEL ' + Cards.lv(c.id) + (Cards.lv(c.id) < 5 ? '  ·  ' + n + ' / ' + (Cards.lv(c.id) + 1) + ' COPIES FOR THE NEXT' : '  ·  MAX'), 360, yy, 18, '#9fb0ff', 'center', { it: false, w: 800, max: 640 });
    yy += 60;
    if (d.cardOn === c.id) T('EQUIPPED  ·  IT HELPS YOU IN EVERY MATCH', 360, yy, 20, '#5dff9b', 'center', { it: false, w: 900 });
    else if (Btn(360, yy, 420, 84, 'EQUIP', { pulse: 1, fs: 34 })) { d.cardOn = c.id; Save.save(); Sfx.star(); }
    yy += 100;
    if (!this.code) {                                        // sell one copy for its value
      if (!this.sellAsk) { if (Btn(360, yy, 420, 72, 'SELL  ·  ' + c.val + ' COINS', { c: '#ffb347', tc: '#1b1440', fs: 24, sub: n > 1 ? 'ONE COPY  ·  YOU KEEP ' + (n - 1) : 'YOUR LAST COPY', sfs: 12 })) this.sellAsk = true; }
      else {
        T(n > 1 ? 'SELL ONE COPY FOR ' + c.val + ' COINS?' : 'SELL YOUR LAST ' + c.n + ' FOR ' + c.val + ' COINS?', 360, yy - 36, 17, '#ffd9a0', 'center', { it: false, w: 900, max: 640 });
        if (Btn(250, yy + 14, 200, 64, 'YES, SELL', { c: '#ffb347', tc: '#1b1440', fs: 22 })) { const v = Cards.sell(c.id); Sfx.coin(); this.sellAsk = false; if (Cards.count(c.id)) this.say('+' + v + ' COINS'); else G.go(() => new CardsScene(this.pg, this.tab)); }
        if (Btn(470, yy + 14, 200, 64, 'KEEP IT', { c: '#4a5380', tc: '#fff', fs: 22 })) this.sellAsk = false;
        yy += 20;
      }
      yy += 96;
    }
    if (this.code) {
      ctx.fillStyle = '#0b1030'; rr(84, yy - 40, 552, 110, 22); ctx.fill(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
      T('GIFT CODE  ·  SEND IT TO YOUR FRIEND', 360, yy - 18, 14, '#ffd23f', 'center', { it: false, w: 900 }); T(this.code, 360, yy + 30, 44, '#fff', 'center', { it: false, max: 520 });
      const txt = 'A Sixer Storm card for you: ' + c.n + ' (' + c.tm.n + ')! Redeem it in CARDS > REDEEM A CODE: ' + this.code;
      if (Btn(222, yy + 130, 256, 72, 'COPY', { c: '#3d8bff', tc: '#fff', fs: 26 })) mpCopy(this.code, ok => this.say(ok ? 'CODE COPIED' : 'READ THE CODE OUT INSTEAD'));
      if (Btn(498, yy + 130, 256, 72, 'SHARE', { c: '#19c37d', tc: '#fff', fs: 26 })) mpShare(txt, s => { if (s) this.say(s); });
    } else if (c.prem) {
      if (!this.ask) { if (Btn(360, yy, 420, 76, 'GIFT / TRADE', { c: '#ff8fb0', tc: '#1b1440', fs: 28, sub: 'TURN ONE COPY INTO A CODE', sfs: 12 })) this.ask = true; }
      else {
        T('ONE COPY LEAVES YOUR COLLECTION. SURE?', 360, yy - 30, 17, '#ffb3d1', 'center', { it: false, w: 900, max: 640 });
        if (Btn(250, yy + 24, 200, 70, 'YES, GIFT', { c: '#ff8fb0', tc: '#1b1440', fs: 22 })) { this.code = Cards.gift(c.id); Sfx.coin(); }
        if (Btn(470, yy + 24, 200, 70, 'NO', { c: '#4a5380', tc: '#fff', fs: 22 })) this.ask = false;
      }
    } else T('ONLY PREMIUM CARDS CAN BE GIFTED OR TRADED', 360, yy, 16, '#9fb0ff', 'center', { it: false, w: 800 });
    const mu = clamp((G.t - this.msgAt) / 2.6, 0, 1); if (this.msg && mu < 1) { ctx.globalAlpha = Math.min(1, (1 - mu) * 4); T(this.msg, 360, Math.min(H - 40, yy + 200), 18, '#5dff9b', 'center', { it: false, w: 800 }); ctx.globalAlpha = 1; }
  }
}

/* ---------------------------------------------------------------- card bet
   Pick a card for the pot; a rival puts in one worth about the same. Win the 2-over chase against the rival card's side and
   both are yours; lose (or quit) and yours is gone. Premium pots are played on hard. */
class CardBet {
  constructor() { menuBG(this); this.at = G.t; this.pg = 0; this.sel = null; this.their = null; this.selAt = -9; this.defFocus = 2; }
  back() { G.go(() => new CardsScene()); }
  pickCard(id) { this.sel = id; this.their = Cards.rival(id); this.selAt = G.t; Sfx.click(); }
  frame() {
    const H = G.H, t = G.t - this.at - .1; drawMenuBG(this); if (backBtn()) this.back(); header('CARD BET');
    T('PUT A CARD IN THE POT  ·  WIN THE MATCH, WIN THEIR CARD', 360, 188, 17, '#ffd23f', 'center', { it: false, w: 900, max: 660 });
    T('LOSE (OR QUIT) AND YOUR CARD IS GONE', 360, 214, 14, '#ff9aa6', 'center', { it: false, w: 900 });
    const cw = 230, chh = 322, cy = 250, u = E.back(clamp((G.t - this.selAt) / .35, 0, 1));
    if (this.sel !== null) {
      const a = CARD_BY[this.sel], b = CARD_BY[this.their];
      drawCard(52, cy, cw, chh, a, { show: 1 }); T('YOURS', 52 + cw / 2, cy + chh + 22, 16, '#7dffd8', 'center', { it: false, w: 900 });
      ctx.save(); ctx.translate(438 + cw / 2, cy + chh / 2); ctx.scale(u, u); ctx.translate(-438 - cw / 2, -cy - chh / 2); drawCard(438, cy, cw, chh, b, { show: 1 }); ctx.restore();
      T('THEIRS  ·  ' + b.tm.n, 438 + cw / 2, cy + chh + 22, 14, '#ff9aa6', 'center', { it: false, w: 900, max: 280 });
      const p = 1 + Math.sin(G.t * 4) * .06; T('VS', 360, cy + chh / 2, 52 * p, '#ffd23f', 'center', { st: '#141033', sw: 5 });
      if (Btn(360, cy + chh / 2 + 70, 96, 50, 'SWAP', { c: '#3a4380', tc: '#fff', fs: 16 })) { this.their = Cards.rival(this.sel, this.their); this.selAt = G.t; Sfx.click(); }
      T('POT  ' + (a.val + b.val) + ' COINS OF CARDS  ·  ' + (a.prem ? 'HARD' : 'MEDIUM') + '  ·  2 OVERS', 360, cy + chh + 56, 15, '#c3ccff', 'center', { it: false, w: 900, max: 660 });
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.05)'; rr(52, cy, 616, chh, 24); ctx.fill();
      T('PICK ONE OF YOUR CARDS BELOW', 360, cy + chh / 2 - 12, 26, '#fff', 'center'); T('A RIVAL MATCHES IT WITH A CARD OF THE SAME WORTH', 360, cy + chh / 2 + 26, 15, '#9fb0ff', 'center', { it: false, w: 900, max: 600 });
    }
    // your cards
    const L = Cards.owned(), per = 8, pages = Math.max(1, Math.ceil(L.length / per)); this.pg = Math.min(this.pg, pages - 1);
    const gy = cy + chh + 84, gw = 150, gh = Math.max(150, Math.min(210, (H - gy - 210) / 2)), gx = 360 - gw * 2 - 21;
    L.slice(this.pg * per, this.pg * per + per).forEach((c, i) => {
      const x = gx + (i % 4) * (gw + 14), y = gy + Math.floor(i / 4) * (gh + 12), uu = E.out(stag(t, i, .04, .3)); if (uu <= 0) { G.bi++; return; }
      ctx.save(); ctx.globalAlpha = uu; drawCard(x, y, gw, gh, c, { on: this.sel === c.id && 'IN THE POT', onC: '#ff7a8a' }); ctx.restore();
      if (Hot(x + gw / 2, y + gh / 2, gw, gh, 14)) this.pickCard(c.id);
    });
    const by = gy + 2 * (gh + 12) + 34;
    if (pages > 1) {
      if (Btn(90, by, 100, 56, '<', { c: '#3a4380', tc: '#fff', fs: 28, dis: this.pg === 0 })) this.pg--;
      if (Btn(630, by, 100, 56, '>', { c: '#3a4380', tc: '#fff', fs: 28, dis: this.pg >= pages - 1 })) this.pg++;
    }
    if (Btn(360, Math.min(H - 60, by + 10), 380, 90, 'PLAY FOR IT', { c: '#ff5d6e', tc: '#fff', fs: 32, dis: this.sel === null, pulse: this.sel !== null })) {
      const cfg = Cards.betStart(this.sel, this.their); if (cfg) G.go(() => mkMatch(cfg));
    }
  }
}

/* a pack opening: the pack shakes, bursts, and its three cards flip over one after another */
class PackOpen {
  constructor(kind) { menuBG(this); this.kind = kind; this.at = G.t; this.got = Cards.open(kind); Save.save(); this.fw = []; this.fsp = []; this.view = 0; this.viewT = 0; this.lt = G.t; Sfx.click(); }
  back() { G.go(() => new CardsScene(0, 2)); }
  frame() {
    const H = G.H, t = G.t - this.at, dt = clamp(G.t - this.lt, 0, .05); this.lt = G.t; drawMenuBG(this); header(this.kind === 'p' ? 'PREMIUM PACK' : 'NORMAL PACK');
    fwUpdate(this, dt);
    const burst = .9, cy = H * .42;
    if (t < burst) {                                                 // the pack, shaking harder and harder
      const sh = Math.sin(t * 60) * t * 14; ctx.save(); ctx.translate(360 + sh, cy); ctx.rotate(sh * .004);
      const g = ctx.createLinearGradient(-140, -200, 140, 200); g.addColorStop(0, this.kind === 'p' ? '#fff2a8' : '#cfe4ff'); g.addColorStop(1, this.kind === 'p' ? '#c47a00' : '#3d6bff');
      ctx.fillStyle = g; rr(-140, -200, 280, 400, 24); ctx.fill(); stormIcon(0, -30, 1.4, '#fff'); T(this.kind === 'p' ? 'PREMIUM' : 'CARDS', 0, 120, 40, '#fff', 'center', { st: '#141033', sw: 4 }); ctx.restore();
      if (!this.boom && t > burst - .05) { this.boom = 1; Sfx.star(); fwLaunch(this, this.kind === 'p' ? 5 : 2); }
      return;
    }
    sunburst(360, cy, 520, this.kind === 'p' ? '#ffd23f' : '#9fe3ff', .12, G.t * .3, 14); fwDraw(this);
    const cw = 200, ch = 290;
    this.got.forEach((g, i) => {
      const c = CARD_BY[g.id], f = clamp((t - burst - .2 - i * .45) / .35, 0, 1), x = 360 + (i - 1) * 222 - cw / 2, y = cy - ch / 2 + (i === 1 ? -20 : 20);
      if (f >= .5 && !g.shown) { g.shown = 1; if (c.prem) { Sfx.star(); fwLaunch(this, 3); } else Sfx.coin(); }
      ctx.save(); ctx.translate(x + cw / 2, y + ch / 2); ctx.scale(Math.abs(Math.cos(f * Math.PI)) || .02, 1);
      if (f < .5) { const g2 = ctx.createLinearGradient(-cw / 2, -ch / 2, cw / 2, ch / 2); g2.addColorStop(0, '#2a3580'); g2.addColorStop(1, '#141a4a'); ctx.fillStyle = g2; rr(-cw / 2, -ch / 2, cw, ch, 16); ctx.fill(); ctx.strokeStyle = '#cfd6ff'; ctx.lineWidth = 4; ctx.stroke(); stormIcon(0, 0, .9, '#cfd6ff'); }
      else { ctx.translate(-x - cw / 2, -y - ch / 2); drawCard(x, y, cw, ch, c); }
      ctx.restore();
      if (f >= 1 && g.isNew) { ctx.fillStyle = '#ff4f79'; rr(x + cw / 2 - 40, y + ch + 10, 80, 30, 15); ctx.fill(); T('NEW!', x + cw / 2, y + ch + 26, 16, '#fff', 'center', { it: false, w: 900 }); }
      else if (f >= 1) T('LEVEL ' + Cards.lv(g.id), x + cw / 2, y + ch + 26, 15, '#ffd23f', 'center', { it: false, w: 900 });
    });
    const done = t > burst + .2 + 3 * .45 + .4;
    if (Btn(360, Math.min(H - 220, cy + 300), 420, 96, 'COLLECT', { in: done ? 1 : 0, pulse: 1, fs: 38 })) this.back();
    const d = Cards.d;
    if (done && d.packs[this.kind] > 0 && Btn(360, Math.min(H - 110, cy + 410), 360, 70, 'OPEN ANOTHER (' + d.packs[this.kind] + ')', { c: '#5aa9ff', tc: '#fff', fs: 22 })) { d.packs[this.kind]--; Save.save(); G.go(() => new PackOpen(this.kind)); }
  }
}

/* REDEEM A CODE: a text field over the canvas, like the challenge code entry */
class CardRedeem {
  constructor() {
    menuBG(this); this.at = G.t; this.msg = ''; this.key = ''; this.got = null;
    const el = this.el = document.createElement('input');
    el.type = 'text'; el.maxLength = 300; el.autocomplete = 'off'; el.spellcheck = false; el.placeholder = 'CARD-XXXX-XXX';
    el.setAttribute('autocapitalize', 'characters'); el.setAttribute('aria-label', 'Card code');
    el.style.cssText = 'position:absolute;z-index:5;box-sizing:border-box;margin:0;padding:0 6px;text-align:center;text-transform:uppercase;font-weight:900;font-family:"Arial Black",Roboto,system-ui,sans-serif;letter-spacing:.06em;color:#fff;background:#0b1030;border:3px solid #ffd23f;border-radius:14px;outline:none;caret-color:#ffd23f';
    el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); this.submit(); } else if (e.key === 'Escape') this.back(); });
    el.addEventListener('keyup', e => e.stopPropagation());
    el.addEventListener('input', () => { const m = el.value.toUpperCase().match(/CARD-?[0-9A-Z]{4}-?[0-9A-Z]{3}/); if (el.value.length > 13 && m) el.value = m[0]; });
    document.body.appendChild(el);
  }
  back() { if (this.el) { this.el.remove(); this.el = null; } G.go(() => new CardsScene()); }
  submit() {
    const o = Cards.redeem(this.el ? this.el.value : '');
    if (o.err !== undefined) { this.msg = o.err || 'TYPE THE CODE FIRST'; this.msgAt = G.t; Sfx.miss(); return; }
    this.got = o.id; this.gotAt = G.t; Sfx.star(); if (this.el) { this.el.remove(); this.el = null; }
  }
  frame() {
    const H = G.H, t = G.t - this.at - .1, y = 260; drawMenuBG(this); if (backBtn()) this.back(); header('REDEEM');
    if (this.got !== null) {
      const u = E.back(clamp((G.t - this.gotAt) / .5, 0, 1)); sunburst(360, y + 260, 480, '#ffd23f', .12, G.t * .3, 14);
      T('A GIFT FOR YOU!', 360, y - 40, 44, '#ffd23f', 'center', { st: '#141033', sw: 4 });
      ctx.save(); ctx.translate(360, y + 260); ctx.scale(u, u); ctx.translate(-360, -y - 260); drawCard(360 - 170, y + 20, 340, 480, CARD_BY[this.got]); ctx.restore();
      if (Btn(360, y + 600, 420, 96, 'GREAT!', { pulse: 1 })) this.back();
      return;
    }
    T("ENTER YOUR FRIEND'S CARD CODE", 360, y - 30, 22, '#9fb0ff', 'center', { it: false, w: 800 });
    const el = this.el; if (el) { const r = cv.getBoundingClientRect(), k = r.width / 720; Object.assign(el.style, { left: r.left + 110 * k + 'px', top: r.top + y * k + 'px', width: 500 * k + 'px', height: 92 * k + 'px', fontSize: 38 * k + 'px', opacity: Math.max(0, 1 - G.fade * 1.5) }); }
    if (this.msg) T(this.msg, 360, y + 130, 18, '#ff8f8f', 'center', { it: false, w: 800, max: 640 });
    if (Btn(360, y + 230, 420, 100, 'REDEEM', { pulse: 1, fs: 40, in: stag(t, 0, 0, .3) })) this.submit();
  }
}
