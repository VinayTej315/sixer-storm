"""Pulls the text and the embedded images out of a PDF (no PDF library needed: zlib and Pillow).

  tools/.venv/Scripts/python tools/pdf_extract.py <file.pdf> <out dir>

Writes <out>/text.txt (text from each page's content, in order) and <out>/img_<n>.png|jpg for every image object.
Handles the common cases: FlateDecode / DCTDecode streams, RGB / Gray / CMYK images, SMask alpha, and text shown
with Tj / TJ / ' / " (including <hex> strings and simple ToUnicode maps).
"""
import os, re, sys, zlib
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
data = open(src, 'rb').read()

objs = {}
for m in re.finditer(rb'(\d+)\s+(\d+)\s+obj\b', data):
    objs[int(m.group(1))] = m.end()


def obj_body(n):
    """the object's dictionary text and its raw stream bytes (or None)"""
    s = objs[n]; e = data.find(b'endobj', s)
    body = data[s:e]
    k = body.find(b'stream')
    if k < 0:
        return body, None
    head = body[:k]
    st = k + 6
    if body[st:st + 2] == b'\r\n':
        st += 2
    elif body[st:st + 1] in (b'\n', b'\r'):
        st += 1
    lm = re.search(rb'/Length\s+(\d+)(\s+\d+\s+R)?', head)
    if lm and not lm.group(2):
        raw = body[st:st + int(lm.group(1))]
    elif lm:
        ln = int(re.search(rb'(\d+)', obj_body(int(lm.group(1)))[0]).group(1)); raw = body[st:st + ln]
    else:
        raw = body[st:body.rfind(b'endstream')]
    return head, raw


def decode(head, raw):
    if b'/FlateDecode' in head:
        try:
            return zlib.decompress(raw)
        except zlib.error:
            return zlib.decompressobj().decompress(raw)
    return raw


def num(head, key, default=None):
    m = re.search(key + rb'\s+(\d+)', head)
    return int(m.group(1)) if m else default


# ---------------------------------------------------------------- images
nimg = 0
for n in sorted(objs):
    head, raw = obj_body(n)
    if raw is None or b'/Subtype' not in head or b'/Image' not in head:
        continue
    w, h = num(head, rb'/Width'), num(head, rb'/Height')
    try:
        if b'/DCTDecode' in head:
            path = os.path.join(out, 'img_%03d_obj%d.jpg' % (nimg, n)); open(path, 'wb').write(raw)
            im = Image.open(path)
        else:
            px = decode(head, raw); bpc = num(head, rb'/BitsPerComponent', 8)
            if b'/DeviceRGB' in head or b'/ICCBased' in head and len(px) >= w * h * 3:
                mode = 'RGB'
            elif b'/DeviceCMYK' in head:
                mode = 'CMYK'
            else:
                mode = 'L'
            ch = {'RGB': 3, 'CMYK': 4, 'L': 1}[mode]
            if bpc != 8 or len(px) < w * h * ch:
                continue
            im = Image.frombytes(mode, (w, h), px[:w * h * ch])
        sm = re.search(rb'/SMask\s+(\d+)\s+\d+\s+R', head)
        if sm:
            mh, mr = obj_body(int(sm.group(1))); mp = decode(mh, mr)
            mw, mhh = num(mh, rb'/Width'), num(mh, rb'/Height')
            if len(mp) >= mw * mhh:
                a = Image.frombytes('L', (mw, mhh), mp[:mw * mhh]).resize(im.size)
                im = im.convert('RGB'); im.putalpha(a)
        path = os.path.join(out, 'img_%03d_obj%d.png' % (nimg, n)); im.convert('RGBA' if im.mode in ('RGBA', 'LA') else 'RGB').save(path)
        print('image', nimg, 'obj', n, im.size, im.mode); nimg += 1
    except Exception as ex:
        print('skip image obj', n, ex)

# ---------------------------------------------------------------- text
tounicode = {}
for n in sorted(objs):
    head, raw = obj_body(n)
    if raw is None:
        continue
    try:
        txt = decode(head, raw)
    except Exception:
        continue
    if b'begincmap' in txt:
        cmap = {}
        for blk in re.findall(rb'beginbfchar(.*?)endbfchar', txt, re.S):
            for a, b in re.findall(rb'<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>', blk):
                cmap[int(a, 16)] = bytes.fromhex(b.decode()).decode('utf-16-be', 'ignore')
        for blk in re.findall(rb'beginbfrange(.*?)endbfrange', txt, re.S):
            for a, b, c in re.findall(rb'<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>', blk):
                s, e, d = int(a, 16), int(b, 16), int(c, 16)
                for k in range(s, e + 1):
                    cmap[k] = chr(d + k - s)
        tounicode[n] = cmap

allmap = {}
for m in tounicode.values():
    allmap.update(m)


def show(s, hexs):
    if hexs is not None:
        b = bytes.fromhex(hexs.decode() + ('0' if len(hexs) % 2 else ''))
        if allmap:
            if len(b) % 2 == 0:
                codes = [b[i] * 256 + b[i + 1] for i in range(0, len(b), 2)]
                t = ''.join(allmap.get(c, '') for c in codes)
                if t:
                    return t
            return ''.join(allmap.get(c, chr(c)) for c in b)
        return b.decode('latin-1')
    s = re.sub(rb'\\([nrtbf()\\])', lambda m: {b'n': b'\n', b'r': b'', b't': b' ', b'b': b'', b'f': b'', b'(': b'(', b')': b')', b'\\': b'\\'}[m.group(1)], s)
    s = re.sub(rb'\\(\d{1,3})', lambda m: bytes([int(m.group(1), 8) & 255]), s)
    if allmap and all(c in allmap for c in s):
        return ''.join(allmap[c] for c in s)
    return s.decode('latin-1')


lines = []
for n in sorted(objs):
    head, raw = obj_body(n)
    if raw is None or b'/Subtype' in head or b'/Length1' in head:
        continue
    try:
        txt = decode(head, raw)
    except Exception:
        continue
    if b'BT' not in txt or b'ET' not in txt:
        continue
    page = []
    for bt in re.findall(rb'BT(.*?)ET', txt, re.S):
        line = ''
        for m in re.finditer(rb'\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]*>|\[|\]|T\*|Td|TD|Tj|TJ|\'|"', bt):
            tok = m.group(0)
            if tok.startswith(b'('):
                line += show(tok[1:-1], None)
            elif tok.startswith(b'<') and not tok.startswith(b'<<'):
                line += show(None, re.sub(rb'\s', b'', tok[1:-1]))
            elif tok in (b'T*', b'Td', b'TD', b"'", b'"'):
                line += '\n'
        page.append(line)
    if page:
        lines.append('=== content obj %d ===\n' % n + '\n'.join(p for p in page if p.strip()))
open(os.path.join(out, 'text.txt'), 'w', encoding='utf-8').write('\n\n'.join(lines))
print('images', nimg, 'text blocks', len(lines))
