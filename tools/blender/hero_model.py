"""The hero, modelled by hand in Blender after the turnaround art (art/generated/characters/hero_sheet.png).

  powershell -File tools/blender/run.ps1 -Script tools/blender/hero_model.py <out dir> <bake.json with the rest joints>

Every size here is measured off the art's front and side views, in art pixels (his height is 644 of them), in his own
frame: x his right, y forward, z up from his soles. The joints are the animation skeleton's (rig.js dims), so the
model fits the game's animations exactly. Colours are sampled from the art.

Parts are built as smooth lofted shapes (superellipse sections) and tubes along the bones; each vertex carries a
material slot (the game colours these, so team kits, skin tones and hair colours stay recolourable) and the bone it
follows. Writes <out>/hero_model.blend (one object per part) for the rigging step.
"""
import sys, os, math, json
import bpy, bmesh
from mathutils import Vector, Matrix

OUT = sys.argv[1]; JSON = sys.argv[2]
PX = 644.0
J = {k: Vector(v) * PX for k, v in json.load(open(JSON))['joints'].items()}      # joints in art pixels
SLOTS = {   # name: sRGB from the art
    'kit': (40, 100, 220), 'acc': (236, 204, 52), 'navy': (30, 46, 118), 'skin': (248, 198, 168), 'white': (246, 246, 248),
    'steel': (110, 114, 126), 'hair': (32, 24, 20), 'iris': (104, 54, 26), 'pupil': (24, 12, 8), 'shine': (255, 255, 255),
    'lip': (172, 74, 58), 'grey': (96, 106, 132), 'brow': (52, 32, 22), 'sole': (232, 190, 24), 'pad': (244, 244, 247)}
SLOT_NAMES = list(SLOTS)

bpy.ops.wm.read_factory_settings(use_empty=True)
for n, c in SLOTS.items():
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = tuple((v / 255) ** 2.2 for v in c) + (1,)
    b.inputs['Roughness'].default_value = {'navy': .28, 'steel': .3, 'shine': .2, 'iris': .15, 'pupil': .15, 'grey': .35, 'acc': .4}.get(n, .55)
    if n in ('steel', 'grey'):
        b.inputs['Metallic'].default_value = .6

PARTS = []


def make(name, verts, faces, slots, bone, smooth=True):
    """an object from px verts, faces and a slot per face; bone: the bone it follows (or 'skin' = weighted later)"""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.update()   # outward
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    used = sorted(set(slots)); idx = {s: i for i, s in enumerate(used)}
    for s in used:
        me.materials.append(bpy.data.materials[s])
    for p, s in zip(me.polygons, slots):
        p.material_index = idx[s]; p.use_smooth = smooth
    ob['bone'] = bone; PARTS.append(ob)
    return ob


def sring(c, a, b, n, segs, z=None, frame=None, phase=0.0):
    """superellipse ring: centre c, half-sizes a (x) b (y), exponent n; in the xy plane at height z, or in a frame (X, Y)"""
    pts = []
    for k in range(segs):
        t = TAU * k / segs + phase; ct, st = math.cos(t), math.sin(t)
        x = a * math.copysign(abs(ct) ** (2 / n), ct); y = b * math.copysign(abs(st) ** (2 / n), st)
        if frame:
            X, Y = frame; pts.append(c + X * x + Y * y)
        else:
            pts.append(Vector((c[0] + x, c[1] + y, z)))
    return pts


TAU = math.tau


def loft(rings, cap0=True, cap1=True):
    """faces joining rings of equal size (quads), with fans to close the ends"""
    segs = len(rings[0]); verts = [p for r in rings for p in r]; faces = []
    for j in range(len(rings) - 1):
        for k in range(segs):
            a, b = j * segs + k, j * segs + (k + 1) % segs
            faces.append((a, b, b + segs, a + segs))
    if cap0:
        c = len(verts); verts.append(sum(rings[0], Vector()) / segs)
        faces += [(c, (k + 1) % segs, k) for k in range(segs)]
    if cap1:
        c = len(verts); verts.append(sum(rings[-1], Vector()) / segs); o = (len(rings) - 1) * segs
        faces += [(c, o + k, o + (k + 1) % segs) for k in range(segs)]
    return verts, faces


