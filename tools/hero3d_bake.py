"""Step 3 of the 3D hero: paint the mesh with the art, and find his joints.

Every texel of the mesh's texture is a point on his body. It takes its colour from the views of the art that see
that point (front, quarter, side, back; his left side from the quarter and side views mirrored), weighted by how
squarely each view sees it, so the model shows exactly the art's pixels from the art's own angles. Points no view
sees (inside the arms, the soles) take the colour of the nearest point that is seen.

The recolour masks (team kit, skin, hair) are made the same way from the masks the 2D rig uses, so a team colour,
skin tone or hair colour changes the 3D batsman just as it changes the 2D one.

  tools/.venv/Scripts/python tools/hero3d_bake.py      (after hero3d_hull.py and blender/hero3d_mesh.py)
  -> build/hero3d/tex.png, mask.png, bake.json (joints, recolour bases)
"""
import os, sys, json, math
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__))
import hero3d_views as HV, hero3d_hull as HH
import bake_art as B, rig_parts as RP

OUT = HH.OUT; H_PX = 644.0; TEX = 1024
DEBUG = '--owner' in sys.argv; DEBUG_SEEN = []
DEBUG_COL = [(1, .2, .2), (.2, 1, .2), (.2, .3, 1), (.2, 1, 1), (1, 1, .2), (1, .3, 1)]   # front, back, side, side-m, quarter, quarter-m


def raster_tris(P2, attr, W, H):
    """for each pixel inside a triangle: (pixel rows, cols, triangle, barycentrics). P2: (T, 3, 2) in pixels"""
    rows, cols, tid, bary = [], [], [], []
    for t in range(len(P2)):
        a, b, c = P2[t]
        x0, x1 = int(max(0, math.floor(min(a[0], b[0], c[0])))), int(min(W - 1, math.ceil(max(a[0], b[0], c[0]))))
        y0, y1 = int(max(0, math.floor(min(a[1], b[1], c[1])))), int(min(H - 1, math.ceil(max(a[1], b[1], c[1]))))
        if x1 < x0 or y1 < y0:
            continue
        yy, xx = np.mgrid[y0:y1 + 1, x0:x1 + 1]; px = xx + .5; py = yy + .5
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-12:
            continue
        l0 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / d
        l1 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / d
        l2 = 1 - l0 - l1; m = (l0 >= -1e-4) & (l1 >= -1e-4) & (l2 >= -1e-4)
        if not m.any():
            continue
        rows.append(yy[m]); cols.append(xx[m]); tid.append(np.full(m.sum(), t)); bary.append(np.stack([l0[m], l1[m], l2[m]], 1))
    return np.concatenate(rows), np.concatenate(cols), np.concatenate(tid), np.concatenate(bary)


def zbuffer(V, F, cam, W, H, mirror=False):
    """nearest depth (toward the camera) of the mesh at every pixel of a view"""
    Pm = V * (np.array([-1, 1, 1]) if mirror else 1)
    col, row = HH.project(Pm, cam); _, _, Vv = HH.basis(cam['az'], cam['el']); dep = Pm @ Vv
    P2 = np.stack([col, row], -1)[F]
    r, c, t, b = raster_tris(P2, None, W, H)
    dz = (dep[F[t]] * b).sum(1)
    zb = np.full((H, W), -1e9); np.maximum.at(zb, (r, c), dz)
    return zb


def sample(img, col, row):
    """bilinear sample of an (H, W, C) image at float pixel coords (pixel centres at +.5)"""
    H, W = img.shape[:2]; x = np.clip(col - .5, 0, W - 1.001); y = np.clip(row - .5, 0, H - 1.001)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = (x - x0)[:, None]; fy = (y - y0)[:, None]
    return (img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy) + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy)


def view_layers(V, v):
    """colour (premultiplied, with a usable-alpha channel) and recolour masks for one view of the art"""
    A = V[v]['A']; al = A[..., 3] / 255
    ok = ndimage.binary_erosion(al > .6, iterations=2) & ~ndimage.binary_dilation(V[v]['bat'], iterations=4)   # no fringe, no bat
    kit = np.asarray(B.kit_layer(Image.fromarray(A.astype(np.uint8), 'RGBA'), 'blue')).astype(np.float32)[..., 3] / 255
    sk, hr = RP.tone_layers(A, True); skin = sk[..., 3] / 255; hair = hr[..., 3] / 255
    rows = np.arange(A.shape[0])[:, None]; hair = hair * (rows < HV.NECK_Y + 10)       # hair only under the helmet
    L = np.dstack([A[..., :3] / 255, kit, skin, hair, ok.astype(np.float32)])
    return L


