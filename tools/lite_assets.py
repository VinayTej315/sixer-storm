"""Lite APK (LITE=1 bash tools/build-apk.sh): re-encode the 3D batter colour sheets a little smaller, in the build copy only.
The recolour masks (*_m.webp) and everything else are left exactly as they are, so kit colours stay right.
usage: python lite_assets.py <build>/assets/www/assets [quality]"""
import os, re, sys
from PIL import Image

d = sys.argv[1]; q = int(sys.argv[2]) if len(sys.argv) > 2 else 74
before = after = 0
for f in sorted(os.listdir(d)):
    if not re.fullmatch(r'bat3d\w*_\d+\.webp', f): continue           # the colour sheets only (not *_m.webp)
    p = os.path.join(d, f); before += os.path.getsize(p)
    im = Image.open(p); im.load()
    im.save(p, 'WEBP', quality=q, alpha_quality=95, method=6)
    after += os.path.getsize(p)
print('lite: batter sheets %.1f MB -> %.1f MB' % (before / 1048576, after / 1048576))
