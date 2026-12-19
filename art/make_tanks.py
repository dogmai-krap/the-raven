#!/usr/bin/env python3
"""Cut art/tanks-src.jpg (5 tanks: top views on the upper row, side views below) into in-game sprites:
assets/tank/tankN_hull.png (top view, turret removed, front facing down), tankN_tur.png (turret + gun pointing +x,
pivot at the image centre; the hull image is also centred on that pivot), tankN_side.png (profile, gun removed: the game draws it as a line that turns with the aim).
js/tankdata.js: per tank the muzzle distance from the turret pivot (top view) and the side-view gun pivot / length / colour.
National markings (crosses, stars) and the generator's watermark are painted out. Needs Pillow, numpy, scipy, opencv.
Run: python3 art/make_tanks.py"""
import os
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'tank'); os.makedirs(OUT, exist_ok=True)
src = np.array(Image.open(os.path.join(ROOT, 'art', 'tanks-src.jpg')).convert('RGB'))
BG = np.array([36, 39, 44])
TOP_SC, SIDE_SC = 0.08, 0.11

# per tank: top bbox, turret pivot (cx, cy), turret ellipse radii (rx, ry), barrel half width, barrel tip y, side bbox
TANKS = [
    dict(top=(41, 47, 257, 533), piv=(147, 333), r=(67, 80), bw=8, tip=47, side=(22, 590, 281, 714), gun=(624, 22, 126, 5)),     # heavy, grey
    dict(top=(320, 128, 502, 531), piv=(410, 328), r=(74, 68), bw=7, tip=128, side=(307, 590, 523, 714), gun=(624, 311, 371, 4)),  # medium, olive
    dict(top=(574, 60, 770, 544), piv=(672, 295), r=(67, 86), bw=7, tip=60, side=(535, 600, 800, 714), gun=(627, 536, 619, 4)),   # medium, green
    dict(top=(832, 112, 1053, 560), piv=(938, 310), r=(62, 64), bw=7, tip=112, side=(823, 600, 1070, 714), gun=(626, 830, 903, 5)),# infantry tank, sand
    dict(top=(1119, 157, 1295, 533), piv=(1210, 312), r=(60, 62), bw=6, tip=200, side=(1093, 596, 1319, 724), gun=(623, 1120, 1161, 4)), # light, camo
]
# national markings to paint out: (x, y, radius) circles, whole circle repainted
MARKS = [(122, 250, 11), (385, 337, 19), (410, 458, 17), (446, 172, 8), (190, 650, 10), (409, 627, 11)]

def inpaint(img, mask, r=4):
    return cv2.inpaint(img, mask.astype(np.uint8) * 255, r, cv2.INPAINT_TELEA)

# --- markings ---------------------------------------------------------------
mask = np.zeros(src.shape[:2], bool)
yy, xx = np.mgrid[:src.shape[0], :src.shape[1]]
for x, y, r in MARKS: mask |= (xx - x) ** 2 + (yy - y) ** 2 <= r * r
R, G, B = [src[..., i].astype(int) for i in range(3)]
red = (R > G + 45) & (R > B + 45)                                  # red stars (anywhere: no other red in the sheet)
mask |= ndi.binary_dilation(red, iterations=3)
wm = ((xx - 1284) ** 2 + (yy - 703) ** 2 <= 24 ** 2) & (np.minimum(np.minimum(R, G), B) > 110)  # watermark sparkle
mask |= ndi.binary_dilation(wm, iterations=3)
img = inpaint(src, mask, 5)

def alpha_of(rgb):
    d = np.abs(rgb.astype(int) - BG).max(axis=2)
    a = np.clip((d - 10) / 14.0, 0, 1)
    fg = ndi.binary_fill_holes(ndi.binary_closing(d > 18, iterations=2))
    return np.where(fg, np.maximum(a, 1.0 * fg), a) * ndi.binary_dilation(fg, iterations=1)

def down(rgba, sc, outline=True):
    """premultiplied LANCZOS downscale, then a dark 1 px outline for readability on any background"""
    h, w = rgba.shape[:2]; a = rgba[..., 3:] / 255.0
    pm = np.dstack([rgba[..., :3] * a, rgba[..., 3:]]).astype(np.uint8)
    p = np.array(Image.fromarray(pm, 'RGBA').resize((max(1, round(w * sc)), max(1, round(h * sc))), Image.LANCZOS)).astype(float)
    aa = p[..., 3:] / 255.0
    rgb = np.where(aa > 0.02, p[..., :3] / np.maximum(aa, 0.02), 0).clip(0, 255)
    al = np.where(p[..., 3] > 110, 255, 0).astype(np.uint8)             # hard alpha: crisp pixel edge
    out = np.dstack([rgb, al]).astype(np.uint8)
    if outline:
        pad = np.pad(out, ((1, 1), (1, 1), (0, 0)))
        ring = ndi.binary_dilation(pad[..., 3] > 0) & ~(pad[..., 3] > 0)
        pad[ring] = [16, 16, 24, 255]; out = pad
    return out

def centred(rgba, cx, cy):
    """pad so (cx, cy) is the exact centre"""
    h, w = rgba.shape[:2]; l, r, t, b = cx, w - cx, cy, h - cy
    hw, hh = int(np.ceil(max(l, r))), int(np.ceil(max(t, b)))
    out = np.zeros((hh * 2, hw * 2, 4), np.uint8)
    out[hh - cy:hh - cy + h, hw - cx:hw - cx + w] = rgba
    return out

