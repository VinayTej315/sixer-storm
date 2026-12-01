"""Rigs the hand-modelled hero (tools/blender/hero_model.py) and turns the game's animation clips into actions.

  powershell -File tools/blender/run.ps1 -Script tools/blender/hero_rig2.py <model dir> <bake.json> <www/assets/rig.js> <out .blend>

- Weights: the helmet, face, gloves, pads and shoes are rigid on their bone; the shirt bends between hips and chest,
  the arms at shoulder and elbow, the legs at hip and knee (short blends, so the shapes keep their volume).
- Soft shadowing (ambient occlusion, baked per vertex in Cycles) so folds, the helmet's underside and the gaps read.
- The skeleton is the game's (rig.js): every clip becomes an action, the parts moving by the same frames the game uses.
- Writes <model dir>/model.npz for the game (tools/hero_pack2.py) and the rigged, animated .blend.
"""
import sys, os, json, math
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix

D, BAKE, RIGJS, OUTB = sys.argv[1:5]
PX = 644.0
bpy.ops.wm.open_mainfile(filepath=os.path.join(D, 'hero_model.blend'))
sc = bpy.context.scene
J = {k: Vector(v) for k, v in json.load(open(BAKE))['joints'].items()}            # units of his height
SPINE_UP = .3649 - .3121
REST = {'pc': J['pel'], 'sp': J['pel'] + Vector((0, 0, SPINE_UP)), 'nk': J['neck'],
        'shr': J['shr'], 'elr': J['elr'], 'wrr': J['palmr'], 'shl': J['shl'], 'ell': J['ell'], 'wrl': J['palml'],
        'hjr': J['hpr'], 'knr': J['knr'], 'anr': J['anr'], 'hjl': J['hpl'], 'knl': J['knl'], 'anl': J['anl'],
        'pf': Vector((0, 1, 0)), 'cf': Vector((0, 1, 0)), 'hf': Vector((0, 1, 0)), 'hu': Vector((0, 0, 1)),
        'ffr': Vector((.139, .99, 0)).normalized(), 'ffl': Vector((-.139, .99, 0)).normalized(),
        'bg': J['palmr'], 'bd': Vector((0, 0, -1)), 'bn': Vector((0, 1, 0))}
ORDER = ['pc', 'sp', 'nk', 'shr', 'elr', 'wrr', 'shl', 'ell', 'wrl', 'hjr', 'knr', 'anr', 'hjl', 'knl', 'anl', 'pf', 'cf', 'hf', 'hu', 'ffr', 'ffl', 'bg', 'bd', 'bn']
REST_F = [c for k in ORDER for c in REST[k]] + [0.0]
BONES = ['hips', 'chest', 'head', 'uarm_r', 'larm_r', 'hand_r', 'uarm_l', 'larm_l', 'hand_l', 'uleg_r', 'shin_r', 'foot_r', 'uleg_l', 'shin_l', 'foot_l']
BI = {n: i for i, n in enumerate(BONES)}
SLOTS = ['kit', 'acc', 'navy', 'skin', 'white', 'steel', 'hair', 'iris', 'pupil', 'shine', 'lip', 'grey', 'brow', 'sole', 'pad']


def v3(F, i):
    return Vector((F[i], F[i + 1], F[i + 2]))


def frame(o, z, y):
    """the game's part frame (bat3d.js frame()): origin o, +Z along z, +Y toward y"""
    Z = z.normalized() if z.length > 1e-9 else Vector((0, 0, 1)); Y = y - Z * y.dot(Z)
    if Y.length < 1e-6:
        Y = Vector((-Z.y, Z.x, 0)) if abs(Z.z) < .9 else Vector((0, -Z.z, Z.y))
    Y.normalize(); X = Y.cross(Z); M = Matrix.Identity(4)
    for r in range(3):
        M[r][0], M[r][1], M[r][2], M[r][3] = X[r], Y[r], Z[r], o[r]
    return M


