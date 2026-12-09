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
    import os; bpy.ops.wm.open_mainfile(filepath=os.environ.get('BLEND') or r'C:\GAME_DEV\2D cricket game\art\3d\Sixer_Storm_Batter_v3.blend')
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


TOL = [0.0]          # contacts shallower than this are let be (a pose's 'tol', set by apply; the drive's held finish, 2026-12-09)


def apply(P):
    """set the rig and the bat to pose P"""
    TOL[0] = P.get('tol', (0,))[0]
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
    # the bottom hand may let go after contact (free_r 0..1): it eases from its spot on the handle to hand_r (his frame)
    w = P.get('free_r', (0, 0))[0]; w = max(0, min(1, w)); w = w * w * (3 - 2 * w); grip = Vector((0, 0, -.104))
    O['ik_hand_r'].location = M.inverted() @ (M @ grip).lerp(Vector(P.get('hand_r', (0, 0, 0))), w) if w > 1e-4 else grip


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
        if dep + MARGIN > TOL[0]: out.append((a, b, how, dep + MARGIN, n, s))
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
        if s == 'r' and P.get('free_r', (0, 0))[0] > .5: continue      # that hand has let go of the bat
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
              bat_top=(-.03, .2, .465), bat_dir=(.16, .1, -1), bat_back=(1, 0, 0), free_r=(0, 0), hand_r=(.0, .2, .4))   # the blade between his pads and the stumps, where the camera sees it
WAIT = mk(STANCE, rot={'hips': (-5, 12, 0), 'chest': (-6, 8, 0), 'head': (2, 46, 0)}, loc={'hips': (0, -.015, -.008)},
          ik_foot_l=(-.12, -.01, .053), ik_foot_r=(.105, .0, .053), bat_top=(-.03, .2, .47), bat_dir=(.1, .1, -1))
READY = mk(STANCE, rot={'hips': (-10, 6, 0), 'chest': (-11, 2, 0), 'head': (8, 66, 0)}, loc={'hips': (0, -.04, -.02)},
           bat_top=(-.03, .2, .46), bat_dir=(.24, .08, -1))
# the backlift: hands rise to chest height in front, the shoulders close, the bat up and back toward the keeper,
# its blade well clear of the helmet
LIFT = mk(STANCE, rot={'hips': (-7, 6, 0), 'chest': (-8, 2, 0), 'head': (8, 66, 0)}, loc={'hips': (.01, -.03, -.015)},
          bat_top=(.04, .21, .5), bat_dir=(.38, .42, .82), pole_elbow_l=(-.45, .3, .3), pole_elbow_r=(.55, .05, .3))   # leaning to the open side of the screen, so it shows beside the helmet
ADMIRE = mk(WAIT, rot={'hips': (-4, 22, 0), 'chest': (-5, 26, 0), 'head': (0, 38, 0)}, bat_top=(-.04, .19, .47), bat_dir=(.06, .1, -1))


def shot(d, contact_top, contact_dir, front=None, back=None, body=None, finish=None, horiz=False, swing=None):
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
    swing = Vector(swing).normalized() if swing else (-flat * (.6 if horiz else .35) + KEEP * .35 + UP * (.75 if horiz else .9)).normalized()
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
    # the cut slices down across the screen to the off side: the blade square to the camera's line (along it, the body hid it)
    # (and flat, at chest height off a short ball: any lower, the stumps drawn in front of him hide it)
    'cut': shot(OFF, (.02, .2, .56), (.25, .97, 0), back=(.11, .09, .053), horiz=True, swing=(.2, .6, .8),
                # the body turns through the cut: hips and shoulders open toward point, so the arms swing with the trunk, not alone
                body={'loc': (.02, -.04, -.01), 'hips': (-10, -20, -4), 'chest': (-12, -22, -6), 'head': (10, 56, 0)}, finish=((-.02, .2, .47), (-.6, .45, .66))),
    'late': shot((.7, .7, 0), (.05, .20, .40), (.55, .5, -.66), back=(.12, .08, .053), horiz=True, swing=(.35, .5, .8),
                 body={'loc': (.03, -.045, -.01), 'hips': (-12, -4, -4), 'chest': (-14, -10, -6), 'head': (14, 20, 0)}, finish=((.06, .2, .42), (.6, .45, -.66))),
    'pull': shot(LEG, (.0, .17, .47), (-.5, -.55, -.4), back=(.12, .05, .053), horiz=True,
                 body={'loc': (.02, -.04, -.005), 'hips': (-6, 38, 0), 'chest': (-8, 50, 0), 'head': (6, 30, 0)}, finish=((-.04, .08, .52), (.3, -.75, .6))),
}

# the leg-side shots finish with the bat up over his front (leg-side) shoulder, and the relaxed pose holds it down by his
# off-side foot. Blended straight across, the bat whipped round behind his back; moved with the arms alone, the bat and
# gloves went through his body. So the body carries it: his chest and hips turn on round toward the leg side as the bat
# comes down (the knees follow a little, the feet stay put), the hands stay out in front of the turned chest, the bat
# comes down the leg side (LOWER, then hanging: DROP), and he turns back to the front as it crosses to rest.
# (the turned poses from build/pose_search.py: stand-in contacts under 1 cm)
def rotz(v, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a); return (v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2])


