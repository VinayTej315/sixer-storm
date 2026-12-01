"""Audits every animation clip in www/assets/rig.js for clipping and jerky motion.

  tools/.venv/Scripts/python tools/rig_audit.py [www/assets/rig.js] [--all]

Each character is treated as simple 3D volumes sized from its own art (rig.views.*.parts): the torso as an elliptical
cylinder (shoulder width x chest depth), the head as a sphere, limbs and the bat as capsules. For every exported frame
(30 per second) it reports:
  hand>torso / hand>head   a hand (or the middle of the forearm) inside the body or the head
  bat>body / bat>leg       the bat blade passing through the torso, head or legs
  legs                     the two legs passing through each other
  ground                   a foot, hand or the bat's toe below the ground
  pop                      a joint jumping more than its neighbours allow (a snap in the motion)
  seam                     a looping clip whose last frame doesn't flow into its first
  turn                     a body part turning so fast in one frame that its art view would flick
Penetration is measured as a fraction of the volume's radius (0.25 = a quarter of the way in).
"""
import sys, json, math

PATH = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'www/assets/rig.js'
SHOW_ALL = '--all' in sys.argv
BAT_LEN = .38
J = dict(pc=0, sp=3, nk=6, shr=9, elr=12, wrr=15, shl=18, ell=21, wrl=24, hjr=27, knr=30, anr=33, hjl=36, knl=39, anl=42,
         pf=45, cf=48, hf=51, hu=54, ffr=57, ffl=60, bg=63, bd=66, bn=69)


def v(f, k): i = J[k]; return (f[i], f[i + 1], f[i + 2])
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def mul(a, s): return (a[0] * s, a[1] * s, a[2] * s)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def ln(a): return math.sqrt(dot(a, a))
def nrm(a): l = ln(a); return mul(a, 1 / l) if l > 1e-9 else (0, 0, 1)
def lerp(a, b, t): return add(a, mul(sub(b, a), t))


def seg_dist(p1, q1, p2, q2):
    """closest distance between segments p1q1 and p2q2"""
    d1, d2, r = sub(q1, p1), sub(q2, p2), sub(p1, p2)
    a, e, f = dot(d1, d1), dot(d2, d2), dot(d2, r)
    if a < 1e-9 and e < 1e-9: return ln(r)
    if a < 1e-9: s, t = 0, min(1, max(0, f / e))
    else:
        c = dot(d1, r)
        if e < 1e-9: t, s = 0, min(1, max(0, -c / a))
        else:
            b = dot(d1, d2); den = a * e - b * b
            s = min(1, max(0, (b * f - c * e) / den)) if den > 1e-9 else 0
            t = (b * s + f) / e
            if t < 0: t, s = 0, min(1, max(0, -c / a))
            elif t > 1: t, s = 1, min(1, max(0, (b - c) / a))
    return ln(sub(add(p1, mul(d1, s)), add(p2, mul(d2, t))))


def sizes(rig):
    """volume sizes from the art (fractions of character height)"""
    F, S = rig['views']['front'], rig['views'].get('side', rig['views']['front'])
    w = lambda V, n: V['parts'][n][2] / V['H'] if n in V['parts'] else None
    limb = lambda n: (w(F, n + '_r') or w(F, n) or .09) / 2
    return dict(tx=w(F, 'torso') / 2 * .86, ty=(w(S, 'torso') if S is not F else w(F, 'torso') * .62) / 2 * .86,
                head=w(F, 'head') / 2 * .86, uarm=limb('uarm') * .8, larm=limb('larm') * .7, uleg=limb('uleg') * .8, lleg=limb('lleg') * .8, bat=.028)


def torso_frame(f):
    """origin (pelvis), right, forward, up of the torso"""
    pc, nk = v(f, 'pc'), v(f, 'nk'); up = nrm(sub(nk, pc)); fw = v(f, 'cf'); fw = nrm(sub(fw, mul(up, dot(fw, up)))); rt = cross(fw, up)
    return pc, rt, fw, up, ln(sub(nk, pc))


