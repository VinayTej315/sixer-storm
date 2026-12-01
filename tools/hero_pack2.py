"""Packs the hand-modelled hero (build/hero_model/model.npz from tools/blender/hero_rig2.py) for the game:
www/assets/hero3d.js (window.HERO3D), typed arrays as base64.

  tools/.venv/Scripts/python tools/hero_pack2.py
"""
import os, json, base64
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = np.load(os.path.join(ROOT, 'build', 'hero_model', 'model.npz'))
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode('ascii')
Q = 20000.0                                                      # positions as int16 (units of his height x Q)
n = len(M['p'])
data = {'n': int(n), 'ni': int(M['f'].size), 'q': Q,
        'rest': [round(float(x), 5) for x in M['rest']],
        'slots': ['kit', 'acc', 'navy', 'skin', 'white', 'steel', 'hair', 'iris', 'pupil', 'shine', 'lip', 'grey', 'brow', 'sole', 'pad'],
        'pos': b64(np.clip(np.rint(M['p'] * Q), -32767, 32767).astype(np.int16)),
        'nrm': b64(np.clip(np.rint(M['n'] * 127), -127, 127).astype(np.int8)),
        'attr': b64(np.stack([M['slot'], M['b0'], M['b1'], np.clip(np.rint(M['w0'] * 255), 0, 255).astype(np.uint8),
                              np.clip(np.rint(M['ao'] * 255), 0, 255).astype(np.uint8)], 1).astype(np.uint8)),
        'idx': b64(M['f'].astype(np.uint16))}
assert n < 65536
s = ('/* The batsman as a 3D model, modelled by hand in Blender after the hero art (tools/blender/hero_model.py) and\n'
     '   rigged to the game skeleton (tools/blender/hero_rig2.py). Drawn by js/bat3d.js. Generated file. */\n'
     'window.HERO3D = ' + json.dumps(data, separators=(',', ':')) + ';\n')
dest = os.path.join(ROOT, 'www', 'assets', 'hero3d.js'); open(dest, 'w', encoding='ascii').write(s)
print('wrote', dest, round(len(s) / 1e6, 2), 'MB;', n, 'vertices', len(M['f']), 'triangles')
