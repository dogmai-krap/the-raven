'use strict';
// ---------------------------------------------------------------------------
// Low-level 8-bit graphics helpers: palette, ASCII sprites, pixel primitives,
// bitmap font. Logical screen is 240x320 (portrait, phone friendly).
// ---------------------------------------------------------------------------
const W = 240, H = 320, TS = 16;
// View mode. The simulation always runs in portrait coordinates (W x H, forward = -y).
// SIDE view draws that world rotated 90 degrees onto a 320x240 screen (forward = right).
let SIDE = false, SW = W, SH = H;
// Graphics quality (keys 1/2/3): 1 = 8-bit pixels, 2 = 16-bit (smooth curves, banded
// shading, drop shadows), 3 = 32-bit (smooth lighting + specular, 3D player jet, glow).
// RES = backing-store pixels per logical pixel (the canvas is drawn at logical 240x320
// coordinates through a scale transform, so pixel art stays crisp and HD art stays sharp).
let GFX = 1, RES = 2;
let EK = 1; // art softness while building enemy art (<1 = thinner outlines, flatter lighting, dimmer glints/glow)
const ESCALE = 1.5; // enemy / tank size multiplier (art and hitboxes)
// Draw fn() in screen-aligned local coordinates centred on sim point (x, y).
// Inside the rotated world transform this undoes the rotation, so sprites/text stay upright.
function upright(c, x, y, fn) {
  c.save(); c.translate(Math.round(x), Math.round(y));
  if (SIDE) c.rotate(-Math.PI / 2);
  fn(); c.restore();
}

const PAL = {
  K: '#000000', W: '#fcfcfc', w: '#bcbcbc', g: '#7c7c7c', d: '#404040', k: '#202020',
  R: '#d82800', r: '#fc7460', O: '#fc9838', Y: '#fcd800', y: '#fce4a0',
  G: '#00a800', L: '#58d854', T: '#005800', B: '#0058f8', b: '#3cbcfc', C: '#00e8d8',
  D: '#0000a8', P: '#b800bc', p: '#f878f8', N: '#881400', n: '#ac7c00', M: '#580058'
};

// ---- eye-comfort palette -------------------------------------------------------
// The art is authored with bright NES-style colours. Every fillStyle colour is
// remapped by softColor(): saturation cut to ~55%, lightness squeezed into a
// narrow mid band (no pure white, no pure black: low contrast), and a slight warm
// tint (less blue light). Results are cached. Set COMFORT = false for the raw colours.
const COMFORT = false; // vivid, high-contrast colours (the muted 'comfort' remap looked hazy)
const SOFT_CACHE = new Map();
function softColor(v) {
  let out = SOFT_CACHE.get(v);
  if (out) return out;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
  if (!m) { SOFT_CACHE.set(v, v); return v; }
  let h = m[1]; if (h.length === 3) h = h.replace(/./g, ch => ch + ch);
  if (h === '000000') { SOFT_CACHE.set(v, '#000000'); return '#000000'; } // true black stays (0,0,0), not lifted to grey
  let r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let L = (mx + mn) / 2, S = 0, Hh = 0;
  if (mx !== mn) {
    const d = mx - mn; S = L > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    Hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; Hh /= 6;
  }
  S *= 0.55; L = 0.14 + L * 0.58;
  const q = L < 0.5 ? L * (1 + S) : L + S - L * S, p = 2 * L - q;
  const ch = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  const to = (x, tint) => Math.max(0, Math.min(255, Math.round(x * 255 + tint))).toString(16).padStart(2, '0');
  out = '#' + to(ch(Hh + 1 / 3), 8 * L) + to(ch(Hh), 2 * L) + to(ch(Hh - 1 / 3), -10 * L); // warm tint grows with lightness
  SOFT_CACHE.set(v, out); return out;
}
if (COMFORT) (function installSoftPalette() {
  const proto = CanvasRenderingContext2D.prototype, d = Object.getOwnPropertyDescriptor(proto, 'fillStyle');
  Object.defineProperty(proto, 'fillStyle', {
    configurable: true, get() { return d.get.call(this); },
    set(v) { d.set.call(this, typeof v === 'string' ? softColor(v) : v); }
  });
})();

// older browsers (Safari < 16, Firefox < 112) lack roundRect: plain rounded-rect fallback
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
  r = Math.max(0, Math.min(+r || 0, w / 2, h / 2));
  this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
  this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};
function newCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

