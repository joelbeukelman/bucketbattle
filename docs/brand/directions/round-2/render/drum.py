"""
A small numpy ray-marcher for the bucket drum: an upturned five-gallon bucket with its lip, hoops,
bail handle and a recessed base, plus drumsticks, lit like a studio product shot.
Usage: python3 -I drum.py scene.json out.png   (scene keys: see DEFAULT below)
Writes an RGBA PNG: the drum, sticks and a soft contact shadow on a transparent background.
"""
import json, sys, math
import numpy as np
from PIL import Image

DEFAULT = {
    "size": 1024, "ss": 2,
    "cam": [0.0, 1.55, 3.0], "target": [0.0, 0.5, 0.0], "fov": 34,
    "body": [0.86, 0.13, 0.17], "body2": None, "top": None, "hoop": None, "metal": [0.82, 0.82, 0.84],
    "plastic": 0.55, "chrome": False, "rough": 40.0,
    "key": [2.5, 4.0, 3.0], "keyColor": [1.0, 0.95, 0.88], "keyPower": 1.15,
    "rim": [-3.0, 2.0, -2.5], "rimColor": [0.6, 0.9, 1.0], "rimPower": 0.9,
    "sky": [0.55, 0.6, 0.7], "ground": [0.35, 0.28, 0.24],
    "handle": True, "ribs": True, "tape": [], "stickers": [],
    "sticks": [], "shadow": 0.55, "turn": 0.0, "tilt": 0.0, "squash": 1.0,
    "envTop": [0.95, 0.97, 1.0], "envBottom": [0.15, 0.12, 0.12], "envHorizon": [1.0, 0.8, 0.6],
}

R0, R1, H = 0.62, 0.50, 1.0  # mouth radius (on the ground), base radius (on top), height

def norm(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def sd_capped_cone(p, h, r1, r2):
    # iq: cone along y from y=0 (radius r1) to y=h (radius r2)
    q = np.stack([np.linalg.norm(p[:, [0, 2]], axis=1), p[:, 1] - h / 2], axis=1)
    hh = h / 2
    k1 = np.array([r2, hh]); k2 = np.array([r2 - r1, 2 * hh])
    ca = np.stack([q[:, 0] - np.minimum(q[:, 0], np.where(q[:, 1] < 0, r1, r2)), np.abs(q[:, 1]) - hh], axis=1)
    cb = q - k1 + k2 * np.clip(((k1 - q) @ k2) / (k2 @ k2), 0, 1)[:, None]
    s = np.where((cb[:, 0] < 0) & (ca[:, 1] < 0), -1.0, 1.0)
    return s * np.sqrt(np.minimum((ca ** 2).sum(1), (cb ** 2).sum(1)))

def sd_torus_y(p, y, R, r):
    q = np.stack([np.linalg.norm(p[:, [0, 2]], axis=1) - R, p[:, 1] - y], axis=1)
    return np.linalg.norm(q, axis=1) - r

def sd_cyl_y(p, y0, y1, r):
    d = np.stack([np.linalg.norm(p[:, [0, 2]], axis=1) - r, np.abs(p[:, 1] - (y0 + y1) / 2) - (y1 - y0) / 2], axis=1)
    return np.minimum(np.maximum(d[:, 0], d[:, 1]), 0) + np.linalg.norm(np.maximum(d, 0), axis=1)

def sd_capsule(p, a, b, ra, rb):
    pa = p - a; ba = b - a
    h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(pa - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h)

def sd_ellipsoid(p, c, r):
    q = (p - c)
    k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)

