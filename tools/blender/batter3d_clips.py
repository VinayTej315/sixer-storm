"""The 3D batter's clips, keyed on one timeline in art/3d/Sixer_Storm_Batter_v2.blend.

Run inside Blender with that file open (live, or headless through run.ps1 with "save" as the last argument):
    exec(open(r'C:/GAME_DEV/2D cricket game/tools/blender/batter3d_clips.py').read())

The rig (hero_rig) is animated through controls: root/hips/chest/head bones directly, the bat object (both hands are IK'd
to its handle), the feet (IK targets) and the knee/elbow poles. Poses are written in his own frame (the model's): he
faces +Y (the off side, for a right-hander), the bowler is at -X, the keeper at +X, z up, 1.0 = his height.

Clip timing matches the game's clips (rig_clips.py): a shot starts from the top of the backlift, the bat meets the ball
at 0.13 s, the high finish is reached at 0.5 s and held to 0.72 s, then he relaxes by 1.1 s.
CLIPS (written to the scene as a custom property) gives each clip's first frame, length and fps.
"""
import bpy, math, copy, json, sys
from mathutils import Vector, Matrix, Quaternion

FPS = 30
O = bpy.data.objects; sc = bpy.context.scene; rig = O['hero_rig']; bat = O['bat']
CTL = ['ik_foot_r', 'ik_foot_l', 'pole_knee_r', 'pole_knee_l', 'pole_elbow_r', 'pole_elbow_l']
D = math.radians
V = lambda *a: Vector(a)
UP = V(0, 0, 1); KEEP = V(1, 0, 0); BOWLER = V(-1, 0, 0); OFF = V(0, 1, 0); LEG = V(0, -1, 0)
BATL = .425


def mk(base, **kw):
    P = copy.deepcopy(base)
    for k, v in kw.items():
        P[k] = dict(P[k], **v) if k in ('rot', 'loc') else v
    return P


def batv(top, d):
    """the bat from its handle top, pointing along d (the toe end)"""
    d = Vector(d).normalized(); top = Vector(top); return tuple(top), tuple(top + d * BATL)


def pose(P):
    pb = rig.pose.bones
    for b in ('root', 'hips', 'chest', 'head'):
        pb[b].location = (0, 0, 0); pb[b].rotation_euler = (0, 0, 0)
    for b, v in P.get('rot', {}).items(): pb[b].rotation_euler = tuple(D(a) for a in v)
    for b, v in P.get('loc', {}).items(): pb[b].location = v
    for n in CTL:
        if n in P: O[n].location = P[n]
    for n in ('ik_foot_r', 'ik_foot_l'):
        O[n].rotation_euler = tuple(D(a) for a in P.get(n + '_rot', (0, 0, 0)))
    top, toe = Vector(P['bat_top']), Vector(P['bat_toe'])
    z = (top - toe).normalized(); y = Vector(P.get('bat_back', (1, 0, 0))); y = y - z * y.dot(z)
    if y.length < 1e-4: y = Vector((0, 0, 1)) - z * z.z
    y.normalize(); x = y.cross(z)
    M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = top; bat.matrix_basis = M


# ---------------------------------------------------------------- the poses
STANCE = dict(rot={'hips': (-3, 10, 0), 'chest': (-5, 14, 0), 'head': (6, 52, 0)}, loc={'hips': (0, -.055, .02)},
              ik_foot_l=(-.125, -.005, .053), ik_foot_r=(.095, .0, .053), ik_foot_l_rot=(0, 0, 8), ik_foot_r_rot=(0, 0, -5),
              pole_knee_l=(-.25, .5, .2), pole_knee_r=(.25, .5, .2), pole_elbow_l=(-.45, .3, .45), pole_elbow_r=(.35, .0, .2),
              bat_top=(0.0, .095, .405), bat_toe=(.07, .15, .0), bat_back=(1, 0, 0))
