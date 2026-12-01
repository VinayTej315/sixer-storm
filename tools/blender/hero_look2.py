"""Renders build/hero_model/hero_model.blend from the art's four camera angles (or given ones), soft studio light,
for comparing with the turnaround art.

  powershell -File tools/blender/run.ps1 -Script tools/blender/hero_look2.py <dir> [az,el;az,el...] [blend name]
"""
import sys, os, math
import bpy
from mathutils import Vector

D = sys.argv[1]
angles = [(90, 8), (50, 8), (0, 8), (270, 8)]
if len(sys.argv) > 2 and sys.argv[2]:
    angles = [tuple(float(x) for x in a.split(',')) for a in sys.argv[2].split(';')]
name = sys.argv[3] if len(sys.argv) > 3 else 'hero_model.blend'
bpy.ops.wm.open_mainfile(filepath=os.path.join(D, name))
sc = bpy.context.scene
try:
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = t; prefs.get_devices(); [setattr(d, 'use', True) for d in prefs.devices]; sc.cycles.device = 'GPU'; break
        except Exception:
            pass
except Exception as e:
    print('cycles', e)
sc.render.resolution_x, sc.render.resolution_y = (400, 768) if len(sys.argv) <= 4 else (600, 600)
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs['Color'].default_value = (.85, .87, .9, 1); bg.inputs['Strength'].default_value = .55
def light(name, loc, energy, size):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = size
    ob = bpy.data.objects.new(name, ld); sc.collection.objects.link(ob); ob.location = loc
    ob.rotation_euler = (Vector((0, 0, 380)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return ob
ZOOM = [float(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else [768, 332]      # ortho scale, centre height
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = ZOOM[0]
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam; cd.clip_end = 10000
for i, (az, el) in enumerate(angles):
    for o in [o for o in sc.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(o)
    a, e = math.radians(az), math.radians(el)
    V = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
    R = Vector((-math.sin(a), math.cos(a), 0))
    light('key', tuple(Vector((0, 0, 380)) + V * 1400 - R * 900 + Vector((0, 0, 900))), 2.6e6, 900)    # key from upper left of the camera
    light('fill', tuple(Vector((0, 0, 380)) + V * 1400 + R * 1100 + Vector((0, 0, 200))), 1.0e6, 1200)
    light('rim', tuple(Vector((0, 0, 380)) - V * 1300 + Vector((0, 0, 700))), 1.6e6, 700)
    cam.location = Vector((0, 0, ZOOM[1])) + V * 3000; cam.rotation_euler = (-V).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(D, 'look_%d.png' % i); bpy.ops.render.render(write_still=True)
print('rendered', len(angles))
