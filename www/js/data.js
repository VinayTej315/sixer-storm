'use strict';
const ME = { n: 'STORM XI', s: 'SX', c1: '#2f6bff', c2: '#ffd23f' };
const TEAMS = [
  { n: 'ROYAL TIGERS', s: 'RT', c1: '#f6a21a', c2: '#3a1d6e' },
  { n: 'EMERALD VIPERS', s: 'EV', c1: '#19c37d', c2: '#083b2a' },
  { n: 'CRIMSON KINGS', s: 'CK', c1: '#e23b4a', c2: '#3a0a14' },
  { n: 'DESERT FALCONS', s: 'DF', c1: '#e9b44c', c2: '#5a3210' },
  { n: 'OCEAN SHARKS', s: 'OS', c1: '#19b5e6', c2: '#0a2b55' },
  { n: 'IRON RHINOS', s: 'IR', c1: '#9aa7b8', c2: '#1d2633' },
  { n: 'BLAZE LIONS', s: 'BL', c1: '#ff6b2c', c2: '#40140a' },
  { n: 'THUNDER BOLTS', s: 'TB', c1: '#a06bff', c2: '#1c1140' },
  { n: 'NIGHT OWLS', s: 'NO', c1: '#c9a227', c2: '#23253f' },
  { n: 'JUNGLE PANTHERS', s: 'JP', c1: '#3ddc97', c2: '#102a26' },
  { n: 'SCARLET HAWKS', s: 'SH', c1: '#ff4f79', c2: '#3d0f24' },
  { n: 'GOLDEN EMPIRE', s: 'GE', c1: '#ffd23f', c2: '#4a2b00' }
];
/* your batter: 'm' the male hero, 'f' Storm Striker #7 (the female hero batter). The whole of your XI bats as the one you pick. */
function heroFem() { return Save.d.hero === 'f'; }
const NAMES = ['A. VERMA', 'R. KHANNA', 'S. IYER', 'K. MEHTA', 'D. RAO', 'J. SINGH', 'M. PILLAI', 'T. REDDY', 'N. DAS', 'V. KAPOOR', 'P. NAIR'];
/* people: skin tones and hair colours, recoloured from the art's own shading (null = as drawn) */
const SKINS = [null, '#f0c4a2', '#d49a6e', '#b07650', '#875234', '#5a3622'];
const HAIRS = [null, '#1b1512', '#3a2418', '#6a4024', '#8c3d1d', '#b8894c'];
const LOOKS = [[0, 0], [2, 1], [4, 1], [1, 5], [3, 2], [5, 1], [1, 4], [3, 3], [2, 2], [4, 0], [5, 2], [1, 1]];
function lookOf(i, salt) {
  const L = LOOKS.length, l = LOOKS[(((i * 7 + (salt || 0)) % L) + L) % L];
  return l[0] || l[1] ? { skin: SKINS[l[0]], hair: HAIRS[l[1]], k: l[0] + '.' + l[1] } : null;
}
const EMOTES = {
  player: { cheer: ['cheer', 'cheer_fist', 'cheer_clap', 'cheer_wide', 'cheer_point'], sad: ['sad', 'sad_hips', 'sad_squat', 'sad_shrug'] },
  hero: { cheer: ['cheer', 'cheer_two', 'cheer_jump', 'cheer_salute'], sad: ['sad', 'sad_lean', 'sad_sky'] }
};
/* emotes: [clip, button label, speech bubble] */
const EMOTE_LIST = [['emo_wave', 'WAVE', 'HELLO!'], ['emo_flex', 'FLEX', 'TOO EASY!'], ['emo_dance', 'DANCE', 'PARTY TIME!'], ['emo_beckon', 'COME ON', 'COME ON!']];
const RIVALS = ['B. COOPER', 'L. MORGAN', 'H. ALI', 'T. NGUYEN', 'D. SILVA', 'M. OKAFOR', 'J. WOOD', 'K. TANAKA', 'R. BLAKE', 'C. MENDES', 'F. LUND'];
/* Galactic Tour: alien sides on their home planets. Looks only: they bowl and field like any side.
   sp: the species (its heads in assets/aliens.js)  skin: arms and hands  planet: the stadium image (pl_<planet>)
   sky / g: the top view's stands tint and grass stripes */