WAIT = mk(STANCE, rot={'hips': (-3, 14, 0), 'chest': (-5, 14, 0), 'head': (2, 40, 0)}, loc={'hips': (0, -.02, .0)},
          ik_foot_l=(-.11, -.01, .053), ik_foot_r=(.085, .0, .053), bat_top=(.0, .10, .43), bat_toe=(.05, .14, .0))
READY = mk(STANCE, rot={'hips': (-4, 9, 0), 'chest': (-7, 12, 0), 'head': (8, 55, 0)}, loc={'hips': (0, -.065, .025)},
           bat_top=(.015, .09, .42), bat_toe=(.12, .14, .02))
LIFT = mk(STANCE, rot={'hips': (-3, 4, 0), 'chest': (-6, 2, 0), 'head': (8, 68, 0)}, loc={'hips': (.015, -.055, .02)},
          bat_top=(.10, .05, .48), bat_toe=tuple(V(.10, .05, .48) + V(.5, .3, .8).normalized() * BATL), pole_elbow_l=(-.3, .35, .55), pole_elbow_r=(.5, -.1, .4))
ADMIRE = mk(WAIT, rot={'hips': (-4, 22, 0), 'chest': (-4, 26, 0), 'head': (0, 38, 0)}, bat_top=(-.02, .08, .44), bat_toe=(.02, .16, .02))


def shot(d, contact_top, contact_toe, front=None, back=None, body=None, finish=None, lofted=False, horiz=False):
    """A shot along d (where the ball goes). front/back: where the front (left) and back (right) feet go.
    body: hips/chest/head rotations at contact. finish: (top, toe direction) of the high finish."""
    d = Vector(d).normalized(); flat = Vector((d.x, d.y, 0)).normalized()
    body = body or {}
    hit_rot = {'hips': body.get('hips', (-14, 18, 6)), 'chest': body.get('chest', (-22, 26, 10)), 'head': body.get('head', (16, 36, 0))}
    feet = {}
    if front: feet['ik_foot_l'] = front
    if back: feet['ik_foot_r'] = back
    hips_loc = body.get('loc', (-.075, -.07, .02))
    HIT = mk(STANCE, rot=hit_rot, loc={'hips': hips_loc}, bat_top=contact_top, bat_toe=contact_toe, bat_back=tuple(-flat),
             pole_elbow_l=tuple(V(-.4, .3, .45) + flat * .25), pole_elbow_r=tuple(V(.2, .3, .15) + flat * .2),
             ik_foot_l_rot=(0, 0, 20), ik_foot_r_rot=(10, 0, -5), **feet)
    top = Vector(contact_top)
    # downswing: the bat comes down through horizontal behind the hands
    swing_back = (-flat * (.55 if horiz else .45) + KEEP * .15 + UP * (.9 if horiz else .95)).normalized()
    DOWN = mk(HIT, rot={k: tuple(a * .6 + b * .4 for a, b in zip(v, LIFT['rot'][k])) for k, v in hit_rot.items()},
              loc={'hips': tuple(a * .6 + b * .4 for a, b in zip(hips_loc, LIFT['loc']['hips']))},
              bat_top=tuple(top.lerp(V(*LIFT['bat_top']), .45) + UP * .03), bat_toe=tuple(top.lerp(V(*LIFT['bat_top']), .45) + UP * .03 + swing_back * BATL))
    if front: DOWN['ik_foot_l'] = tuple(V(*front).lerp(V(*STANCE['ik_foot_l']), .25) + UP * .02)
    # follow-through: on along the line, rising
    f1top = top + flat * .05 + UP * (.12 if not horiz else .06)
    h1, c1 = [v + w for v, w in zip(hit_rot['hips'], (2, 10, -2))], [v + w for v, w in zip(hit_rot['chest'], (6, 14, -4))]
    F1 = mk(HIT, rot={'hips': tuple(h1), 'chest': tuple(c1), 'head': (hit_rot['head'][0] - 6, max(0, 88 - h1[1] - c1[1]), 0)},
            bat_top=tuple(f1top), bat_toe=tuple(f1top + (flat + UP * (.9 if lofted else .55)).normalized() * BATL), ik_foot_r_rot=(25, 0, -5))
    ftop, fdir = finish if finish else ((-.08, .03, .66 if lofted else .62), (.4, -.4, .85))
    F2 = mk(F1, rot={'hips': (-8, 30, 2), 'chest': (-6, 40, 2), 'head': (4, 18, 0)}, loc={'hips': tuple(V(*hips_loc) + V(.005, .015, 0))},
            bat_top=ftop, bat_toe=tuple(V(*ftop) + V(*fdir).normalized() * BATL), bat_back=(0, 1, 0), pole_elbow_l=(-.3, .3, .9), pole_elbow_r=(-.2, .5, .6), ik_foot_r_rot=(30, 0, -5))
    mid = V(*F1['bat_top']).lerp(V(*ftop), .5) + UP * .03
    MID = mk(F2, rot=F1['rot'], bat_top=tuple(mid), bat_toe=tuple(mid + (V(*fdir).normalized() + flat * .8 + UP * .4).normalized() * BATL))
    REL = mk(ADMIRE, ik_foot_l=HIT.get('ik_foot_l', STANCE['ik_foot_l']), ik_foot_r=HIT.get('ik_foot_r', STANCE['ik_foot_r']))
    return [(0, LIFT), (.07, DOWN), (.13, HIT), (.22, F1), (.34, MID), (.5, F2), (.72, F2), (1.1, REL)]