class Scene:
    def __init__(self, s):
        self.s = s
        ct, st = math.cos(s["turn"]), math.sin(s["turn"])
        self.rot = np.array([[ct, 0, -st], [0, 1, 0], [st, 0, ct]])
        self.sticks = []
        for st_ in s["sticks"]:
            a = np.array(st_["butt"], float); b = np.array(st_["tip"], float)
            d = b - a; L = np.linalg.norm(d); u = d / L
            self.sticks.append((a, b - u * 0.05, b - u * 0.03, st_.get("r", 0.032)))

    def local(self, p):
        return p @ self.rot.T

    def parts(self, p):
        q = self.local(p)
        q = q * np.array([1, 1.0 / self.s["squash"], 1])
        d_body = sd_capped_cone(q, H, R0, R1) - 0.012
        # Recess in the base, so the top reads as the bottom of a bucket.
        d_body = np.maximum(d_body, -sd_cyl_y(q, H - 0.035, H + 0.2, R1 - 0.05))
        d_hoop = np.full(len(p), 1e9)
        if self.s["ribs"]:
            d_hoop = sd_torus_y(q, 0.035, R0 + 0.006, 0.04)
            for y in (0.13, 0.19):
                r = R0 + (R1 - R0) * y / H
                d_hoop = np.minimum(d_hoop, sd_torus_y(q, y, r + 0.004, 0.018))
            d_hoop = np.minimum(d_hoop, sd_torus_y(q, H - 0.012, R1 - 0.01, 0.022))
            d_hoop = np.minimum(d_hoop, sd_torus_y(q, H - 0.03, R1 * 0.42, 0.008))
        d_handle = np.full(len(p), 1e9)
        if self.s["handle"]:
            # Bail: a wire circle through the two ears, tipped forward so it hangs down the front.
            a = math.radians(62)
            ca, sa = math.cos(a), math.sin(a)
            hq = q - np.array([0, 0.2, 0])
            hq = np.stack([hq[:, 0], hq[:, 1] * ca - hq[:, 2] * sa, hq[:, 1] * sa + hq[:, 2] * ca], axis=1)
            Rh = R0 + 0.03
            tq = np.stack([np.linalg.norm(hq[:, [0, 1]], axis=1) - Rh, hq[:, 2]], axis=1)
            d_handle = np.linalg.norm(tq, axis=1) - 0.011
            # Grip.
            gc = np.array([0, 0.2 - Rh * ca * 0 , 0])
            gp = np.array([0.0, 0.2 - Rh * ca, Rh * sa * 1.0])
            d_grip = sd_capsule(q, gp - np.array([0.11, 0, 0]), gp + np.array([0.11, 0, 0]), 0.03, 0.03)
            d_handle = np.minimum(d_handle, d_grip)
            for sx in (-1, 1):
                e = np.array([sx * (R0 - 0.01 + 0.0), 0.2, 0.0])
                d_handle = np.minimum(d_handle, np.linalg.norm(q - e, axis=1) - 0.045)
        d_stick = np.full(len(p), 1e9)
        for a, b, tipc, r in self.sticks:
            d = sd_capsule(p, a, b, r, r * 0.62)
            u = norm((b - a)[None])[0]
            d = smin(d, sd_ellipsoid(p, tipc, np.array([r * 0.95, r * 0.95, r * 0.95]) + np.abs(u) * r * 0.6), 0.01)
            d_stick = np.minimum(d_stick, d)
        return d_body, d_hoop, d_handle, d_stick

    def sdf(self, p):
        a, b, c, d = self.parts(p)
        return np.minimum(np.minimum(a, b), np.minimum(c, d))

    def normal(self, p):
        e = 0.0015
        n = np.stack([
            self.sdf(p + [e, 0, 0]) - self.sdf(p - [e, 0, 0]),
            self.sdf(p + [0, e, 0]) - self.sdf(p - [0, e, 0]),
            self.sdf(p + [0, 0, e]) - self.sdf(p - [0, 0, e]),
        ], axis=1)
        return norm(n)