def orient(rings_faces_up):
    return rings_faces_up


def tube(path, prof, segs=20, n=2.0, up=Vector((0, 1, 0)), steps=None):
    """a tube along a polyline. prof(s) -> (half-size across, half-size along up, slot) at arc length s (0..1)"""
    pts = [Vector(p) for p in path]; L = [0.0]
    for a, b in zip(pts, pts[1:]):
        L.append(L[-1] + (b - a).length)
    tot = L[-1]; steps = steps or max(8, int(tot / 3)); rings = []; slots_by_ring = []
    for i in range(steps + 1):
        s = tot * i / steps; j = max(0, min(len(pts) - 2, next((q for q in range(len(pts) - 1) if L[q + 1] >= s), len(pts) - 2)))
        u = (s - L[j]) / max(1e-9, L[j + 1] - L[j]); c = pts[j].lerp(pts[j + 1], u)
        d0 = (pts[j + 1] - pts[j]).normalized()
        if 0 < j and u < .25:                                   # ease the direction round corners
            dp = (pts[j] - pts[j - 1]).normalized(); d0 = dp.lerp(d0, .5 + 2 * u).normalized()
        Y = up - d0 * up.dot(d0)
        if Y.length < 1e-3:
            Y = Vector((1, 0, 0)) - d0 * d0.x
        Y.normalize(); X = Y.cross(d0)
        a, b, sl = prof(s / tot); rings.append(sring(c, a, b, n, segs, frame=(X, Y))); slots_by_ring.append(sl)
    verts, faces = loft(rings)
    slots = [slots_by_ring[min(j + 1, len(rings) - 1) if True else j] for j in range(len(rings) - 1) for _ in range(segs)]
    slots += [slots_by_ring[0]] * segs + [slots_by_ring[-1]] * segs
    return verts, faces, slots


def ellipsoid(c, r, segs=32, rings=20, f=None):
    """ellipsoid c, radii r; f(p, unit) may move each point (shape the sphere)"""
    rs = []
    for j in range(1, rings):
        th = math.pi * j / rings; z = -math.cos(th); rr = math.sin(th); ring = []
        for k in range(segs):
            ph = TAU * k / segs; u = Vector((rr * math.cos(ph), rr * math.sin(ph), z))
            p = Vector((c[0] + u.x * r[0], c[1] + u.y * r[1], c[2] + u.z * r[2]))
            ring.append(f(p, u) if f else p)
        rs.append(ring)
    verts, faces = loft(rs)
    verts[-2] = Vector((c[0], c[1], c[2] - r[2])); verts[-1] = Vector((c[0], c[1], c[2] + r[2]))
    if f:
        verts[-2] = f(verts[-2], Vector((0, 0, -1))); verts[-1] = f(verts[-1], Vector((0, 0, 1)))
    return verts, faces


def capsule_path(path, r, segs=10, slot='brow', rz=None):
    v, f, s = tube(path, lambda t: (r * (1 - .35 * abs(2 * t - 1) ** 3), (rz or r) * (1 - .35 * abs(2 * t - 1) ** 3), slot), segs=segs, steps=max(6, len(path) * 4))
    return v, f, s


# ------------------------------------------------------------------ head: skull and face
HC, HR = Vector((0, 2, 478)), (96, 100, 100)
def head_shape(p, u):
    s = max(0.0, (HC.z - p.z) / HR[2])                         # towards the chin the face narrows
    k = 1 - .3 * s ** 1.5
    return Vector((HC.x + (p.x - HC.x) * k, HC.y + (p.y - HC.y) * (1 - .12 * s ** 3), p.z))
hv, hf = ellipsoid(HC, HR, 40, 28, head_shape)
def head_slot(fc):
    if fc.y < -22 and fc.z > 398 or (abs(fc.x) > 86 and -24 < fc.y < 6 and 462 < fc.z < 515):   # hair below the helmet, a short sideburn
        return 'hair'
    return 'skin'
cent = [sum((hv[i] for i in f), Vector()) / len(f) for f in hf]
make('head', hv, hf, ['skin'] * len(hf), 'head')


