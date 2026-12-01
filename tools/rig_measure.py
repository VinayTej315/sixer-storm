"""Cuts the four turnaround views out of a character sheet and prints the silhouette landmarks used to place joints.
  python tools/rig_measure.py <sheet name> <cache dir>
Saves each view as <cache>/<sheet>_<view>.png (the cut-out is slow, so later steps reuse these)."""
import sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import bake_art as B

sheet, cache = sys.argv[1], sys.argv[2]
os.makedirs(cache, exist_ok=True)
im = Image.open(os.path.join(B.SRC, 'characters', sheet + '.png'))
for box, view in zip(B.split_views(im), ['front', 'quarter', 'side', 'back']):
    path = os.path.join(cache, '%s_%s.png' % (sheet, view))
    if not os.path.exists(path):
        c = B.cutout(im.crop(box), holes=(sheet == 'hero_sheet'))
        a = np.asarray(c).copy(); h = a.shape[0]
        rows = np.nonzero((a[..., 3] > 128).any(1))[0]; foot = rows[-1]
        low = np.zeros(a.shape[:2], bool); low[int(foot - (foot - rows[0]) * .1):] = True
        a[low & (a[..., 3] < 150), 3] = 0                      # drop the soft floor shadow: the game draws its own
        Image.fromarray(a, 'RGBA').save(path)
    a = np.asarray(Image.open(path)); op = a[..., 3] > 128
    ys = np.nonzero(op.any(1))[0]; top, bot = ys[0], ys[-1]; H = bot - top + 1

    def runs(y):
        r = op[y]; d = np.diff(np.concatenate([[0], r.view(np.int8), [0]])); s = np.nonzero(d == 1)[0]; e = np.nonzero(d == -1)[0]
        return [(int(s[i]), int(e[i] - 1)) for i in range(len(s)) if e[i] - s[i] >= 6]
    R = {y: runs(y) for y in range(top, bot + 1)}
    print('\n== %s %s  box %s  size %s  top %d bottom %d height %d' % (sheet, view, box, op.shape[::-1], top, bot, H))
    # neck: narrowest single run in the upper 30-55% of the figure
    cand = [(R[y][0][1] - R[y][0][0], y) for y in range(top + int(H * .28), top + int(H * .5)) if len(R[y]) == 1]
    if cand:
        w, ny = min(cand); print('neck y %d  x %d..%d' % (ny, R[ny][0][0], R[ny][0][1]))
    widest = max(((R[y][0][1] - R[y][0][0], y) for y in range(top, top + int(H * .4)) if len(R[y]) >= 1), default=None)
    print('head widest', widest, 'x', R[widest[1]][0] if widest else None)
    three = [y for y in range(top, bot + 1) if len(R[y]) >= 3]
    if three:
        print('arms apart from y %d to %d' % (three[0], three[-1]))
        for y in sorted(set([three[0], three[0] + (three[-1] - three[0]) // 4, (three[0] + three[-1]) // 2, three[0] + 3 * (three[-1] - three[0]) // 4, three[-1]])):
            print('   y %d runs %s' % (y, R[y]))
    two = [y for y in range(top + int(H * .55), bot + 1) if len(R[y]) == 2]
    if two:
        print('legs apart from y %d to %d' % (two[0], two[-1]))
        for y in sorted(set([two[0], (two[0] + two[-1]) // 2, two[-1]])):
            print('   y %d runs %s' % (y, R[y]))
    for f in (.45, .5, .55, .6, .65, .7, .75, .8, .85, .9, .95):
        y = top + int(H * f); print('   %.2f y %d runs %s' % (f, y, R[y]))
