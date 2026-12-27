"""
Layered vector art (SVG and PDF) of the bucket drum and the drummers, drawn from the game's own 3D geometry.

Each triangle of the model is projected with the same camera as the renders, lit by one key light and given one of
four flat tones of its own colour (light, base, shadow, deep shadow). Hidden parts are cut away exactly (front to
back with shapely), and touching pieces of the same tone are merged, so each file is a clean, non-overlapping set
of flat shapes, grouped by object, then by colour, then by tone. A hidden 'outline' layer holds each object's
silhouette. These are the models' real shapes, cel-shaded; they are not traces of the soft path-traced renders.

Inputs: the PLY exports from ../drums/export-drums.ts (models dir) and ../drums/export-cast.ts (cast dir).
Usage: python3 -I vectorize.py <models dir> <cast dir> <out dir> [name ...]
"""
import colorsys, json, math, os, sys
import numpy as np
import shapely
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union

MODELS, CAST, OUT = sys.argv[1:4]
ONLY = set(sys.argv[4:])
os.makedirs(OUT, exist_ok=True)

# --- Meshes ---------------------------------------------------------------------------------------------
def read_ply(path):
    s = open(path).read().split('end_header\n')[1].split('\n')
    a = np.array([l.split() for l in s if len(l.split()) == 6], np.float64)
    V = a[:, :3].reshape(-1, 3, 3)
    C = a[:, 3:].reshape(-1, 3, 3).mean(1) / 255
    return V, C

def hexrgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])

def tone_hex(h, l):
    r, g, b = hexrgb(h); hh, ll, ss = colorsys.rgb_to_hls(r, g, b)
    r, g, b = colorsys.hls_to_rgb(hh, min(1, max(0, ll + l)), ss)
    return '#%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255))

def kit_bucket(color, sides=48):
    """The first-person kit bucket's turned profile (packages/play/src/battle/Kit.tsx), standing on y=0."""
    line, steel = tone_hex(color, -0.16), '#a3a6ad'
    rows = [(0, -0.1, color), (0.66, -0.1, color), (0.675, -0.085, line), (0.8, -0.075, color), (0.94, -0.005, color), (0.955, 0.005, line), (1, 0, color), (1, -0.05, color),
            (1.045, -0.06, steel), (1.045, -0.085, steel), (0.93, -0.1, steel), (1.0, -0.7, color), (1.09, -0.72, color), (1.1, -0.82, color), (1.03, -0.84, line), (1.1, -1.5, color)]
    T, C = [], []
    a = np.linspace(0, 2 * np.pi, sides + 1)
    for k in range(len(rows) - 1):
        (r0, y0, _), (r1, y1, col) = rows[k], rows[k + 1]
        c = hexrgb(col)
        for i in range(sides):
            p = lambda r, y, t: [math.sin(t) * r, y + 1.5, math.cos(t) * r]
            q = [p(r0, y0, a[i]), p(r1, y1, a[i]), p(r1, y1, a[i + 1]), p(r0, y0, a[i + 1])]
            T += [[q[0], q[1], q[2]]]; C.append(c)
            if r0 > 0: T += [[q[0], q[2], q[3]]]; C.append(c)
    return np.array(T), np.array(C)