def on_head(x, z, lift=0.0):
    """point on the front of the face at (x, z), lifted along the surface normal"""
    s = max(0.0, (HC.z - z) / HR[2]); kx = 1 - .3 * s ** 1.5; ky = 1 - .12 * s ** 3
    rx, ry = HR[0] * kx, HR[1] * ky
    q = 1 - (x / rx) ** 2 - ((z - HC.z) / HR[2]) ** 2
    y = HC.y + ry * math.sqrt(max(0.0, q))
    n = Vector((x / rx ** 2, (y - HC.y) / ry ** 2, (z - HC.z) / HR[2] ** 2)).normalized()
    return Vector((x, y, z)) + n * lift, n


# eyes: big glossy brown eyes with a white highlight (art: centres at x 43, z 483; 34 wide, 38 tall)
for sd in (1, -1):
    p, n = on_head(sd * 43, 483, -3)
    X = Vector((0, 0, 1)).cross(n).normalized(); Y = n.cross(X)
    M = Matrix((X, Y, n)).transposed()
    def place(c, r, slot, nm, segs=24):
        v, f = ellipsoid(Vector((0, 0, 0)), r, segs, 14)
        return [M @ q + c for q in v], f, [slot] * len(f)
    parts = [place(p, (19, 21.5, 7.5), 'white', 'sclera'), place(p + n * 6.6, (15.5, 17, 2.4), 'iris', 'iris'),
             place(p + n * 8.0, (7.5, 8.2, 1.3), 'pupil', 'pupil'),
             place(p + n * 9.1 + X * -5.5 + Y * 6, (5, 5.6, .9), 'shine', 'shine'),
             place(p + n * 9.1 + X * 5.5 + Y * -6.5, (2.2, 2.4, .6), 'shine', 'shine2')]
    V, Fc, S = [], [], []
    for v, f, s in parts:
        o = len(V); V += v; Fc += [tuple(i + o for i in ff) for ff in f]; S += s
    make('eye_' + ('r' if sd > 0 else 'l'), V, Fc, S, 'head')
    # upper lash line and brow
    lash = [on_head(sd * (43 + 20 * math.cos(a)), 483 + 21 * math.sin(a) + 1, 4.8)[0] for a in [math.radians(d) for d in range(12, 172, 12)]]
    lash.insert(0, on_head(sd * 66, 489, 3.5)[0])                 # a little flick at the outer corner
    v, f, s = capsule_path(lash, 3.0, slot='brow'); make('lash_' + ('r' if sd > 0 else 'l'), v, f, s, 'head')
    brow = [on_head(sd * x, z, 3.5)[0] for x, z in ((15, 505), (27, 511), (41, 516), (55, 517), (67, 512))]
    v, f, s = capsule_path(brow, 6.2, slot='brow', rz=3.4); make('brow_' + ('r' if sd > 0 else 'l'), v, f, s, 'head')
# nose and smile
p, n = on_head(0, 452, -2)
v, f = ellipsoid(p, (8, 7.5, 7), 16, 10); make('nose', v, f, ['skin'] * len(f), 'head')
smile = [on_head(x, 428 + .012 * x * x, 1.2)[0] for x in range(-21, 22, 6)]
v, f, s = capsule_path(smile, 2.1, slot='lip'); make('mouth', v, f, s, 'head')
hv2, hf2 = ellipsoid(HC + Vector((0, -2, 2)), (HR[0] + 4, HR[1] + 5, HR[2] + 3), 40, 28, head_shape)
me = bpy.data.meshes.new('hair_tmp'); me.from_pydata([tuple(v) for v in hv2], [], hf2); bm = bmesh.new(); bm.from_mesh(me)
g = bm.verts[:] + bm.edges[:] + bm.faces[:]
r = bmesh.ops.bisect_plane(bm, geom=g, plane_co=(0, -16, 478), plane_no=(0, .97, .25), clear_outer=True)
g = bm.verts[:] + bm.edges[:] + bm.faces[:]
bmesh.ops.bisect_plane(bm, geom=g, plane_co=(0, 0, 409), plane_no=(0, 0, -1), clear_outer=True)
for v in bm.verts:                                              # a soft wavy edge at the nape
    if v.co.z < 414:
        v.co.z += 5 * math.sin(v.co.x * .11) ** 2
