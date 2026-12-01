"""Animation solver for the Sixer Storm cut-out rigs. Runs inside Blender (mathutils).

A pose is a small dict of controls; limbs are solved here with two-bone IK and the result is the skeleton's joints
(see joints()). Clips interpolate the controls (see sample()). tools/blender/rig_export.py writes the solved clips out.

Controls (root space unless noted: x = character's right, y = forward, z = up; angles in degrees):
  pos (x, y, z)        root on the ground          yaw     facing (0 = +Y, positive turns left)
  hip (x, y, z)        pelvis offset from standing
  pel / che / hed      (lean forward, tilt right, twist left) of pelvis, chest (relative to pelvis), head (relative to chest)
  hr / hl              hand targets relative to the shoulder, in the chest's space
  HR / HL              hand targets in root space        AR / AL   arm direction in root space, in arm lengths (1 = straight)
  er / el              which way the elbows point (chest space)
  fr / fl              ankle targets (z = height above standing)     fyr / fyl  toe yaw     fpr / fpl  toes down
  kr / kl              which way the knees point
  bat                  ((grip xyz), (direction xyz from grip to toe), roll): both hands follow the handle
  bat1                 (direction xyz, roll): bat carried in the right hand only
  ball                 1 to show the ball in the right hand, 2 in the left
"""
import math
from mathutils import Vector, Matrix
# reference body the clips are written for (units of height); each character's own proportions come from rig_parts.dims
ANK, KNEE, HIP, HIPX = .05, .195, .345, .062
PEL, SPINE, NECK = .375, .405, .60
SHZ, SHX = .155, .118
UARM, LARM = .125, .115

REST = dict(pos=(0, 0, 0), yaw=0, hip=(0, 0, 0), pel=(0, 0, 0), che=(0, 0, 0), hed=(0, 0, 0),
            hr=(.03, .015, -.232), hl=(-.03, .015, -.232), er=(.5, -.7, -.2), el=(-.5, -.7, -.2),
            fr=(.07, 0, 0), fl=(-.07, 0, 0), fyr=-8, fyl=8, fpr=0, fpl=0, kr=(.12, 1, 0), kl=(-.12, 1, 0),
            HR=None, HL=None, AR=None, AL=None, bat=None, bat1=None, ball=0)
# AR / AL: arm direction in root space, from the shoulder, in units of arm length (1 = straight, less = bent)


def R3(lean=0, tilt=0, twist=0):
    """lean: top goes forward (+Y). tilt: top goes right (+X). twist: turns left (counter-clockwise from above)."""
    return (Matrix.Rotation(math.radians(twist), 3, 'Z') @ Matrix.Rotation(math.radians(-lean), 3, 'X') @ Matrix.Rotation(math.radians(tilt), 3, 'Y'))


def _m4(R, t):
    M = R.to_4x4(); M.translation = t
    return M


def _seg(A, B, hint):
    """Frame for a limb segment from joint A to joint B: local -Z runs A to B, local +Y is close to hint."""
    z = (A - B).normalized(); y = hint - z * hint.dot(z)
    y = y.normalized() if y.length > 1e-5 else z.orthogonal().normalized()
    x = y.cross(z)
    return _m4(Matrix((x, y, z)).transposed(), A)


def _ik(S, T, l1, l2, pole):
    """Two-bone IK. Returns (mid joint, end, miss) where miss is how far the target was out of reach."""
    d = T - S; dist = d.length; reach = (l1 + l2) * .999; miss = max(0, dist - reach)
    if dist > reach:
        T = S + d * (reach / dist); dist = reach
    dist = max(dist, abs(l1 - l2) + 1e-4); dn = (T - S).normalized()
    a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist); h = math.sqrt(max(0, l1 * l1 - a * a))
    p = pole - dn * pole.dot(dn)
    p = p.normalized() if p.length > 1e-5 else dn.orthogonal().normalized()
    return S + dn * a + p * h, T, miss


DEFAULT = dict(ANK=ANK, KNEE=KNEE, HIP=HIP, HIPX=HIPX, PEL=PEL, SPINE=SPINE, NECK=NECK, SHZ=SHZ, SHX=SHX, UARM=UARM, LARM=LARM)
BAT_LEN, HANDR = .38, .028          # bat: bottom hand to toe (as drawn in the game); a hand's radius


def body_sizes(rig):
    """Volumes for collision, measured from a character's own art (fractions of its height): the torso as an elliptical
    cylinder (shoulder width x chest depth), the head as a sphere, arm and leg thickness. tools/rig_audit.py uses the same."""
    F = rig['views']['front']; S = rig['views'].get('side', F)
    w = lambda V, n: V['parts'][n][2] / V['H'] if n in V['parts'] else None
    limb = lambda n: (w(F, n + '_r') or w(F, n) or .09) / 2
    tx = w(F, 'torso') / 2 * .86
    return dict(TX=tx, TY=(w(S, 'torso') / 2 * .86) if S is not F else tx * .62, HEADR=w(F, 'head') / 2 * .86,
                ARMR=limb('larm') * .7, LEGR=limb('lleg') * .8)