def in_torso(p, T, Z, r=0):
    """how far p is inside the torso (0 = outside, 1 = on its axis)"""
    o, rt, fw, up, L = T; d = sub(p, o); z = dot(d, up)
    if z < -.02 or z > L + .01: return 0
    x, y = dot(d, rt) / (Z['tx'] + r), dot(d, fw) / (Z['ty'] + r)
    q = math.sqrt(x * x + y * y)
    return max(0, 1 - q)


def head_c(f, Z):
    return add(v(f, 'nk'), add(mul(nrm(v(f, 'hu')), Z['head'] * 1.05), mul(nrm(v(f, 'hf')), .012)))


def audit_clip(rig, Z, name, c):
    fr = c['f']; n = len(fr); out = {}
    def hit(kind, val, i):
        if val <= 0: return
        e = out.setdefault(kind, [0, 0, -1]); e[0] += 1
        if val > e[1]: e[1], e[2] = val, i
    gl = (rig['dims']['ANK'] if isinstance(rig['dims'], dict) else .05)
    for i, f in enumerate(fr):
        T = torso_frame(f); hc = head_c(f, Z)
        holding = c.get('bat') and f[J['bg']] != 0 or f[J['bg'] + 2] != 0
        for s in 'rl':
            sh, el, wr = v(f, 'sh' + s), v(f, 'el' + s), v(f, 'wr' + s)
            hand = add(wr, mul(nrm(sub(wr, el)), .03))
            fore = lerp(el, wr, .5)
            # hands: allow the arm's own shoulder region (top 15% of the torso near that shoulder)
            p = max(in_torso(hand, T, Z, Z['larm'] * .5), in_torso(fore, T, Z, Z['larm'] * .4))
            if p > .12: hit('hand>torso', p, i)
            dh = ln(sub(hand, hc)); ph = 1 - dh / (Z['head'] + .02)
            if ph > .15: hit('hand>head', ph, i)
            # elbow tucked through the body
            pe = in_torso(el, T, Z, 0)
            if pe > .3: hit('elbow>torso', pe, i)
            behind = dot(sub(hand, T[0]), T[2]) < -Z['ty'] * .5          # hands behind the back are hidden by the body
            for leg in ('rl' if not behind else ''):
                hj, kn, an = v(f, 'hj' + leg), v(f, 'kn' + leg), v(f, 'an' + leg)
                dl = min(seg_dist(hand, hand, hj, kn), seg_dist(hand, hand, kn, an))
                pl = 1 - dl / (Z['uleg'] + .025)
                if pl > .3: hit('hand>leg', pl, i)
            if hand[2] < -.005: hit('ground', -hand[2] / .05, i)
        # legs through each other
        a1, b1, c1 = v(f, 'hjr'), v(f, 'knr'), v(f, 'anr'); a2, b2, c2 = v(f, 'hjl'), v(f, 'knl'), v(f, 'anl')
        dlg = min(seg_dist(b1, c1, b2, c2), seg_dist(a1, b1, b2, c2), seg_dist(b1, c1, a2, b2), seg_dist(a1 if False else lerp(a1, b1, .35), b1, lerp(a2, b2, .35), b2))
        pl = 1 - dlg / (Z['lleg'] * 2)
        if pl > .2: hit('legs', pl, i)
        for leg in 'rl':
            an, ff = v(f, 'an' + leg), nrm(v(f, 'ff' + leg))
            if an[2] < gl * .7: hit('ground', (gl - an[2]) / gl, i)
            toe = add(an, mul(ff, .075))
            if toe[2] < -.01: hit('ground', -toe[2] / .05, i)
        # the bat
        if c.get('bat'):
            g, d = v(f, 'bg'), nrm(v(f, 'bd')); toe = add(g, mul(d, BAT_LEN))
            if toe[2] < -.012: hit('ground', -toe[2] / .05, i)
            worst_b = worst_l = 0
            for k in range(3, 11):
                q = add(g, mul(d, BAT_LEN * k / 10))
                worst_b = max(worst_b, in_torso(q, T, Z, Z['bat']), 1 - ln(sub(q, hc)) / (Z['head'] + Z['bat']))
                for leg in 'rl':
                    hj, kn, an = v(f, 'hj' + leg), v(f, 'kn' + leg), v(f, 'an' + leg)
                    dd = min(seg_dist(q, q, hj, kn), seg_dist(q, q, kn, an))
                    worst_l = max(worst_l, 1 - dd / (Z['lleg'] + Z['bat']))
            if worst_b > .2: hit('bat>body', worst_b, i)
            if worst_l > .3: hit('bat>leg', worst_l, i)
    # motion: snaps, seams and fast turns
    keys = ['pc', 'nk', 'wrr', 'wrl', 'elr', 'ell', 'knr', 'knl', 'anr', 'anl'] + (['bg'] if c.get('bat') else [])
    if n >= 4:
        vel = [[ln(sub(v(fr[i + 1], k), v(fr[i], k))) for i in range(n - 1)] for k in keys]
        for kk, vs in zip(keys, vel):
            for i in range(1, len(vs)):
                acc = abs(vs[i] - vs[i - 1]); ref = max(.012, 2.6 * max(vs[max(0, i - 3):i] + vs[i + 1:i + 4] or [0]))
                if vs[i] > ref and acc > .02: hit('pop', vs[i], i)
        if c['loop']:
            seam = max(ln(sub(v(fr[0], k), v(fr[-1], k))) for k in keys)
            typ = max(max(vs) for vs in vel) if vel else 0
            if seam > max(.012, typ * 1.6): hit('seam', seam, n - 1)
        # jerks: a limb (or the bat) turning much faster in one frame than in the frames around it
        bones = [('shr', 'elr'), ('elr', 'wrr'), ('shl', 'ell'), ('ell', 'wrl'), ('hjr', 'knr'), ('knr', 'anr'), ('hjl', 'knl'), ('knl', 'anl')]
        dirsets = [[nrm(sub(v(f, b_), v(f, a_))) for f in fr] for a_, b_ in bones]
        if c.get('bat'): dirsets.append([nrm(v(f, 'bd')) for f in fr])
        for dirs in dirsets:
            ang = [math.degrees(math.acos(max(-1, min(1, dot(dirs[i], dirs[i + 1]))))) for i in range(n - 1)]
            if c['loop']: ang.append(math.degrees(math.acos(max(-1, min(1, dot(dirs[-1], dirs[0]))))))
            for i in range(len(ang)):
                nb = [ang[j] for j in (i - 2, i - 1, i + 1, i + 2) if 0 <= j < len(ang)]
                ref = max(sum(nb) / len(nb) if nb else 0, 4)
                if ang[i] > 12 and ang[i] > 2.5 * ref: hit('jerk', ang[i] / 90, i)
        for k in ('pf', 'cf', 'hf'):
            for i in range(n - 1):
                a, b = nrm(v(fr[i], k)), nrm(v(fr[i + 1], k)); ang = math.degrees(math.acos(max(-1, min(1, dot(a, b)))))
                if ang > 28: hit('turn', ang / 90, i)
    return out


def main():
    s = open(PATH, encoding='utf-8').read(); R = json.loads(s[s.index('{'):s.rindex('}') + 1])
    total = 0
    for rn, rig in R.items():
        Z = sizes(rig)
        print(f'== {rn}  (torso {Z["tx"]:.3f} x {Z["ty"]:.3f}, head r {Z["head"]:.3f})')
        for cn, c in rig['clips'].items():
            o = audit_clip(rig, Z, cn, c)
            if o or SHOW_ALL:
                total += sum(e[0] for e in o.values())
                print(f'  {cn:14s} ' + '  '.join(f'{k} x{e[0]} worst {e[1]:.2f}@{e[2]}' for k, e in sorted(o.items())))
    print('issues (frames):', total)


main()