def xf_apply(M, V):
    sh = V.shape; P = np.c_[V.reshape(-1, 3), np.ones(V.size // 3)] @ M.T
    return P[:, :3].reshape(sh)

def translate(t): M = np.eye(4); M[:3, 3] = t; return M
def scale(s): M = np.eye(4); M[0, 0] = M[1, 1] = M[2, 2] = s; return M
def rot(axis, deg):
    axis = np.asarray(axis, float); axis /= np.linalg.norm(axis); a = math.radians(deg)
    x, y, z = axis; c, s, C = math.cos(a), math.sin(a), 1 - math.cos(a)
    M = np.eye(4); M[:3, :3] = [[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]]
    return M

STICK = read_ply(os.path.join(MODELS, 'stick-plain.ply'))
def stick_at(tip, butt):
    tip, butt = np.array(tip, float), np.array(butt, float)
    d = butt - tip; L = np.linalg.norm(d); u = d / L; y = np.array([0, 1.0, 0])
    ax = np.cross(y, u); s = np.linalg.norm(ax); ang = math.degrees(math.atan2(s, float(y @ u)))
    ax = ax / s if s > 1e-8 else np.array([1.0, 0, 0])
    M = translate(tip) @ rot(ax, ang) @ scale(L / 10)
    return xf_apply(M, STICK[0]), STICK[1]

def crossed(y=1.5, half=1.75, rise=0.06, spread=38, turn=18):
    out = []
    for k, s in enumerate((-1, 1)):
        a = math.radians(turn + s * spread); dx, dz = math.sin(a) * half, math.cos(a) * half
        out.append((f'stick-{k + 1}', *stick_at([-dx, y + rise * (1 + k * 0.6), -dz], [dx, y + rise * (1 + k * 0.6) + 0.02, dz])))
    return out

def cast(key, M):
    parts = json.load(open(os.path.join(CAST, 'parts.json')))[key]
    Vs, Cs = [], []
    for p in parts:
        V, C = read_ply(os.path.join(CAST, p['file'])); Vs.append(V); Cs.append(C)
    return xf_apply(M, np.concatenate(Vs)), np.concatenate(Cs)

# --- Projection, shading, visibility -------------------------------------------------------------------
def look_at(origin, target, up=(0, 1, 0)):
    o, t = np.array(origin, float), np.array(target, float)
    f = t - o; f /= np.linalg.norm(f); r = np.cross(f, up); r /= np.linalg.norm(r); u = np.cross(r, f)
    return o, r, u, f

def draw(name, objects, cam, size=2048, light=(-3, 8, 5), margin=0.04):
    """objects: [(layer name, triangles (n,3,3), colours (n,3) in sRGB 0-1)]."""
    if ONLY and name not in ONLY: return
    o, r, u, f = look_at(cam[0], cam[1]); tanh = math.tan(math.radians(cam[2]) / 2)
    L = np.array(light, float); L /= np.linalg.norm(L)
    tris, cols, layer = [], [], []
    for li, (lname, V, C) in enumerate(objects):
        tris.append(V); cols.append(C); layer += [li] * len(V)
    V = np.concatenate(tris); C = np.concatenate(cols); layer = np.array(layer)
    rel = V - o; z = rel @ f; x = (rel @ r) / (z * tanh); y = (rel @ u) / (z * tanh)
    keep = (z > 0.01).all(1)
    n = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); nl = np.linalg.norm(n, axis=1); keep &= nl > 1e-12
    n = n / np.maximum(nl, 1e-12)[:, None]
    toward = (o - V.mean(1)); facing = (n * toward).sum(1) < 0; n[facing] *= -1  # face the camera (two-sided)
    s = n @ L
    P = np.stack([x, -y], -1) * size / 2
    area = 0.5 * np.abs((P[:, 1, 0] - P[:, 0, 0]) * (P[:, 2, 1] - P[:, 0, 1]) - (P[:, 2, 0] - P[:, 0, 0]) * (P[:, 1, 1] - P[:, 0, 1]))
    keep &= area > 1e-3
    idx = np.flatnonzero(keep); idx = idx[np.argsort(z[idx].mean(1))]  # nearest first
    # Colour: snap each triangle's base colour to a small step so painted rows stay one colour, then pick a tone.
    base = np.round(C * 255 / 6) * 6 / 255
    band = np.digitize(s, [0.0, 0.38, 0.78])  # 0 deep, 1 shadow, 2 base, 3 light
    # Visibility: cut each triangle by what is already drawn in front of it, using a coarse grid of drawn pieces.
    cell = size / 24; grid = {}; pieces = {}
    for t in idx:
        poly = Polygon(P[t])
        if not poly.is_valid: poly = poly.buffer(0)
        if poly.is_empty: continue
        x0, y0, x1, y1 = poly.bounds
        cells = [(i, j) for i in range(int(x0 // cell), int(x1 // cell) + 1) for j in range(int(y0 // cell), int(y1 // cell) + 1)]
        near = [g for c in cells for g in grid.get(c, ())]
        vis = poly
        if near:
            cov = unary_union([g for g in set(near) if g.intersects(poly)]) if len(near) < 400 else unary_union(list(set(near)))
            vis = poly.difference(cov)
        if vis.is_empty or vis.area < 1e-3: continue
        key = (layer[t], tuple(base[t]), band[t])
        pieces.setdefault(key, []).append(vis)
        for c in cells: grid.setdefault(c, []).append(poly)
    # Merge per layer, colour and tone; write SVG. Snap-rounded union (grid 0.02 px): a plain union can drop a piece
    # when many edges nearly coincide.
    merge = lambda ps: shapely.union_all([q for q in ps if not q.is_empty], grid_size=0.02)
    allp = merge([p for ps in pieces.values() for p in ps])
    bx0, by0, bx1, by1 = allp.bounds; m = margin * max(bx1 - bx0, by1 - by0)
    vb = (bx0 - m, by0 - m, bx1 - bx0 + 2 * m, by1 - by0 + 2 * m)
    def path(g):
        polys = [q for q in shapely.get_parts(shapely.get_parts(g)) if isinstance(q, Polygon)]
        d = ''
        for p in polys:
            if not isinstance(p, Polygon) or p.is_empty: continue
            for ring in [p.exterior, *p.interiors]:
                cs = np.asarray(ring.coords)[:-1]
                if len(cs) < 3: continue
                d += 'M' + 'L'.join(f'{a:.1f} {b:.1f}' for a, b in cs) + 'Z'
        return d
    def tone(rgb, b):
        rgb = np.asarray(rgb)
        if b == 3: rgb = rgb + (1 - rgb) * 0.1
        elif b == 1: rgb = rgb * 0.78
        elif b == 0: rgb = rgb * 0.6
        return '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in np.clip(rgb, 0, 1))
    names = ['deep-shadow', 'shadow', 'base', 'light']
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="{vb[0]:.1f} {vb[1]:.1f} {vb[2]:.1f} {vb[3]:.1f}" width="{vb[2]:.0f}" height="{vb[3]:.0f}">',
           f'<title>Bucket Battle · {name}</title>']
    count = 0
    for li, (lname, _, _) in enumerate(objects):
        keys = [k for k in pieces if k[0] == li]
        if not keys: continue
        out.append(f'<g id="{lname}" inkscape:groupmode="layer" inkscape:label="{lname}">')
        for colkey in sorted({k[1] for k in keys}, key=lambda c: -sum(c)):
            hexbase = '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in colkey)
            out.append(f'<g id="{lname}-{hexbase[1:]}" inkscape:label="colour {hexbase}">')
            for b in range(4):
                if (li, colkey, b) not in pieces: continue
                g = shapely.make_valid(merge(pieces[(li, colkey, b)]).simplify(0.25))
                d = path(g)
                if d: out.append(f'<path id="{lname}-{hexbase[1:]}-{names[b]}" inkscape:label="{names[b]}" fill="{tone(colkey, b)}" d="{d}"/>'); count += 1
            out.append('</g>')
        out.append('</g>')
    # Hidden silhouettes, one per object, for cutting or outlining.
    out.append('<g id="outline" inkscape:groupmode="layer" inkscape:label="outline (hidden)" style="display:none">')
    for li, (lname, _, _) in enumerate(objects):
        g = merge([p for k, ps in pieces.items() if k[0] == li for p in ps])
        if not g.is_empty: out.append(f'<path id="{lname}-outline" fill="none" stroke="#1d1d22" stroke-width="{max(2, vb[2] / 400):.1f}" stroke-linejoin="round" d="{path(g.buffer(0.3).simplify(0.4))}"/>')
    out.append('</g></svg>\n')
    svg = '\n'.join(out)
    open(os.path.join(OUT, f'{name}.svg'), 'w').write(svg)
    import cairosvg
    cairosvg.svg2pdf(bytestring=svg.encode(), write_to=os.path.join(OUT, f'{name}.pdf'))
    cairosvg.svg2png(bytestring=svg.encode(), write_to=os.path.join(OUT, f'{name}-preview.png'), output_width=1200)
    print(name, f'{count} shapes, {len(idx)} triangles', flush=True)

# --- The art ------------------------------------------------------------------------------------------
RED = '#e63946'
def drum(turn=-12):
    V, C = kit_bucket(RED)
    return [('bucket', xf_apply(rot([0, 1, 0], turn), V), C)] + crossed()

CAM6 = ([2.4, 4.4, 5.4], [0, 1.0, 0], 30)
draw('drum-icon6', drum(), CAM6)
draw('drum-icon6-bucket-only', drum()[:1], CAM6)
draw('drum-overhead', [('bucket', *kit_bucket(RED))] + crossed(spread=45, turn=0), ([0, 9.0, 1.1], [0, 1.0, 0], 26))

NAMES = ['bap', 'casey', 'click', 'deuce', 'dot', 'gallon', 'rudy']
CAMC = ([0.6, 3.4, 16.0], [0, 3.05, 0], 30)
for nm in NAMES:
    draw(f'drummer-{nm}', [(nm, *cast(f'{nm}-idle', scale(3.7)))], CAMC)
draw('drummer-casey-playing', [('casey', *cast('casey-bucket', rot([0, 1, 0], -18) @ scale(3.7)))], ([0.6, 4.0, 14.0], [0, 2.7, 0], 32))
draw('drummer-gallon-playing', [('gallon', *cast('gallon-bucket', rot([0, 1, 0], 16) @ scale(3.7)))], ([-0.6, 4.0, 14.0], [0, 2.6, 0], 32))
behind = lambda n, x=0.0, z=-1.9, turn=0.0, lift=0.0: (n, *cast(f'{n}-play', translate([x, -2.75 + lift, z]) @ rot([0, 1, 0], turn) @ scale(3.7)))
draw('scene-casey-drum', drum() + [behind('casey', turn=-10)], ([2.2, 4.1, 7.4], [0, 1.9, 0], 34))
draw('scene-gallon-drum', drum() + [behind('gallon', turn=8)], ([2.2, 4.1, 7.4], [0, 1.9, 0], 34))
draw('scene-bap-dot-drum', drum() + [behind('bap', x=-1.25, z=-2.2, turn=14, lift=0.45), behind('dot', x=1.3, z=-2.3, turn=-16, lift=0.6)], ([2.0, 4.0, 8.2], [0, 1.8, 0], 36))