class _Body:
    """The torso and head of a solved pose, for pushing things out of them."""
    def __init__(self, pc, nk, Rc, Rh, D):
        self.pc = pc; up = nk - pc; self.L = up.length; self.up = up.normalized()
        fw = Rc @ Vector((0, 1, 0)); fw = (fw - self.up * fw.dot(self.up)).normalized(); self.fw = fw; self.rt = fw.cross(self.up)
        self.tx, self.ty, self.hr = D['TX'], D['TY'], D['HEADR']
        self.hc = nk + (Rh @ Vector((0, 0, 1))) * self.hr * 1.05 + (Rh @ Vector((0, 1, 0))) * .012

    def inside(self, p, r=0):
        """0 outside the torso, up to 1 on its axis"""
        d = p - self.pc; z = d.dot(self.up)
        if z < -.02 or z > self.L + .01: return 0
        x, y = d.dot(self.rt) / (self.tx + r), d.dot(self.fw) / (self.ty + r)
        return max(0, 1 - math.sqrt(x * x + y * y))

    def front_gap(self, p, r):
        """how far p must move forward (along the chest's facing) to be in front of the torso: smooth in p"""
        d = p - self.pc; z = d.dot(self.up)
        zf = _smooth(-.03, .01, z) * (1 - _smooth(self.L - .01, self.L + .03, z))
        if zf <= 0: return 0
        x, y = d.dot(self.rt), d.dot(self.fw); X, Y = self.tx + r, self.ty + r
        if abs(x) >= X: return 0
        yb = Y * math.sqrt(1 - (x / X) ** 2) * 1.03
        return max(0, yb - y) * zf * _smooth(-yb * .9, -yb * .1, y)   # fades out as the point passes behind the body's middle

    def push(self, p, r, ground=True, head=True):
        """p moved just outside the torso and head (and above the ground)"""
        p = p.copy(); d = p - self.pc; z = d.dot(self.up)
        if -.02 <= z <= self.L + .01:
            x, y = d.dot(self.rt), d.dot(self.fw); q = math.sqrt((x / (self.tx + r)) ** 2 + (y / (self.ty + r)) ** 2)
            if q < 1:
                if q < 1e-4: x, y = 0, (self.ty + r) * 1.03
                else: x, y = x / q * 1.03, y / q * 1.03
                p = self.pc + self.up * z + self.rt * x + self.fw * y
        dh = p - self.hc; R = self.hr + r
        if head and dh.length < R:
            p = self.hc + (dh.normalized() if dh.length > 1e-4 else self.fw) * R * 1.02
        if ground and p.z < r: p.z = r
        return p


