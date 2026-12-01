"""3D batsman test: a toy-figure batsman (rounded rigid parts, like a vinyl toy, in the colours of the hero art) posed by
the game's own animation (rig_solve / rig_clips) and rendered from the batting camera to sprite frames.

  powershell -File tools/blender/run.ps1 -Script tools/blender/bat3d.py <rig_parts.json> <out dir> [clip:frames ...]

Every part is a solid 3D shape placed between two joints of the solved skeleton, so wrists, elbows and shoulders can
turn to any angle without the flat-art tearing of the 2D cut-out rig. Frames are 2x the game's cell (580 x 448) with the
ground point between the feet at (296, 412), i.e. the game's pivot (148, 206) at half size.
"""
import bpy, bmesh, math, json, os, sys
from mathutils import Vector, Matrix
import rig_solve as R
import rig_clips as C

PARTS, OUT = sys.argv[1], sys.argv[2]
JOBS = sys.argv[3:] or ['turn', 'wait:0,12,24,36,48,60,66,70,74,84', 'ready:0', 'backlift:all', 'cover:all', 'drive:all', 'pull:all']
os.makedirs(OUT, exist_ok=True)
FPS = 30
SC = 2                                       # render scale: 2x the game's 290 x 224 cell
CW, CH, PX, PY, HPX = 290, 224, 148, 206, 200

# ---------------------------------------------------------------- colours sampled from the hero art (rig_hero.png, cast.png)
def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c) + (1,)
COL = dict(blue='#2a5ed6', yellow='#ffcc1a', navy='#26367e', skin='#e0a670', white='#ecebe9', grey='#8d96a3', willow='#eed2ae',
           grip='#253d7b', hair='#2a1c16', sole='#f0c418', eye='#3a2414', steel='#7c8796')

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for dt in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            prefs.compute_device_type = dt; prefs.get_devices()
            if any(d.type == dt for d in prefs.devices):
                for d in prefs.devices: d.use = d.type == dt
                sc.cycles.device = 'GPU'; print('cycles device', dt); break
        except TypeError:
            continue
except Exception as e:
    print('gpu setup failed, using cpu', e)
sc.cycles.samples = 64; sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = CW * SC, CH * SC
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
for vt in ('Standard',):
    try: sc.view_settings.view_transform = vt
    except TypeError: pass
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.62, .66, .74, 1); bg.inputs[1].default_value = 1.0


