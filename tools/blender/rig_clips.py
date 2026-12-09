"""Animation clips for the Sixer Storm characters (see rig_solve for the pose controls).

A clip is dict(fps, dur, loop, keys | fn, base, box, marks):
  keys   [(time, {control: value}), ...]: controls carry forward from key to key, motion is smoothed between them
  fn     u (0..1 through the clip) -> {control: value}, for cycles that are easier to write as formulas
  marks  named moments (seconds) the game lines up with events, e.g. the ball leaving the hand

Batter: the root never turns. +Y is the off side (the way the chest faces in the stance), -X is down the pitch
toward the bowler, +X is back toward the keeper. The batting camera ('rear') looks from the keeper's side.
Everyone else faces +Y; the bowler bowls toward +Y.
"""
import math

S, Co, PI = math.sin, math.cos, math.pi
BOX = (1.5, 1.5, (.5, .86))        # default frame: width, height (units) and where the feet's root sits in it
BBOX = (1.8, 1.8, (.5, .88))       # batter: room for the bat above the head and out to the sides
WIDE = (2.9, 1.5, (.5, .86))       # dives


def hold(fps, dur, keys, **kw):
    return dict(fps=fps, dur=dur, keys=keys, **kw)


def cyc(fps, dur, fn, **kw):
    return dict(fps=fps, dur=dur, loop=True, fn=fn, **kw)


# ================================================================ batter
# Movement modelled on mobile cricket games (Cricket League gameplay was the reference): between balls he stands easy
# with the bat down in front; as the bowler runs in he crouches side-on with the bat held high and still; the shot is a
# stride and a fast, straight downswing (contact at 0.13 s), a full follow-through finishing high over the shoulder that
# is held, and then he relaxes and watches the ball with the bat lowered. The bat is the size it is in the batting
# renders: bottom hand to toe about 0.38 of his height.
STANCE = dict(fr=(.09, 0, 0), fl=(-.09, 0, 0), fyr=0, fyl=8, hip=(0, .01, -.06), pel=(14, 0, 8), che=(24, 0, 4), hed=(-20, 0, 64),
              bat=((-.07, .23, .36), (.17, -.13, -.453), 0), kr=(.1, 1, 0), kl=(-.1, 1, 0))
WAIT = dict(hip=(0, .01, -.02), pel=(6, 0, 10), che=(10, 0, 8), hed=(-8, 0, 52), fr=(.085, 0, 0), fl=(-.09, .02, 0), fyl=14,
            bat=((-.03, .25, .37), (-.04, .26, -.965), 0))
READY_B = dict(hip=(0, .01, -.05), pel=(9, 0, 8), che=(14, 0, 2), hed=(-13, 0, 66), bat=((.08, .13, .5), (.34, .04, .94), 0))   # bat up, angled back toward the keeper: seen beside the helmet from either end
LIFT = dict(READY_B, hip=(.012, .01, -.048), che=(12, 0, -8), bat=((.11, .12, .55), (.52, .06, .85), 0))
ADMIRE = dict(hip=(-.03, .01, -.025), pel=(6, 0, 18), che=(8, 0, 14), hed=(-6, 0, 30), bat=((-.06, .22, .38), (-.08, .24, -.967), 0))


# between balls and through the run-up: a classic batting stance. Side-on, feet a little more than shoulder width apart
# along the crease, knees flexed and the back a little bent forward over them, head level and turned to the bowler; the
# bat grounded just behind the back toe with both hands together at the top of the handle by the waist. While he waits he
# taps the bat now and then; as the bowler gets close he sinks a touch and lifts the bat just off the ground, and the
# backlift starts only when the ball is bowled.
GUARD = dict(fr=(.115, -.01, 0), fl=(-.105, .015, 0), fyr=0, fyl=14, hip=(.008, .01, -.07), pel=(15, 0, 7), che=(20, 0, 6), hed=(-14, 0, 66),
             kr=(.3, 1, 0), kl=(-.1, 1, 0), er=(.6, -.5, -.6), el=(-.3, -.6, -.7), bat=((.03, .13, .37), (.17, -.04, -.985), 0))


def _wait(u):
    b = S(2 * PI * u); tap = .5 - .5 * Co(2 * PI * min(1, max(0, (u - .62) / .22)))         # one slow, smooth tap of the bat
    return dict(GUARD, hip=(.008 + .003 * b, .01, -.07 + .003 * S(4 * PI * u)), che=(20 + 1.2 * b, 0, 6), hed=(-14 + 1.2 * S(4 * PI * u), 0, 66 + 1.5 * b),
                bat=((.03, .13, .37 + .02 * tap), (.17 + .1 * tap, -.04, -.985), 0))


def _ready(u):
    w = S(2 * PI * u)                                      # set: knees a little deeper, the bat lifted just off the ground and very still
    return dict(GUARD, hip=(.008, .01, -.085 + .003 * w), pel=(17, 0, 7), che=(22, 0, 5), bat=((.04, .13, .39 + .003 * w), (.3, -.05, -.953), 0))


def drive_body(d, i):
    """The body moves with the shot (the reference: Stick Cricket Premier League): a longer stride, the hips driving
    through over the front knee and sinking into it at impact, more lean, the head down on the ball at contact, the back
    heel coming up as he pivots through. Applied to each shot's body keys (i: 0 downswing, 1 impact, 2-4 follow-through)."""
    d = dict(d)
    if 'hip' in d:
        x, y, z = d['hip']; d['hip'] = (x * 1.6, y * 1.25, max(-.11, z * (1.45 if i <= 1 else 1.1)))
    if 'fl' in d:
        f0 = STANCE['fl']; f = d['fl']; d['fl'] = tuple(f0[k] + (f[k] - f0[k]) * 1.5 for k in range(3))
    for part in ('pel', 'che'):
        if part in d:
            p, r, yw = d[part]; d[part] = (p * (1.3 if i <= 1 else 1.1), r, yw * 1.1)
    if 'fpr' in d:
        d['fpr'] = min(50, d['fpr'] * 1.6)
    if i == 1:                                             # eyes on the ball at contact
        p, r, yw = d.get('hed', (12, 0, 40)); d['hed'] = (p + 8, r, yw)
    return d


def shot(k1, hit, k3, k4, end, body):
    """From the ready position: downswing, impact at 0.13 s, follow-through, high finish at 0.5 s held to 0.72 s, then relax."""
    ks = [(0, dict(READY_B))]; moved = (0, 0, 0)
    for i, (t, bat, extra) in enumerate(zip((.07, .13, .22, .34, .5), (k1, hit, k3, k4, end), body)):
        d = drive_body(extra, i)
        if 'hip' in extra:                                  # the bat travels with the hips' extra drive, so his hands stay on it
            moved = tuple(d['hip'][k] - extra['hip'][k] for k in range(3))
        g, dr, fc = bat; d['bat'] = ((g[0] + moved[0], g[1] + moved[1], g[2] + moved[2]), dr, fc); ks.append((t, d))
    ks += [(.72, {}), (1.1, dict(ADMIRE))]
    return dict(fps=30, dur=1.1, keys=ks, base=STANCE, box=BBOX, marks={'hit': .13})


