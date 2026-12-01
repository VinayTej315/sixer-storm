"""Cuts the character sheets into rig parts (head, torso, upper and lower limbs, feet) so the existing artwork
can be animated as a jointed puppet. Nothing is redrawn: every pixel comes from art/generated/characters.

  tools/.venv/Scripts/python tools/rig_parts.py [cache dir] [debug dir]

Writes www/assets/rig_<name>.png (parts), rig_<name>_kit.png (recolour shading + mask) and rig.js (window.RIG).
Each view of a sheet has its joints marked below, in pixels of that view's crop (see rig_measure.py).
'r' and 'l' are the character's own right and left.
"""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
import bake_art as B

SCALE = .6            # parts are stored at this fraction of the sheet's resolution
RIGS = {
    'player': dict(sheet='fielder_sheet', kit='magenta', views={
        'front': dict(neck=(217, 300), pel=(217, 500), up=(0, -1), toe=(0, 1), tw=64,
                      shr=(152, 350), elr=(127, 414), wrr=(101, 478), shl=(282, 350), ell=(307, 414), wrl=(333, 478),
                      hpr=(185, 508), knr=(177, 590), anr=(168, 668), hpl=(249, 508), knl=(257, 590), anl=(266, 668)),
        'back': dict(neck=(144, 300), pel=(144, 500), up=(0, -1), toe=(0, 1), tw=64,
                     shl=(80, 350), ell=(52, 414), wrl=(27, 478), shr=(209, 350), elr=(237, 414), wrr=(262, 478),
                     hpl=(112, 508), knl=(103, 590), anl=(94, 668), hpr=(177, 508), knr=(185, 590), anr=(193, 668)),
        'side': dict(neck=(138, 300), pel=(144, 500), up=(0, -1), toe=(1, .12), tw=46,
                     shr=(134, 350), elr=(138, 416), wrr=(146, 478), hpr=(144, 508), knr=(141, 590), anr=(138, 668)),
        'quarter': dict(neck=(155, 300), up=(0, -1)),
    }),
    'hero': dict(sheet='hero_sheet', kit='blue', views={
        'front': dict(neck=(201, 326), pel=(201, 515), up=(0, -1), toe=(0, 1), tw=66, drop=[(0, 548, 118, 768)],
                      shr=(140, 366), elr=(112, 428), wrr=(97, 478), shl=(263, 366), ell=(291, 428), wrl=(306, 478),
                      hpr=(168, 522), knr=(157, 600), anr=(150, 682), hpl=(235, 522), knl=(246, 600), anl=(252, 682)),
        'back': dict(neck=(150, 326), pel=(150, 515), up=(0, -1), toe=(0, 1), tw=66, split=1, drop=[(240, 552, 347, 768)],
                     shl=(88, 366), ell=(60, 428), wrl=(42, 478), shr=(212, 366), elr=(240, 428), wrr=(258, 478),
                     hpl=(116, 522), knl=(105, 600), anl=(100, 682), hpr=(184, 522), knr=(196, 600), anr=(202, 682)),
        'side': dict(neck=(154, 334), pel=(158, 515), up=(0, -1), toe=(1, .12), tw=50, drop=[(0, 560, 128, 768)],
                     shr=(150, 368), elr=(152, 430), wrr=(156, 480), hpr=(158, 522), knr=(160, 600), anr=(160, 682)),
        'quarter': dict(neck=(168, 330), up=(0, -1)),
    }),
}
RAD = dict(uarm=.75, larm=.8, uleg=1.0, lleg=.95)        # limb radius as a fraction of the arm / leg width measured below


def seg_dist(P, a, b):
    """Distance from every pixel to segment a-b, and the position along it (0 at a, 1 at b)."""
    a = np.array(a, np.float32); b = np.array(b, np.float32); d = b - a; L2 = max(1e-6, float(d @ d))
    t = np.clip(((P - a) @ d) / L2, 0, 1)
    return np.linalg.norm(P - (a + t[..., None] * d), axis=-1), t


