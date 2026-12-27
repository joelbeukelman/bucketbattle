"""
High-resolution views of the game's own bucket drums, for logo and icon work.

Geometry comes from the game:
  * the first-person kit bucket: the turned profile in packages/play/src/battle/Kit.tsx, rebuilt here as a lathe
    (smooth, 192 sides) and also loaded as exported from the game (16 hard facets, as it looks in play);
  * the drummers' buckets, bucket stack and double bucket on stands: exported from packages/characters
    (buildInstrument) by export-drums.ts into models/;
  * the sticks: the plain starter pair from packages/characters/src/sticks.
Renders with Mitsuba 3 (path tracer). Each view writes a transparent PNG (for compositing) and a finished PNG on
its own background, with a soft contact shadow.

Usage: python3 -I render.py <models dir> <out dir> [view ...]
"""
import json, math, os, sys
import numpy as np
from PIL import Image
import mitsuba as mi

mi.set_variant('llvm_ad_rgb')
T = mi.ScalarTransform4f
MODELS, OUT = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3:])
TMP = os.path.join(OUT, '_ply')
os.makedirs(TMP, exist_ok=True)

def srgb2lin(c):
    c = np.asarray(c, np.float32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def hexc(h):
    h = h.lstrip('#'); return srgb2lin([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])

def tone(h, l):
    """HSL lightness offset, like THREE.Color.offsetHSL(0, 0, l)."""
    import colorsys
    h = h.lstrip('#'); r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    hh, ll, ss = colorsys.rgb_to_hls(r, g, b)
    r, g, b = colorsys.hls_to_rgb(hh, min(1, max(0, ll + l)), ss)
    return '#%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255))

def write_ply(path, V, F, C, N=None):
    n = len(V)
    props = 'property float x\nproperty float y\nproperty float z\n' + ('property float nx\nproperty float ny\nproperty float nz\n' if N is not None else '') + 'property float r\nproperty float g\nproperty float b\n'
    hdr = f'ply\nformat binary_little_endian 1.0\nelement vertex {n}\n{props}element face {len(F)}\nproperty list uchar int vertex_indices\nend_header\n'
    vb = np.hstack([V] + ([N] if N is not None else []) + [C]).astype('<f4').tobytes()
    fb = np.zeros(len(F), dtype=[('n', 'u1'), ('i', '<i4', 3)]); fb['n'] = 3; fb['i'] = F
    open(path, 'wb').write(hdr.encode() + vb + fb.tobytes())
    return path

_n = [0]
def tmpname(k):
    _n[0] += 1; return os.path.join(TMP, f'{k}-{_n[0]}.ply')

# --- Geometry -------------------------------------------------------------------------------------
def lathe(rows, sides=192, name='lathe'):
    """rows: [(r, y, hex)] from the middle of the top outwards and down (as Kit.tsx). Smooth round, crisp along."""
    V, N, C, F = [], [], [], []
    a = np.linspace(0, 2 * np.pi, sides + 1)
    for k in range(len(rows) - 1):
        (r0, y0, _), (r1, y1, col) = rows[k], rows[k + 1]
        dr, dy = r1 - r0, y1 - y0
        L = math.hypot(dr, dy) or 1
        # Outward normal of this band in the profile plane (rows run outwards and down, so (dy, -dr) points out/up).
        nr, ny = -dy / L, dr / L
        base = len(V)
        c = hexc(col)
        for i in range(sides + 1):
            s, co = math.sin(a[i]), math.cos(a[i])
            V += [[s * r0, y0, co * r0], [s * r1, y1, co * r1]]
            N += [[s * nr, ny, co * nr]] * 2
            C += [c, c]
        for i in range(sides):
            p = base + i * 2
            F += [[p, p + 1, p + 3], [p, p + 3, p + 2]]
    V, N, C, F = map(np.array, (V, N, C, F))
    # Normal of a band: (-dy, dr) in the profile plane, so caps face up, walls face out and undersides face down.
    return write_ply(tmpname(name), V, F, C, N)

def kit_rows(color):
    """packages/play/src/battle/Kit.tsx bucket(): rolled rim, sloping wall, sunken head, steel handle round the shell."""
    line, steel = tone(color, -0.16), '#a3a6ad'
    return [(0, -0.1, color), (0.66, -0.1, color), (0.675, -0.085, line), (0.8, -0.075, color), (0.94, -0.005, color), (0.955, 0.005, line), (1, 0, color), (1, -0.05, color),
            (1.045, -0.06, steel), (1.045, -0.085, steel), (0.93, -0.1, steel), (1.0, -0.7, color), (1.09, -0.72, color), (1.1, -0.82, color), (1.03, -0.84, line), (1.1, -1.5, color)]

def kit_bucket(color, smooth=True):
    """Kit bucket standing on the ground: y from 0 (mouth) to 1.5 (rim), head sunk to 1.4."""
    if smooth:
        rows = [(r, y + 1.5, c) for r, y, c in kit_rows(color)]
        return lathe(rows, name='kit')
    return None

def game_ply(fname):
    """An ASCII PLY written by export-drums.ts: flat triangles, sRGB vertex colours. Rewritten with linear colours."""
    s = open(os.path.join(MODELS, fname)).read().split('end_header\n')[1].split('\n')
    rows = [l.split() for l in s if len(l.split()) == 6]
    a = np.array(rows, np.float32)
    V = a[:, :3]; C = srgb2lin(a[:, 3:] / 255)
    F = np.arange(len(V)).reshape(-1, 3)
    return write_ply(tmpname(fname[:-4]), V, F, C)

def game_kit_faceted(color_key):
    """The kit bucket exactly as the game builds it (16 facets), shifted to stand on the ground."""
    s = open(os.path.join(MODELS, f'kit-{color_key}.ply')).read().split('end_header\n')[1].split('\n')
    a = np.array([l.split() for l in s if len(l.split()) == 6], np.float32)
    V = a[:, :3] + np.array([0, 1.5, 0], np.float32); C = srgb2lin(a[:, 3:] / 255)
    return write_ply(tmpname('kitf'), V, np.arange(len(V)).reshape(-1, 3), C)

PARTS = json.load(open(os.path.join(MODELS, 'parts.json')))

# --- Materials ------------------------------------------------------------------------------------
def plastic(rough=0.32, clearcoat=0.0, spec=0.5):
    return {'type': 'principled', 'base_color': {'type': 'mesh_attribute', 'name': 'vertex_color'}, 'roughness': rough, 'specular': spec, 'clearcoat': clearcoat, 'clearcoat_gloss': 0.85}

def metal(rough=0.3):
    return {'type': 'principled', 'base_color': {'type': 'mesh_attribute', 'name': 'vertex_color'}, 'roughness': rough, 'metallic': 0.85}

def wood():
    return {'type': 'principled', 'base_color': {'type': 'mesh_attribute', 'name': 'vertex_color'}, 'roughness': 0.5, 'specular': 0.35, 'clearcoat': 0.4, 'clearcoat_gloss': 0.6}

def shape(path, bsdf, xf=None, face_normals=False, twosided=False):
    d = {'type': 'ply', 'filename': path, 'bsdf': {'type': 'twosided', 'bsdf': bsdf} if twosided else bsdf, 'face_normals': face_normals}
    if xf is not None: d['to_world'] = xf
    return d

def stick_at(tip, butt, width=1.0, look='plain'):
    """A game stick (built 10 long along +Y from the tip at 0) from tip to butt, in scene units."""
    tip, butt = np.array(tip, float), np.array(butt, float)
    d = butt - tip; L = np.linalg.norm(d); u = d / L
    y = np.array([0, 1.0, 0]); ax = np.cross(y, u); s = np.linalg.norm(ax); c = float(np.dot(y, u))
    ang = math.degrees(math.atan2(s, c)); ax = ax / s if s > 1e-8 else np.array([1.0, 0, 0])
    k = L / 10.0
    xf = T().translate(tip.tolist()) @ T().rotate(ax.tolist(), ang) @ T().scale([k * width, k, k * width])
    return shape(STICK[look], wood(), xf, face_normals=True, twosided=True)

STICK = {}

# --- Lighting and rendering ----------------------------------------------------------------------
def studio_env(w=1024, h=512, top=(0.03, 0.035, 0.045), mid=(0.08, 0.1, 0.12), strips=True, warm=(1.0, 0.92, 0.82), cool=(0.6, 0.85, 1.0), boost=1.0):
    """Equirect environment: a dark gradient with long softbox strips, for product-shot reflections."""
    yy, xx = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    t = np.clip((yy - 0.15) / 0.5, 0, 1)[..., None]
    img = np.array(top) * (1 - t) + np.array(mid) * t
    if strips:
        def box(cx, cy, sx, sy, col, k):
            m = np.exp(-(((xx - cx) / sx) ** 8 + ((yy - cy) / sy) ** 8))[..., None]
            return m * np.array(col) * k
        img = img + (box(0.62, 0.28, 0.05, 0.12, warm, 9) + box(0.2, 0.32, 0.03, 0.1, cool, 5) + box(0.9, 0.22, 0.08, 0.03, warm, 3)) * boost
        if boost > 1: img = img + box(0.4, 0.3, 0.02, 0.14, (1, 1, 1), 6 * boost) + box(0.05, 0.25, 0.04, 0.12, (1, 1, 1), 4 * boost)
    return mi.Bitmap(img.astype(np.float32))

def lights(style):
    if style == 'clay':
        return {
            'env': {'type': 'constant', 'radiance': {'type': 'rgb', 'value': [0.62, 0.65, 0.7]}},
            'key': {'type': 'rectangle', 'to_world': T().look_at(origin=[-4, 7, 6], target=[0, 0.8, 0], up=[0, 1, 0]) @ T().scale([3, 3, 1]),
                    'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': [2.6, 2.55, 2.5]}}},
        }
    if style == 'bright':
        # Light surroundings for metals (they show what they reflect), shown on the dark studio background.
        return {
            'env': {'type': 'envmap', 'bitmap': studio_env(top=(0.06, 0.065, 0.075), mid=(0.16, 0.17, 0.19), boost=2.5), 'scale': 1.0},
            'key': {'type': 'rectangle', 'to_world': T().look_at(origin=[5, 6, 5], target=[0, 0.8, 0], up=[0, 1, 0]) @ T().scale([1.6, 2.6, 1]),
                    'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': [6.0, 5.7, 5.2]}}},
        }
    if style == 'studio':
        return {
            'env': {'type': 'envmap', 'bitmap': studio_env(), 'scale': 1.0},
            'key': {'type': 'rectangle', 'to_world': T().look_at(origin=[5, 6, 5], target=[0, 0.8, 0], up=[0, 1, 0]) @ T().scale([1.6, 2.6, 1]),
                    'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': [7.5, 7.0, 6.4]}}},
            'rim': {'type': 'rectangle', 'to_world': T().look_at(origin=[-5, 3.5, -4], target=[0, 1, 0], up=[0, 1, 0]) @ T().scale([0.8, 3, 1]),
                    'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': [4.0, 6.5, 7.5]}}},
            'fill': {'type': 'rectangle', 'to_world': T().look_at(origin=[-5, 2, 6], target=[0, 1, 0], up=[0, 1, 0]) @ T().scale([2.5, 2.5, 1]),
                     'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': [0.9, 0.85, 0.8]}}},
        }
    if style == 'warm':
        return {
            'env': {'type': 'constant', 'radiance': {'type': 'rgb', 'value': [0.55, 0.42, 0.36]}},
            'key': {'type': 'rectangle', 'to_world': T().look_at(origin=[-3, 8, 5], target=[0, 0.8, 0], up=[0, 1, 0]) @ T().scale([2.5, 2.5, 1]),
                    'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': [3.6, 3.3, 2.9]}}},
            'rim': {'type': 'rectangle', 'to_world': T().look_at(origin=[4, 3, -5], target=[0, 1, 0], up=[0, 1, 0]) @ T().scale([1, 3, 1]),
                    'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': [5.5, 3.8, 2.6]}}},
        }
    raise ValueError(style)