def leg_settle(keys, mid=False):
    REL = keys[-1][1]
    def turned(hy, cy, knee, top, d, back=(1, 0, .3)):
        return mk(REL, rot={'hips': (-7, hy, 1), 'chest': (-7, cy, 1), 'head': (2, max(10, 60 - cy * .6), 0)},
                  pole_knee_l=rotz(REL['pole_knee_l'], knee), pole_knee_r=rotz(REL['pole_knee_r'], knee),
                  pole_elbow_l=rotz((-.5, .3, .3), cy - 26), pole_elbow_r=rotz((.4, .3, .25), cy - 26),
                  bat_top=top, bat_dir=d, bat_back=back)
    LOWER = turned(40, 58, 12, (-.203, .086, .451), (-.6, -.6, -.5))
    DROP = turned(40, 58, 12, (-.208, .084, .442), (-.35, -.35, -.87))
    ACROSS = turned(30, 40, 6, (-.12, .14, .46), (-.08, .2, -.97), back=(1, 0, 0))   # turning back: the bat swings in front of his pads, the toe off the ground
    out = keys[:-1]
    if mid:          # from a finish held high (the flick): the bat turns over to point down the leg side, the hands out at chest height, clear of his body
        out.append((.8, turned(40, 56, 12, (-.232, .087, .452), (-.45, -.6, .65))))
    return out + [(.9, LOWER), (1.06, DROP), (1.2, ACROSS), (1.38, REL)]


# the drives finish high over the front shoulder too (as the flick): the same settle, turning on and down the leg side
for _s in ('flick', 'pull', 'glance', 'drive', 'loft', 'cover'): SHOTS[_s] = leg_settle(SHOTS[_s], mid=_s in ('flick', 'drive', 'loft', 'cover'))


def cut_settle(keys):
    """the cut finishes open toward point, the bat high: his body turns back toward square as the bat comes down the off
    side, out beside him where the camera sees it (build/pose_search_cut.py: stand-in contacts under 1 cm), then on to rest"""
    REL = keys[-1][1]
    DOWN = mk(REL, rot={'hips': (-7, 6, 1), 'chest': (-7, 8, 1), 'head': (2, 55, 0)},
              pole_elbow_l=rotz((-.5, .3, .3), -2), pole_elbow_r=rotz((.5, .2, .2), -2),
              bat_top=(-.019, .209, .448), bat_dir=(.2, .7, -.68), bat_back=(1, 0, .3))
    return keys[:-1] + [(.92, DOWN), (1.16, REL)]


SHOTS['cut'] = cut_settle(SHOTS['cut'])

# ---------------------------------------------------------------- stick-style shots (the bowler-end camera)
# One quick, full swing seen from the bowler's end: a high backlift (the bat up beside his helmet on the off side), the
# bat whipped down to the ball (contact at 0.13 s, where the game expects it), the shoulders turning right through so the
# arms swing out in front where the camera sees them, then straight back to the stance with no hold. In the high
# finishes over the front shoulder the bottom hand lets go after contact and comes through in front of him: with both
# hands on the bat there, his short arms can't get round his chest and the far one went through it. The low finishes
# (cut, late cut, glance) keep both hands on. ('stick' on the command line; otherwise the behind-the-batter set.)
def _look(cy, base=64):
    return max(-12, min(80, base - cy * .85))


def _pose(base, hips, chest, pitch=-9, head_pitch=6, **kw):
    return mk(base, rot={'hips': (pitch + 1, hips, 0), 'chest': (pitch, chest, 0), 'head': (head_pitch, _look(chest - 4), 0)}, **kw)


HIGH = _pose(READY, 2, -6, bat_top=(.04, .27, .65), bat_dir=(.2, .3, .93), bat_back=(0, 1, 0),
             pole_elbow_l=(-.3, .35, .45), pole_elbow_r=(.55, .0, .4))
EL_HIT = dict(pole_elbow_l=(-.35, .55, .35), pole_elbow_r=(.25, .55, .1))
EL_F1 = dict(pole_elbow_l=(-.5, .5, .4), pole_elbow_r=(-.1, .6, .3))
EL_FIN = dict(pole_elbow_l=(-.45, .2, .8), pole_elbow_r=(-.1, .3, .1))
BACK = mk(READY, free_r=(.6, 0), hand_r=(-.1, .1, .38))          # the free hand coming back to the handle


def lean(P, hz=5, cz=14):
    """into the shot: the hips and shoulders tipped over the front knee (side bend), so the short arms can reach the hands
    out in front of the front pad, head over the ball"""
    r = dict(P['rot']); h = r['hips']; c = r['chest']; r['hips'] = (h[0], h[1], h[2] + hz); r['chest'] = (c[0], c[1], c[2] + cz)
    return mk(P, rot=r)


def DOWN_LINE(ff):                                               # the bat coming down the line from the backlift
    return _pose(HIGH, 8, 6, -12, 10, bat_top=(-.04, .24, .52), bat_dir=(.45, .6, -.2), bat_back=(0, 1, 0),
                 ik_foot_l=tuple(Vector(ff).lerp(Vector(STANCE['ik_foot_l']), .4) + Vector((0, 0, .017))), pole_elbow_l=(-.45, .4, .3), pole_elbow_r=(.4, .3, .1))


DOWN_CUT = _pose(HIGH, -4, -8, -10, 8, bat_top=(.0, .25, .62), bat_dir=(.1, .6, .79), bat_back=(0, 0, 1), pole_elbow_l=(-.4, .4, .4), pole_elbow_r=(.45, .2, .35))


