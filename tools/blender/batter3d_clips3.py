"""The 3D batter's clips for art/3d/Sixer_Storm_Batter_v3.blend, solved frame by frame so nothing passes through
anything: the bat never goes through his helmet, body or legs, his gloves and arms stay out of his body and face, his
pads never cross, and his hands never leave the handle (no arm is asked to reach further than it can, so no joint
stretches or snaps).

  powershell -File tools/blender/run.ps1 -Script tools/blender/batter3d_clips3.py save

How: the poses below are keys (as in batter3d_clips.py: his own frame, he faces +Y, the bowler at -X, 1.0 = his
height). They are interpolated smoothly at 48 fps, and every frame is checked with simple stand-in shapes for his
parts (an ellipsoid for the helmet and head, an elliptic tube for the trunk, tubes for limbs, gloves and the bat).
Where two would meet, the frame is corrected (the bat is moved or turned away, the feet and knees moved apart),
corrections are smoothed over neighbouring frames so nothing jumps, and the frame is checked again. Every frame is
then keyed. tools/blender/batter3d_audit.py checks the real meshes afterwards.
"""
import bpy, math, copy, json, sys
from mathutils import Vector, Matrix, Quaternion

FPS = 48
if bpy.app.background:
    bpy.ops.wm.open_mainfile(filepath=r'C:\GAME_DEV\2D cricket game\art\3d\Sixer_Storm_Batter_v3.blend')
O = bpy.data.objects; sc = bpy.context.scene; rig = O['hero_rig']; bat = O['bat']; PB = rig.pose.bones
BATL = float(sc.get('bat_len', .464)); GT, GB = sc.get('grip', [.03, .092])
CTL = ['ik_foot_r', 'ik_foot_l', 'pole_knee_r', 'pole_knee_l', 'pole_elbow_r', 'pole_elbow_l']
D = math.radians
V = lambda *a: Vector(a)
UP = V(0, 0, 1); KEEP = V(1, 0, 0); BOWLER = V(-1, 0, 0); OFF = V(0, 1, 0); LEG = V(0, -1, 0)
MARGIN = .012
REACH = {s: (rig.data.bones['uarm_' + s].length + rig.data.bones['larm_' + s].length + rig.data.bones['hand_' + s].length) * .975 for s in 'lr'}


# ---------------------------------------------------------------- pose parameters
def mk(base, **kw):
    P = copy.deepcopy(base)
    for k, v in kw.items():
        P[k] = dict(P[k], **v) if k in ('rot', 'loc') else v
    return P


def bat_from(top, toe):
    top = Vector(top); d = (Vector(toe) - top).normalized(); return tuple(top), tuple(d)


def apply(P):
    """set the rig and the bat to pose P"""
    for b in ('root', 'hips', 'chest', 'head'):
        PB[b].location = (0, 0, 0); PB[b].rotation_euler = (0, 0, 0)
    for b, v in P.get('rot', {}).items(): PB[b].rotation_euler = tuple(D(a) for a in v)
    for b, v in P.get('loc', {}).items(): PB[b].location = v
    for n in CTL:
        if n in P: O[n].location = P[n]
    for n in ('ik_foot_r', 'ik_foot_l'):
        O[n].rotation_euler = tuple(D(a) for a in P.get(n + '_rot', (0, 0, 0)))
    top, d = Vector(P['bat_top']), Vector(P['bat_dir']).normalized()
    z = -d; y = Vector(P.get('bat_back', (1, 0, 0))); y = y - z * y.dot(z)
    if y.length < 1e-4: y = Vector((0, 0, 1)) - z * z.z
    y.normalize(); x = y.cross(z)
    M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = top; bat.matrix_basis = M


# ---------------------------------------------------------------- stand-in shapes
REST = {b.name: b.matrix_local.copy() for b in rig.data.bones}


def posed(bone, p):
    return PB[bone].matrix @ REST[bone].inverted() @ Vector(p)