bm.to_mesh(me); bm.free()
make('hair', [v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons], ['hair'] * len(me.polygons), 'head')
bpy.data.meshes.remove(me)
for sd in (1, -1):                                              # sideburns, in front of the ears
    p0, n0 = on_head(sd * 88, 482, 1.0)
    v, f = ellipsoid(Vector((sd * 88, -6, 483)), (6, 9, 26), 14, 10); make('sideburn_' + ('r' if sd > 0 else 'l'), v, f, ['hair'] * len(f), 'head')
for sd in (1, -1):                                              # ears (art side view: behind the cheek, below the helmet's bracket)
    v, f = ellipsoid(Vector((sd * 94, -18, 456)), (7, 13, 17), 16, 10); make('ear_' + ('r' if sd > 0 else 'l'), v, f, ['skin'] * len(f), 'head')

# ------------------------------------------------------------------ helmet: shell, stripe, peak, brackets, grille
#   (front view half-widths and side view half-depths of the dome, every 10 rows from its top)
DOME = [(641, 18, 22, 0), (631, 47, 55.5, -.5), (621, 65, 71, 1), (611, 76.5, 82.5, .5), (601, 85, 93, -1), (591, 91, 100, -.5),
        (581, 95.5, 105, -2), (571, 99, 109.5, -2.5), (561, 102, 113, -2), (551, 104, 115.5, -2.5), (541, 106, 118.5, -2.5),
        (531, 107, 120, -2.5), (521, 108, 121, -2.5), (501, 108, 121, -3), (481, 107, 120, -3), (466, 105, 118, -3)]
def dome_at(z):
    for (z0, a0, b0, c0), (z1, a1, b1, c1) in zip(DOME, DOME[1:]):
        if z1 <= z <= z0:
            u = (z0 - z) / (z0 - z1); return a0 + (a1 - a0) * u, b0 + (b1 - b0) * u, c0 + (c1 - c0) * u
    return DOME[-1][1:] if z < DOME[-1][0] else DOME[0][1:]
NH = 2.6
def rim_z(x, y):                                                # the shell's lower edge: above the face in front, down over the temples and the back of the head
    front = 535
    return front if y > -28 else front - (min(1.0, (-28 - y) / 62)) ** 1.2 * (front - 466)
zs = [641 - i * 5 for i in range(int((641 - 461) / 5) + 1)]
rings = [sring(Vector((0, dome_at(z)[2], 0)), dome_at(z)[0], dome_at(z)[1], NH, 64, z=z, phase=math.pi / 2) for z in zs]
sv, sf = loft(rings, cap0=True, cap1=False)
for i, v in enumerate(sv):                                      # below the rim: slide up onto it (the face opening and the edge)
    rz = rim_z(v.x, v.y)
    if v.z < rz:
        a, b, c = dome_at(rz); k = math.hypot(v.x / dome_at(v.z)[0], (v.y - dome_at(v.z)[2]) / dome_at(v.z)[1]) or 1
        sv[i] = Vector((v.x * a / dome_at(v.z)[0], c + (v.y - dome_at(v.z)[2]) * b / dome_at(v.z)[1], rz))
keep = [f for f in sf if len(set(round(sv[i].z, 2) for i in f) | {0}) > 0 and (max(sv[i].z for i in f) - min(sv[i].z for i in f) > .3 or len(f) == 3)]
shell = make('helmet', sv, keep, ['navy'] * len(keep), 'head')
bm = bmesh.new(); bm.from_mesh(shell.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.4); bm.to_mesh(shell.data); bm.free()
sol = shell.modifiers.new('thick', 'SOLIDIFY'); sol.thickness = 6; sol.offset = -1; sol.use_rim = True
bpy.context.view_layer.objects.active = shell; shell.select_set(True); bpy.ops.object.modifier_apply(modifier='thick'); shell.select_set(False)
def dome_pt(x, z, side=1, lift=0.0):
    a, b, c = dome_at(z); q = max(0.0, 1 - abs(x / a) ** NH)
    return Vector((x, c + side * b * q ** (1 / NH), z)), Vector((x / a ** 2, side * (b * q ** (1 / NH)) / b ** 2, 0)).normalized()