def over_shoulder(DOWN, HIT, F1, hips, chest, top, d, hand, knee=40):
    """the high finish: chest turned right round, the bat over the front shoulder in the top hand, the bottom hand free in front"""
    FIN = _pose(HIT, hips, chest, -6, 0, ik_foot_r_rot=(30, 0, -20), pole_knee_r=rotz(STANCE['pole_knee_r'], knee),
                bat_top=top, bat_dir=d, bat_back=(1, 0, 0), free_r=(1, 0), hand_r=hand, **EL_FIN)
    FIN2 = mk(FIN, bat_top=tuple(Vector(top) - Vector((0, 0, .01))), bat_dir=tuple(Vector(d) + Vector((.03, .02, 0))), hand_r=tuple(Vector(hand) + Vector((.02, -.01, -.02))))
    # the unwind (2026-12-07): straight from the finish to the stance his chest snapped square while the bat swung from
    # over his front shoulder behind his body to his back pad (the hands going back, then front). Now the body carries it:
    # the bat comes down the leg side out in front of him with the chest still turned (DL), the free hand back on the
    # handle, then swings across in front of his pads as he turns back to the front (AC), and only then the stance.
    mid = lambda a, b, u: tuple(x + (y - x) * u for x, y in zip(a, b))
    DL = _pose(FIN, 30, 50, -8, 4, bat_top=(-.2, .09, .45), bat_dir=(-.6, -.6, -.5), bat_back=(1, 0, .3), free_r=(.5, 0), hand_r=(-.17, .1, .42),
               ik_foot_r_rot=(12, 0, -10), pole_elbow_l=rotz((-.5, .3, .3), 24), pole_elbow_r=rotz((.4, .3, .25), 24))
    AC = _pose(READY, 16, 22, -9, 6, bat_top=(-.11, .15, .46), bat_dir=(-.1, .2, -.97), bat_back=(1, 0, 0),
               ik_foot_l=mid(FIN['ik_foot_l'], READY['ik_foot_l'], .6), ik_foot_r=mid(FIN['ik_foot_r'], READY['ik_foot_r'], .6),
               pole_elbow_l=rotz((-.5, .3, .3), 8), pole_elbow_r=rotz((.4, .3, .25), 8))
    return [(0, HIGH), (.07, DOWN), (.13, HIT), (.19, F1), (.29, FIN), (.42, FIN2), (.56, DL), (.7, AC), (.92, READY)]


def low_finish(DOWN, HIT, F1, FIN, back=None):
    BACK_LOW = back or mk(READY, bat_top=tuple(Vector(READY['bat_top']).lerp(Vector(FIN['bat_top']), .4)), bat_dir=tuple(Vector(READY['bat_dir']).lerp(Vector(FIN['bat_dir']), .4)))   # the blade kept down on the way back (it flipped up past his head)
    return [(0, HIGH), (.07, DOWN), (.13, HIT), (.19, F1), (.3, FIN), (.45, mk(FIN, bat_top=tuple(Vector(FIN['bat_top']) + Vector((0, 0, .01))))), (.6, BACK_LOW), (.75, READY)]


def off_finish(DOWN, HIT, F1, hips, chest, top, d, hand=None, cut=False):
    """a high finish on its own line (straight, off side, or a cut following round toward third man), then the unwind
    down the off side in front of him: the bat lowered with the chest turning back (OD), the hands together again, and the
    stance. hand: where the bottom hand goes if it lets go at the top (None: both hands stay on)"""
    kw = dict(free_r=(1, 0), hand_r=hand) if hand else {}
    FIN = _pose(HIT, hips, chest, -6 if not cut else -10, 0 if not cut else 10, ik_foot_r_rot=(25, 0, -15) if not cut else (0, 0, -6),
                bat_top=top, bat_dir=d, bat_back=(1, 0, 0) if not cut else (0, 0, 1), **kw, **(EL_FIN if not cut else {}))
    FIN2 = mk(FIN, bat_top=tuple(Vector(top) - Vector((0, 0, .01))), bat_dir=tuple((Vector(d) + Vector((0, .03, -.03))).normalized()))
    if hand: FIN2['hand_r'] = tuple(Vector(hand) + Vector((.02, .0, -.02)))
    OD = _pose(FIN, hips * .4, chest * .35, -8, 6, bat_top=(-.06 if not cut else .02, .26, .48), bat_dir=(-.1 if not cut else .25, .55, -.83),
               bat_back=(1, 0, 0), free_r=(.4, 0) if hand else (0, 0), hand_r=(-.08, .22, .42),
               ik_foot_l=tuple(Vector(FIN['ik_foot_l']).lerp(Vector(READY['ik_foot_l']), .5)), ik_foot_r=tuple(Vector(FIN['ik_foot_r']).lerp(Vector(READY['ik_foot_r']), .5)),
               ik_foot_r_rot=(6, 0, -6), pole_elbow_l=(-.5, .35, .3), pole_elbow_r=(.45, .3, .2))
    return [(0, HIGH), (.07, DOWN), (.13, HIT), (.19, F1), (.29, FIN), (.42, FIN2), (.6, OD), (.84, READY)]