BAT = {
    'stance': cyc(10, 1.6, lambda u: dict(STANCE), base=STANCE, box=BBOX),
    'wait': cyc(20, 3.2, _wait, base=STANCE, box=BBOX),
    'ready': cyc(20, 1.6, _ready, base=STANCE, box=BBOX),
    # the backlift, from the stance as the ball is bowled: up and back toward the keeper, ready to come down
    'backlift': hold(30, .3, [(0, _ready(0)), (.3, LIFT)], base=STANCE, box=BBOX),
    # straight drive, back past the bowler
    'drive': shot(((.03, .2, .47), (.95, .1, .15), 0), ((-.17, .2, .37), (-.12, .03, -.99), 0), ((-.24, .22, .5), (-.6, .45, .35), 0),
                  ((-.13, .25, .6), (-.3, .6, .74), 0), ((-.1, .1, .56), (0, -.75, .66), 0),
                  [dict(hip=(-.04, .015, -.045), pel=(10, 0, 25), che=(16, 0, 20), fl=(-.17, .03, .03)),
                   dict(hip=(-.08, .02, -.05), pel=(12, 0, 40), che=(18, 0, 28), fl=(-.2, .03, 0), fyl=45, fpr=25, hed=(15, 0, 40)),
                   dict(che=(10, 0, 40)), dict(hip=(-.08, .02, -.03), che=(6, 0, 48)), dict(hed=(-10, 0, 25), che=(0, 0, 50))]),
    # cover drive, through the off side in front of square
    'cover': shot(((.04, .22, .47), (.9, .25, .15), 0), ((-.1, .29, .37), (-.08, .1, -.99), 0), ((-.2, .32, .5), (-.55, .5, .4), 0),
                  ((-.12, .28, .6), (-.3, .6, .74), 0), ((-.1, .13, .56), (-.1, -.7, .7), 0),
                  [dict(hip=(-.03, .03, -.045), pel=(10, 0, 12), che=(16, 0, 10), fl=(-.14, .08, .03)),
                   dict(hip=(-.06, .06, -.05), pel=(13, 0, 22), che=(20, 0, 14), fl=(-.16, .1, 0), fyl=30, fpr=25, hed=(15, 0, 30)),
                   dict(che=(12, 0, 22)), dict(hip=(-.06, .05, -.03), che=(6, 0, 28)), dict(hed=(-8, 0, 20), che=(2, 0, 32))]),
    # square cut: horizontal bat, off the back foot
    'cut': shot(((.12, .24, .56), (.75, .35, .45), 0), ((.03, .29, .5), (.2, .97, -.1), 0), ((-.03, .28, .52), (-.55, .8, .1), 0),
                ((-.1, .2, .58), (-.8, .25, .55), 0), ((-.11, .14, .54), (-.25, -.6, .76), 0),
                [dict(hip=(.03, .04, -.04), pel=(12, 0, 0), che=(18, 0, -8), fl=(-.1, .02, 0)),
                 dict(hip=(.04, .06, -.05), pel=(14, 0, -5), che=(22, 0, -8), hed=(5, 0, 25)),
                 dict(che=(12, 0, 5)), dict(che=(8, 0, 18)), dict(che=(4, 0, 28), hed=(-5, 0, 10))]),
    # late cut, dabbed fine behind point
    'late': shot(((.1, .24, .56), (.5, .5, .5), 0), ((.12, .33, .42), (.55, .75, -.35), 0), ((.13, .34, .4), (.72, .6, -.33), 0),
                 ((.12, .33, .42), (.8, .5, -.3), 0), ((.1, .3, .45), (.85, .4, -.2), 0),
                 [dict(hip=(.03, .02, -.05), che=(18, 0, -8)), dict(hip=(.05, .03, -.07), pel=(12, 0, -4), che=(22, 0, -15), hed=(10, 0, 10)),
                  dict(), dict(hed=(8, 0, -20)), dict(hed=(5, 0, -35))]),
    # pull: swivel and swing across the line to the leg side
    'pull': shot(((.05, .2, .6), (.6, .7, .4), 0), ((-.16, .08, .56), (-.15, .98, .05), 0), ((-.2, 0, .57), (-.9, .4, .1), 0),
                 ((-.12, -.02, .58), (-.3, -.9, .3), 0), ((-.1, .06, .56), (.05, -.8, .6), 0),
                 [dict(hip=(.02, 0, -.04), pel=(6, 0, 30), che=(8, 0, 25), fl=(-.1, -.03, 0), fyl=50),
                  dict(pel=(4, 0, 45), che=(6, 0, 35), hed=(0, 0, -10), fpr=20, fyr=40),
                  dict(che=(6, 0, 45)), dict(pel=(4, 0, 52), che=(4, 0, 50)), dict(pel=(2, 0, 55), che=(2, 0, 50), hed=(0, 0, -30))]),
    # flick off the pads through midwicket
    'flick': shot(((.02, .2, .48), (.9, .1, .2), 0), ((-.13, .13, .37), (-.1, -.05, -.99), 0), ((-.2, .02, .48), (-.65, -.5, .2), 0),
                  ((-.13, -.04, .58), (-.45, -.6, .66), 0), ((-.08, .02, .57), (-.05, -.75, .66), 0),
                  [dict(hip=(-.03, 0, -.045), pel=(10, 0, 28), che=(14, 0, 22), fl=(-.15, -.02, .03)),
                   dict(hip=(-.06, 0, -.05), pel=(10, 0, 45), che=(15, 0, 35), fl=(-.17, -.03, 0), fyl=50, fpr=20, hed=(15, 0, 35)),
                   dict(che=(10, 0, 45)), dict(che=(6, 0, 50)), dict(che=(4, 0, 52), hed=(-5, 0, 5))]),
    # leg glance, fine
    'glance': shot(((0, .18, .45), (.6, 0, -.3), 0), ((-.08, .1, .38), (.05, -.2, -.98), 0), ((-.05, .03, .39), (.3, -.5, -.8), 0),
                   ((-.04, 0, .42), (.5, -.6, -.6), 0), ((-.02, -.02, .45), (.6, -.65, -.45), 0),
                   [dict(hip=(-.02, 0, -.04), pel=(10, 0, 20), che=(16, 0, 12), fl=(-.13, -.03, .02)),
                    dict(hip=(-.04, 0, -.045), pel=(10, 0, 30), che=(18, 0, 20), fl=(-.14, -.04, 0), hed=(18, 0, 30)),
                    dict(), dict(hed=(10, 0, -20)), dict(hed=(5, 0, -45))]),
    # lofted drive: the big one, finishing wrapped over the shoulder
    'loft': shot(((.05, .2, .45), (.9, .1, -.05), 0), ((-.17, .18, .34), (-.25, .03, -.97), 0), ((-.27, .2, .5), (-.65, .45, .5), 0),
                 ((-.13, .22, .62), (-.25, .55, .8), 0), ((-.1, .08, .57), (.05, -.8, .6), 0),
                 [dict(hip=(-.03, 0, -.05), pel=(8, 0, 25), che=(12, 0, 18), fl=(-.16, 0, .03)),
                  dict(hip=(-.05, 0, -.055), pel=(4, 0, 45), che=(8, 0, 30), fl=(-.19, -.02, 0), fyl=50, fpr=30, hed=(12, 0, 40)),
                  dict(che=(0, 0, 40)), dict(hip=(-.04, 0, -.03), che=(-6, 0, 48), hed=(-15, 0, 30)), dict(che=(-10, 0, 52), hed=(-22, 0, 24))]),
    # bowled: freezes, then his head drops; he keeps facing down the pitch (no look back at the camera)
    'bowled': hold(30, .7, [(0, {}), (.3, dict(hed=(26, 0, 48), che=(30, 0, 6), pel=(12, 0, 6), bat=((-.02, .22, .34), (.1, .2, -.975), 0))),
                            (.7, dict(che=(34, 0, 4), hed=(34, 0, 45), hip=(0, .01, -.07)))], base=STANCE, box=BBOX),
    'duck': hold(30, .35, [(0, dict(READY_B)), (.35, dict(hip=(.02, .03, -.17), pel=(25, 0, 5), che=(40, 0, 0), hed=(30, 0, 40), bat=((.05, .3, .28), (.9, .3, -.3), 0)))], base=STANCE, box=BBOX),
    'leave': hold(30, .35, [(0, dict(READY_B)), (.35, dict(hip=(0, 0, -.01), pel=(4, 0, 5), che=(6, 0, 0), hed=(-5, 0, 65), bat=((.1, .1, .58), (.35, -.2, .91), 0)))], base=STANCE, box=BBOX),
}


