"""Builds the female hero's sprite atlases exactly as the art bible's data dictionary lays them out
(art/Sixer_Storm_Female_Player_Art_Bible.pdf, section 3):

  female_player_master_spritesheet.png / .json   4096x2048 RGBA, TexturePacker-style hash JSON with pivots
  female_player_actions_grid.png / .json          4x2 cells of 512 px: 'turntable' (frames 0-3 @ 4 fps) and
                                                  'batting_action' (frames 4-7 @ 6 fps)

  tools/.venv/Scripts/python tools/heroine_atlas.py

Sources: the bible's own renders (art/generated/characters/heroine_*.png, backdrops removed) and, for the batting
action frames, the game's own rig of her from behind (art/generated/characters/heroine_actions/*.png: stance,
backlift, impact, follow-through, rendered by puppet.js at the gameplay camera).
"""
import os, sys, json
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import bake_art as B

SRC = os.path.join(B.SRC, 'characters')
OUT = os.path.join(B.ROOT, 'art', 'sprites', 'heroine')
VIEWS = ['female_view_front', 'female_view_three_quarter', 'female_view_side', 'female_view_back']
# frame id: (atlas rect x, y, w, h, pivot x, y) - the bible's table
MASTER = {
    'female_view_front': (0, 0, 344, 768, .5, .9),
    'female_view_three_quarter': (344, 0, 344, 768, .5, .9),
    'female_view_side': (688, 0, 344, 768, .5, .9),
    'female_view_back': (1032, 0, 344, 768, .5, .9),
    'hero_female_title': (1376, 0, 896, 1200, .5, .85),
    'hero_female_stance': (2300, 0, 1024, 1024, .5, .88),
    'hero_female_drive': (2300, 1024, 1024, 1024, .5, .88),
}
ACTIONS = ['stance', 'backlift', 'impact', 'follow']


FREE = {}
BAND = {'heroine_title': (820, 1015)}


def cut(name):
    im = B.cutout(Image.open(os.path.join(SRC, name + '.png')), shadow='cut', free=FREE.get(name, ()))
    if name in BAND:                                    # a glossy white floor band, brighter than the backdrop, left behind her legs
        from scipy import ndimage
        a = np.asarray(im).copy(); rgb = a[..., :3].astype(np.int16); lum = rgb.mean(2); sat = rgb.max(2) - rgb.min(2)
        y0, y1 = BAND[name]; m = np.zeros(lum.shape, bool); m[y0:y1] = True; m &= (lum >= 242) & (sat < 10) & (a[..., 3] > 0)
        lab, n = ndimage.label(m); sz = ndimage.sum(m, lab, range(1, n + 1))
        gone = np.isin(lab, 1 + np.nonzero(sz > 250)[0]); gone = ndimage.binary_dilation(gone, iterations=2) & (lum >= 225) & (sat < 14)
        a[..., 3][gone] = 0
        lab, n = ndimage.label(a[..., 3] > 0); sz = ndimage.sum(a[..., 3] > 0, lab, range(1, n + 1))   # and any crumbs of it left over
        a[..., 3][np.isin(lab, 1 + np.nonzero(sz < 600)[0])] = 0; im = Image.fromarray(a, 'RGBA')
    return im


def hash_frame(x, y, w, h, px, py):
    return {'frame': {'x': x, 'y': y, 'w': w, 'h': h}, 'rotated': False, 'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': w, 'h': h}, 'sourceSize': {'w': w, 'h': h}, 'pivot': {'x': px, 'y': py}}


def main():
    os.makedirs(OUT, exist_ok=True)
    sheet = cut('heroine_sheet')                        # 1376 x 768: the four turnaround views, 344 px each
    src = {v: sheet.crop((i * 344, 0, i * 344 + 344, 768)) for i, v in enumerate(VIEWS)}
    src['hero_female_title'] = cut('heroine_title'); src['hero_female_stance'] = cut('heroine_stance'); src['hero_female_drive'] = cut('heroine_drive_hit')
    atlas = Image.new('RGBA', (4096, 2048), (0, 0, 0, 0)); frames = {}
    for fid, (x, y, w, h, px, py) in MASTER.items():
        im = src[fid]
        assert im.size == (w, h), (fid, im.size)
        atlas.paste(im, (x, y)); frames[fid] = hash_frame(x, y, w, h, px, py)
    atlas.save(os.path.join(OUT, 'female_player_master_spritesheet.png'), optimize=True)
    meta = {'app': 'Sixer Storm tools/heroine_atlas.py', 'image': 'female_player_master_spritesheet.png', 'format': 'RGBA8888',
            'size': {'w': 4096, 'h': 2048}, 'scale': '1', 'character': 'Storm Striker #7 (female hero batter)'}
    json.dump({'frames': frames, 'meta': meta}, open(os.path.join(OUT, 'female_player_master_spritesheet.json'), 'w'), indent=1)

    # the 4x2 action grid: each figure scaled to fit its 512 cell, standing on the same baseline (pivot .5, .94)
    grid = Image.new('RGBA', (2048, 1024), (0, 0, 0, 0)); gframes = {}
    cells = [src[v] for v in VIEWS] + [Image.open(os.path.join(SRC, 'heroine_actions', a + '.png')).convert('RGBA') for a in ACTIONS]
    names = ['turntable_%d' % i for i in range(4)] + ['batting_%s' % a for a in ACTIONS]
    for i, (im, n) in enumerate(zip(cells, names)):
        a = np.asarray(im)[..., 3]; ys, xs = np.nonzero(a > 10); box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        fig = im.crop(box); k = min(472 / fig.height, 472 / fig.width)
        fig = fig.resize((max(1, round(fig.width * k)), max(1, round(fig.height * k))), Image.LANCZOS)
        cx, cy = (i % 4) * 512, (i // 4) * 512
        grid.alpha_composite(fig, (cx + (512 - fig.width) // 2, cy + round(512 * .94) - fig.height))
        gframes[n] = hash_frame(cx, cy, 512, 512, .5, .94)
    grid.save(os.path.join(OUT, 'female_player_actions_grid.png'), optimize=True)
    json.dump({'frames': gframes, 'animations': {'turntable': {'frames': names[:4], 'fps': 4, 'loop': True},
                                                'batting_action': {'frames': names[4:], 'fps': 6, 'loop': False}},
               'meta': dict(meta, image='female_player_actions_grid.png', size={'w': 2048, 'h': 1024}, cell={'w': 512, 'h': 512, 'hframes': 4, 'vframes': 2})},
              open(os.path.join(OUT, 'female_player_actions_grid.json'), 'w'), indent=1)
    print('wrote', OUT)


if __name__ == '__main__':
    main()
