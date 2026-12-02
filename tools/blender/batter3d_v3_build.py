"""Builds art/3d/Sixer_Storm_Batter_v3.blend from v2: the approved batter (same model and look) with
  - a new bat modelled to the pack's bat blueprint (art/blender_batsman_pack/prop_bat_pack: 0.580 m on the 1.250 m
    character = 0.464 of his height; handle 0.180 + blade 0.400 m, blade 0.107 m wide, 0.056 m spine, flat face,
    0.040 m spiral grip with a 0.048 m knob, a blue / yellow / blue band), replacing the old 26-face box
  - the hands fixed on its handle: top (left) hand and bottom (right) hand at set points on the grip, each glove turned
    to wrap the handle (IK to an oriented target, rotation included)

  powershell -File tools/blender/run.ps1 -Script tools/blender/batter3d_v3_build.py x
The bat's origin stays at the top of the handle, the handle runs down local -Z and the hitting face looks along local -Y
(as before), so the bake and the game read it the same way. BAT_LEN, GRIP_TOP and GRIP_BOT are the numbers they use.
"""
import bpy, bmesh, math
from mathutils import Vector, Matrix

SRC = r'C:\GAME_DEV\2D cricket game\art\3d\Sixer_Storm_Batter_v2.blend'
DST = r'C:\GAME_DEV\2D cricket game\art\3d\Sixer_Storm_Batter_v3.blend'
S = 1 / 1.25                                    # pack metres -> his height = 1
HANDLE, BLADE = .180 * S, .400 * S              # .144, .320
BAT_LEN = HANDLE + BLADE                        # .464
W, SPINE, EDGE = .107 * S, .056 * S, .030 * S   # blade width, thickest (spine at the sweet spot), edge thickness
R_GRIP, R_KNOB = .040 * S / 2, .048 * S / 2
GRIP_TOP, GRIP_BOT = .024, .104                 # where the hands hold (down from the top of the handle)

bpy.ops.wm.open_mainfile(filepath=SRC)
O = bpy.data.objects; M = bpy.data.materials
bat = O['bat']


def mat(name, rgb, rough=.5):
    m = M.get(name) or M.new(name)
    m.use_nodes = True; bs = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bs.inputs['Base Color'].default_value = (*rgb, 1); bs.inputs['Roughness'].default_value = rough
    m.diffuse_color = (*rgb, 1); return m


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


wood = M['bat_wood']; grip = M['bat_grip']
band_b = mat('bat_band', srgb('2F6BFF'), .45); band_y = mat('bat_band_y', srgb('FFD23F'), .45)
knob = grip

# ------------------------------------------------------------------ the bat mesh, ring by ring down the bat
bm = bmesh.new()
rings = []                                       # (z, [points]) top to bottom


def handle_ring(z, r, n=20, ridge=0.0):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        rr = r + ridge * max(0.0, math.sin(a * 1 + z * 2 * math.pi / .018)) ** 2      # the spiral grip wrap
        pts.append(Vector((rr * math.cos(a), rr * math.sin(a), z)))
    return pts


def blade_ring(z, w, spine, edge, n=12):
    """a blade section: flat face at -Y (the hitting face), rounded edges, a spine ridge behind (+Y)"""
    hw = w / 2; f = edge * .45                   # the face sits a little in front of the axis
    pts = []
    # the face, edge to edge (x from +hw to -hw at y = -f), with rounded corners
    for i in range(n + 1):
        x = hw - 2 * hw * i / n; k = abs(x) / hw
        y = -f + (edge * .28) * max(0, (k - .82) / .18) ** 2
        pts.append(Vector((x * (1 - .06 * max(0, (k - .82) / .18) ** 2), y, z)))
    # the back, from -hw to +hw: the edges, then up to the spine
    for i in range(1, n):
        x = -hw + 2 * hw * i / n; k = abs(x) / hw
        y = -f + edge + (spine - edge) * (math.cos(k * math.pi / 2) ** 1.4)
        pts.append(Vector((x, y, z)))
    return pts


