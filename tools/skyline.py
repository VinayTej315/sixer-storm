"""Adds a city skyline behind the stands of the three stadium backdrops (day, dusk, night), so the ground sits in a
town instead of on an empty horizon.

  tools/.venv/Scripts/python tools/skyline.py

Reads the backdrops as baked by bake_art.py (kept in build/stadium_orig the first time this runs) and writes
www/assets/stadium_<tod>.jpg. Only sky is painted on: wherever the picture is not sky (the roof, the floodlights and
their glow, clouds) it is left alone, so the buildings stand behind them. Run it again after re-baking the art.
"""
import os, random, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'www', 'assets'); ORIG = os.path.join(ROOT, 'build', 'stadium_orig')
LOOK = {   # far and near building colours, lit windows (colour, share lit), aircraft lights
    'day': dict(far=(158, 190, 226), near=(128, 164, 208), win=((96, 132, 184), .55), haze=.5),
    'dusk': dict(far=(178, 118, 132), near=(128, 84, 116), win=((255, 210, 140), .22), haze=.35, alpha=.92),
    'night': dict(far=(30, 40, 86), near=(18, 26, 64), win=((255, 218, 130), .34), haze=.2, beacon=1),
}


def roof_line(a):
    """the top edge of the stands' roof in each column: a smooth arc fitted to the strong edge found in each column
    (floodlights and clouds give stray edges; they are fitted out)"""
    H, W = a.shape[:2]; lum = a.mean(2); ys = np.full(W, np.nan)
    for x in range(W):
        col = lum[300:450, x]; e = np.nonzero(np.abs(col[6:] - col[:-6]) > 26)[0]
        if len(e): ys[x] = 300 + e[0] + 3
    xs = np.arange(W); seen = ~np.isnan(ys); ok = seen & (xs > 190) & (xs < W - 190)   # start from the middle, clear of the lights
    for tol in (12, 8, 6, 6):                                       # fit, take in every column near the fit, fit again
        c = np.polyfit(xs[ok], ys[ok], 2); fit = np.polyval(c, xs); ok = seen & (np.abs(np.nan_to_num(ys, nan=-99) - fit) < tol)
    fit = np.polyval(c, xs); ys = np.where(seen & (np.abs(np.nan_to_num(ys, nan=-99) - fit) < 16), ys, fit)   # the edge itself where it was found, the arc elsewhere
    return ndimage.gaussian_filter1d(ndimage.median_filter(ys, 21, mode='nearest'), 4, mode='nearest')


def sky_mask(a, roof):
    """where a building may be painted: above the roof's arc, and not on anything with a hard edge of its own (the
    floodlights and their poles). Soft things (the sky's own shading, clouds, the lights' glow) count as sky."""
    H, W = a.shape[:2]; yy = np.mgrid[0:H, 0:W][0]
    soft = np.dstack([ndimage.gaussian_filter(a[..., k], 7) for k in range(3)])
    hard = np.abs(a - soft).max(2) > 30
    hard = ndimage.binary_opening(hard, structure=np.ones((3, 3), bool))            # stars are not things
    lab, n = ndimage.label(ndimage.binary_dilation(hard, iterations=3))
    if n:
        sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); hard = np.isin(lab, 1 + np.nonzero(sz > 220)[0])
    hard = ndimage.binary_fill_holes(hard)
    ref = np.median(a[:, 330:440], axis=1)                          # the sky's colour in each row, from the middle (where the roof is lowest)
    skyish = np.abs(a - ref[:, None, :]).max(2) < 30
    near = yy > roof[None, :] - 30                                  # close to the roof only real sky will do (its pale rim is not sky)
    return (yy < roof[None, :] - 2) & ~hard & (skyish | ~near)


def skyline(size, roof, L, seed):
    W, H = size; rnd = random.Random(seed); im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for layer, (col, hmin, hmax) in enumerate(((L['far'], 46, 118), (L['near'], 22, 78))):
        x = -rnd.randint(0, 30)
        while x < W:
            w = rnd.randint(26, 62); h = rnd.randint(hmin, hmax)
            if rnd.random() < .12: h = int(h * 1.45)                # the odd tower
            base = int(roof[min(W - 1, max(0, x + w // 2))]); top = base - h
            k = rnd.uniform(.92, 1.08); c = tuple(int(min(255, v * k)) for v in col)
            d.rectangle([x, top, x + w, base + 40], fill=c + (255,))
            d.rectangle([x, top, x + max(3, w // 5), base + 40], fill=tuple(int(min(255, v * 1.1 + 6)) for v in c) + (255,))   # the lit side
            style = rnd.random()
            if style < .25: d.rectangle([x + w // 4, top - rnd.randint(6, 14), x + w - w // 4, top], fill=c + (255,))            # a stepped top
            elif style < .4: d.line([x + w // 2, top, x + w // 2, top - rnd.randint(12, 26)], fill=c + (255,), width=2)          # a mast
            elif style < .5: d.polygon([(x, top), (x + w, top), (x + w, top - rnd.randint(6, 12))], fill=c + (255,))             # a sloped roof
            wc, lit = L['win']
            for wy in range(top + 6, base + 30, 8):                 # windows
                for wx in range(x + 5, x + w - 5, 7):
                    if rnd.random() < lit * (.6 if layer == 0 else 1): d.rectangle([wx, wy, wx + 2, wy + 3], fill=wc + (255 if layer else 170,))
            if L.get('beacon') and h > hmax * .8: d.ellipse([x + w // 2 - 2, top - 5, x + w // 2 + 2, top - 1], fill=(255, 70, 60, 255))
            x += w + rnd.randint(-4, 12)
    return im


def main():
    os.makedirs(ORIG, exist_ok=True)
    for i, (tod, L) in enumerate(LOOK.items()):
        name = 'stadium_%s.jpg' % tod; src = os.path.join(ORIG, name)
        if not os.path.exists(src):
            shutil.copy(os.path.join(OUT, name), src)
        base = Image.open(src).convert('RGB'); a = np.asarray(base).astype(np.float32)
        roof = roof_line(a); m = sky_mask(a, roof)
        sk = skyline(base.size, roof, L, 11 + i).filter(ImageFilter.GaussianBlur(.7))
        s = np.asarray(sk).astype(np.float32); al = s[..., 3] / 255 * L.get('alpha', 1)
        yy = np.mgrid[0:a.shape[0], 0:a.shape[1]][0]
        al *= 1 - L['haze'] * np.clip((yy - (roof[None, :] - 120)) / 120, 0, 1) * .5        # hazier toward the ground
        mk = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))).astype(np.float32) / 255
        al *= mk
        ref = np.median(a[:, 300:470], axis=1)                                             # the sky's own colour in each row: anything brighter
        glow = np.clip(a - ref[:, None, :], 0, 255) * (ndimage.gaussian_filter((a - ref[:, None, :]).max(2), 9) > 6)[..., None]   # is a light's glow or a cloud, kept over the buildings
        out = a * (1 - al[..., None]) + (s[..., :3] + glow * .85) * al[..., None]
        Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, name), quality=90)
        print(tod, 'roof y %d..%d' % (roof.min(), roof.max()))


if __name__ == '__main__':
    main()