def fill_from(img, known, want, rounds=60):
    """Grow known pixels' colours into the wanted area (for skin or kit hidden behind a limb in the artwork)."""
    a = img.astype(np.float32).copy(); k = known.copy()
    for _ in range(rounds):
        need = want & ~k
        if not need.any():
            break
        acc = np.zeros_like(a); cnt = np.zeros(k.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sh = np.roll(k, (dy, dx), (0, 1)); acc += np.roll(a, (dy, dx), (0, 1)) * sh[..., None]; cnt += sh
        got = need & (cnt > 0); a[got] = acc[got] / cnt[got][:, None]; k |= got
    return a, k


def cut_view(img, J, kit, hero):
    """Returns {part: (rgba array, kit rgba array, anchor A, anchor B)} for one view."""
    A = np.asarray(img).astype(np.float32); H, W = A.shape[:2]
    for (x0, y0, x1, y1) in J.get('drop', []):               # the bat in the hand: the game draws its own bat
        A[y0:y1, x0:x1, 3] = 0
    op = A[..., 3] > 40
    K = np.asarray(B.kit_layer(Image.fromarray(A.astype(np.uint8), 'RGBA'), kit)).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); P = np.dstack([xx, yy])
    neck = J['neck']; parts = {}
    head = op & (yy < neck[1] + 4)
    if 'pel' not in J:                                       # head-only view
        return {'head': _part(A, K, head | (op & (yy < neck[1] + 16) & (np.abs(xx - neck[0]) < 26)), neck, (neck[0] + J['up'][0] * 100, neck[1] + J['up'][1] * 100))}
    sides = [s for s in 'rl' if 'sh' + s in J]
    aw = J['tw'] * .36; lw = J['tw'] * .5
    bones = {'torso': (J['pel'], (neck[0], neck[1] + 30), J['tw'])}
    for s in sides:
        wr = np.array(J['wr' + s], np.float32); el = np.array(J['el' + s], np.float32); tip = wr + (wr - el) * .8
        bones['uarm_' + s] = (J['sh' + s], J['el' + s], aw * RAD['uarm']); bones['larm_' + s] = (J['el' + s], tuple(tip), aw * RAD['larm'] * (1.5 if hero else 1.15))
        bones['uleg_' + s] = (J['hp' + s], J['kn' + s], lw * RAD['uleg']); bones['lleg_' + s] = (J['kn' + s], J['an' + s], lw * RAD['lleg'] * (1.25 if hero else 1))
    body = op & ~head; single = len(sides) == 1; armmask = np.zeros_like(op); arms = {}
    if single:      # side view: the arm lies over the body, so it is taken first by its own width and the body behind it is filled in
        s = sides[0]; ar = J.get('ar', J['tw'] * .58)
        dl = seg_dist(P, *bones['larm_' + s][:2])[0]; du = seg_dist(P, *bones['uarm_' + s][:2])[0]
        arms['larm_' + s] = body & (dl < ar * (1.2 if hero else 1.0)); arms['uarm_' + s] = body & (du < ar) & ~arms['larm_' + s]
        armmask = arms['larm_' + s] | arms['uarm_' + s]
        for n in list(arms):
            del bones[n]
    names = list(bones); D = np.stack([seg_dist(P, bones[n][0], bones[n][1])[0] / bones[n][2] for n in names])
    own = D.argmin(0)
    feet = {}
    for s in sides:                                          # shoes: everything below the ankle, split between the legs
        an = J['an' + s]; other = J.get('an' + ('l' if s == 'r' else 'r'))
        f = body & (yy > an[1] - 4)
        if other:
            f &= (np.abs(xx - an[0]) <= np.abs(xx - other[0]))
        feet[s] = f
    allfeet = np.zeros_like(op)
    for f in feet.values():
        allfeet |= f
    img2, kit2 = A.copy(), K.copy()                          # the artwork with whatever an arm hid painted back in
    for i, n in enumerate(names):
        m = body & (own == i) & ~allfeet
        a0, a1, r = bones[n]
        hidden = m & armmask
        if hidden.any():                                     # body behind the arm: carry the nearest visible pixel up or down each column
            known = m & ~armmask; kk = known & (K[..., 3] > 200)   # (keeps trouser stripes running straight); plain kit colour where a column has none
            src = kk if kk.sum() > 50 else known
            img2[..., :3][hidden] = np.median(A[..., :3][src], 0); img2[..., 3][hidden] = 255; kit2[hidden] = np.median(K[src], 0)
            for x in np.nonzero(hidden.any(0))[0]:
                yk = np.nonzero(known[:, x])[0]
                if len(yk) < 3:
                    continue
                yh = np.nonzero(hidden[:, x])[0]; near = yk[np.abs(yk[None, :] - yh[:, None]).argmin(1)]
                img2[yh, x, :3] = A[near, x, :3]; kit2[yh, x] = K[near, x]
        if n != 'torso':                                     # a round cap over the joint the part turns about, so no gap opens when it moves
            m |= op & ~head & ~allfeet & ~armmask & (np.hypot(xx - a0[0], yy - a0[1]) < r * .92) & (D[i] < 1.25)
        parts[n] = m
    parts.update(arms)
    tm = parts['torso'].copy()                               # the torso keeps the hips, so the tops of the legs stay covered
    for s in sides:
        tm |= op & ~head & ~armmask & (np.hypot(xx - J['hp' + s][0], yy - J['hp' + s][1]) < lw * .9) & (yy < J['hp' + s][1] + lw * .5)
    # smooth the torso's outline: where it was split from the arms the boundary leaves thin spikes at the shoulders, which
    # stick out as seams when an arm swings away. An opening with a small disc removes anything thinner than the disc.
    from scipy import ndimage
    rr = max(2, int(round(J['tw'] * .06))); yd, xd = np.mgrid[-rr:rr + 1, -rr:rr + 1]
    tm = ndimage.binary_opening(tm, structure=np.hypot(xd, yd) <= rr)
    out = {'head': _part(A, K, head | (op & (yy < neck[1] + 18) & (np.abs(xx - neck[0]) < 30)), neck, (neck[0] + J['up'][0] * 100, neck[1] + J['up'][1] * 100)),
           'torso': _part(img2, kit2, tm, J['pel'], neck)}
    if hero and J.get('split'):                              # two bones for the batter's body: the hips, and the chest that bends and turns over them
        bf = .2; bx, by = J['pel'][0] + (neck[0] - J['pel'][0]) * bf, J['pel'][1] + (neck[1] - J['pel'][1]) * bf   # the belt, on the spine line
        ov = J['tw'] * .3
        out['hips'] = _part(img2, kit2, tm & (yy > by - ov), J['pel'], (bx, by))
        out['chest'] = _part(img2, kit2, tm & (yy < by + ov * .4), (bx, by), neck)
    for s in sides:
        out['uarm_' + s] = _part(A, K, parts['uarm_' + s], J['sh' + s], J['el' + s]); out['larm_' + s] = _part(A, K, parts['larm_' + s], J['el' + s], palm(J, s, hero))
        out['uleg_' + s] = _part(img2, kit2, parts['uleg_' + s], J['hp' + s], J['kn' + s]); out['lleg_' + s] = _part(img2, kit2, parts['lleg_' + s], J['kn' + s], J['an' + s])
        an = J['an' + s]; cap = op & (np.hypot(xx - an[0], yy - an[1]) < lw * .8)
        out['foot_' + s] = _part(A, K, feet[s] | cap, an, (an[0] + J['toe'][0] * 60, an[1] + J['toe'][1] * 60))
    return out


