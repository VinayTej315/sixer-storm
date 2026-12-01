"""Step 5 of the 3D hero (in Blender): the skeleton, the skin weights and the animations.

  powershell -File tools/blender/run.ps1 -Script tools/blender/hero3d_rig.py <build/hero3d dir> <www/assets/rig.js> <out .blend>

Builds an armature on the joints measured from the art (bake.json), binds the mesh to it with Blender's automatic
weights (bone heat), and turns every batting clip in rig.js into an action on that armature, so the .blend holds the
rigged, animated character. The game uses the same weights (weights.npz) and the same per-frame joints, so what the
game shows is what these actions show. Also renders a few frames of some clips (anim_<clip>.png) to check.
"""
import sys, os, json, math
import numpy as np
import bpy
from mathutils import Vector, Matrix

D, RIGJS, OUTB = sys.argv[1], sys.argv[2], sys.argv[3]
bpy.ops.wm.open_mainfile(filepath=os.path.join(D, 'hero_mesh.blend'))
for o in list(bpy.data.objects):
    if o.type == 'CAMERA':
        bpy.data.objects.remove(o)
ob = bpy.data.objects['hero']; sc = bpy.context.scene
J = {k: Vector(v) for k, v in json.load(open(os.path.join(D, 'bake.json')))['joints'].items()}

# ---- the rest pose, in the animation's frame layout (as rig_export.py): the art's pose holding the bat down
SPINE_UP = .3649 - .3121
REST = {'pc': J['pel'], 'sp': J['pel'] + Vector((0, 0, SPINE_UP)), 'nk': J['neck'],
        'shr': J['shr'], 'elr': J['elr'], 'wrr': J['palmr'], 'shl': J['shl'], 'ell': J['ell'], 'wrl': J['palml'],
        'hjr': J['hpr'], 'knr': J['knr'], 'anr': J['anr'], 'hjl': J['hpl'], 'knl': J['knl'], 'anl': J['anl'],
        'pf': Vector((0, 1, 0)), 'cf': Vector((0, 1, 0)), 'hf': Vector((0, 1, 0)), 'hu': Vector((0, 0, 1)),
        'ffr': Vector((.139, .99, 0)).normalized(), 'ffl': Vector((-.139, .99, 0)).normalized(),
        'bg': J['palmr'], 'bd': Vector((0, 0, -1)), 'bn': Vector((0, 1, 0))}
ORDER = ['pc', 'sp', 'nk', 'shr', 'elr', 'wrr', 'shl', 'ell', 'wrl', 'hjr', 'knr', 'anr', 'hjl', 'knl', 'anl', 'pf', 'cf', 'hf', 'hu', 'ffr', 'ffl', 'bg', 'bd', 'bn']
REST_F = [c for k in ORDER for c in REST[k]] + [0.0]
BONES = ['hips', 'chest', 'head', 'uarm_r', 'larm_r', 'hand_r', 'uarm_l', 'larm_l', 'hand_l', 'uleg_r', 'shin_r', 'foot_r', 'uleg_l', 'shin_l', 'foot_l', 'bat']


def v3(F, i):
    return Vector((F[i], F[i + 1], F[i + 2]))


def frame(o, z, y):
    """the game's part frame (bat3d.js frame()): origin o, +Z along z, +Y toward y"""
    Z = z.normalized() if z.length > 1e-9 else Vector((0, 0, 1)); Y = y - Z * y.dot(Z)
    if Y.length < 1e-6:
        Y = Vector((-Z.y, Z.x, 0)) if abs(Z.z) < .9 else Vector((0, -Z.z, Z.y))
    Y.normalize(); X = Y.cross(Z)
    M = Matrix.Identity(4)
    for r in range(3):
        M[r][0], M[r][1], M[r][2], M[r][3] = X[r], Y[r], Z[r], o[r]
    return M


def frames(F):
    """every bone's frame for one animation frame (same rules as bat3d.js)"""
    nk = v3(F, 6); out = {'hips': frame(v3(F, 0), v3(F, 3) - v3(F, 0), v3(F, 45)), 'chest': frame(v3(F, 3), nk - v3(F, 3), v3(F, 48)),
                          'head': frame(nk, v3(F, 54), v3(F, 51))}
    bn = v3(F, 69); has_bat = v3(F, 66).length > .5
    for s, sh, hj, ff in (('r', 9, 27, 57), ('l', 18, 36, 60)):
        S, E, W, Hj, K, An, Ff = v3(F, sh), v3(F, sh + 3), v3(F, sh + 6), v3(F, hj), v3(F, hj + 3), v3(F, hj + 6), v3(F, ff)
        out['uarm_' + s] = frame(S, E - S, v3(F, 48)); out['larm_' + s] = frame(E, W - E, v3(F, 48)); out['hand_' + s] = frame(W, W - E, bn if has_bat else v3(F, 48))
        out['uleg_' + s] = frame(Hj, K - Hj, v3(F, 45)); out['shin_' + s] = frame(An, K - An, Ff); out['foot_' + s] = frame(An, Vector((0, 0, 1)), Ff)
    out['bat'] = frame(v3(F, 63), v3(F, 66) if has_bat else Vector((0, 0, -1)), bn)
    return out


