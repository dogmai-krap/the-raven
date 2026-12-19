#!/usr/bin/env python3
"""Cut the stage-boss concept sheets (art/boss-src/stageN.jpg: pristine | damaged | wrecked, left to right)
into assets/boss/bossK_S.png (K = stage 0-4, S = damage state 0-2), background removed, scaled to in-game
size, plus js/bossdata.js (sprite size + per-row silhouette spans used for bullet hits).
Stage 1 and 2 sheets are drawn nose-up, so they are rotated 180 degrees to face the player (down).
Side view: art/boss-src/side.jpg (bottom row = left-facing profiles, intact only) -> assets/boss/bossK_sS.png; the
battered / wrecked side states are synthesised (darkened, scorched, embers, chunks blown out), and BOSS_SPR[k].side
holds their size and spans.
Run: python3 art/make_bosses.py   (needs Pillow + numpy + scipy)"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'boss'); os.makedirs(OUT, exist_ok=True)
# stage -> (source, rotate180, in-game height in px)
CFG = {0: (1, True, 92), 1: (2, True, 116), 2: (3, False, 116), 3: (4, False, 114), 4: (5, False, 104)}

def alpha_of(rgb):
    mx = rgb.max(axis=2).astype(float)
    dark = mx < 46
    lab, n = ndi.label(dark)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    a = np.ones(mx.shape)
    a[bg] = np.clip((mx[bg] - 27) / 18.0, 0, 1)          # soft edge so glow fades out instead of a hard halo
    a = ndi.gaussian_filter(a, 0.6)
    # drop specks of the generator's watermark (bottom-right sparkle) and stray islands
    keep = ndi.label(a > 0.3)[0]
    sizes = ndi.sum(a > 0.3, keep, range(1, keep.max() + 1))
    return a, keep, sizes

meta = {}
for k, (src, rot, H) in CFG.items():
    im = Image.open(os.path.join(ROOT, 'art', 'boss-src', f'stage{src}.jpg')).convert('RGB')
    w, h = im.size; cw = w // 3
    cells = []
    for s in range(3):
        rgb = np.array(im.crop((s * cw, 0, (s + 1) * cw, h - 90 if s == 2 else h)))
        if s == 2: rgb = np.pad(rgb, ((0, 90), (0, 0), (0, 0)))
        a, lab, sizes = alpha_of(rgb)
        if s == 2: a[-130:, -110:] = 0   # watermark sparkle
        a[a < 0.12] = 0
        cells.append((rgb, a))
    # common crop box = union of the three states' bounding boxes
    ys = xs = None
    box = [10**9, 10**9, -1, -1]
    for rgb, a in cells:
        yy, xx = np.where(a > 0.5)
        box = [min(box[0], xx.min()), min(box[1], yy.min()), max(box[2], xx.max()), max(box[3], yy.max())]
    x0, y0, x1, y1 = box
    # centre the crop on the pristine boss's own axis so its symmetric parts sit at +-dx of the sprite centre
    yy, xx = np.where(cells[0][1] > 0.5); cx = (xx.min() + xx.max()) / 2
    hwid = int(np.ceil(max(cx - x0, x1 - cx))); x0, x1 = int(round(cx - hwid)), int(round(cx + hwid))
    if rot: pass
    # pristine bbox decides the scale so the intact boss has the planned height
    yy, xx = np.where(cells[0][1] > 0.25)
    ph = yy.max() - yy.min() + 1
    sc = H / ph
    tw, th = round((x1 - x0 + 1) * sc), round((y1 - y0 + 1) * sc)
    for s, (rgb, a) in enumerate(cells):
        pad = 60; full = np.pad(np.dstack([rgb, (a * 255).astype(np.uint8)]), ((0, 0), (pad, pad), (0, 0)))
        rgba = full[y0:y1 + 1, x0 + pad:x1 + 1 + pad]
        img = Image.fromarray(rgba, 'RGBA')
        if rot: img = img.rotate(180)
        # premultiplied resize so dark bg colour doesn't bleed into the edge
        arr = np.array(img).astype(float); al = arr[..., 3:] / 255
        pm = Image.fromarray(np.dstack([arr[..., :3] * al, arr[..., 3:]]).astype(np.uint8), 'RGBA')
        pm = pm.resize((tw, th), Image.LANCZOS)
        p = np.array(pm).astype(float); aa = p[..., 3:] / 255
        rgb2 = np.where(aa > 0.02, p[..., :3] / np.maximum(aa, 0.02), 0).clip(0, 255)
        out = Image.fromarray(np.dstack([rgb2, p[..., 3:]]).astype(np.uint8), 'RGBA')
        out.save(os.path.join(OUT, f'boss{k}_{s}.png'), optimize=True)
        if s == 0: spans = [[int(np.where(r[:, 3] > 60)[0].min()), int(np.where(r[:, 3] > 60)[0].max())] if (r[:, 3] > 60).any() else None for r in np.array(out)]
    meta[k] = {'w': tw, 'h': th, 'spans': spans}
    print(k, tw, th)

# ---- side view ------------------------------------------------------------------------------
# stage -> (bbox of the profile in side.jpg bottom row, in-game length in px)
SIDE = {0: ((34, 523, 263, 657), 118), 1: ((274, 508, 532, 674), 112), 4: ((546, 509, 808, 690), 118),
        3: ((829, 495, 1054, 684), 110), 2: ((1102, 475, 1312, 724), 76)}
sheet = np.array(Image.open(os.path.join(ROOT, 'art', 'boss-src', 'side.jpg')).convert('RGB'))

def damage(rgb, a, level, seed):
    '''battered (1) / wrecked (2) version of an intact profile: duller metal, soot patches, cracks, embers, holes'''
    rng = np.random.default_rng(seed); h, w = a.shape
    f = rgb.astype(float)
    grey = f.mean(axis=2, keepdims=True)
    f = f * (1 - 0.22 * level) + grey * 0.22 * level                       # desaturate
    f *= 1 - 0.1 * level                                                # darken
    noise = ndi.gaussian_filter(rng.random((h, w)), 9); noise = (noise - noise.min()) / (np.ptp(noise) + 1e-9)
    soot = np.clip((noise - (0.66 - 0.1 * level)) * 5, 0, 1)[..., None]
    f = f * (1 - 0.6 * soot)
    fine = ndi.gaussian_filter(rng.random((h, w)), 2.2); fine = (fine - fine.min()) / (np.ptp(fine) + 1e-9)
    cracks = (np.abs(fine - 0.5) < 0.012 * level) & (a > 0.9)
    f[cracks] *= 0.25
    inside = ndi.binary_erosion(a > 0.9, iterations=6)
    if level == 2:                                                       # chunks blown off near the edges
        edge = (a > 0.5) & ~ndi.binary_erosion(a > 0.5, iterations=9)
        holes = edge & (noise > 0.76)
        a = np.where(holes, 0, a)
        rim = ndi.binary_dilation(holes, iterations=3) & (a > 0.5)
        f[rim] = f[rim] * 0.45 + np.array([70, 34, 12]) * 0.55
    ys, xs = np.where(inside)
    for i in range(3 + 4 * level):                                       # embers: orange / yellow glows
        j = rng.integers(len(ys)); y, x = ys[j], xs[j]; r = rng.uniform(1.8, 3 + level)
        g = np.exp(-(((np.arange(h)[:, None] - y) ** 2 + (np.arange(w)[None] - x) ** 2) / (2 * r * r)))[..., None]
        col = np.array([255, 150, 40]) if i % 3 else np.array([255, 230, 120])
        f = f + g * col * 0.75 * (a[..., None] > 0.5)
    return f.clip(0, 255).astype(np.uint8), a

for k, ((x0, y0, x1, y1), L) in SIDE.items():
    rgb = sheet[y0 - 12:y1 + 12, x0 - 12:x1 + 12]
    a, _, _ = alpha_of(rgb)
    if k == 2:  # watermark sparkle next to the jellyfish
        yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]; a[((xx - (1287 - x0 + 12)) ** 2 + (yy - (703 - y0 + 12)) ** 2) < 26 ** 2] = 0
    a[a < 0.12] = 0
    lab, n = ndi.label(a > 0.3); sz = ndi.sum(a > 0.3, lab, range(1, n + 1))     # drop scraps of the neighbouring drawing
    a = a * ndi.binary_dilation(np.isin(lab, 1 + np.where(sz > 0.03 * sz.max())[0]), iterations=3)
    yy, xx = np.where(a > 0.5); bx0, bx1, by0, by1 = xx.min(), xx.max(), yy.min(), yy.max()
    rgb, a = rgb[by0:by1 + 1, bx0:bx1 + 1], a[by0:by1 + 1, bx0:bx1 + 1]
    sc = L / (bx1 - bx0 + 1); tw, th = round(a.shape[1] * sc), round(a.shape[0] * sc)
    for s in range(3):
        r2, a2 = (rgb, a) if s == 0 else damage(rgb, a.copy(), s, 100 + k * 7 + s)
        arr = np.dstack([r2, (a2 * 255).astype(np.uint8)]).astype(float); al = arr[..., 3:] / 255
        pm = Image.fromarray(np.dstack([arr[..., :3] * al, arr[..., 3:]]).astype(np.uint8), 'RGBA').resize((tw, th), Image.LANCZOS)
        p = np.array(pm).astype(float); aa = p[..., 3:] / 255
        rgb2 = np.where(aa > 0.02, p[..., :3] / np.maximum(aa, 0.02), 0).clip(0, 255)
        out = np.dstack([rgb2, p[..., 3:]]).astype(np.uint8)
        Image.fromarray(out, 'RGBA').save(os.path.join(OUT, f'boss{k}_s{s}.png'), optimize=True)
        if s == 0: spans = [[int(np.where(r[:, 3] > 60)[0].min()), int(np.where(r[:, 3] > 60)[0].max())] if (r[:, 3] > 60).any() else None for r in out]
    meta[k]['side'] = {'w': tw, 'h': th, 'spans': spans}
    print('side', k, tw, th)

with open(os.path.join(ROOT, 'js', 'bossdata.js'), 'w') as f:
    f.write('// generated by art/make_bosses.py: sprite size and per-row silhouette spans [left,right] (px, sprite-local) of the intact boss\n')
    f.write('const BOSS_SPR = ' + json.dumps([meta[k] for k in sorted(meta)], separators=(',', ':')) + ';\n')
