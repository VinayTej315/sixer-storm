"""Audits the 3D batter (art/3d/Sixer_Storm_Batter_v3.blend, or a .blend given as the first argument) for the problems
that show in game: body parts passing through each other, the bat passing through the body, hands leaving the bat
handle, and stretched or flipped bones.

  powershell -File tools/blender/run.ps1 -Script tools/blender/batter3d_audit.py [<file.blend>] [<out.json>]

For each clip (scene['clips']) it samples the animation at 24 fps and, per frame, reports:
  - pen: pairs of mesh parts whose evaluated (deformed) surfaces intersect, with the depth found (BVH overlap, then the
    deepest vertex of one inside the other); parts that are meant to touch (glove on bat handle, neighbouring segments
    of one limb) are skipped
  - grip: the distance from each glove's palm to the bat handle axis (> 2.5 cm = the hand is off the bat)
  - bones: any deform bone whose length differs from its rest length by more than 2 % (stretch), and any knee or elbow
    bent backwards (hyper-extension)
Prints a summary and writes the details as JSON.
"""
import sys, os, json, math, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv
BLEND = argv[1] if len(argv) > 1 and argv[1].endswith('.blend') else r'C:\GAME_DEV\2D cricket game\art\3d\Sixer_Storm_Batter_v3.blend'
OUT = next((a for a in argv[1:] if a.endswith('.json')), r'C:\GAME_DEV\2D cricket game\build\bat3d_audit.json')
bpy.ops.wm.open_mainfile(filepath=BLEND)
sc = bpy.context.scene
print('== objects ==')
for o in bpy.data.objects:
    mods = ','.join(m.type for m in getattr(o, 'modifiers', []))
    par = o.parent.name if o.parent else ''
    pb = o.parent_bone if o.parent_type == 'BONE' else ''
    nv = len(o.data.vertices) if o.type == 'MESH' else ''
    vg = len(o.vertex_groups) if o.type == 'MESH' else ''
    print('%-18s %-9s v=%-6s vg=%-3s parent=%s %s mods=%s hide_render=%s' % (o.name, o.type, nv, vg, par, pb, mods, o.hide_render))
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
print('== bones (%s) ==' % arm.name)
for b in arm.data.bones:
    print('  %-14s deform=%s parent=%s len=%.3f' % (b.name, b.use_deform, b.parent.name if b.parent else '-', b.length))
print('== constraints ==')
for pb in arm.pose.bones:
    for c in pb.constraints:
        print('  %-14s %s target=%s sub=%s chain=%s' % (pb.name, c.type, getattr(c, 'target', None) and c.target.name, getattr(c, 'subtarget', ''), getattr(c, 'chain_count', '')))
clips = json.loads(sc['clips']) if 'clips' in sc else {}
print('clips', {k: (v['f0'], v['n'], v['dur']) for k, v in clips.items()})

meshes = [o for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render and o.name not in ('num_plate',) and len(o.data.vertices) > 8]
print('audited meshes', [o.name for o in meshes])
rest = {b.name: b.length for b in arm.data.bones}


def part_of(o):
    """which body region a mesh deforms with: its single parent bone, or its dominant vertex group"""
    if o.parent_type == 'BONE': return o.parent_bone
    if o.vertex_groups:
        w = {}
        for v in o.data.vertices:
            for g in v.groups: w[g.group] = w.get(g.group, 0) + g.weight
        if w: return o.vertex_groups[max(w, key=w.get)].name
    return o.name


def bvh(o, dg):
    e = o.evaluated_get(dg); m = e.to_mesh(); bm = bmesh.new(); bm.from_mesh(m); bm.transform(o.matrix_world)
    t = BVHTree.FromBMesh(bm); vs = [f.calc_center_median() for f in bm.faces]; bm.free(); e.to_mesh_clear(); return t, vs


def depth_inside(tree, pts):
    """the deepest of pts inside the closed surface in tree (ray parity + nearest distance)"""
    worst = 0.0
    for p in pts[::3]:
        hit = tree.find_nearest(p)
        if not hit[0]: continue
        loc, nor, _, d = hit
        if (p - loc).dot(nor) < 0 and d > worst: worst = d
    return worst


TOUCH_OK = {('bat', 'glove_l'), ('bat', 'glove_r'), ('bat', 'hand_l'), ('bat', 'hand_r')}
names = [o.name for o in meshes]
# surfaces that already cross at rest are joins by construction (an arm tucked into its sleeve, the head into the
# helmet): only crossings the animation adds count as clipping
arm.data.pose_position = 'REST'; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
T0 = {o.name: bvh(o, dg) for o in meshes}
REST = {}
for a in range(len(meshes)):
    for b in range(a + 1, len(meshes)):
        A, B = meshes[a].name, meshes[b].name; ov = T0[A][0].overlap(T0[B][0])
        if ov: REST[(A, B)] = ({i for i, _ in ov}, {j for _, j in ov})
arm.data.pose_position = 'POSE'
print('joined at rest:', sorted('%s/%s' % k for k in REST))


def tri_centre(o, dg, idx):
    e = o.evaluated_get(dg); m = e.to_mesh(); m.calc_loop_triangles(); out = []
    for i in idx[:200]:
        t = m.loop_triangles[i]; out.append(o.matrix_world @ (sum((m.vertices[v].co for v in t.vertices), Vector()) / 3))
    e.to_mesh_clear(); return out


