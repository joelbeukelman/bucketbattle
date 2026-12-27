"""
Round six: app icon 6 (the red kit bucket from a low, turned angle, sticks crossed on the head) as the main icon asset.
  * icons/colour-*.png: the bucket in each brand colour on brand backgrounds (1024, unrounded);
  * icons/cast-*.png: the drum with the website's drummers behind it (1024, unrounded);
  * compositions/*.png: the drum and the drummers with the website's type (the cream wordmark, Archivo 800 at
    width 112 for "They play. You answer.", as on bucketbattle.app);
  * icons-sheet.png and compositions-sheet.png.
Renders come from ../../drums/render.py (views i03, c-*, k-*). Usage:
  python3 -I build.py <icons render dir> <colours render dir> <cast render dir> <brand dir>
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ICR, COL, CAST, BRAND = sys.argv[1:5]
HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(HERE, 'icons'), exist_ok=True)
os.makedirs(os.path.join(HERE, 'compositions'), exist_ok=True)
ARCHIVO = os.path.join(BRAND, 'fonts', 'Archivo[wdth,wght].ttf')

def archivo(size, wght=800, wdth=112):
    f = ImageFont.truetype(ARCHIVO, size)
    f.set_variation_by_axes([wght, wdth])
    return f

def hexrgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])

def radial(stops, w, h, cx=0.28, cy=0.15, r=1.1):
    yy, xx = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    t = np.clip(np.hypot(xx - cx, (yy - cy) * h / w) / r, 0, 1)
    out = np.zeros((h, w, 3))
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        m = (t >= t0) & (t <= t1); k = ((t - t0) / max(t1 - t0, 1e-6))[..., None]
        out = np.where(m[..., None], hexrgb(c0) * (1 - k) + hexrgb(c1) * k, out)
    return out

def load(d, view):
    cut = np.asarray(Image.open(os.path.join(d, f'{view}-cutout.png')).convert('RGBA')).astype(np.float32) / 255
    sh = np.asarray(Image.open(os.path.join(d, f'{view}-shadow.png')).convert('L')).astype(np.float32) / 255
    P = cut.shape[0] // 2
    return np.pad(cut, ((P, P), (P, P), (0, 0))), np.pad(sh, P, constant_values=1.0)

def framed(cut, sh, w, h, fill=0.8, cx=0.5, cy=0.5, anchor_bottom=None):
    """Place the render so its subject fills `fill` of the frame's smaller side, centred at (cx, cy) of the frame."""
    a = cut[..., 3]; ys, xs = np.where(a > 0.05)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    k = fill * min(w, h) / max(x1 - x0, y1 - y0)
    if anchor_bottom is not None: k = fill * h / (y1 - y0)
    W, H = int(cut.shape[1] * k), int(cut.shape[0] * k)
    c = np.asarray(Image.fromarray((cut * 255).astype(np.uint8), 'RGBA').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    s = np.asarray(Image.fromarray((sh * 255).astype(np.uint8), 'L').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    # Fade the contact shadow out towards the edges of the render, and drop the faint floor noise, so no box shows.
    yy, xx = np.mgrid[0:H, 0:W]
    pad = cut.shape[0] // 4 * k
    ex = np.minimum(xx - pad, (W - pad) - xx) / (0.18 * (W - 2 * pad)); ey = np.minimum(yy - pad, (H - pad) - yy) / (0.18 * (H - 2 * pad))
    win = np.clip(np.minimum(ex, ey), 0, 1); win = win * win * (3 - 2 * win)
    dark = np.clip((1 - s) - 0.04, 0, 1) / 0.96
    s = 1 - dark * win
    ox = int(cx * w - (x0 + x1) / 2 * k)
    oy = int(cy * h - (y0 + y1) / 2 * k) if anchor_bottom is None else int(anchor_bottom * h - y1 * k)
    C = np.zeros((h, w, 4), np.float32); S = np.ones((h, w), np.float32)
    sx0, sy0 = max(0, -ox), max(0, -oy); dx0, dy0 = max(0, ox), max(0, oy)
    ww, hh = min(W - sx0, w - dx0), min(H - sy0, h - dy0)
    C[dy0:dy0 + hh, dx0:dx0 + ww] = c[sy0:sy0 + hh, sx0:sx0 + ww]
    S[dy0:dy0 + hh, dx0:dx0 + ww] = s[sy0:sy0 + hh, sx0:sx0 + ww]
    return C, S[..., None]

def over(img, C, S, shadow=0.85):
    img = img * (1 - (1 - S) * shadow)
    a = C[..., 3:4]
    return C[..., :3] * a + img * (1 - a)

def to_im(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')

PAL = {
    'sky': [(0, '#ffac49'), (0.3, '#ff8e53'), (0.62, '#f56e57'), (0.78, '#e45c52'), (1, '#d0454d')],
    'yellow': [(0, '#ffe27a'), (0.5, '#ffd23f'), (1, '#ff9f1c')],
    'teal': [(0, '#46b9ae'), (0.55, '#2f8f88'), (1, '#1f5e5b')],
    'deep': [(0, '#3f9a95'), (0.55, '#2f6e6e'), (1, '#1d4848')],
    'coral': [(0, '#ffa184'), (0.55, '#ff7a59'), (1, '#e0553a')],
    'cream': [(0, '#fffaf0'), (0.6, '#fbf4e6'), (1, '#efe2c8')],
    'ink': [(0, '#3a3430'), (0.6, '#1c1714'), (1, '#0e0b09')],
    'brick': [(0, '#d4614a'), (0.55, '#b8432f'), (1, '#8a2f20')],
    'red': [(0, '#ff6b76'), (0.55, '#e63946'), (1, '#b8202f')],
}
S = 1024
icons = []
def icon(name, title, render, bg, fill=0.84, shadow=0.8):
    cut, sh = render
    C, Sh = framed(cut, sh, S, S, fill)
    img = over(radial(PAL[bg], S, S), C, Sh, shadow)
    to_im(img).save(os.path.join(HERE, 'icons', f'{name}.png')); icons.append((name, title)); print(name)

red = load(ICR, 'i03-low-dynamic')
c = {k: load(COL, f'c-{k}') for k in ('teal', 'yellow', 'coral', 'orange', 'cream', 'ink')}
icon('colour-01-red-on-yellow', 'Red on yellow (icon 6)', red, 'yellow')
icon('colour-02-teal-on-sky', 'Teal on the warm sky', c['teal'], 'sky')
icon('colour-03-yellow-on-deep-teal', 'Yellow on deep teal', c['yellow'], 'deep')
icon('colour-04-coral-on-cream', 'Coral on cream', c['coral'], 'cream', shadow=0.7)
icon('colour-05-orange-on-ink', 'Orange on ink', c['orange'], 'ink', shadow=0.9)
icon('colour-06-cream-on-brick', 'Cream on brick', c['cream'], 'brick')
icon('colour-07-ink-on-yellow', 'Ink on yellow', c['ink'], 'yellow')
icon('colour-08-red-on-teal', 'Red on teal', red, 'teal')
icon('cast-01-casey', 'Casey behind the drum', load(CAST, 'k-icon-casey'), 'yellow', fill=0.92)
icon('cast-02-gallon', 'Gallon behind the drum', load(CAST, 'k-icon-gallon'), 'deep', fill=0.92)
icon('cast-03-duo', 'Bap and Dot behind the drum', load(CAST, 'k-icon-duo'), 'sky', fill=0.92)

# --- Compositions with the website's type --------------------------------------------------------------
WM = Image.open(os.path.join(BRAND, 'png', 'wordmark-cream-2400w.png')).convert('RGBA')
WM_INK = Image.open(os.path.join(BRAND, 'png', 'wordmark-color-2400w.png')).convert('RGBA')
comps = []
def paste_wm(im, wm, x, y, w):
    k = w / wm.width; m = wm.resize((int(w), int(wm.height * k)), Image.LANCZOS); im.paste(m, (int(x), int(y)), m); return m.height

def text(im, s, x, y, size, fill, anchor='la', wght=800, wdth=112, track=-0.035, shadow=True):
    d = ImageDraw.Draw(im); f = archivo(size, wght, wdth)
    if shadow:
        sh = Image.new('L', im.size, 0); ImageDraw.Draw(sh).text((x, y + size * 0.06), s, font=f, fill=110, anchor=anchor)
        sh = sh.filter(ImageFilter.GaussianBlur(size * 0.18))
        im.paste((0, 0, 0), (0, 0), sh)
    d.text((x, y), s, font=f, fill=fill, anchor=anchor)

def pill(im, x, y, w, h, label, size, fg, bg):
    d = ImageDraw.Draw(im); d.rounded_rectangle([x, y, x + w, y + h], radius=h / 2, fill=bg)
    d.text((x + w / 2, y + h / 2), label, font=archivo(size, 700, 100), fill=fg, anchor='mm')

def comp(name, title, w, h, draw):
    im = draw(w, h); im.save(os.path.join(HERE, 'compositions', f'{name}.png')); comps.append((name, title, w, h)); print(name)

def social_square(w, h):
    base = radial(PAL['yellow'], w, h, 0.3, 0.2, 1.1)
    C, Sh = framed(*red, w, h, 0.52, 0.5, 0.56)
    im = to_im(over(base, C, Sh, 0.8))
    paste_wm(im, WM, w * 0.32, h * 0.06, w * 0.36)
    text(im, 'They play. You answer.', w / 2, h * 0.9, int(w * 0.068), '#1c1714', 'mm', shadow=False)
    return im

def share_card(w, h):
    base = radial(PAL['ink'], w, h, 0.7, 0.4, 0.9)
    glow = radial([(0, '#2fc6b8'), (1, '#1c1714')], w, h, 0.18, 0.95, 0.55) * 0.35 + radial([(0, '#f5b13d'), (1, '#1c1714')], w, h, 0.95, 0.15, 0.5) * 0.35
    base = np.clip(base * 0.7 + glow, 0, 1)
    C, Sh = framed(*load(CAST, 'k-casey-bucket'), w, h, 0.95, 0.74, anchor_bottom=0.98)
    im = to_im(over(base, C, Sh, 0.0))
    paste_wm(im, WM, w * 0.06, h * 0.09, w * 0.17)
    text(im, 'They play.', w * 0.06, h * 0.42, int(h * 0.13), '#fbf4e6')
    text(im, 'You answer.', w * 0.06, h * 0.56, int(h * 0.13), '#fbf4e6')
    pill(im, int(w * 0.06), int(h * 0.78), int(w * 0.2), int(h * 0.1), 'Play on the web', int(h * 0.036), '#1c1714', '#fbf4e6')
    return im

def story(w, h):
    base = radial(PAL['deep'], w, h, 0.5, 0.3, 1.0)
    im = to_im(base)
    paste_wm(im, WM, w * 0.27, h * 0.05, w * 0.46)
    text(im, 'They play.', w / 2, h * 0.245, int(w * 0.1), '#fbf4e6', 'mm')
    text(im, 'You answer.', w / 2, h * 0.305, int(w * 0.1), '#fbf4e6', 'mm')
    arr = np.asarray(im).astype(np.float32) / 255
    C, Sh = framed(*red, w, h, 0.56, 0.5, 0.52)
    arr = over(arr, C, Sh, 0.8)
    C, Sh = framed(*load(CAST, 'k-lineup'), w, h, 0.3, 0.5, anchor_bottom=0.96)
    arr = over(arr, C, Sh, 0.0)
    return to_im(arr)

def banner(w, h):
    base = radial(PAL['sky'], w, h, 0.5, 0.0, 1.0)
    C, Sh = framed(*load(CAST, 'k-lineup'), w, h, 0.62, 0.5, anchor_bottom=1.0)
    arr = over(base, C, Sh, 0.0)
    C, Sh = framed(*red, w, h, 0.42, 0.5, 0.74)
    im = to_im(over(arr, C, Sh, 0.7))
    paste_wm(im, WM, w * 0.4, h * 0.06, w * 0.2)
    return im

def lockup_icon(w, h):
    """The icon beside the wordmark and the tagline, on cream: a header or press lockup."""
    im = Image.new('RGB', (w, h), (251, 244, 230))
    ic = Image.open(os.path.join(HERE, 'icons', 'colour-01-red-on-yellow.png')).resize((int(h * 0.7), int(h * 0.7)), Image.LANCZOS)
    m = Image.new('L', (ic.width * 4, ic.height * 4), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, m.width - 1, m.height - 1], radius=int(m.width * 0.2237), fill=255)
    m = m.resize(ic.size, Image.LANCZOS)
    sh = Image.new('L', (w, h), 0); sh.paste(m, (int(h * 0.15), int(h * 0.15 + h * 0.03))); sh = sh.filter(ImageFilter.GaussianBlur(h * 0.03))
    im.paste((120, 90, 60), (0, 0), sh.point(lambda v: v * 0.5))
    im.paste(ic, (int(h * 0.15), int(h * 0.15)), m)
    paste_wm(im, WM_INK, h * 1.0, h * 0.14, h * 0.5 * WM_INK.width / WM_INK.height)
    text(im, 'They play. You answer.', h * 1.0, h * 0.8, int(h * 0.1), '#1c1714', 'lm', shadow=False)
    return im

comp('comp-01-social-square', 'Social square: wordmark, drum, tagline', 1080, 1080, social_square)
comp('comp-02-share-card', 'Share card: Casey on the bucket, site type', 1200, 630, share_card)
comp('comp-03-story', 'Story: wordmark, tagline, drum, the crew', 1080, 1920, story)
comp('comp-04-banner', 'Banner: the crew behind the drum', 2400, 1000, banner)
comp('comp-05-icon-lockup', 'Icon with the wordmark and tagline', 2000, 640, lockup_icon)

# --- Sheets ----------------------------------------------------------------------------------------
f1, f2, f0 = archivo(30, 700, 100), archivo(22, 500, 100), archivo(50, 800, 112)
def rounded(im, s):
    im = im.resize((s, s), Image.LANCZOS); m = Image.new('L', (s * 4, s * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, s * 4 - 1, s * 4 - 1], radius=int(s * 4 * 0.2237), fill=255)
    return im, m.resize((s, s), Image.LANCZOS)
CWI, M = 520, 48
cols = 4; rows = (len(icons) + cols - 1) // cols
sheet = Image.new('RGB', (M * (cols + 1) + CWI * cols, 160 + rows * (CWI + 200)), (251, 244, 230))
d = ImageDraw.Draw(sheet)
d.text((M, 50), 'Bucket Battle · round 6 app icons, from icon 6', font=f0, fill=(28, 23, 20))
for i, (n, title) in enumerate(icons):
    x, y = M + (i % cols) * (CWI + M), 160 + (i // cols) * (CWI + 200)
    im = Image.open(os.path.join(HERE, 'icons', n + '.png'))
    big, m = rounded(im, 440); sheet.paste(big, (x + 40, y), m)
    xx = x + 40
    for s in (87, 60, 40):
        sm, mm = rounded(im, s); sheet.paste(sm, (xx, y + 460 + 87 - s), mm); xx += s + 22
    d.text((x + 40, y + 570), title, font=f1, fill=(28, 23, 20))
sheet.save(os.path.join(HERE, 'icons-sheet.png')); print('icons-sheet')

W = 2600; y = 160; placed = []
for n, title, w, h in comps:
    k = min((W - 2 * M) / w, 900 / h) if w >= h else 900 / h
    placed.append((n, title, int(w * k), int(h * k)))
# Rows: square + share + story on one row, banner and lockup full width.
rowsC = [placed[:3], [placed[3]], [placed[4]]]
H = 160 + sum(max(p[3] for p in r) + 100 for r in rowsC)
sheet = Image.new('RGB', (W, H), (251, 244, 230)); d = ImageDraw.Draw(sheet)
d.text((M, 50), 'Bucket Battle · round 6 compositions with the website’s type and drummers', font=f0, fill=(28, 23, 20))
for r in rowsC:
    hmax = max(p[3] for p in r)
    if len(r) > 1:
        scale = min(1, (W - M * (len(r) + 1)) / sum(p[2] for p in r))
        r = [(n, t, int(w * scale), int(h * scale)) for n, t, w, h in r]; hmax = max(p[3] for p in r)
    x = M
    for n, title, w, h in r:
        im = Image.open(os.path.join(HERE, 'compositions', n + '.png')).resize((w, h), Image.LANCZOS)
        sheet.paste(im, (x, y)); d.text((x, y + h + 14), title, font=f2, fill=(76, 64, 56)); x += w + M
    y += hmax + 100
sheet.save(os.path.join(HERE, 'compositions-sheet.png')); print('compositions-sheet')
