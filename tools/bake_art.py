"""Bake step for Sixer Storm art (see art/Sixer_Storm_Art_Bible.pdf).

Reads the generated renders in art/generated/ (studio renders on a light backdrop),
cuts the characters and props out, and writes game-ready atlases to www/assets/:

  hero.png      hero batting frames, 512px cells, pivot (0.5, 0.9)   [art bible SS1]
  props.png     bat / ball / stumps, 512px cells                     [art bible SS2]
  cast.png      turnaround views of hero, bowler, fielder + umpire, white ball, shop bat
  cast_kit.png  shading + mask of the magenta kit, used to recolour rivals per team at runtime
                (the hero's blue kit too, so in bowling matches he becomes the rival batter)
  hero_kit.png  the same for the hero batting frames
  stadium_day.jpg / stadium_dusk.jpg / stadium_night.jpg
  atlas.js      frame rectangles for all of the above

Run:  tools/.venv/Scripts/python tools/bake_art.py          (needs pillow + numpy)
Set BAKE_DEBUG=<folder> to also write preview images on a green background.
"""
import json, os
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'art', 'generated')
OUT = os.path.join(ROOT, 'www', 'assets')
DEBUG = os.environ.get('BAKE_DEBUG')


# ---------------------------------------------------------------- mask helpers
def to_img(mask):
    return Image.fromarray((mask.astype(np.uint8)) * 255, 'L')


def erode(mask, r):
    return np.asarray(to_img(mask).filter(ImageFilter.MinFilter(2 * r + 1))) > 127 if r > 0 else mask


def dilate(mask, r):
    return np.asarray(to_img(mask).filter(ImageFilter.MaxFilter(2 * r + 1))) > 127 if r > 0 else mask