function makeImg(rows, swap) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const c = newCanvas(w, h), x = c.getContext('2d');
  for (let j = 0; j < h; j++) for (let i = 0; i < rows[j].length; i++) {
    let ch = rows[j][i];
    if (ch === '.') continue;
    if (swap && swap[ch]) ch = swap[ch];
    x.fillStyle = PAL[ch] || ch; x.fillRect(i, j, 1, 1);
  }
  return c;
}

function whiteImg(img) {
  const c = newCanvas(img.width, img.height), x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  return c;
}

function tintImg(img, col) {
  const c = newCanvas(img.width, img.height), x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  return c;
}
// ---- 16-bit look ---------------------------------------------------------------
// shade16(): bevel shading (light from the top-left: lit edges brighter, shadow edges
// darker, a soft top-to-bottom gradient) and a 1px coloured dark outline around the
// silhouette, so the 8-bit ASCII art reads like SNES/Mega Drive sprites.
// opts.shade=false keeps the colours and only adds the outline (bullets, hand-shaded art).
function shade16(src, opts = {}) {
  const w = src.width + 2, h = src.height + 2, c = newCanvas(w, h), x = c.getContext('2d');
  x.drawImage(src, 1, 1);
  const im = x.getImageData(0, 0, w, h), d = im.data, a0 = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) a0[i] = d[i * 4 + 3] > 0 ? 1 : 0;
  const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && a0[j * w + i];
  // depth = distance to the silhouette edge (capped); its slope gives a surface normal,
  // lit from the top-left and quantized to 5 steps so it stays crisp pixel art.
  const dep = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!a0[j * w + i]) continue;
    let r = 1; while (r < 4 && on(i - r, j) && on(i + r, j) && on(i, j - r) && on(i, j + r) && on(i - r, j - r) && on(i + r, j + r) && on(i - r, j + r) && on(i + r, j - r)) r++;
    dep[j * w + i] = r;
  }
  const dv = (i, j) => (i >= 0 && j >= 0 && i < w && j < h) ? dep[j * w + i] : 0;
  const LIGHT = [222, 214, 198]; // highlight target stays inside the comfort palette band
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 4;
    if (a0[j * w + i]) {
      if (opts.shade === false) continue;
      const dot = (dv(i + 1, j) - dv(i - 1, j)) + (dv(i, j + 1) - dv(i, j - 1));
      const step = dot >= 2 ? 2 : dot > 0 ? 1 : dot <= -2 ? -2 : dot < 0 ? -1 : 0;
      const grad = 1.05 - 0.12 * (j / h);
      for (let q = 0; q < 3; q++) {
        let v = d[k + q] * grad;
        if (step > 0) v = v + (LIGHT[q] - v) * (step === 2 ? 0.36 : 0.17);
        else if (step < 0) v *= step === -2 ? 0.58 : 0.78;
        d[k + q] = Math.max(0, Math.min(255, v));
      }
    } else { // outline pixel: darkened colour of the neighbouring body
      let n = -1;
      for (const [di, dj] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (on(i + di, j + dj)) { n = ((j + dj) * w + i + di) * 4; break; }
      if (n < 0) continue;
      d[k] = 20 + d[n] * 0.22; d[k + 1] = 16 + d[n + 1] * 0.2; d[k + 2] = 24 + d[n + 2] * 0.22; d[k + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0);
  return c;
}
function sprite(rows, swap, opts = {}) {
  const src = makeImg(rows, swap);
  const img = opts.raw ? src : shade16(src, opts);
  return { img, white: whiteImg(img), dark: tintImg(img, '#000'), w: img.width, h: img.height, src, opts };
}

// ---- HD sprites (quality 2 / 3) --------------------------------------------------------
const HDU = 4; // HD texels per logical pixel
// Scale2x / EPX: doubles pixel art while turning stair-steps into diagonals (curves).
function scale2x(src, wrap) {
  const w = src.width, h = src.height, sx = src.getContext('2d');
  const a = new Uint32Array(sx.getImageData(0, 0, w, h).data.buffer);
  const o = newCanvas(w * 2, h * 2), ox = o.getContext('2d'), im = ox.createImageData(w * 2, h * 2), b = new Uint32Array(im.data.buffer);
  const at = (i, j) => {
    if (wrap) { i = (i + w) % w; j = (j + h) % h; } else if (i < 0 || j < 0 || i >= w || j >= h) return 0;
    return a[j * w + i];
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const E = a[j * w + i], B = at(i, j - 1), D = at(i - 1, j), F = at(i + 1, j), Hh = at(i, j + 1);
    const W2 = w * 2, k = j * 2 * W2 + i * 2;
    b[k] = (D === B && B !== F && D !== Hh) ? D : E;
    b[k + 1] = (B === F && B !== D && F !== Hh) ? F : E;
    b[k + W2] = (D === Hh && D !== B && Hh !== F) ? D : E;
    b[k + W2 + 1] = (Hh === F && D !== Hh && B !== F) ? F : E;
  }
  ox.putImageData(im, 0, 0); return o;
}
const clamp8 = v => v < 0 ? 0 : v > 236 ? 236 : v; // highlights stay inside the comfort band
// Build the HD look of a pixel-art canvas. q=2: rounded silhouette, banded (cel) shading,
// thin dark rim. q=3: same silhouette with continuous Lambert + specular + rim light and a
// luminance bump map so painted panels read as relief.
function buildHD(srcCanvas, q) {
  const pad = newCanvas(srcCanvas.width + 2, srcCanvas.height + 2);
  pad.getContext('2d').drawImage(srcCanvas, 1, 1);
  const up = scale2x(scale2x(pad)), w = up.width, h = up.height, ux = up.getContext('2d');
  const id = ux.getImageData(0, 0, w, h), d = id.data, n = w * h;
  // 1) smooth silhouette: 5x5 box coverage -> anti-aliased alpha
  const m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = d[i * 4 + 3] > 0 ? 1 : 0;
  const tmp = new Float32Array(n), cov = new Float32Array(n), R = 2;
  for (let j = 0; j < h; j++) { let acc = 0; for (let i = -R; i < w + R; i++) { if (i + R < w) acc += m[j * w + i + R]; if (i - R - 1 >= 0) acc -= m[j * w + i - R - 1]; if (i >= 0 && i < w) tmp[j * w + i] = acc; } }
  for (let i = 0; i < w; i++) { let acc = 0; for (let j = -R; j < h + R; j++) { if (j + R < h) acc += tmp[(j + R) * w + i]; if (j - R - 1 >= 0) acc -= tmp[(j - R - 1) * w + i]; if (j >= 0 && j < h) cov[j * w + i] = acc / 25; } }
  const al = new Float32Array(n);
  for (let i = 0; i < n; i++) al[i] = Math.max(0, Math.min(1, (cov[i] - 0.5) * 2.6 + 0.5));
  // colours for texels the smoothing switched on: nearest opaque neighbour
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i; if (!al[k] || m[k]) continue;
    let best = -1;
    for (let r = 1; r <= 3 && best < 0; r++) for (let dj = -r; dj <= r && best < 0; dj++) for (let di = -r; di <= r; di++) {
      const x = i + di, y = j + dj; if (x >= 0 && y >= 0 && x < w && y < h && m[y * w + x]) { best = y * w + x; break; }
    }
    if (best >= 0) { d[k * 4] = d[best * 4]; d[k * 4 + 1] = d[best * 4 + 1]; d[k * 4 + 2] = d[best * 4 + 2]; } else al[k] = 0;
  }
  // 2) chamfer distance to the edge -> dome height (+ luminance bump)
  const inside = i => al[i] >= 0.5, dist = new Float32Array(n), BIG = 1e4;
  for (let i = 0; i < n; i++) dist[i] = inside(i) ? BIG : 0;
  const dv = (i, j) => (i < 0 || j < 0 || i >= w || j >= h) ? 0 : dist[j * w + i];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (!dist[k]) continue; dist[k] = Math.min(dist[k], dv(i - 1, j) + 1, dv(i, j - 1) + 1, dv(i - 1, j - 1) + 1.414, dv(i + 1, j - 1) + 1.414); }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; if (!dist[k]) continue; dist[k] = Math.min(dist[k], dv(i + 1, j) + 1, dv(i, j + 1) + 1, dv(i + 1, j + 1) + 1.414, dv(i - 1, j + 1) + 1.414); }
  const RD = q === 2 ? 5 : 11, hgt = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const t = Math.min(dist[k], RD) / RD, lum = (d[k * 4] * 0.3 + d[k * 4 + 1] * 0.59 + d[k * 4 + 2] * 0.11) / 255;
    hgt[k] = Math.sqrt(1 - (1 - t) * (1 - t)) * RD * 0.9 + (dist[k] > 0 && q === 2 ? lum * 1.2 : 0); // no bump in 32-bit: it read as noise
  }
  const hv = (i, j) => hgt[Math.max(0, Math.min(h - 1, j)) * w + Math.max(0, Math.min(w - 1, i))];
  const L = [-0.5, -0.6, 0.62], ll = Math.hypot(...L); L[0] /= ll; L[1] /= ll; L[2] /= ll;
  const Hh = [L[0], L[1], L[2] + 1], hl = Math.hypot(...Hh); Hh[0] /= hl; Hh[1] /= hl; Hh[2] /= hl;
  const out = newCanvas(w, h), ox = out.getContext('2d'), oi = ox.createImageData(w, h), o = oi.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i; if (al[k] <= 0) continue;
    let nx = -(hv(i + 1, j) - hv(i - 1, j)) / 2, ny = -(hv(i, j + 1) - hv(i, j - 1)) / 2, nz = 1;
    const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const dif = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    let r = d[k * 4], g = d[k * 4 + 1], b = d[k * 4 + 2];
    if (q === 2) {
      let s = Math.round((0.42 + 1.0 * dif) * 4) / 4;
      if (dif > 0.95) s += 0.15;
      if (dist[k] <= 2) s = 0.4; // thin dark rim: crisp 16-bit outline, but curved
      r *= s; g *= s; b *= s;
    } else {
      const spec = Math.pow(Math.max(0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2]), 24) * 150;
      const rim = Math.pow(1 - nz, 2) * 0.45, ao = 0.8 + 0.2 * Math.min(1, dist[k] / RD);
      const s = (0.22 + 1.05 * dif) * ao * (dist[k] <= 1.5 ? 0.55 : 1);
      r = r * s + spec + rim * 70; g = g * s + spec + rim * 86; b = b * s + spec * 0.9 + rim * 110;
    }
    o[k * 4] = clamp8(r); o[k * 4 + 1] = clamp8(g); o[k * 4 + 2] = clamp8(b); o[k * 4 + 3] = Math.round(al[k] * 255);
  }
  ox.putImageData(oi, 0, 0);
  return out;
}
function softShadow(img) { // dark silhouette, blurred by stacking offset copies
  const c = newCanvas(img.width + 8, img.height + 8), x = c.getContext('2d'), dk = tintImg(img, '#0c0a14');
  x.globalAlpha = 1 / 6;
  for (const [dx, dy] of [[2, 4], [6, 4], [4, 2], [4, 6], [4, 4], [4, 4]]) x.drawImage(dk, dx, dy);
  return c;
}
function hdOf(s) {
  const key = 'hd' + GFX;
  if (!s[key]) {
    if (s.art && typeof ART !== 'undefined') { // hand-built vector art (hd.js)
      const a = ART[s.art[0]](s.art[1]);
      s[key] = { img: a.img, white: whiteImg(a.img), dark: tintImg(a.img, '#000'), shadow: softShadow(a.img), w: a.w, h: a.h };
    } else {
      const img = buildHD(s.src, GFX);
      s[key] = { img, white: whiteImg(img), dark: tintImg(img, '#000'), shadow: softShadow(img), w: s.src.width + 2, h: s.src.height + 2 };
    }
  }
  return s[key];
}
// draw variant ('img' | 'white' | 'dark' | 'shadow') of sprite s centred at (x, y), any quality
function blit(c, s, kind, x, y, flip) {
  if (GFX === 1) {
    if (kind === 'shadow') return;
    const img = s[kind], dx = Math.round(x - s.w / 2), dy = Math.round(y - s.h / 2);
    if (flip) { c.save(); c.translate(dx + s.w, dy); c.scale(-1, 1); c.drawImage(img, 0, 0); c.restore(); }
    else c.drawImage(img, dx, dy);
    return;
  }
  const hd = hdOf(s), img = hd[kind];
  const w = kind === 'shadow' ? hd.w + 2 : hd.w, h = kind === 'shadow' ? hd.h + 2 : hd.h;
  c.imageSmoothingEnabled = true;
  if (flip) { c.save(); c.translate(x, y); c.scale(-1, 1); c.drawImage(img, -w / 2, -h / 2, w, h); c.restore(); }
  else c.drawImage(img, x - w / 2, y - h / 2, w, h);
  c.imageSmoothingEnabled = false;
}
// top-left anchored icon (HUD)
function blitTL(c, s, x, y, scale = 1) { blit(c, s, 'img', x + s.w * scale / 2, y + s.h * scale / 2); }
// HD tiles (fallback for tiles without HD art): Scale2x x2 with wrap-around
const TILE_HD = new WeakMap();
function hdTile(t) {
  let e = TILE_HD.get(t); if (!e) TILE_HD.set(t, e = {});
  if (e[GFX]) return e[GFX];
  const up = scale2x(scale2x(t, true), true);
  return (e[GFX] = up);
}
// additive glow halo (quality 3): cached radial gradient per colour/radius
const GLOW = new Map();
function glow(c, x, y, r, col, a = 0.5) {
  const key = col + r; let g = GLOW.get(key);
  if (!g) {
    const R = Math.ceil(r * HDU); g = newCanvas(R * 2, R * 2); const gx = g.getContext('2d'), gr = gx.createRadialGradient(R, R, 0, R, R, R);
    const sc = softColor(col); gr.addColorStop(0, sc); gr.addColorStop(0.35, sc + '88'); gr.addColorStop(1, sc + '00');
    gx.fillStyle = gr; gx.fillRect(0, 0, R * 2, R * 2); GLOW.set(key, g);
  }
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * EK; c.imageSmoothingEnabled = true;
  c.drawImage(g, x - r, y - r, r * 2, r * 2); c.restore();
}
// shade a #rrggbb colour by factor f (>1 lighter towards white)
function shadeHex(col, f) {
  const m = /^#([0-9a-f]{6})$/i.exec(col); if (!m) return col;
  const v = parseInt(m[1], 16), ch = [v >> 16, (v >> 8) & 255, v & 255].map(x => Math.round(f > 1 ? x + (255 - x) * (f - 1) : x * f));
  return '#' + ch.map(x => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join('');
}
// mirror a left half (nose-up art is symmetric): 'abc' -> 'abccba'
const mirrorRows = rows => rows.map(r => r + [...r].reverse().join(''));

// 16-bit player palette: outline, 5-step metal ramp, red trim, canopy glass, engine
const PLAYER16 = {
  o: '#1a1c2c', 1: '#333c57', 2: '#566c86', 3: '#8b9bb4', 4: '#c0cbdc', 5: '#f4f4f4',
  a: '#5d1820', e: '#b13e53', f: '#ef7d57',
  c: '#29366f', v: '#3b5dc9', u: '#41a6f6', x: '#c8f4ff', n: '#202024', m: '#5a5a62'
};

// draw sprite centred at x,y
function drawSpr(c, s, x, y, flash, flip) { blit(c, s, flash ? 'white' : 'img', x, y, flip); }

function pcircle(c, cx, cy, r, col) {
  if (GFX > 1) {
    if (r <= 0) return;
    c.beginPath(); c.arc(cx, cy, r + 0.5, 0, Math.PI * 2);
    if (GFX === 3 && r >= 2.5 && /^#[0-9a-f]{6}$/i.test(col)) { // shaded sphere
      const g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r + 0.5);
      g.addColorStop(0, softColor(shadeHex(col, 1.35))); g.addColorStop(0.55, softColor(col)); g.addColorStop(1, softColor(shadeHex(col, 0.6)));
      c.fillStyle = g;
    } else c.fillStyle = col;
    c.fill(); return;
  }
  c.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy); r = Math.max(0, Math.round(r));
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    c.fillRect(cx - dx, cy + dy, dx * 2 + 1, 1);
  }
}

