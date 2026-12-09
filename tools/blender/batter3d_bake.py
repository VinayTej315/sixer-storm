"""Bakes the 3D batter's clips to frames for the game (from art/3d/Sixer_Storm_Batter_v3.blend).

  powershell -File tools/blender/run.ps1 -Script tools/blender/batter3d_bake.py <out dir> [clip,clip,...]

For each frame it writes <out>/<clip>_<i>.png (Cycles, transparent) and <out>/<clip>_<i>_id.png (flat material ids:
kit red, skin green, hair blue, bat wood yellow, everything else black), rendered from the game's batting camera
(render.js P, cam 0, a 720x1280 screen) over the region the batter can reach, at SCALE times the game's logical pixels.
<out>/frames.json lists each clip's frame times and, per frame, where the bat's toe and bottom hand are on screen.
tools/batter3d_pack.py turns these into the game's atlas.
"""
import sys, os, json, math, bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

out = sys.argv[1]; only = sys.argv[2].split(',') if len(sys.argv) > 2 and sys.argv[2] not in ('', 'all') else None
FEM = len(sys.argv) > 3 and sys.argv[3] == 'fem'                    # the women's batter: the same model with her ponytail
SCALE = 1.2
REGION = (60, 500, 540, 1140)                       # x0, y0, x1, y1 on the 720x1280 game screen
# frame rates per clip: the shots fast through the swing, the idle loops slow
PLAN = {'stance': [0], 'wait': [i * .2 for i in range(16)], 'ready': [i * .2 for i in range(8)], 'backlift': [0, .05, .1, .15, .2, .25, .3],
        'leave': [i / 15 for i in range(20)], 'duck': [0, .07, .14, .21, .28, .35], 'bowled': [i / 15 for i in range(11)]}
SHOT_T = [i / 24 for i in range(13)] + [.6, .72, .85, .97, 1.1]          # 24 fps to the finish, then the settle
for s in ('drive', 'loft', 'cover', 'flick', 'glance', 'cut', 'late', 'pull'): PLAN[s] = SHOT_T
for s in ('flick', 'glance', 'pull', 'drive', 'loft', 'cover'): PLAN[s] = [i / 24 for i in range(13)] + [.6, .68, .76, .84, .92, 1.0, 1.08, 1.16, 1.24, 1.31, 1.38]   # the leg-side shots' longer settle, the bat lowered down the leg side
PLAN['cut'] = [i / 24 for i in range(13)] + [.6, .68, .76, .84, .92, 1.0, 1.08, 1.16]   # the cut's settle down the off side
for s in ('cele_six', 'cele_four'): PLAN[s] = [i / 12 for i in range(25)]    # celebrations between balls: 12 fps is plenty
CAM1 = bool(os.environ.get('CAM1'))                 # CAM1=1: from the bowler's end (render.js P cam 1), the stick-style set
FEET = (262, 932)                                   # where his feet are on the game screen (the pack's anchor)
if CAM1:
    SCALE = 2.0; REGION = (260, 420, 580, 780); FEET = (415.6, 709.9)
    for s in ('drive', 'loft', 'cover', 'flick', 'pull'): PLAN[s] = [i / 30 for i in range(20)]      # one steady 30 fps swing to the stance
    for s in ('glance', 'cut', 'late'): PLAN[s] = [i / 30 for i in range(19)]
    PLAN['backlift'] = [i / 30 for i in range(10)]; PLAN['leave'] = [i / 20 for i in range(20)]

if os.environ.get('STICK') and not CAM1:            # STICK=1: the stick-style set (v6) from behind the batter (2026-12-07: the bowler's-end view parked)
    REGION = (60, 430, 540, 1140)
    for s in ('flick', 'pull'): PLAN[s] = [i / 30 for i in range(22)] + [.74]   # the swing, the unwind and the stance
    for s in ('drive', 'offdrive', 'cover', 'loft', 'loftcover', 'cut', 'upper'): PLAN[s] = [i / 30 for i in range(21)] + [.68]   # the off-side set (2026-12-08), 0.684 s
    for s in ('glance', 'late'): PLAN[s] = [i / 30 for i in range(19)]
    PLAN['backlift'] = [i / 30 for i in range(10)]; PLAN['leave'] = [i / 20 for i in range(20)]
    for s in ('drive', 'cover'): PLAN[s] = [i / 30 for i in range(26)] + [.84]          # v9 (2026-12-09): the drives hold their finish, 0.84 s
    PLAN['sweep'] = [i / 30 for i in range(23)] + [.77]; PLAN['scoop'] = [i / 30 for i in range(22)] + [.746]