# yellow stripe from above the peak, over the top, to just past the crown (35 px wide in the front view)
st_rows = []
for z in [536 + i * 4 for i in range(int((640 - 536) / 4))]:
    st_rows.append([dome_pt(x, z, 1)[0] + Vector((0, 1.6, 0)) for x in (-17.5, -8.75, 0, 8.75, 17.5)])
top = Vector((0, 0, 643.5)); st_rows.append([Vector((x, 0, 643.6)) for x in (-17.5, -8.75, 0, 8.75, 17.5)])
for k, z in enumerate([637, 632, 626, 620]):                     # just past the crown it narrows to a rounded end
    w = (1 - k / 4) ** .7
    st_rows.append([dome_pt(x * w, z, -1)[0] + Vector((0, -1.6, 0)) for x in (-17.5, -8.75, 0, 8.75, 17.5)])
for r in st_rows:                                              # lift off the shell along the outward direction
    for i, p in enumerate(r):
        a, b, c = dome_at(min(p.z, 641)); d = Vector((p.x / a, (p.y - c) / b, max(0.0, (p.z - 560) / 90))).normalized(); r[i] = p + d * 1.5
V = [p for r in st_rows for p in r]; Fs = [(j * 5 + k, j * 5 + k + 1, (j + 1) * 5 + k + 1, (j + 1) * 5 + k) for j in range(len(st_rows) - 1) for k in range(4)]
stripe = make('stripe', V, Fs, ['acc'] * len(Fs), 'head')
sol = stripe.modifiers.new('thick', 'SOLIDIFY'); sol.thickness = 1.6; bpy.context.view_layer.objects.active = stripe; stripe.select_set(True); bpy.ops.object.modifier_apply(modifier='thick'); stripe.select_set(False)
# the peak: a curved visor along the front rim, 35 px out at the middle (side view: its tip is 151 px forward)
pk = []
for i in range(25):
    ang = math.radians(-62 + 124 * i / 24); ca, sa = math.cos(ang), math.sin(ang)
    a, b, c = dome_at(535); base = Vector((a * sa * 1.0, c + b * ca, 537))
    out = 40 * ca ** 1.5 + 4; tip = base + Vector((sa, ca, 0)) * out + Vector((0, 0, -5 * ca))
    pk.append((base, tip))
V = []; Fs = []
for base, tip in pk:
    V += [base + Vector((0, 0, 3.5)), tip + Vector((0, 0, 2.5)), tip - Vector((0, 0, 2.5)), base - Vector((0, 0, 3.5))]
for i in range(len(pk) - 1):
    for k in range(4):
        a, b = i * 4 + k, i * 4 + (k + 1) % 4; Fs.append((a, b, b + 4, a + 4))
Fs += [(0, 3, 2, 1), ((len(pk) - 1) * 4, (len(pk) - 1) * 4 + 1, (len(pk) - 1) * 4 + 2, (len(pk) - 1) * 4 + 3)]
make('peak', V, Fs, ['navy'] * len(Fs), 'head')
for sd in (1, -1):                                              # the grille's bracket plates and bolts on each side
    a, b, c = dome_at(531); cx = sd * (a + 3)
    v, f = ellipsoid(Vector((cx, -25, 531)), (4, 48, 9), 24, 10); make('bracket_' + ('r' if sd > 0 else 'l'), v, f, ['grey'] * len(f), 'head')
    for y in (-58, 4):
        v, f = ellipsoid(Vector((cx + sd * 3, y, 531)), (3, 6.5, 6.5), 14, 8); make('bolt_%s_%d' % ('r' if sd > 0 else 'l', y), v, f, ['navy'] * len(f), 'head')
v, f = ellipsoid(Vector((0, 0, 642)), (9, 9, 4), 16, 8); make('button', v, f, ['navy'] * len(f), 'head')
# the grille (art: bars across at rows 264, 298, 330; uprights at x 0 and +-36; front 130 px forward, the lowest slants back)
def ubar(z, yf, zs_=0.0):
    pts = []
    for i in range(29):
        t = -1 + 2 * i / 28; x = 100 * math.sin(t * math.pi / 2); y = -8 + (yf + 8) * math.cos(t * math.pi / 2) ** .75
        pts.append(Vector((x, y, z - zs_ * (1 - abs(t)) ** 2)))
    return pts