def frames(F):
    nk = v3(F, 6); bn = v3(F, 69) if v3(F, 66).length > .5 else v3(F, 48)
    out = {'hips': frame(v3(F, 0), v3(F, 3) - v3(F, 0), v3(F, 45)), 'chest': frame(v3(F, 3), nk - v3(F, 3), v3(F, 48)), 'head': frame(nk, v3(F, 54), v3(F, 51))}
    for s, sh, hj, ff in (('r', 9, 27, 57), ('l', 18, 36, 60)):
        S, E, W, Hj, K, An, Ff = v3(F, sh), v3(F, sh + 3), v3(F, sh + 6), v3(F, hj), v3(F, hj + 3), v3(F, hj + 6), v3(F, ff)
        out['uarm_' + s] = frame(S, E - S, v3(F, 48)); out['larm_' + s] = frame(E, W - E, v3(F, 48)); out['hand_' + s] = frame(W, W - E, bn)
        out['uleg_' + s] = frame(Hj, K - Hj, v3(F, 45)); out['shin_' + s] = frame(An, K - An, Ff); out['foot_' + s] = frame(An, Vector((0, 0, 1)), Ff)
    return out


def chain_t(p, a, b):
    d = b - a; return (p - a).dot(d) / d.length_squared


def weights(ob):
    """[(bone index, weight), (bone index, weight)] per vertex, positions in units"""
    bone = ob['bone']; out = []
    for v in ob.data.vertices:
        p = v.co
        if bone != 'skin':
            out.append(((BI[bone], 1.0), (BI[bone], 0.0))); continue
        n = ob.name
        if n == 'torso':                                       # chest above the waist, hips below, a soft band between
            u = min(1.0, max(0.0, (p.z - .345) / .07)); out.append(((BI['chest'], u), (BI['hips'], 1 - u)))
        elif n.startswith('arm_'):
            s = n[-1]; S, E, W = REST['sh' + s], REST['el' + s], REST['wr' + s]
            t1 = chain_t(p, S, E)
            if t1 < 0:                                         # in the shoulder: half chest, so the sleeve does not tear from the body
                u = max(0.0, min(1.0, 1 + t1 * 3)); out.append(((BI['uarm_' + s], .5 + .5 * u), (BI['chest'], .5 - .5 * u)))
            else:
                e = (p - E).dot((E - S).normalized()) / .03     # through the elbow over about 3% of his height
                u = min(1.0, max(0.0, .5 + e * .5)); out.append(((BI['larm_' + s], u), (BI['uarm_' + s], 1 - u)))
        elif n.startswith('leg_'):
            s = n[-1]; H, K, A = REST['hj' + s], REST['kn' + s], REST['an' + s]
            if p.z > H.z:                                      # up in the trousers: shared with the hips
                u = min(1.0, (p.z - H.z) / .04); out.append(((BI['uleg_' + s], 1 - .6 * u), (BI['hips'], .6 * u)))
            else:
                e = (K.z - p.z) / .035; u = min(1.0, max(0.0, .5 + e * .5)); out.append(((BI['shin_' + s], u), (BI['uleg_' + s], 1 - u)))
        else:
            out.append(((BI['chest'], 1.0), (BI['chest'], 0.0)))
    return out


parts = [o for o in sc.objects if o.type == 'MESH' and 'bone' in o]
for o in parts:                                                 # into units of his height (the animation's)
    o.data.transform(Matrix.Scale(1 / PX, 4)); o.data.update()

# ---- soft shadowing: AO baked to a vertex colour on each part (Cycles)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 64
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    sc.cycles.device = 'GPU'
except Exception as e:
    print('gpu', e)
w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .06
for o in parts:
    if 'ao' not in o.data.color_attributes:
        o.data.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT')
    o.data.color_attributes.active_color = o.data.color_attributes['ao']
bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
try:
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); print('ao baked')
except Exception as e:
    print('ao bake failed', e)