def _gait(u, A, h, bob, lean, swing, ball=0, bat1=None, arms=True):
    """Shared walk / run cycle. A: stride half-length, h: foot lift, swing: arm swing."""
    p = 2 * PI * u; c = Co(p)
    lr, ll = max(0, -S(p)) ** 1.6, max(0, S(p)) ** 1.6                    # soft lift-off and landing
    d = dict(fr=(.065, A * c, h * lr), fl=(-.065, -A * c, h * ll), fpr=35 * lr, fpl=35 * ll,
             hip=(0, 0, -.012 + bob * Co(2 * p)), pel=(lean, 0, 7 * c), che=(lean * .4, 0, -14 * c), hed=(-lean, 0, 5 * c), ball=ball)
    if arms:
        d['hr'] = (.05, .03 - swing * c, -.16 - .25 * swing * c - .3 * swing); d['hl'] = (-.05, .03 + swing * c, -.16 + .25 * swing * c - .3 * swing)
    if bat1:
        d['bat1'] = bat1; d['hr'] = (.07, .03 - swing * .4 * c, -.2)
    return d


BAT.update({
    'walk': cyc(14, .86, lambda u: _gait(u, .075, .04, .006, 4, .06, bat1=((.1, .35, -.93), 0)), box=BBOX),
    'run': cyc(24, .5, lambda u: _gait(u, .14, .11, .015, 15, .12, bat1=((.05, .8, -.6), 0)), box=BBOX),
    'nstand': hold(1, 0, [(0, dict(bat1=((.06, .22, -.97), 0), hr=(.07, .05, -.2)))], box=BBOX),
    # celebrations: each batter has his own
    'cheer': cyc(20, .6, lambda u: dict(hip=(0, 0, .075 * S(PI * u)), fr=(.08, 0, .06 * S(PI * u)), fl=(-.08, 0, .06 * S(PI * u)), fpr=30 * S(PI * u), fpl=30 * S(PI * u),
                                        AR=(.25, .1, .95), bat1=((.12, .05, .99), 0), AL=(-.4, .25, .55 + .3 * S(2 * PI * u)), hed=(-14, 0, 0), che=(-4, 0, 0)), box=BBOX),
    'cheer_two': cyc(20, .7, lambda u: dict(hip=(0, 0, .05 * abs(S(PI * u))), bat=((-.21, .1, .53 + .03 * abs(S(PI * u))), (-.52, .14, .84), 0),
                                            fr=(.09, 0, 0), fl=(-.09, 0, 0), hed=(-18, 0, 0), che=(-6, 0, 0)), box=BBOX),
    'cheer_jump': cyc(20, .55, lambda u: dict(hip=(0, 0, .11 * S(PI * u)), fr=(.07, 0, .09 * S(PI * u)), fl=(-.07, -.03, .05 * S(PI * u)), fpr=40 * S(PI * u), fpl=30 * S(PI * u),
                                              AR=(.25, .3, .92), bat1=((.25, .3, .92), 0), AL=(-.35, .25, .2 + .7 * S(PI * u)), hed=(-16, 0, 0), che=(-6, 0, 0)), box=BBOX),
    'cheer_salute': cyc(15, 2.0, lambda u: dict(AR=(.2, .5, .84), bat1=((.15, .35, .92), 0), HL=(-.13, .0, .33), el=(-1, -.2, 0),
                                                pel=(0, 4 * S(2 * PI * u), 6 * S(2 * PI * u)), hed=(-10, 0, 10 * S(2 * PI * u)), hip=(0, 0, .004 * S(4 * PI * u))), box=BBOX),
    # dejection: each batter has his own
    'sad': hold(12, .5, [(0, dict(bat1=((.06, .22, -.97), 0), hr=(.07, .05, -.2))), (.5, dict(che=(22, 0, 0), hed=(32, 0, 0), hip=(0, 0, -.015), hl=(-.02, .06, -.225)))], box=BBOX),
    'sad_lean': hold(12, .6, [(0, {}), (.6, dict(bat=((0, .2, .4), (0, .04, -1), 0), che=(28, 0, 0), hed=(36, 0, 0), hip=(0, 0, -.025)))], base=WAIT, box=BBOX),
    'sad_sky': cyc(12, 2.2, lambda u: dict(bat1=((.06, .22, -.97), 0), hr=(.07, .05, -.2), hl=(-.05, .05, -.21), che=(-8, 0, 0), hed=(-34, 0, 14 * S(2 * PI * u)), hip=(0, 0, -.01)), box=BBOX),
})
# home page loop: resting with the bat on his shoulder, he shifts his weight and glances round the stadium, dips, then
# thrusts the bat to the sky (the game strikes it with lightning at 'strike'), holds it up, and brings it back down
# the free (left) hand holds a ball easily at the waist and tosses it up once a loop (the game draws the ball in flight
# between the 'toss' and 'catch' marks)
_REST = dict(fr=(.1, 0, 0), fl=(-.1, 0, 0), fyr=-14, fyl=14, AR=(.16, .42, .1), er=(.9, -.3, -.4), bat1=((.55, -.5, .67), 0),   # bat angled out over the shoulder, clear of the helmet
             AL=(.02, .5, -.67), el=(-1, -.5, -.3), ball=2, che=(-2, 0, -6), hed=(-2, 0, 6), hip=(0, 0, 0))
