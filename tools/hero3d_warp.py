"""The art's camera was close (perspective): it saw his feet from further away than his head, so the shape carved
through it is the true shape, a little longer in the leg and smaller in the head than the art appears. The game's
animations are built on the art's apparent proportions (rig.js dims, measured straight off the front view), so the
game mesh is the true shape brought to those proportions: each height scaled across by the camera's perspective at
that height, and heights moved so the joints sit where the animation skeleton has them. The colours stay where the
true shape put them. numpy only (used by Blender scripts as well).
"""
import json, os
import numpy as np

# where the animation skeleton has the joints (units of his height; rig.js hero dims), and the top of his helmet
DIMS = {'ANK': .0528, 'KNEE': .1801, 'HIP': .3012, 'PEL': .3121, 'SH': .3649 + .1785, 'NECK': .6056, 'TOP': .998}


def load(d):
    U = json.load(open(os.path.join(d, 'units.json'))); C = json.load(open(os.path.join(d, 'calib.json')))
    J = U['joints']; m = lambda a, b: (J[a][2] + J[b][2]) / 2
    # (not the ankles: the art's camera looks down steeply at the feet, and the 2D rig's ankle marks sit on top of the
    # shoes, so they do not solve to a useful height; between the soles and the knees heights are spaced evenly)
    zt = [U.get('bottom', 0.0), m('knr', 'knl'), m('hpr', 'hpl'), J['pel'][2], m('shr', 'shl'), J['neck'][2], U.get('top', 650.0)]
    za = [0.0, DIMS['KNEE'], DIMS['HIP'], DIMS['PEL'], DIMS['SH'], DIMS['NECK'], DIMS['TOP']]
    return {'zt': zt, 'za': za, 'el': C['front']['el'], 'd': C['front'].get('d'), 'ZT': U.get('ZT', 360.0)}


def apply(P, W):
    """true shape (art pixels) -> game mesh (units of his height)"""
    P = np.asarray(P, np.float64); z = P[:, 2]; zt, za = np.array(W['zt']), np.array(W['za'])
    lo = (za[1] - za[0]) / (zt[1] - zt[0]); hi = (za[-1] - za[-2]) / (zt[-1] - zt[-2])
    zz = np.interp(z, zt, za) + np.where(z < zt[0], (z - zt[0]) * lo, 0) + np.where(z > zt[-1], (z - zt[-1]) * hi, 0)
    k = 1.0
    if W['d']:
        se = np.sin(np.radians(W['el'])); k = W['d'] / (W['d'] - (z - W['ZT']) * se)      # how much bigger the art shows this height
    s = 1 / 644.0                                            # the dims measure the front view's rows over his 644-pixel height
    return np.stack([P[:, 0] * k * s, P[:, 1] * k * s, zz], 1)