NAVY, STRIPE = np.array([52, 74, 142]) / 255, np.array([236, 207, 56]) / 255      # the helmet's colours in the art


def dome_top(P, N):
    """How much a point is the top of his helmet (0..1): every view of the art sees it edge-on, so it is painted from
    the helmet's design instead (navy, and the yellow stripe from front to back: 35 pixels wide in the front view)."""
    a = np.clip((N[:, 2] - .3) / .25, 0, 1) * np.clip((P[:, 2] - 545) / 30, 0, 1)
    return a * a * (3 - 2 * a)


def dome_colour(P, N):
    st = np.clip((17.5 - np.abs(P[:, 0])) / 2.5 + .5, 0, 1) * np.clip((P[:, 1] + 55) / 10, 0, 1)
    c = NAVY[None] * (1 - st[:, None]) + STRIPE[None] * st[:, None]
    return np.clip(c * (.78 + .32 * N[:, 2:3]), 0, 1)


def joints(cams):
    """his joints in units of his height, feet on z = 0 (the animation's root space: x his right, y forward, z up)"""
    import hero3d_warp as HW
    U = json.load(open(os.path.join(OUT, 'units.json'))); W = HW.load(OUT); names = list(U['joints'])
    G = HW.apply(np.array([U['joints'][n] for n in names]), W); out = {n: [float(c) for c in g] for n, g in zip(names, G)}
    for n in ('anr', 'anl'):
        out[n][2] = HW.DIMS['ANK']
    for s in 'rl':                                          # the hand's middle, where a handle sits (as rig_parts.palm)
        e, w = np.array(out['el' + s]), np.array(out['wr' + s]); out['palm' + s] = list(w + (w - e) * .55)
    return out