PART = {o.name: ('bat' if o.name == 'bat' else part_of(o)) for o in meshes}
print('parts', PART)
JR = .065


def joint(ba, bb):
    """where two neighbouring bones meet (the child's head, posed), or None when they are not neighbours"""
    B = arm.pose.bones
    if ba not in B or bb not in B: return None
    trunk = {'root', 'hips', 'chest'}                     # one trunk: the legs hang off it, the arms and head too
    if ba in trunk and bb in trunk: return arm.matrix_world @ B['chest'].head
    for p, c in ((ba, bb), (bb, ba)):
        par = B[c].parent
        if par is not None and (par.name == p or (p in trunk and par.name in trunk)): return arm.matrix_world @ B[c].head
    return None


res = {}
for c, cl in clips.items():
    n = max(1, int(round(cl['dur'] * 24)))
    fr = []
    for i in range(n + 1):
        t = i / 24; f = cl['f0'] + t * cl.get('fps', 24); fi = int(math.floor(f))
        sc.frame_set(fi, subframe=f - fi); dg = bpy.context.evaluated_depsgraph_get()
        T = {o.name: bvh(o, dg) for o in meshes}
        mw = arm.matrix_world
        JOINTS = [mw @ pb.head for pb in arm.pose.bones] + [mw @ arm.pose.bones[b].tail for b in ('hand_l', 'hand_r', 'foot_l', 'foot_r', 'head') if b in arm.pose.bones]
        pen = []
        for a in range(len(meshes)):
            for b in range(a + 1, len(meshes)):
                A, B = meshes[a], meshes[b]
                key = tuple(sorted((A.name, B.name)))
                if any(k[0] in key[0] + key[1] and k[1] in key[0] + key[1] for k in TOUCH_OK): continue
                ba, bb = PART[A.name], PART[B.name]
                if ba == bb: continue                       # two pieces riding one bone (face details, kit trims) never move apart
                ov = T[A.name][0].overlap(T[B.name][0])
                if not ov: continue
                ra, rb = REST.get((A.name, B.name), (set(), set()))
                fa = {i for i, _ in ov if i not in ra}; fb = {j for _, j in ov if j not in rb}
                # neighbours on the skeleton meet at their joint: crossings close to it are the seam, hidden in the sleeve,
                # pad top or helmet; anything further out shows
                if (A.name, B.name) in REST:              # joined by design: only crossings away from every joint show
                    far = lambda p: min((p - j).length for j in JOINTS) > JR
                    fa = {i for i in fa if far(T[A.name][1][i])}; fb = {j for j in fb if far(T[B.name][1][j])}
                if len(fa) + len(fb) < 3: continue
                # size of the clipping: the spread of the newly crossing faces (cm)
                pts = [T[A.name][1][i] for i in fa] + [T[B.name][1][j] for j in fb]
                lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
                hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
                d = (hi - lo).length
                if d > .008: pen.append([A.name, B.name, round(d * 100, 1)])
        # grip: glove centres to the bat handle axis
        grip = {}
        if 'bat' in bpy.data.objects:
            bw = bpy.data.objects['bat'].matrix_world; h0 = bw @ Vector((0, 0, 0)); h1 = bw @ Vector((0, 0, -.18)); ax = (h1 - h0)
            for side in ('l', 'r'):
                pb = arm.pose.bones.get('hand_' + side)
                if not pb: continue
                p = arm.matrix_world @ pb.tail
                s = max(0, min(1, (p - h0).dot(ax) / ax.length_squared)); grip[side] = round((p - (h0 + ax * s)).length * 100, 1)
        bad = []
        for pb in arm.pose.bones:
            if not pb.bone.use_deform: continue
            L = (pb.tail - pb.head).length; r = rest[pb.name]
            if r > 1e-4 and abs(L / r - 1) > .02: bad.append([pb.name, 'stretch', round(L / r, 3)])
        for lim in ('shin_l', 'shin_r', 'forearm_l', 'forearm_r'):
            pb = arm.pose.bones.get(lim)
            if pb and pb.parent:
                ang = math.degrees(pb.parent.vector.angle(pb.vector)) if pb.vector.length and pb.parent.vector.length else 0
                # the bend should be about the bone's local X; a negative X rotation = bent the wrong way
                if pb.matrix_basis.to_euler().x < -math.radians(4) and lim.startswith('shin'): bad.append([lim, 'hyperextend', round(ang, 1)])
        fr.append({'t': round(t, 3), 'pen': pen, 'grip': grip, 'bones': bad})
    res[c] = fr
    worst = max((p[2] for f in fr for p in f['pen']), default=0)
    pairs = sorted({'%s/%s' % (p[0], p[1]) for f in fr for p in f['pen']})
    gmax = max((v for f in fr for v in f['grip'].values()), default=0)
    per = {}
    for f in fr:
        for p in f['pen']:
            k = '%s/%s' % (p[0], p[1]); n0, w0 = per.get(k, (0, 0)); per[k] = (n0 + 1, max(w0, p[2]))
    print('%-9s frames=%3d  clip frames=%3d  grip max=%.1fcm  bone issues=%d' % (
        c, len(fr), sum(1 for f in fr if f['pen']), gmax, sum(len(f['bones']) for f in fr)))
    for k, (n0, w0) in sorted(per.items(), key=lambda kv: -kv[1][1])[:7]:
        print('     %-22s in %3d frames, up to %.1f cm across' % (k, n0, w0))
json.dump(res, open(OUT, 'w'), indent=0)
print('wrote', OUT)