def palm(J, s, hero):
    """Middle of the hand (or glove): where a bat handle or ball sits. The forearm part runs from the elbow to here."""
    el, wr = np.array(J['el' + s], np.float32), np.array(J['wr' + s], np.float32)
    return tuple(wr + (wr - el) * (.55 if hero else .4))


def dims(J, top, bot, hero):
    """Body proportions for the animation solver, in units of the figure's height, from the front view's joints."""
    H = bot - top + 1; g = lambda p: (bot - p[1]) / H; d2 = lambda a, b: float(np.hypot(a[0] - b[0], a[1] - b[1])) / H
    m = lambda f: (f('r') + f('l')) / 2
    d = dict(ANK=m(lambda s: g(J['an' + s])), KNEE=m(lambda s: g(J['kn' + s])), HIP=m(lambda s: g(J['hp' + s])), HIPX=abs(J['hpr'][0] - J['hpl'][0]) / 2 / H,
             FOOTX=abs(J['anr'][0] - J['anl'][0]) / 2 / H, PEL=g(J['pel']), NECK=g(J['neck']), SHX=abs(J['shr'][0] - J['shl'][0]) / 2 / H,
             UARM=m(lambda s: d2(J['sh' + s], J['el' + s])), LARM=m(lambda s: d2(J['el' + s], palm(J, s, hero))))
    d['SPINE'] = d['PEL'] + (d['NECK'] - d['PEL']) * .18; d['SHZ'] = m(lambda s: g(J['sh' + s])) - d['SPINE']
    return {k: round(v, 4) for k, v in d.items()}


