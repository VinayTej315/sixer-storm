"""Quick Workbench previews of the 3D batter's clips from the game camera: <out>/<clip>_<i>.png at given clip times.
  powershell -File tools/blender/run.ps1 -Script tools/blender/batter3d_preview.py <out> [clip,clip...] [t,t,...]
"""
import sys, os, json, bpy
out = sys.argv[1]; clips = sys.argv[2].split(',') if len(sys.argv) > 2 and sys.argv[2] else None
ts = [float(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else [0, .07, .13, .22, .34, .5, .9]
bpy.ops.wm.open_mainfile(filepath=os.environ.get('BLEND') or r'C:\GAME_DEV\2D cricket game\art\3d\Sixer_Storm_Batter_v3.blend')   # BLEND=<file> previews a trial
sc = bpy.context.scene; T = json.loads(sc['clips'])
sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_shadows = False; sh.show_cavity = True
for m in bpy.data.materials:
    if m.use_nodes:
        p = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if p: m.diffuse_color = p.inputs['Base Color'].default_value
sc.render.use_border = True; sc.render.use_crop_to_border = True
sc.render.border_min_x, sc.render.border_max_x = 130 / 720, 430 / 720
sc.render.border_min_y, sc.render.border_max_y = 1 - 1090 / 1280, 1 - 600 / 1280
sc.render.resolution_percentage = 100; sc.render.film_transparent = False
os.makedirs(out, exist_ok=True)
for c in (clips or T):
    for i, t in enumerate(ts):
        if t > T[c]['dur'] + 1e-6: continue
        sc.frame_set(T[c]['f0'] + round(t * T[c]['fps'])); sc.render.filepath = os.path.join(out, '%s_%d.png' % (c, i)); bpy.ops.render.render(write_still=True)
print('ok')
