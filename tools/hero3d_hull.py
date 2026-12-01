"""Step 1 of the 3D hero: his shape, from the outlines of the turnaround art.

Every point of the body must lie inside his outline in every view of the art (front, quarter, side, back), so the
shape is carved from a block of voxels by those outlines (a "visual hull"). His left side has no view of its own;
it is carved by the quarter view mirrored, as the body is left-right symmetric there.
Then the surface is taken off the voxels (surface nets) and relaxed so the steps go.

  tools/.venv/Scripts/python tools/hero3d_hull.py        -> build/hero3d/hull.npz, calib.json
"""
import os, sys, json, math
import numpy as np
from scipy import ndimage
sys.path.insert(0, os.path.dirname(__file__))
import hero3d_views as HV

OUT = os.path.join(HV.ROOT, 'build', 'hero3d')
R0 = 716.0                                                    # image row of the ground under him


def basis(az, el):
    a, e = math.radians(az), math.radians(el)
    Rv = np.array([-math.sin(a), math.cos(a), 0.0]); Uv = np.array([-math.sin(e) * math.cos(a), -math.sin(e) * math.sin(a), math.cos(e)])
    Vv = np.array([math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)])
    return Rv, Uv, Vv


ZT = 360.0                                                    # the height the art's camera aims at (art pixels)


def project(P, cam):
    """model points (..., 3) -> image (col, row) for a view {az, el, cx, d}. The art was rendered with a perspective
    camera d pixels from the point it aims at (it looks down on his feet more than on his head); d None = orthographic."""
    Rv, Uv, Vv = basis(cam['az'], cam['el']); d = cam.get('d')
    if not d:
        return cam['cx'] + P @ Rv, R0 - P @ Uv
    T = np.array([0.0, 0.0, ZT]); Q = P - T; k = d / (d - Q @ Vv)
    return cam['cx'] + (Q @ Rv) * k, R0 - ZT * math.cos(math.radians(cam['el'])) - (Q @ Uv) * k


def inside(sil, col, row):
    H, W = sil.shape; c = np.rint(col).astype(np.int32); r = np.rint(row).astype(np.int32)
    ok = (c >= 0) & (c < W) & (r >= 0) & (r < H)
    out = np.zeros(c.shape, bool); out[ok] = sil[r[ok], c[ok]]
    return out


def grid(step, ext=(185, 140, 0, 680)):
    xs = np.arange(-ext[0], ext[0] + 1e-6, step); ys = np.arange(-ext[1], ext[1] + 1e-6, step); zs = np.arange(ext[2] - 6, ext[3], step)
    return xs, ys, zs


def carve(V, cams, step, mirror_q=True, mirror_tol=0):
    """occupancy on a grid (x, y, z): inside every view's outline"""
    xs, ys, zs = grid(step); occ = np.zeros((len(xs), len(ys), len(zs)), bool)
    X, Y = np.meshgrid(xs, ys, indexing='ij')
    qs = V['quarter']['sil']
    if mirror_tol:
        qs = ndimage.binary_dilation(qs, iterations=mirror_tol)
    for k, z in enumerate(zs):
        P = np.stack([X, Y, np.full_like(X, z)], -1); m = np.ones(X.shape, bool)
        for v, cam in cams.items():
            m &= inside(V[v]['sil'], *project(P, cam))
            if not m.any():
                break
        if mirror_q and m.any():                                # his left front, from the quarter view mirrored
            Pm = P * np.array([-1, 1, 1]); m &= inside(qs, *project(Pm, cams['quarter']))
        occ[:, :, k] = m
    return occ, (xs, ys, zs)


def iou_view(occ, axes, sil, cam):
    """how well the carved shape, seen from a view, fills that view's outline"""
    xs, ys, zs = axes; I = np.nonzero(occ)
    P = np.stack([xs[I[0]], ys[I[1]], zs[I[2]]], -1); col, row = project(P, cam)
    H, W = sil.shape; im = np.zeros((H, W), bool); c = np.clip(np.rint(col).astype(int), 0, W - 1); r = np.clip(np.rint(row).astype(int), 0, H - 1)
    im[r, c] = True; im = ndimage.binary_closing(im, iterations=2)
    return (im & sil).sum() / max(1, (im | sil).sum())


def centre(sil, rows=(110, 190)):
    xs = [np.nonzero(sil[r])[0] for r in range(*rows)]
    return float(np.median([(x[0] + x[-1]) / 2 for x in xs if len(x)]))


