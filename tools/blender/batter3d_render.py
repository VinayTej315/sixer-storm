"""Renders the 3D batter's clip frames from the game's batting camera (art/3d/Sixer_Storm_Batter_v2.blend).

  powershell -File tools/blender/run.ps1 -Script tools/blender/batter3d_render.py <out dir> <first> <last> [step] [prefix]

Only the region around the batter is rendered (border render), full 720x1280 frame coordinates, transparent background.
"""
import sys, os, bpy
out, f0, f1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); step = int(sys.argv[4]) if len(sys.argv) > 4 else 1
pre = sys.argv[5] if len(sys.argv) > 5 else 'f'
bpy.ops.wm.open_mainfile(filepath=r'C:\GAME_DEV\2D cricket game\art\3d\Sixer_Storm_Batter_v2.blend')
sc = bpy.context.scene
prefs = bpy.context.preferences.addons['cycles'].preferences
for t in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = t; prefs.get_devices(); [setattr(d, 'use', True) for d in prefs.devices]; sc.cycles.device = 'GPU'; break
    except Exception: pass
sc.cycles.samples = 32; sc.cycles.use_denoising = True
sc.render.use_border = True; sc.render.use_crop_to_border = False
sc.render.border_min_x, sc.render.border_max_x = 40 / 720, 560 / 720          # x 40..560, y 420..1180 (from the top)
sc.render.border_min_y, sc.render.border_max_y = 1 - 1180 / 1280, 1 - 420 / 1280
os.makedirs(out, exist_ok=True)
for f in range(f0, f1 + 1, step):
    sc.frame_set(f); sc.render.filepath = os.path.join(out, '%s_%02d.png' % (pre, f)); bpy.ops.render.render(write_still=True)
print('rendered', f0, f1)
