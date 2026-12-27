"""
Round five app icons: the red kit bucket with crossed sticks (drum render 03), in several profiles.
Each icon is a 1024 x 1024 square with no rounding (Apple rounds it), made from a transparent render and its
contact shadow, composited on a background. Usage: python3 -I icons.py <renders dir> <out dir>
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
S = 1024

def load(view):
    cut = np.asarray(Image.open(os.path.join(SRC, f'{view}-cutout.png')).convert('RGBA')).astype(np.float32) / 255
    sh = np.asarray(Image.open(os.path.join(SRC, f'{view}-shadow.png')).convert('L')).astype(np.float32) / 255
    return cut, sh

def crop(cut, sh, fill=0.78, dy=0.0):
    """Square crop around the drum so it fills `fill` of the icon's width or height, nudged by dy (share of size)."""
    P = cut.shape[0] // 2
    cut = np.pad(cut, ((P, P), (P, P), (0, 0)))
    sh = np.pad(sh, P, constant_values=1.0)
    a = cut[..., 3]
    ys, xs = np.where(a > 0.05)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    side = max(x1 - x0, y1 - y0) / fill
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2 - dy * side
    box = (int(cx - side / 2), int(cy - side / 2), int(cx + side / 2), int(cy + side / 2))
    c = Image.fromarray((cut * 255).astype(np.uint8), 'RGBA').crop(box).resize((S, S), Image.LANCZOS)
    s = Image.fromarray((sh * 255).astype(np.uint8), 'L').crop(box).resize((S, S), Image.LANCZOS)
    return np.asarray(c).astype(np.float32) / 255, np.asarray(s).astype(np.float32)[..., None] / 255

def hexrgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])

def radial(stops, cx=0.28, cy=0.15, r=1.1):
    yy, xx = np.mgrid[0:S, 0:S] / S
    t = np.clip(np.hypot(xx - cx, yy - cy) / r, 0, 1)
    out = np.zeros((S, S, 3))
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        m = (t >= t0) & (t <= t1); k = ((t - t0) / max(t1 - t0, 1e-6))[..., None]
        out = np.where(m[..., None], hexrgb(c0) * (1 - k) + hexrgb(c1) * k, out)
    return out

def comp(bg, cut, sh, shadow=1.0, extra=None):
    ratio = 1 - (1 - sh) * shadow
    img = bg * ratio
    if extra is not None: img = extra(img)
    a = cut[..., 3:4]
    return np.clip(cut[..., :3] * a + img * (1 - a), 0, 1)

def save(img, name):
    Image.fromarray((img * 255 + 0.5).astype(np.uint8), 'RGB').save(os.path.join(OUT, f'{name}.png'))
    print(name)

def ring(img, r, w, col, alpha=1.0, cy=0.5):
    """A thin painted ring behind the drum."""
    m = Image.new('L', (S, S), 0); d = ImageDraw.Draw(m)
    c = (S / 2, S * cy)
    d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], outline=255, width=w)
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)[..., None] / 255 * alpha
    return img * (1 - m) + hexrgb(col) * m

SKY = [(0, '#ffac49'), (0.3, '#ff8e53'), (0.62, '#f56e57'), (0.78, '#e45c52'), (1, '#d0454d')]
TEAL = [(0, '#3f9a95'), (0.55, '#2f6e6e'), (1, '#1d4848')]
YELLOW = [(0, '#ffe27a'), (0.5, '#ffd23f'), (1, '#ff9f1c')]
CREAM = [(0, '#fffaf0'), (0.6, '#fbf4e6'), (1, '#efe2c8')]
NIGHT = [(0, '#2d3540'), (0.6, '#171b21'), (1, '#0b0d10')]

c1, s1 = crop(*load('i01-three-quarter'), fill=0.8)
c2, s2 = crop(*load('i02-overhead'), fill=0.82)
c3, s3 = crop(*load('i03-low-dynamic'), fill=0.84)
c4, s4 = crop(*load('i04-studio'), fill=0.8)
c5, s5 = crop(*load('i05-clay'), fill=0.8)

save(comp(radial(SKY), c1, s1, 0.8), 'icon-01-sunset')
save(comp(radial(SKY), c2, s2, 0.8), 'icon-02-overhead')
save(comp(radial(TEAL, 0.5, 0.35, 0.9), c1, s1, 0.9, lambda im: ring(im, 455, 10, '#fbf4e6', 0.9)), 'icon-03-teal-ring')
save(comp(radial(NIGHT, 0.5, 0.35, 0.95), c4, s4, 0.9), 'icon-04-night')
save(comp(radial(CREAM, 0.4, 0.25, 1.0), c5, s5, 0.8), 'icon-05-cream')
save(comp(radial(YELLOW, 0.3, 0.2, 1.0), c3, s3, 0.8), 'icon-06-yellow-dynamic')

# Transparent drum for lockups: the three-quarter view, cropped tight.
a = c1[..., 3]; ys, xs = np.where(a > 0.02)
Image.fromarray((c1 * 255).astype(np.uint8), 'RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)).save(os.path.join(OUT, 'drum-cutout.png'))
print('drum-cutout')

# Sheet: each icon rounded as on a home screen, large, then at true sizes.
from PIL import ImageFont
NAMES = [('icon-01-sunset', 'Sunset', 'The render as it is, on the kit’s warm icon sky'),
         ('icon-02-overhead', 'Overhead', 'From above: the head reads as a circle, the sticks as an X'),
         ('icon-03-teal-ring', 'Teal ring', 'Deep teal with a cream ring, like the seal you liked'),
         ('icon-04-night', 'Night', 'Studio light on near-black, the drum glossy'),
         ('icon-05-cream', 'Cream', 'Soft clay light on cream paper, calm and matte'),
         ('icon-06-yellow-dynamic', 'Yellow, tilted', 'A lower, turned angle on kit yellow, more motion')]
ARC = os.environ.get('ARCHIVO')
f1 = ImageFont.truetype(ARC, 34) if ARC else ImageFont.load_default()
f2 = ImageFont.truetype(ARC, 22) if ARC else ImageFont.load_default()
f0 = ImageFont.truetype(ARC, 52) if ARC else ImageFont.load_default()
def rounded(im, s):
    im = im.resize((s, s), Image.LANCZOS); m = Image.new('L', (s * 4, s * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, s * 4 - 1, s * 4 - 1], radius=int(s * 4 * 0.2237), fill=255)
    return im, m.resize((s, s), Image.LANCZOS)
CW, M = 720, 56
sheet = Image.new('RGB', (M * 4 + CW * 3, 170 + 2 * 820), (251, 244, 230))
d = ImageDraw.Draw(sheet)
d.text((M, 50), 'Bucket Battle · round 5 app icons, from the drum render with crossed sticks', fill=(28, 23, 20), font=f0)
for i, (n, title, note) in enumerate(NAMES):
    x, y = M + (i % 3) * (CW + M), 170 + (i // 3) * 820
    im = Image.open(os.path.join(OUT, n + '.png')).convert('RGB')
    big, m = rounded(im, 520); sheet.paste(big, (x + (CW - 520) // 2, y), m)
    xx = x + 40
    for s in (120, 87, 60, 40):
        sm, mm = rounded(im, s); sheet.paste(sm, (xx, y + 540 + 120 - s), mm); xx += s + 26
    d.text((x, y + 690), f'{n[5:7]}  {title}', fill=(28, 23, 20), font=f1)
    d.text((x, y + 736), note, fill=(106, 93, 82), font=f2)
sheet.save(os.path.join(OUT, '..', 'icons-sheet.png'))
print('icons-sheet')