def render(scene_shapes, cam, style, w, h, spp, hide=True):
    origin, target, fov = cam
    base = {'type': 'scene', 'integrator': {'type': 'path', 'max_depth': 8, 'hide_emitters': hide},
            'sensor': {'type': 'perspective', 'fov': fov, 'fov_axis': 'x' if w >= h else 'y',
                       'to_world': T().look_at(origin=origin, target=target, up=[0, 1, 0]),
                       'film': {'type': 'hdrfilm', 'width': w, 'height': h, 'pixel_format': 'rgba', 'rfilter': {'type': 'gaussian'}},
                       'sampler': {'type': 'independent', 'sample_count': spp}}}
    base.update(lights(style))
    base.update(scene_shapes)
    return np.array(mi.render(mi.load_dict(base)))

FLOOR = lambda: {'floor': {'type': 'rectangle', 'to_world': T().rotate([1, 0, 0], -90) @ T().scale([60, 60, 1]), 'bsdf': {'type': 'diffuse', 'reflectance': {'type': 'rgb', 'value': [0.8, 0.8, 0.8]}}}}

def tonemap(rgb, exposure=1.0):
    x = np.clip(rgb * exposure, 0, None)
    # A gentle filmic shoulder, then sRGB.
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    x = np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1) * 1.0
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)