FRONT = (-.245, .03, .053)
SHOTS = {
    'drive': shot(BOWLER, (-.15, .10, .40), (-.21, .14, -.02), front=FRONT),
    'loft': shot(BOWLER, (-.17, .10, .43), (-.26, .15, .03), front=FRONT, lofted=True,
                 body={'hips': (-12, 20, 8), 'chest': (-18, 30, 12), 'head': (12, 36, 0)}),
    'cover': shot((-.7, .7, 0), (-.12, .17, .40), (-.17, .23, -.01), front=(-.22, .09, .053),
                  body={'hips': (-16, 10, 4), 'chest': (-24, 16, 8), 'head': (18, 32, 0)}, finish=((-.06, .06, .60), (.35, -.3, .9))),
    'flick': shot((-.6, -.8, 0), (-.17, .05, .40), (-.21, .08, -.01), front=(-.23, -.01, .053),
                  body={'hips': (-12, 30, 6), 'chest': (-18, 42, 8), 'head': (14, 34, 0)}, finish=((-.06, -.04, .58), (.6, -.3, .75))),
    'glance': shot((.6, -.8, 0), (-.09, .05, .38), (-.11, .08, -.03), front=(-.18, .0, .053),
                   body={'hips': (-12, 20, 2), 'chest': (-18, 26, 4), 'head': (16, 30, 0)}, finish=((-.02, .0, .46), (.75, -.45, .45))),
    'cut': shot(OFF, (-.02, .13, .42), (-.31, .38, .30), back=(.11, .09, .053), horiz=True,
                body={'loc': (.02, -.075, .0), 'hips': (-10, 2, -4), 'chest': (-14, -4, -6), 'head': (10, 40, 0)}, finish=((-.04, .06, .44), (-.35, -.5, .75))),
    'late': shot((.7, .7, 0), (.03, .14, .37), (.29, .41, .21), back=(.12, .08, .053), horiz=True,
                 body={'loc': (.03, -.08, .0), 'hips': (-12, -4, -4), 'chest': (-16, -10, -6), 'head': (14, 20, 0)}, finish=((.05, .12, .40), (.55, .35, .55))),
    'pull': shot(LEG, (-.03, .03, .44), (-.39, -.01, .30), back=(.12, .05, .053), horiz=True,
                 body={'loc': (.02, -.06, .02), 'hips': (-6, 38, 0), 'chest': (-8, 52, 0), 'head': (6, 30, 0)}, finish=((-.02, -.08, .52), (.6, -.3, .55))),
}
# the late cut and glance are dabs: the finish is low and short (no high wrap)