def joints(P, dim, _lifted=False, prev=None):
    # prev: the previous frame's joints. Elbows and knees then keep bending the way they bent a frame ago (the two-bone
    # solution has two sides; without this an arm passing near its pole can flip its elbow over in a single frame).
    """Solve pose P for a body with proportions dim (see rig_parts.dims) and return its joints and facing vectors.
    This is what drives the cut-out artwork: the game projects these points and lays each art part along its bone.
    With body sizes in dim (body_sizes), nothing passes through the body: hands and the bat are kept out of the torso and
    head, elbows are swung clear of the chest, the bat's toe and the hands stay above the ground, and a body lying on
    the ground (dives) is lifted so that no part of it sinks in."""
    V = Vector; D = dim; pos = V(P['pos']); Ry = Matrix.Rotation(math.radians(P['yaw']), 3, 'Z'); miss = 0
    k = D['HIP'] / HIP                                       # clips are written for the reference body: scale heights to this one
    Rp = Ry @ R3(*P['pel']); pc = pos + Ry @ (V(P['hip']) * k + V((0, 0, D['PEL'])))
    Rc = Rp @ R3(*P['che']); sp = pc + Rp @ V((0, 0, D['SPINE'] - D['PEL']))
    Rh = Rc @ R3(*P['hed']); nk = sp + Rc @ V((0, 0, D['NECK'] - D['SPINE']))
    reach = D['UARM'] + D['LARM']; ka = reach / (UARM + LARM)
    J = {'pc': pc, 'sp': sp, 'nk': nk, 'pf': Rp @ V((0, 1, 0)), 'cf': Rc @ V((0, 1, 0)), 'hf': Rh @ V((0, 1, 0)), 'hu': Rh @ V((0, 0, 1))}
    targets = {}; bat = None; B = _Body(pc, nk, Rc, Rh, D) if 'TX' in D else None
    if P['bat']:
        g, d, roll = P['bat']; g = V(g); g = pos + Ry @ V((g.x, g.y, g.z * (D['NECK'] / NECK))); d = (Ry @ V(d)).normalized()
        if B:                                                # hands held in front of the body, never in it: the bat eases forward, smoothly
            d = _toe_clear(g, d)
            need = max(B.front_gap(g, HANDR), B.front_gap(g - d * .085, HANDR))
            if need > 0: g = g + B.fw * need
            d = _toe_clear(g, d)
        # both hands on the handle: where a hand can't reach its place on the handle, the whole bat comes toward that
        # shoulder (by exactly the shortfall, so it moves smoothly from frame to frame and the hands never leave the grip)
        reach_b = (D['UARM'] + D['LARM']) * .995
        shs = {q: sp + Rc @ V((sgn * D['SHX'], 0, D['SHZ'])) for q, sgn in (('r', 1), ('l', -1))}
        for _ in range(6):
            moved = False
            for q, off in (('r', 0), ('l', .085)):
                dv = (g - d * off) - shs[q]; ex = dv.length - reach_b
                if ex > 1e-4: g = g - dv.normalized() * ex; moved = True
            if not moved: break
        targets = {'r': g, 'l': g - d * .085}
    for s, tag in ((1, 'r'), (-1, 'l')):
        sh = sp + Rc @ V((s * D['SHX'], 0, D['SHZ']))
        root_t = P['HR' if s == 1 else 'HL']; arm = P['AR' if s == 1 else 'AL']
        if tag in targets:
            T = targets[tag]
        elif arm:
            T = sh + Ry @ V(arm) * reach
        else:
            T = pos + Ry @ V(root_t) if root_t else sh + Rc @ (V(P['h' + tag]) * ka)
        if B and tag not in targets: T = B.push(T, HANDR)      # a free hand never goes into the body, the head or the ground
        pole = (Rc @ V(P['e' + tag])).normalized()
        if prev: pole = pole + (prev['el' + tag] - prev['sh' + tag]).normalized() * 1.6     # stay on the side it bent last frame
        el, wr, ms = _ik(sh, T, D['UARM'], D['LARM'], pole); miss = max(miss, ms)
        J['sh' + tag], J['el' + tag], J['wr' + tag] = sh, el, wr
        hj = pc + Rp @ V((s * D['HIPX'], 0, D['HIP'] - D['PEL']))
        f = V(P['f' + tag]); f = V((f.x * (D['FOOTX'] / .07) if abs(abs(f.x) - .07) < .05 else f.x, f.y * k, f.z * k))
        ank = pos + Ry @ (f + V((0, 0, D['ANK'])))
        fwd = (Ry @ V(P['k' + tag])).normalized()
        if prev: fwd = fwd + (prev['kn' + tag] - prev['hj' + tag]).normalized() * 1.2
        kn, ank, ms = _ik(hj, ank, D['HIP'] - D['KNEE'], D['KNEE'] - D['ANK'], fwd); miss = max(miss, ms)
        J['hj' + tag], J['kn' + tag], J['an' + tag] = hj, kn, ank
        J['ff' + tag] = Ry @ Matrix.Rotation(math.radians(P['fy' + tag]), 3, 'Z') @ Matrix.Rotation(math.radians(-P['fp' + tag]), 3, 'X') @ V((0, 1, 0))
    if P['bat'] and (J['wrr'] - targets['r']).length > .004:     # arms too short for the grip: the bat stays in the bottom hand
        pole = (Rc @ V(P['el'])).normalized() + ((prev['ell'] - prev['shl']).normalized() * 1.6 if prev else V((0, 0, 0)))
        g = J['wrr']; el, wr, _ = _ik(J['shl'], g - d * .085, D['UARM'], D['LARM'], pole); J['ell'], J['wrl'] = el, wr
    wrist_r, fore_r = J['wrr'], (J['wrr'] - J['elr']).normalized()
    if P['bat'] or P['bat1']:
        if not P['bat']:
            d1, roll = P['bat1']; d = (Ry @ V(d1)).normalized(); g = wrist_r
            if B: d = _toe_clear(g, d)                       # a bat carried or rested never sinks into the ground
        zc = V((0, 0, 1)).cross(d); w = min(1, max(0, (zc.length - .2) / .4)); cf = Rc @ V((0, 1, 0)); cf = cf - d * cf.dot(d)
        face = (zc.normalized() * w if zc.length > 1e-4 else V((0, 0, 0))) + (cf.normalized() * (1 - w) if cf.length > 1e-4 else V((0, 0, 0)))
        face = Matrix.Rotation(math.radians(roll), 3, d) @ face
        J['bg'], J['bd'], J['bn'] = g, d, (face.normalized() if face.length > 1e-4 else V((0, 1, 0)))
    J['ball'] = 2 if P['ball'] >= 1.5 else 1 if P['ball'] >= .5 else 0     # 1: in the right hand, 2: in the left
    if B and not _lifted:                                    # lying down (dives): lift the body so none of it is under the grass
        low = min(J['wrr'].z - HANDR, J['wrl'].z - HANDR, J['elr'].z - D['ARMR'], J['ell'].z - D['ARMR'], J['knr'].z - D['LEGR'], J['knl'].z - D['LEGR'],
                  B.hc.z - B.hr, *[(pc + B.up * (B.L * f)).z - math.sqrt((B.tx * B.rt.z) ** 2 + (B.ty * B.fw.z) ** 2) for f in (0, .5, 1)])
        if low < -.003:
            P2 = dict(P); h = P2['hip']; P2['hip'] = (h[0], h[1], h[2] + (-low + .006) / k)
            return joints(P2, dim, True, prev)
    return J, miss