def shapes():
    """his parts now, as (name, kind, data): 'cap' = (a, b, r), 'ell' = (centre, axes 3x3 (unit, scaled by radii))"""
    S = {}
    def cap(n, a, b, r): S[n] = ('cap', (Vector(a), Vector(b), r))
    hm = PB['head'].matrix @ REST['head'].inverted()
    R3 = hm.to_3x3().normalized()
    S['head'] = ('ell', (hm @ V(0, .005, .79), [R3 @ V(.186, 0, 0), R3 @ V(0, .214, 0), R3 @ V(0, 0, .21)]))
    cap('peak', posed('head', (-.12, .2, .83)), posed('head', (.12, .2, .83)), .04)
    cm = PB['chest'].matrix @ REST['chest'].inverted(); C3 = cm.to_3x3().normalized()
    S['trunk'] = ('etube', (cm @ V(0, .012, .43), cm @ V(0, .012, .58), [C3 @ V(.112, 0, 0), C3 @ V(0, .092, 0)]))
    hp = PB['hips'].matrix @ REST['hips'].inverted(); H3 = hp.to_3x3().normalized()
    S['seat'] = ('etube', (hp @ V(0, .006, .31), hp @ V(0, .006, .43), [H3 @ V(.112, 0, 0), H3 @ V(0, .09, 0)]))
    for s in 'lr':
        cap('thigh_' + s, PB['uleg_' + s].head, PB['uleg_' + s].tail, .056)
        cap('pad_' + s, PB['shin_' + s].head + (PB['shin_' + s].head - PB['shin_' + s].tail).normalized() * .01, PB['shin_' + s].tail, .064)
        f = PB['foot_' + s]; cap('shoe_' + s, f.head + V(0, 0, -.02), f.tail + (f.tail - f.head).normalized() * .03, .046)
        cap('uarm_' + s, PB['uarm_' + s].head, PB['uarm_' + s].tail, .045)
        cap('larm_' + s, PB['larm_' + s].head, PB['larm_' + s].tail, .033)
        h = PB['hand_' + s]; cap('glove_' + s, h.head - (h.tail - h.head).normalized() * .01, h.tail + (h.tail - h.head).normalized() * .012, .046)
    bm = bat.matrix_basis
    cap('bat_h', bm @ V(0, 0, 0), bm @ V(0, 0, -.135), .021)
    cap('bat_b', bm @ V(0, 0, -.175), bm @ V(0, 0, -BATL + .03), .043)
    return S


def seg_seg(p1, q1, p2, q2):
    """closest points between two segments: (s, t, c1, c2)"""
    d1, d2, r = q1 - p1, q2 - p2, p1 - p2
    a, e, f = d1.dot(d1), d2.dot(d2), d2.dot(r)
    if a < 1e-12 and e < 1e-12: return 0, 0, p1, p2
    if a < 1e-12: s = 0; t = max(0, min(1, f / e))
    else:
        c = d1.dot(r)
        if e < 1e-12: t = 0; s = max(0, min(1, -c / a))
        else:
            b = d1.dot(d2); den = a * e - b * b
            s = max(0, min(1, (b * f - c * e) / den)) if den > 1e-12 else 0
            t = (b * s + f) / e
            if t < 0: t = 0; s = max(0, min(1, -c / a))
            elif t > 1: t = 1; s = max(0, min(1, (b - c) / a))
    return s, t, p1 + d1 * s, p2 + d2 * t


def to_unit(c, axes, p):
    """p in an ellipsoid's own space, scaled so the ellipsoid is the unit sphere"""
    v = p - c; return Vector([v.dot(a) / a.length ** 2 for a in axes])