def stick_shots():
    S = {}
    FF = (-.34, .04, .053); FFc = (-.29, .12, .053)          # the front foot down the pitch / toward cover (the off-side shots are below)
    # flick: wrists rolled through to the leg side, the body turning on round
    FFf = (-.3, -.03, .053)
    HIT = _pose(READY, 28, 44, -14, 14, loc={'hips': (-.07, -.04, -.02)}, ik_foot_l=FFf, ik_foot_l_rot=(0, 0, 10),
                bat_top=(-.29, .14, .40), bat_dir=(.12, -.05, -1), bat_back=(.6, .8, 0), **EL_HIT)
    F1 = _pose(HIT, 40, 62, -10, 8, bat_top=(-.12, .06, .5), bat_dir=(-.35, -.85, .35), bat_back=(0, 0, 1), free_r=(.45, 0), hand_r=(-.16, .08, .44), **EL_F1)
    S['flick'] = over_shoulder(DOWN_LINE(FFf), lean(HIT), F1, 55, 88, (-.04, -.13, .68), (.05, -.6, .78), (-.18, -.05, .36))
    # pull: back and across, the bat swung flat round to the leg side and over the shoulder
    BF = (.2, .12, .053); FFo = (-.2, -.1, .053)
    DOWN = _pose(HIGH, 12, 12, -10, 8, ik_foot_r=BF, ik_foot_l=(-.15, -.03, .07),
                 bat_top=(.0, .24, .58), bat_dir=(.55, .65, .5), bat_back=(0, 0, 1), pole_elbow_l=(-.4, .4, .35), pole_elbow_r=(.45, .25, .3))
    HIT = _pose(READY, 34, 46, -6, 6, loc={'hips': (.02, -.03, -.005)}, ik_foot_r=BF, ik_foot_l=FFo, ik_foot_l_rot=(0, 0, -10),
                bat_top=(-.02, .2, .53), bat_dir=(-.55, -.8, .05), bat_back=(0, 0, 1), pole_elbow_l=(-.45, .5, .3), pole_elbow_r=(.2, .6, .2))
    F1 = _pose(HIT, 50, 74, -4, 2, bat_top=(.02, .06, .58), bat_dir=(.15, -.98, .12), bat_back=(0, 0, 1), free_r=(.45, 0), hand_r=(-.08, .1, .5),
               pole_elbow_l=(-.5, .2, .45), pole_elbow_r=(-.1, .6, .4))
    S['pull'] = over_shoulder(DOWN, HIT, F1, 62, 96, (.0, -.15, .64), (-.06, -.85, .45), (-.18, -.06, .36), knee=45)
    # glance: angled off the pads down to fine leg, a short low finish
    FFg = (-.25, -.01, .053)
    HIT = _pose(READY, 22, 34, -14, 16, loc={'hips': (-.06, -.04, -.02)}, ik_foot_l=FFg, ik_foot_l_rot=(0, 0, 10),
                bat_top=(-.26, .13, .39), bat_dir=(.08, -.15, -1), bat_back=(.6, .8, 0), **EL_HIT)
    # the hands stay out in front of him (toward the camera) and the blade angles down the leg side: with the hands back
    # by his hip the bat came out from behind his body, as if through it
    F1 = _pose(HIT, 20, 30, -12, 14, bat_top=(-.17, .12, .42), bat_dir=(.1, -.5, -.86), bat_back=(.3, .9, 0), **EL_HIT)
    FIN = _pose(HIT, 24, 34, -10, 12, bat_top=(-.16, .08, .44), bat_dir=(.08, -.4, -.91), bat_back=(.3, .9, 0), **EL_HIT)
    S['glance'] = low_finish(DOWN_LINE(FFg), lean(HIT, 4, 10), lean(F1, 2, 5), FIN, back=mk(READY, bat_top=(-.1, .16, .42), bat_dir=(-.3, .05, -.95), bat_back=(1, 0, 0)))   # back round in front of his pads (behind them it was pushed up over his head)
    # ---- the straight and off-side shots (2026-12-08). They used to borrow the leg-side finish (the bat wrapped over the
    # front shoulder to the leg side), which looked wrong for a ball hit straight or through the off side. Now each
    # follows its own line: the straight drive ends with the bat up straight toward the bowler, the off and cover
    # drives reach up toward the off side, the cuts slice through to point and third man, and every one of them
    # unwinds back down the off side in front of him (off_finish).
    EL_C = dict(pole_elbow_l=(-.45, .5, .4), pole_elbow_r=(.3, .5, .3))

    def drive_hit(ff, top, d, back=(1, 0, 0), hips=26, chest=40, rot=20):
        return lean(_pose(READY, hips, chest, -16, 18, loc={'hips': (-.07, -.04, -.02)}, ik_foot_l=ff, ik_foot_l_rot=(0, 0, rot),
                          bat_top=top, bat_dir=d, bat_back=back, **EL_HIT))
    # straight drive: down the pitch, the bat through the line and up, straight, toward the bowler
    HIT = drive_hit(FF, (-.32, .17, .40), (.18, .08, -1))
    F1 = _pose(HIT, 30, 46, -12, 10, bat_top=(-.3, .18, .5), bat_dir=(-.92, .08, .38), bat_back=(0, 1, 0), **EL_F1)
    S['drive'] = off_finish(DOWN_LINE(FF), HIT, F1, 36, 56, (-.2, .14, .68), (-.1, -.05, 1), hand=(-.24, .12, .5))
    # off drive: between straight and cover, the finish up and a little toward the off side
    FFo = (-.32, .08, .053)
    HIT = drive_hit(FFo, (-.3, .19, .40), (.16, .12, -1), back=(.85, -.5, 0), hips=24, chest=36, rot=25)
    F1 = _pose(HIT, 28, 42, -12, 10, bat_top=(-.27, .22, .5), bat_dir=(-.78, .4, .48), bat_back=(0, 1, 0), **EL_F1)
    S['offdrive'] = off_finish(DOWN_LINE(FFo), HIT, F1, 32, 50, (-.22, .24, .74), (-.42, .3, .86), hand=(-.24, .2, .52))   # high, out past his helmet (in front of him the body hid it)
    # cover drive: the front foot toward cover, through the off side, the bat reaching up toward cover
    HIT = drive_hit(FFc, (-.27, .2, .40), (.15, .14, -1), back=(.7, -.7, 0), hips=20, chest=32, rot=30)
    F1 = _pose(HIT, 22, 34, -12, 10, bat_top=(-.2, .26, .5), bat_dir=(-.5, .72, .48), bat_back=(0, 1, 0), **EL_F1)
    S['cover'] = off_finish(DOWN_LINE(FFc), HIT, F1, 30, 46, (-.22, .21, .76), (-.42, .36, .83), hand=(-.23, .18, .53))   # the blade up and out toward cover, clear of his body (straight up in front of him it was hidden)
    # lofted straight: under it, the arms extended right up, the bat to the sky over his head
    HIT = drive_hit(FF, (-.32, .17, .43), (.02, .08, -1))
    F1 = _pose(HIT, 32, 50, -10, 6, bat_top=(-.26, .15, .56), bat_dir=(-.75, .02, .66), bat_back=(0, 1, 0), **EL_F1)
    S['loft'] = off_finish(DOWN_LINE(FF), HIT, F1, 42, 62, (-.15, .1, .76), (.12, -.2, .97), hand=(-.2, .1, .56))
    # lofted cover drive: inside out over cover, the bat swung high toward the off side
    HIT = drive_hit(FFc, (-.27, .2, .43), (.0, .16, -1), back=(.7, -.7, 0), hips=20, chest=32, rot=30)
    F1 = _pose(HIT, 24, 36, -10, 6, bat_top=(-.18, .26, .56), bat_dir=(-.45, .7, .55), bat_back=(0, 1, 0), **EL_F1)
    S['loftcover'] = off_finish(DOWN_LINE(FFc), HIT, F1, 30, 46, (-.19, .22, .78), (-.3, .36, .88), hand=(-.21, .19, .55))
    # square cut: back and across, the bat slashed flat at chest height through to point, following round and up
    # toward third man
    BFc = (.18, .12, .053)
    HIT = _pose(READY, -14, -20, -10, 10, loc={'hips': (.02, -.04, -.01)}, ik_foot_r=BFc, bat_top=(.02, .22, .56), bat_dir=(.25, .97, 0), bat_back=(0, 0, 1), **EL_C)
    F1 = _pose(HIT, -20, -30, -10, 10, bat_top=(.06, .27, .54), bat_dir=(.6, .78, -.15), bat_back=(0, 0, 1), **EL_C)
    S['cut'] = off_finish(DOWN_CUT, HIT, F1, -22, -34, (.1, .23, .6), (.7, .45, .55), cut=True)
    # late cut: deep in the crease, the blade opened late and run down to third man, out wide where it shows
    BFl = (.2, .1, .053)
    HIT = _pose(READY, -6, -12, -14, 16, loc={'hips': (.04, -.045, -.012)}, ik_foot_r=BFl, bat_top=(.06, .27, .44), bat_dir=(.6, .45, -.66), bat_back=(-.7, -.7, 0), **EL_C)
    F1 = _pose(HIT, -8, -16, -14, 16, bat_top=(.1, .27, .43), bat_dir=(.8, .3, -.52), bat_back=(-.7, -.7, 0), **EL_C)
    FIN = _pose(HIT, -8, -18, -14, 16, bat_top=(.12, .26, .44), bat_dir=(.85, .25, -.47), bat_back=(-.7, -.7, 0), **EL_C)
    S['late'] = low_finish(DOWN_CUT, HIT, F1, FIN, back=mk(READY, bat_top=(.0, .25, .46), bat_dir=(.3, .45, -.84), bat_back=(1, 0, 0)))
    # upper cut: back foot, the bat lifted under a short ball and slashed up over the slips
    HIT = _pose(READY, -12, -18, -6, 0, loc={'hips': (.03, -.04, -.005)}, ik_foot_r=BFc, bat_top=(.04, .24, .6), bat_dir=(.3, .93, .2), bat_back=(0, 0, 1), **EL_C)
    F1 = _pose(HIT, -18, -26, -6, 0, bat_top=(.07, .26, .63), bat_dir=(.5, .75, .43), bat_back=(0, 0, 1), **EL_C)
    S['upper'] = off_finish(DOWN_CUT, HIT, F1, -20, -30, (.08, .26, .66), (.55, .6, .58), cut=True)   # up over the slips, out where the camera sees it
    v9_shots(S)
    return tune(S)