def _smooth(a, b, x):
    u = min(1, max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u)


def _toe_clear(g, d):
    """tilt the bat up just enough that its toe doesn't go below the ground (it may rest on it)"""
    toe = g + d * BAT_LEN
    if toe.z >= .004 or g.z <= .01: return d
    dz = (.004 - g.z) / BAT_LEN; hz = Vector((d.x, d.y, 0))
    if hz.length < 1e-4: hz = Vector((0, 1, 0))
    return (hz.normalized() * math.sqrt(max(0, 1 - dz * dz)) + Vector((0, 0, dz))).normalized()


# ---------------------------------------------------------------- interpolation
def _mix(a, b, c, d, u):
    """Catmull-Rom through b..c (a and d are the neighbours) for numbers and tuples of numbers."""
    if b is None or c is None:
        return b if u < .5 else c
    if isinstance(b, (int, float)):
        return .5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u ** 3)
    if isinstance(b[0], (tuple, list)):                      # nested, e.g. bat = (grip, dir, roll)
        return tuple(_mix(a[i], b[i], c[i], d[i], u) for i in range(len(b)))
    return tuple(_mix(a[i], b[i], c[i], d[i], u) for i in range(len(b)))


def _fam(P, S):
    return 'bat' if P['bat'] else 'A' if P['A' + S] is not None else 'H' if P['H' + S] is not None else 'h'


def key_poses(keys, base=REST):
    """the full pose at each key (controls carried forward)"""
    full, cur = [], dict(base)
    for (kt, kv) in keys:
        cur = dict(cur); cur.update(kv); full.append((kt, cur))
    return full


def sample(keys, t, loop=False, base=REST, hands=None):
    """keys: [(time, {control: value, ...}), ...]. Controls missing from a key keep the previous key's value.
    hands: each key's solved hand positions (root space), so that a hand moving between keys that place it in
    different ways (by arm direction, by position, relative to the shoulder) glides between them instead of jumping."""
    full, cur = [], dict(base)
    for (kt, kv) in keys:
        cur = dict(cur); cur.update(kv); full.append((kt, cur))
    n = len(full)
    if loop:
        span = full[-1][0]; t = t % span
    i = max(0, max(k for k in range(n) if full[k][0] <= t + 1e-9)) if t >= full[0][0] else 0
    j = min(i + 1, n - 1)
    if i == j:
        return dict(full[i][1])
    u = (t - full[i][0]) / (full[j][0] - full[i][0])
    if loop:                                                 # the first and last keys of a loop are the same pose
        ih, ik = (i - 1) % (n - 1), ((j + 1) % (n - 1) if j + 1 > n - 1 else j + 1)
    else:
        ih, ik = max(i - 1, 0), min(j + 1, n - 1)
    h, k = full[ih][1], full[ik][1]
    A, B = full[i][1], full[j][1]; out = {}
    for c in B:
        same = type(A[c]) == type(B[c]) or (isinstance(A[c], (int, float)) and isinstance(B[c], (int, float)))
        if not same or A[c] is None:
            out[c] = A[c] if u < .5 else B[c]; continue
        hh = h[c] if type(h[c]) == type(A[c]) or isinstance(h[c], (int, float)) else A[c]
        kk = k[c] if type(k[c]) == type(B[c]) or isinstance(k[c], (int, float)) else B[c]
        out[c] = _mix(hh if hh is not None else A[c], A[c], B[c], kk if kk is not None else B[c], u)
    if hands:
        for tag, S in (('r', 'R'), ('l', 'L')):
            fa, fb = _fam(A, S), _fam(B, S)
            if fa != fb and 'bat' not in (fa, fb):
                out['H' + S] = _mix(hands[ih][tag], hands[i][tag], hands[j][tag], hands[ik][tag], u); out['A' + S] = None
    return out