data = []
for n, T in enumerate(TANKS):
    x0, y0, x1, y1 = T['top']; cx, cy = T['piv']; rx, ry = T['r']; bw = T['bw']
    rgb = img[y0:y1, x0:x1].copy(); a = alpha_of(rgb)
    gy, gx = np.mgrid[:rgb.shape[0], :rgb.shape[1]]; px, py = cx - x0, cy - y0
    tur = (((gx - px) / rx) ** 2 + ((gy - py) / ry) ** 2 <= 1) | ((abs(gx - px) <= bw) & (gy >= T['tip'] - y0 - 2) & (gy <= py))
    tur &= a > 0.3
    # hull: turret + barrel area repainted from the surrounding deck; rows that are barrel only (beyond the hull front) go transparent
    width = (a > 0.5).sum(axis=1)
    hull_rows = width > 4 * bw
    hull_rgb = inpaint(rgb, tur & hull_rows[:, None], 7)
    ring = (((gx - px) / (rx * 0.92)) ** 2 + ((gy - py) / (ry * 0.92)) ** 2 <= 1)
    hull_rgb[ring] = (hull_rgb[ring] * 0.55).astype(np.uint8)        # shadowed turret ring, visible when the turret turns
    ha = np.where(tur & ~hull_rows[:, None], 0, a)
    hull = np.dstack([hull_rgb, (ha * 255).astype(np.uint8)])
    turret = np.dstack([rgb, (tur * a * 255).astype(np.uint8)])
    # scale, then centre on the pivot; hull front faces down (rotate 180), turret gun points +x (rotate 90 cw)
    H = down(hull, TOP_SC); Tt = down(turret, TOP_SC)
    pcx, pcy = px * TOP_SC + 1, py * TOP_SC + 1
    Hc = centred(H, int(round(pcx)), int(round(pcy))); Tc = centred(Tt, int(round(pcx)), int(round(pcy)))
    Image.fromarray(Hc, 'RGBA').rotate(180).save(os.path.join(OUT, f'tank{n}_hull.png'), optimize=True)
    tw = max(Tc.shape[:2]); sq = np.zeros((tw, tw, 4), np.uint8)
    sq[(tw - Tc.shape[0]) // 2:(tw - Tc.shape[0]) // 2 + Tc.shape[0], (tw - Tc.shape[1]) // 2:(tw - Tc.shape[1]) // 2 + Tc.shape[1]] = Tc
    tr = np.array(Image.fromarray(sq, 'RGBA').rotate(-90))
    ys, xs = np.where(tr[..., 3] > 0); m = max(abs(ys - tw / 2).max(), abs(xs - tw / 2).max()) + 1; c0 = int(tw / 2 - m); c1 = int(tw / 2 + m)
    Image.fromarray(tr[max(0, c0):c1, max(0, c0):c1], 'RGBA').save(os.path.join(OUT, f'tank{n}_tur.png'), optimize=True)
    # side view
    x0, y0, x1, y1 = T['side']; rgb = img[y0:y1, x0:x1]; a = alpha_of(rgb)
    gy_, gt, gr, gh = T['gun']
    band = (slice(gy_ - gh - 2 - y0, gy_ + gh + 3 - y0), slice(max(0, gt - 4 - x0), gr - x0))
    gp = rgb[gy_ - gh - y0:gy_ + gh + 1 - y0, (gt + gr) // 2 - x0 - 8:(gt + gr) // 2 - x0 + 8].reshape(-1, 3).astype(int)
    gcol = np.median(gp[gp.max(axis=1) > np.percentile(gp.max(axis=1), 60)], axis=0)   # lit metal, not the outline
    a[band] = 0                                                              # gun barrel off: drawn by the game
    lab, k = ndi.label(a > 0.5); big = np.argmax(ndi.sum(a > 0.5, lab, range(1, k + 1))) + 1
    keep = ndi.binary_dilation(lab == big, iterations=2)
    S = np.dstack([rgb, (a * keep * 255).astype(np.uint8)])
    ys, xs = np.where(S[..., 3] > 0); S = S[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    Image.fromarray(down(S, SIDE_SC), 'RGBA').save(os.path.join(OUT, f'tank{n}_side.png'), optimize=True)
    gx0, gy0 = x0 + xs.min(), y0 + ys.min()                                  # crop origin in sheet coords
    data.append(dict(top=round((T['piv'][1] - T['tip']) * TOP_SC, 1),
                     sx=round((gr - gx0) * SIDE_SC + 1, 1), sy=round((gy_ - gy0) * SIDE_SC + 1, 1),
                     len=round((gr - gt) * SIDE_SC, 1), w=max(1, round(gh * 2 * SIDE_SC)),
                     col='#%02x%02x%02x' % tuple(int(v) for v in gcol)))
    print(n, Hc.shape[1::-1], tr.shape[1::-1], 'side', down(S, SIDE_SC).shape[1::-1])

import json
with open(os.path.join(ROOT, 'js', 'tankdata.js'), 'w') as f:
    f.write('// generated by art/make_tanks.py: top = muzzle distance from the turret pivot (top view, px); side view gun: pivot (sx, sy)\n')
    f.write('// in the side sprite, len / w = barrel length / thickness (px), col = barrel colour\n')
    f.write('const TANK_DATA = ' + json.dumps(data, separators=(',', ':')) + ';\n')