def calibrate(V):
    """Where the art's camera was: its height (elevation), distance (perspective), and each view's centre line and,
    for the quarter view, its angle. Chosen so that the shape carved by the views agrees best with every view."""
    cf, cb = centre(V['front']['sil']), centre(V['back']['sil'])
    score = lambda occ, axes, cams: np.mean([iou_view(occ, axes, V[v]['sil'], c) for v, c in cams.items()])
    best = None
    # The outlines alone hardly tell the camera's height from its distance. The peak of his helmet does: found at its tip
    # in the side view, it must land on the peak's lower edge in the front view (row 186 at his centre line), not on his
    # brows. That holds for a camera at about his eye level, close in (build/hero3d/brimcheck.py): 12 degrees down at
    # mid-body, 700 pixels away.
    for el in (12,):
        for d in (700,):
            for cs in np.arange(144, 174, 2):
                cams = {'front': dict(az=90, el=el, cx=cf, d=d), 'back': dict(az=270, el=el, cx=cb, d=d), 'side': dict(az=0, el=el, cx=float(cs), d=d)}
                occ, axes = carve_noq(V, cams, 5); sc = score(occ, axes, cams)
                if best is None or sc > best[0]:
                    best = (sc, el, d, cs)
        print('el', el, 'best so far', best, flush=True)
    _, el, d, cs = best
    for el2 in (el,):
        for cs2 in (cs - 2, cs - 1, cs + 1, cs + 2):
            cams = {'front': dict(az=90, el=el2, cx=cf, d=d), 'back': dict(az=270, el=el2, cx=cb, d=d), 'side': dict(az=0, el=el2, cx=float(cs2), d=d)}
            occ, axes = carve_noq(V, cams, 5); sc = score(occ, axes, cams)
            if sc > best[0]:
                best = (sc, el2, d, cs2)
    _, el, d, cs = best; print('camera', best, flush=True)
    cams = {'front': dict(az=90, el=el, cx=cf, d=d), 'back': dict(az=270, el=el, cx=cb, d=d), 'side': dict(az=0, el=el, cx=float(cs), d=d)}
    occ, axes = carve_noq(V, cams, 4); bq = None
    for th in np.arange(36, 61, 2):
        for cq in np.arange(150, 186, 2):
            sq = iou_view(occ, axes, V['quarter']['sil'], dict(az=float(th), el=el, cx=float(cq), d=d))
            if bq is None or sq > bq[0]:
                bq = (sq, th, cq)
    print('quarter', bq)
    cams['quarter'] = dict(az=float(bq[1]), el=el, cx=float(bq[2]), d=d)
    return {k: cams[k] for k in ('front', 'quarter', 'side', 'back')}


def carve_noq(V, cams, step):
    xs, ys, zs = grid(step); occ = np.zeros((len(xs), len(ys), len(zs)), bool)
    X, Y = np.meshgrid(xs, ys, indexing='ij')
    for k, z in enumerate(zs):
        P = np.stack([X, Y, np.full_like(X, z)], -1); m = np.ones(X.shape, bool)
        for v, cam in cams.items():
            m &= inside(V[v]['sil'], *project(P, cam))
        occ[:, :, k] = m
    return occ, (xs, ys, zs)


def surface_nets(F, iso, axes):
    """quads through the iso-surface of F (inside: F > iso), one vertex per cell the surface crosses"""
    xs, ys, zs = axes; step = xs[1] - xs[0]; nx, ny, nz = F.shape
    ins = F > iso
    c = [ins[i:nx - 1 + i, j:ny - 1 + j, k:nz - 1 + k] for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    cnt = sum(x.astype(np.int8) for x in c); active = (cnt > 0) & (cnt < 8)
    idx = -np.ones(active.shape, np.int64); I = np.nonzero(active); idx[I] = np.arange(len(I[0]))
    acc = np.zeros((len(I[0]), 3)); n = np.zeros(len(I[0]))
    corner = lambda i, j, k: F[I[0] + i, I[1] + j, I[2] + k]
    for (a, b) in [((0, 0, 0), (1, 0, 0)), ((0, 1, 0), (1, 1, 0)), ((0, 0, 1), (1, 0, 1)), ((0, 1, 1), (1, 1, 1)),
                   ((0, 0, 0), (0, 1, 0)), ((1, 0, 0), (1, 1, 0)), ((0, 0, 1), (0, 1, 1)), ((1, 0, 1), (1, 1, 1)),
                   ((0, 0, 0), (0, 0, 1)), ((1, 0, 0), (1, 0, 1)), ((0, 1, 0), (0, 1, 1)), ((1, 1, 0), (1, 1, 1))]:
        fa, fb = corner(*a), corner(*b); cross = (fa > iso) != (fb > iso)
        t = np.where(cross, (iso - fa) / np.where(np.abs(fb - fa) < 1e-9, 1e-9, fb - fa), 0)
        p = np.stack([a[d] + t * (b[d] - a[d]) for d in range(3)], -1)
        acc[cross] += p[cross]; n[cross] += 1
    loc = acc / n[:, None]
    verts = np.stack([xs[I[0]] + loc[:, 0] * step, ys[I[1]] + loc[:, 1] * step, zs[I[2]] + loc[:, 2] * step], -1)
    quads = []
    for ax in range(3):                                         # a quad round every grid edge the surface crosses
        sl = [slice(1, -1)] * 3; sl[ax] = slice(0, -1)
        e0 = ins[tuple(sl)]
        sl2 = list(sl); sl2[ax] = slice(1, None); e1 = ins[tuple(sl2)]
        cr = e0 != e1; E = np.nonzero(cr); flip = e0[E]
        o = [(0, 0), (1, 0), (1, 1), (0, 1)]; others = [d for d in range(3) if d != ax]
        q = []
        for (da, db) in o:
            cc = [E[0].copy(), E[1].copy(), E[2].copy()]
            for d in others:
                cc[d] = cc[d] + 1                                   # the edge sits at +1 in the other axes (slice 1:-1)
            cc[others[0]] -= da; cc[others[1]] -= db
            q.append(idx[cc[0], cc[1], cc[2]])
        q = np.stack(q, -1)
        q[flip] = q[flip][:, ::-1]
        if ax == 1:
            q = q[:, ::-1]
        quads.append(q)
    Q = np.concatenate(quads); Q = Q[(Q >= 0).all(1)]
    tris = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    return verts, tris


def relax(v, f, it=12, lam=.5, mu=-.53):
    """Taubin smoothing: takes off the voxel steps without shrinking the shape"""
    nv = len(v); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    deg = np.bincount(e[:, 0], minlength=nv).astype(np.float64)
    for _ in range(it):
        for k in (lam, mu):
            s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); d = s / np.maximum(deg, 1)[:, None] - v; v = v + k * d
    return v