_SKY = dict(AR=(.66, .12, .74), bat1=((.42, .06, .9), 0), AL=(.02, .5, -.67), el=(-1, -.5, -.3), ball=2, che=(-6, 0, 4), hed=(-16, 0, 0), hip=(0, 0, .012), fpr=10, fpl=10)
BAT['home'] = dict(fps=30, dur=5.2, loop=True, box=BBOX, marks={'strike': 2.25, 'toss': .7, 'catch': 1.3},
                   # the head follows the ball and the bat in one easy line: small, evenly paced changes from key to key (no flicks), and
                   # the last key is exactly the first (pelvis and feet too), so nothing snaps when the loop comes round
                   keys=[(0, _REST), (.45, dict(_REST, AL=(.02, .5, -.6), hip=(0, 0, -.004), hed=(-5, 0, 5))), (.7, dict(_REST, AL=(.02, .56, -.42), hed=(-11, 0, 4))),
                         (.95, dict(_REST, AL=(.02, .54, -.46), hed=(-18, 0, 3), pel=(0, 2, 0))), (1.3, dict(_REST, AL=(.02, .54, -.48), hed=(-12, 0, 3), pel=(0, 1, 0))),
                         (1.55, dict(_REST, AL=(.02, .5, -.62), hip=(0, 0, -.004), hed=(-6, 0, 4), pel=(0, 0, 0))), (1.7, dict(_REST, hed=(-3, 0, 5))),
                         (1.88, dict(_REST, hip=(0, 0, -.03), che=(6, 0, -4), AR=(.2, .4, -.05), hed=(-2, 0, 3))),
                         (2.16, dict(_SKY, AR=(.62, .1, .78), hip=(0, 0, .02), hed=(-11, 0, 1))), (2.3, dict(_SKY, hed=(-14, 0, 0))),
                         (3.1, dict(_SKY, hip=(0, 0, .008), hed=(-16, 0, 2))), (3.7, dict(_SKY, AR=(.68, .2, .7), bat1=((.5, .1, .86), 0), hed=(-12, 0, 3))),
                         (4.3, dict(_REST, hip=(0, 0, -.006), hed=(-5, 0, 5), fpr=0, fpl=0)), (4.75, dict(_REST, hip=(.008, 0, -.003), pel=(0, 2, 0), hed=(-3, 0, 4))),
                         (5.2, dict(_REST, pel=(0, 0, 0)))])

# ---------------------------------------------------------------- batter: victory and emotes (the bat stays in his right hand)
_VB = dict(hip=(0, 0, -.06), pel=(18, 0, 0), che=(10, 0, 0), hed=(-6, 0, 0), AR=(.18, .3, -.88), er=(1, -.3, 0), bat1=((.15, .5, -.85), 0),
           AL=(-.18, .3, -.88), el=(-1, -.3, 0), fr=(.09, 0, 0), fl=(-.09, 0, 0), fpr=0, fpl=0, kr=(.2, 1, 0), kl=(-.2, 1, 0))
_UP = dict(AR=(.2, .15, .96), bat1=((.12, .08, .99), 0))
_DN = dict(AR=(.42, .32, .55), bat1=((.4, .3, .86), 0))
# victory (2026-12-09, v2): the wave read badly from behind (the free hand went behind his helmet). Now a crouch and a
# leap into a wide V, bat and free fist thrust up and OUT to the sides (clear of the head from every camera), a landing,
# then he holds the V and turns his chest to the crowd on one side and then the other, the bat raised to each.
_VA = dict(AR=(.85, -.1, .52), er=(1, -.2, .3), bat1=((.68, -.1, .73), 0), AL=(-.86, -.1, .5), el=(-1, -.2, .3))
BAT['victory'] = dict(fps=30, dur=3.4, loop=True, box=BBOX, keys=[
    (0, _VB),
    (.2, dict(hip=(0, 0, -.11), pel=(24, 0, 0), che=(16, 0, 0), hed=(-10, 0, 0), kr=(.2, 1, 0), kl=(-.2, 1, 0), AR=(.3, .3, -.6), AL=(-.3, .3, -.6))),
    (.42, dict(_VA, hip=(0, 0, .15), pel=(-4, 0, 0), che=(-12, 0, 0), hed=(-22, 0, 0), fr=(.08, -.02, .08), fl=(-.08, .02, .1), fpr=30, fpl=30)),
    (.6, dict(hip=(0, 0, .16), fr=(.08, -.03, .09), fl=(-.08, .03, .11))),
    (.8, dict(hip=(0, 0, -.06), pel=(10, 0, 0), che=(2, 0, 0), fr=(.11, 0, 0), fl=(-.11, 0, 0), fpr=0, fpl=0, kr=(.2, 1, 0), kl=(-.2, 1, 0))),
    (1.05, dict(_VA, hip=(0, 0, 0), pel=(-2, 0, 0), che=(-8, 0, 0), hed=(-18, 0, 0))),
    (1.6, dict(_VA, pel=(-2, 14, 0), che=(-8, 16, 0), hed=(-16, 12, 0))),
    (1.9, dict(_VA, pel=(-2, 14, 0), che=(-8, 16, 0), hed=(-16, 12, 0))),
    (2.5, dict(_VA, pel=(-2, -14, 0), che=(-8, -16, 0), hed=(-16, -12, 0))),
    (2.8, dict(_VA, pel=(-2, -14, 0), che=(-8, -16, 0), hed=(-16, -12, 0))),
    (3.4, _VB)])