def bat_anchors():
    """Grip and toe of the bat in the cast atlas cell, found from the shape (the blade end is the wide one)."""
    art = json.loads(open(os.path.join(B.OUT, 'atlas.js'), encoding='utf-8').read().split('=', 1)[1].rstrip().rstrip(';'))
    fr = art['cast']['frames']['bat']; a = np.asarray(Image.open(os.path.join(B.OUT, 'cast.png')).convert('RGBA'))[fr['y']:fr['y'] + fr['h'], fr['x']:fr['x'] + fr['w']]
    ys, xs = np.nonzero(a[..., 3] > 128); P = np.stack([xs, ys], 1).astype(np.float32); c = P.mean(0)
    w, v = np.linalg.eigh(np.cov((P - c).T)); ax = v[:, 1]; t = (P - c) @ ax; lo, hi = t.min(), t.max(); L = hi - lo
    perp = np.abs((P - c) @ v[:, 0]); wl = perp[t < lo + L * .15].max(); wh = perp[t > hi - L * .15].max()
    handle, toe = (c + ax * lo, c + ax * hi) if wl < wh else (c + ax * hi, c + ax * lo)
    grip = handle + (toe - handle) * .24                      # bottom hand near the foot of the handle; the top hand sits above it
    return [round(float(x), 1) for x in (grip[0], grip[1], toe[0], toe[1])]


def _part(A, K, mask, a, b):
    m = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6))).astype(np.float32) / 255
    ys, xs = np.nonzero(mask); x0, x1, y0, y1 = xs.min() - 2, xs.max() + 3, ys.min() - 2, ys.max() + 3
    x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(A.shape[1], x1), min(A.shape[0], y1)
    rgba = A[y0:y1, x0:x1].copy(); rgba[..., 3] *= m[y0:y1, x0:x1]
    kit = K[y0:y1, x0:x1].copy(); kit[..., 3] *= m[y0:y1, x0:x1]
    return (rgba, kit, (a[0] - x0, a[1] - y0), (b[0] - x0, b[1] - y0))


def shade_layer(rgb, mask, alpha):
    """Recolour source: neutral shading (128 = the material's median tone) in RGB, where it applies in A (as kit_layer)."""
    lum = .299 * rgb[..., 0] + .587 * rgb[..., 1] + .114 * rgb[..., 2]
    core = (mask > .8) & (alpha > 200)
    base = float(np.median(lum[core])) if core.sum() > 20 else 128.0
    sh = np.clip(.5 * lum / max(1.0, base), 0, 1) * 255
    return np.dstack([sh, sh, sh, mask * alpha])


def tone_layers(rgba, head):
    """Masks for re-toning a part's skin and (on heads) hair, so players can differ in skin tone and hair colour."""
    r, g, b, al = rgba[..., 0], rgba[..., 1], rgba[..., 2], rgba[..., 3]
    lum = .299 * r + .587 * g + .114 * b; mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b)
    skin = ((r > g + 4) & (g > b + 4) & (r - b > 38) & (r - b < 150) & (lum > 100) & (lum < 238)).astype(np.float32)
    hair = np.zeros_like(skin)
    if head:
        whites = (lum > 200) & (mx - mn < 34) & (al > 128)                    # eye whites (and anything white): keep the irises inside them out of the hair
        near = np.asarray(Image.fromarray((whites * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(19))) > 0
        hair = ((lum < 84) & (r >= g - 2) & (g >= b - 8) & (r - b > 4) & (r - b < 80) & (r - g < 42) & ~near).astype(np.float32)   # dark, not reddish (skin in shadow is)
    soft = lambda m: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))).astype(np.float32) / 255
    rgb = rgba[..., :3]
    return shade_layer(rgb, soft(skin), al), shade_layer(rgb, soft(hair), al)