def contact(A, B):
    """how far capsule A is into shape B (negative = clear) and the way to push A out: (depth, n, s along A)"""
    a0, a1, ra = A[1]
    if B[0] == 'cap':
        b0, b1, rb = B[1]; s, t, c1, c2 = seg_seg(a0, a1, b0, b1); v = c1 - c2; d = v.length
        n = v / d if d > 1e-6 else Vector((0, 0, 1)); return ra + rb - d, n, s
    if B[0] == 'ell':
        c, axes = B[1]
        u0, u1 = to_unit(c, axes, a0), to_unit(c, axes, a1)
        s, _, q, _ = seg_seg(u0, u1, Vector(), Vector())
        if q.length < 1e-6: q = Vector((0, 0, 1e-6))
        surf = c + sum((axes[i] * (q.normalized()[i]) for i in range(3)), Vector())
        p = a0.lerp(a1, s); out = q.length >= 1
        n = (p - surf).normalized() if out else (surf - p).normalized() if (surf - p).length > 1e-6 else (p - c).normalized()
        d = (p - surf).length * (1 if out else -1)
        return ra - d, n, s
    if B[0] == 'etube':
        b0, b1, axes = B[1]; ax = (b1 - b0); L = ax.length; w = ax / L
        def flat(p):
            v = p - b0; return Vector((v.dot(axes[0]) / axes[0].length ** 2 * axes[0].length, v.dot(axes[1]) / axes[1].length ** 2 * axes[0].length, v.dot(w)))
        # in a space where the tube's section is a circle of radius axes[0]
        s, t, c1, c2 = seg_seg(flat(a0), flat(a1), Vector((0, 0, 0)), Vector((0, 0, L)))
        v = c1 - c2; d = v.length; r = axes[0].length
        p = a0.lerp(a1, s); base = b0 + w * c2.z
        n = p - base; n = n - w * n.dot(w); n = n.normalized() if n.length > 1e-6 else axes[1].normalized()
        k = (axes[1].length / axes[0].length)                    # back to real size along the push
        realr = r * math.sqrt((n.dot(axes[0].normalized())) ** 2 + (k * n.dot(axes[1].normalized())) ** 2)
        return ra + realr - (p - base - w * (p - base).dot(w)).length, n, s


# which pairs must stay apart, and what moves when they meet
BODY = ['head', 'peak', 'trunk', 'seat']
LEGS = lambda s: ['thigh_' + s, 'pad_' + s, 'shoe_' + s]
PAIRS = []
for x in ('bat_h', 'bat_b'):
    for y in BODY + LEGS('l') + LEGS('r') + (['uarm_l', 'uarm_r', 'larm_l', 'larm_r'] if x == 'bat_b' else ['uarm_l', 'uarm_r']):
        PAIRS.append((x, y, 'bat'))
for s in 'lr':
    for y in ['head', 'peak', 'trunk', 'seat'] + LEGS('l') + LEGS('r'):
        PAIRS.append(('glove_' + s, y, 'bat'))
        PAIRS.append(('larm_' + s, y, 'bat'))
    for y in ['head', 'peak'] + LEGS('l') + LEGS('r'):
        PAIRS.append(('uarm_' + s, y, 'bat'))
for a in LEGS('l'):
    for b in LEGS('r'):
        PAIRS.append((a, b, 'feet'))


def check(S, report=False):
    out = []
    for a, b, how in PAIRS:
        dep, n, s = contact(S[a][1] and S[a], S[b])
        if a.startswith('thigh') and b.startswith('thigh'): continue   # they meet at the crotch by design
        if a.startswith('uarm') and s < .3 and b in ('trunk', 'seat'): continue
        if dep + MARGIN > 0: out.append((a, b, how, dep + MARGIN, n, s))
    return out


def fix(P, S, hits, gain=1.0):
    """move P a step out of its contacts; returns the change"""
    top, d = Vector(P['bat_top']), Vector(P['bat_dir'])
    toe = top + d * BATL; dtop, dtoe = Vector(), Vector()
    feet = {'l': Vector(), 'r': Vector()}; yaw = 0.0
    for a, b, how, dep, n, s in hits:
        push = n * dep * gain
        if how == 'bat':
            if a.startswith('bat'):
                u = (s * (.135 if a == 'bat_h' else BATL - .205) + (0 if a == 'bat_h' else .175)) / BATL
                dtop += push * (1 - u) * 1.2; dtoe += push * u * 1.2
            elif b in ('trunk', 'seat'):
                # an arm against his round belly: flare that elbow out (its pole target moves out along the push),
                # turn the shoulders a little to free it, and ease the bat out a little
                side = a[-1]; pk = 'pole_elbow_' + side
                lat = Vector((push.x, push.y, 0)) * 6
                P[pk] = tuple(Vector(P[pk]) + lat)
                yaw += (-1 if side == 'l' else 1) * dep * 60 * gain
                dtop += push * .25; dtoe += push * .25
            else:
                dtop += push; dtoe += push
        else:
            h = Vector((push.x, push.y, 0))
            if h.length < 1e-6: h = Vector((-1, 0, 0)) * dep
            feet['l'] += h * .5; feet['r'] -= h * .5
    top += dtop; toe += dtoe
    P['bat_top'] = tuple(top); P['bat_dir'] = tuple((toe - top).normalized())
    if yaw:
        c = list(P['rot'].get('chest', (0, 0, 0))); c[1] += max(-6, min(6, yaw)); P['rot']['chest'] = tuple(c)
    for s in 'lr':
        if feet[s].length:
            k = 'ik_foot_' + s; P[k] = tuple(Vector(P[k]) + feet[s])
            pk = 'pole_knee_' + s; P[pk] = tuple(Vector(P[pk]) + feet[s] * 2)
    return dtop.length + dtoe.length + feet['l'].length