bars = [ubar(454, 129), ubar(419, 127), ubar(388, 98, 6)]
V, Fs, S = [], [], []
def addtube(path, r):
    v, f, s = tube(path, lambda t: (r, r, 'steel'), segs=8, steps=max(8, len(path) * 2), up=Vector((0, 0, 1)) if abs(path[-1].z - path[0].z) < 20 else Vector((0, 1, 0))); o = len(V)
    V.extend(v); Fs.extend(tuple(i + o for i in ff) for ff in f); S.extend(s)
for bar in bars:
    addtube(bar, 2.4)
for x in (0, 36, -36):                                          # uprights, on the bars
    pts = []
    for bar in bars:
        q = min(bar, key=lambda p: abs(p.x - x) + (0 if p.y > 0 else 999)); pts.append(Vector((x, q.y, q.z)))
    addtube(pts, 2.4)
for sd in (1, -1):                                              # from the bracket down to the bars
    addtube([Vector((sd * 109, -12, 528)), Vector((sd * 104, -10, 490)), Vector((sd * 100, -8, 454))], 2.6)
make('grille', V, Fs, S, 'head')

# ------------------------------------------------------------------ neck, collar, shirt, trousers
v, f = ellipsoid(Vector((0, 4, 385)), (27, 24, 26), 20, 12); make('neck', v, f, ['skin'] * len(f), 'head')
TORSO = [(384, 30, 25, 6), (374, 48, 38, 8), (362, 60, 45, 9), (348, 66, 49, 9), (330, 66, 51, 9), (305, 62, 51, 9), (280, 61, 51, 9),
         (255, 63, 51, 8), (240, 65.5, 52, 8), (236, 67, 53.5, 8), (232, 66, 51, 8), (215, 67, 49, 6), (200, 66, 47, 5), (186, 62, 44, 5)]
rings = [sring(Vector((0, yc, 0)), a, b, 2.3, 72, z=z, phase=math.pi / 2) for z, a, b, yc in TORSO]
tv, tf = loft(rings)
def torso_slot(fc):
    a = abs(fc.x) / 66.0; side = abs(fc.y - 9) < 20
    if fc.z > 236 and fc.z < 336 and a > .86 and side:          # the shirt's yellow side panel
        return 'acc'
    if fc.z <= 232 and a > .9 and side:                         # the trousers' side stripe
        return 'acc'
    return 'kit'
cent = [sum((tv[i] for i in f), Vector()) / len(f) for f in tf]
make('torso', tv, tf, [torso_slot(c) for c in cent], 'skin')
# polo collar: a band round the neck, open at the front, with two points
cv_ = []
for i in range(27):
    t = math.radians(28 + 304 * i / 26); cv_.append(Vector((34 * math.sin(t), 8 + 29 * math.cos(t) * -1, 372 + 3 * math.cos(t))))
cv_ = [Vector((p.x, -p.y + 16, p.z)) for p in cv_]
v, f, s = tube(cv_, lambda t: (4.5, 7, 'acc'), segs=10, up=Vector((0, 0, 1))); V, Fs, S = list(v), list(f), list(s)
for sd in (1, -1):
    tri = [Vector((sd * 6, 38, 375)), Vector((sd * 30, 30, 371)), Vector((sd * 13, 44, 352))]
    o = len(V); V += tri + [p + Vector((0, -2.5, 0)) for p in tri]; Fs += [(o, o + 1, o + 2), (o + 5, o + 4, o + 3), (o, o + 3, o + 4, o + 1), (o + 1, o + 4, o + 5, o + 2), (o + 2, o + 5, o + 3, o)]; S += ['acc'] * 5
make('collar', V, Fs, S, 'chest')
# the 7 on his back (art back view: left of centre, rows 365-440)
def back_pt(x, z):
    for (z0, a0, b0, c0), (z1, a1, b1, c1) in zip(TORSO, TORSO[1:]):
        if z1 <= z <= z0:
            u = (z0 - z) / (z0 - z1); a, b, c = a0 + (a1 - a0) * u, b0 + (b1 - b0) * u, c0 + (c1 - c0) * u; break
    q = max(0.0, 1 - abs(x / a) ** 2.3); return Vector((x, c - b * q ** (1 / 2.3) - 1.8, z))