# emotes the player can send between balls (and that rivals send back)
_BD = dict(AR=(.12, .14, -.97), er=(1, -.3, 0), bat1=((.06, .2, -.97), 0))
BAT.update({
    'emo_wave': cyc(20, 2.0, lambda u: dict(_BD, AL=(-.32 - .24 * S(6 * PI * u), .16, .9), el=(-1, -.4, 0), che=(-4, 0, 0), hed=(-8, 0, 8 * S(6 * PI * u)),
                                             hip=(0, 0, .004 * S(4 * PI * u))), box=BBOX),
    'emo_flex': cyc(20, 2.0, lambda u: dict(AR=(.6, .05, .4 + .07 * S(4 * PI * u)), er=(1, 0, -1), bat1=((.05, .05, .99), 0), AL=(-.6, .05, .4 + .07 * S(4 * PI * u)), el=(-1, 0, -1),
                                             che=(-8, 0, 0), hed=(-10, 0, 10 * S(2 * PI * u)), hip=(0, 0, -.02 + .012 * abs(S(4 * PI * u))), fr=(.11, 0, 0), fl=(-.11, 0, 0),
                                             kr=(.3, 1, 0), kl=(-.3, 1, 0)), box=BBOX),
    'emo_dance': cyc(20, 2.0, lambda u: (lambda b: dict(hip=(.03 * b, 0, -.025 + .012 * abs(b)), pel=(4, -8 * b, 0), che=(0, 10 * b, 0), hed=(0, -6 * b, 0),
                                                       AR=(.3, .2, .35 + .55 * max(0, b)), er=(1, -.2, -.3), bat1=((.25, .1, .96), 0),
                                                       AL=(-.3, .2, .35 + .55 * max(0, -b)), el=(-1, -.2, -.3),
                                                       fr=(.1, 0, .03 * max(0, -b)), fl=(-.1, 0, .03 * max(0, b))))(S(4 * PI * u)), box=BBOX),
    'emo_beckon': cyc(20, 2.0, lambda u: dict(_BD, AL=(-.15, .55 + .25 * Co(6 * PI * u), .15), el=(-.6, -.2, -1), che=(-4 + 6 * max(0, S(6 * PI * u)), 0, 0),
                                               hed=(-10, 0, 0), hip=(0, 0, -.01)), box=BBOX),
})

# ================================================================ bowler / fielder
READY = dict(pel=(14, 0, 0), che=(16, 0, 0), hed=(-22, 0, 0), hr=(.02, .14, -.15), hl=(-.02, .14, -.15), fr=(.11, 0, 0), fl=(-.11, 0, 0), hip=(0, 0, -.05))
DOWN = (.12, .12, -.98)


def _bowl():
    ks = [
        (0, dict(hip=(0, 0, -.01), pel=(12, 0, 0), che=(6, 0, 0), fr=(.07, -.12, .05), fl=(-.07, .12, 0), AR=(.15, .45, -.35), AL=(-.2, -.45, -.5), ball=1)),
        (.12, dict(hip=(0, 0, .02), pel=(8, 0, -20), fl=(-.07, -.04, 0), fpl=30, fr=(.07, .1, .1), AL=(-.2, .5, .5), AR=(-.1, .45, .1))),
        # the bound: airborne, turned side-on, front arm reaching up, ball held by the chin
        (.28, dict(hip=(0, 0, .1), pel=(0, 0, -65), che=(-8, 0, -15), fr=(.06, .02, .07), fl=(-.06, .14, .12), fpl=0, AL=(-.72, .3, .62), AR=(.35, .25, .15), hed=(0, 0, 65))),
        # back foot lands along the crease, leaning back, bowling arm drops behind
        (.42, dict(hip=(0, 0, -.02), pel=(-5, 0, -80), che=(-12, 0, -10), fr=(.03, -.03, 0), fyr=-80, fl=(-.05, .2, .08), AL=(-.7, .35, .62), AR=(.45, -.5, -.75), hed=(8, 0, 75))),
        (.47, dict(AR=(.5, -.85, 0), AL=(-.68, .5, .5))),
        # front foot braced, hips come through, arm coming over
        (.52, dict(hip=(0, .04, -.03), pel=(8, 0, -35), che=(5, 0, 5), fl=(-.06, .19, 0), fr=(.05, -.1, .02), fpr=40, fyr=-40, AR=(.45, -.55, .7), AL=(-.65, .5, .1), hed=(0, 0, 30))),
        # release: arm vertical
        (.58, dict(hip=(0, .07, -.02), pel=(18, 0, -5), che=(18, 0, 10), AR=(.4, .15, .9), AL=(-.35, .1, -.65), fr=(.06, -.16, .03), fpr=60, fyr=-10, hed=(-20, 0, 0), ball=1)),
        (.6, dict(ball=0)),
        (.68, dict(hip=(0, .1, -.05), pel=(30, 0, 25), che=(28, 0, 25), AR=(.05, .8, -.55), AL=(-.35, -.3, -.55), fr=(.07, 0, .08), fpr=30, hed=(-30, 0, -15))),
        (.82, dict(hip=(0, .14, -.07), pel=(34, 0, 40), che=(30, 0, 35), AR=(-.65, .3, -.7), fr=(.08, .2, 0), fpr=0, fyr=-8, fl=(-.06, .1, .03), hed=(-38, 0, -30))),
        (1.0, dict(hip=(0, .12, -.02), pel=(12, 0, 10), che=(8, 0, 5), AR=(-.15, .2, -.96), AL=(-.2, .1, -.96), fl=(-.07, .1, 0), fr=(.07, .16, 0), hed=(-10, 0, -5))),
    ]
    return dict(fps=24, dur=1.0, keys=ks, marks={'rel': .58})


def _spin():
    ks = [
        (0, dict(hip=(0, 0, -.01), pel=(6, 0, 0), fr=(.07, -.08, .02), fl=(-.07, .08, 0), AR=(-.25, .5, .1), AL=(.15, .5, .05), ball=1)),
        # gather: a little hop side-on, both hands up by the face
        (.2, dict(hip=(0, 0, .03), pel=(0, 0, -65), che=(-4, 0, -10), fr=(.05, 0, 0), fyr=-70, fl=(-.06, .1, .1), AR=(.3, .25, .4), AL=(-.65, .3, .5), hed=(0, 0, 65))),
        (.33, dict(hip=(0, .03, -.02), pel=(2, 0, -40), che=(0, 0, 0), fl=(-.05, .16, 0), AR=(.4, -.75, .3), AL=(-.68, .3, .65), hed=(0, 0, 35))),
        # release with a flick, pivoting on the front foot
        (.45, dict(hip=(0, .05, -.01), pel=(10, 0, 10), che=(10, 0, 15), AR=(.4, .2, .9), AL=(-.35, .2, -.5), fr=(.1, -.05, .03), fyr=-20, fpr=40, hed=(-10, 0, -15), ball=1)),
        (.47, dict(ball=0)),
        (.6, dict(pel=(16, 0, 50), che=(14, 0, 20), AR=(-.5, .65, -.3), fr=(.12, .12, .02), fpr=10, hed=(-16, 0, -50))),
        (.85, dict(hip=(0, .05, -.01), pel=(6, 0, 25), che=(4, 0, 5), AR=(-.15, .2, -.95), AL=(-.2, .1, -.95), fr=(.12, .12, 0), fpr=0, hed=(-5, 0, -25))),
    ]
    return dict(fps=24, dur=.85, keys=ks, marks={'rel': .45})


