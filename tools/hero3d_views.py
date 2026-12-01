"""The hero's turnaround art (front, quarter, side, back), prepared for building a 3D model from it.

Nothing here is redrawn: each view is the cropped render from art/generated/characters/hero_sheet.png
(build/rig_cache/hero_sheet_<view>.png, cut by rig_measure.py). For the model's shape each view gets a silhouette
without the bat (the game has its own bat) and without the helmet grille where it stands off the face (the bars
would otherwise carve thin fins into the shape). The art itself keeps the grille: it is painted on, as in the renders.

Model space: units of art pixels, z up from the ground, the character facing +y, his right hand on +x.
A view is the camera at azimuth az round him (90 = in front, 0 = at his right, 270 = behind), raised by EL.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'build', 'rig_cache')
VIEWS = ['front', 'quarter', 'side', 'back']
BAT_BOX = {'front': (0, 540, 126, 768), 'quarter': (0, 540, 132, 768), 'side': (0, 545, 136, 768), 'back': (232, 545, 347, 768)}
NECK_Y = 330


def load(view):
    return np.asarray(Image.open(os.path.join(CACHE, 'hero_sheet_%s.png' % view)).convert('RGBA')).astype(np.float32)


def bat_mask(A, view):
    """The bat in his hand: willow blade and the dark navy handle joined to it, inside the view's bat box."""
    r, g, b, al = A[..., 0], A[..., 1], A[..., 2], A[..., 3]
    lum = .299 * r + .587 * g + .114 * b
    H, W = al.shape; x0, y0, x1, y1 = BAT_BOX[view]; box = np.zeros((H, W), bool); box[y0:y1, x0:x1] = True
    willow = (r - b > 12) & (r - b < 90) & (lum > 120) & (r >= g - 4) & (g >= b - 4) & (al > 20)
    navy = (b > r + 25) & (r < 95) & (b < 165) & (al > 20)
    u = (willow | navy) & box
    lab, n = ndimage.label(u)
    keep = np.zeros_like(u)
    for i in range(1, n + 1):
        c = lab == i
        if (c & willow).sum() > 150:
            keep |= c
    keep = ndimage.binary_closing(keep, iterations=2) & box
    return ndimage.binary_dilation(keep, iterations=2) & box & (al > 0)


def cage_mask(A, view):
    """Steel grille bars: grey, unsaturated, mid-dark, round the face (not the helmet's lit edges)."""
    r, g, b, al = A[..., 0], A[..., 1], A[..., 2], A[..., 3]
    lum = .299 * r + .587 * g + .114 * b; sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    head = np.zeros(al.shape, bool)
    if view == 'side':
        head[175:NECK_Y + 40, 90:] = True
    else:
        head[215:NECK_Y + 40] = True
    return head & (sat < 34) & (lum > 62) & (lum < 190) & (al > 10)


def silhouette(A, view):
    """The shape's outline in this view. The bat only comes out where it stands clear of him (front and back):
    in the quarter and side views it covers part of a pad or shoe, and the front and back views carve it away anyway."""
    al = A[..., 3]; op = al > 110
    bat = bat_mask(A, view)
    if view in ('front', 'back'):
        op &= ~bat
    disc = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r + .2
    s0 = op & ~cage_mask(A, view)
    s = ndimage.binary_closing(s0, structure=disc(4)) & op   # thin bars with face on both sides come back; bars off the face stay out
    hs = ndimage.binary_closing(s0, structure=disc(8)) & op  # the head's outline under the bars: a wider closing, so no notches stay
    s[:NECK_Y + 40] = hs[:NECK_Y + 40]
    s = ndimage.binary_fill_holes(s)                         # a highlight that read as steel inside the outline
    s = ndimage.binary_opening(s, structure=disc(2))         # the hairline wisps the bars leave at the edge
    lab, n = ndimage.label(s)                                # drop crumbs
    if n > 1:
        sz = ndimage.sum(s, lab, range(1, n + 1)); s = np.isin(lab, 1 + np.nonzero(sz > sz.max() * .02)[0])
    s = ndimage.gaussian_filter(s.astype(np.float32), 2.5) > .5   # a smooth outline: pixel steps would cut ledges into the shape
    return s, bat


def all_views():
    out = {}
    for v in VIEWS:
        A = load(v); s, bat = silhouette(A, v); out[v] = dict(A=A, sil=s, bat=bat)
    return out


if __name__ == '__main__':
    dbg = os.path.join(ROOT, 'build', 'hero3d'); os.makedirs(dbg, exist_ok=True)
    V = all_views(); tiles = []
    for v in VIEWS:
        A = V[v]['A']; s = V[v]['sil']; bat = V[v]['bat']
        t = np.zeros(A.shape[:2] + (3,), np.uint8); t[...] = (40, 40, 40); t[s] = (230, 230, 230); t[bat] = (220, 120, 40)
        t[(A[..., 3] > 110) & ~s & ~bat] = (240, 40, 40)          # removed (grille)
        tiles.append(t)
    Image.fromarray(np.concatenate(tiles, 1)).save(os.path.join(dbg, 'silhouettes.png'))
    print('ok')