function pring(c, cx, cy, r, col) {
  if (GFX > 1) { if (r <= 0) return; c.strokeStyle = softColor(col); c.lineWidth = GFX === 3 ? 1.4 : 1; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke(); return; }
  c.fillStyle = col; const n = Math.max(8, Math.round(r * 6));
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    c.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
  }
}

function pline(c, x0, y0, x1, y1, col, th = 1) {
  if (GFX > 1) { c.strokeStyle = softColor(col); c.lineWidth = th; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); return; }
  c.fillStyle = col;
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const o = th >> 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    c.fillRect(Math.round(x0 + (x1 - x0) * t) - o, Math.round(y0 + (y1 - y0) * t) - o, th, th);
  }
}

// ---- 5x5 bitmap font -------------------------------------------------------
const FONT = {
  A: [14, 17, 31, 17, 17], B: [30, 17, 30, 17, 30], C: [15, 16, 16, 16, 15], D: [30, 17, 17, 17, 30],
  E: [31, 16, 30, 16, 31], F: [31, 16, 30, 16, 16], G: [15, 16, 19, 17, 15], H: [17, 17, 31, 17, 17],
  I: [31, 4, 4, 4, 31], J: [7, 2, 2, 18, 12], K: [17, 18, 28, 18, 17], L: [16, 16, 16, 16, 31],
  M: [17, 27, 21, 17, 17], N: [17, 25, 21, 19, 17], O: [14, 17, 17, 17, 14], P: [30, 17, 30, 16, 16],
  Q: [14, 17, 21, 18, 13], R: [30, 17, 30, 18, 17], S: [15, 16, 14, 1, 30], T: [31, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 14], V: [17, 17, 17, 10, 4], W: [17, 17, 21, 27, 17], X: [17, 10, 4, 10, 17],
  Y: [17, 10, 4, 4, 4], Z: [31, 2, 4, 8, 31],
  0: [14, 19, 21, 25, 14], 1: [4, 12, 4, 4, 14], 2: [30, 1, 14, 16, 31], 3: [30, 1, 14, 1, 30],
  4: [18, 18, 31, 2, 2], 5: [31, 16, 30, 1, 30], 6: [14, 16, 30, 17, 14], 7: [31, 2, 4, 8, 8],
  8: [14, 17, 14, 17, 14], 9: [14, 17, 15, 1, 14],
  '-': [0, 0, 14, 0, 0], '.': [0, 0, 0, 0, 4], ':': [0, 4, 0, 4, 0], '!': [4, 4, 4, 0, 4],
  '?': [14, 17, 6, 0, 4], '/': [1, 2, 4, 8, 16], '$': [15, 20, 14, 5, 30], '+': [0, 4, 14, 4, 0],
  '>': [8, 4, 2, 4, 8], '<': [2, 4, 8, 4, 2], "'": [4, 4, 0, 0, 0], ',': [0, 0, 0, 4, 8],
  '(': [2, 4, 4, 4, 2], ')': [8, 4, 4, 4, 8], '=': [0, 31, 0, 31, 0], '%': [25, 26, 4, 11, 19],
  '*': [21, 14, 4, 14, 21], '#': [10, 31, 10, 31, 10], '@': [14, 17, 23, 21, 14]
};