def mat(name, col, rough=.42, coat=0., metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = srgb(col); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k in ('Coat Weight', 'Clearcoat'):
        if k in b.inputs: b.inputs[k].default_value = coat; break
    return m
M = {k: mat(k, v) for k, v in COL.items()}
M['navy'] = mat('helmet', COL['navy'], .34, .25); M['steel'] = mat('steel', COL['steel'], .3, 0, .8); M['eye'] = mat('eye', COL['eye'], .1, .8)


# ---------------------------------------------------------------- shapes (local frame: origin at joint A, +Z toward joint B, +Y the part's front)
def mesh_obj(name, verts, faces, m):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(m); return o


def lathe(name, prof, m, sx=1., sy=1., segs=28):
    """surface of revolution about Z; prof = [(radius, z), ...] bottom to top; sx / sy squash the cross-section"""
    verts, faces = [], []
    for r, z in prof:
        for k in range(segs):
            a = 2 * math.pi * k / segs; verts.append((r * sx * math.cos(a), r * sy * math.sin(a), z))
    for i in range(len(prof) - 1):
        for k in range(segs):
            a, b = i * segs + k, i * segs + (k + 1) % segs; faces.append((a, b, b + segs, a + segs))
    verts.append((0, 0, prof[0][1])); verts.append((0, 0, prof[-1][1])); c0, c1 = len(verts) - 2, len(verts) - 1
    for k in range(segs):
        faces.append((c0, (k + 1) % segs, k)); n = (len(prof) - 1) * segs; faces.append((c1, n + k, n + (k + 1) % segs))
    return mesh_obj(name, verts, faces, m)


def capsule(name, r1, r2, L, m, sx=1., sy=1., n=8):
    prof = [(r1 * math.cos(a), -r1 * math.sin(a)) for a in [math.pi / 2 * (1 - i / n) for i in range(n + 1)]]
    prof += [(r2 * math.cos(a), L + r2 * math.sin(a)) for a in [math.pi / 2 * i / n for i in range(n + 1)]]
    prof[0] = (1e-4, prof[0][1]); prof[-1] = (1e-4, prof[-1][1])
    return lathe(name, prof, m, sx, sy)


def rbox(name, w, d, h, m, r=.4, z0=0.):
    """rounded box (superellipse in plan, rounded top and bottom) from z0 to z0 + h"""
    prof = [(1e-4, z0), (.75, z0), (.95, z0 + h * .08), (1, z0 + h * .2), (1, z0 + h * .8), (.95, z0 + h * .92), (.75, z0 + h), (1e-4, z0 + h)]
    o = lathe(name, prof, m, w / 2, d / 2, 32)
    p = 2 + 6 * (1 - r)                                       # squarer corners
    for v in o.data.vertices:
        x, y = v.co.x / (w / 2) if w else 0, v.co.y / (d / 2) if d else 0
        rr = (abs(x) ** p + abs(y) ** p) ** (1 / p)
        if rr > 1e-6:
            k = (x * x + y * y) ** .5 / rr; v.co.x *= k; v.co.y *= k
    return o


def sphere(name, r, m, sx=1., sy=1., sz=1., segs=32):
    prof = [(r * math.cos(a), r * math.sin(a) * sz) for a in [-math.pi / 2 + math.pi * i / 16 for i in range(17)]]
    prof[0] = (1e-4, prof[0][1]); prof[-1] = (1e-4, prof[-1][1])
    return lathe(name, prof, m, sx, sy, segs)


def parent(child, par, loc=(0, 0, 0), rot=(0, 0, 0)):
    child.parent = par; child.location = loc; child.rotation_euler = rot; return child


# ---------------------------------------------------------------- the figure
parts = json.load(open(PARTS)); dim = dict(parts['hero']['dims']); dim.update(R.body_sizes(parts['hero']))
D = dim; HR = D['HEADR'] * 1.02; TX, TY = D['TX'] * 1.08, D['TY'] * .86
P = {}
# hips (pelvis frame) and chest (chest frame)
P['hips'] = rbox('hips', TX * 2.05, TY * 2.0, .13, M['blue'], .5, -.085)
P['chest'] = lathe('chest', [(1e-4, -.06), (.86, -.06), (.93, .0), (.98, .07), (1.0, .14), (.97, .19), (.86, D['NECK'] - D['SPINE'] - .005), (.45, D['NECK'] - D['SPINE'] + .02), (1e-4, D['NECK'] - D['SPINE'] + .025)], M['blue'], TX, TY, 32)
for s in (1, -1):                                            # yellow side stripes on the shirt
    parent(rbox('stripe', .012, .05, .2, M['yellow'], .6, -.03), P['chest'], (s * TX * .99, 0, 0))
parent(lathe('collar', [(.55, .0), (.62, .012), (.6, .028), (.5, .034)], M['yellow'], TX, TY * 1.1), P['chest'], (0, .004, D['NECK'] - D['SPINE'] - .025))
txt = bpy.data.curves.new('seven', 'FONT'); txt.body = '7'; txt.size = .17; txt.extrude = .006; txt.offset_y = 0; txt.align_x = 'CENTER'; txt.align_y = 'CENTER'
seven = bpy.data.objects.new('seven', txt); bpy.context.collection.objects.link(seven); seven.data.materials.append(M['yellow'])
parent(seven, P['chest'], (0, -TY * 1.0, .1), (math.pi / 2, 0, 0))
# arms
for s in 'rl':
    P['uarm' + s] = capsule('uarm' + s, .046, .042, D['UARM'], M['blue'])
    P['larm' + s] = capsule('larm' + s, .041, .036, D['LARM'], M['blue'])
    P['glove' + s] = rbox('glove' + s, .066, .058, .082, M['white'], .55, -.03)
    parent(lathe('cuff', [(.034, -.008), (.038, .0), (.038, .018), (.034, .024)], M['grip']), P['glove' + s], (0, 0, -.034))
    P['shoulder' + s] = sphere('shoulder' + s, .05, M['blue'])
    # legs: blue thigh, white pad with ribs and yellow straps, white shoe with yellow sole
    P['uleg' + s] = capsule('uleg' + s, .06, .054, D['HIP'] - D['KNEE'], M['blue'])
    L = D['KNEE'] - D['ANK']
    pad = P['pad' + s] = capsule('shin' + s, .047, .05, L, M['blue'])          # the trouser leg; the pad covers only its front
    parent(rbox('pad', .114, .05, L + .07, M['white'], .55, -.035), pad, (0, .03, 0))
    for x in (-.028, 0, .028):
        parent(capsule('rib', .011, .011, L - .02, M['white']), pad, (x, .056, .005))
    for z in (.035, L * .5, L * .9):                           # straps wrap round the back of the leg
        parent(lathe('strap', [(1, z - .009), (1.04, z), (1.04, z + .01), (1, z + .019)], M['yellow'], .066, .062), pad, (0, .012, 0))
    parent(sphere('kneeroll', .046, M['white'], 1.2, .8, .8), pad, (0, .04, L + .02))
    shoe = P['shoe' + s] = rbox('shoe' + s, .072, .135, .045, M['white'], .45, -D['ANK'] + .012)
    parent(rbox('sole', .074, .138, .016, M['sole'], .45, -D['ANK']), shoe)
# head: face, hair, ears, eyes, helmet with peak, stripe and grille
head = P['head'] = sphere('head', HR * .92, M['skin'])
parent(sphere('hair', HR * .84, M['hair'], .92, .8, .7), head, (0, -HR * .32, -HR * .2))
for s in (1, -1):
    parent(sphere('ear', HR * .2, M['skin'], .55, 1, 1), head, (s * HR * .9, -HR * .05, -HR * .05))
    parent(sphere('eye', HR * .13, M['eye'], 1, .55, 1.2), head, (s * HR * .33, HR * .82, -HR * .02))
helm = parent(sphere('helmet', HR, M['navy'], 1.02, 1.04, .98), head, (0, -HR * .03, HR * .1))
for v in helm.data.vertices:                                 # open the face and the underside
    if v.co.z < -HR * .3 or (v.co.y > HR * .25 and v.co.z < HR * .32):
        v.co.z = max(v.co.z, -HR * .3) if v.co.y <= HR * .25 else HR * .32
parent(sphere('stripe', HR * 1.012, M['yellow'], .3, 1.045, .99), head, (0, -HR * .03, HR * .1))
parent(sphere('peak', HR * .62, M['navy'], 1.05, .55, .14), head, (0, HR * .78, HR * .38))
for z in (-.02, -.1, -.18):                                  # grille bars round the face
    bar = parent(lathe('bar', [(HR * .9, -.006), (HR * .93, 0), (HR * .93, .01), (HR * .9, .016)], M['steel'], 1, 1.08, 48), head, (0, HR * .1, HR * z / .16))
    bm = bmesh.new(); bm.from_mesh(bar.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < HR * .35], context='VERTS'); bm.to_mesh(bar.data); bm.free()