HEAD_Z = 390.0                                                # above this (art row 326, the neck) the head is refitted
DIRS = np.radians([0, 40, 90, 140, 180, 220, 270, 320])        # the directions the views measure his width in (front, quarters, side)


def refit_head(occ, axes):
    """A carved head is box-fronted with a ledge at every row where the side outline steps (brow, nose, mouth, chin).
    Instead, each row of the head becomes the smooth rounded section with the widths the views measure: its extent in
    the eight measured directions (support function), smoothed up and down the head, fitted with a low Fourier series,
    and the section is everything inside all those tangent lines."""
    xs, ys, zs = axes; X, Y = np.meshgrid(xs, ys, indexing='ij'); ks = [k for k, z in enumerate(zs) if z > HEAD_Z - 10]
    Hs = np.full((len(zs), len(DIRS)), np.nan); cs, sn = np.cos(DIRS), np.sin(DIRS)
    for k in ks:
        m = occ[:, :, k]
        if m.sum() < 4:
            continue
        px, py = X[m], Y[m]; Hs[k] = [(px * c + py * s_).max() for c, s_ in zip(cs, sn)]
    have = ~np.isnan(Hs[:, 0]); idx = np.nonzero(have)[0]
    sm = Hs.copy()
    for j in range(len(DIRS)):                                   # smooth each width up the head (no ledges between rows)
        col = Hs[idx, j]; sm[idx, j] = ndimage.gaussian_filter1d(col, 2.5, mode='nearest')
    A = np.stack([np.ones_like(DIRS)] + [f(n * DIRS) for n in (1, 2, 3) for f in (np.cos, np.sin)], 1)
    phi = np.linspace(0, 2 * np.pi, 96, endpoint=False); B = np.stack([np.ones_like(phi)] + [f(n * phi) for n in (1, 2, 3) for f in (np.cos, np.sin)], 1)
    out = occ.copy()
    for k in ks:
        if not have[k]:
            continue
        coef = np.linalg.lstsq(A, sm[k], rcond=None)[0]; h = B @ coef
        inside = np.ones(X.shape, bool)
        for c, s_, hh in zip(np.cos(phi), np.sin(phi), h):
            inside &= X * c + Y * s_ <= hh
        if zs[k] > HEAD_Z:
            out[:, :, k] = inside
        else:                                                    # just under the cut: the chin, joined to the carved neck
            out[:, :, k] |= inside & occ[:, :, k]
    return out