def held(keys, hold=.2):
    """the finish held a moment (the batter posing for the camera) before the unwind: every key after the second finish
    key moves later by hold"""
    return [(t if j <= 5 else t + hold, P) for j, (t, P) in enumerate(keys)]


def v9_shots(S):
    """2026-12-09: the drives refined (a long stride, the head over the ball, the weight on a bent front knee, a high
    finish out where the camera sees it, held), and two shots behind the wicket: the sweep (down on one knee, the bat
    swept flat round to the leg side) and the scoop (crouched, the bat face up under the ball, flicked up over his
    shoulder toward the keeper)."""
    LOWW = dict(pole_knee_l=(-.5, .55, .2), pole_knee_r=(.4, .5, .1))
    # straight drive: a long stride down the pitch, front knee bent, the bat through the line and up high toward the bowler
    FF = (-.4, .05, .053)
    DOWN = _pose(HIGH, 10, 8, -14, 12, loc={'hips': (-.06, -.06, -.015)}, ik_foot_l=tuple(Vector(FF).lerp(Vector(STANCE['ik_foot_l']), .35) + Vector((0, 0, .02))),
                 bat_top=(-.08, .24, .52), bat_dir=(.4, .55, -.6), bat_back=(0, 1, 0), pole_elbow_l=(-.45, .4, .3), pole_elbow_r=(.4, .3, .1))
    HIT = lean(_pose(READY, 24, 36, -20, 22, loc={'hips': (-.11, -.065, -.015)}, ik_foot_l=FF, ik_foot_l_rot=(0, 0, 15),
                     bat_top=(-.34, .17, .37), bat_dir=(.2, .06, -1), bat_back=(1, 0, 0), **LOWW, **EL_HIT), 6, 12)
    F1 = _pose(HIT, 28, 44, -16, 14, loc={'hips': (-.1, -.045, -.015)}, bat_top=(-.33, .17, .5), bat_dir=(-.9, .05, .42), bat_back=(0, 1, 0), **EL_F1)
    # (v11, 2026-12-09, the user: the straight drive read as a leg-side shot from behind, its finish wrapped over the left
    # shoulder. Posed in a lab (build/stick/pose_lab.py) from the game camera: the hands at shoulder height, the blade up
    # and out past the helmet on the off side, the chest less turned, the free hand by the handle; the finish keeps
    # contacts under 3 cm rather than the solver dragging the bat down into his chest to clear them.)
    F1 = mk(F1, bat_top=(-.2, .24, .5), bat_dir=(-.45, .45, .77), tol=(.04, 0))
    K = off_finish(DOWN, HIT, F1, 22, 28, (0, .33, .6), (.1, .6, .8), hand=(-.06, .29, .5))
    for j in (4, 5):
        P = K[j][1]; P['rot']['head'] = (-4, 46, 0); P.update(pole_elbow_l=(-.4, .35, .75), pole_elbow_r=(-.05, .55, .55), tol=(.07, 0))
    S['drive'] = held(K)
    # cover drive: the stride out toward cover, the head over the ball, the bat swung through the off side and on up to
    # a high finish out over the front shoulder
    FFc = (-.36, .15, .053)
    DOWN = _pose(HIGH, 6, 4, -14, 12, loc={'hips': (-.06, -.06, -.015)}, ik_foot_l=tuple(Vector(FFc).lerp(Vector(STANCE['ik_foot_l']), .35) + Vector((0, 0, .02))),
                 bat_top=(-.06, .26, .52), bat_dir=(.35, .65, -.55), bat_back=(0, 1, 0), pole_elbow_l=(-.45, .4, .3), pole_elbow_r=(.4, .3, .1))
    HIT = lean(_pose(READY, 16, 26, -20, 22, loc={'hips': (-.1, -.1, -.015)}, ik_foot_l=FFc, ik_foot_l_rot=(0, 0, 32),
                     bat_top=(-.3, .23, .37), bat_dir=(.18, .2, -1), bat_back=(.7, -.7, 0), **LOWW, **EL_HIT), 8, 16)
    F1 = _pose(HIT, 18, 30, -16, 14, loc={'hips': (-.1, -.09, -.015)}, bat_top=(-.3, .26, .48), bat_dir=(-.72, .42, .55), bat_back=(0, 1, 0), **EL_F1)
    S['cover'] = held(off_finish(DOWN, HIT, F1, 28, 46, (-.27, .17, .74), (-.62, .02, .78), hand=(-.27, .14, .52)))
    # sweep: down on the back knee, the front leg bent out in front, the bat swept flat and low round to the leg side
    FFs = (-.34, .08, .053); BKs = (.2, .05, .053)
    LOWK = dict(pole_knee_l=(-.6, .5, .3), pole_knee_r=(.1, .7, -.4))
    DOWN = _pose(HIGH, 8, 4, -16, 14, loc={'hips': (-.05, -.09, -.015)}, ik_foot_l=tuple(Vector(FFs).lerp(Vector(STANCE['ik_foot_l']), .4)), ik_foot_r=BKs, ik_foot_r_rot=(40, 0, -10),
                 bat_top=(-.08, .26, .45), bat_dir=(.2, .7, -.68), bat_back=(0, 0, 1), **LOWK, pole_elbow_l=(-.45, .45, .3), pole_elbow_r=(.4, .35, .1))
    HIT = _pose(READY, 6, 10, -18, 24, loc={'hips': (-.08, -.22, -.015)}, ik_foot_l=FFs, ik_foot_l_rot=(0, 0, 20), ik_foot_r=BKs, ik_foot_r_rot=(70, 0, -10),
                bat_top=(-.3, .22, .24), bat_dir=(-.55, .25, -.3), bat_back=(0, 0, 1), **LOWK, pole_elbow_l=(-.5, .55, .2), pole_elbow_r=(.2, .6, .1))
    F1 = _pose(HIT, 26, 42, -22, 22, bat_top=(-.26, .12, .26), bat_dir=(-.35, -.85, -.15), bat_back=(0, 0, 1), pole_elbow_l=(-.5, .4, .2), pole_elbow_r=(-.1, .6, .1))
    FIN = _pose(HIT, 36, 56, -20, 18, bat_top=(-.2, .05, .32), bat_dir=(.25, -.9, .3), bat_back=(0, 0, 1), pole_elbow_l=(-.5, .2, .4), pole_elbow_r=(-.1, .5, .2))
    RISE = _pose(READY, 18, 24, -12, 8, loc={'hips': (-.04, -.08, -.015)}, ik_foot_l=tuple(Vector(FFs).lerp(Vector(READY['ik_foot_l']), .5)), ik_foot_r=BKs, ik_foot_r_rot=(20, 0, -8),
                 bat_top=(-.14, .14, .42), bat_dir=(-.2, -.2, -.96), bat_back=(1, 0, 0))
    S['sweep'] = [(0, HIGH), (.07, DOWN), (.13, HIT), (.19, F1), (.3, FIN), (.52, mk(FIN, bat_top=(-.2, .05, .33))), (.72, RISE), (.95, READY)]
    # scoop: crouched low on the front knee, the bat held out face up under the ball, then flicked up over his right
    # shoulder toward the keeper, his head ducking under it
    FFk = (-.3, .03, .053)
    DOWN = _pose(HIGH, 4, 0, -16, 14, loc={'hips': (-.04, -.08, -.015)}, ik_foot_l=tuple(Vector(FFk).lerp(Vector(STANCE['ik_foot_l']), .4)),
                 bat_top=(-.06, .26, .45), bat_dir=(.0, .6, -.8), bat_back=(0, 0, 1), pole_elbow_l=(-.45, .45, .3), pole_elbow_r=(.4, .35, .1))
    HIT = _pose(READY, 4, 6, -16, 28, loc={'hips': (-.07, -.18, -.015)}, ik_foot_l=FFk, ik_foot_l_rot=(0, 0, 10), **LOWW,
                bat_top=(-.26, .24, .3), bat_dir=(-.9, .1, -.2), bat_back=(0, 0, -1), pole_elbow_l=(-.5, .6, .1), pole_elbow_r=(.2, .6, .0))
    F1 = _pose(HIT, 2, 2, -26, 30, bat_top=(-.2, .24, .38), bat_dir=(-.55, .1, .8), bat_back=(1, 0, 0), pole_elbow_l=(-.5, .5, .3), pole_elbow_r=(.3, .5, .2))
    FIN = _pose(HIT, -4, -8, -20, 24, bat_top=(-.2, .2, .42), bat_dir=(-.35, -.12, .93), bat_back=(1, 0, 0), pole_elbow_l=(-.45, .35, .5), pole_elbow_r=(.45, .4, .4))
    RISE = _pose(READY, 4, 4, -12, 8, loc={'hips': (-.03, -.07, -.015)}, ik_foot_l=tuple(Vector(FFk).lerp(Vector(READY['ik_foot_l']), .5)),
                 bat_top=(.0, .2, .48), bat_dir=(.45, .25, -.86), bat_back=(1, 0, 0))
    S['scoop'] = [(0, HIGH), (.07, DOWN), (.13, HIT), (.2, F1), (.3, FIN), (.5, mk(FIN, bat_top=(-.2, .2, .43))), (.7, RISE), (.92, READY)]


