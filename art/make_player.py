#!/usr/bin/env python3
"""Player jet: an F-22-style low-poly model in a 'raven' paint scheme (gloss black, blue-violet sheen on the
leading edges and fin tips, gold canopy), rendered to the 8-bit sprite format of js/px.js.

Writes js/playerdata.js with PXART_PLAYER = { player, playerS, playerT, nozT, nozS }:
  player  - top view, nose up
  playerS - side profile, nose right
  playerT - 7 turn frames (22.5 .. 157.5 deg from the right-facing profile, 90 = head-on), 33x20 canvas
  nozT / nozS - exhaust positions in sprite pixels (relative to the sprite centre) for the flames
Run: python3 art/make_player.py
"""
import math, json, os
import numpy as np

SS = 8            # supersampling
PXM = 1.45        # sprite pixels per metre

# ---- model (metres; x forward, y right, z up) -------------------------------------------------
tris = []  # (p0, p1, p2, material)

def T(a, b, c, m):
    tris.append((np.array(a, float), np.array(b, float), np.array(c, float), m))

def quad(a, b, c, d, m):
    T(a, b, c, m); T(a, c, d, m)

# fuselage stations: x, half width (chine), top z, bottom z, chine z
ST = [(9.6, 0.0, 0.0, 0.0, 0.0),
      (8.0, 0.45, 0.35, -0.30, 0.0),
      (6.0, 0.95, 0.70, -0.55, 0.05),
      (4.0, 1.35, 0.90, -0.70, 0.10),
      (2.0, 2.15, 0.85, -0.80, 0.15),   # intakes
      (-1.0, 2.25, 0.80, -0.80, 0.15),
      (-4.5, 2.05, 0.70, -0.70, 0.10),
      (-7.5, 1.75, 0.55, -0.55, 0.05),
      (-9.3, 1.55, 0.40, -0.40, 0.0)]

def ring(s):
    x, w, zt, zb, zc = s
    # octagon-ish chined section: top centre, top shoulder, chine, bottom shoulder, bottom centre (right half)
    return [(x, 0, zt), (x, w * 0.55, zt * 0.85), (x, w, zc), (x, w * 0.6, zb * 0.9), (x, 0, zb)]

for a, b in zip(ST, ST[1:]):
    ra, rb = ring(a), ring(b)
    for side in (1, -1):
        for k in range(4):
            p = [list(ra[k]), list(ra[k + 1]), list(rb[k + 1]), list(rb[k])]
            for q in p: q[1] *= side
            quad(*p, 'body')
for a, b in zip(ST[1:-1], ST[2:]):
    if a[0] > 1.0: continue
    quad((a[0], -0.25, a[2] + 0.02), (a[0], 0.25, a[2] + 0.02), (b[0], 0.25, b[2] + 0.02), (b[0], -0.25, b[2] + 0.02), 'spine')
# raven sheen: a thin violet streak along each chine, from the intake lip back to the tail
for a, b in zip(ST[3:-1], ST[4:]):
    for sd in (1, -1):
        quad((a[0], sd * (a[1] + 0.03), a[4] + 0.18), (b[0], sd * (b[1] + 0.03), b[4] + 0.18), (b[0], sd * (b[1] + 0.03), b[4] - 0.1), (a[0], sd * (a[1] + 0.03), a[4] - 0.1), 'accent')
# tail cap (nozzles)
r = ring(ST[-1])
for side in (1, -1):
    for k in range(4):
        a_, b_ = list(r[k]), list(r[k + 1]); a_[1] *= side; b_[1] *= side
        T((ST[-1][0], 0, 0), a_, b_, 'noz')

def mirror(pts):
    return [(x, -y, z) for x, y, z in pts]

def wing(pts, m, thick=0.12):
    # flat plate, both faces
    up = [(x, y, z + thick) for x, y, z in pts]
    dn = [(x, y, z - thick) for x, y, z in pts]
    for i in range(1, len(pts) - 1):
        T(up[0], up[i], up[i + 1], m); T(dn[0], dn[i + 1], dn[i], m)

zc = 0.12
SPAN = 1.3  # main-wing span stretch (outboard of the root), wider planform than the scale F-22
span = lambda pts: [(x, 2.1 + (y - 2.1) * SPAN, z) for x, y, z in pts]
W = span([(2.4, 2.1, zc), (-4.6, 6.8, zc), (-6.3, 6.8, zc), (-5.0, 4.4, zc), (-5.6, 2.1, zc)])
LE = span([(2.4, 2.1, zc + 0.01), (-4.6, 6.8, zc + 0.01), (-4.95, 6.8, zc + 0.01), (1.6, 2.1, zc + 0.01)])
H = [(-6.0, 1.7, 0.0), (-8.9, 4.5, 0.0), (-10.1, 4.5, 0.0), (-9.7, 1.6, 0.0)]
for pts, m in ((W, 'wing'), (LE, 'accent'), (H, 'wing')):
    wing(pts, m, 0.14 if m != 'accent' else 0.16)
    wing(mirror(pts), m, 0.14 if m != 'accent' else 0.16)

