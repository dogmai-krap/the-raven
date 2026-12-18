'use strict';
// ---------------------------------------------------------------------------
// Visual richness helpers: additive glow, dithered nebula backdrop, twinkling
// star layers, shaded planet and multi-blob explosions.  Pure canvas, no assets.
// ---------------------------------------------------------------------------
const hexRGB = h => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };

// ---- additive glow ---------------------------------------------------------------
const GLOW_CACHE = new Map();
function glowImg(col, r) {
  const key = col + r; let img = GLOW_CACHE.get(key);
  if (img) return img;
  const s = r * 2; img = newCanvas(s, s);
  const x = img.getContext('2d'), [R, G, B] = hexRGB(col), g = x.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, `rgba(${R},${G},${B},0.95)`); g.addColorStop(0.3, `rgba(${R},${G},${B},0.5)`);
  g.addColorStop(0.65, `rgba(${R},${G},${B},0.14)`); g.addColorStop(1, `rgba(${R},${G},${B},0)`);
  x.fillStyle = g; x.fillRect(0, 0, s, s);
  GLOW_CACHE.set(key, img); return img;
}
function drawGlow(c, x, y, r, col, a = 1) {
  r = Math.max(2, Math.round(r)); if (a <= 0) return;
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a);
  c.drawImage(glowImg(col, r), Math.round(x) - r, Math.round(y) - r); c.restore();
}