OTHERS = {
    'stance': [(0, STANCE), (1.6, STANCE)],
    'ready': [(0, READY), (.4, mk(READY, loc={'hips': (0, -.072, .025)}, bat_toe=(.12, .14, .06))), (.8, READY), (1.2, mk(READY, loc={'hips': (0, -.07, .025)}, bat_toe=(.12, .14, .05))), (1.6, READY)],
    'wait': [(0, WAIT), (.8, mk(WAIT, rot={'head': (0, 20, 0)})), (1.6, mk(WAIT, rot={'head': (4, 56, 0)}, bat_toe=(.07, .14, .03))), (2.4, mk(WAIT, rot={'head': (2, 46, 0)})), (3.2, WAIT)],
    'backlift': [(0, READY), (.3, LIFT)],
    'leave': [(0, LIFT), (.2, mk(LIFT, bat_top=(.0, .02, .62), bat_toe=(.10, .02, 1.04), rot={'head': (14, 60, 0)})), (.9, mk(LIFT, bat_top=(.0, .02, .63), bat_toe=(.10, .02, 1.05), rot={'head': (10, 80, 0)})),
              (1.3, READY)],
    'duck': [(0, READY), (.35, mk(READY, rot={'hips': (-12, 8, 0), 'chest': (-22, 8, 0), 'head': (26, 40, 0)}, loc={'hips': (.02, -.17, .06)},
                                   bat_top=(.05, .12, .26), bat_toe=(.25, .12, -.08) if False else (.30, .25, .05)))],
    'bowled': [(0, READY), (.3, mk(WAIT, rot={'hips': (-10, 12, 0), 'chest': (-30, 10, 0), 'head': (34, 48, 0)}, bat_top=(-.02, .12, .34), bat_toe=(.0, .20, -.06))),
               (.7, mk(WAIT, rot={'hips': (-12, 12, 0), 'chest': (-34, 8, 0), 'head': (38, 44, 0)}, loc={'hips': (0, -.07, .0)}, bat_top=(-.02, .12, .32), bat_toe=(.0, .21, -.07)))],
}
ORDER = ['stance', 'wait', 'ready', 'backlift'] + list(SHOTS) + ['leave', 'duck', 'bowled']


def build():
    for ob in [rig, bat] + [O[n] for n in CTL]: ob.animation_data_clear()
    bat.rotation_mode = 'QUATERNION'
    f = 0; table = {}
    for name in ORDER:
        keys = SHOTS.get(name) or OTHERS[name]
        dur = keys[-1][0]; n = round(dur * FPS); table[name] = dict(f0=f, n=n + 1, dur=dur, fps=FPS)
        prev = None
        for t, P in keys:
            fr = f + round(t * FPS); sc.frame_set(fr); pose(P)
            q = bat.matrix_basis.to_quaternion()
            if prev is not None and prev.dot(q) < 0: q.negate()
            bat.rotation_quaternion = q; prev = q.copy()
            for b in ('root', 'hips', 'chest', 'head'):
                rig.pose.bones[b].keyframe_insert('location', frame=fr); rig.pose.bones[b].keyframe_insert('rotation_euler', frame=fr)
            bat.keyframe_insert('location', frame=fr); bat.keyframe_insert('rotation_quaternion', frame=fr)
            for c in CTL: O[c].keyframe_insert('location', frame=fr); O[c].keyframe_insert('rotation_euler', frame=fr)
        f += n + 10                                     # a gap between clips
    for ob in [rig, bat] + [O[c] for c in CTL]:         # smooth in and out of each key
        ad = ob.animation_data
        if not ad or not ad.action: continue
        try: fcs = ad.action.layers[0].strips[0].channelbags[0].fcurves
        except Exception: fcs = ad.action.fcurves
        for fc in fcs:
            for k in fc.keyframe_points: k.interpolation = 'BEZIER'; k.easing = 'AUTO'
    sc['clips'] = json.dumps(table); sc.frame_start, sc.frame_end = 0, f; sc.render.fps = FPS
    return table


TABLE = build()
print('clips', TABLE)
if sys.argv[-1] == 'save' or bpy.app.background is False:
    bpy.ops.wm.save_mainfile()
