"""A very small PDF writer (no dependencies beyond Pillow): pages with text in the standard Helvetica fonts, filled and
stroked rectangles, lines, and JPEG images. Coordinates are in points from the top-left of the page.

    pdf = PDF(); p = pdf.page(); p.text(40, 60, 'Hello', 18, bold=True); p.image(pil_img, 40, 80, 200, 100); pdf.save('a.pdf')
"""
import io, zlib
from PIL import ImageFont

_METRIC = {}


def _font(bold):
    k = 'b' if bold else 'r'
    if k not in _METRIC:
        try:
            _METRIC[k] = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf' if bold else 'C:/Windows/Fonts/arial.ttf', 1000)   # Arial shares Helvetica's widths
        except OSError:
            _METRIC[k] = None
    return _METRIC[k]


def text_width(s, size, bold=False):
    f = _font(bold)
    return f.getlength(s) / 1000 * size if f else len(s) * size * .52


def wrap(s, size, width, bold=False):
    out, line = [], ''
    for w in s.split(' '):
        t = (line + ' ' + w).strip()
        if line and text_width(t, size, bold) > width: out.append(line); line = w
        else: line = t
    if line: out.append(line)
    return out


def _esc(s):
    b = s.encode('cp1252', 'replace')
    return b.replace(b'\\', b'\\\\').replace(b'(', b'\\(').replace(b')', b'\\)')


def _col(c):
    if isinstance(c, str): c = tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))
    return ' '.join('%.3f' % (v / 255) for v in c)


class Page:
    def __init__(self, pdf, w, h): self.pdf, self.w, self.h, self.ops, self.imgs, self.cmds = pdf, w, h, [], set(), []   # cmds: the same drawing, for previews

    def text(self, x, y, s, size=10, bold=False, color='#222222', align='left', italic=False):
        if align != 'left':
            tw = text_width(s, size, bold); x -= tw if align == 'right' else tw / 2
        f = 'F2' if bold else 'F3' if italic else 'F1'; self.cmds.append(('text', x, y, s, size, bold, color))
        self.ops.append(b'BT /%s %.2f Tf %s rg %.2f %.2f Td (%s) Tj ET' % (f.encode(), size, _col(color).encode(), x, self.h - y, _esc(s)))

    def para(self, x, y, s, size, width, lead=None, **kw):
        lead = lead or size * 1.35
        for i, l in enumerate(wrap(s, size, width, kw.get('bold', False))): self.text(x, y + i * lead, l, size, **kw)
        return y + len(wrap(s, size, width, kw.get('bold', False))) * lead

    def rect(self, x, y, w, h, fill=None, stroke=None, lw=1):
        self.cmds.append(('rect', x, y, w, h, fill, stroke, lw)); o = b''
        if fill: o += _col(fill).encode() + b' rg '
        if stroke: o += _col(stroke).encode() + b' RG %.2f w ' % lw
        o += b'%.2f %.2f %.2f %.2f re ' % (x, self.h - y - h, w, h) + (b'B' if fill and stroke else b'f' if fill else b'S')
        self.ops.append(o)

    def line(self, x1, y1, x2, y2, color='#cccccc', lw=1):
        self.cmds.append(('line', x1, y1, x2, y2, color, lw))
        self.ops.append(b'%s RG %.2f w %.2f %.2f m %.2f %.2f l S' % (_col(color).encode(), lw, x1, self.h - y1, x2, self.h - y2))

    def image(self, img, x, y, w, h, quality=88):
        self.cmds.append(('image', img, x, y, w, h)); name = self.pdf._image(img, quality); self.imgs.add(name)
        self.ops.append(b'q %.2f 0 0 %.2f %.2f %.2f cm /%s Do Q' % (w, h, x, self.h - y - h, name.encode()))