seven = [[back_pt(x, 352) for x in (-53, -40, -27, -14, -2)], [back_pt(x, z) for x, z in ((-2, 352), (-10, 330), (-18, 306), (-26, 284), (-32, 270))]]
V, Fs, S = [], [], []
for path in seven:
    v, f, s = tube(path, lambda t: (7.4, 1.8, 'acc'), segs=8)
    o = len(V); V += v; Fs += [tuple(i + o for i in ff) for ff in f]; S += s
make('seven', V, Fs, S, 'chest')

# ------------------------------------------------------------------ arms and gloves
for sd, s_ in ((1, 'r'), (-1, 'l')):
    S0, E, W, Pm = J['sh' + s_], J['el' + s_], J['wr' + s_], J['palm' + s_]
    path = [S0 + Vector((-sd * 12, 0, 6)), S0, E, W]
    tot = (S0 - path[0]).length + (E - S0).length + (W - E).length
    zsl = 306.0; zband = (244, 258)
    def prof(t, path=path, tot=tot):
        # position along the arm -> point height (for sleeve / band ends measured in the art)
        s = t * tot; L0 = (path[1] - path[0]).length; L1 = (path[2] - path[1]).length
        if s < L0:
            p = path[0].lerp(path[1], s / L0)
        elif s < L0 + L1:
            p = path[1].lerp(path[2], (s - L0) / L1)
        else:
            p = path[2].lerp(path[3], min(1.0, (s - L0 - L1) / max(1e-6, (path[3] - path[2]).length)))
        z = p.z
        if z > zsl:                                             # puffy short sleeve
            r = 24 + 3.5 * math.sin(min(1.0, (path[0].z + 6 - z) / 30) * math.pi / 2) - 2.0 * max(0.0, (330 - z) / 24); return r, r * .94, 'kit'
        if z > zsl - 3:
            return 20.5, 19.5, 'kit'
        if zband[0] <= z <= zband[1]:
            return 18.5, 18, 'navy'
        return 16 + .05 * (z - 260), 15.2 + .05 * (z - 260), 'skin'
    v, f, s = tube(path, prof, segs=16, steps=46)
    make('arm_' + s_, v, f, s, 'skin')
    # glove: a padded fist round the handle, with a cuff and finger rolls (art: 47 wide, 67 tall, from the wristband down)
    d = (Pm - W).normalized(); X = Vector((sd, 0, 0)); X = (X - d * X.dot(d)).normalized(); Y = d.cross(X) * -1 if sd > 0 else d.cross(X)
    Yf = Vector((0, 1, 0)); Yf = (Yf - d * Yf.dot(d)).normalized(); Xf = Yf.cross(d)
    c = W + d * 30
    rings = []; zz = [-38, -30, -20, -8, 6, 18, 28, 34, 37]; rr = [(15, 14), (18.5, 17), (20, 17.5), (21.5, 18.5), (22.5, 19), (22, 18.5), (19.5, 16.5), (14, 12), (6, 5)]
    for z_, (a, b) in zip(zz, rr):
        rings.append(sring(c + d * z_, a, b, 2.6, 24, frame=(Xf, Yf)))
    gv, gf = loft(rings)
    V, Fs, S = list(gv), list(gf), ['white'] * len(gf)
    for k in range(3):                                          # finger rolls across the front of the fist
        o = len(V); pts = [c + d * (2 + 9 * k) + Xf * (x * sd) + Yf * 17 for x in (-14, -5, 5, 14)]
        v, f, s = tube(pts, lambda t: (5.2, 5.2, 'white'), segs=8); V += v; Fs += [tuple(i + o for i in ff) for ff in f]; S += s
    o = len(V); v, f = ellipsoid(c + d * -6 + Xf * (-16 * sd) + Yf * 12, (7, 8, 13), 14, 8); V += v; Fs += [tuple(i + o for i in ff) for ff in f]; S += ['white'] * len(f)   # thumb
    o = len(V); v, f, s = tube([W + d * -14, W + d * 2], lambda t: (19.5, 19, 'white'), segs=16); V += v; Fs += [tuple(i + o for i in ff) for ff in f]; S += s   # cuff
    make('glove_' + s_, V, Fs, S, 'hand_' + s_)

