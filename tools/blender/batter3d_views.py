"""Renders the 3D batter at a clip time from several free cameras (front, side, back, top, 3/4), for checking clipping
by eye.   run.ps1 -Script tools/blender/batter3d_views.py <file.blend> <out dir> <clip> <t> [<clip> <t> ...]"""
import sys, os, json, math, bpy
from mathutils import Vector

blend, out = sys.argv[1], sys.argv[2]; jobs = list(zip(sys.argv[3::2], [float(x) for x in sys.argv[4::2]]))
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene; T = json.loads(sc['clips']) if 'clips' in sc else {}
sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading
sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_shadows = False; sh.show_cavity = True; sh.show_object_outline = True
sc.render.resolution_x = sc.render.resolution_y = 520; sc.render.resolution_percentage = 100; sc.render.use_border = False
sc.render.film_transparent = False; sc.view_settings.view_transform = 'Standard'
cd = bpy.data.cameras.new('audit_cam'); cd.type = 'ORTHO'; cd.ortho_scale = 1.9
cam = bpy.data.objects.new('audit_cam', cd); sc.collection.objects.link(cam); sc.camera = cam
os.makedirs(out, exist_ok=True)
for clip, t in jobs:
    if clip in T:
        f = T[clip]['f0'] + t * T[clip].get('fps', 24); sc.frame_set(int(f), subframe=f - int(f))
    else:
        sc.frame_set(int(t))
    dg = bpy.context.evaluated_depsgraph_get()
    pts = [o.matrix_world @ Vector(c) for o in sc.objects if o.type == 'MESH' and not o.hide_render for c in o.bound_box]
    ctr = sum(pts, Vector()) / len(pts)
    for name, d in (('front', (0, -1, 0)), ('side', (1, 0, 0)), ('back', (0, 1, 0)), ('top', (0, 0, 1)), ('q34', (.7, -.7, .35))):
        v = Vector(d).normalized(); cam.location = ctr + v * 4
        cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(out, '%s_%s_%s.png' % (clip, ('%.2f' % t).replace('.', ''), name))
        bpy.ops.render.render(write_still=True)
print('done')