def reach(P):
    """pull the bat in so both hands can hold it without straightening past the arm's length"""
    top, d = Vector(P['bat_top']), Vector(P['bat_dir'])
    worst = 0; yaw = 0
    for s, g in (('l', GT), ('r', GB)):
        sh = PB['uarm_' + s].head; grip = top + d * g; v = grip - sh; over = v.length - REACH[s]
        if over > 0:
            top -= v.normalized() * over * .7; worst = max(worst, over)
    P['bat_top'] = tuple(top)
    return worst


def settle(P):
    """pose P with the bat pulled into the hands' reach (always the last word: a hand never leaves the handle)"""
    for _ in range(4):
        apply(P); bpy.context.view_layer.update()
        if reach(P) < 1e-4: break
    apply(P); bpy.context.view_layer.update()


YAW_MAX = 7          # degrees the solver may turn his shoulders from the authored pose (more and he turns to the camera)


def solve(P, iters=16):
    y0 = P['rot'].get('chest', (0, 0, 0))[1]
    def clampyaw():
        c = list(P['rot'].get('chest', (0, 0, 0))); c[1] = max(y0 - YAW_MAX, min(y0 + YAW_MAX, c[1])); P['rot']['chest'] = tuple(c)
    for k in range(iters):
        settle(P); clampyaw()
        hits = check(shapes())
        if not hits: return P, []
        fix(P, None, hits); clampyaw()
    settle(P); clampyaw(); apply(P); bpy.context.view_layer.update(); return P, check(shapes())


# ---------------------------------------------------------------- the poses (his frame)
STANCE = dict(rot={'hips': (-8, 8, 0), 'chest': (-9, 4, 0), 'head': (4, 64, 0)}, loc={'hips': (0, -.03, -.015)},
              ik_foot_l=(-.135, -.01, .053), ik_foot_r=(.115, .0, .053), ik_foot_l_rot=(0, 0, 10), ik_foot_r_rot=(0, 0, -6),
              pole_knee_l=(-.45, .45, .25), pole_knee_r=(.45, .45, .25), pole_elbow_l=(-.55, .2, .25), pole_elbow_r=(.5, .2, .2),
              bat_top=(-.03, .2, .465), bat_dir=(.16, .1, -1), bat_back=(1, 0, 0))   # the blade between his pads and the stumps, where the camera sees it
WAIT = mk(STANCE, rot={'hips': (-5, 12, 0), 'chest': (-6, 8, 0), 'head': (2, 46, 0)}, loc={'hips': (0, -.015, -.008)},
          ik_foot_l=(-.12, -.01, .053), ik_foot_r=(.105, .0, .053), bat_top=(-.03, .2, .47), bat_dir=(.1, .1, -1))
READY = mk(STANCE, rot={'hips': (-10, 6, 0), 'chest': (-11, 2, 0), 'head': (8, 66, 0)}, loc={'hips': (0, -.04, -.02)},
           bat_top=(-.03, .2, .46), bat_dir=(.24, .08, -1))
# the backlift: hands rise to chest height in front, the shoulders close, the bat up and back toward the keeper,
# its blade well clear of the helmet
LIFT = mk(STANCE, rot={'hips': (-7, 6, 0), 'chest': (-8, 2, 0), 'head': (8, 66, 0)}, loc={'hips': (.01, -.03, -.015)},
          bat_top=(.04, .21, .5), bat_dir=(.38, .42, .82), pole_elbow_l=(-.45, .3, .3), pole_elbow_r=(.55, .05, .3))   # leaning to the open side of the screen, so it shows beside the helmet