# ------------------------------------------------------------------ legs, pads, straps, shoes
for sd, s_ in ((1, 'r'), (-1, 'l')):
    H, K, A = J['hp' + s_], J['kn' + s_], J['an' + s_]
    path = [H + Vector((-sd * 6, 0, 22)), H, K, A + Vector((0, 0, -6))]
    def lprof(t):
        z = path[0].z + (path[-1].z - path[0].z) * t
        if z > 150:
            return 31 - .02 * (215 - z), 33 - .03 * (215 - z), 'kit'
        return 23 + .03 * (z - 40), 24 + .03 * (z - 40), 'kit'
    v, f, s = tube(path, lprof, segs=20, steps=40)
    cent = [sum((v[i] for i in ff), Vector()) / len(ff) for ff in f]
    lc = lambda z: H.lerp(K, (H.z - z) / (H.z - K.z)) if z > K.z else K.lerp(A, (K.z - z) / (K.z - A.z))
    s = ['acc' if (cc.x - lc(cc.z).x) * sd > 0 and abs(cc.y - lc(cc.z).y) < 9 and cc.z > 150 else sl for cc, sl in zip(cent, s)]   # trouser stripe, outer side
    make('leg_' + s_, v, f, s, 'skin')
    # pad: three padded uprights across the front, side wings, a knee roll on top (art: 64 wide, knee to shoe)
    V, Fs, S = [], [], []
    def add(vff):
        v, f, s = vff; o = len(V); V.extend(v); Fs.extend(tuple(i + o for i in ff) for ff in f); S.extend(s)
    bp = [lc(z) + Vector((0, 14, 0)) for z in (36, 90, 150)]
    add(tube(bp, lambda t: (30, 12, 'pad'), n=3.2, segs=20, steps=14))
    for k, x in enumerate((-20, 0, 20)):
        pts = [lc(z) + Vector((sd * x, 23 + (3 if k == 1 else 0), 0)) for z in (40, 75, 110, 148)]
        add(tube(pts, lambda t: (9.5, 10.5, 'pad'), segs=12, steps=16))
    for x in (-31, 31):
        pts = [lc(z) + Vector((sd * x, 2, 0)) for z in (42, 90, 142)]
        add(tube(pts, lambda t: (5, 17, 'pad'), segs=12, steps=16))
    kc = lc(162) + Vector((0, 18, 0))
    add(tube([kc + Vector((-31, 0, 0)), kc + Vector((31, 0, 0))], lambda t: (16, 15, 'pad'), segs=14, up=Vector((0, 0, 1))))
    for z in (130, 102, 70):                                    # straps round the back of the leg
        c0 = lc(z); pts = [c0 + Vector((26 * math.cos(a), 26 * math.sin(a) * 1.05, 0)) for a in [math.radians(d) for d in range(200, 341, 10)]]
        add(tube(pts, lambda t: (2.2, 4.2, 'acc'), segs=8, up=Vector((0, 0, 1))))
    make('pad_' + s_, V, Fs, S, 'shin_' + s_)
    # shoe: white trainer on a yellow sole (art: 64 wide, toe 45 forward, heel 44 back, 40 tall)
    sc = Vector((A.x + sd * 5, 2, 0))
    rings = []
    for z_, a, b, yc in ((0, 30, 45, 0), (5, 32, 47, 0), (9, 32, 47, 0), (16, 31, 46, 1), (26, 28, 42, 0), (34, 24, 35, -3), (40, 18, 24, -6)):
        rings.append(sring(sc + Vector((0, yc, 0)), a, b, 2.4, 32, z=z_))
    v, f = loft(rings); cent = [sum((v[i] for i in ff), Vector()) / len(ff) for ff in f]
    make('shoe_' + s_, v, f, ['sole' if cc.z < 8.5 else 'white' for cc in cent], 'foot_' + s_)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'hero_model.blend'))
print('parts', len(PARTS), 'triangles', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in PARTS))