// col may be a colour string or function(row 0..4) -> colour
function text(c, str, x, y, col, scale = 1, align = 'left') {
  str = String(str).toUpperCase();
  const cw = 6 * scale;
  if (align === 'center') x -= (str.length * cw - scale) / 2;
  else if (align === 'right') x -= str.length * cw - scale;
  x = Math.round(x); y = Math.round(y);
  const fn = typeof col === 'function';
  if (!fn) c.fillStyle = col;
  for (let i = 0; i < str.length; i++) {
    const g = FONT[str[i]]; if (!g) continue;
    for (let r = 0; r < 5; r++) {
      if (fn) c.fillStyle = col(r);
      const bits = g[r];
      for (let k = 0; k < 5; k++) if (bits & (16 >> k)) c.fillRect(x + i * cw + k * scale, y + r * scale, scale, scale);
    }
  }
}

function textS(c, str, x, y, col, scale = 1, align = 'left') {
  text(c, str, x + scale, y + scale, '#000', scale, align);
  text(c, str, x, y, col, scale, align);
}

// Amiga-style copper bars
const COPPER = [
  ['#400000', '#881400', '#d82800', '#fc9838', '#fcd800', '#fce4a0', '#fcfcfc'],
  ['#000020', '#0000a8', '#0058f8', '#3cbcfc', '#00e8d8', '#b8f8f8', '#fcfcfc'],
  ['#001800', '#005800', '#00a800', '#58d854', '#b8f8b8', '#e0ffe0', '#fcfcfc'],
  ['#200020', '#580058', '#b800bc', '#f878f8', '#f8b8f8', '#fce4fc', '#fcfcfc']
];
function drawCopper(c, t, y0, span, n = 4) {
  for (let k = 0; k < n; k++) {
    const cy = Math.round(y0 + span / 2 + Math.sin(t * 0.03 + k * 0.9) * span / 2);
    const ramp = COPPER[k % COPPER.length];
    for (let i = -6; i <= 6; i++) {
      c.fillStyle = ramp[6 - Math.abs(i)]; c.fillRect(0, cy + i, W, 1);
    }
  }
}