ADMIRE = mk(WAIT, rot={'hips': (-4, 22, 0), 'chest': (-5, 26, 0), 'head': (0, 38, 0)}, bat_top=(-.04, .19, .47), bat_dir=(.06, .1, -1))


def shot(d, contact_top, contact_dir, front=None, back=None, body=None, finish=None, horiz=False):
    """A shot along d. contact: the handle top and the bat's direction at the hit. finish: (handle top, direction)."""
    d = Vector(d).normalized(); flat = Vector((d.x, d.y, 0)).normalized()
    body = body or {}
    hit_rot = {'hips': body.get('hips', (-14, 18, 6)), 'chest': body.get('chest', (-20, 26, 10)), 'head': body.get('head', (16, 36, 0))}
    feet = {}
    if front: feet['ik_foot_l'] = front
    if back: feet['ik_foot_r'] = back
    hips_loc = body.get('loc', (-.06, -.04, -.015))
    HIT = mk(STANCE, rot=hit_rot, loc={'hips': hips_loc}, bat_top=contact_top, bat_dir=contact_dir, bat_back=tuple(-flat),
             pole_elbow_l=tuple(V(-.45, .3, .35) + flat * .25), pole_elbow_r=tuple(V(.3, .3, .1) + flat * .2),
             ik_foot_l_rot=(0, 0, 20), ik_foot_r_rot=(10, 0, -5), **feet)
    top = Vector(contact_top)
    # the downswing: the bat comes down beside him, its face opening toward the line
    swing = (-flat * (.6 if horiz else .35) + KEEP * .35 + UP * (.75 if horiz else .9)).normalized()
    mid = top.lerp(V(*LIFT['bat_top']), .5) + UP * .02
    DOWN = mk(HIT, rot={k: tuple(a * .55 + b * .45 for a, b in zip(v, LIFT['rot'][k])) for k, v in hit_rot.items()},
              loc={'hips': tuple(a * .55 + b * .45 for a, b in zip(hips_loc, LIFT['loc']['hips']))}, bat_top=tuple(mid), bat_dir=tuple(swing))
    if front: DOWN['ik_foot_l'] = tuple(V(*front).lerp(V(*STANCE['ik_foot_l']), .3) + UP * .015)
    # the follow-through rises along the line; the finish holds the bat up, out to the side of the helmet
    f1top = top + flat * .05 + UP * (.10 if not horiz else .05)
    h1 = [v + w for v, w in zip(hit_rot['hips'], (2, 10, -2))]; c1 = [v + w for v, w in zip(hit_rot['chest'], (6, 14, -4))]
    F1 = mk(HIT, rot={'hips': tuple(h1), 'chest': tuple(c1), 'head': (hit_rot['head'][0] - 6, max(0, 86 - h1[1] - c1[1]), 0)},
            bat_top=tuple(f1top), bat_dir=tuple((flat + UP * (.85 if not horiz else .4)).normalized()), ik_foot_r_rot=(25, 0, -5))
    ftop, fdir = finish if finish else ((-.19, .12, .53), (-.45, -.65, .6))    # up and out over the front shoulder, clear of the grille, its blade out beside his helmet
    F2 = mk(F1, rot={'hips': (-8, 28, 2), 'chest': (-6, 36, 2), 'head': (4, 18, 0)}, loc={'hips': tuple(V(*hips_loc) + V(.005, .01, 0))},
            bat_top=ftop, bat_dir=fdir, bat_back=(0, 1, 0), pole_elbow_l=(-.4, .3, .7), pole_elbow_r=(-.1, .5, .5), ik_foot_r_rot=(30, 0, -5))
    REL = mk(ADMIRE, ik_foot_l=HIT.get('ik_foot_l', STANCE['ik_foot_l']), ik_foot_r=HIT.get('ik_foot_r', STANCE['ik_foot_r']))
    return [(0, LIFT), (.07, DOWN), (.13, HIT), (.22, F1), (.5, F2), (.72, F2), (1.1, REL)]