# ---- armature: one bone per part, laid along the part
R = REST; seg = {'hips': (R['pc'], R['sp']), 'chest': (R['sp'], R['nk']), 'head': (R['nk'], R['nk'] + Vector((0, 0, .3)))}
for s in 'rl':
    seg['uarm_' + s] = (R['sh' + s], R['el' + s]); seg['larm_' + s] = (R['el' + s], R['wr' + s])
    seg['hand_' + s] = (R['wr' + s], R['wr' + s] + (R['wr' + s] - R['el' + s]) * .35)
    seg['uleg_' + s] = (R['hj' + s], R['kn' + s]); seg['shin_' + s] = (R['kn' + s], R['an' + s]); seg['foot_' + s] = (R['an' + s], R['an' + s] + Vector((0, .07, -.03)))
seg['bat'] = (R['bg'], R['bg'] + Vector((0, 0, -.36)))
ad = bpy.data.armatures.new('hero_rig'); arm = bpy.data.objects.new('hero_rig', ad); sc.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for n in BONES:
    b = ad.edit_bones.new(n); b.head, b.tail = seg[n]; b.roll = 0; b.use_deform = n != 'bat'
bpy.ops.object.mode_set(mode='OBJECT')

# ---- skin: automatic weights
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
me = ob.data; gi = {g.index: g.name for g in ob.vertex_groups}; bi = {n: i for i, n in enumerate(BONES)}
W = np.zeros((len(me.vertices), 2), np.float32); B = np.zeros((len(me.vertices), 2), np.int32); bare = 0
rest_frames = frames(REST_F)
for v in me.vertices:
    ws = sorted(((g.weight, bi[gi[g.group]]) for g in v.groups if gi.get(g.group) in bi and g.weight > 1e-4), reverse=True)[:2]
    if not ws:                                               # bone heat missed it: the nearest bone
        bare += 1; best = min(BONES[:-1], key=lambda n: (v.co - (seg[n][0] + seg[n][1]) / 2).length); ws = [(1.0, bi[best])]
    t = sum(w for w, _ in ws)
    for k, (w, b) in enumerate(ws):
        W[v.index, k] = w / t; B[v.index, k] = b
    if len(ws) == 1:
        B[v.index, 1] = B[v.index, 0]
# Bone heat lets the shoulders pull on the sides of his big head. The helmet is one rigid thing: wherever the head
# leads, it is all head; where it shares with something else (the neck), the other is the chest, never an arm.
hd, ch = bi['head'], bi['chest']; arm_ids = [bi[n] for n in BONES if n.startswith(('uarm', 'larm', 'hand'))]
for i in range(len(me.vertices)):
    if hd not in B[i]:
        continue
    wh = W[i, 0] if B[i, 0] == hd else W[i, 1]
    if wh >= .5:
        B[i] = (hd, hd); W[i] = (1, 0)
    else:
        B[i] = (ch, hd); W[i] = (1 - wh, wh)
print('head made rigid: %d vertices' % int((B[:, 0] == hd).sum()))
# Gloves and shoes are rigid too, but bone heat gives most of each glove to the forearm and each shoe to the shin.
# Past the wristband along the forearm is the hand; below the ankle is the foot (a short blend at each).
CO = np.array([v.co[:] for v in me.vertices])
for sd in 'rl':
    E, Wb, Pm = (np.array(J[k + sd][:]) for k in ('el', 'wr', 'palm'))
    ax = Pm - E; L2 = ax @ ax; t = (CO - E) @ ax / L2; tw = (Wb - E) @ ax / L2
    fa, hn = bi['larm_' + sd], bi['hand_' + sd]; mine = np.isin(B[:, 0], (fa, hn))
    a = np.clip((t - (tw - .04)) / .1, 0, 1)                  # 0 on the forearm, 1 on the glove
    sel = mine & (a > 0)
    B[sel] = np.stack([np.full(sel.sum(), hn), np.full(sel.sum(), fa)], 1); W[sel] = np.stack([a[sel], 1 - a[sel]], 1)
    sh, ft = bi['shin_' + sd], bi['foot_' + sd]; mine = np.isin(B[:, 0], (sh, ft))
    a = np.clip((REST['an' + sd].z + .012 - CO[:, 2]) / .03, 0, 1)   # 1 below the ankle, 0 a little above it
    sel = mine & (a > 0)
    B[sel] = np.stack([np.full(sel.sum(), ft), np.full(sel.sum(), sh)], 1); W[sel] = np.stack([a[sel], 1 - a[sel]], 1)
for n in ('hand_r', 'hand_l', 'foot_r', 'foot_l'):
    print('  %s now leads %d vertices' % (n, int(((B[:, 0] == bi[n]) & (W[:, 0] >= .5)).sum())))
