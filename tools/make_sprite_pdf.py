"""Builds the batsman sprite-sheet document for one camera set, from its baked sheets and the rig data.

  tools/.venv/Scripts/python tools/make_sprite_pdf.py --cam behind_batsman      (or behind_bowler)   [--preview <dir>]

A set lives in art/sprites/batsman_<cam>/: sheets/batsman_<clip>_<cam>.png, batsman_sprites_<cam>.json, and the PDF written here.
"""
import json, os, datetime, sys
from PIL import Image
from pdfmini import PDF, wrap, text_width

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAM = sys.argv[sys.argv.index('--cam') + 1] if '--cam' in sys.argv else 'behind_batsman'
CAMNAME = {'behind_batsman': 'Behind the batsman', 'behind_bowler': 'Behind the bowler'}[CAM]
OTHER = {'behind_batsman': 'behind_bowler', 'behind_bowler': 'behind_batsman'}[CAM]
SPR = os.path.join(ROOT, 'art', 'sprites', 'batsman_' + CAM)
OUT = os.path.join(SPR, 'Batsman_Sprites_%s.pdf' % CAMNAME.replace('the ', '').title().replace(' ', '_'))
meta = json.load(open(os.path.join(SPR, 'batsman_sprites_%s.json' % CAM)))
for _v in meta['clips'].values(): _v['sheets'] = {CAM: _v['sheet']}
rig = json.loads((lambda s: s[s.index('{'):s.rindex('}') + 1])(open(os.path.join(ROOT, 'www', 'assets', 'rig.js'), encoding='utf-8').read()))['hero']
art = json.loads((lambda s: s[s.index('{'):s.rindex('}') + 1])(open(os.path.join(ROOT, 'www', 'assets', 'atlas.js'), encoding='utf-8').read()))
CW, CH, PX, PY, COLS = meta['cell']['w'], meta['cell']['h'], meta['pivot']['x'], meta['pivot']['y'], meta['columns']
NAVY, GOLD, INK, MUTE, LINE, PAPER = '#141a40', '#ffd23f', '#1d2233', '#5c6480', '#d5d9e6', '#eef1f6'
CAMS = [c for c in [('behind_batsman', 'Behind the batsman (batting view)'), ('behind_bowler', 'Behind the bowler (bowler\'s view)')] if c[0] == CAM]

ANG = '(angle from straight; + = off side)'
CLIPS = [
    ('wait', 'STANCE', 'Stance between balls (and while you set up). Upright and side-on, knees soft, chest open to the off side, head level and turned to the bowler; the bat stands grounded in front of him with both hands together on the handle at the waist. He breathes, shifts his weight and taps the bat once a loop.',
     'Between balls: walk-back, bowling-card and aiming phases. Loops.', {0: 'settled', 30: 'weight shift', 60: 'tap: bat lifts', 70: 'bat highest', 81: 'bat down again', 95: 'loops to 0'}),
    ('ready', 'READY', 'Set as the bowler runs in: sinks a touch, bat lifted just off the ground and very still, a slight give in the knees.',
     'From the start of the bowler\'s run-up to the release. Loops.', {0: 'set', 12: 'lowest', 24: 'back up', 36: 'highest'}),
    ('backlift', 'BACKLIFT', 'As the ball is bowled the bat comes up and back toward the keeper, ready to come down.',
     'From the release. Play once and hold the last frame until the shot or the ball arrives.', {0: 'from ready', 4: 'lifting', 9: 'top of backlift (held)'}),
    ('drive', 'STRAIGHT DRIVE', 'Back past the bowler: stride in, fast straight downswing, full follow-through to a high finish over the shoulder, held, then relaxes to watch the ball.',
     'Swipe within 17° of straight, ground shot. With LOFT on this angle plays LOFT.', None),
    ('cover', 'COVER DRIVE', 'Through the off side in front of square.', 'Swipe 17°–57° to the off side, ground shot. With LOFT on: LOFT.', None),
    ('cut', 'SQUARE CUT', 'Off the back foot with a horizontal bat, square on the off side.', 'Swipe 57°–109° to the off side (ground or lofted).', None),
    ('late', 'LATE CUT', 'Dabbed late and fine, behind point.', 'Swipe more than 109° to the off side.', None),
    ('pull', 'PULL', 'Swivels and swings across the line to the leg side.', 'Swipe 57°–109° to the leg side; also 17°–57° leg side with LOFT on.', None),
    ('flick', 'FLICK', 'Off the pads through midwicket.', 'Swipe 17°–57° to the leg side, ground shot.', None),
    ('glance', 'LEG GLANCE', 'Turned fine down the leg side.', 'Swipe more than 109° to the leg side.', None),
    ('loft', 'LOFTED DRIVE', 'The big hit over the top, finishing wrapped over the shoulder.', 'Swipe within 57° of straight on the off side, or straight, with LOFT on.', None),
    ('leave', 'LEAVE', 'No shot: the bat is lifted high and away while the ball goes by.', 'When the ball passes without a swing.', {0: 'from backlift', 5: 'lifting clear', 10: 'held high'}),
    ('duck', 'DUCK', 'Ducks under a bouncer.', 'Bouncer the batter chooses to evade (AI batters in bowling mode).', {0: 'from backlift', 5: 'dropping', 10: 'under it'}),
    ('bowled', 'BOWLED', 'Freezes, then the head drops; he keeps facing down the pitch (he never looks to the camera). The game then plays the walk-off (walk clip, not part of this set).',
     'When the stumps are hit.', {0: 'stance', 9: 'head drops', 21: 'slumped'}),
]
SHOT_KEYS = {0: 'bat at the top', 2: 'downswing', 4: 'CONTACT (0.13 s)', 7: 'follow-through', 10: 'bat rising', 15: 'high finish (0.50 s)', 22: 'finish held to here', 33: 'relaxed, watching'}