// ---- tileable noise (so a prerendered backdrop can scroll forever) ---------------
function pnoise(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (a, b) => hash2(((a % px) + px) % px, ((b % py) + py) % py, s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function pfbm(x, y, px, py, s) {
  let v = 0, amp = 0.5, tot = 0;
  for (let o = 0; o < 4; o++) { v += pnoise(x * (1 << o), y * (1 << o), px << o, py << o, s + o * 31) * amp; tot += amp; amp *= 0.5; }
  return v / tot;
}
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Nebula: two overlapping gas clouds (violet/blue and ember red), quantised with an
// ordered dither so it keeps the 16-bit look.  Returns a canvas that tiles along its long axis.
function makeNebula(w, h, seed, pal) {
  const cv = newCanvas(w, h), x = cv.getContext('2d'), im = x.createImageData(w, h), d = im.data; seed = pal.seed || seed;
  const px = Math.max(2, Math.round(w / 60)), py = Math.max(2, Math.round(h / 60));
  const A = pal.A, B = pal.B, Rr = pal.R;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i * px / w, v = j * py / h; // exactly one lattice period across the canvas -> seamless tiling
    const n1 = pfbm(u, v, px, py, seed), n2 = pfbm(u + 5 * px, v + 9 * py, px, py, seed + 99);
    const dens = Math.max(0, (n1 - 0.46) * 3.2), warm = Math.max(0, (n2 - 0.55) * 4);
    const t = Math.min(1, dens + warm * 0.7), q = BAYER4[(j & 3) * 4 + (i & 3)] / 16;
    const lv = Math.floor(t * 5 + q) / 5; // 0..1 in 5 dithered steps
    if (lv <= 0) continue;
    const k = (j * w + i) * 4, mixW = warm / (dens + warm + 0.001), mixB = Math.min(1, pnoise(u, v, px, py, seed + 7));
    for (let ch = 0; ch < 3; ch++) {
      const cool = A[ch] * (1 - mixB) + B[ch] * mixB;
      d[k + ch] = cool * (1 - mixW) + Rr[ch] * mixW;
    }
    d[k + 3] = Math.min(255, lv * pal.a);
  }
  x.putImageData(im, 0, 0); return cv;
}
const NEB = {};
// Gas / haze palettes: A,B = base hues, R = accent, a = max alpha.
const NEB_PAL = {
  space: { A: [88, 40, 190], B: [30, 110, 230], R: [210, 60, 90], a: 230 },     // violet / blue / ember
  shade: { A: [6, 22, 70], B: [8, 40, 96], R: [10, 20, 60], a: 255 },           // cloud shadows over the sea
  hive:  { A: [64, 8, 74], B: [14, 50, 44], R: [104, 16, 48], a: 255 },          // dark membrane haze in the cavern
  // ground relief maps (drawn locked to the scrolling ground): D = soft shadow blotches, L = soft highlights
  coastD: { A: [4, 24, 70], B: [6, 40, 60], R: [8, 30, 40], a: 255, seed: 11 },
  coastL: { A: [200, 235, 255], B: [255, 240, 200], R: [180, 230, 255], a: 255, seed: 12 },
  hiveD:  { A: [30, 0, 40], B: [50, 0, 30], R: [20, 0, 30], a: 255, seed: 21 },
  hiveL:  { A: [170, 80, 100], B: [120, 100, 70], R: [180, 70, 90], a: 255, seed: 22 },
  steelD: { A: [10, 14, 30], B: [16, 20, 40], R: [8, 10, 24], a: 255, seed: 31 },
  steelL: { A: [150, 190, 255], B: [190, 210, 255], R: [170, 200, 240], a: 255, seed: 32 }
};
function nebula(side, kind) {
  const k = kind + (side ? 's' : 't');
  if (!NEB[k]) NEB[k] = side ? makeNebula(512, 240, 2026, NEB_PAL[kind]) : makeNebula(240, 512, 2026, NEB_PAL[kind]);
  return NEB[k];
}
// Draw a haze layer scrolling at `par` of the ground speed. TOP: falls downward. SIDE: drifts left.
// comp: composite mode ('lighter' for glowing haze); alpha: layer opacity.
function drawNebula(c, scroll, par, kind = 'space', alpha = 1, comp = 'source-over') {
  const n = nebula(SIDE, kind);
  c.save(); c.globalAlpha = alpha; c.globalCompositeOperation = comp;
  if (SIDE) { let x = -((((scroll * par) % 512) + 512) % 512); for (; x < SW; x += 512) c.drawImage(n, Math.round(x), 0); } // scroll can be negative (flying west in the landing scenes)
  else { let y = (scroll * par) % 512 - 512; for (; y < H; y += 512) c.drawImage(n, 0, Math.round(y)); }
  c.restore();
}

// Ground relief: shadow + highlight blotches locked to the scrolling ground (breaks up the tile repetition).
function drawRelief(c, scroll, stage) {
  if (stage === 0) return; // the coast uses tile-locked sea / land relief instead (see REL)
  const k = ['coast', 'hive', 'steel'][stage];
  drawNebula(c, scroll, 1, k + 'D', 0.34);
  drawNebula(c, scroll, 1, k + 'L', 0.16, 'lighter');
}
// ---- coast relief: water gets depth + wave-crest contour lines, land gets soft hill shading ------
// 240x512 tileable canvases sampled per 16px ground tile, so they stay glued to the ground.
function makeRelief(kind, seed) {
  const w = 240, h = 512, px = 4, py = 9, cv = newCanvas(w, h), x = cv.getContext('2d'), im = x.createImageData(w, h), d = im.data;
  const put = (k, r, g, b, al) => { d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = al; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i * px / w, v = j * py / h, q = BAYER4[(j & 3) * 4 + (i & 3)] / 16, k = (j * w + i) * 4;
    if (kind === 'water') {
      const n = pfbm(u, v, px, py, seed), dark = Math.max(0, (0.52 - n) * 3.4), lv = Math.floor(dark * 4 + q) / 4;
      if (lv > 0) put(k, 4, 22, 76, Math.min(255, lv * 105));
      const m = pnoise(u * 3, v * 14, px * 3, py * 14, seed + 5); // wide, flat cells -> horizontal wave crests
      if (Math.abs(m - 0.55) < 0.012 && pnoise(u * 1.5, v * 4, px * 1.5, py * 4, seed + 9) > 0.5) put(k, 214, 240, 255, 96); // sparse crests
    } else {
      const n = pfbm(u, v, px, py, seed + 3);
      if (n < 0.46) { const lv = Math.floor((0.46 - n) * 3.2 * 4 + q) / 4; if (lv > 0) put(k, 10, 40, 10, Math.min(255, lv * 95)); }
      else if (n > 0.56) { const lv = Math.floor((n - 0.56) * 3.2 * 4 + q) / 4; if (lv > 0) put(k, 230, 255, 170, Math.min(255, lv * 80)); }
    }
  }
  x.putImageData(im, 0, 0); return cv;
}
const REL = {};
function reliefImg(kind) { return REL[kind] || (REL[kind] = makeRelief(kind, kind === 'water' ? 41 : 43)); }

// ---- sea & sky backdrop (side view): dithered colour ramps, prerendered once per size --------------
function rampCanvas(w, h, y0, y1, stops, cvx) {
  const x = cvx, im = x.getImageData(0, y0, w, y1 - y0), d = im.data, rgb = stops.map(hexRGB);
  for (let j = 0; j < y1 - y0; j++) {
    const t = j / (y1 - y0) * (rgb.length - 1), k = Math.min(rgb.length - 2, Math.floor(t)), f = Math.max(0, Math.min(1, (t - k - 0.65) / 0.35));
    for (let i = 0; i < w; i++) {
      const col = rgb[k + (f > BAYER4[(j & 3) * 4 + (i & 3)] / 16 ? 1 : 0)], o = (j * w + i) * 4;
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
  }
  x.putImageData(im, 0, y0);
}
const SEA_BASE = {};
function seaSkyBase(w, h, horizon) {
  const key = w + 'x' + h; if (SEA_BASE[key]) return SEA_BASE[key];
  const cv = newCanvas(w, h), x = cv.getContext('2d');
  rampCanvas(w, h, horizon, h, ['#6aa8fc', '#3468e0', '#1838b8', '#10288c'], x);                      // sea: lit haze -> deep water
  return SEA_BASE[key] = cv;
}

// ---- layered mountains (side view, coast): hazy far ridge, craggy teal rock, dappled forest -------------
// Ridges are prerendered once as 1024px-wide tileable strips; the forest hills the player flies over are
// prerendered in 256px world chunks.  Three palettes give the atmospheric perspective: blue haze -> teal rock -> green.
const FOREST = [[16, 48, 28], [28, 76, 34], [46, 108, 40], [74, 140, 48], [114, 176, 64]]; // dark -> sunlit foliage
function forestRGB(v) { return v < 0.32 ? FOREST[0] : v < 0.5 ? FOREST[1] : v < 0.68 ? FOREST[2] : v < 0.84 ? FOREST[3] : FOREST[4]; }
function ridgeProfile(w, seed) { // periodic heights 0..1 along x
  const hs = new Float32Array(w);
  for (let x = 0; x < w; x++) { const u = x / w; hs[x] = pnoise(u * 8, 0.5, 8, 1, seed) * 0.55 + pnoise(u * 24, 0.5, 24, 1, seed + 1) * 0.3 + pnoise(u * 64, 0.5, 64, 1, seed + 2) * 0.15; }
  return hs;
}
const mixRGB = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function makeStrip(kind, w, h, seed) {
  const cv = newCanvas(w, h), x = cv.getContext('2d'), im = x.createImageData(w, h), d = im.data, hs = ridgeProfile(w, seed);
  for (let i = 0; i < w; i++) {
    const ht = Math.max(4, Math.min(h, Math.round(h * (0.1 + 1.35 * (hs[i] - 0.22))))), slope = hs[(i + 1) % w] - hs[(i + w - 1) % w];
    for (let j = 0; j < ht; j++) {
      const y = h - ht + j, t = j / ht, q = BAYER4[(y & 3) * 4 + (i & 3)] / 16 - 0.5;
      let c;
      if (kind === 'far') { // misty blue ridge with faint vertical gullies, lighter toward the horizon
        c = mixRGB([78, 108, 152], [138, 166, 204], t * 0.9);
        if (pnoise(i / 3, y / h * 4, w / 3, 4, seed + 9) < 0.36) c = mixRGB(c, [60, 86, 128], 0.35);
        if (j < 1) c = [150, 176, 210];
      } else if (kind === 'rock') { // craggy teal rock: tall streaks, lit faces, haze at the foot
        const n = pnoise(i / 2, y / h * 5, w / 2, 5, seed + 3) + q * 0.18;
        c = n < 0.38 ? [24, 50, 66] : n < 0.62 ? [42, 82, 96] : [68, 114, 120];
        if (slope > 0.004) c = mixRGB(c, [120, 168, 150], 0.22);
        c = mixRGB(c, [100, 140, 172], Math.pow(t, 2) * 0.4);
        if (j < 2) c = mixRGB(c, [110, 160, 140], 0.5);
      } else { // forested hills: dappled foliage, sunlit on the crowns
        const n = pnoise(i / 3, y / 3, w / 3, Math.ceil(h / 3), seed + 5) + (1 - t) * 0.22 + (slope > 0 ? 0.07 : -0.05) + q * 0.16;
        c = forestRGB(n);
        c = mixRGB(c, [90, 130, 150], Math.pow(t, 3) * 0.25);
      }
      const o = (y * w + i) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0); return cv;
}
const STRIPS = {};
const STRIP_DEF = { far: [64, 7001], rock: [46, 7002], forest: [26, 7003] };
function stripImg(kind) { return STRIPS[kind] || (STRIPS[kind] = makeStrip(kind, 1024, STRIP_DEF[kind][0], STRIP_DEF[kind][1])); }
// Draw a tileable ridge strip whose foot sits on `horizon`; `off` = scroll distance already scaled by the layer's parallax.
function drawRidge(c, kind, off, horizon) {
  const img = stripImg(kind); let x = -(((off % 1024) + 1024) % 1024);
  for (; x < SW; x += 1024) c.drawImage(img, Math.round(x), horizon - img.height);
}
// Foreground forest hills (the terrain the player flies over): 256px world chunks, drawn bottom-aligned.
const HILL_H = 48, HILL_CACHE = new Map();
function hillChunk(k, floorH, seed) {
  const key = seed + ':' + k; let cv = HILL_CACHE.get(key); if (cv) return cv;
  cv = newCanvas(256, HILL_H); const x = cv.getContext('2d'), im = x.createImageData(256, HILL_H), d = im.data;
  for (let i = 0; i < 256; i++) {
    const wx = k * 256 + i, h = floorH(wx); if (h <= 12) continue;
    const ht = Math.min(HILL_H, h), slope = floorH(wx + 2) - floorH(wx - 2);
    for (let j = 0; j < ht; j++) {
      const y = HILL_H - ht + j, t = j / ht, q = BAYER4[(y & 3) * 4 + (i & 3)] / 16 - 0.5;
      const n = vnoise(wx / 3, y / 3, seed) * 0.85 + vnoise(wx / 1.4, y / 1.4, seed + 3) * 0.15 + (1 - t) * 0.2 + (slope < 0 ? 0.08 : -0.06) + q * 0.16;
      const c = forestRGB(n), o = (y * 256 + i) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0); HILL_CACHE.set(key, cv); return cv;
}
function drawHills(c, sc, floorH, seed) {
  for (let k = Math.floor(sc / 256); k * 256 < sc + SW; k++) c.drawImage(hillChunk(k, floorH, seed), Math.round(k * 256 - sc), SH - HILL_H);
}

// Side-view terrain column: colour ramp by depth from the surface, with a dithered row at each band edge.
// edge = y of the surface, len = column height, up = true when the surface is the column's bottom (ceilings).
function shadeColumn(c, sx, edge, len, ramp, up, step = 6) {
  if (len <= 0) return;
  const dir = up ? -1 : 1, odd = (sx >> 1) & 1;
  for (let k = 0, d0 = 0; d0 < len; k++, d0 += step) {
    const d1 = Math.min(len, d0 + step), col = ramp[Math.min(k, ramp.length - 1)];
    c.fillStyle = col;
    if (up) c.fillRect(sx, edge - d1, 2, d1 - d0); else c.fillRect(sx, edge + d0, 2, d1 - d0);
    if (k > 0 && odd) { c.fillStyle = ramp[Math.min(k - 1, ramp.length - 1)]; c.fillRect(sx, up ? edge - d0 - 1 : edge + d0, 1, 1); } // checker dither on the band edge
  }
}

// Three parallax star layers: dim dust, mid stars, bright twinkling stars with a cross flare.
const STAR_COL = [['#2c3050', '#38406c'], ['#7c88b8', '#a0b0e0'], ['#fcfcfc', '#bce0ff']];
function drawStars(c, stars, t) {
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i], x = s.x | 0, y = s.y | 0, tw = ((t >> 3) + i) % 7 === 0 ? 1 : 0;
    c.fillStyle = STAR_COL[s.l][tw]; c.fillRect(x, y, 1, 1);
    if (s.l === 2) {
      if (i % 5 === 0) { c.fillStyle = '#7ca0e8'; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); c.fillStyle = '#fcfcfc'; c.fillRect(x, y, 1, 1); }
      if (i % 11 === 0) drawGlow(c, x, y, 6, '#6890ff', 0.5);
    }
  }
}

// Gas-giant planet with terminator shading, banding and an atmospheric rim.
function drawPlanet(c, cx, cy, r) {
  pcircle(c, cx, cy, r + 2, '#1c2a78');
  drawGlow(c, cx, cy, r * 1.5, '#3068f0', 0.35);
  pcircle(c, cx, cy, r, '#0a1050');
  pcircle(c, cx - 2, cy - 2, r - 3, '#1840b8');
  pcircle(c, cx - 5, cy - 5, Math.round(r * 0.72), '#2c70f0');
  pcircle(c, cx - 9, cy - 9, Math.round(r * 0.34), '#68b8ff');
  c.save(); c.beginPath(); c.arc(cx, cy, r - 1, 0, Math.PI * 2); c.clip();
  c.fillStyle = 'rgba(8,10,40,0.5)'; for (let k = -3; k <= 3; k += 2) c.fillRect(cx - r, cy + k * (r / 5), r * 2, 2);
  c.fillStyle = 'rgba(0,0,20,0.55)'; c.beginPath(); c.arc(cx + r * 0.55, cy + r * 0.45, r * 1.05, 0, Math.PI * 2); c.fill(); // night side
  c.restore();
}

// ---- explosions ---------------------------------------------------------------
// Each boom() spawns a few blobs; every blob ages through white -> yellow -> orange -> red -> smoke.
function makeBlobs(size) {
  const n = Math.min(10, 3 + (size / 3 | 0)), out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = i === 0 ? 0 : Math.random() * size * 0.85;
    out.push({ ox: Math.cos(a) * d, oy: Math.sin(a) * d, r: size * (i === 0 ? 0.85 : 0.35 + Math.random() * 0.4), dl: i === 0 ? 0 : Math.random() * 0.35 });
  }
  return out;
}
const EX_RAMP = [ // [maxAge, outer, mid, core]
  [0.14, '#fff4c8', '#ffffff', '#ffffff'], [0.34, '#fcd800', '#fff0a0', '#ffffff'], [0.58, '#fc7418', '#fcc030', '#fff0a0'],
  [0.8, '#a81c00', '#e0481c', '#fc9838'], [1.01, '#2c2830', '#3c3840', '#58545c']
];
function drawBoom(c, f) {
  const p = f.t / f.dur, big = f.size >= 14;
  if (p < 0.6) drawGlow(c, f.x, f.y, f.size * (2.4 + p), '#ff8a30', (1 - p / 0.6) * 0.9);
  if (big && p < 0.55) { c.save(); c.globalAlpha = 0.7 * (1 - p / 0.55); pring(c, f.x, f.y, f.size * (0.6 + 2.6 * p), '#ffe8b0'); c.restore(); }
  for (const b of f.bl) {
    const q = (p - b.dl) / (1 - b.dl); if (q < 0 || q >= 1) continue;
    const r = Math.max(1, b.r * (0.35 + 0.65 * Math.sqrt(q))), smoke = q > 0.8;
    const e = EX_RAMP.find(s => q < s[0]), x = f.x + b.ox, y = f.y + b.oy - (smoke ? (q - 0.8) * f.size * 1.2 : 0);
    if (smoke) { c.save(); c.globalAlpha = 1 - (q - 0.8) / 0.2; }
    pcircle(c, x, y, r, e[1]);
    if (r > 3) { pcircle(c, x - r * 0.12, y - r * 0.18, r * 0.66, e[2]); pcircle(c, x - r * 0.24, y - r * 0.3, r * 0.3, e[3]); }
    if (smoke) c.restore();
  }
}