def background(kind, w, h):
    yy, xx = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    if kind == 'clay':
        top, bot = np.array([0.957, 0.969, 0.992]), np.array([0.925, 0.941, 0.973])
        return top * (1 - yy[..., None]) + bot * yy[..., None]
    if kind == 'studio':
        r = np.hypot(xx - 0.5, (yy - 0.42) * h / w)
        top, bot = np.array([0.16, 0.19, 0.21]), np.array([0.05, 0.06, 0.07])
        return np.clip(top * (1 - r[..., None] * 1.3) + bot * (r[..., None] * 1.3), 0, 1)
    if kind == 'warm':
        r = np.hypot(xx - 0.28, (yy - 0.15) * h / w)
        stops = [(0, (1.0, 0.675, 0.286)), (0.3, (1.0, 0.557, 0.325)), (0.62, (0.961, 0.431, 0.341)), (0.78, (0.894, 0.361, 0.322)), (1, (0.816, 0.271, 0.302))]
        t = np.clip(r / 1.1, 0, 1)
        out = np.zeros((h, w, 3))
        for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
            m = (t >= t0) & (t <= t1); k = ((t - t0) / (t1 - t0))[..., None]
            out = np.where(m[..., None], np.array(c0) * (1 - k) + np.array(c1) * k, out)
        return out
    raise ValueError(kind)