bpy.ops.wm.open_mainfile(filepath=os.environ.get('BLEND') or r'C:\GAME_DEV\2D cricket game\art\3d\Sixer_Storm_Batter_v3.blend')   # BLEND=<file> bakes a trial
sc = bpy.context.scene; T = json.loads(sc['clips']); O = bpy.data.objects
if CAM1:
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'build', 'stick')); import cam1; cam1.setup(sc)
cam = sc.camera
BATL = float(sc.get('bat_len', .425)); GRIP = float(sc.get('grip', [0, .09])[1])      # v3: the blueprint bat (tools/blender/batter3d_v3_build.py)
prefs = bpy.context.preferences.addons['cycles'].preferences
for t in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = t; prefs.get_devices(); [setattr(d, 'use', True) for d in prefs.devices]; sc.cycles.device = 'GPU'; break
    except Exception: pass
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 720, 1280, round(SCALE * 100)
sc.render.use_border = True; sc.render.use_crop_to_border = True
sc.render.border_min_x, sc.render.border_max_x = REGION[0] / 720, REGION[2] / 720
sc.render.border_min_y, sc.render.border_max_y = 1 - REGION[3] / 1280, 1 - REGION[1] / 1280
sc.render.film_transparent = True

ID = {'kit': (1, 0, 0), 'skin': (0, 1, 0), 'hair': (0, 0, 1), 'bat_wood': (1, 1, 0), 'plate': (1, 0, 1)}
mats = [m for m in bpy.data.materials if m.users]


def mode(beauty):
    O['seven'].hide_render = True                  # the game writes each batter's own number (on the plate, see below)
    O['num_plate'].hide_render = beauty
    for n in ('ponytail', 'pony_tie'):
        if n in O: O[n].hide_render = not FEM
    if beauty:
        sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = True
        sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'      # bright, saturated, like the art
        bg = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs['Strength'].default_value = .8
        O['key'].data.energy = 2.6; O['rim'].data.energy = 1.8
    else:
        sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading
        sh.light = 'FLAT'; sh.color_type = 'MATERIAL'; sh.show_shadows = False; sh.show_cavity = False; sh.show_object_outline = False
        sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
        sc.display.render_aa = 'OFF'
        for m in mats: m.diffuse_color = (*ID.get(m.name, (0, 0, 0)), 1)


def screen(p):
    v = world_to_camera_view(sc, cam, p); return [round(v.x * 720, 1), round((1 - v.y) * 1280, 1)]


os.makedirs(out, exist_ok=True)
meta = {'scale': SCALE, 'region': REGION, 'feet': FEET, 'clips': {}}
jobs = []
for c, ts in PLAN.items():
    if only and c not in only: continue
    cl = T[c]; fr = []
    for i, t in enumerate(ts):
        f = cl['f0'] + t * cl['fps']; fi = int(math.floor(f)); sub = f - fi
        sc.frame_set(fi, subframe=sub); bpy.context.view_layer.update()
        bat = O['bat'].matrix_world; toe = bat @ Vector((0, 0, -BATL)); grip = bat @ Vector((0, 0, -GRIP))
        pl = O['num_plate'].evaluated_get(bpy.context.evaluated_depsgraph_get()); pm = pl.matrix_world; vs = pl.data.vertices; nv = len(vs)
        plate = [screen(pm @ vs[k].co) for k in (0, 10, nv - 11, nv - 1)]       # bottom-left, bottom-right, top-left, top-right
        fr.append({'t': round(t, 4), 'tip': screen(toe), 'grip': screen(grip), 'plate': plate}); jobs.append((c, i, fi, sub))
    meta['clips'][c] = {'dur': cl['dur'], 'frames': fr}
for beauty in (True, False):
    mode(beauty)
    for c, i, fi, sub in jobs:
        sc.frame_set(fi, subframe=sub)
        sc.render.filepath = os.path.join(out, '%s_%d%s.png' % (c, i, '' if beauty else '_id')); bpy.ops.render.render(write_still=True)
json.dump(meta, open(os.path.join(out, 'frames.json'), 'w'), indent=1)
print('baked', len(jobs), 'frames')
