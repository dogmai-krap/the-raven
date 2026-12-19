#!/usr/bin/env python3
"""Top-view (planform) sprite of the stage-1 enemy jet, matching the side-view profile cut from the reference art
(assets/scene/jet.png: olive-grey swept-wing fighter, dark canopy and nose). The side profile is 27 px long, so the planform
is 27 px long too (nose down). Drawn as index-colour polygons at 8x, majority-downscaled, then outlined.
Writes assets/scene/jet_top.png.  Run: python3 art/make_jet_top.py [preview.png]
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw

SS = 8
WPX, HPX = 19, 27
CX = WPX / 2
PAL = [None,
       (0x24, 0x26, 0x20),  # 1 outline / deep shadow
       (0x48, 0x4a, 0x3c),  # 2 dark olive (shadow side, trailing edges)
       (0x5a, 0x5e, 0x4c),  # 3 mid olive
       (0x6e, 0x75, 0x64),  # 4 lit olive
       (0x86, 0x8b, 0x80),  # 5 highlight (leading edges, spine)
       (0x2c, 0x34, 0x48),  # 6 canopy
       (0x8d, 0x98, 0x9c),  # 7 canopy glint
       (0x41, 0x43, 0x46),  # 8 nose cone / exhaust
       (0x3a, 0x3c, 0x34)]  # 9 panel line

img = Image.new('L', (WPX * SS, HPX * SS), 0)
d = ImageDraw.Draw(img)
def P(pts, k):
    d.polygon([(x * SS, y * SS) for x, y in pts], fill=k)
def sym(pts):  # right half -> mirrored left half (x measured from the centreline)
    return [(CX + x, y) for x, y in pts], [(CX - x, y) for x, y in pts]

# wings (swept back), tailplane; left half lit, right half in shade
WING = [(2.3, 15.6), (8.9, 8.4), (8.9, 6.6), (2.2, 8.0)]
TAIL = [(1.9, 4.6), (5.6, 1.7), (5.6, 0.5), (1.8, 0.8)]
for pts in (WING, TAIL):
    r, l = sym(pts); P(l, 4); P(r, 3)
for (x0, y0), (x1, y1), k in (((2.3, 15.6), (8.9, 8.4), 5), ((1.9, 4.6), (5.6, 1.7), 5)):  # leading-edge highlight strips
    for sd in (-1, 1):
        P([(CX + sd * x0, y0), (CX + sd * x1, y1), (CX + sd * x1, y1 - 0.9), (CX + sd * x0, y0 - 1.0)], k if sd < 0 else 4)
for (x0, y0), (x1, y1) in (((2.2, 8.0), (8.9, 6.6)), ((1.8, 0.8), (5.6, 0.5))):            # trailing-edge shade
    for sd in (-1, 1):
        P([(CX + sd * x0, y0), (CX + sd * x1, y1), (CX + sd * x1, y1 + 0.9), (CX + sd * x0, y0 + 1.0)], 2)
# fuselage: half-width profile from the tail (y = 0) to the nose tip (y = 27)
PROF = [(0.2, 1.8), (1.0, 2.0), (5.0, 2.3), (10.0, 2.5), (14.0, 2.5), (17.0, 2.2), (20.0, 1.7), (23.0, 1.1), (25.5, 0.5), (26.8, 0.0)]
right = [(CX + w, y) for y, w in PROF]; left = [(CX - w, y) for y, w in PROF]
P([(CX, 0.2)] + left + [(CX, 26.8)], 4)
P([(CX, 0.2)] + right + [(CX, 26.8)], 3)
P([(CX - w * 0.35, y) for y, w in PROF] + [(CX + w * 0.05, y) for y, w in reversed(PROF)], 5)  # spine highlight, left of centre
P([(CX + w * 0.65, y) for y, w in PROF] + [(CX + w, y) for y, w in reversed(PROF)], 2)          # shaded right flank
P([(CX - 0.9, 22.8), (CX + 0.9, 22.8), (CX + 0.5, 25.6), (CX, 26.8), (CX - 0.5, 25.6)], 8)      # nose cone
P([(CX - 1.7, 0.2), (CX + 1.7, 0.2), (CX + 1.6, 1.3), (CX - 1.6, 1.3)], 8)                       # exhaust
d.ellipse([(CX - 1.1) * SS, 17.0 * SS, (CX + 1.1) * SS, 22.4 * SS], fill=6)                       # canopy
d.ellipse([(CX - 0.8) * SS, 20.0 * SS, (CX - 0.1) * SS, 21.6 * SS], fill=7)
P([(CX - 0.35, 1.2), (CX + 0.35, 1.2), (CX + 0.35, 7.0), (CX - 0.35, 7.0)], 5)                   # fin, seen edge-on
for y in (10.5, 13.5):                                                                              # panel lines
    P([(CX - 2.5, y), (CX + 2.5, y), (CX + 2.5, y + 0.5), (CX - 2.5, y + 0.5)], 9)

a = np.array(img)
out = np.zeros((HPX, WPX), int)
for j in range(HPX):
    for i in range(WPX):
        blk = a[j * SS:(j + 1) * SS, i * SS:(i + 1) * SS].ravel()
        if (blk > 0).mean() < 0.4: continue
        out[j, i] = np.bincount(blk[blk > 0]).argmax()
rgba = np.zeros((HPX, WPX, 4), np.uint8)
for j in range(HPX):
    for i in range(WPX):
        k = out[j, i]
        if k: rgba[j, i] = PAL[k] + (255,)
        elif any(0 <= j + dj < HPX and 0 <= i + di < WPX and out[j + dj, i + di] for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            rgba[j, i] = PAL[1] + (255,)
here = os.path.dirname(os.path.abspath(__file__))
Image.fromarray(rgba).save(os.path.join(here, '..', 'assets', 'scene', 'jet_top.png'))
if len(sys.argv) > 1:
    side = Image.open(os.path.join(here, '..', 'assets', 'scene', 'jet.png')).convert('RGBA')
    sheet = Image.new('RGBA', (60, 30), (70, 130, 200, 255))
    sheet.alpha_composite(Image.fromarray(rgba), (2, 1)); sheet.alpha_composite(side, (28, 8))
    sheet.resize((600, 300), Image.NEAREST).save(sys.argv[1])
print('jet_top', WPX, HPX)