def render(s):
    N = int(s["size"] * s["ss"])
    cam = np.array(s["cam"], float); tgt = np.array(s["target"], float)
    fw = norm((tgt - cam)[None])[0]; rt = norm(np.cross(fw, [0, 1, 0])[None])[0]; up = np.cross(rt, fw)
    f = 1 / math.tan(math.radians(s["fov"]) / 2)
    ys, xs = np.mgrid[0:N, 0:N]
    u = (xs + 0.5) / N * 2 - 1; v = 1 - (ys + 0.5) / N * 2
    dirs = norm((u.reshape(-1, 1) * rt + v.reshape(-1, 1) * up + f * fw))
    sc = Scene(s)
    n = len(dirs)
    t = np.zeros(n); hit = np.zeros(n, bool); alive = np.ones(n, bool)
    for _ in range(160):
        idx = np.nonzero(alive)[0]
        if len(idx) == 0: break
        p = cam + dirs[idx] * t[idx, None]
        d = sc.sdf(p)
        t[idx] += d * 0.9
        h = d < 0.0008
        hit[idx[h]] = True
        far = t[idx] > 12
        alive[idx[h | far]] = False
    out = np.zeros((n, 4))
    # Ground: contact shadow on y=0 for rays that missed.
    miss = ~hit
    with np.errstate(divide='ignore', invalid='ignore'):
        tg = -cam[1] / dirs[:, 1]
    gmask = miss & (tg > 0)
    gp = cam + dirs * np.where(gmask, tg, 0)[:, None]
    if s["shadow"] > 0 and gmask.any():
        gi = np.nonzero(gmask)[0]
        P = gp[gi] + [0, 0.002, 0]
        L = norm(np.array(s["key"], float)[None])[0]
        sh = np.ones(len(gi)); tt = np.full(len(gi), 0.02)
        for _ in range(48):
            d = sc.sdf(P + L * tt[:, None])
            sh = np.minimum(sh, 10 * d / tt)
            tt += np.clip(d, 0.01, 0.2)
        ao = np.clip(sc.sdf(P + [0, 0.12, 0]) / 0.12, 0, 1) * 0.5 + np.clip(sc.sdf(P + [0, 0.3, 0]) / 0.3, 0, 1) * 0.5
        dark = np.clip(1 - np.clip(sh, 0, 1) * 0.6 - ao * 0.4, 0, 1)
        r = np.linalg.norm(gp[gi][:, [0, 2]], axis=1)
        fade = np.clip(1.6 - r / 1.3, 0, 1)
        out[gi, 3] = np.clip(dark * fade * s["shadow"] * 1.25, 0, 1)
    hi = np.nonzero(hit)[0]
    P = cam + dirs[hi] * t[hi, None]
    Nn = sc.normal(P)
    V = -dirs[hi]
    a, b, c, d = sc.parts(P)
    which = np.argmin(np.stack([a, b, c, d], 1), 1)
    body = np.array(s["body"], float)
    col = np.tile(body, (len(hi), 1))
    q = sc.local(P)
    ang = np.arctan2(q[:, 2], q[:, 0])
    # Moulded plastic: faint vertical flow lines and a slightly lighter base.
    col *= (1 + 0.012 * np.sin(ang * 90 + q[:, 1] * 3))[:, None]
    topc = np.array(s["top"] or (body * 1.08).clip(0, 1), float)
    isTop = (Nn[:, 1] > 0.8) & (which == 0)
    col[isTop] = topc
    if s["body2"] is not None:
        b2 = np.array(s["body2"], float)
        m = (which == 0) & (q[:, 1] > 0.3) & (q[:, 1] < 0.72) & ~isTop
        col[m] = b2
    for tp in s["tape"]:
        m = (which == 0) & (np.abs(q[:, 1] - tp["y"]) < tp["h"] / 2) & ~isTop
        tc = np.array(tp["color"], float) * (1 + 0.05 * np.sin(ang * 40))[:, None]
        col[m] = tc[m]
    for stk in s["stickers"]:
        da = np.angle(np.exp(1j * (ang - math.radians(stk["a"]))))
        m = (which == 0) & (np.abs(da) < math.radians(stk["w"]) / 2) & (np.abs(q[:, 1] - stk["y"]) < stk["h"] / 2) & ~isTop
        col[m] = np.array(stk["color"], float)
        if "stripe" in stk:
            m2 = m & (np.abs(q[:, 1] - stk["y"]) < stk["h"] * 0.12)
            col[m2] = np.array(stk["stripe"], float)
    hoopc = np.array(s["hoop"] or (body * 0.9), float)
    col[which == 1] = hoopc
    col[which == 2] = np.array(s["metal"], float)
    # Wood with grain along the stick.
    wm = which == 3
    if wm.any():
        g = np.sin(P[wm, 0] * 60 + P[wm, 1] * 25 + np.sin(P[wm, 2] * 40) * 2)
        col[wm] = np.array([0.93, 0.74, 0.47]) * (0.92 + 0.08 * g)[:, None]
    # Lighting.
    def light(Ldir, Lcol, power, spec_k, rough):
        L = norm(np.array(Ldir, float)[None])[0]
        nd = np.clip(Nn @ L, 0, 1)
        Hh = norm(L + V)
        sp = np.clip((Nn * Hh).sum(1), 0, 1) ** rough
        return nd, sp, np.array(Lcol, float) * power, spec_k
    # Soft shadow toward the key.
    Lk = norm(np.array(s["key"], float)[None])[0]
    Ps = P + Nn * 0.004
    sh = np.ones(len(hi)); tt = np.full(len(hi), 0.01)
    for _ in range(40):
        dd = sc.sdf(Ps + Lk * tt[:, None]); sh = np.minimum(sh, 12 * dd / tt); tt += np.clip(dd, 0.005, 0.15)
    sh = np.clip(sh, 0.15, 1)
    ao = np.zeros(len(hi))
    for k in range(1, 6):
        h = 0.03 * k
        ao += (h - sc.sdf(P + Nn * h)) / (2 ** k)
    ao = np.clip(1 - 3.2 * ao, 0.25, 1)
    rough = np.where(wm, 18, np.where(which == 2, 120, s["rough"]))
    speck = np.where(wm, 0.15, np.where(which == 2, 1.2, s["plastic"]))
    nd, sp, kc, _ = light(s["key"], s["keyColor"], s["keyPower"], 0, 1)
    Hh = norm(Lk + V); sp = np.clip((Nn * Hh).sum(1), 0, 1) ** rough
    nr, _, rc, _ = light(s["rim"], s["rimColor"], s["rimPower"], 0, 1)
    Lr = norm(np.array(s["rim"], float)[None])[0]
    spr = np.clip((Nn * norm(Lr + V)).sum(1), 0, 1) ** (rough * 0.5)
    hemi = 0.5 + 0.5 * Nn[:, 1]
    amb = np.array(s["sky"], float) * hemi[:, None] + np.array(s["ground"], float) * (1 - hemi)[:, None]
    fres = (1 - np.clip((Nn * V).sum(1), 0, 1)) ** 3
    if s["chrome"]:
        R = dirs[hi] - 2 * (dirs[hi] * Nn).sum(1)[:, None] * Nn
        ry = R[:, 1]
        top = np.array(s["envTop"]); hor = np.array(s["envHorizon"]); bot = np.array(s["envBottom"])
        up_ = np.clip(ry, 0, 1)[:, None]; dn_ = np.clip(-ry, 0, 1)[:, None]
        env = np.where(ry[:, None] > 0, hor * (1 - up_ ** 0.5) + top * up_ ** 0.5, bot * (1 - np.exp(-dn_ * 9)) + hor * 0.35 * np.exp(-dn_ * 9))
        env = env + np.exp(-((ry - 0.02) / 0.03) ** 2)[:, None] * 1.1 + np.exp(-((ry - 0.5) / 0.05) ** 2)[:, None] * 0.35
        # Vertical softbox strips, so the cylinder shows long highlights.
        az = np.arctan2(R[:, 2], R[:, 0])
        env = env + (np.exp(-((az - 1.0) / 0.12) ** 2) + np.exp(-((az - 2.3) / 0.08) ** 2) * 0.7)[:, None] * (ry > -0.1)[:, None] * 0.9
        cm = which != 3
        base = col * (amb * 0.25 + kc * (nd * sh)[:, None] * 0.25)
        cc = base * 0.4 + env * col * 1.0 + (kc * (sp * sh)[:, None]) * 1.2
        col = np.where(cm[:, None], cc, col * (amb * 0.6 + kc * (nd * sh)[:, None]) + kc * (sp * sh * speck)[:, None])
        out_rgb = col * ao[:, None]
    else:
        out_rgb = col * (amb * 0.55 + kc * (nd * sh)[:, None] + rc * (nr * 0.55)[:, None]) * ao[:, None]
        out_rgb += kc * (sp * sh * speck)[:, None] + rc * (spr * speck * 0.6)[:, None]
        out_rgb += (np.array(s["rimColor"]) * fres[:, None] * 0.35 * s["rimPower"])
    out[hi, :3] = out_rgb
    out[hi, 3] = 1
    img = out.reshape(N, N, 4)
    # Filmic-ish tone curve.
    rgb = img[..., :3]
    rgb = rgb / (1 + rgb * 0.25)
    rgb = np.clip(rgb, 0, 1) ** (1 / 1.12)
    img[..., :3] = rgb
    # Shadow pixels are black with alpha.
    sm = img[..., 3] > 0
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), 'RGBA')
    if s["ss"] > 1:
        im = im.resize((s["size"], s["size"]), Image.LANCZOS)
    return im

if __name__ == '__main__':
    s = dict(DEFAULT); s.update(json.load(open(sys.argv[1])))
    render(s).save(sys.argv[2])
    print(sys.argv[2])