# knob and handle (z 0 .. -HANDLE)
NH = 20
rings.append(handle_ring(0.0, R_KNOB * .55, NH))
rings.append(handle_ring(-.004, R_KNOB * .92, NH))
rings.append(handle_ring(-.010, R_KNOB, NH))
rings.append(handle_ring(-.017, R_GRIP * 1.02, NH))
z = -.022
while z > -HANDLE + .012:
    rings.append(handle_ring(z, R_GRIP, NH, ridge=.0016)); z -= .006
rings.append(handle_ring(-HANDLE + .006, R_GRIP * 1.04, NH))
hand_n = len(rings)
# the shoulders: the handle splays into the blade
NB = 2 * 12
shoulder = []
for j, t in enumerate((.0, .25, .5, .75, 1.0)):
    zz = -HANDLE - .028 * t
    s = .5 - .5 * math.cos(math.pi * t)
    w = R_GRIP * 2.2 + (W - R_GRIP * 2.2) * s ** .8
    shoulder.append(blade_ring(zz, w, R_GRIP * 1.9 + (SPINE * .78 - R_GRIP * 1.9) * s, R_GRIP * 1.6 + (EDGE - R_GRIP * 1.6) * s))
# the blade: the spine rises to its thickest at the sweet spot (lower third) and thins to the toe
blade = []
NZ = 22
Z0, Z1 = -HANDLE - .028, -BAT_LEN + .012
BAND = Z0 - .16 * (Z0 - Z1)                     # the band: three .009 strips (blue, yellow, blue), a third of the way down
BANDZ = [BAND - .009 * k for k in range(4)]
zs = sorted({round(Z0 + (Z1 - Z0) * j / NZ, 5) for j in range(NZ + 1)} | {round(z + d, 5) for z in BANDZ for d in (.0006, -.0006)}, reverse=True)
for zz in zs:
    t = (zz - Z0) / (Z1 - Z0)
    hump = math.exp(-((t - .68) / .30) ** 2)
    sp = SPINE * (.72 + .28 * hump) * (1 - .35 * max(0, (t - .9) / .1))
    blade.append(blade_ring(zz, W, sp, EDGE * (1 - .15 * t)))
# the toe: rounded off over the last .012
for j, t in enumerate((.35, .7, 1.0)):
    zz = -BAT_LEN + .012 * (1 - t) - .0
    k = 1 - .08 * t * t
    blade.append([Vector((p.x * k, p.y * (1 - .25 * t), zz)) for p in blade_ring(zz, W, SPINE * .62, EDGE * .85)])


def resample(pts, n):
    """a ring as n points evenly spaced around it (so rings of different shapes can be bridged)"""
    L = [0.0]
    for i in range(len(pts)): L.append(L[-1] + (pts[(i + 1) % len(pts)] - pts[i]).length)
    out = []; tot = L[-1]
    for k in range(n):
        d = tot * k / n; i = max(0, min(len(pts) - 1, next(j for j in range(len(L) - 1) if L[j + 1] >= d)))
        u = (d - L[i]) / max(1e-9, L[i + 1] - L[i]); out.append(pts[i].lerp(pts[(i + 1) % len(pts)], u))
    return out


N = 32
allr = [resample(r, N) for r in rings] + [resample(r, N) for r in shoulder] + [resample(r, N) for r in blade]
# start every ring at the same angle so the bridges do not twist
def align(r):
    a0 = min(range(N), key=lambda i: math.atan2(r[i].y, r[i].x) % (2 * math.pi))
    return r[a0:] + r[:a0]
allr = [align(r) for r in allr]
V = [[bm.verts.new(p) for p in r] for r in allr]
faces_z = []
for a, b in zip(V, V[1:]):
    for i in range(N):
        f = bm.faces.new((a[i], a[(i + 1) % N], b[(i + 1) % N], b[i])); faces_z.append(f)