PLY = {
    'stand': hold(1, 0, [(0, {})]),
    'standb': hold(1, 0, [(0, dict(ball=1, hr=(.04, .08, -.2)))]),
    'ready': cyc(10, .8, lambda u: dict(READY, hip=(0, 0, -.05 + .012 * S(2 * PI * u)))),
    'run': cyc(24, .5, lambda u: _gait(u, .17, .11, .015, 15, .12)),        # stride .17: the game paces the cycle to the ground covered (RUN_STRIDE in art.js)
    'runb': cyc(24, .5, lambda u: _gait(u, .17, .11, .015, 15, .12, ball=1)),
    'walk': cyc(14, .86, lambda u: _gait(u, .075, .04, .006, 4, .06)),
    'bowl': _bowl(),
    'bowl_spin': _spin(),
    'catch': hold(20, .5, [(0, dict(READY)), (.2, dict(hip=(0, 0, -.07), AR=(.1, .6, .5), AL=(-.1, .6, .5), hed=(-25, 0, 0))),
                           (.35, dict(hip=(0, 0, .08), pel=(0, 0, 0), che=(-6, 0, 0), fr=(.08, 0, .07), fl=(-.08, 0, .07), fpr=35, fpl=35, AR=(-.12, .2, .95), AL=(.12, .2, .95), hed=(-32, 0, 0), ball=0)),
                           (.37, dict(ball=1)),
                           (.5, dict(hip=(0, 0, -.03), fr=(.09, 0, 0), fl=(-.09, 0, 0), fpr=0, fpl=0, AR=(-.2, .55, .25), AL=(.2, .55, .25), che=(6, 0, 0), hed=(-8, 0, 0)))]),
    'throw': hold(20, .5, [(0, dict(ball=1, hr=(.04, .08, -.2))),
                           (.16, dict(pel=(0, 0, -50), che=(-6, 0, -20), fl=(-.06, .14, 0), fr=(.07, -.06, 0), fyr=-50, AR=(.25, -.6, .35), AL=(-.3, .85, .2), hed=(0, 0, 60))),
                           (.3, dict(pel=(10, 0, 15), che=(14, 0, 20), AR=(-.05, .7, .7), AL=(-.3, 0, -.5), hed=(-10, 0, -20), fpr=40, ball=1)),
                           (.32, dict(ball=0)),
                           (.5, dict(pel=(20, 0, 35), che=(24, 0, 25), AR=(-.45, .5, -.65), fr=(.08, .02, .03), hed=(-20, 0, -30)))]),
    'pickup': hold(20, .4, [(0, dict(READY)), (.18, dict(hip=(0, .04, -.15), pel=(50, 0, 0), che=(38, 0, 0), hed=(-40, 0, 0), HR=(.1, .22, .05), hl=(-.05, .1, -.1), fr=(.1, -.05, 0), fl=(-.1, .08, 0))),
                            (.2, dict(ball=1)), (.4, dict(hip=(0, 0, -.03), pel=(10, 0, 0), che=(8, 0, 0), hed=(-12, 0, 0), HR=None, hr=(.04, .1, -.17)))]),
    # sideways dive to the character's right, staying down
    'dive': hold(20, .5, [(0, dict(READY)), (.12, dict(hip=(.08, 0, -.06), pel=(8, 30, 0), AR=(.9, .25, .25), AL=(.5, .4, .5), fr=(.1, 0, 0), fl=(-.14, 0, .02))),
                          (.3, dict(hip=(.32, 0, -.12), pel=(0, 75, 0), che=(0, 10, 0), AR=(1, .1, .1), AL=(.9, .2, .4), fr=(-.1, 0, .13), fl=(-.2, 0, .22), hed=(0, -30, 0))),
                          (.45, dict(hip=(.44, 0, -.3), pel=(0, 86, 0), che=(0, 4, 0), AR=(1, .15, 0), AL=(1, .1, .2), fr=(.13, -.02, .0), fl=(.15, .03, .1), fpr=60, fpl=60, hed=(0, -35, 0))),
                          (.5, dict())], box=WIDE),
    # forward dive (the side view of a dive)
    'divef': hold(20, .5, [(0, dict(READY)), (.12, dict(hip=(0, .08, -.06), pel=(35, 0, 0), AR=(.15, .9, .3), AL=(-.15, .9, .3), fr=(.07, -.1, 0), fl=(-.07, .02, 0))),
                           (.3, dict(hip=(0, .32, -.12), pel=(75, 0, 0), che=(8, 0, 0), AR=(.1, 1, .1), AL=(-.1, 1, .1), fr=(.06, -.12, .2), fl=(-.06, -.05, .14), hed=(-55, 0, 0))),
                           (.45, dict(hip=(0, .44, -.3), pel=(86, 0, 0), che=(2, 0, 0), AR=(.1, 1, 0), AL=(-.1, 1, 0), fr=(.06, .13, .02), fl=(-.06, .14, .05), fpr=70, fpl=70, hed=(-60, 0, 0))),
                           (.5, dict())], box=WIDE),
    'cheer': cyc(20, .6, lambda u: dict(hip=(0, 0, .075 * S(PI * u)), fr=(.08, 0, .06 * S(PI * u)), fl=(-.08, 0, .06 * S(PI * u)), fpr=30 * S(PI * u), fpl=30 * S(PI * u),
                                        AR=(.38, .1, .85 + .1 * S(2 * PI * u)), AL=(-.38, .1, .85 - .1 * S(2 * PI * u)), hed=(-14, 0, 0), che=(-4, 0, 0))),
    # hands on head
    'sad': hold(16, .5, [(0, {}), (.3, dict(AR=(.1, .3, .62), AL=(-.1, .3, .62), che=(4, 0, 0), hed=(6, 0, 0))), (.5, dict(AR=(-.02, .12, .66), AL=(.02, .12, .66), er=(1, .2, .2), el=(-1, .2, .2), che=(10, 0, 0), hed=(16, 0, 0), hip=(0, 0, -.015)))]),
    'appeal': hold(20, .4, [(0, {}), (.4, dict(hip=(0, 0, -.04), pel=(-6, 0, 0), che=(-8, 0, 0), AR=(.55, .1, .82), AL=(-.55, .1, .82), fr=(.11, 0, 0), fl=(-.11, 0, 0), hed=(-10, 0, 0)))]),
    # more celebrations
    'cheer_fist': cyc(20, .7, lambda u: dict(AR=(.25, .3 + .1 * Co(2 * PI * u), .55 + .4 * max(0, S(2 * PI * u))), er=(1, -.3, 0), AL=(-.3, .1, -.6),
                                              fl=(-.07, .04, .08 * max(0, S(2 * PI * u))), fpl=20 * max(0, S(2 * PI * u)), hip=(0, 0, .02 * max(0, S(2 * PI * u))),
                                              che=(-4, 0, 10 * S(2 * PI * u)), hed=(-16, 0, 0))),
    'cheer_clap': cyc(20, .5, lambda u: dict(HR=(.02 + .06 * abs(Co(PI * u)), .2, .38), HL=(-.02 - .06 * abs(Co(PI * u)), .2, .38), er=(1, -.4, -.3), el=(-1, -.4, -.3),
                                              hip=(0, 0, .025 * abs(S(PI * u))), hed=(-10, 0, 0), che=(4, 0, 0))),
    'cheer_wide': cyc(15, 1.2, lambda u: dict(AR=(.97, .15, .2), AL=(-.97, .15, .2), pel=(6, 12 * S(2 * PI * u), 0), che=(0, 8 * S(2 * PI * u), 0),
                                              hip=(.02 * S(2 * PI * u), .02, -.01), fr=(.1, 0, .03 * max(0, -S(2 * PI * u))), fl=(-.1, 0, .03 * max(0, S(2 * PI * u))), hed=(-12, 0, 0))),
    # points to the sky with one arm then the other, the arms passing smoothly
    'cheer_point': cyc(18, .9, lambda u: (lambda k: dict(AR=(.16 + .14 * k, .12 + .18 * k, .98 - .38 * k), AL=(-.3 + .14 * k, .3 - .18 * k, .6 + .38 * k),
                                                         hip=(0, 0, .03 * abs(S(2 * PI * u))), hed=(-22, 0, 0), che=(-6, 0, 0)))(.5 - .5 * Co(2 * PI * u))),
    # more dejection
    'sad_hips': cyc(12, 1.6, lambda u: dict(HR=(.13, .0, .32), HL=(-.13, .0, .32), er=(1, -.3, .1), el=(-1, -.3, .1), che=(10, 0, 0), hed=(20, 0, 12 * S(2 * PI * u)), hip=(0, 0, -.01))),
    'sad_squat': hold(16, .6, [(0, {}), (.6, dict(hip=(0, .02, -.14), pel=(30, 0, 0), che=(14, 0, 0), HR=(.09, .14, .17), HL=(-.09, .14, .17), fr=(.11, -.02, 0), fl=(-.11, -.02, 0),
                                                 kr=(.6, 1, 0), kl=(-.6, 1, 0), hed=(28, 0, 0)))]),
    'sad_shrug': cyc(12, 1.4, lambda u: dict(AR=(.6, .5, -.25 + .08 * S(2 * PI * u)), AL=(-.6, .5, -.25 + .08 * S(2 * PI * u)), er=(1, -.5, 0), el=(-1, -.5, 0),
                                              hip=(0, 0, .01 * S(2 * PI * u)), hed=(8, 14 * S(2 * PI * u), 0), che=(-2, 0, 0))),
}