# ---- the game mesh: vertices split where a face's slot differs; position, normal, slot, two bones and AO
P, N, SL, B0, B1, W0, AO, IDX = [], [], [], [], [], [], [], []
for o in parts:
    me = o.data; me.calc_loop_triangles(); wts = weights(o)
    ao = o.data.color_attributes.get('ao'); aov = [ao.data[i].color[0] if ao else 1.0 for i in range(len(me.vertices))]
    key = {}
    for tri in me.loop_triangles:
        slot = SLOTS.index(me.materials[tri.material_index].name); ids = []
        for vi in tri.vertices:
            k = (vi, slot)
            if k not in key:
                v = me.vertices[vi]; key[k] = len(P); P.append(tuple(v.co)); N.append(tuple(v.normal)); SL.append(slot)
                (b0, w0), (b1, _) = wts[vi]; B0.append(b0); B1.append(b1); W0.append(w0); AO.append(aov[vi])
            ids.append(key[k])
        IDX.append(ids)
np.savez_compressed(os.path.join(D, 'model.npz'), p=np.array(P, np.float32), n=np.array(N, np.float32), slot=np.array(SL, np.uint8),
                    b0=np.array(B0, np.uint8), b1=np.array(B1, np.uint8), w0=np.array(W0, np.float32), ao=np.array(AO, np.float32),
                    f=np.array(IDX, np.int32), rest=np.array(REST_F, np.float32))
print('game mesh: %d vertices, %d triangles, ao %.2f..%.2f' % (len(P), len(IDX), min(AO), max(AO)))

# ---- armature with the game's bones, the parts bound by these weights, and the clips as actions
rest = frames(REST_F)
ad = bpy.data.armatures.new('hero_rig'); arm = bpy.data.objects.new('hero_rig', ad); sc.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
seg = {'hips': (REST['pc'], REST['sp']), 'chest': (REST['sp'], REST['nk']), 'head': (REST['nk'], REST['nk'] + Vector((0, 0, .3)))}
for s in 'rl':
    seg['uarm_' + s] = (REST['sh' + s], REST['el' + s]); seg['larm_' + s] = (REST['el' + s], REST['wr' + s]); seg['hand_' + s] = (REST['wr' + s], REST['wr' + s] + (REST['wr' + s] - REST['el' + s]) * .35)
    seg['uleg_' + s] = (REST['hj' + s], REST['kn' + s]); seg['shin_' + s] = (REST['kn' + s], REST['an' + s]); seg['foot_' + s] = (REST['an' + s], REST['an' + s] + Vector((0, .07, -.03)))
for n in BONES:
    b = ad.edit_bones.new(n); b.head, b.tail = seg[n]
bpy.ops.object.mode_set(mode='OBJECT')
for o in parts:
    for g in list(o.vertex_groups):
        o.vertex_groups.remove(g)
    groups = {n: o.vertex_groups.new(name=n) for n in BONES}
    for vi, ((b0, w0), (b1, w1)) in enumerate(weights(o)):
        groups[BONES[b0]].add([vi], w0, 'REPLACE')
        if w1 > 0 and b1 != b0:
            groups[BONES[b1]].add([vi], w1, 'REPLACE')
    m = o.modifiers.new('rig', 'ARMATURE'); m.object = arm; o.parent = arm
s = open(RIGJS, encoding='utf-8').read(); RIG = json.loads(s[s.index('{'):s.rindex('}') + 1]); clips = RIG['hero']['clips']
arm.animation_data_create(); rinv = {n: rest[n].inverted() for n in BONES}
ml = {n: arm.data.bones[n].matrix_local.copy() for n in BONES}; mli = {n: m.inverted() for n, m in ml.items()}
for pb in arm.pose.bones:
    pb.rotation_mode = 'QUATERNION'
sc.render.fps = 30
for name in sorted(clips):
    c = clips[name]; act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act
    for fi, F in enumerate(c['f']):
        fr = frames(F)
        for n in BONES:
            basis = mli[n] @ (fr[n] @ rinv[n]) @ ml[n]; loc, rot, _ = basis.decompose()
            pb = arm.pose.bones[n]; pb.location = loc; pb.rotation_quaternion = rot
            pb.keyframe_insert('location', frame=fi + 1, group=n); pb.keyframe_insert('rotation_quaternion', frame=fi + 1, group=n)
arm.animation_data.action = bpy.data.actions['stance']; sc.frame_start, sc.frame_end = 1, len(clips['stance']['f'])
os.makedirs(os.path.dirname(OUTB), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=OUTB, compress=True)
print('saved', OUTB, 'with', len(clips), 'actions')