top = bm.faces.new(list(reversed(V[0]))); bot = bm.faces.new(V[-1])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
me = bpy.data.meshes.new('bat_v3'); bm.to_mesh(me); bm.free()
me.materials.append(wood); me.materials.append(grip); me.materials.append(band_b); me.materials.append(band_y)
for p in me.polygons:
    zc = p.center.z
    if zc > -HANDLE - .002: p.material_index = 1
    elif BANDZ[3] < zc <= BANDZ[0]: p.material_index = 3 if BANDZ[2] < zc <= BANDZ[1] else 2
    else: p.material_index = 0
    p.use_smooth = True
old = bat.data; bat.data = me; bpy.data.meshes.remove(old)
for m in list(bat.modifiers): bat.modifiers.remove(m)
wn = bat.modifiers.new('wn', 'WEIGHTED_NORMAL'); wn.keep_sharp = True
print('bat', [round(v, 3) for v in bat.dimensions], 'verts', len(me.vertices))

# ------------------------------------------------------------------ the hands on the handle
# each glove's IK target sits on the handle axis at its grip point; rotation included, so the palm wraps the handle
# (the hand bone runs down the handle, its knuckles toward the hitting face's edge, as a batter holds it)
rig = O['hero_rig']
for side, zz in (('l', -GRIP_TOP), ('r', -GRIP_BOT)):
    e = O['ik_hand_' + side]; e.location = (0, 0, zz)
    c = rig.pose.bones['hand_' + side].constraints[0]
    c.use_tail = True; c.use_stretch = False
    for b in ('uarm_', 'larm_', 'hand_'):
        rig.pose.bones[b + side].ik_stretch = 0
bpy.context.scene['bat_len'] = BAT_LEN; bpy.context.scene['grip'] = [GRIP_TOP, GRIP_BOT]

# ------------------------------------------------------------------ no hidden layers to poke through
# Where one part is worn over another (the glove over the forearm, the pad over the trouser leg, the collar over the
# neck), the covered part is cut away a little inside the cover, as game models do: then a bent wrist, knee or a
# turned head cannot push it out through the cover. (Rest heights, his height = 1.)
CUT = {'arm_l': .386, 'arm_r': .386,          # gloves' cuffs reach up to .401
       'leg_l': .250, 'leg_r': .250,          # pads reach up to .274
       'neck': .575}                          # the collar reaches up to .592
for name, zcut in CUT.items():
    ob = O[name]; bm2 = bmesh.new(); bm2.from_mesh(ob.data)
    inv_rest = ob.matrix_world                                  # rest pose: the mesh as modelled
    doomed = [v for v in bm2.verts if (rig.matrix_world.inverted() @ (ob.matrix_world @ v.co)).z < zcut]
    n0 = len(bm2.verts); bmesh.ops.delete(bm2, geom=doomed, context='VERTS')
    # close the cut with a cap so the open end never shows from inside the cover
    edges = [e for e in bm2.edges if e.is_boundary]
    if edges:
        try: bmesh.ops.holes_fill(bm2, edges=edges, sides=0)
        except Exception: pass
    bm2.to_mesh(ob.data); bm2.free()
    print('cut', name, 'below %.3f:' % zcut, n0, '->', len(ob.data.vertices), 'verts')

# ------------------------------------------------------------------ elbows and knees bend toward their pole targets
# (v2's pole angles were off by up to 90 degrees: elbows rose into the helmet, knees turned in and the pads crossed).
# Each IK chain's pole angle is found by trying them all over a few test poses and keeping the one that points the
# elbow / knee straight at its pole.
sc = bpy.context.scene
# the bat and the IK controls are posed in the rig's own space: no hidden parent offsets (v2's bat sat ~3 cm off)
for n in ('bat', 'ik_foot_l', 'ik_foot_r', 'pole_knee_l', 'pole_knee_r', 'pole_elbow_l', 'pole_elbow_r'):
    ob = O[n]; off = (ob.matrix_parent_inverse.to_translation().length, ob.matrix_parent_inverse.to_euler())
    if (ob.matrix_parent_inverse - Matrix.Identity(4)).to_3x3().median_scale if False else True:
        print('parent inverse', n, 'offset %.3f' % off[0], tuple(round(math.degrees(a), 1) for a in off[1]))
    ob.matrix_parent_inverse = Matrix.Identity(4)