class PDF:
    def __init__(self, title=''):
        self.pages, self.images, self.title = [], [], title

    def page(self, w=595.28, h=841.89):
        p = Page(self, w, h); self.pages.append(p); return p

    def _image(self, img, quality):
        buf = io.BytesIO(); img.convert('RGB').save(buf, 'JPEG', quality=quality, optimize=True)
        self.images.append((img.width, img.height, buf.getvalue())); return 'Im%d' % len(self.images)

    def save(self, path):
        objs = []                                            # object bodies; object n is objs[n - 1]
        def add(b): objs.append(b); return len(objs)
        cat = add(None); pages = add(None)
        fonts = {f: add(b'<< /Type /Font /Subtype /Type1 /BaseFont /%s /Encoding /WinAnsiEncoding >>' % n.encode())
                 for f, n in (('F1', 'Helvetica'), ('F2', 'Helvetica-Bold'), ('F3', 'Helvetica-Oblique'))}
        imgs = {}
        for i, (w, h, data) in enumerate(self.images):
            imgs['Im%d' % (i + 1)] = add(b'<< /Type /XObject /Subtype /Image /Width %d /Height %d /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length %d >>\nstream\n' % (w, h, len(data)) + data + b'\nendstream')
        kids = []
        for p in self.pages:
            c = zlib.compress(b'\n'.join(p.ops))
            cs = add(b'<< /Length %d /Filter /FlateDecode >>\nstream\n' % len(c) + c + b'\nendstream')
            fr = b' '.join(b'/%s %d 0 R' % (f.encode(), n) for f, n in fonts.items())
            xr = b' '.join(b'/%s %d 0 R' % (n.encode(), imgs[n]) for n in sorted(p.imgs))
            kids.append(add(b'<< /Type /Page /Parent %d 0 R /MediaBox [0 0 %.2f %.2f] /Contents %d 0 R /Resources << /Font << %s >> /XObject << %s >> >> >>' % (pages, p.w, p.h, cs, fr, xr)))
        objs[cat - 1] = b'<< /Type /Catalog /Pages %d 0 R >>' % pages
        objs[pages - 1] = b'<< /Type /Pages /Kids [%s] /Count %d >>' % (b' '.join(b'%d 0 R' % k for k in kids), len(kids))
        info = add(b'<< /Title (%s) /Producer (Sixer Storm tools/pdfmini.py) >>' % _esc(self.title))
        out = bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); offs = []
        for i, b in enumerate(objs):
            offs.append(len(out)); out += b'%d 0 obj\n' % (i + 1) + b + b'\nendobj\n'
        x = len(out)
        out += b'xref\n0 %d\n0000000000 65535 f \n' % (len(objs) + 1) + b''.join(b'%010d 00000 n \n' % o for o in offs)
        out += b'trailer\n<< /Size %d /Root %d 0 R /Info %d 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (len(objs) + 1, cat, info, x)
        open(path, 'wb').write(bytes(out))


def preview(page, scale=1.2):
    """the page drawn with Pillow (for checking a layout without a PDF renderer)"""
    from PIL import Image, ImageDraw
    rgb = lambda c: c if not isinstance(c, str) else tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))
    im = Image.new('RGB', (int(page.w * scale), int(page.h * scale)), 'white'); d = ImageDraw.Draw(im); fonts = {}
    for c in page.cmds:
        if c[0] == 'rect':
            _, x, y, w, h, fill, stroke, lw = c
            d.rectangle([x * scale, y * scale, (x + w) * scale, (y + h) * scale], fill=rgb(fill) if fill else None, outline=rgb(stroke) if stroke else None, width=max(1, int(lw * scale)))
        elif c[0] == 'line':
            _, x1, y1, x2, y2, col, lw = c; d.line([x1 * scale, y1 * scale, x2 * scale, y2 * scale], fill=rgb(col), width=max(1, int(lw * scale)))
        elif c[0] == 'image':
            _, img, x, y, w, h = c; im.paste(img.convert('RGB').resize((max(1, int(w * scale)), max(1, int(h * scale)))), (int(x * scale), int(y * scale)))
        else:
            _, x, y, s, size, bold, col = c; k = (bold, int(size * scale))
            if k not in fonts: fonts[k] = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf' if bold else 'C:/Windows/Fonts/arial.ttf', max(6, int(size * scale)))
            d.text((x * scale, y * scale), s, fill=rgb(col), font=fonts[k], anchor='ls')
    return im