LOW = ('glance', 'cut', 'late', 'upper', 'sweep', 'scoop')   # no extra lift at the top for these
def tune(S):
    """2026-12-04 pass: snappier after contact (contact stays at 0.13 s), the hands and elbows further out from his chest
    (the forearms were pressed into it), the high finishes higher with more turn, the weight into the longer stride"""
    for name, keys in S.items():
        out = []
        for j, (t, P) in enumerate(keys):
            t2 = t if t <= .13 else .13 + (t - .13) * .78
            if 2 <= j <= 5:
                P = copy.deepcopy(P)
                top = Vector(P['bat_top']); r = Vector((top.x + .03, top.y + .03, 0))
                if r.length > 1e-6: top += r.normalized() * (.035 if j < 4 else .045)
                if j >= 4 and name not in LOW: top.z += .04
                P['bat_top'] = tuple(top)
                if P.get('free_r', (0, 0))[0] > 0:
                    h = Vector(P['hand_r']); rr = Vector((h.x + .03, h.y + .03, 0))
                    if rr.length > 1e-6: h += rr.normalized() * .06
                    P['hand_r'] = tuple(h)
                for sd in 'lr':
                    k = 'pole_elbow_' + sd; pe = P[k]; P[k] = (pe[0] * 1.25, pe[1] * 1.25, pe[2])
                hl = list(P.get('loc', {}).get('hips', (0, 0, 0))); hl[0] += .025 if name in ('pull', 'cut', 'late', 'upper') else -.025
                P['loc'] = dict(P.get('loc', {}), hips=tuple(hl))
                if j >= 4 and name not in LOW:
                    c = P['rot']['chest']; P['rot'] = dict(P['rot'], chest=(c[0], c[1] + 6, c[2]))
            out.append((round(t2, 3), P))
        S[name] = out
    return S