np.savez_compressed(os.path.join(D, 'weights.npz'), w=W, b=B, rest=np.array(REST_F, np.float32))
for g in ob.vertex_groups:                                   # the .blend gets the same weights as the game
    g.remove(range(len(me.vertices)))
for i in range(len(me.vertices)):
    for k in range(2):
        if W[i, k] > 0:
            ob.vertex_groups[BONES[B[i, k]]].add([i], float(W[i, k]), 'ADD')
print('weights: %d vertices, %d without any (nearest bone used)' % (len(me.vertices), bare))
for n in BONES:
    print('  %-7s %5d vertices' % (n, int(((B[:, 0] == bi[n]) & (W[:, 0] > .5)).sum())))

# ---- a material with the baked texture, for looking at it in Blender
img = bpy.data.images.load(os.path.join(D, 'tex.png'), check_existing=True); img.pack()
mat = bpy.data.materials.new('hero'); mat.use_nodes = True; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img
nt.links.new(tx.outputs['Color'], bsdf.inputs['Base Color']); bsdf.inputs['Roughness'].default_value = .55
me.materials.clear(); me.materials.append(mat)

# ---- the bat: a willow blade and navy handle on the bat bone
import bmesh
bm = bmesh.new()
def box(c, s, col):
    r = bmesh.ops.create_cube(bm, size=1.0); vs = r['verts']
    for vv in vs:
        vv.co = Vector((c[0] + vv.co.x * s[0], c[1] + vv.co.y * s[1], c[2] + vv.co.z * s[2]))
    for f in {f for vv in vs for f in vv.link_faces}:
        f.material_index = col
box((0, 0, -.0275), (.03, .03, .175), 1); box((0, -.004, .215), (.092, .034, .29), 0)   # bat frame: +Z from the bottom hand to the toe
bme = bpy.data.meshes.new('bat'); bm.to_mesh(bme); bm.free()
for nm, c in (('willow', (.86, .74, .55, 1)), ('grip', (.04, .07, .22, 1))):
    m = bpy.data.materials.new(nm); m.use_nodes = True; next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = c; bme.materials.append(m)
bat = bpy.data.objects.new('bat', bme); sc.collection.objects.link(bat)
bat.parent = arm; bat.parent_type = 'BONE'; bat.parent_bone = 'bat'
bat.matrix_world = rest_frames['bat']

# ---- the animations: every clip as an action (bones move rigidly from rest by the same frames the game computes)
s = open(RIGJS, encoding='utf-8').read(); RIG = json.loads(s[s.index('{'):s.rindex('}') + 1]); clips = RIG['hero']['clips']
arm.animation_data_create(); rest_inv = {n: rest_frames[n].inverted() for n in BONES}
ml = {n: arm.data.bones[n].matrix_local.copy() for n in BONES}; ml_inv = {n: m.inverted() for n, m in ml.items()}
for pb in arm.pose.bones:
    pb.rotation_mode = 'QUATERNION'
sc.render.fps = 30
for name in sorted(clips):
    c = clips[name]; act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act
    for fi, F in enumerate(c['f']):
        fr = frames(F)
        for n in BONES:
            Sx = fr[n] @ rest_inv[n]                                   # how the part moved from rest (rigid)
            basis = ml_inv[n] @ Sx @ ml[n]; loc, rot, _ = basis.decompose()
            pb = arm.pose.bones[n]; pb.location = loc; pb.rotation_quaternion = rot
            pb.keyframe_insert('location', frame=fi + 1, group=n); pb.keyframe_insert('rotation_quaternion', frame=fi + 1, group=n)
    print('action %-14s %3d frames' % (name, len(c['f'])))
arm.animation_data.action = bpy.data.actions['stance']
sc.frame_start, sc.frame_end = 1, len(clips['stance']['f'])
os.makedirs(os.path.dirname(OUTB), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=OUTB, compress=True)
print('saved', OUTB)

# ---- a look at some clips, from the batting camera and from the front
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = 360; sc.render.resolution_y = 420; sc.render.film_transparent = True
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 1.25; cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
for name, az, el in (('stance', -12, 21), ('cover', -12, 21), ('pull', -12, 21), ('victory', 80, 6), ('home', 80, 8)):
    arm.animation_data.action = bpy.data.actions[name]; n = len(clips[name]['f'])
    picks = sorted(set(int(round(1 + (n - 1) * k / 5)) for k in range(6)))
    a, e = math.radians(az), math.radians(el); Vv = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
    cam.location = Vector((0, 0, .5)) + Vv * 5; cam.rotation_euler = (-Vv).to_track_quat('-Z', 'Y').to_euler()
    for k, f in enumerate(picks):
        sc.frame_set(f); sc.render.filepath = os.path.join(D, 'anim_%s_%d.png' % (name, k)); bpy.ops.render.render(write_still=True)
print('rendered previews')