def pack(name, items, rmeta, debug):
    """Pack parts into rig_<name>.png and rig_<name>_kit.png, tallest first in rows; records each part in rmeta."""
    items = sorted(items, key=lambda it: -it[2].shape[0]); Wd = 1024; x = y = rowh = 0; place = []
    sc = lambda arr: Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGBA').resize((max(1, round(arr.shape[1] * SCALE)), max(1, round(arr.shape[0] * SCALE))), Image.LANCZOS)
    for (view, pn, rgba, kit, pa, pb) in items:
        im, km = sc(rgba), sc(kit); sk, hr = tone_layers(rgba, pn == 'head' and (name != 'hero' or view == 'back')); sm, hm = sc(sk), sc(hr)   # under the helmet only the back of his hair shows cleanly
        if x + im.width + 2 > Wd:
            x = 0; y += rowh + 2; rowh = 0
        place.append((view, pn, im, km, sm, hm, x, y, pa, pb)); x += im.width + 2; rowh = max(rowh, im.height)
    Hd = y + rowh; atlas, katlas, satlas, hatlas = [Image.new('RGBA', (Wd, Hd), (0, 0, 0, 0)) for _ in range(4)]
    for (view, pn, im, km, sm, hm, x, y, pa, pb) in place:
        atlas.paste(im, (x, y)); katlas.paste(km, (x, y)); satlas.paste(sm, (x, y)); hatlas.paste(hm, (x, y))
        rmeta['views'][view]['parts'][pn] = [x, y, im.width, im.height, round(pa[0] * SCALE, 1), round(pa[1] * SCALE, 1), round(pb[0] * SCALE, 1), round(pb[1] * SCALE, 1)]
    atlas.save(os.path.join(B.OUT, 'rig_%s.png' % name), optimize=True); katlas.save(os.path.join(B.OUT, 'rig_%s_kit.png' % name), optimize=True)
    satlas.save(os.path.join(B.OUT, 'rig_%s_skin.png' % name), optimize=True); hatlas.save(os.path.join(B.OUT, 'rig_%s_hair.png' % name), optimize=True)
    rmeta['img'] = 'rig_%s.png' % name; rmeta['kit'] = 'rig_%s_kit.png' % name; rmeta['skin'] = 'rig_%s_skin.png' % name; rmeta['hair'] = 'rig_%s_hair.png' % name
    print('%s: %d parts, atlas %dx%d' % (name, len(place), Wd, Hd))
    if debug:
        bg = Image.new('RGBA', atlas.size, (60, 170, 70, 255)); bg.alpha_composite(atlas); bg.convert('RGB').save(os.path.join(debug, 'atlas_%s.jpg' % name), quality=88)
        for tag, im in (('skin', satlas), ('hair', hatlas)):
            bg = Image.new('RGBA', im.size, (40, 40, 40, 255)); bg.alpha_composite(im); bg.convert('RGB').save(os.path.join(debug, 'atlas_%s_%s.jpg' % (name, tag)), quality=88)
    return rmeta


def rescale(rgba, kit, pa, pb, s, keep_len=False):
    """Scale a part's pixels by s about its first anchor. keep_len: the bone keeps its length, so the art draws s times bigger."""
    h, w = rgba.shape[:2]; W, Hh = max(1, round(w * s)), max(1, round(h * s))
    rz = lambda arr: np.asarray(Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGBA').resize((W, Hh), Image.LANCZOS)).astype(np.float32)
    na = (pa[0] * s, pa[1] * s)
    nb = (na[0] + (pb[0] - pa[0]), na[1] + (pb[1] - pa[1])) if keep_len else (pb[0] * s, pb[1] * s)
    return rz(rgba), rz(kit), na, nb


def strip_handle(rgba, kit, pa, pb):
    """The batting gloves hold the bat's navy handle; a keeper's gloves are empty. Clears navy pixels past the palm."""
    rgba = rgba.copy(); kit = kit.copy(); h, w = rgba.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); d = np.array(pb, np.float32) - np.array(pa, np.float32)
    t = ((xx - pa[0]) * d[0] + (yy - pa[1]) * d[1]) / max(1e-6, float(d @ d))
    r, g, b = rgba[..., 0], rgba[..., 1], rgba[..., 2]
    navy = (b > 60) & (r < 90) & (g < 100) & (b - r > 30)
    gone = navy & (t > .92)
    rgba[..., 3][gone] = 0; kit[..., 3][gone] = 0
    return rgba, kit