def view(name, shapes, cam, style, size=(2048, 2048), spp=(256, 128, 128), exposure=1.0, shadow=0.85, bg=None, hide=True):
    if ONLY and name not in ONLY: return
    w, h = size
    if os.environ.get('PREVIEW'): w, h, spp = w // 4, h // 4, (32, 16, 8)
    print(name, 'object', flush=True)
    obj = render(shapes, cam, style, w, h, spp[0], hide)
    if not hide:  # lit parts must be seen, so take the coverage from a pass that hides the lights
        obj[..., 3] = render(shapes, cam, style, w, h, 16, True)[..., 3]
    print(name, 'with floor', flush=True)
    both = render({**shapes, **FLOOR()}, cam, style, w, h, spp[1])
    print(name, 'floor', flush=True)
    floor = render(FLOOR(), cam, style, w, h, spp[2])
    a = np.clip(obj[..., 3:4], 0, 1)
    lum = lambda x: x[..., 0] * 0.2126 + x[..., 1] * 0.7152 + x[..., 2] * 0.0722
    sig = max(2.0, w / 260); k = np.exp(-0.5 * (np.arange(-int(sig * 3), int(sig * 3) + 1) / sig) ** 2); k /= k.sum()
    def blur(img):
        pad = len(k) // 2
        rp = np.pad(img, pad, mode='edge')
        rp = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 1, rp)
        return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, rp)
    ratio = np.clip(blur(lum(both)) / np.maximum(blur(lum(floor)), 1e-4), 0, 1)
    on = floor[..., 3] > 0.5
    ratio = np.clip(ratio / max(np.percentile(ratio[on], 80), 1e-3), 0, 1) if on.any() else ratio
    ratio = np.where(on, ratio, 1.0)[..., None]
    ratio = 1 - (1 - ratio) * shadow
    straight = obj[..., :3] / np.maximum(a, 1e-4)
    rgb = tonemap(straight, exposure)
    cut = np.dstack([rgb, a[..., 0]])
    Image.fromarray((np.clip(cut, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, f'{name}-cutout.png'))
    Image.fromarray((np.clip(ratio[..., 0], 0, 1) * 255 + 0.5).astype(np.uint8), 'L').save(os.path.join(OUT, f'{name}-shadow.png'))
    bg = background(bg or style, w, h) * ratio
    final = rgb * a + bg * (1 - a)
    Image.fromarray((np.clip(final, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB').save(os.path.join(OUT, f'{name}.png'))
    print(name, 'done', flush=True)

# --- Scene parts ----------------------------------------------------------------------------------
STICK['plain'] = game_ply('stick-plain.ply')
TEAL, YELLOW, RED = '#2fc6b8', '#f6b91f', '#e63946'

def kit(color, x=0, z=0, turn=0, smooth=True, key=None, gloss=0.3, coat=0.5):
    p = kit_bucket(color) if smooth else game_kit_faceted(key)
    return shape(p, plastic(gloss, coat), T().translate([x, 0, z]) @ T().rotate([0, 1, 0], turn), face_normals=not smooth, twosided=not smooth)

def game_group(key, xf, scale):
    out = {}
    for i, part in enumerate(PARTS[key]):
        b = metal(0.3) if part['metalness'] > 0.3 else plastic(0.3, 0.5)
        out[f'{key}{i}'] = shape(game_ply(part['file']), b, xf @ T().scale([scale] * 3), face_normals=True, twosided=True)
    return out

def crossed(cx, y, cz, half=1.55, rise=0.05, spread=38, turn=0):
    """Two sticks crossed in an X over a point, lying almost flat."""
    out = {}
    for k, s in enumerate((-1, 1)):
        a = math.radians(turn + s * spread)
        dx, dz = math.sin(a) * half, math.cos(a) * half
        out[f'stick{k}'] = stick_at([cx - dx, y + rise * (1 + k * 0.6), cz - dz], [cx + dx, y + rise * (1 + k * 0.6) + 0.02, cz + dz], width=1.0)
    return out

# --- Views ----------------------------------------------------------------------------------------
# 1. The player's two drums (teal Low, yellow High) as a product shot, a stick resting on each.
view('01-kit-pair-studio', {
    'low': kit(TEAL, -1.25, 0, 10), 'high': kit(YELLOW, 1.25, 0.1, -14),
    's1': stick_at([-1.3, 1.47, 0.2], [-2.9, 1.25, 2.6]), 's2': stick_at([1.2, 1.47, 0.3], [2.9, 1.2, 2.5]),
}, ([0.4, 3.6, 8.2], [0, 0.85, 0], 34), 'studio', exposure=1.15)

# 2. One red kit bucket, front on, soft clay light: the reference look.
view('02-kit-red-clay', {'b': kit(RED, 0, 0, 0, gloss=0.55, coat=0.0)}, ([0, 1.6, 7.6], [0, 0.78, 0], 26), 'clay', exposure=1.0, shadow=0.7)

# 3. Icon view: the red kit bucket from above at an angle, sticks crossed over the head, on the warm icon sky.
view('03-kit-red-icon', {'b': kit(RED, 0, 0, 0), **crossed(0, 1.5, 0, half=1.75, rise=0.06, spread=40)}, ([0, 6.2, 4.6], [0, 0.95, 0], 34), 'warm', exposure=1.05, shadow=0.75)

# 4. The busker's bucket stack, exactly as the game builds it (faceted), soft clay light.
view('04-busker-stack-game', game_group('busker-stack', T().translate([-0.3, 0, 0]), 11.0), ([2.2, 2.8, 8.5], [0.2, 1.2, 0], 32), 'clay', shadow=0.7)

# 5. The player's stack in teal and yellow, as built for the hero character, studio light.
view('05-player-stack-studio', game_group('player-stack', T().translate([-0.3, 0, 0]), 11.0), ([2.2, 2.6, 8.5], [0.2, 1.2, 0], 32), 'studio', exposure=1.2)

# 6. The double bucket on stands (metal drummer's rig), in the kit's red, warm light.
view('06-red-double-stands', game_group('red-double', T(), 11.0), ([2.5, 3.4, 8.0], [0, 1.8, 0], 34), 'warm', shadow=0.75)

# 7. All the paints, in a row: the level's teal and yellow, then bubblegum, electric and gold, plus the kit red.
paints = [TEAL, YELLOW, RED, '#ff6fa8', '#6f7bff', '#e6a817']
view('07-paint-lineup', {f'p{i}': kit(c, (i - 2.5) * 2.55, 0, i * 23) for i, c in enumerate(paints)}, ([0, 3.6, 22], [0, 0.72, 0], 40), 'clay', size=(3072, 1152), shadow=0.7)

# 8. As played: the kit bucket with the game's own 16 facets, close and low, a stick about to land.
view('08-kit-faceted-closeup', {'b': kit(TEAL, smooth=False, key='teal'), 's': stick_at([0.25, 1.62, 0.15], [1.9, 3.2, 2.4])}, ([1.6, 2.5, 4.0], [0, 1.15, 0], 38), 'studio', exposure=1.2)

# --- Remixes: the game's bucket with other finishes, shapes and colours (not literal) ------------------
ROLES = {'head': (0, 1, 2, 3), 'rim': (4, 5, 6), 'steel': (7, 8, 9), 'body': (10, 11, 12, 13, 14)}

def kit_roles(sx=1.0, sy=1.0, taper=1.0, sides=192, name='kr'):
    """The kit profile split into head, rim, steel band and body, each its own mesh so each can take a finish.
    sx widens, sy stretches the wall (below the rim), taper narrows the wall towards the mouth (<1) or flares it."""
    base = kit_rows('#808080')
    rows = []
    for r, y, _ in base:
        if y < -0.1:
            t = (y + 0.1) / -1.4  # 0 at the band, 1 at the mouth
            r = r * (1 + (taper - 1) * t)
            y = -0.1 + (y + 0.1) * sy
        rows.append((r * sx, y + 0.1 + 1.4 * sy, '#ffffff'))
    out = {}
    for role, bands in ROLES.items():
        sub = []
        for k in bands:
            sub.append((rows[k], rows[k + 1]))
        # Build each band as its own little lathe and merge.
        V, N, C, F = [], [], [], []
        a = np.linspace(0, 2 * np.pi, sides + 1)
        for (r0, y0, _), (r1, y1, _) in sub:
            dr, dy = r1 - r0, y1 - y0; L = math.hypot(dr, dy) or 1; nr, ny = -dy / L, dr / L
            b0 = len(V)
            for i in range(sides + 1):
                s, co = math.sin(a[i]), math.cos(a[i])
                V += [[s * r0, y0, co * r0], [s * r1, y1, co * r1]]; N += [[s * nr, ny, co * nr]] * 2; C += [[1, 1, 1]] * 2
            for i in range(sides):
                p = b0 + i * 2; F += [[p, p + 1, p + 3], [p, p + 3, p + 2]]
        out[role] = write_ply(tmpname(f'{name}-{role}'), *map(np.array, (V, F, C, N)))
    return out, rows[0][1]

def solid(rgb):
    return {'type': 'rgb', 'value': hexc(rgb).tolist() if isinstance(rgb, str) else rgb}

FIN = {
    'gloss': lambda c: {'type': 'principled', 'base_color': solid(c), 'roughness': 0.18, 'clearcoat': 0.8, 'clearcoat_gloss': 0.95},
    'clay': lambda c: {'type': 'principled', 'base_color': solid(c), 'roughness': 0.75, 'specular': 0.3},
    'chrome': lambda c: {'type': 'roughconductor', 'material': 'Cr', 'alpha': 0.04} if c is None else {'type': 'roughconductor', 'material': 'Al', 'alpha': 0.06, 'specular_reflectance': solid(c)},
    'brushed': lambda c: {'type': 'roughconductor', 'material': 'Al', 'alpha': 0.22, 'specular_reflectance': solid(c)},
    'gold': lambda c: {'type': 'roughconductor', 'material': 'Au', 'alpha': 0.12},
    'jelly': lambda c: {'type': 'roughdielectric', 'int_ior': 1.49, 'alpha': 0.08, 'specular_transmittance': solid(c)},
    'frost': lambda c: {'type': 'roughdielectric', 'int_ior': 1.5, 'alpha': 0.3, 'specular_transmittance': solid(c)},
    'skin': lambda c: {'type': 'principled', 'base_color': solid(c), 'roughness': 0.45, 'specular': 0.4, 'sheen': 0.3},
}

def remix(prefix, finishes, x=0, z=0, turn=0, sx=1, sy=1, taper=1, glow=None, y0=0.0, scale=1.0):
    """finishes: role -> (finish, colour). glow: role -> rgb radiance for a lit ring instead."""
    meshes, top = kit_roles(sx, sy, taper, name=prefix)
    out = {}
    xf = T().translate([x, y0, z]) @ T().rotate([0, 1, 0], turn) @ T().scale([scale] * 3)
    for role, path in meshes.items():
        d = {'type': 'ply', 'filename': path, 'to_world': xf}
        if glow and role in glow:
            d['emitter'] = {'type': 'area', 'radiance': {'type': 'rgb', 'value': glow[role]}}
            d['bsdf'] = {'type': 'diffuse', 'reflectance': {'type': 'rgb', 'value': [0.05, 0.05, 0.05]}}
        else:
            f, c = finishes[role]
            d['bsdf'] = FIN[f](c)
        out[f'{prefix}-{role}'] = d
    return out, top * scale + y0

R_SIZE, R_SPP = (1536, 1536), (192, 64, 64)
CAM = ([0, 2.6, 7.2], [0, 0.85, 0], 32)

# R1 Chrome bucket, wooden sticks crossed on it, studio.
b, top = remix('r1', {'head': ('brushed', '#e8e8ec'), 'rim': ('chrome', None), 'steel': ('chrome', None), 'body': ('chrome', None)})
view('r01-chrome', {**b, **crossed(0, top, 0, half=1.7, rise=0.05, spread=40, turn=10)}, CAM, 'bright', size=R_SIZE, spp=R_SPP, exposure=1.0, bg='studio')
# R2 Black lacquer shell and a white head, like a real drum.
b, top = remix('r2', {'head': ('skin', '#f4f1ea'), 'rim': ('chrome', None), 'steel': ('chrome', None), 'body': ('gloss', '#121214')}, sy=1.15)
view('r02-lacquer', b, CAM, 'studio', size=R_SIZE, spp=R_SPP, exposure=1.05)
# R3 Soft clay, tall and tapered, mint and lilac.
b, top = remix('r3', {'head': ('clay', '#f6f2ff'), 'rim': ('clay', '#b9a8ff'), 'steel': ('clay', '#b9a8ff'), 'body': ('clay', '#45e59b')}, sx=0.9, sy=1.45, taper=1.12)
view('r03-clay-tall', b, ([0, 2.4, 8.2], [0, 1.05, 0], 32), 'clay', size=R_SIZE, spp=R_SPP, shadow=0.6)
# R4 Translucent orange jelly plastic with a yellow head.
b, top = remix('r4', {'head': ('gloss', '#ffd23f'), 'rim': ('jelly', [1.0, 0.55, 0.2]), 'steel': ('jelly', [1.0, 0.55, 0.2]), 'body': ('jelly', [1.0, 0.42, 0.12])})
view('r04-jelly', b, CAM, 'warm', size=R_SIZE, spp=(256, 64, 64), shadow=0.6)
# R5 Gold trophy bucket on black, squat and wide.
b, top = remix('r5', {'head': ('gold', None), 'rim': ('gold', None), 'steel': ('chrome', None), 'body': ('gold', None)}, sx=1.15, sy=0.8)
view('r05-gold', {**b, **crossed(0, top, 0, half=1.8, rise=0.05, spread=36)}, CAM, 'bright', size=R_SIZE, spp=R_SPP, exposure=1.0, bg='studio')
# R6 Two-tone kit colours, squashed: coral body, yellow head, teal band.
b, top = remix('r6', {'head': ('gloss', '#ffd23f'), 'rim': ('gloss', '#2fc6b8'), 'steel': ('gloss', '#2fc6b8'), 'body': ('gloss', '#ff7a59')}, sx=1.2, sy=0.7)
view('r06-two-tone', b, CAM, 'clay', size=R_SIZE, spp=R_SPP, shadow=0.65)
# R7 Neon: a dark shell, the rim and band lit like tubes.
b, top = remix('r7', {'body': ('gloss', '#15151a'), 'steel': ('chrome', None)}, glow={'rim': [0.5, 3.2, 2.9], 'head': [1.4, 0.15, 0.8]})
view('r07-neon', b, CAM, 'studio', size=R_SIZE, spp=(256, 64, 64), exposure=1.1, hide=False)
# R8 A stack of three shrinking buckets in the kit's colours.
s = {}
y = 0.0
for i, (c, k) in enumerate([('#2fc6b8', 1.0), ('#ffd23f', 0.78), ('#ff7a59', 0.6)]):
    b, top = remix(f'r8{i}', {'head': ('gloss', '#fbf4e6'), 'rim': ('gloss', c), 'steel': ('chrome', None), 'body': ('gloss', c)}, y0=y, scale=k, turn=i * 17)
    s.update(b); y = top - 0.02
view('r08-stack', s, ([0, 3.0, 9.2], [0, 1.6, 0], 36), 'warm', size=R_SIZE, spp=R_SPP, shadow=0.7)
# R9 Frosted glass bucket with red sticks crossed on it, clay light.
b, top = remix('r9', {'head': ('frost', [0.95, 0.97, 1.0]), 'rim': ('frost', [0.85, 0.95, 1.0]), 'steel': ('chrome', None), 'body': ('frost', [0.85, 0.95, 1.0])})
view('r09-frost', {**b, **crossed(0, top, 0, half=1.7, rise=0.05, spread=40)}, CAM, 'clay', size=R_SIZE, spp=(256, 64, 64), shadow=0.6)

# --- Icon views (round five): the red kit bucket with crossed sticks, from a few angles ---------------------
ICON = (1536, 1536)
view('i01-three-quarter', {'b': kit(RED, 0, 0, 0), **crossed(0, 1.5, 0, half=1.75, rise=0.06, spread=40)}, ([0, 6.2, 4.6], [0, 0.95, 0], 30), 'warm', size=ICON, exposure=1.05, shadow=0.8)
view('i02-overhead', {'b': kit(RED, 0, 0, 0), **crossed(0, 1.5, 0, half=1.75, rise=0.06, spread=45)}, ([0, 9.0, 1.1], [0, 1.0, 0], 26), 'warm', size=ICON, exposure=1.05, shadow=0.8)
view('i03-low-dynamic', {'b': kit(RED, 0, 0, -12), **crossed(0, 1.5, 0, half=1.75, rise=0.06, spread=38, turn=18)}, ([2.4, 4.4, 5.4], [0, 1.0, 0], 30), 'warm', size=ICON, exposure=1.05, shadow=0.8)
view('i04-studio', {'b': kit(RED, 0, 0, 0), **crossed(0, 1.5, 0, half=1.75, rise=0.06, spread=40)}, ([0, 6.2, 4.6], [0, 0.95, 0], 30), 'studio', size=ICON, exposure=1.2, shadow=0.85)
view('i05-clay', {'b': kit(RED, 0, 0, 0, gloss=0.55, coat=0.0), **crossed(0, 1.5, 0, half=1.75, rise=0.06, spread=40)}, ([0, 6.2, 4.6], [0, 0.95, 0], 30), 'clay', size=ICON, exposure=1.0, shadow=0.7)

# --- Round six: icon 6 (the low, turned view) with the bucket in each kit colour ----------------------------
for key, col in [('teal', '#2fc6b8'), ('yellow', '#ffd23f'), ('coral', '#ff7a59'), ('orange', '#ff9f1c'), ('cream', '#f3e9d6'), ('ink', '#2a2a31')]:
    view(f'c-{key}', {'b': kit(col, 0, 0, -12), **crossed(0, 1.5, 0, half=1.75, rise=0.06, spread=38, turn=18)}, ([2.4, 4.4, 5.4], [0, 1.0, 0], 30), 'warm', size=(1280, 1280), spp=(192, 64, 64), exposure=1.05, shadow=0.8)

# --- The website's drummers, exported posed from the game (export-cast.ts), smoothed like the game's normals -----
CAST = os.environ.get('CAST')

def smooth_ply(path, crease=60):
    s = open(path).read().split('end_header\n')[1].split('\n')
    a = np.array([l.split() for l in s if len(l.split()) == 6], np.float32)
    V = a[:, :3]; C = srgb2lin(a[:, 3:] / 255)
    F = np.arange(len(V)).reshape(-1, 3)
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    area = np.linalg.norm(fn, axis=1, keepdims=True); fnu = fn / np.maximum(area, 1e-12)
    keys = np.round(V / 1e-5).astype(np.int64)
    _, inv = np.unique(keys, axis=0, return_inverse=True); inv = inv.ravel()
    corner_face = np.repeat(np.arange(len(F)), 3)
    order = np.argsort(inv, kind='stable')
    N = np.zeros_like(V); cosc = math.cos(math.radians(crease))
    starts = np.r_[0, np.flatnonzero(np.diff(inv[order])) + 1, len(order)]
    for s0, s1 in zip(starts[:-1], starts[1:]):
        idx = order[s0:s1]; fs = corner_face[idx]; nrm = fnu[fs]; w = fn[fs]
        if len(idx) == 1: N[idx] = nrm; continue
        dots = nrm @ nrm.T
        acc = (dots > cosc).astype(np.float32) @ w
        N[idx] = acc / np.maximum(np.linalg.norm(acc, axis=1, keepdims=True), 1e-12)
    return write_ply(tmpname(os.path.basename(path)[:-4]), V, F, C, N)

def cast_group(key, xf, scale=3.7, smooth=True):
    parts = json.load(open(os.path.join(CAST, 'parts.json')))[key]
    out = {}
    for i, part in enumerate(parts):
        p = os.path.join(CAST, part['file'])
        if part['metalness'] > 0.3: b = metal(0.3)
        elif part['roughness'] > 0.8: b = {'type': 'principled', 'base_color': {'type': 'mesh_attribute', 'name': 'vertex_color'}, 'roughness': 0.85, 'specular': 0.3}
        else: b = {'type': 'principled', 'base_color': {'type': 'mesh_attribute', 'name': 'vertex_color'}, 'roughness': max(0.35, part['roughness']), 'specular': 0.4}
        out[f'{key}{i}'] = shape(smooth_ply(p) if smooth else game_ply(p), b, xf @ T().scale([scale] * 3), face_normals=not smooth, twosided=True)
    return out

if CAST:
    K = dict(size=(1536, 1536), spp=(192, 64, 64), shadow=0.75)
    view('k-casey-bucket', cast_group('casey-bucket', T().rotate([0, 1, 0], -18)), ([0.6, 4.0, 14.0], [0, 2.7, 0], 32), 'warm', **K)
    view('k-gallon-bucket', cast_group('gallon-bucket', T().rotate([0, 1, 0], 16)), ([-0.6, 4.0, 14.0], [0, 2.6, 0], 32), 'warm', **K)
    names = ['bap', 'casey', 'click', 'deuce', 'dot', 'gallon', 'rudy']
    line = {}
    for i, n in enumerate(names):
        line.update(cast_group(f'{n}-idle', T().translate([(i - 3) * 2.7, 0, (abs(i - 3)) * 0.35]) @ T().rotate([0, 1, 0], -(i - 3) * 6)))
    view('k-lineup', line, ([0, 4.4, 30.0], [0, 3.0, 0], 38), 'warm', size=(3072, 1280), spp=(192, 64, 64), shadow=0.7)
    def behind(n, x=0.0, z=-1.9, turn=0.0, lift=0.0):
        return cast_group(f'{n}-play', T().translate([x, -2.75 + lift, z]) @ T().rotate([0, 1, 0], turn))
    drum6 = lambda: {'b': kit(RED, 0, 0, -12), **crossed(0, 1.5, 0, half=1.75, rise=0.06, spread=38, turn=18)}
    CI = ([2.2, 4.1, 7.4], [0, 1.9, 0], 34)
    view('k-icon-casey', {**drum6(), **behind('casey', turn=-10)}, CI, 'warm', **K)
    view('k-icon-gallon', {**drum6(), **behind('gallon', turn=8)}, CI, 'warm', **K)
    view('k-icon-duo', {**drum6(), **behind('bap', x=-1.25, z=-2.2, turn=14, lift=0.45), **behind('dot', x=1.3, z=-2.3, turn=-16, lift=0.6)}, ([2.0, 4.0, 8.2], [0, 1.8, 0], 36), 'warm', **K)