FRONT = (-.245, .03, .053)
SHOTS = {
    'drive': shot(BOWLER, (-.13, .20, .42), (-.14, .1, -1), front=FRONT),
    'loft': shot(BOWLER, (-.15, .20, .45), (-.3, .08, -1), front=FRONT, body={'hips': (-12, 20, 8), 'chest': (-16, 30, 12), 'head': (12, 36, 0)},
                 finish=((-.19, .12, .56), (-.6, -.3, .74))),
    'cover': shot((-.7, .7, 0), (-.10, .22, .42), (-.12, .14, -1), front=(-.22, .09, .053),
                  body={'hips': (-16, 10, 4), 'chest': (-22, 16, 8), 'head': (18, 32, 0)}, finish=((-.19, .14, .53), (-.62, -.2, .76))),
    'flick': shot((-.6, -.8, 0), (-.14, .17, .42), (-.1, -.05, -1), front=(-.23, -.01, .053),
                  body={'hips': (-12, 30, 6), 'chest': (-16, 42, 8), 'head': (14, 34, 0)}, finish=((-.06, .1, .52), (-.2, -.5, .84))),
    'glance': shot((.6, -.8, 0), (-.06, .18, .40), (.0, -.05, -1), front=(-.18, .0, .053),
                   body={'hips': (-12, 20, 2), 'chest': (-16, 26, 4), 'head': (16, 30, 0)}, finish=((.0, .16, .45), (.55, -.35, -.75))),
    'cut': shot(OFF, (.0, .21, .45), (-.2, .88, -.36), back=(.11, .09, .053), horiz=True,
                body={'loc': (.02, -.04, -.01), 'hips': (-10, 2, -4), 'chest': (-12, -4, -6), 'head': (10, 40, 0)}, finish=((-.02, .2, .47), (-.6, .45, .66))),
    'late': shot((.7, .7, 0), (.05, .20, .40), (.55, .5, -.66), back=(.12, .08, .053), horiz=True,
                 body={'loc': (.03, -.045, -.01), 'hips': (-12, -4, -4), 'chest': (-14, -10, -6), 'head': (14, 20, 0)}, finish=((.06, .2, .42), (.6, .45, -.66))),
    'pull': shot(LEG, (.0, .17, .47), (-.5, -.55, -.4), back=(.12, .05, .053), horiz=True,
                 body={'loc': (.02, -.04, -.005), 'hips': (-6, 38, 0), 'chest': (-8, 50, 0), 'head': (6, 30, 0)}, finish=((-.04, .08, .52), (.3, -.75, .6))),
}

OTHERS = {
    'stance': [(0, STANCE), (1.6, STANCE)],
    'ready': [(0, READY), (.4, mk(READY, loc={'hips': (0, -.046, -.014)})), (.8, READY), (1.2, mk(READY, loc={'hips': (0, -.044, -.013)})), (1.6, READY)],
    'wait': [(0, WAIT), (.8, mk(WAIT, rot={'head': (0, 20, 0)})), (1.6, mk(WAIT, rot={'head': (4, 56, 0)}, bat_dir=(.1, .05, -1))), (2.4, mk(WAIT, rot={'head': (2, 46, 0)})), (3.2, WAIT)],
    'backlift': [(0, READY), (.3, LIFT)],
    # the leave: the bat lifted high and back over the keeper-side shoulder, away from the line
    'leave': [(0, LIFT), (.2, mk(LIFT, bat_top=(.03, .22, .58), bat_dir=(.5, .12, .86), rot={'head': (14, 60, 0)})),
              (.9, mk(LIFT, bat_top=(.03, .22, .59), bat_dir=(.48, .12, .87), rot={'head': (10, 80, 0)})), (1.3, READY)],
    'duck': [(0, READY), (.35, mk(READY, rot={'hips': (-14, 8, 0), 'chest': (-20, 8, 0), 'head': (22, 40, 0)}, loc={'hips': (.02, -.13, -.05)},
                                  bat_top=(.08, .2, .30), bat_dir=(.6, .45, -.66), pole_knee_l=(-.5, .6, .2), pole_knee_r=(.5, .6, .2)))],
    # bowled: his shoulders and head drop (the chin stays clear of his chest)
    'bowled': [(0, READY), (.3, mk(WAIT, rot={'hips': (-10, 12, 0), 'chest': (-16, 10, 0), 'head': (16, 48, 0)}, bat_top=(-.04, .21, .39), bat_dir=(.03, .15, -1))),
               (.7, mk(WAIT, rot={'hips': (-12, 12, 0), 'chest': (-19, 8, 0), 'head': (19, 44, 0)}, loc={'hips': (0, -.05, -.01)}, bat_top=(-.04, .21, .37), bat_dir=(.03, .17, -1)))],
}
ORDER = ['stance', 'wait', 'ready', 'backlift'] + list(SHOTS) + ['leave', 'duck', 'bowled']
ONLY = [a for a in sys.argv[1:] if a in ORDER]