const PLANETS = [
  { n: 'GLORP GLIDERS', s: 'GG', c1: '#a865e8', c2: '#2a1050', sp: 'zib', skin: '#55e3c2', planet: 'glorp', pn: 'PLANET GLORP', col: '#7dffd8', g: ['#3cc9a6', '#33b494'], stand: '#2a1a5a',
    names: ['ZIB', 'ZOOP', 'GLIM', 'BLIX', 'NUBB', 'PIPZ', 'QUIB', 'ZORA', 'FLIP', 'WUBZ', 'MIBI'] },
  { n: 'VOLT CIRCUITS', s: 'VC', c1: '#ffb34f', c2: '#1d2633', sp: 'bolt', skin: '#e9edf5', planet: 'volt', pn: 'MOON STATION VOLT', col: '#9fe3ff', g: ['#5d7fa0', '#557694'], stand: '#1b2238',
    names: ['BOLT-9', 'CORE-2', 'AXL-7', 'BYTE-4', 'VOLT-1', 'GEAR-5', 'KILO-3', 'OHM-8', 'ZAP-6', 'NUT-11', 'PIX-10'] },
  { n: 'MAGMOR RUMBLERS', s: 'MR', c1: '#3fc28e', c2: '#3a1206', sp: 'rokk', skin: '#f08848', planet: 'magmor', pn: 'PLANET MAGMOR', col: '#ffb070', g: ['#b8743a', '#a8682f'], stand: '#3a1610',
    names: ['ROKK', 'GRUM', 'KRAG', 'THUD', 'BRAKK', 'MOGG', 'DRUZ', 'SKORR', 'VULK', 'GROTH', 'TOR'] }
];
/* three matches on each planet, a little harder each time */
const GAL_STAGES = [
  { overs: 2, wk: 3, target: 20, d: .3 }, { overs: 3, wk: 3, target: 32, d: .5 }, { overs: 3, wk: 3, target: 38, d: .7 },
  { overs: 3, wk: 3, target: 42, d: .9 }, { overs: 4, wk: 4, target: 54, d: 1.1 }, { overs: 4, wk: 4, target: 60, d: 1.3 },
  { overs: 4, wk: 4, target: 64, d: 1.5 }, { overs: 5, wk: 4, target: 80, d: 1.7 }, { overs: 5, wk: 4, target: 88, d: 1.9 }
];
/* four looks per species (2026-12-09): each player gets one by his place in the side (v = i % 4), with its own head
   (assets/aliens.js: zib, zib1..zib3, ...) and skin colour */
const ALIEN_VAR = { zib: ['#55e3c2', '#f080b8', '#9ae04a', '#5c9ef8'], bolt: ['#e9edf5', '#d4dbe8', '#f2d27a', '#d85050'], rokk: ['#f08848', '#9a58c8', '#55a855', '#6aa6ea'] };
function alienLook(t, i = 0) { const v = ((i % 4) + 4) % 4; return { sp: t.sp, v, skin: (ALIEN_VAR[t.sp] || [])[v] || t.skin, k: 'a.' + t.sp + v }; }
const CUPS =['ROOKIE CUP', 'CITY LEAGUE', 'NATIONAL TROPHY', 'WORLD FINALS'];
// d = difficulty 0..2
const STAGES = [
  { overs: 2, wk: 3, target: 12, d: 0, tod: 'day' },
  { overs: 2, wk: 3, target: 18, d: .2, tod: 'day' },
  { overs: 2, wk: 3, target: 24, d: .4, tod: 'dusk' },
  { overs: 3, wk: 3, target: 34, d: .6, tod: 'day' },
  { overs: 3, wk: 3, target: 40, d: .8, tod: 'dusk' },
  { overs: 3, wk: 3, target: 46, d: 1, tod: 'night' },
  { overs: 4, wk: 4, target: 58, d: 1.15, tod: 'day' },
  { overs: 4, wk: 4, target: 66, d: 1.3, tod: 'dusk' },
  { overs: 3, wk: 3, target: 54, d: 1.45, tod: 'night' },
  { overs: 5, wk: 5, target: 78, d: 1.6, tod: 'dusk' },
  { overs: 5, wk: 4, target: 86, d: 1.8, tod: 'night' },
  { overs: 5, wk: 4, target: 94, d: 2, tod: 'night' }
];
const BATS = [
  { n: 'WILLOW CLASSIC', cost: 0, pow: 0, tim: 0, c: '#e8c98a', e: '#b98d4a', tr: '#ffffff' },
  { n: 'THUNDER BLADE', cost: 400, pow: .07, tim: 0, c: '#5ec8ff', e: '#1d6fb8', tr: '#7fe0ff' },
  { n: 'PRECISION PRO', cost: 900, pow: .02, tim: .14, c: '#7dffb0', e: '#14915a', tr: '#a8ffd0' },
  { n: 'INFERNO', cost: 1800, pow: .11, tim: .09, c: '#ff7a3d', e: '#a3260d', tr: '#ffb347' },
  { n: 'GOLDEN LEGEND', cost: 3500, pow: .16, tim: .18, c: '#ffd84a', e: '#b8860b', tr: '#fff3a0' }
];
const TOD = {
  day: { sky: ['#1f8fe8', '#9fdcff'], g1: '#4fbf4a', g2: '#43ad40', dim: 0, stand: '#27356b' },
  dusk: { sky: ['#2a246e', '#ff8f4f'], g1: '#44ad4c', g2: '#3a9d44', dim: .12, stand: '#231f52' },
  night: { sky: ['#040820', '#1a2a6c'], g1: '#33a552', g2: '#2a9448', dim: .22, stand: '#141737' }
};
const REGION = a => { // a: degrees, 0 straight, + off side
  const s = a < 0 ? ['STRAIGHT', 'MID-ON', 'MIDWICKET', 'SQUARE LEG', 'FINE LEG'] : ['STRAIGHT', 'MID-OFF', 'COVER', 'POINT', 'THIRD MAN'];
  const b = Math.abs(a); return s[b < 12 ? 0 : b < 40 ? 1 : b < 75 ? 2 : b < 115 ? 3 : 4];
};