def sheet(clip, cam):
    return Image.open(os.path.join(SPR, 'sheets', 'batsman_%s_%s.png' % (clip, cam)))


def on_paper(im, col=PAPER):
    bg = Image.new('RGBA', im.size, tuple(int(col[i:i + 2], 16) for i in (1, 3, 5)) + (255,)); bg.alpha_composite(im.convert('RGBA')); return bg.convert('RGB')


def cell(sh, i):
    c, r = i % COLS, i // COLS
    return sh.crop((c * CW, r * CH, (c + 1) * CW, (r + 1) * CH))


def checker(w, h, s=8):
    im = Image.new('RGB', (w, h), (235, 238, 245)); px = im.load()
    for y in range(h):
        for x in range(w):
            if (x // s + y // s) % 2: px[x, y] = (222, 226, 236)
    return im


pdf = PDF('Sixer Storm - Batsman Sprite Sheets')
W, M = 595.28, 40
page_no = [0]


def new_page(title, sub=''):
    p = pdf.page(); page_no[0] += 1
    p.rect(0, 0, W, 64, fill=NAVY); p.rect(0, 64, W, 3, fill=GOLD)
    p.text(M, 38, title, 20, bold=True, color='#ffffff')
    if sub: p.text(W - M, 38, sub, 10, color='#c3ccff', align='right')
    p.text(W / 2, 826, 'Sixer Storm  ·  Batsman sprite sheets  ·  page %d' % page_no[0], 8, color=MUTE, align='center')
    return p


def table(p, x, y, cols, rows, size=8.5, head_bg=NAVY, zebra='#f4f6fb', lead=15):
    tw = sum(c[1] for c in cols)
    p.rect(x, y, tw, lead + 2, fill=head_bg); cx = x
    for name, w in cols: p.text(cx + 5, y + lead - 3, name, size, bold=True, color='#ffffff'); cx += w
    y += lead + 2
    for i, r in enumerate(rows):
        hgt = max(len(wrap(str(v), size, w - 10)) for v, (n, w) in zip(r, cols)) * (size * 1.25) + 5
        if i % 2: p.rect(x, y, tw, hgt, fill=zebra)
        cx = x
        for v, (n, w) in zip(r, cols):
            for k, l in enumerate(wrap(str(v), size, w - 10)): p.text(cx + 5, y + size + 2 + k * size * 1.25, l, size, color=INK)
            cx += w
        y += hgt
    p.line(x, y, x + tw, y, LINE)
    return y


# ---------------------------------------------------------------- cover
p = pdf.page(); page_no[0] += 1
p.rect(0, 0, W, 842, fill=NAVY); p.rect(0, 300, W, 4, fill=GOLD)
p.text(M, 110, 'SIXER STORM', 16, bold=True, color=GOLD)
p.text(M, 160, 'Batsman sprite sheets', 34, bold=True, color='#ffffff')
p.text(M, 192, 'Stance and shots  ·  14 animations  ·  30 fps', 13, color='#c3ccff')
p.rect(M, 210, text_width(CAMNAME.upper() + ' CAMERA', 12, True) + 24, 26, fill=GOLD); p.text(M + 12, 228, CAMNAME.upper() + ' CAMERA', 12, bold=True, color=NAVY)
p.text(M, 262, 'Generated %s from the game\'s own animation data' % datetime.date.today().strftime('%d %b %Y'), 10, color='#9fb0ff')
shots = ['drive', 'cover', 'cut', 'late', 'pull', 'flick', 'glance', 'loft']
for i, s in enumerate(shots):                                 # each shot at its high finish, from the bowler's end
    im = on_paper(cell(sheet(s, CAM), 15), '#1f2758')
    x, y = M + (i % 4) * 130, 330 + (i // 4) * 170
    p.image(im, x, y, 125, 125 * CH / CW); p.text(x + 62, y + 115, s.upper(), 10, bold=True, color=GOLD, align='center')
y = 690
for l in ['What is in this document', '• Sprite format: frame size, pivot, frame rate, cameras, file naming (page 2)',
          '• All animations at a glance, and how the game picks a shot from the swipe (pages 3–4)',
          '• One page per animation: key frames and the full sheet (pages 5–18)',
          '• How he is built in the game: parts atlas, body proportions, bat sprite (pages 19–20)']:
    p.text(M, y, l, 11 if not l.startswith('W') else 13, bold=l.startswith('W'), color='#ffffff' if l.startswith('W') else '#c3ccff'); y += 20

# ---------------------------------------------------------------- format
p = new_page('Sprite format', 'how to read the sheets')
y = 96
y = p.para(M, y, 'The batsman in Sixer Storm is animated as a cut-out rig of the original character art: each body part is a piece of the '
           'artwork laid along a skeleton that is animated in Blender (see the last page). These sheets are that animation baked to '
           'ordinary sprite frames, so they can be used in any engine or tool. They match the game exactly.', 10.5, W - 2 * M) + 10
rows = [('Frame rate', '30 frames per second for every animation (frame i is at i / 30 s).'),
        ('Frame (cell) size', '%d × %d px, transparent background.' % (CW, CH)),
        ('Pivot', '(%d, %d) in every cell: the point on the ground between his feet. Place this point on the crease.' % (PX, PY)),
        ('Character size', 'The batsman is %d px tall (helmet top to the ground) in every frame.' % meta['character_height_px']),
        ('Sheet layout', '%d columns, row by row; frame 0 is top-left. A sheet is %d px wide (fewer columns if the clip is shorter).' % (COLS, COLS * CW)),
        ('Camera', ('This set: behind the batsman, the batting view (from behind his right shoulder, azimuth -12°, elevation 21°). '
                    if CAM == 'behind_batsman' else 'This set: behind the bowler, the bowler\'s view (from the bowler\'s end, facing him, azimuth 152°, elevation 11°). ')
                   + 'The same animations from the other camera are a separate set (batsman_%s) with its own document.' % OTHER),
        ('Handedness', 'Right-handed. For a left-hander, flip the frames horizontally about the pivot, and mirror his position and shot directions.'),
        ('Kit and bat', 'Storm XI kit as drawn; Willow Classic bat. The game recolours kits, skin and hair at run time, and the shop bats are drawn on top.'),
        ('Shadow', 'Not included: the game draws a soft ellipse on the ground under the pivot.'),
        ('Loops', 'STANCE (wait) and READY loop seamlessly: the last frame flows into frame 0. All other clips play once.'),
        ('Files', 'sheets/batsman_<clip>_%s.png (14 sheets) and batsman_sprites_%s.json (cell size, pivot, fps, columns, and for '
                  'each clip its frame count, duration, loop flag, key marks and sheet file).' % (CAM, CAM))]
y = table(p, M, y, [('Item', 120), ('Detail', W - 2 * M - 120)], rows, size=9.5, lead=16) + 18
# a cell diagram with the pivot
p.image(on_paper(cell(sheet('wait', CAM), 0), PAPER), M, y, CW * .62, CH * .62)
p.rect(M, y, CW * .62, CH * .62, stroke='#9aa3bd', lw=.8)
px, py = M + PX * .62, y + PY * .62
p.line(px - 9, py, px + 9, py, '#ff3b4d', 1.4); p.line(px, py - 9, px, py + 9, '#ff3b4d', 1.4)
p.text(M + CW * .62 + 14, y + 24, 'One cell, %d × %d px' % (CW, CH), 11, bold=True, color=INK)
p.para(M + CW * .62 + 14, y + 44, 'The red cross is the pivot (%d, %d): the ground point between his feet. It is in the same place in every frame of '
       'every sheet, so frames can be swapped without any offsets.' % (PX, PY), 9.5, W - 2 * M - CW * .62 - 14)

# ---------------------------------------------------------------- summary
p = new_page('All animations', '14 clips · 30 fps')
rows = []
for c, name, desc, when, keys in CLIPS:
    m = meta['clips'][c]; s = m['sheets'][CAM]
    kk = keys if keys is not None else SHOT_KEYS
    rows.append((name + '\n', c, str(m['frames']), '%.2f s' % m['duration'], 'yes' if m['loop'] else 'no',
                 ', '.join('%d %s' % (k, v) for k, v in list(kk.items())[:4]) + ('…' if len(kk) > 4 else ''), '%d×%d (%d×%d)' % (s['w'], s['h'], s['cols'], s['rows'])))
y = table(p, M, 92, [('Animation', 92), ('Clip', 52), ('Frames', 44), ('Length', 44), ('Loop', 32), ('Key frames', 152), ('Sheet px (cols×rows)', 99)],
          [(r[0].strip(),) + r[1:] for r in rows], size=8.5, lead=15) + 16
y = p.para(M, y, 'This set has one sheet per animation (14 sheets); the other camera\'s set has the same animations. All eight shots share one timing: the bat comes down from the top of '
           'the backlift, meets the ball at frame 4 (0.13 s), follows through to a high finish at frame 15 (0.50 s), holds it to frame 22, and '
           'relaxes by frame 33 (1.1 s).', 10, W - 2 * M) + 8

# ---------------------------------------------------------------- shot selection and flow
p = new_page('Shot selection and game flow', 'how the clips are used')
y = p.para(M, 96, 'The player swipes; the direction of the swipe from straight up the pitch picks the shot (angles measured from straight, '
           'positive toward the off side), and the LOFT button turns the drives into the lofted drive.', 10.5, W - 2 * M) + 8
y = table(p, M, y, [('Swipe direction', 175), ('Ground shot', 160), ('LOFT on', 180)],
          [('More than 109° to the off side', 'LATE CUT (late)', 'LATE CUT'),
           ('57° – 109° to the off side', 'SQUARE CUT (cut)', 'SQUARE CUT'),
           ('17° – 57° to the off side', 'COVER DRIVE (cover)', 'LOFTED DRIVE (loft)'),
           ('Within 17° of straight', 'STRAIGHT DRIVE (drive)', 'LOFTED DRIVE (loft)'),
           ('17° – 57° to the leg side', 'FLICK (flick)', 'PULL (pull)'),
           ('57° – 109° to the leg side', 'PULL (pull)', 'PULL'),
           ('More than 109° to the leg side', 'LEG GLANCE (glance)', 'LEG GLANCE')], size=9.5, lead=16) + 22
p.text(M, y, 'Order of play for one ball', 13, bold=True, color=INK); y += 20
for k, (a, b) in enumerate([('STANCE (wait)', 'loops between balls and while the bowler walks back.'),
                            ('READY (ready)', 'loops from the start of the bowler\'s run-up until he lets the ball go.'),
                            ('BACKLIFT (backlift)', 'plays once from the release; hold its last frame.'),
                            ('SHOT', 'on a well-timed swipe, play the shot from frame 4 (the contact frame) so the bat meets the ball on time; '
                                     'on a miss, play it from frame 0 at 0.9 speed. Hold frame 22, relax to 33, stay on the last frame.'),
                            ('LEAVE (leave)', 'if the ball goes past without a swing.'),
                            ('DUCK (duck)', 'if he sways under a bouncer.'),
                            ('BOWLED (bowled)', 'if the stumps are hit; the walk-off follows.'),
                            ('Back to STANCE', 'for the next ball.')]):
    p.rect(M, y - 9, 16, 16, fill=GOLD); p.text(M + 8, y + 3, str(k + 1), 9, bold=True, color=NAVY, align='center')
    p.text(M + 26, y + 3, a, 10, bold=True, color=INK); y = p.para(M + 26 + text_width(a + '  ', 10, True), y + 3, b, 10, W - 2 * M - 26 - text_width(a + '  ', 10, True)) + 6
y += 8
p.para(M, y, 'Changing clips: the game blends the skeleton from one clip into the next over 0.25 s, so there is never a jump. With sprites, '
       'cut on the frames named above (they were chosen to match) or cross-fade over 6–8 frames. In the game the shot is also chosen '
       'by the batter\'s side: a left-hander uses the mirrored frames and his off side is the other way.', 10, W - 2 * M)

# ---------------------------------------------------------------- one page per animation
for c, name, desc, when, keys in CLIPS:
    m = meta['clips'][c]; kk = keys if keys is not None else SHOT_KEYS
    p = new_page(name, 'clip "%s"  ·  %d frames  ·  %.2f s%s' % (c, m['frames'], m['duration'], '  ·  loops' if m['loop'] else ''))
    y = p.para(M, 92, desc, 10.5, W - 2 * M) + 4
    y = p.para(M, y, 'When: ' + when, 10, W - 2 * M, color=MUTE, italic=True) + 10
    # key frames, larger, from both cameras
    ks = [k for k in kk if k < m['frames']][:8]; n = len(ks); cw = min(124, (W - 2 * M - (n - 1) * 6) / n) if n <= 4 else (W - 2 * M - 3 * 6) / 4
    per = 4 if n > 4 else n
    for cam, label in CAMS:
        sh = sheet(c, cam); p.text(M, y + 4, label, 9.5, bold=True, color=INK); y += 10
        for j, k in enumerate(ks):
            x = M + (j % per) * (cw + 6); yy = y + (j // per) * (cw * CH / CW + 22)
            p.image(on_paper(cell(sh, k)), x, yy, cw, cw * CH / CW)
            p.text(x + 3, yy + cw * CH / CW + 11, '#%d  %.2f s' % (k, k / 30), 8, bold=True, color=INK)
            p.text(x + 3, yy + cw * CH / CW + 20, kk[k], 7.5, color=MUTE)
        y += ((n - 1) // per + 1) * (cw * CH / CW + 22) + 10
    # both full sheets
    p.text(M, y + 2, 'Full sheet', 11, bold=True, color=INK); y += 10
    bw = W - 2 * M                                          # one camera per document: the whole sheet, as large as the page allows
    for i, (cam, label) in enumerate(CAMS):
        s = m['sheets'][cam]; sh = sheet(c, cam); bh = bw * s['h'] / s['w']
        if y + bh > 780: bh = 780 - y; bw2 = bh * s['w'] / s['h']
        else: bw2 = bw
        img = on_paper(sh).resize((int(bw2 * 2.2), int(bh * 2.2)), Image.LANCZOS)
        x = M + i * (bw + 14)
        p.image(img, x, y, bw2, bh); p.rect(x, y, bw2, bh, stroke=LINE, lw=.6)
        p.text(x, y + bh + 11, s['file'], 7.5, bold=True, color=INK)
        p.text(x, y + bh + 20, '%d × %d px  ·  %d × %d cells' % (s['w'], s['h'], s['cols'], s['rows']), 7.5, color=MUTE)

# ---------------------------------------------------------------- how it is built: parts atlas and bat
p = new_page('How the batsman is built', 'cut-out rig and bat sprite')
y = p.para(M, 92, 'In the game the batsman is not drawn from sprite sheets. His original artwork is cut into body parts (below), in four views '
           '(front, back, side, three-quarter head); the animation is a skeleton solved in Blender for his proportions, exported at 30 fps, and '
           'each part is drawn along its bone, choosing the view that matches the way that part faces the camera. The kit, skin and hair are '
           'recoloured from mask images of the same layout.', 10, W - 2 * M) + 8
atlas = Image.open(os.path.join(ROOT, 'www', 'assets', rig['img']))
aw = W - 2 * M; ah = aw * atlas.height / atlas.width
p.image(on_paper(atlas, '#ffffff').resize((int(aw * 2.4), int(ah * 2.4)), Image.LANCZOS), M, y, aw, ah); p.rect(M, y, aw, ah, stroke=LINE, lw=.6)
p.text(M, y + ah + 11, '%s  ·  %d × %d px  ·  masks: rig_hero_kit.png, rig_hero_skin.png, rig_hero_hair.png' % (rig['img'], atlas.width, atlas.height), 8, color=MUTE)
y += ah + 26
NAMES = {'head': 'head', 'torso': 'torso', 'uarm': 'upper arm', 'larm': 'forearm + glove', 'uleg': 'thigh', 'lleg': 'shin + pad', 'foot': 'foot'}
rows = []
for v in ('front', 'back', 'side', 'quarter'):
    V = rig['views'][v]
    for pn, q in V['parts'].items():
        base, _, s = pn.partition('_')
        rows.append((v, NAMES.get(base, base) + (' (%s)' % ('right' if s == 'r' else 'left') if s else ''), '%d, %d' % (q[0], q[1]), '%d × %d' % (q[2], q[3]),
                     '%.0f, %.0f' % (q[4], q[5]), '%.0f, %.0f' % (q[6], q[7])))
half = (len(rows) + 1) // 2
cols = [('View', 34), ('Part', 72), ('x, y', 40), ('w × h', 38), ('Joint A', 36), ('Joint B', 36)]
tw = sum(w for _, w in cols)
y0 = y
table(p, M, y0, cols, rows[:half], size=6.6, lead=12)
table(p, M + tw + (W - 2 * M - 2 * tw), y0, cols, rows[half:], size=6.6, lead=12)
p = new_page('Parts and bat details', 'reference')
y = p.para(M, 92, 'Each part is a rectangle (x, y, w, h) in the atlas. Joint A is where the part attaches to its parent (shoulder, elbow, hip, '
           'knee, neck), joint B where the next part starts; both are in pixels inside the part. The part is drawn with joint A on its '
           'joint and rotated and stretched so that joint B lies on the next joint.', 10, W - 2 * M) + 10
d = rig['dims']
rows = [('Ankle height', '%.3f' % d['ANK']), ('Knee height', '%.3f' % d['KNEE']), ('Hip joint height', '%.3f' % d['HIP']), ('Pelvis', '%.3f' % d['PEL']),
        ('Spine (chest base)', '%.3f' % d['SPINE']), ('Neck', '%.3f' % d['NECK']), ('Shoulder width (half)', '%.3f' % d['SHX']), ('Shoulder drop', '%.3f' % d['SHZ']),
        ('Upper arm', '%.3f' % d['UARM']), ('Forearm', '%.3f' % d['LARM']), ('Hip width (half)', '%.3f' % d['HIPX']), ('Foot spacing', '%.3f' % d['FOOTX'])]
p.text(M, y, 'Body proportions (fractions of his height)', 11, bold=True, color=INK); y += 8
y = table(p, M, y, [('Measure', 160), ('Value', 70)], rows, size=9, lead=14) + 22
bf = art['cast']['frames']['bat']; b = rig['bat']
p.text(M, y, 'The bat', 11, bold=True, color=INK); y += 8
y = table(p, M, y, [('Item', 160), ('Value', W - 2 * M - 160)],
          [('Sprite', 'cast.png, frame at (%d, %d), %d × %d px; drawn area (%d, %d, %d × %d)' % (bf['x'], bf['y'], bf['w'], bf['h'], *bf['box'])),
           ('Grip point', '(%.1f, %.1f) in that frame: where the bottom hand holds it' % (b[0], b[1])),
           ('Toe point', '(%.1f, %.1f) in that frame' % (b[2], b[3])),
           ('Drawn length', 'grip to toe = 0.38 of the batsman\'s height (76 px for a 200 px batsman)'),
           ('Edge-on', 'seen edge-on the blade narrows to half its width'),
           ('Shop bats', 'the same sprite recoloured: Thunder Blade, Precision Pro, Inferno, Golden Legend')], size=9, lead=14) + 20
cast = Image.open(os.path.join(ROOT, 'www', 'assets', art['cast']['img'])).crop((bf['x'], bf['y'], bf['x'] + bf['w'], bf['y'] + bf['h']))
p.image(on_paper(cast, '#ffffff'), M, y, 120, 120); p.rect(M, y, 120, 120, stroke=LINE, lw=.6)
gx, gy, tx, ty = M + b[0] * 120 / 256, y + b[1] * 120 / 256, M + b[2] * 120 / 256, y + b[3] * 120 / 256
p.line(gx - 5, gy, gx + 5, gy, '#ff3b4d', 1.2); p.line(gx, gy - 5, gx, gy + 5, '#ff3b4d', 1.2); p.line(tx - 5, ty, tx + 5, ty, '#2f6bff', 1.2); p.line(tx, ty - 5, tx, ty + 5, '#2f6bff', 1.2)
p.text(M + 132, y + 40, 'red: grip point', 9, color='#ff3b4d'); p.text(M + 132, y + 56, 'blue: toe point', 9, color='#2f6bff')

pdf.save(OUT)
if '--preview' in sys.argv:                                   # page images, for checking the layout
    from pdfmini import preview
    d = sys.argv[sys.argv.index('--preview') + 1]; os.makedirs(d, exist_ok=True)
    for i, pg in enumerate(pdf.pages): preview(pg, 1.1).save(os.path.join(d, 'page%02d.png' % (i + 1)))
print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB,', len(pdf.pages), 'pages')