# canted vertical tails (28 deg out)
cant = math.tan(math.radians(28))
def fin(side):
    y0, h = 1.55, 3.3
    root = [(-4.4, y0, 0.6), (-8.7, y0, 0.5)]
    tip = [(-8.9, y0 + h * cant, 0.6 + h), (-7.3, y0 + h * cant, 0.6 + h)]
    pts = [root[0], root[1], tip[0], tip[1]]
    band = [(-7.55, y0 + (h - 0.7) * cant, 0.6 + h - 0.7), (-8.85, y0 + (h - 0.7) * cant, 0.6 + h - 0.7), tip[0], tip[1]]
    if side < 0: pts, band = mirror(pts), mirror(band)
    for P, m in ((pts, 'body'), (band, 'accent')):
        nx = np.array([0, side * math.cos(math.radians(28)), -math.sin(math.radians(28))]) * 0.08
        a = [tuple(np.array(p) + nx) for p in P]; b = [tuple(np.array(p) - nx) for p in P]
        quad(*a, m); quad(b[3], b[2], b[1], b[0], m)
fin(1); fin(-1)

# canopy bubble
CAN = [(7.0, 0.0, 0.55), (5.2, 0.75, 0.85), (2.6, 0.75, 0.95), (1.0, 0.0, 0.9), (3.4, 0.0, 1.6), (5.4, 0.0, 1.4)]
c0, s1, s2, c1, top1, top2 = CAN
for sd in (1, -1):
    a, b = (s1[0], s1[1] * sd, s1[2]), (s2[0], s2[1] * sd, s2[2])
    T(c0, a, top2, 'canopy'); quad(a, b, top1, top2, 'canopy'); T(b, c1, top1, 'canopy')

# ---- palette / shading ----------------------------------------------------------------------------
PAL = {
    'body':   ['#13131c', '#1a1b28', '#262838', '#363a52', '#50587a'],
    'wing':   ['#14141e', '#20222f', '#2c2f42', '#3e4460', '#566088'],
    'spine':  ['#2a2c40', '#3c4260', '#565f88', '#7480b0'],
    'accent': ['#2a2160', '#3d3392', '#5a4ac4', '#8070ec'],
    'canopy': ['#5c3c0c', '#9c7020', '#d8a838', '#f8e08c'],
    'noz':    ['#2c2c34', '#4a4a56', '#6c6c78'],
}
LIGHT = np.array([0.35, -0.45, 0.82]); LIGHT /= np.linalg.norm(LIGHT)

def shade(n, m):
    lv = PAL[m]
    d = max(0.0, float(np.dot(n, LIGHT)))
    amb = 0.18
    v = amb + (1 - amb) * d
    return lv[min(len(lv) - 1, int(v * len(lv)))]