def keeper(cutsets, meta, debug):
    """The wicketkeeper: a fielder wearing the batter's pads and gloves, all from the artwork; the gloves a size bigger."""
    items = []; rmeta = {'views': {}, 'dims': meta['player']['dims']}
    for view, parts in cutsets['player'].items():
        rmeta['views'][view] = {'H': meta['player']['views'][view]['H'], 'parts': {}}
        k = meta['player']['views'][view]['H'] / meta['hero']['views'][view]['H']       # the batter's art, drawn to the fielder's scale
        hp = cutsets['hero'].get(view, {})
        for pn, (rgba, kit, pa, pb) in parts.items():
            if pn.startswith(('larm', 'lleg')) and pn in hp:
                rgba, kit, pa, pb = hp[pn]
                if pn.startswith('larm'):
                    rgba, kit = strip_handle(rgba, kit, pa, pb)
                    rgba, kit, pa, pb = rescale(rgba, kit, pa, pb, k * 1.22, keep_len=True)
                else:
                    rgba, kit, pa, pb = rescale(rgba, kit, pa, pb, k)
            items.append((view, pn, rgba, kit, pa, pb))
    return pack('keeper', items, rmeta, debug)


UMPIRE = dict(neck=(512, 478), pel=(512, 762), up=(0, -1),
              shr=(406, 528), elr=(372, 640), wrr=(390, 735), shl=(618, 528), ell=(652, 640), wrl=(634, 735),
              hpr=(462, 772), knr=(460, 850), anr=(456, 912), hpl=(562, 772), knl=(566, 850), anl=(568, 912))


