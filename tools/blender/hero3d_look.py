"""Renders the textured hero mesh (build/hero3d/hero_mesh.blend + tex.png) from the art's camera angles, flat-lit,
next to nothing else: to compare with the turnaround art.

  powershell -File tools/blender/run.ps1 -Script tools/blender/hero3d_look.py <build/hero3d dir> [blend name] [az,el;az,el...]
"""
import sys, os, math, json
import bpy
from mathutils import Vector

D = sys.argv[1]; name = sys.argv[2] if len(sys.argv) > 2 else 'hero_mesh.blend'
bpy.ops.wm.open_mainfile(filepath=os.path.join(D, name))
ob = bpy.data.objects['hero']
img = bpy.data.images.load(os.path.join(D, 'tex.png'), check_existing=True); img.reload()
mat = bpy.data.materials.get('hero') or bpy.data.materials.new('hero'); mat.use_nodes = True
nt = mat.node_tree; nt.nodes.clear()
tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'
em = nt.nodes.new('ShaderNodeEmission'); out = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(tx.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
if not ob.data.materials:
    ob.data.materials.append(mat)
else:
    ob.data.materials[0] = mat
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = 400; sc.render.resolution_y = 768; sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
H_PX = 644.0
cal0 = json.load(open(os.path.join(D, 'calib.json'))); UNIT = json.load(open(os.path.join(D, 'units.json')))['unit']
cd = bpy.data.cameras.get('cam') or bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 768 * UNIT
cam = bpy.data.objects.get('cam') or bpy.data.objects.new('cam', cd)
if cam.name not in sc.collection.objects:
    sc.collection.objects.link(cam)
sc.camera = cam
cal = json.load(open(os.path.join(D, 'calib.json')))
angles = [(cal[v]['az'], cal[v]['el']) for v in ('front', 'quarter', 'side', 'back')]
if len(sys.argv) > 3:
    angles = [tuple(float(x) for x in a.split(',')) for a in sys.argv[3].split(';')]
for i, (az, el) in enumerate(angles):
    a, e = math.radians(az), math.radians(el)
    Vv = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
    tgt = Vector((0, 0, (716 - 384) * UNIT)); cam.location = tgt + Vv * 5
    cam.rotation_euler = (-Vv).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(D, 'look_%d.png' % i); bpy.ops.render.render(write_still=True)
print('ok', len(angles))