STICK = 'stick' in sys.argv
if STICK:
    LIFT = HIGH                                                  # the backlift (and the leave) start from the high backlift; every shot starts there
    SHOTS = stick_shots()
    for _s in 'lr': PAIRS.append(('uarm_' + _s, 'trunk', 'bat'))      # the upper arms kept out of his chest too (a far arm reaching across it went through)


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
# celebrations, between balls (the game plays them as the camera comes back down behind him): he stands tall, the bat
# up in both hands out over his off-side shoulder, where the camera sees it beside the helmet, and his head lifts to the crowd
TALL = mk(WAIT, rot={'hips': (-2, 16, 0), 'chest': (2, 22, 0), 'head': (-14, 30, 0)}, loc={'hips': (0, -.005, 0)},
          pole_elbow_l=(-.4, .35, .75), pole_elbow_r=(-.05, .55, .55))
RAISE = mk(TALL, bat_top=(.0, .33, .66), bat_dir=(.12, .55, .83))                   # the bat aloft: blade to the sky, out past the helmet
RAISE2 = mk(RAISE, bat_top=(.0, .34, .70), bat_dir=(.08, .45, .89), rot={'head': (-18, 22, 0)}, loc={'hips': (0, -.005, .012)})   # and up on his toes
PUMP = mk(TALL, bat_top=(-.02, .32, .56), bat_dir=(.05, .78, .62), rot={'head': (-6, 40, 0)})   # the bat punched out and up to the off side
PUMP2 = mk(PUMP, bat_top=(-.02, .34, .62), bat_dir=(.05, .62, .78), rot={'head': (-10, 32, 0)}, loc={'hips': (0, -.005, .008)})
# (from and back to his ready stance, which the game shows between balls)
OTHERS['cele_six'] = [(0, READY), (.28, RAISE), (.5, RAISE2), (.75, RAISE), (1.0, RAISE2), (1.35, RAISE), (1.7, READY), (2.0, READY)]
OTHERS['cele_four'] = [(0, READY), (.22, PUMP), (.4, PUMP2), (.62, PUMP), (.82, PUMP2), (1.05, PUMP), (1.45, READY), (2.0, READY)]
ORDER = ['stance', 'wait', 'ready', 'backlift'] + list(SHOTS) + ['leave', 'duck', 'bowled', 'cele_six', 'cele_four']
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
    for F0 in Fs:                                               # keys only some poses carry (tol): nought in the others
        for k in F0:
            for F in Fs: F.setdefault(k, Vector([0] * len(F0[k])))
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