# ================================================================ umpire
UMP = {
    'stand': cyc(10, 3.0, lambda u: dict(hr=(-.03, -.07, -.2), hl=(.03, -.07, -.2), hip=(.004 * S(2 * PI * u), 0, 0), hed=(0, 0, 6 * S(2 * PI * u)))),   # hands clasped behind his back
    'nod': hold(20, .6, [(0, dict(hr=(-.03, -.07, -.2), hl=(.03, -.07, -.2))), (.15, dict(hed=(14, 0, 0))), (.3, dict(hed=(-4, 0, 0))), (.45, dict(hed=(8, 0, 0))), (.6, dict(hed=(0, 0, 0)))]),
    # four: one arm waved from side to side, finishing across the chest
    'four': cyc(15, .8, lambda u: dict(AR=(Co(math.radians(45 + 42 * S(2 * PI * u))) * .98, S(math.radians(45 + 42 * S(2 * PI * u))) * .98, .1), che=(0, 0, 6 * S(2 * PI * u)), hl=(.03, -.07, -.2))),
    'six': hold(30, 1.1, [(0, dict(hr=(-.03, -.07, -.2), hl=(.03, -.07, -.2))), (.14, dict(hr=(.08, .06, -.2), hl=(-.08, .06, -.2))), (.32, dict(AR=(.85, .12, .45), AL=(-.85, .12, .45), er=(.3, 0, -1), el=(-.3, 0, -1))),
                          (.52, dict(AR=(.2, .06, .98), AL=(-.2, .06, .98), che=(-4, 0, 0), hed=(-8, 0, 0), hip=(0, 0, .01))), (.7, dict(AR=(.12, .05, .99), AL=(-.12, .05, .99), hip=(0, 0, .004))),
                          (.9, dict(AR=(.16, .05, .99), AL=(-.16, .05, .99), hip=(0, 0, .008))), (1.1, dict(AR=(.12, .05, .99), AL=(-.12, .05, .99), hip=(0, 0, .004)))]),
    # out: the slow finger, raised straight up
    'out': hold(20, .7, [(0, dict(hr=(-.03, -.07, -.2), hl=(.03, -.07, -.2))), (.1, dict(hr=(.05, .03, -.21))), (.3, dict(AR=(.3, .45, .3))), (.7, dict(AR=(.1, .25, .96), hed=(4, 0, 0)))]),
    'wide': hold(20, .45, [(0, dict(hr=(-.03, -.07, -.2), hl=(.03, -.07, -.2))), (.1, dict(hr=(.05, .03, -.21), hl=(-.05, .03, -.21))), (.45, dict(AR=(1, .05, .04), AL=(-1, .05, .04)))]),
    'noball': hold(20, .45, [(0, dict(hr=(-.03, -.07, -.2), hl=(.03, -.07, -.2))), (.1, dict(hr=(.05, .03, -.21))), (.45, dict(AR=(1, .05, .04)))]),
    # free hit: one arm circling above the head
    'freehit': cyc(15, .9, lambda u: dict(AR=(.55 + .22 * Co(2 * PI * u), .2 + .22 * S(2 * PI * u), .78), hl=(.03, -.07, -.2))),
}