def main():
    cams = json.load(open(os.path.join(OUT, 'calib.json')))
    UNIT = json.load(open(os.path.join(OUT, 'units.json')))['unit']
    M = np.load(os.path.join(OUT, 'mesh.npz')); P = M['pt'].astype(np.float64); N = M['n'].astype(np.float64); UV = M['uv']; F = M['f']
    V = HV.all_views()
    # every texel: where on the body it is
    uvp = np.stack([UV[:, 0] * TEX, (1 - UV[:, 1]) * TEX], -1)[F]
    r, c, t, b = raster_tris(uvp, None, TEX, TEX)
    tp = (P[F[t]] * b[..., None]).sum(1); tn = (N[F[t]] * b[..., None]).sum(1); tn /= np.linalg.norm(tn, axis=1, keepdims=True) + 1e-9
    print('texels', len(r))
    # Views are layered, not averaged: the shape is only as exact as four outlines allow, so two views never agree
    # to the pixel and averaging them doubles eyes and stripes. Each of the main views owns what it sees squarely
    # (front, back, his right side, his left side from the side view mirrored); the quarter views fill what is left.
    acc = np.zeros((len(r), 6)); cover = np.zeros(len(r)); own = np.zeros((len(r), 3))
    plan = [('front', False), ('back', False), ('side', False), ('side', True), ('quarter', False), ('quarter', True)]
    # His face is the front view's alone, out to the edge of the face wherever the front view sees it: the side view's
    # profile (eye and nose at its edge) would land on his cheek, and he would have a second eye from in between.
    A = V['front']['A']; r_, g_, b_ = A[..., 0], A[..., 1], A[..., 2]; navy = (b_ > r_ + 30) & (.299 * r_ + .587 * g_ + .114 * b_ < 130)
    fm = np.zeros(A.shape[:2], bool); fm[186:338] = True; fm &= (A[..., 3] > 110) & ~navy
    fm = ndimage.binary_closing(fm, iterations=3); fm = ndimage.binary_opening(fm, iterations=2)
    lab, nl = ndimage.label(fm); fm = lab == (1 + int(np.argmax(ndimage.sum(fm, lab, range(1, nl + 1)))))
    cam = cams['front']; zb = zbuffer(P, F, cam, A.shape[1], A.shape[0]); col, row = HH.project(tp, cam); _, _, Vv = HH.basis(cam['az'], cam['el'])
    ci = np.clip(col.astype(int), 0, A.shape[1] - 1); ri = np.clip(row.astype(int), 0, A.shape[0] - 1)
    L = view_layers(V, 'front'); s = sample(L, col, row)
    take = ((tp @ Vv) >= zb[ri, ci] - 3.0) & fm[ri, ci] & (tn @ Vv > .02) & (s[:, 6] > .5)
    acc[take] = s[take, :6]; cover[take] = 1
    if DEBUG:
        own[take] = (1, .6, .6)
    print('face from the front view', round(float(take.mean()), 3))
    for v, mir in plan:
        cam = cams[v]; L = view_layers(V, v); H, W = L.shape[:2]
        zb = zbuffer(P, F, cam, W, H, mir)
        q = tp * (np.array([-1, 1, 1]) if mir else 1); qn = tn * (np.array([-1, 1, 1]) if mir else 1)
        col, row = HH.project(q, cam); _, _, Vv = HH.basis(cam['az'], cam['el']); dep = q @ Vv
        ci = np.clip(col.astype(int), 0, W - 1); ri = np.clip(row.astype(int), 0, H - 1)
        vis = dep >= zb[ri, ci] - 3.0
        s = sample(L, col, row)
        a = np.clip((qn @ Vv - .3) / .3, 0, 1) * vis * s[:, 6]        # fully its own from 53 degrees off its axis in, gone by 73
        a = a * a * (3 - 2 * a)
        take = a * (1 - cover)
        acc += s[:, :6] * take[:, None]; cover += take
        if DEBUG:
            own += take[:, None] * np.array(DEBUG_COL[len(DEBUG_SEEN)]); DEBUG_SEEN.append(v)
        print(v, 'mirrored' if mir else '', 'paints', round(float((take > .5).mean()), 3))
    if DEBUG:
        o = np.zeros((TEX, TEX, 3)); o[r, c] = own; Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, 'owner.png'))
    seen = cover > .05; col6 = np.zeros_like(acc); col6[seen] = acc[seen] / cover[seen, None]
    tree = cKDTree(tp[seen]); _, nn = tree.query(tp[~seen]); col6[~seen] = col6[seen][nn]     # unseen: nearest seen point
    dt = dome_top(tp, tn)[:, None]                                                            # the helmet's top, from its design
    col6[:, :3] = col6[:, :3] * (1 - dt) + dome_colour(tp, tn) * dt; col6[:, 3:] *= 1 - dt
    print('unseen', round(float((~seen).mean()), 3))
    img = np.zeros((TEX, TEX, 6), np.float32); have = np.zeros((TEX, TEX), bool)
    img[r, c] = col6; have[r, c] = True
    _, (iy, ix) = ndimage.distance_transform_edt(~have, return_indices=True); img = img[iy, ix]    # pad the islands
    rgb = (np.clip(img[..., :3], 0, 1) * 255 + .5).astype(np.uint8); msk = (np.clip(img[..., 3:6], 0, 1) * 255 + .5).astype(np.uint8)
    Image.fromarray(rgb).save(os.path.join(OUT, 'tex.png')); Image.fromarray(msk).save(os.path.join(OUT, 'mask.png'))
    # recolour bases (as rig_parts / bake_art: the material's median tone maps to 128)
    lum = .299 * img[..., 0] + .587 * img[..., 1] + .114 * img[..., 2]
    base = {'kit': float(np.median((.5 * img[..., 2] + .5 * lum)[have & (img[..., 3] > .9)])),
            'skin': float(np.median(lum[have & (img[..., 4] > .8)])), 'hair': float(np.median(lum[have & (img[..., 5] > .8)]))}
    J = joints(cams)
    json.dump({'joints': J, 'base': base}, open(os.path.join(OUT, 'bake.json'), 'w'), indent=1)
    print('base', base); print('joints', {k: [round(x, 3) for x in v] for k, v in J.items()})


if __name__ == '__main__':
    main()