def _fill_rows(seed, mask):
    """Spread seeds along every horizontal run of `mask` (vectorised)."""
    h, w = mask.shape
    start = mask.copy(); start[:, 1:] &= ~mask[:, :-1]
    gid = np.where(mask, np.cumsum(start, 1) + np.arange(h)[:, None] * (w // 2 + 2), 0)
    has = np.bincount(gid.ravel(), weights=(seed & mask).ravel(), minlength=h * (w // 2 + 2) + 1) > 0
    has[0] = False
    return has[gid]


def flood(seed, mask):
    """Region of `mask` 4-connected to `seed`. Alternating row/column run fills; converges in a few passes."""
    cur = seed & mask
    n0 = -1
    for _ in range(400):
        cur = _fill_rows(cur, mask)
        cur = _fill_rows(cur.T, mask.T).T
        n = int(cur.sum())
        if n == n0:
            break
        n0 = n
    return cur


def flood_from_border(mask):
    """Pixels of `mask` connected to the image border."""
    seed = np.zeros_like(mask); seed[0] = seed[-1] = True; seed[:, 0] = seed[:, -1] = True
    return flood(seed, mask)


def backdrop_model(a):
    """Smooth quadratic fit of the studio backdrop from the outer band of the image."""
    h, w, _ = a.shape
    yy, xx = np.mgrid[0:h, 0:w]
    x = (xx / w - .5).astype(np.float32); y = (yy / h - .5).astype(np.float32)
    band = max(6, int(min(h, w) * .03))
    edge = np.zeros((h, w), bool)
    edge[:band] = edge[-band:] = True; edge[:, :band] = edge[:, -band:] = True
    lum = a.mean(2); sat = a.max(2) - a.min(2)
    med = np.median(lum[edge])
    edge &= (np.abs(lum - med) < 14) & (sat < 12)          # ignore anything touching the frame
    A = np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], -1)
    bg = np.zeros_like(a)
    for c in range(3):
        coef, *_ = np.linalg.lstsq(A[edge], a[..., c][edge], rcond=None)
        bg[..., c] = A @ coef
    return bg


# ---------------------------------------------------------------- cut-out
def cutout(img, tol=5.0, holes=False, shadow='soft', band=.22, tint=.05, smooth=1.6, free=(), keep=(), log=None):
    """RGB studio render -> RGBA with the backdrop removed.

    shadow: 'soft' turns the floor shadow into translucent black (it then darkens whatever is behind it),
            'cut' deletes it, None leaves it alone.
    free / keep: optional (x, y) points inside a walled-in backdrop patch to force it out / keep it.
    """
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    h, w, _ = a.shape
    bg = backdrop_model(a)
    W3 = np.array([.299, .587, .114], np.float32)
    lum = a @ W3; bgl = bg @ W3
    sat = a.max(2) - a.min(2)
    diff = np.abs(a - bg).max(2)
    cand = (diff <= tol) & (sat <= 11)
    cand_e = erode(cand, 1)                                # opening blocks hairline leaks
    back = dilate(flood_from_border(cand_e), 2) & cand
    ys = np.nonzero((~back).any(1))[0]
    if not len(ys):
        return Image.new('RGBA', img.size, (0, 0, 0, 0))

    # backdrop walled in by the figure (between the legs, inside a bent arm). A real gap is exactly the fitted
    # backdrop and dead flat; a white shoe, pad or glove is shaded, so its level drifts or its spread is wider.
    inner = cand_e & ~back
    seeds = erode(inner, 4)
    seen = np.zeros_like(inner)
    forced = set(map(tuple, free)); kept = set(map(tuple, keep))
    while True:
        idx = np.argwhere(seeds & ~seen)
        if not len(idx):
            break
        y, x = idx[0]
        s0 = np.zeros_like(inner); s0[y, x] = True
        comp = flood(s0, inner); seen |= comp
        dl = (lum - bgl)[comp]
        cy, cx = np.nonzero(comp)
        hit = lambda pts: any(comp[py, px] for px, py in pts if 0 <= py < h and 0 <= px < w)
        out = ((abs(dl.mean()) < 2.2 and dl.std() < 1.9) or hit(forced)) and not hit(kept)
        if log is not None:
            log.append('gap at (%d,%d) %dpx mean=%+.2f std=%.2f -> %s' % (int(cx.mean()), int(cy.mean()), len(cy), dl.mean(), dl.std(), 'removed' if out else 'kept'))
        if out:
            back |= dilate(comp, 2) & cand

    zone = np.zeros((h, w), bool); sh_a = np.zeros((h, w), np.float32)
    if shadow:
        # floor shadow: an even darkening of the backdrop, smooth, low down and touching the backdrop
        sm = np.asarray(Image.fromarray(lum.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32)
        gy, gx = np.gradient(sm); grad = np.hypot(gx, gy)
        ratio = a / np.maximum(bg, 1); k = ratio.mean(2)
        even = np.abs(ratio - k[..., None]).max(2) <= tint
        low = np.zeros((h, w), bool); low[int(ys[-1] - (ys[-1] - ys[0]) * band):] = True
        sc = ~back & low & even & (k < .99) & (lum > 80) & (grad <= smooth)
        zone = flood(back, back | sc) & sc
        zone = dilate(erode(zone, 1), 1) & sc
        # everything under the soles is floor. The soles end at the lowest row that still has real contrast.
        hard = ~back & ((bgl - lum > 45) | (sat > 45))
        rows = np.nonzero(hard.sum(1) >= 3)[0]
        if len(rows):
            under = np.zeros((h, w), bool); under[rows[-1] + 3:] = True
            zone |= ~back & under
        if shadow == 'soft':
            sh_a = np.where(zone, np.clip(1 - k, 0, .6), 0).astype(np.float32)
            sh_a = np.asarray(Image.fromarray((sh_a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
    solid = ~back & ~zone

    if holes:
        # see-through gaps of the helmet grille: backdrop-coloured patches ringed by steel, away from the face
        steel = (lum > 70) & (lum < 178) & (sat < 24)
        skin = (a[..., 0] - a[..., 2] > 34) & (a[..., 0] > a[..., 1]) & (lum > 110)
        head = np.zeros((h, w), bool); head[ys[0]:int(ys[0] + (ys[-1] - ys[0]) * .5)] = True
        g = cand & solid & head & ~dilate(skin, 6)
        solid &= ~flood(g & dilate(steel, 2), g)

    # peel the pale fringe left by antialiasing / JPEG ringing along the silhouette
    pale = (diff <= 20) & (sat <= 16)
    for _ in range(3):
        rim = solid & dilate(~solid, 1)
        solid &= ~(rim & pale)
    solid = flood(erode(solid, 3), solid)                   # drop stray specks that are not part of the figure
    # shave the last blended pixel, then feather
    am = to_img(solid).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.8))
    al = np.clip((np.asarray(am).astype(np.float32) / 255 - .12) / .76, 0, 1)
    sh = sh_a * (1 - al)                                    # shadow shows only where the figure is not
    A = al + sh
    rgb = np.where(A[..., None] > 1e-4, a * (al / np.maximum(A, 1e-4))[..., None], 0)
    return Image.fromarray(np.dstack([rgb.clip(0, 255), A * 255]).astype(np.uint8), 'RGBA')


def split_views(img):
    """Split a turnaround sheet into its side-by-side figures (boxes padded into the empty gaps)."""
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    lum = a.mean(2); sat = a.max(2) - a.min(2)
    cols = ((sat > 34) | (lum < 135)).sum(0) > 2
    xs = np.nonzero(cols)[0]
    runs = []; s = p = xs[0]
    for x in xs[1:]:
        if x - p > 12:
            runs.append((s, p)); s = x
        p = x
    runs.append((s, p))
    runs = [r for r in runs if r[1] - r[0] > 40]
    boxes = []
    for i, (x0, x1) in enumerate(runs):
        l = 0 if i == 0 else (runs[i - 1][1] + x0) // 2
        r = img.width if i == len(runs) - 1 else (x1 + runs[i + 1][0]) // 2
        boxes.append((int(l), 0, int(r), img.height))
    return boxes


# ---------------------------------------------------------------- placement
def bbox_alpha(im, thr=24):
    a = np.asarray(im)[..., 3] > thr
    ys = np.nonzero(a.any(1))[0]; xs = np.nonzero(a.any(0))[0]
    return (int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1)


def resize_rgba(im, size):
    """Premultiplied-alpha resize (no light or dark fringes)."""
    a = np.asarray(im).astype(np.float32) / 255
    pm = np.dstack([a[..., :3] * a[..., 3:4], a[..., 3:4]])
    chans = [Image.fromarray((pm[..., i] * 255).astype(np.uint8), 'L').resize(size, Image.LANCZOS) for i in range(4)]
    r = np.dstack([np.asarray(c).astype(np.float32) / 255 for c in chans])
    al = r[..., 3:4]
    rgb = np.where(al > 1e-4, r[..., :3] / np.maximum(al, 1e-4), 0)
    return Image.fromarray((np.dstack([rgb.clip(0, 1), al]) * 255).astype(np.uint8), 'RGBA')


def fit_cell(im, cell, foot=.9, fill=.86, box=None):
    """Trim, scale to `fill` of the cell height and stand the base on the pivot line."""
    box = box or bbox_alpha(im, 128)
    im = im.crop(box)
    s = min(cell * fill / im.height, cell * .94 / im.width)
    im = resize_rgba(im, (max(1, round(im.width * s)), max(1, round(im.height * s))))
    out = Image.new('RGBA', (cell, cell), (0, 0, 0, 0))
    tmp = Image.new('RGBA', (cell, cell), (0, 0, 0, 0))
    tmp.paste(im, ((cell - im.width) // 2, int(cell * foot) - im.height))
    out.alpha_composite(tmp)
    return out


def measure(im):
    """Top row, ground row (soles) and body-centre x of a cut-out figure."""
    op = np.asarray(im)[..., 3] > 128
    rows = np.nonzero(op.sum(1) >= 6)[0]
    top, g = int(rows[0]), int(rows[-1])
    bandm = op[int(top + (g - top) * .5):int(top + (g - top) * .68)]
    xs = np.nonzero(bandm.any(0))[0]
    cols = np.nonzero(op.any(0))[0]
    return dict(top=top, ground=g, ax=float(xs[0] + xs[-1]) / 2, x0=int(cols[0]), x1=int(cols[-1]))


def place(im, s, ax, ground, cell, pivot):
    """Scale by s and put source point (ax, ground) on the cell's pivot."""
    sm = resize_rgba(im, (max(1, round(im.width * s)), max(1, round(im.height * s))))
    tmp = Image.new('RGBA', (cell, cell), (0, 0, 0, 0))
    tmp.paste(sm, (round(pivot[0] * cell - ax * s), round(pivot[1] * cell - (ground + 1) * s)))
    out = Image.new('RGBA', (cell, cell), (0, 0, 0, 0))
    out.alpha_composite(tmp)
    return out


def box_of(cellimg):
    x0, y0, x1, y1 = bbox_alpha(cellimg, 128)
    return [x0, y0, x1 - x0, y1 - y0]


def preview(name, im, bgc=(60, 170, 70)):
    if not DEBUG:
        return
    os.makedirs(DEBUG, exist_ok=True)
    bg = Image.new('RGBA', im.size, bgc + (255,)); bg.alpha_composite(im)
    bg.convert('RGB').save(os.path.join(DEBUG, name + '.jpg'), quality=88)


# ---------------------------------------------------------------- recolour sources
def kit_layer(im, kind):
    """Shading + mask of the recolourable material. RGB: neutral shading (128 = base tone), A: where it applies.
    The game lays a team colour under this with 'hard-light', so folds and highlights survive the recolour."""
    a = np.asarray(im).astype(np.float32)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3] / 255
    lum = .299 * r + .587 * g + .114 * b
    if kind == 'magenta':                                   # pure magenta kit (art bible: #FF00C8)
        m = np.clip(np.minimum((r - g - 25) / 30, (b - g - 12) / 26), 0, 1)
        tone = .5 * np.maximum(r, b) + .5 * lum
    elif kind == 'blue':                                    # Storm XI royal blue (#2F6BFF), so the hero doubles as a rival batter
        m = np.clip((b - np.maximum(r, g) - 40) / 30, 0, 1) * np.clip((b - 125) / 30, 0, 1)
        rows = np.nonzero((al > .5).any(1))[0]               # the navy helmet's lit dome reads as kit blue: leave the top of the figure alone
        if len(rows):
            m[:int(rows[0] + (rows[-1] - rows[0]) * .3)] = 0
        tone = .5 * b + .5 * lum
    else:                                                   # pale willow of the bat blade
        d = r - b
        m = np.clip((d - 18) / 20, 0, 1) * np.clip((135 - d) / 20, 0, 1) * (lum > 140) * (r >= g) * (g >= b)
        tone = lum
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.7))).astype(np.float32) / 255
    core = (m > .9) & (al > .9)
    base = float(np.median(tone[core])) if core.any() else 128.0
    shade = np.clip(.5 * tone / base, 0, 1) * 255
    return Image.fromarray(np.dstack([shade, shade, shade, m * al * 255]).astype(np.uint8), 'RGBA')


def round_mask(im):
    """A ball is a sphere: keep only the disc, which drops any shadow residue clinging to it."""
    a = np.asarray(im).astype(np.float32)
    op = a[..., 3] > 128
    h, w = op.shape
    cols = np.nonzero(op.sum(0) > h * .12)[0]; rows = np.nonzero(op.sum(1) > w * .12)[0]
    d = cols[-1] - cols[0] + 1
    cx, cy = (cols[0] + cols[-1]) / 2, rows[0] + d / 2
    yy, xx = np.mgrid[0:h, 0:w]
    edge = np.clip(d / 2 - np.hypot(xx - cx, yy - cy) + .5, 0, 1)
    a[..., 3] *= edge
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def white_ball(im):
    """White ball with a red seam, derived from the red ball render (for dusk and night matches)."""
    a = np.asarray(im).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = np.clip((r - np.maximum(g, b) - 30) / 60, 0, 1)[..., None]
    v = (np.maximum(np.maximum(r, g), b) / 205.0)[..., None]
    leather = np.clip(np.array([246, 246, 240], np.float32) * np.clip(v, .35, 1.06), 0, 255)
    seam = np.clip(np.array([190, 40, 46], np.float32) * (np.minimum(np.minimum(r, g), b) / 235.0)[..., None], 0, 255)
    rgb = leather * red + seam * (1 - red)
    return Image.fromarray(np.dstack([rgb, a[..., 3]]).astype(np.uint8), 'RGBA')


# ---------------------------------------------------------------- stadium
# Measured on art/generated/environments/stadium_bat_day.png (768 x 1376).
STADIUM = dict(rope=683, cloud_floor=.235, lamps=[(51, 247), (718, 247)], lamp_box=[(0, 190, 100, 380), (668, 190, 768, 380)])


def grade_stadium(day, mode):
    """Dusk / night versions of the daylight stadium render."""
    a = np.asarray(day.convert('RGB')).astype(np.float32) / 255
    H, W, _ = a.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    y = yy / H
    r, b = a[..., 0], a[..., 2]
    mn = a.min(2); mx = a.max(2)
    rope = STADIUM['rope'] / H
    upper = np.clip((rope + .004 - y) / .012, 0, 1)                       # 1 above the boundary rope
    inlamp = np.zeros((H, W), bool)
    for x0, y0, x1, y1 in STADIUM['lamp_box']:
        inlamp[y0:y1, x0:x1] = True
    blue = np.clip((b - r - .04) / .10, 0, 1) * (y < .34)
    cloud = np.clip((mn - .74) / .18, 0, 1) * (y < STADIUM['cloud_floor']) * ~inlamp
    sky = np.clip(blue + cloud, 0, 1)
    t = np.clip(y / .30, 0, 1)[..., None]                                 # 0 top of sky .. 1 at the roof
    if mode == 'dusk':
        top, hor = np.array([.20, .16, .44]), np.array([1.0, .58, .34])
        grad = top * (1 - t) ** 1.3 + hor * (1 - (1 - t) ** 1.3)
        cl = np.array([1.0, .70, .62]) * (.55 + .45 * mx[..., None])
        stand_t, field_t = np.array([.90, .70, .70]), np.array([.90, .80, .62])
        glow_k, vig = .35, .18
    else:
        top, hor = np.array([.012, .02, .09]), np.array([.07, .12, .34])
        grad = top * (1 - t) + hor * t
        cl = np.array([.13, .17, .33]) * (.6 + .4 * mx[..., None])
        stand_t, field_t = np.array([.40, .44, .68]), np.array([.58, .84, .74])
        glow_k, vig = 1.0, .42
    skycol = grad * (1 - cloud[..., None]) + cl * cloud[..., None]
    if mode == 'night':
        rng = np.random.default_rng(7)
        stars = np.zeros((H, W), np.float32)
        for _ in range(170):
            stars[rng.integers(0, int(H * .27)), rng.integers(0, W)] = rng.uniform(.5, 1.0)
        stars = np.asarray(Image.fromarray((stars * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.9))).astype(np.float32) / 255 * 3.2
        skycol = skycol + (stars * blue * (1 - cloud))[..., None]
    out_up = a * stand_t * (1 - sky[..., None]) + skycol * sky[..., None]  # stands, roof, boards keep their detail
    # field: tint, then a pool of light in the middle falling off to the edges
    cx, cy = W / 2, rope * H + (H - rope * H) * .45
    d = np.hypot((xx - cx) / (W * .75), (yy - cy) / (H * .55))
    light = 1 - vig * np.clip(d, 0, 1.4) ** 1.6
    fld = a * field_t * light[..., None] * (1.06 if mode == 'night' else 1.0)
    out = out_up * upper[..., None] + fld * (1 - upper[..., None])
    for lx, ly in STADIUM['lamps']:                                        # floodlights on
        dd = np.hypot(xx - lx, yy - ly)
        glow = (np.exp(-(dd / 42) ** 2) + np.exp(-(dd / 150) ** 2) * .30) * glow_k
        out = out + glow[..., None] * np.array([1.0, .96, .82])
    return Image.fromarray((out.clip(0, 1) * 255).astype(np.uint8), 'RGB')


def grass_tones(img):
    """Two mowing-stripe greens, sampled from the middle of the field."""
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    row = a[int(a.shape[0] * .74):int(a.shape[0] * .78), 40:-40].reshape(-1, 3)
    lum = row.mean(1); med = np.median(lum)
    hexc = lambda c: '#%02x%02x%02x' % tuple(int(v) for v in c)
    return [hexc(row[lum >= med].mean(0)), hexc(row[lum < med].mean(0))]


# ---------------------------------------------------------------- main bake
def bake():
    os.makedirs(OUT, exist_ok=True)
    src = lambda *p: Image.open(os.path.join(SRC, *p))
    art = {}

    # SS1: hero batting atlas, 2048 x 512, four 512 cells, pivot (0.5, 0.9)
    order = ['hero_stance', 'hero_backlift', 'hero_drive_hit', 'hero_title']
    cuts = {n: cutout(src('characters', n + '.png'), holes=True) for n in order}
    ms = {n: measure(cuts[n]) for n in order}
    cell, piv = 512, (.5, .9)
    s = .5
    for n in order[:3]:                                    # one scale for the batting frames so the hero never changes size
        m = ms[n]
        s = min(s, (piv[0] * cell - 6) / (m['ax'] - m['x0'] + 1), ((1 - piv[0]) * cell - 6) / (m['x1'] - m['ax'] + 1), (piv[1] * cell - 6) / (m['ground'] - m['top'] + 1))
    hero = Image.new('RGBA', (cell * 4, cell), (0, 0, 0, 0)); hkit = Image.new('RGBA', hero.size, (0, 0, 0, 0)); frames = {}
    for i, n in enumerate(order):
        m = ms[n]
        sc = s if i < 3 else min(.5, (piv[1] * cell - 6) / (m['ground'] - m['top'] + 1))
        c = place(cuts[n], sc, m['ax'], m['ground'], cell, piv)
        hero.alpha_composite(c, (i * cell, 0))
        hkit.alpha_composite(place(kit_layer(cuts[n], 'blue'), sc, m['ax'], m['ground'], cell, piv), (i * cell, 0))
        frames[n] = dict(x=i * cell, y=0, w=cell, h=cell, box=box_of(c))
    hero.save(os.path.join(OUT, 'hero.png'), optimize=True); hkit.save(os.path.join(OUT, 'hero_kit.png'), optimize=True)
    art['hero'] = dict(img='hero.png', kit='hero_kit.png', cell=cell, pivot=list(piv), frames=frames)
    preview('hero', hero); preview('hero_kit', hkit, (40, 40, 40))
    print('hero atlas: batting frames at scale %.3f' % s)

    # SS2: props atlas, 1536 x 512
    props = Image.new('RGBA', (cell * 3, cell), (0, 0, 0, 0)); frames = {}; pcuts = {}
    for i, n in enumerate(['bat_willow_classic', 'ball_red', 'stumps']):
        pcuts[n] = cutout(src('props', n + '.png'), shadow='cut', tint=.16, smooth=3.5)
        if n == 'ball_red':
            pcuts[n] = round_mask(pcuts[n])
        c = fit_cell(pcuts[n], cell, foot=.95, fill=.9)
        props.alpha_composite(c, (i * cell, 0))
        frames[n] = dict(x=i * cell, y=0, w=cell, h=cell, box=box_of(c))
    props.save(os.path.join(OUT, 'props.png'), optimize=True)
    art['props'] = dict(img='props.png', cell=cell, frames=frames)
    preview('props', props)

    # cast atlas: turnaround views + umpire + derived items, 256 cells, with a matching kit layer for recolouring
    cc, cpiv, tall = 256, (.5, .92), 216
    names, colour, kit = [], [], []
    for sheet, who, kind in [('hero_sheet', 'hero', 'blue'), ('bowler_sheet', 'bowler', 'magenta'), ('fielder_sheet', 'fielder', 'magenta')]:
        im = src('characters', sheet + '.png')
        views = [cutout(im.crop(b), holes=(who == 'hero')) for b in split_views(im)]
        m0 = measure(views[0]); sc = tall / (m0['ground'] - m0['top'] + 1)
        for v, tag in zip(views, ['front', 'quarter', 'side', 'back']):
            m = measure(v); ax = (m['x0'] + m['x1']) / 2
            names.append(who + '_' + tag)
            colour.append(place(v, sc, ax, m['ground'], cc, cpiv))
            kit.append(place(kit_layer(v, kind), sc, ax, m['ground'], cc, cpiv) if kind else None)
    ump = cutout(src('characters', 'umpire_idle.png')); m = measure(ump)
    names.append('umpire'); colour.append(place(ump, tall / (m['ground'] - m['top'] + 1), (m['x0'] + m['x1']) / 2, m['ground'], cc, cpiv)); kit.append(None)
    names.append('ball_white'); colour.append(fit_cell(white_ball(pcuts['ball_red']), cc, foot=.9, fill=.8)); kit.append(None)
    bbox = bbox_alpha(pcuts['bat_willow_classic'], 128)
    names.append('bat'); colour.append(fit_cell(pcuts['bat_willow_classic'], cc, foot=.95, fill=.9, box=bbox))
    kit.append(fit_cell(kit_layer(pcuts['bat_willow_classic'], 'willow'), cc, foot=.95, fill=.9, box=bbox))
    cols = 4; nrows = (len(names) + cols - 1) // cols
    cast = Image.new('RGBA', (cc * cols, cc * nrows), (0, 0, 0, 0)); kimg = Image.new('RGBA', cast.size, (0, 0, 0, 0)); frames = {}
    for i, n in enumerate(names):
        x, y = (i % cols) * cc, (i // cols) * cc
        cast.alpha_composite(colour[i], (x, y))
        if kit[i] is not None:
            kimg.alpha_composite(kit[i], (x, y))
        frames[n] = dict(x=x, y=y, w=cc, h=cc, box=box_of(colour[i]))
    cast.save(os.path.join(OUT, 'cast.png'), optimize=True); kimg.save(os.path.join(OUT, 'cast_kit.png'), optimize=True)
    art['cast'] = dict(img='cast.png', kit='cast_kit.png', cell=cc, pivot=list(cpiv), frames=frames)
    preview('cast', cast); preview('cast_kit', kimg, (40, 40, 40))

    # stadium: daylight render + graded dusk and night
    day = src('environments', 'stadium_bat_day.png').convert('RGB')
    grass = {}
    for mode in ['day', 'dusk', 'night']:
        im = day if mode == 'day' else grade_stadium(day, mode)
        im.save(os.path.join(OUT, 'stadium_%s.jpg' % mode), quality=88, optimize=True)
        grass[mode] = grass_tones(im)
        if DEBUG:
            im.save(os.path.join(DEBUG, 'stadium_%s.jpg' % mode), quality=85)
    art['stadium'] = dict(day='stadium_day.jpg', dusk='stadium_dusk.jpg', night='stadium_night.jpg', size=list(day.size), rope=STADIUM['rope'], grass=grass)

    with open(os.path.join(OUT, 'atlas.js'), 'w', encoding='utf-8') as f:
        f.write('/* generated by tools/bake_art.py from art/generated - do not edit */\nwindow.ART = ' + json.dumps(art, indent=1) + ';\n')
    for fn in sorted(os.listdir(OUT)):
        print('  %-20s %6d KB' % (fn, os.path.getsize(os.path.join(OUT, fn)) // 1024))


if __name__ == '__main__':
    bake()
