"""Step 2 of the 3D hero (in Blender): the carved shape becomes a clean game mesh with UVs.

  powershell -File tools/blender/run.ps1 -Script tools/blender/hero3d_mesh.py <build/hero3d dir> [triangles]

Reads hull.npz (tools/hero3d_hull.py), scales it to units of his height (the animation's units, feet on z = 0),
makes the normals consistent, reduces it to a game-sized mesh, unwraps it and writes mesh.npz (positions, normals,
UVs, triangles) plus solid-shaded renders from the art's four camera angles (mesh_views.png) to compare with the art.
"""
import sys, os, math, json
import numpy as np
import bpy, bmesh
from mathutils import Vector

D = sys.argv[1]; NT = int(sys.argv[2]) if len(sys.argv) > 2 else 16000
H_PX = 644.0                                                 # his height in art pixels (front view, rows 73..716)

CAL = json.load(open(os.path.join(D, 'calib.json')))
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import hero3d_warp as HW
WARP = HW.load(D); UNIT = 1 / 644.0
d = np.load(os.path.join(D, 'hull.npz')); v = d['v'].astype(np.float64); f = d['f']        # true shape, art pixels (made the game shape after decimating)
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('hero'); me.from_pydata(v.tolist(), [], f.tolist()); me.update()
ob = bpy.data.objects.new('hero', me); bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)

bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bm.verts.ensure_lookup_table()
# keep the real pieces only (crumbs from the carving go)
seen = set(); comps = []
for vert in bm.verts:
    if vert.index in seen:
        continue
    stack = [vert]; comp = []; seen.add(vert.index)
    while stack:
        a = stack.pop(); comp.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b.index not in seen:
                seen.add(b.index); stack.append(b)
    comps.append(comp)
big = max(len(c) for c in comps)
gone = [x for c in comps if len(c) < big * .01 for x in c]
bmesh.ops.delete(bm, geom=gone, context='VERTS')
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(me); bm.free(); me.update()
print('pieces', len(comps), 'kept', sum(1 for c in comps if len(c) >= big * .01), 'faces', len(me.polygons))

dec = ob.modifiers.new('dec', 'DECIMATE'); dec.ratio = min(1.0, NT / max(1, len(me.polygons))); dec.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier='dec')
for p in me.polygons:
    p.use_smooth = True
print('decimated to', len(me.polygons), 'faces')

bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.004, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')

# the game shape: the true shape brought to the art's apparent proportions (hero3d_warp.py); the true positions are kept
TRUE = np.array([vv.co[:] for vv in me.vertices]); G = HW.apply(TRUE, WARP)
for vv, g in zip(me.vertices, G):
    vv.co = g
me.update()
# export: split vertices where UVs differ
me.calc_loop_triangles()
uvl = me.uv_layers.active.data
key = {}; P = []; N = []; UV = []; T = []; VI = []; PT = []
for tri in me.loop_triangles:
    ids = []
    for li, vi in zip(tri.loops, tri.vertices):
        u = uvl[li].uv; k = (vi, round(u[0], 6), round(u[1], 6))
        if k not in key:
            key[k] = len(P); P.append(tuple(me.vertices[vi].co)); N.append(tuple(me.vertices[vi].normal)); UV.append((u[0], u[1])); VI.append(vi); PT.append(tuple(TRUE[vi]))
        ids.append(key[k])
    T.append(ids)
np.savez_compressed(os.path.join(D, 'mesh.npz'), p=np.array(P, np.float32), n=np.array(N, np.float32), uv=np.array(UV, np.float32), f=np.array(T, np.int32), vi=np.array(VI, np.int32), pt=np.array(PT, np.float32))
print('mesh.npz', len(P), 'verts', len(T), 'tris')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(D, 'hero_mesh.blend'))

# renders from the art's angles (solid shading)
sc = bpy.context.scene
try:
    sc.render.engine = 'BLENDER_WORKBENCH'
except TypeError as e:
    print(e)
sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'SINGLE'; sc.display.shading.single_color = (.8, .8, .8)
sc.render.resolution_x = 400; sc.render.resolution_y = 768; sc.render.film_transparent = False
cal = json.load(open(os.path.join(D, 'calib.json')))
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 768 * UNIT
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
outs = []
for view in ('front', 'quarter', 'side', 'back'):
    az = math.radians(cal[view]['az']); el = math.radians(cal[view]['el'])
    Vv = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
    tgt = Vector((0, 0, (716 - 384) * UNIT))
    cam.location = tgt + Vv * 5
    cam.rotation_euler = (-Vv).to_track_quat('-Z', 'Y').to_euler()
    path = os.path.join(D, 'mesh_%s.png' % view); sc.render.filepath = path
    bpy.ops.render.render(write_still=True); outs.append(path)
print('rendered', outs)
