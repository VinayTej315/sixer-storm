"""Step 4 of the 3D hero: view-dependent texturing data.

The model's shape is only as exact as four outlines allow, so one fixed texture cannot match the art from every
side. Instead each vertex keeps where it sits in each view of the art and whether that view sees it; when he is
drawn, the shader takes its colours from the one or two views of the art nearest to the camera's direction (in his
own body's frame, so a turned head shows the head's matching view). From an art view's own angle he is that art;
in between, two views of the art cross-fade. Places no view sees use the layered texture from hero3d_bake.py.

  tools/.venv/Scripts/python tools/hero3d_vdt.py
  -> build/hero3d/vdt.npz, art_atlas.png (the four views), art_mask.png (their kit / skin / hair masks)
"""
import os, sys, json, math
import numpy as np
from PIL import Image
from scipy import ndimage
sys.path.insert(0, os.path.dirname(__file__))
import hero3d_views as HV, hero3d_hull as HH, hero3d_bake as HB

OUT = HH.OUT; AW, AH = 2048, 1024
SOURCES = [('front', False), ('back', False), ('side', False), ('side', True), ('quarter', False), ('quarter', True)]


def pad_colours(rgb, known):
    """colour every pixel outside the figure like the nearest pixel inside, so filtering never pulls in the backdrop"""
    _, (iy, ix) = ndimage.distance_transform_edt(~known, return_indices=True)
    return rgb[iy, ix]


def main():
    cams = json.load(open(os.path.join(OUT, 'calib.json'))); UNIT = json.load(open(os.path.join(OUT, 'units.json')))['unit']
    M = np.load(os.path.join(OUT, 'mesh.npz')); P = M['pt'].astype(np.float64); N = M['n'].astype(np.float64); F = M['f']
    V = HV.all_views()
    atlas = np.zeros((AH, AW, 3), np.float32); matlas = np.zeros((AH, AW, 3), np.float32); off = {}; x = 8
    for v in HV.VIEWS:                                         # the four views side by side, as in the art's sheet
        L = HB.view_layers(V, v); H, W = L.shape[:2]; known = V[v]['A'][..., 3] > 200
        atlas[8:8 + H, x:x + W] = pad_colours(L[..., :3], known); matlas[8:8 + H, x:x + W] = pad_colours(L[..., 3:6], known)
        off[v] = (x, 8); x += W + 16
    atlas[:, x - 8:] = atlas[:, x - 9:x - 8]
    Image.fromarray((np.clip(atlas, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, 'art_atlas.png'))
    Image.fromarray((np.clip(matlas, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, 'art_mask.png'))
    nv = len(P); uvk = np.zeros((nv, len(SOURCES), 2), np.float32); visk = np.zeros((nv, len(SOURCES)), np.float32); dirs = []
    for i, (v, mir) in enumerate(SOURCES):
        cam = cams[v]; L = HB.view_layers(V, v); H, W = L.shape[:2]
        zb = HB.zbuffer(P, F, cam, W, H, mir)
        q = P * (np.array([-1, 1, 1]) if mir else 1); qn = N * (np.array([-1, 1, 1]) if mir else 1)
        col, row = HH.project(q, cam); _, _, Vv = HH.basis(cam['az'], cam['el']); dep = q @ Vv
        ci = np.clip(col.astype(int), 0, W - 1); ri = np.clip(row.astype(int), 0, H - 1)
        seen = (dep >= zb[ri, ci] - 3.0) & (col >= 0) & (col < W) & (row >= 0) & (row < H)
        ok = HB.sample(L[..., 6:7], col, row)[:, 0]
        f = np.clip(qn @ Vv / .3, 0, 1); f = f * f * (3 - 2 * f)
        visk[:, i] = seen * ok * f
        uvk[:, i, 0] = (off[v][0] + col) / AW; uvk[:, i, 1] = (off[v][1] + row) / AH
        d = Vv * (np.array([-1, 1, 1]) if mir else 1); dirs.append(d.tolist())     # the direction this view looks from, in his frame
        print(v, 'mirrored' if mir else '', 'sees', round(float((visk[:, i] > .5).mean()), 3), 'of the vertices')
    print('seen by none', round(float((visk.max(1) < .05).mean()), 3))
    fb = HB.dome_top(P, N).astype(np.float32)                 # where the layered texture leads (the helmet's top, from its design)
    np.savez_compressed(os.path.join(OUT, 'vdt.npz'), uvk=uvk, visk=visk, dirs=np.array(dirs, np.float32), fb=fb)
    json.dump({'dirs': dirs, 'atlas': [AW, AH], 'off': off}, open(os.path.join(OUT, 'vdt.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()