for ob in [bat] + [O[n] for n in ('ik_foot_l', 'ik_foot_r', 'pole_knee_l', 'pole_knee_r', 'pole_elbow_l', 'pole_elbow_r')] + [rig]:
    ob.animation_data_clear()
for b in rig.pose.bones: b.location = (0, 0, 0); b.rotation_euler = (0, 0, 0); b.rotation_quaternion = (1, 0, 0, 0)


def place_bat(top, d):
    d = Vector(d).normalized(); z = -d; y = Vector((1, 0, 0)); y = (y - z * y.dot(z)).normalized(); x = y.cross(z)
    M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = Vector(top); bat.matrix_basis = M


def bend_error(chain, pole):
    """the angle between where the middle joint points and where the pole is, both seen from the limb's line"""
    a = rig.pose.bones[chain[0]].head; m = rig.pose.bones[chain[0]].tail; e = rig.pose.bones[chain[1]].tail
    ax = (e - a).normalized(); p = pole - a
    u = (m - a) - ax * (m - a).dot(ax); v = p - ax * p.dot(ax)
    if u.length < 1e-5 or v.length < 1e-5: return 0
    return u.angle(v)


TESTS_ARM = [((.0, .19, .46), (.1, .05, -1), {'l': (-.5, .25, .2), 'r': (.5, .15, .2)}),
             ((.1, .17, .52), (.5, .2, .8), {'l': (-.4, .4, .3), 'r': (.5, .0, .2)}),
             ((-.12, .2, .42), (-.1, .05, -1), {'l': (-.6, .2, .3), 'r': (.4, .3, .1)})]
TESTS_LEG = [({'l': (-.14, 0, .053), 'r': (.12, 0, .053)}, {'l': (-.5, .5, .25), 'r': (.5, .5, .25)}),
             ({'l': (-.25, .03, .053), 'r': (.12, 0, .053)}, {'l': (-.6, .5, .25), 'r': (.4, .5, .25)})]
rig.pose.bones['hips'].location = (0, -.03, -.03)
for side in 'lr':
    for kind in ('arm', 'leg'):
        bone = ('hand_' if kind == 'arm' else 'shin_') + side
        c = rig.pose.bones[bone].constraints[0]
        chain = ('uarm_' + side, 'larm_' + side) if kind == 'arm' else ('uleg_' + side, 'shin_' + side)
        best = None
        for deg in range(-180, 180, 3):
            c.pole_angle = math.radians(deg); err = 0
            tests = TESTS_ARM if kind == 'arm' else TESTS_LEG
            for T in tests:
                if kind == 'arm':
                    place_bat(T[0], T[1]); pole = O['pole_elbow_' + side]; pole.location = T[2][side]
                else:
                    O['ik_foot_' + side].location = T[0][side]; pole = O['pole_knee_' + side]; pole.location = T[1][side]
                bpy.context.view_layer.update()
                err += bend_error(chain, pole.matrix_world.copy() and (rig.matrix_world.inverted() @ pole.matrix_world.translation))
            if best is None or err < best[1]: best = (deg, err)
        c.pole_angle = math.radians(best[0])
        print('pole angle', bone, best[0], 'mean error %.1f deg' % math.degrees(best[1] / (len(TESTS_ARM) if kind == 'arm' else len(TESTS_LEG))))
rig.pose.bones['hips'].location = (0, 0, 0)
bpy.ops.wm.save_as_mainfile(filepath=DST)
print('saved', DST)