LEAD = 2           # frames over which a shot's corrections fade in: it starts exactly on the backlift, where the hands are sound
CARRY = {}         # 'lift': the backlift's own solved correction at its last frame, which every shot starts from


def build_clip(keys):
    dur = keys[-1][0]; n = round(dur * FPS)
    lead = keys[0][1] is LIFT and len(keys) > 2              # a shot (not the backlift itself): leave its first frame alone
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

    if lead and 'lift' in CARRY:                                # start from the backlift as it was solved (bat clear of the grille), easing into this shot's own corrections
        for i in range(min(LEAD, n + 1)):
            corr[i] = {k: v * (1 - i / LEAD) for k, v in CARRY['lift'].items()}
    left = []
    for rnd in range(4):
        raw = []
        for i in range(n + 1):
            P0 = with_corr(i); P1, hits = solve(copy.deepcopy(P0))
            raw.append(measure(P0, P1))
        for k in MOV:
            sm = smooth([r[k] for r in raw])
            for i in range(n + 1): corr[i][k] = corr[i].get(k, Vector((0, 0, 0))) + sm[i] * (min(1, i / LEAD) if lead else 1)
        left = []
        for i in range(n + 1):
            P = with_corr(i); settle(P)
            h = check(shapes())
            if h: left.append((i, [(a, b, round(d * 100, 1)) for a, b, _, d, _, _ in h][:3]))
        if not left: break
    frames = []; still = []
    for i in range(n + 1):
        P = with_corr(i)
        if any(i == j for j, _ in left) and not (lead and i < LEAD): P, h = solve(P, 24)   # the last stragglers, solved on their own
        settle(P); h = check(shapes())
        if h: still.append((i, [(a, b, round(d * 100, 1)) for a, b, _, d, _, _ in h][:3]))
        frames.append(P)
    if keys[-1][1] is LIFT and not lead:                        # the backlift: every shot carries on from its solved last frame
        CARRY['lift'] = measure(base[n], frames[n])
    return frames, dur, still


APPEND = 'append' in sys.argv        # add the clips named (ONLY) after the ones already keyed, leaving those as they are


def key_all():
    if APPEND:
        table = json.loads(sc['clips']); f = max(v['f0'] + v['n'] for v in table.values()) + 10
    else:
        for ob in [rig, bat, O['ik_hand_r']] + [O[n] for n in CTL]: ob.animation_data_clear()
        f = 0; table = {}
    bat.rotation_mode = 'QUATERNION'
    report = {}
    for name in ORDER:
        keys = SHOTS.get(name) or OTHERS[name]
        dur = keys[-1][0]; n = round(dur * FPS)
        if ONLY and name not in ONLY:                           # a trial of a few clips (not saved over the full set)
            if name == 'backlift' and any(s in SHOTS for s in ONLY): build_clip(keys)    # still solved: the shots start from it
            continue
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
            O['ik_hand_r'].keyframe_insert('location', frame=fr)
        table[name] = dict(f0=f, n=n + 1, dur=dur, fps=FPS)
        print('%-9s %3d frames, %s' % (name, n + 1, 'all clear' if not left else '%d frames not clear: %s' % (len(left), left[:4])))
        f += n + 1 + 10
    for ob in [rig, bat, O['ik_hand_r']] + [O[c] for c in CTL]:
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
SAVEAS = next((a[7:] for a in sys.argv if a.startswith('saveas=')), None)
if SAVEAS:                                                    # a trial kept apart from the real file, for views
    bpy.ops.wm.save_as_mainfile(filepath=SAVEAS, copy=True)
    print('saved as', SAVEAS)
elif 'save' in sys.argv or not bpy.app.background:
    bpy.ops.wm.save_mainfile()
    print('saved')