// ---- Sprites ---------------------------------------------------------------
const SPR = {};
function buildSprites() {
  SPR.player = sprite(mirrorRows([
    '...........o',
    '..........o5',
    '..........o4',
    '..........o4',
    '.........o3x',
    '.........o2u',
    '.........ovu',
    '.........ocv',
    '.........o2c',
    '........o234',
    '.......oe234',
    '.....oofe234',
    '...oo45fe234',
    '.oo3444ea234',
    'o3333331a234',
    'o2222221a234',
    '.ooooooo1234',
    '........o234',
    '......oo2234',
    '....oo32211n',
    '....o2211onm',
    '.....ooo.oo.'
  ]), PLAYER16, { raw: true });
  const dartRows = [
    '..g......g..',
    '.gwg....gwg.',
    '.gwg.RR.gwg.',
    'gwwgRrrRgwwg',
    'gwwwRrrRwwwg',
    '.gwwwRRwwwg.',
    '..gwwYYwwg..',
    '...gwYYwg...',
    '....gwwg....',
    '.....gg.....'
  ];
  SPR.dart = [sprite(dartRows), sprite(dartRows, { w: 'p', g: 'P', R: 'L', r: 'G' }), sprite(dartRows, { w: 'b', g: 'B', R: 'Y', r: 'y' })];
  const saucerRows = [
    '....gggg....',
    '..gwbbbbwg..',
    '.gwwbCCbwwg.',
    'gRwwwwwwwwRg',
    'gwYwYwwYwYwg',
    '.gggwwwwggg.',
    '...gggggg...'
  ];
  SPR.saucer = [sprite(saucerRows), sprite(saucerRows, { w: 'p', g: 'P', b: 'L', C: 'Y' }), sprite(saucerRows, { b: 'R', C: 'O' })];
  const gunRows = [
    '.........gwwwwg.........',
    '........gwwbbwwg........',
    '...gg...gwbCCbwg...gg...',
    '..gwwg..gwbbbbwg..gwwg..',
    '.gwwwwggwwwwwwwwggwwwwg.',
    'gwwRRwwwwwgddgwwwwwRRwwg',
    'gwRrrRwwwgdKKdgwwwRrrRwg',
    'gwwRRwwwwgdKKdgwwwwRRwwg',
    '.gwwwwwwwwgddgwwwwwwwwg.',
    '..ggwwwwwwwwwwwwwwwwgg..',
    '....gggwwwwwwwwwwggg....',
    '......gwwg....gwwg......',
    '......gdOg....gOdg......',
    '.......gg......gg.......'
  ].reverse();
  SPR.gunship = [sprite(gunRows), sprite(gunRows, { w: 'p', g: 'M', b: 'L', C: 'Y', R: 'G', r: 'L' }), sprite(gunRows, { w: 'b', g: 'D', R: 'O', r: 'Y' })];
  SPR.carrier = sprite([
    '....gggggggggggg....',
    '...gwwwwwwwwwwwwg...',
    '..gwOOOOwwwwOOOOwg..',
    '.gwwOYYOwwwwOYYOwwg.',
    'gwwwOOOOwbbwOOOOwwwg',
    'gwwwwwwwwbbwwwwwwwwg',
    '.gggwwwwwwwwwwwwggg.',
    '....ggwwggggwwgg....',
    '......gg....gg......'
  ]);
  SPR.spore = sprite([
    '....pPPp....',
    '..pPPppPPp..',
    '.pPpLLLLpPp.',
    '.PpLGGGGLpP.',
    'pPLGKKKKGLPp',
    'pPLGKYYKGLPp',
    'pPLGKYYKGLPp',
    'pPLGKKKKGLPp',
    '.PpLGGGGLpP.',
    '.pPpLLLLpPp.',
    '..pPPppPPp..',
    '....pPPp....'
  ]);
  SPR.mine = sprite([
    '....RR....',
    '...gRRg...',
    '..gwwwwg..',
    'RgwddddwgR',
    'RRwdRRdwRR',
    'RRwdRRdwRR',
    'RgwddddwgR',
    '..gwwwwg..',
    '...gRRg...',
    '....RR....'
  ]);
  SPR.sweeper = sprite([
    '...gg...........',
    '..gwwg..........',
    '.gwwwwgggggg....',
    'gwwbbwwwwwwwgg..',
    'gwbCCbwwwwwwwwgO',
    'gwwbbwwwwwwwgg..',
    '.gwwwwgggggg....',
    '..gwwg..........',
    '...gg...........'
  ]);
  SPR.ebA = sprite(['.pRp.', 'pWWWp', 'RWWWR', 'pWWWp', '.pRp.'], null, { shade: false });
  SPR.ebB = sprite(['.RpR.', 'RyWyR', 'pWWWp', 'RyWyR', '.RpR.'], null, { shade: false });
  SPR.ebBigA = sprite(['..RRR..', '.RpppR.', 'RpWWWpR', 'RpWWWpR', 'RpWWWpR', '.RpppR.', '..RRR..'], null, { shade: false });
  SPR.ebBigB = sprite(['..ppp..', '.pRRRp.', 'pRyWyRp', 'pRWWWRp', 'pRyWyRp', '.pRRRp.', '..ppp..'], null, { shade: false });
  SPR.life = sprite(['...W...', '..wbw..', '.gwbwg.', 'RgwwwgR', 'RRgwgRR', 'R..O..R']);
  SPR.bombI = sprite(['...O...', '..wWw..', '.wRRRw.', '.wRYRw.', '.wRRRw.', '..www..', '..g.g..']);
  SPR.merchant = sprite([
    '....gggggggg....',
    '...gwwwwwwwwg...',
    '..gwwwwwwwwwwg..',
    '..gwKKwwwwKKwg..',
    '..gwKCwwwwKCwg..',
    '..gwwwwddwwwwg..',
    '..gwwwwddwwwwg..',
    '..gwRRRRRRRRwg..',
    '..gwRYRYRYRYwg..',
    '...gwwwwwwwwg...',
    '....gggggggg....',
    '......gddg......',
    '...gggwwwwggg...',
    '..gwwwwwwwwwwg..',
    '.gwwbbwwwwbbwwg.',
    '.gwwwwwwwwwwwwg.'
  ]);

  // ---- side-view (profile) sprites: player faces right, enemies face left ----
  SPR.playerS = sprite([
    '.oo.....................',
    '.o5o....................',
    '.o34o...................',
    '.oe34o..........oooo....',
    '.ofe34o.......ooxuuvo...',
    'oo2fe3oooooooo5xuuvvco..',
    'nm3344444445555544443oo.',
    'nm233333333344444333334o',
    'nm1222222eeeeee2222223o.',
    'oo11111111111111111oo...',
    '..oooo2234443oooo.......',
    '......o12222o...........',
    '.......oooooo...........'
  ], PLAYER16, { raw: true });
  const dartS = [
    '.........gg.',
    '........gwg.',
    '..gggggwwwg.',
    'gwwRrrwwwwwg',
    '.gwwRRwwwwYY',
    '...gggwwwwg.',
    '........gg..'
  ];
  SPR.dartS = [sprite(dartS), sprite(dartS, { w: 'p', g: 'P', R: 'L', r: 'G' }), sprite(dartS, { w: 'b', g: 'B', R: 'Y', r: 'y' })];
  const saucerS = [
    '.....gbbg.....',
    '....gbCCbg....',
    '.gggwwwwwwggg.',
    'gRwYwwYwwYwwRg',
    '.gggggggggggg.',
    '....gg..gg....'
  ];
  SPR.saucerS = [sprite(saucerS), sprite(saucerS, { w: 'p', g: 'P', b: 'L', C: 'Y' }), sprite(saucerS, { b: 'R', C: 'O' })];
  const gunS = [
    '................gg......',
    '...............gwwg.....',
    '.......gggggggggwwwg....',
    '....ggwwwwwwwwwwwwwwggg.',
    '..ggwbCbwwwRRwwwwwwwwwOY',
    'gggwwwbbwwRrrRwwwwwwwwOY',
    '..ggwwwwwwwRRwwwwwwwwwgg',
    '....ggggwwwwwwwwwwgggg..',
    '........gddddddg........',
    '.........gKKKKg.........',
    '..........gggg..........'
  ];
  SPR.gunshipS = [sprite(gunS), sprite(gunS, { w: 'p', g: 'M', b: 'L', C: 'Y', R: 'G', r: 'L' }), sprite(gunS, { w: 'b', g: 'D', R: 'O', r: 'Y' })];
  SPR.carrierS = sprite([
    '......gggggggg......',
    '...ggwwwwwwwwwwgg...',
    '.gwwwOOOOwwwwOOOwwgg',
    'gwbbwOYYOwwwwOYYOwwg',
    'gwbbwOOOOwwwwOOOwwgg',
    '.gwwwwwwwwwwwwwwwgg.',
    '...ggwwwwwwwwwwgg...',
    '......ggddddgg......',
    '.......gddddg.......'
  ]);
}