parent(capsule('gbar', .009, .009, HR * .6, M['steel']), head, (0, HR * 1.02, -HR * .66))
# bat: navy grip handle, willow blade with a rounded back
bat = P['bat'] = bpy.data.objects.new('bat', None); bpy.context.collection.objects.link(bat)
parent(capsule('handle', .019, .019, .175, M['grip']), bat, (0, 0, -.115))
blade = parent(rbox('blade', .092, .032, .29, M['willow'], .7, .07), bat)
parent(rbox('back', .05, .03, .25, M['willow'], .4, .085), bat, (0, -.014, 0))
for z in (.09, .1):
    parent(rbox('sticker', .094, .034, .006, M['yellow' if z < .095 else 'grip'], .7, z), bat)


def frame(o, z, y):
    z = z.normalized(); y = y - z * y.dot(z)
    y = y.normalized() if y.length > 1e-6 else z.orthogonal().normalized(); x = y.cross(z)
    return Matrix(((x.x, y.x, z.x, o.x), (x.y, y.y, z.y, o.y), (x.z, y.z, z.z, o.z), (0, 0, 0, 1)))


def pose(J):
    up = Vector((0, 0, 1))
    P['hips'].matrix_world = frame(J['pc'], J['sp'] - J['pc'], J['pf'])
    P['chest'].matrix_world = frame(J['sp'], J['nk'] - J['sp'], J['cf'])
    hc = J['nk'] + J['hu'].normalized() * HR * .98
    P['head'].matrix_world = frame(hc, J['hu'], J['hf'])
    for s in 'rl':
        sh, el, wr = J['sh' + s], J['el' + s], J['wr' + s]
        P['uarm' + s].matrix_world = frame(sh, el - sh, J['cf']); P['larm' + s].matrix_world = frame(el, wr - el, J['cf'])
        P['shoulder' + s].matrix_world = frame(sh, el - sh, J['cf'])
        gy = J['bn'] if 'bn' in J else J['cf']
        P['glove' + s].matrix_world = frame(wr, wr - el, gy)
        hj, kn, an = J['hj' + s], J['kn' + s], J['an' + s]
        P['uleg' + s].matrix_world = frame(hj, kn - hj, J['pf'])
        P['pad' + s].matrix_world = frame(an, kn - an, J['ff' + s])
        P['shoe' + s].matrix_world = frame(an, up, J['ff' + s])
    if 'bg' in J:
        P['bat'].hide_render = False; P['bat'].matrix_world = frame(J['bg'], J['bd'], J['bn'])
        for c in P['bat'].children: c.hide_render = False
    else:
        for c in P['bat'].children: c.hide_render = True


