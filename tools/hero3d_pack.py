"""Step 6 of the 3D hero: pack the model for the game -> www/assets/hero3d.js (window.HERO3D).

Geometry, skin weights and view-dependent texturing data as base64 typed arrays, and the textures as data: URIs
(the Android build runs from file://, where WebGL may not use image files as textures, but data: URIs are fine).

  tools/.venv/Scripts/python tools/hero3d_pack.py
"""
import os, sys, json, base64, io
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import hero3d_hull as HH

OUT = HH.OUT; DEST = os.path.join(HH.HV.ROOT, 'www', 'assets', 'hero3d.js')


def b64(a):
    return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode('ascii')


def uri(path, fmt, **kw):
    im = Image.open(path).convert('RGB'); buf = io.BytesIO(); im.save(buf, fmt, **kw)
    return 'data:image/%s;base64,%s' % (fmt.lower(), base64.b64encode(buf.getvalue()).decode('ascii')), len(buf.getvalue())


def main():
    M = np.load(os.path.join(OUT, 'mesh.npz')); T = np.load(os.path.join(OUT, 'vdt.npz')); Wt = np.load(os.path.join(OUT, 'weights.npz'))
    bake = json.load(open(os.path.join(OUT, 'bake.json'))); vj = json.load(open(os.path.join(OUT, 'vdt.json')))
    vi = M['vi']; n = len(vi)
    w0 = Wt['w'][vi, 0]; b = Wt['b'][vi]
    nrm = np.clip(np.rint(M['n'] * 127), -127, 127).astype(np.int8)
    q16 = lambda x: np.clip(np.rint(x * 65535), 0, 65535).astype(np.uint16)
    data = {
        'n': int(n), 'ni': int(M['f'].size),
        'rest': [round(float(x), 5) for x in Wt['rest']],
        'dirs': [[round(c, 5) for c in d] for d in vj['dirs']],
        'base': {k: round(v, 4) for k, v in bake['base'].items()},
        'pos': b64(M['p'].astype(np.float32)), 'nrm': b64(nrm), 'uv': b64(q16(M['uv'])),
        'uvk': b64(q16(T['uvk'].reshape(n, -1))), 'vis': b64(np.clip(np.rint(np.concatenate([T['visk'], T['fb'][:, None]], 1) * 255), 0, 255).astype(np.uint8)),
        'bone': b64(np.concatenate([b.astype(np.uint8), np.clip(np.rint(w0 * 255), 0, 255).astype(np.uint8)[:, None]], 1)),
        'idx': b64(M['f'].astype(np.uint16)),
    }
    sizes = {}
    data['art'], sizes['art'] = uri(os.path.join(OUT, 'art_atlas.png'), 'WEBP', quality=90, method=6)
    data['artMask'], sizes['artMask'] = uri(os.path.join(OUT, 'art_mask.png'), 'WEBP', lossless=True)
    data['tex'], sizes['tex'] = uri(os.path.join(OUT, 'tex.png'), 'WEBP', quality=90, method=6)
    data['texMask'], sizes['texMask'] = uri(os.path.join(OUT, 'mask.png'), 'WEBP', lossless=True)
    s = ('/* The batsman as a 3D model of the hero art: built from the turnaround views by tools/hero3d_*.py and\n'
         '   tools/blender/hero3d_*.py (shape from the views\' outlines, skin weights from Blender, colours taken from the art\n'
         '   per view). Drawn by js/bat3d.js. Generated file. */\nwindow.HERO3D = ' + json.dumps(data, separators=(',', ':')) + ';\n')
    open(DEST, 'w', encoding='ascii').write(s)
    print('wrote', DEST, round(len(s) / 1e6, 2), 'MB;', n, 'vertices', M['f'].shape[0], 'triangles; images', {k: round(v / 1e3) for k, v in sizes.items()}, 'kB')


if __name__ == '__main__':
    main()