# ---- renderer -----------------------------------------------------------------------------------
def render(R, Wpx, Hpx, centre=(0, 0)):
    """R: 3x3 matrix mapping model -> view (view x right, y down, z toward viewer). Returns rows + palette."""
    w, h = Wpx * SS, Hpx * SS
    zb = np.full((h, w), -1e9); col = np.full((h, w), -1, int)
    colours = []
    cx, cy = w / 2 + centre[0] * SS, h / 2 + centre[1] * SS
    for p0, p1, p2, m in tris:
        n = np.cross(p1 - p0, p2 - p0); ln = np.linalg.norm(n)
        if ln < 1e-9: continue
        n = n / ln
        nv = R @ n
        if nv[2] < 0: n = -n; nv = -nv          # two-sided: face the viewer
        c = shade(n, m)
        if c not in colours: colours.append(c)
        ci = colours.index(c)
        V = [R @ p for p in (p0, p1, p2)]
        P = [(cx + v[0] * PXM * SS, cy + v[1] * PXM * SS, v[2]) for v in V]
        xs = [q[0] for q in P]; ys = [q[1] for q in P]
        x0, x1 = max(0, int(min(xs))), min(w - 1, int(max(xs)) + 1)
        y0, y1 = max(0, int(min(ys))), min(h - 1, int(max(ys)) + 1)
        if x0 > x1 or y0 > y1: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, ay, az), (bx, by, bz), (qx, qy, qz) = P
        den = (by - qy) * (ax - qx) + (qx - bx) * (ay - qy)
        if abs(den) < 1e-9: continue
        l1 = ((by - qy) * (X - qx) + (qx - bx) * (Y - qy)) / den
        l2 = ((qy - ay) * (X - qx) + (ax - qx) * (Y - qy)) / den
        l3 = 1 - l1 - l2
        inside = (l1 >= -1e-6) & (l2 >= -1e-6) & (l3 >= -1e-6)
        z = l1 * az + l2 * bz + l3 * qz + (0.02 if m in ('accent', 'canopy') else 0)
        sub_z = zb[y0:y1 + 1, x0:x1 + 1]; sub_c = col[y0:y1 + 1, x0:x1 + 1]
        upd = inside & (z > sub_z)
        sub_z[upd] = z[upd]; sub_c[upd] = ci
    # majority downscale
    out = np.full((Hpx, Wpx), -1, int)
    for j in range(Hpx):
        for i in range(Wpx):
            blk = col[j * SS:(j + 1) * SS, i * SS:(i + 1) * SS].ravel()
            cov = (blk >= 0).mean()
            if cov < 0.42: continue
            vals = blk[blk >= 0]
            out[j, i] = np.bincount(vals).argmax()
    # 1px outline
    keys = '0123456789abcdefghijklmnopqrstuvw'
    rows = []
    for j in range(Hpx):
        r = ''
        for i in range(Wpx):
            v = out[j, i]
            if v >= 0: r += keys[v]
            else:
                nb = any(0 <= j + dj < Hpx and 0 <= i + di < Wpx and out[j + dj, i + di] >= 0
                         for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                r += 'x' if nb else '.'
        rows.append(r)
    pal = {keys[k]: c for k, c in enumerate(colours)}
    pal['x'] = '#08080e'
    return rows, pal

def merge_pal(frames):
    """Re-key several frames onto one shared palette."""
    keys = '0123456789abcdefghijklmnopqrstuvw'
    allc = []
    for rows, pal in frames:
        for k, c in pal.items():
            if k != 'x' and c not in allc: allc.append(c)
    gp = {keys[i]: c for i, c in enumerate(allc)}; inv = {c: k for k, c in gp.items()}
    out = []
    for rows, pal in frames:
        out.append([''.join(ch if ch in '.x' else inv[pal[ch]] for ch in r) for r in rows])
    gp['x'] = '#08080e'
    return out, gp

def rot_z(a):
    c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def rot_x(a):
    c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])

# top view, nose up: view x = model y, view y = -model x, view z = model z
TOP = np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1]], float)
# side view, nose right, seen from the left wing (model -y): view x = model x, view y = -model z, view z = -model y
SIDEM = np.array([[1, 0, 0], [0, 0, -1.5], [0, -1, 0]], float)

top = render(TOP, 29, 31)
side = render(SIDEM, 31, 14, centre=(0, -1))
turns = []
for k in range(1, 8):
    yaw = math.radians(22.5 * k)
    # yaw the model about z toward the viewer, then tilt the view 12 deg from above
    R = rot_x(math.radians(-12)) @ np.diag([1, 1.25, 1]) @ SIDEM / np.array([[1], [1.5], [1]]) @ rot_z(-yaw)
    turns.append(render(R, 33, 20))
trows, tpal = merge_pal(turns)

def ppos(R, p, Wpx, Hpx, centre=(0, 0)):
    v = R @ np.array(p, float)
    return [round(v[0] * PXM + centre[0], 1), round(v[1] * PXM + centre[1], 1)]

data = {
    'player': {'rows': top[0], 'pal': top[1]},
    'playerS': {'rows': side[0], 'pal': side[1]},
    'playerT': {'rows': trows, 'pal': tpal},
    'nozT': [ppos(TOP, (-9.3, -0.8, 0), 29, 31), ppos(TOP, (-9.3, 0.8, 0), 29, 31)],
    'nozS': ppos(SIDEM, (-9.3, 0, 0), 31, 14, (0, -1)),
}
here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, '..', 'js', 'playerdata.js'), 'w') as f:
    f.write('// GENERATED by art/make_player.py - F-22-style player jet, raven paint scheme\n')
    f.write("'use strict';\nconst PXART_PLAYER = " + json.dumps(data, separators=(',', ':')) + ';\n')
print(data['nozT'], data['nozS'])

from PIL import Image
def img(rows, pal, z=8):
    h, w = len(rows), len(rows[0]); im = Image.new('RGB', (w * z, h * z), (70, 130, 200))
    px = im.load()
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch == '.': continue
            c = tuple(int(pal[ch][k:k + 2], 16) for k in (1, 3, 5))
            for dy in range(z):
                for dx in range(z): px[i * z + dx, j * z + dy] = c
    return im
import sys
if len(sys.argv) > 1:
    ims = [img(top[0], top[1]), img(side[0], side[1])] + [img(r, tpal) for r in trows]
    W_ = sum(i.width for i in ims) + 8 * len(ims); H_ = max(i.height for i in ims)
    sheet = Image.new('RGB', (W_, H_), (40, 40, 40)); x = 0
    for i in ims: sheet.paste(i, (x, 0)); x += i.width + 8
    sheet.save(sys.argv[1])