def umpire(cutsets, meta, cache, debug):
    """The umpire, cut from his own render. In the art his hands are clasped behind his back, so each forearm is the
    fielder's forearm and hand from the artwork with the sleeve turned into his white coat and the hand toned to his skin."""
    path = os.path.join(cache, 'umpire_front.png')
    if not os.path.exists(path):
        c = B.cutout(Image.open(os.path.join(B.SRC, 'characters', 'umpire_idle.png')))
        a = np.asarray(c).copy(); rows = np.nonzero((a[..., 3] > 128).any(1))[0]; foot = rows[-1]
        low = np.zeros(a.shape[:2], bool); low[int(foot - (foot - rows[0]) * .1):] = True; a[low & (a[..., 3] < 150), 3] = 0
        Image.fromarray(a, 'RGBA').save(path)
    A = np.asarray(Image.open(path)).astype(np.float32); K = np.zeros_like(A); J = UMPIRE
    H, W = A.shape[:2]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); op = A[..., 3] > 40
    ys = np.nonzero((A[..., 3] > 128).any(1))[0]; top, bot = ys[0], ys[-1]
    head = op & (yy < J['neck'][1] + 4)
    legs = op & (yy >= J['pel'][1] + 2)
    inner = lambda y, a, b, c: np.interp(y, [500, 600, 690], [a, b, c])
    arm_r = op & ~head & (yy > 498) & (yy < 692) & (xx < inner(yy, 404, 396, 404))
    arm_l = op & ~head & (yy > 498) & (yy < 692) & (xx > inner(yy, 620, 628, 620))
    torso = op & ~head & ~legs & ~arm_r & ~arm_l
    cap = lambda sh: op & ~head & (np.hypot(xx - sh[0], yy - sh[1]) < 30)
    parts = {'head': _part(A, K, head | (op & (yy < J['neck'][1] + 20) & (np.abs(xx - J['neck'][0]) < 34)), J['neck'], (J['neck'][0], J['neck'][1] - 100)),
             'torso': _part(A, K, torso, J['pel'], J['neck']),
             'uleg_r': _part(A, K, legs, J['hpr'], J['knr']),
             'uarm_r': _part(A, K, arm_r | cap(J['shr']), J['shr'], J['elr']),
             'uarm_l': _part(A, K, arm_l | cap(J['shl']), J['shl'], J['ell'])}
    face = A[int(top + (J['neck'][1] - top) * .55):J['neck'][1] - 40, 440:585]; fm = face[..., 3] > 200
    fr, fg, fb = face[..., 0][fm], face[..., 1][fm], face[..., 2][fm]
    sk = (fr > fg) & (fg > fb) & (fr - fb > 40); ump_skin = np.array([fr[sk].mean(), fg[sk].mean(), fb[sk].mean()])
    coat = np.median(A[..., :3][torso & (A[..., 0] > 200) & (A[..., 2] > 200)], 0)
    k = (bot - top + 1) / (meta['player']['views']['front']['H'] / SCALE)
    for s in 'rl':
        rgba, kit, pa, pb = cutsets['player']['front']['larm_' + s]
        rgba, kit, pa, pb = rescale(rgba, kit, pa, pb, k)
        h, w = rgba.shape[:2]; y2, x2 = np.mgrid[0:h, 0:w].astype(np.float32); d = np.array(pb) - np.array(pa)
        t = ((x2 - pa[0]) * d[0] + (y2 - pa[1]) * d[1]) / float(d @ d)
        lum = .299 * rgba[..., 0] + .587 * rgba[..., 1] + .114 * rgba[..., 2]; sl = (t < .62) & (rgba[..., 3] > 20)
        med = np.median(lum[sl]) if sl.any() else 150
        rgb = rgba[..., :3].copy()
        rgb[sl] = np.clip(coat[None, :] * np.clip(lum[sl] / med, .62, 1.08)[:, None] * np.where((t[sl] > .55)[:, None], .86, 1), 0, 255)
        hand = ~sl & (rgba[..., 3] > 20); hs = (rgb[..., 0] > rgb[..., 1]) & hand
        if hs.any():
            rgb[hs] = np.clip(rgb[hs] * (ump_skin / rgb[hs].mean(0))[None, :], 0, 255)
        rgba = np.dstack([rgb, rgba[..., 3]])
        parts['larm_' + s] = (rgba, np.zeros_like(rgba), pa, pb)
        # the upper arm: in his render it is only the sliver of sleeve showing at his side (his hands are behind his back),
        # which stretches into a thin white strip when he signals. The fielder's full upper arm, in his coat, instead.
        rgba, kit, pa, pb = cutsets['player']['front']['uarm_' + s]
        rgba, kit, pa, pb = rescale(rgba, kit, pa, pb, k * 1.06)
        lum = .299 * rgba[..., 0] + .587 * rgba[..., 1] + .114 * rgba[..., 2]; on = rgba[..., 3] > 20
        med = np.median(lum[on]) if on.any() else 150
        rgb = np.clip(coat[None, None, :] * np.clip(lum / med, .7, 1.06)[..., None], 0, 255)
        parts['uarm_' + s] = (np.dstack([rgb, rgba[..., 3]]), np.zeros_like(rgba), pa, pb)
    rmeta = {'views': {'front': {'H': round((bot - top + 1) * SCALE, 1), 'parts': {}}}, 'dims': dims(J, top, bot, False)}
    items = [('front', pn, rgba, kit, pa, pb) for pn, (rgba, kit, pa, pb) in parts.items()]
    return pack('umpire', items, rmeta, debug)


def clear_number(im, J):
    """The hero's back view has his 7 painted on the shirt. The game draws each batter's own number there instead, so the
    7 is painted over with the shirt around it. Returns the image and where the number sat: [dx, dy, height] from the
    pelvis anchor, in pixels of the parts atlas."""
    from scipy import ndimage
    a = np.asarray(im).astype(np.float32); r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    yel = (r > 150) & (g > 120) & (b < 130) & (r - b > 60) & (al > 100)
    win = np.zeros(yel.shape, bool); win[355:455, 100:200] = True
    lab, n = ndimage.label(yel & win); sz = ndimage.sum(yel & win, lab, range(1, n + 1)); blob = lab == (1 + int(np.argmax(sz)))
    ys, xs = np.nonzero(blob); want = ndimage.binary_dilation(blob, iterations=3) & (al > 100)
    known = (al > 200) & ~want & (b > r + 40)                                        # the shirt's blue round it
    filled, _ = fill_from(a[..., :3], known, want, rounds=80)
    a[..., :3][want] = filled[want]
    pel = J['pel']; num = [round((xs.mean() - pel[0]) * SCALE, 1), round((ys.mean() - pel[1]) * SCALE, 1), round((ys.max() - ys.min() + 1) * SCALE, 1)]
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA'), num