# ---------------------------------------------------------------- camera and lights (the game's projection: az 90 = facing the camera)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = CW / HPX; cam.data.clip_end = 100


def aim(az, el):
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))     # toward the camera
    right = Vector((-math.sin(a), math.cos(a), 0)); upv = d.cross(right) * -1          # screen up
    upv = Vector((-math.sin(e) * math.cos(a), -math.sin(e) * math.sin(a), math.cos(e)))
    c = upv * ((PY - CH / 2) / HPX) - right * ((PX - CW / 2) / HPX)                   # the root lands on the game's pivot
    cam.matrix_world = Matrix(((right.x, upv.x, d.x, c.x + d.x * 10), (right.y, upv.y, d.y, c.y + d.y * 10), (right.z, upv.z, d.z, c.z + d.z * 10), (0, 0, 0, 1)))
    for L, (da, de, en, size) in zip(lights, ((40, 35, 3.6, 3), (-60, 15, 1.2, 4), (180, 25, 2.6, 2))):   # key, fill, rim around the camera
        aa, ee = math.radians(az + da), math.radians(de + 10)
        p = Vector((math.cos(ee) * math.cos(aa), math.cos(ee) * math.sin(aa), math.sin(ee))) * 6
        L.location = p + Vector((0, 0, .5)); L.rotation_euler = (Vector((0, 0, .5)) - L.location).to_track_quat('-Z', 'Y').to_euler(); L.data.energy = en * 40


lights = []
for i in range(3):
    ld = bpy.data.lights.new('l%d' % i, 'AREA'); ld.size = 3; lo = bpy.data.objects.new('l%d' % i, ld); bpy.context.collection.objects.link(lo); lights.append(lo)


# ---------------------------------------------------------------- animation (as rig_export)
def key_hands(clip):
    base = dict(R.REST); base.update(clip.get('base', {})); out = []
    for kt, Pz in R.key_poses(clip['keys'], base):
        J, _ = R.joints(Pz, dim); pos = Vector(Pz['pos']); Ri = Matrix.Rotation(math.radians(-Pz['yaw']), 3, 'Z')
        out.append({t: tuple(Ri @ (J['wr' + t] - pos)) for t in 'rl'})
    return out


def pose_at(clip, t, hands):
    base = dict(R.REST); base.update(clip.get('base', {}))
    if 'fn' in clip:
        base.update(clip['fn'](t / clip['dur'] if clip['dur'] else 0)); return base
    return R.sample(clip['keys'], t, clip.get('loop', False), base, hands)


def clip_joints(name):
    clip = C.CLIPS['batter'][name]; dur = clip['dur']; n = max(1, int(round(dur * FPS)) + (0 if clip.get('loop') else 1))
    hands = key_hands(clip) if 'keys' in clip else None; prev = None; out = []
    if clip.get('loop') and n > 1:
        for i in range(n): prev, _ = R.joints(pose_at(clip, dur * i / n, hands), dim, prev=prev)
    for i in range(n):
        t = dur * i / (n if clip.get('loop') else max(1, n - 1)) if n > 1 else 0
        J, _ = R.joints(pose_at(clip, t, hands), dim, prev=prev); prev = J; out.append(J)
    return out


def render(path):
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)


import time
t0 = time.time(); count = 0
for job in JOBS:
    if job == 'turn':                                        # the figure turned round in the stance, for judging the look
        Js = clip_joints('wait'); pose(Js[0])
        for az in (90, 45, 0, -45, -90, -12, 152):
            aim(az, 8 if az != -12 else 21); render(os.path.join(OUT, 'turn_%d.png' % az)); count += 1
        continue
    name, _, which = job.partition(':'); Js = clip_joints(name)
    idx = range(len(Js)) if which in ('', 'all') else [int(x) for x in which.split(',')]
    aim(-12, 21)
    for i in idx:
        pose(Js[i]); render(os.path.join(OUT, '%s_%02d.png' % (name, i))); count += 1
print('rendered %d frames in %.1f s' % (count, time.time() - t0))