# ---------------------------------------------------------------- smooth interpolation of keys
NUM = lambda P: {k: v for k, v in P.items() if k not in ('rot', 'loc')}


def flatten(P):
    out = {}
    for b, v in P['rot'].items(): out['rot.' + b] = Vector(v)
    for b, v in P['loc'].items(): out['loc.' + b] = Vector(v)
    for k, v in NUM(P).items(): out[k] = Vector(v)
    return out


def unflatten(F):
    P = {'rot': {}, 'loc': {}}
    for k, v in F.items():
        if k.startswith('rot.'): P['rot'][k[4:]] = tuple(v)
        elif k.startswith('loc.'): P['loc'][k[4:]] = tuple(v)
        else: P[k] = tuple(v)
    P['bat_dir'] = tuple(Vector(P['bat_dir']).normalized()); return P


def sample(keys, t):
    """keys [(time, pose)] at time t: Catmull-Rom through the keys (eased in and out at held ends)"""
    ts = [k[0] for k in keys]; Fs = [flatten(k[1]) for k in keys]
    for k in Fs[0]:
        for F in Fs: F.setdefault(k, Fs[0][k])
    if t <= ts[0]: return unflatten(Fs[0])
    if t >= ts[-1]: return unflatten(Fs[-1])
    i = max(j for j in range(len(ts) - 1) if ts[j] <= t)
    u = (t - ts[i]) / (ts[i + 1] - ts[i])
    p0, p1, p2, p3 = Fs[max(0, i - 1)], Fs[i], Fs[i + 1], Fs[min(len(Fs) - 1, i + 2)]
    out = {}
    for k in p1:
        a, b = p1[k], p2[k]
        m1 = (p2[k] - p0[k]) * .5 if i > 0 else Vector([0] * len(a))
        m2 = (p3[k] - p1[k]) * .5 if i + 2 < len(Fs) else Vector([0] * len(a))
        if (a - b).length < 1e-9: out[k] = a.copy(); continue
        h00, h10, h01, h11 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u, -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
        out[k] = a * h00 + m1 * h10 + b * h01 + m2 * h11
    return unflatten(out)


def smooth(vals, r=3):
    """spread each frame's correction to its neighbours (the largest nearby, then averaged) so nothing jumps"""
    n = len(vals); big = []
    for i in range(n):
        w = [vals[j] for j in range(max(0, i - r), min(n, i + r + 1))]
        big.append(max(w, key=lambda v: v.length))
    out = []
    for i in range(n):
        w = [(big[j], math.exp(-((j - i) / (r * .6)) ** 2)) for j in range(max(0, i - r), min(n, i + r + 1))]
        out.append(sum((v * k for v, k in w), Vector([0] * len(vals[0]))) / sum(k for _, k in w))
    return out