# ================================================================ wicketkeeper (a fielder in pads and gloves)
# Crouched behind the stumps, gloves together low in front; rises with the ball and takes it at chest height.
KEEP = dict(hip=(0, 0, -.165), pel=(30, 0, 0), che=(16, 0, 0), hed=(-38, 0, 0), fr=(.13, -.02, 0), fl=(-.13, -.02, 0), fyr=-30, fyl=30,
            kr=(.75, .7, 0), kl=(-.75, .7, 0), HR=(.04, .2, .2), HL=(-.04, .2, .2), er=(.7, -.2, -.5), el=(-.7, -.2, -.5))
UP = dict(hip=(0, .02, -.09), pel=(16, 0, 0), che=(6, 0, 0), hed=(-18, 0, 0), kr=(.5, 1, 0), kl=(-.5, 1, 0))
PLY.update({
    'keep': cyc(10, 1.2, lambda u: dict(KEEP, hip=(0, 0, -.165 + .007 * S(2 * PI * u)))),
    'keep_take': hold(24, .6, [(0, dict(KEEP)), (.2, dict(UP, HR=(.05, .24, .3), HL=(-.05, .24, .3))),
                               (.28, dict(HR=(.035, .19, .32), HL=(-.035, .19, .32), ball=1)),
                               (.6, dict(hip=(0, 0, -.05), pel=(10, 0, 0), che=(4, 0, 0), hed=(-10, 0, 0), kr=(.3, 1, 0), kl=(-.3, 1, 0), HR=(.035, .15, .33), HL=(-.035, .15, .33), ball=1))]),
})
# ---------------------------------------------------------------- fielders and bowlers: victory and emotes
_VP = dict(hip=(0, 0, -.06), pel=(18, 0, 0), che=(10, 0, 0), hed=(-6, 0, 0), AR=(.3, .55, -.25), er=(1, -.3, -.6), AL=(-.3, .55, -.25), el=(-1, -.3, -.6),
           fr=(.09, 0, 0), fl=(-.09, 0, 0), fpr=0, fpl=0, kr=(.2, 1, 0), kl=(-.2, 1, 0))
_FU = dict(AR=(.5, .3, .45), er=(1, 0, -1), AL=(-.5, .3, .45), el=(-1, 0, -1))
_FD = dict(AR=(.45, .35, .1), AL=(-.45, .35, .1))
PLY.update({
    # victory: a crouch, a leap with both fists up, lands, two fist pumps, points to the sky, then arms out wide
    'victory': dict(fps=30, dur=2.4, loop=True, keys=[
        (0, _VP),
        (.24, dict(hip=(0, 0, .13), pel=(-4, 0, 0), che=(-10, 0, 0), hed=(-22, 0, 0), AR=(.22, .1, .96), AL=(-.22, .1, .96), er=(1, -.3, 0), el=(-1, -.3, 0),
                   fr=(.08, -.02, .07), fl=(-.08, .02, .1), fpr=30, fpl=30)),
        (.42, dict(hip=(0, 0, .15), fr=(.08, -.03, .09), fl=(-.08, .03, .11))),
        (.6, dict(hip=(0, 0, -.05), pel=(10, 0, 0), che=(0, 0, 0), fr=(.1, 0, 0), fl=(-.1, 0, 0), fpr=0, fpl=0)),
        (.95, dict(_FU, hip=(0, 0, .01), pel=(0, 0, 0), che=(-8, 0, 0), hed=(-12, 0, 0))), (1.15, dict(_FD, hip=(0, 0, -.015))), (1.35, dict(_FU, hip=(0, 0, .01))),
        (1.7, dict(AR=(.12, .1, .98), er=(1, -.3, 0), AL=(-.4, .3, .2), el=(-1, -.3, -.5), hed=(-26, 0, 0), che=(-10, 0, 0))),
        (2.0, dict(AR=(.9, .2, .35), AL=(-.9, .2, .35), che=(-8, 0, 0), hed=(-12, 0, 0))),
        (2.4, _VP)]),
    'emo_wave': cyc(20, 2.0, lambda u: dict(AR=(.32 + .24 * S(6 * PI * u), .16, .9), er=(1, -.4, 0), HL=(-.13, 0, .33), el=(-1, -.2, 0),
                                             che=(-4, 0, 0), hed=(-8, 0, -8 * S(6 * PI * u)), hip=(0, 0, .004 * S(4 * PI * u)))),
    'emo_flex': cyc(20, 2.0, lambda u: dict(AR=(.6, .05, .4 + .07 * S(4 * PI * u)), er=(1, 0, -1), AL=(-.6, .05, .4 + .07 * S(4 * PI * u)), el=(-1, 0, -1),
                                             che=(-8, 0, 0), hed=(-10, 0, 10 * S(2 * PI * u)), hip=(0, 0, -.02 + .012 * abs(S(4 * PI * u))), fr=(.11, 0, 0), fl=(-.11, 0, 0),
                                             kr=(.3, 1, 0), kl=(-.3, 1, 0))),
    'emo_dance': cyc(20, 2.0, lambda u: (lambda b: dict(hip=(.03 * b, 0, -.025 + .012 * abs(b)), pel=(4, -8 * b, 0), che=(0, 10 * b, 0), hed=(0, -6 * b, 0),
                                                       AR=(.3, .2, .35 + .55 * max(0, b)), er=(1, -.2, -.3), AL=(-.3, .2, .35 + .55 * max(0, -b)), el=(-1, -.2, -.3),
                                                       fr=(.1, 0, .03 * max(0, -b)), fl=(-.1, 0, .03 * max(0, b))))(S(4 * PI * u))),
    'emo_beckon': cyc(20, 2.0, lambda u: dict(AR=(.2, .55 + .25 * Co(6 * PI * u), .15), er=(.6, -.2, -1), AL=(-.2, .55 + .25 * Co(6 * PI * u), .15), el=(-.6, -.2, -1),
                                               che=(-4 + 6 * max(0, S(6 * PI * u)), 0, 0), hed=(-10, 0, 0), hip=(0, 0, -.01))),
})
KEEPER_CLIPS = ['stand', 'ready', 'keep', 'keep_take', 'run', 'walk', 'catch', 'throw', 'pickup', 'dive', 'divef', 'appeal',
                'cheer', 'cheer_fist', 'cheer_clap', 'cheer_wide', 'cheer_point', 'sad', 'sad_hips', 'sad_squat', 'sad_shrug']

CLIPS = {'batter': BAT, 'player': PLY, 'umpire': UMP}
SHOTS = ['drive', 'cover', 'cut', 'late', 'pull', 'flick', 'glance', 'loft']
