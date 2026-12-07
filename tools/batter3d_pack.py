"""Packs the 3D batter's baked frames (tools/blender/batter3d_bake.py) into the game's atlas.

  tools/.venv/Scripts/python tools/batter3d_pack.py build/bat3d_bake

Writes www/assets/<name>_<n>.webp (the frames), www/assets/<name>_<n>_m.webp (their recolour masks) and
www/assets/bat3d.js (window.BAT3D: per clip, each frame's time, atlas page and box, where its top-left corner sits on
the game screen, and the bat's toe and bottom hand).

The mask packs two things a pixel needs to be recoloured: R = its shading (128 = the material's median tone, as the
puppet's kit/skin/hair layers), G = which material it is (40 kit, 90 skin, 140 hair, 190 bat blade, 0 none).
Frame positions are for a 720x1280 screen with the batter at his crease (game x -0.98, z 1): the game moves them with
the batter and the horizon.
"""
import sys, os, json
import numpy as np
from PIL import Image

SRC = sys.argv[1]; NAME = sys.argv[2] if len(sys.argv) > 2 else 'bat3d'          # bat3d (him) or bat3df (her)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'www', 'assets')
PAGE = 2048
meta = json.load(open(os.path.join(SRC, 'frames.json')))
SC, REG = meta['scale'], meta['region']
CODES = {'kit': 40, 'skin': 90, 'hair': 140, 'bat': 190}
COLS = {'kit': (255, 0, 0), 'skin': (0, 255, 0), 'hair': (0, 0, 255), 'bat': (255, 255, 0), 'plate': (255, 0, 255)}

frames = []
for c, cl in meta['clips'].items():
    for i, f in enumerate(cl['frames']):
        a = np.asarray(Image.open(os.path.join(SRC, '%s_%d.png' % (c, i))).convert('RGBA')).astype(np.float32)
        idm = np.asarray(Image.open(os.path.join(SRC, '%s_%d_id.png' % (c, i))).convert('RGBA')).astype(np.int16)
        frames.append((c, i, f, a, idm))

lum = lambda a: .299 * a[..., 0] + .587 * a[..., 1] + .114 * a[..., 2]
def which(idm, k):
    r, g, b = COLS[k]; d = np.abs(idm[..., 0] - r) + np.abs(idm[..., 1] - g) + np.abs(idm[..., 2] - b)
    return (d < 60) & (idm[..., 3] > 0)
# each material's median tone over all frames, so a colour lands the same on every frame
med = {}
for k in CODES:
    vals = np.concatenate([lum(a)[(which(idm, k) | (which(idm, 'plate') if k == 'kit' else False)) & (a[..., 3] > 250)] for (_, _, _, a, idm) in frames])
    med[k] = float(np.median(vals)) if len(vals) else 128.0
print('median tones', {k: round(v, 1) for k, v in med.items()})

items = []
for (c, i, f, a, idm) in frames:
    al = a[..., 3]; ys, xs = np.nonzero(al > 3)
    if not len(xs): ys, xs = np.array([0]), np.array([0])
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    m = np.zeros(a.shape[:2] + (4,), np.uint8); L = lum(a)
    for k, code in CODES.items():
        w = which(idm, k) | (which(idm, 'plate') if k == 'kit' else False); m[..., 1][w] = code; m[..., 0][w] = np.clip(.5 * L[w] / max(1, med[k]) * 255, 0, 255).astype(np.uint8)
    m[..., 2][which(idm, 'plate') & (a[..., 3] > 0)] = 255                     # B: where his shirt number goes
    m[..., 3] = np.where(m[..., 1] > 0, 255, 0)
    items.append(dict(c=c, i=i, f=f, img=Image.fromarray(a[y0:y1, x0:x1].astype(np.uint8), 'RGBA'), mask=Image.fromarray(m[y0:y1, x0:x1], 'RGBA'),
                      ox=round(REG[0] + x0 / SC, 2), oy=round(REG[1] + y0 / SC, 2)))

# shelf packing, tallest first, onto 2048 pages
order = sorted(range(len(items)), key=lambda j: -items[j]['img'].height)
pages = []; page = x = y = rowh = 0
for j in order:
    it = items[j]; w, h = it['img'].size
    if x + w + 2 > PAGE: x = 0; y += rowh + 2; rowh = 0
    if y + h > PAGE: page += 1; x = y = rowh = 0
    it.update(p=page, x=x, y=y); x += w + 2; rowh = max(rowh, h)
n = page + 1
for p in range(n):
    on = [it for it in items if it['p'] == p]; H = max(it['y'] + it['img'].height for it in on)
    im = Image.new('RGBA', (PAGE, H)); mk = Image.new('RGBA', (PAGE, H))
    for it in on: im.paste(it['img'], (it['x'], it['y'])); mk.paste(it['mask'], (it['x'], it['y']))
    for old in (NAME + '_%d.png' % p, NAME + '_%d_m.png' % p):
        if os.path.exists(os.path.join(OUT, old)): os.remove(os.path.join(OUT, old))
    im.save(os.path.join(OUT, NAME + '_%d.webp' % p), 'WEBP', quality=88, alpha_quality=90, method=6)      # the frames: lossy is fine
    mk.save(os.path.join(OUT, NAME + '_%d_m.webp' % p), 'WEBP', lossless=True, method=6)                 # the mask: exact (material ids)
    print('page', p, PAGE, 'x', H)
clips = {}
for it in items:
    cl = clips.setdefault(it['c'], {'dur': meta['clips'][it['c']]['dur'], 'f': [None] * len(meta['clips'][it['c']]['frames'])})
    w, h = it['img'].size
    cl['f'][it['i']] = [it['f']['t'], it['p'], it['x'], it['y'], w, h, it['ox'], it['oy'], it['f']['tip'][0], it['f']['tip'][1], it['f']['grip'][0], it['f']['grip'][1]] + ([v for q in it['f']['plate'] for v in q] if 'plate' in it['f'] else [])
data = {'scale': SC, 'pages': n, 'x0': meta.get('feet', (262, 932))[0], 'y0': meta.get('feet', (262, 932))[1], 'clips': clips}
open(os.path.join(OUT, NAME + '.js'), 'w').write('/* the 3D batter (tools/batter3d_pack.py): per clip, frames [t, page, x, y, w, h, screen x, screen y, tip x, tip y, grip x, grip y, then the number plate corners on screen: bottom-left, bottom-right, top-left, top-right] */\nwindow.' + NAME.upper() + ' = ' + json.dumps(data, separators=(',', ':')) + ';\n')
tot = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT) if f.startswith(NAME + '_') or f == NAME + '.js')
print(len(items), 'frames,', n, 'pages,', round(tot / 1e6, 2), 'MB')