def main():
    cache = sys.argv[1] if len(sys.argv) > 1 else os.path.join(B.ROOT, 'build', 'rig_cache'); debug = sys.argv[2] if len(sys.argv) > 2 else None
    os.makedirs(cache, exist_ok=True); meta = {}; cutsets = {}
    for name, rig in RIGS.items():
        sheet = Image.open(os.path.join(B.SRC, 'characters', rig['sheet'] + '.png')); cuts = {}; hero = name == 'hero'
        for box, view in zip(B.split_views(sheet), ['front', 'quarter', 'side', 'back']):
            path = os.path.join(cache, '%s_%s.png' % (rig['sheet'], view))
            if not os.path.exists(path):
                raise SystemExit('run rig_measure.py %s %s first' % (rig['sheet'], cache))
            cuts[view] = Image.open(path).convert('RGBA')
        items = []; rmeta = {'views': {}}; cutset = {}
        if hero:
            cuts['back'], rmeta['num'] = clear_number(cuts['back'], rig['views']['back'])
            Jb = rig['views']['back']; bf = .2                # the number again, from the chest's anchor (the belt)
            rmeta['numC'] = [round(rmeta['num'][0] - (Jb['neck'][0] - Jb['pel'][0]) * bf * SCALE, 1), round(rmeta['num'][1] - (Jb['neck'][1] - Jb['pel'][1]) * bf * SCALE, 1), rmeta['num'][2]]
        for view, J in rig['views'].items():
            a = np.asarray(cuts[view]); ys = np.nonzero((a[..., 3] > 128).any(1))[0]
            parts = cut_view(cuts[view], J, rig['kit'], hero); cutset[view] = parts
            rmeta['views'][view] = {'H': round((ys[-1] - ys[0] + 1) * SCALE, 1), 'parts': {}}
            if view == 'front':
                rmeta['dims'] = dims(J, ys[0], ys[-1], hero)
            for pn, (rgba, kit, pa, pb) in [(k_, v_) for k_, v_ in parts.items() if not k_.startswith('_')]:
                items.append((view, pn, rgba, kit, pa, pb))
            if debug:
                os.makedirs(debug, exist_ok=True); d = cuts[view].copy(); bg = Image.new('RGBA', d.size, (60, 170, 70, 255)); bg.alpha_composite(d); dr = ImageDraw.Draw(bg)
                for a_, b_ in (('neck', 'pel'),) + tuple((p + s, q + s) for s in 'rl' for p, q in (('sh', 'el'), ('el', 'wr'), ('hp', 'kn'), ('kn', 'an'))):
                    if a_ in J and b_ in J:
                        dr.line([J[a_], J[b_]], fill=(255, 255, 0), width=3)
                for k, v in J.items():
                    if isinstance(v, tuple) and len(v) == 2 and k not in ('up', 'toe'):
                        dr.ellipse([v[0] - 5, v[1] - 5, v[0] + 5, v[1] + 5], fill=(255, 0, 0))
                bg.convert('RGB').save(os.path.join(debug, 'joints_%s_%s.jpg' % (name, view)), quality=88)
        cutsets[name] = cutset
        meta[name] = pack(name, items, rmeta, debug)
    meta['keeper'] = keeper(cutsets, meta, debug)
    meta['umpire'] = umpire(cutsets, meta, cache, debug)
    meta['hero']['bat'] = bat_anchors()
    json.dump(meta, open(os.path.join(cache, 'rig_parts.json'), 'w'))
    print('wrote', os.path.join(cache, 'rig_parts.json'))


if __name__ == '__main__':
    main()