def build_clip(keys):
    dur = keys[-1][0]; n = round(dur * FPS)
    base = [sample(keys, i / FPS) for i in range(n + 1)]
    corr = [{} for _ in base]
    MOV = ('bat_top', 'bat_toe', 'ik_foot_l', 'ik_foot_r', 'pole_knee_l', 'pole_knee_r', 'pole_elbow_l', 'pole_elbow_r', 'chest')

    def with_corr(i):
        P = copy.deepcopy(base[i]); c = corr[i]
        top = Vector(P['bat_top']); toe = top + Vector(P['bat_dir']) * BATL
        top += c.get('bat_top', Vector((0, 0, 0))); toe += c.get('bat_toe', Vector((0, 0, 0)))
        P['bat_top'] = tuple(top); P['bat_dir'] = tuple((toe - top).normalized())
        for k in MOV[2:-1]:
            if k in c: P[k] = tuple(Vector(P[k]) + c[k])
        if 'chest' in c:
            cc = c['chest'].copy(); cc.y = max(-YAW_MAX, min(YAW_MAX, cc.y))
            P['rot']['chest'] = tuple(Vector(P['rot'].get('chest', (0, 0, 0))) + cc)
        return P

    def measure(P0, P1):
        top0 = Vector(P0['bat_top']); toe0 = top0 + Vector(P0['bat_dir']) * BATL
        top1 = Vector(P1['bat_top']); toe1 = top1 + Vector(P1['bat_dir']) * BATL
        d = {'bat_top': top1 - top0, 'bat_toe': toe1 - toe0}
        for k in MOV[2:-1]: d[k] = Vector(P1[k]) - Vector(P0[k])
        d['chest'] = Vector(P1['rot'].get('chest', (0, 0, 0))) - Vector(P0['rot'].get('chest', (0, 0, 0)))
        return d

    left = []
    for rnd in range(4):
        raw = []
        for i in range(n + 1):
            P0 = with_corr(i); P1, hits = solve(copy.deepcopy(P0))
            raw.append(measure(P0, P1))
        for k in MOV:
            sm = smooth([r[k] for r in raw])
            for i in range(n + 1): corr[i][k] = corr[i].get(k, Vector((0, 0, 0))) + sm[i]
        left = []
        for i in range(n + 1):
            P = with_corr(i); settle(P)
            h = check(shapes())
            if h: left.append((i, [(a, b, round(d * 100, 1)) for a, b, _, d, _, _ in h][:3]))
        if not left: break
    frames = []; still = []
    for i in range(n + 1):
        P = with_corr(i)
        if any(i == j for j, _ in left): P, h = solve(P, 24)              # the last stragglers, solved on their own
        settle(P); h = check(shapes())
        if h: still.append((i, [(a, b, round(d * 100, 1)) for a, b, _, d, _, _ in h][:3]))
        frames.append(P)
    return frames, dur, still


def key_all():
    for ob in [rig, bat] + [O[n] for n in CTL]: ob.animation_data_clear()
    bat.rotation_mode = 'QUATERNION'
    f = 0; table = {}; report = {}
    for name in ORDER:
        keys = SHOTS.get(name) or OTHERS[name]
        dur = keys[-1][0]; n = round(dur * FPS)
        if ONLY and name not in ONLY: continue                  # a trial of a few clips (not saved over the full set)
        frames, dur, left = build_clip(keys); report[name] = left
        prev = None
        for i, P in enumerate(frames):
            fr = f + i; sc.frame_set(fr); apply(P)
            q = bat.matrix_basis.to_quaternion()
            if prev is not None and prev.dot(q) < 0: q.negate()
            bat.rotation_quaternion = q; prev = q.copy()
            for b in ('root', 'hips', 'chest', 'head'):
                PB[b].keyframe_insert('location', frame=fr); PB[b].keyframe_insert('rotation_euler', frame=fr)
            bat.keyframe_insert('location', frame=fr); bat.keyframe_insert('rotation_quaternion', frame=fr)
            for c in CTL: O[c].keyframe_insert('location', frame=fr); O[c].keyframe_insert('rotation_euler', frame=fr)
        table[name] = dict(f0=f, n=n + 1, dur=dur, fps=FPS)
        print('%-9s %3d frames, %s' % (name, n + 1, 'all clear' if not left else '%d frames not clear: %s' % (len(left), left[:4])))
        f += n + 1 + 10
    for ob in [rig, bat] + [O[c] for c in CTL]:
        ad = ob.animation_data
        if not ad or not ad.action: continue
        try: fcs = ad.action.layers[0].strips[0].channelbags[0].fcurves
        except Exception: fcs = ad.action.fcurves
        for fc in fcs:
            for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    sc['clips'] = json.dumps(table); sc.frame_start, sc.frame_end = 0, f; sc.render.fps = FPS
    return table, report


TABLE, REPORT = key_all()
print('clips', TABLE)
if 'save' in sys.argv or not bpy.app.background:
    bpy.ops.wm.save_mainfile()
    print('saved')