def round_arms(occ, axes, cams):
    """The side view cannot tell his arm from his body (same blue, one in front of the other), so the carved arms are
    too deep front to back. Below the armpit, where an arm is a piece of its own in a row, it is made as deep as it is
    wide, centred where the side view's joints put it."""
    import rig_parts as RP
    xs, ys, zs = axes; X, Y = np.meshgrid(xs, ys, indexing='ij'); Js = RP.RIGS['hero']['views']['side']
    el = math.radians(cams['side']['el'])
    pts = [Js['shr'], Js['elr'], Js['wrr']]; e, w = np.array(Js['elr'], float), np.array(Js['wrr'], float); pts.append(tuple(w + (w - e) * .9))
    zc = np.array([(R0 - p[1]) / math.cos(el) for p in pts]); yc = np.array([p[0] - cams['side']['cx'] for p in pts])
    out = occ.copy(); n = 0
    for k, z in enumerate(zs):
        if z > zc[0] - 25 or z < zc[-1] - 30:
            continue
        lab, m = ndimage.label(occ[:, :, k])
        for i in range(1, m + 1):
            c = lab == i; cx = X[c].mean()
            if abs(cx) < 75:                                    # the body (or legs)
                continue
            wx = X[c].max() - X[c].min(); y0 = float(np.interp(z, zc[::-1], yc[::-1]))
            keep = c & (((X - cx) / (wx / 2 + 1)) ** 2 + ((Y - y0) / (wx / 2 * 1.08 + 1)) ** 2 <= 1)
            out[:, :, k] &= ~c | keep; n += 1
    print('rounded arm rows', n)
    return out


def joints_px(cams):
    """his joints in 3D (art pixels, model space) from where the 2D rig marks them in the front and side views:
    solved through the cameras, so perspective is accounted for. The left side's depth is taken as the right's."""
    import rig_parts as RP
    Jf = RP.RIGS['hero']['views']['front']; Js = RP.RIGS['hero']['views']['side']; out = {}
    for n in ('neck', 'pel', 'shr', 'elr', 'wrr', 'shl', 'ell', 'wrl', 'hpr', 'knr', 'anr', 'hpl', 'knl', 'anl'):
        sn = n[:-1] + 'r' if n[-1] in 'rl' and n not in ('neck', 'pel') else n
        cf, rf = Jf[n]; cs = Js[sn][0] if sn in Js else cams['side']['cx']
        p = np.array([cams['front']['cx'] - cf, cs - cams['side']['cx'], R0 - rf])
        for _ in range(60):
            c, r = project(p[None], cams['front']); c2, _ = project(p[None], cams['side'])
            p += [-(cf - c[0]) * .8, (cs - c2[0]) * .8, -(rf - r[0]) * .8]
        out[n] = p.tolist()
    return out


def unit_scale(J):
    """art pixels -> units of his height as the animation measures it (rig.js dims): a least-squares fit of joint heights"""
    import rig_parts as RP
    D = RP.dims(RP.RIGS['hero']['views']['front'], 73, 716, True)
    pairs = [(J['neck'][2], D['NECK']), (J['pel'][2], D['PEL']), ((J['shr'][2] + J['shl'][2]) / 2, D['SPINE'] + D['SHZ']),
             ((J['hpr'][2] + J['hpl'][2]) / 2, D['HIP']), ((J['knr'][2] + J['knl'][2]) / 2, D['KNEE']), ((J['anr'][2] + J['anl'][2]) / 2, D['ANK'])]
    z = np.array([a for a, _ in pairs]); h = np.array([b for _, b in pairs])
    return float((z * h).sum() / (z * z).sum())


def main():
    os.makedirs(OUT, exist_ok=True); V = HV.all_views()
    cp = os.path.join(OUT, 'calib.json')
    if os.path.exists(cp) and '--recal' not in sys.argv:
        cams = json.load(open(cp))
    else:
        cams = calibrate(V); json.dump(cams, open(cp, 'w'), indent=1)
    print(cams)
    J = joints_px(cams); u = unit_scale(J)
    json.dump({'unit': u, 'joints': J}, open(os.path.join(OUT, 'units.json'), 'w'), indent=1)
    print('unit %.6f (1/%.1f px)' % (u, 1 / u))
    step = 2.0
    occ, axes = carve(V, cams, step, mirror_q=True, mirror_tol=3)
    for v, cam in cams.items():
        print('fit', v, round(iou_view(occ, axes, V[v]['sil'], cam), 4))
    occ = round_arms(occ, axes, cams)
    occ = refit_head(occ, axes)
    F = ndimage.gaussian_filter(occ.astype(np.float32), (1.4, 1.4, 2.2))   # more along z: the rows of the art meet in steps
    verts, tris = surface_nets(F, .5, axes)
    verts = relax(verts, tris, it=30)
    print('surface', len(verts), 'verts', len(tris), 'tris')
    U = json.load(open(os.path.join(OUT, 'units.json'))); U['top'] = float(verts[:, 2].max()); U['bottom'] = float(verts[:, 2].min()); U['ZT'] = ZT
    json.dump(U, open(os.path.join(OUT, 'units.json'), 'w'), indent=1)
    np.savez_compressed(os.path.join(OUT, 'hull.npz'), v=verts.astype(np.float32), f=tris.astype(np.int32))


if __name__ == '__main__':
    main()
