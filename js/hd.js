'use strict';
// ---------------------------------------------------------------------------
// HD art for graphics modes 2 (16-BIT) and 3 (32-BIT).
//   * vector-drawn aircraft / tanks with panel lines, glass, engines
//   * continuous terrain backgrounds (no 16px squares) built in cached strips
//   * side-view sky / sea / islands / walls
// Mode 2 uses the same shapes with banded (limited-shade) gradients; mode 3 uses
// smooth gradients, specular highlights, extra rivets/panel detail and glow.
// Mode 1 never touches this file's drawing paths.
// ---------------------------------------------------------------------------

// ---- colour + paint helpers ------------------------------------------------------
const D3 = () => GFX === 3;
function rgbOf(hex) { const v = parseInt(softColor(hex).slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; }
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function ramp(cols, t) { // cols: rgb arrays, t 0..1
  t = Math.max(0, Math.min(0.9999, t)) * (cols.length - 1); const i = t | 0;
  return mixc(cols[i], cols[i + 1], t - i);
}
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const band = t => GFX === 2 ? Math.round(Math.max(0, Math.min(1, t)) * 4) / 4 : t; // 16-bit: 5 shades per ramp

function gstops(g, cols) {
  const n = cols.length;
  if (GFX === 2 && n > 1) for (let i = 0; i < n; i++) { g.addColorStop(i / n, softColor(cols[i])); g.addColorStop(Math.min(1, (i + 1) / n - 0.0005), softColor(cols[i])); }
  else cols.forEach((col, i) => g.addColorStop(n === 1 ? 0 : i / (n - 1), softColor(col)));
  return g;
}
const LG = (c, x0, y0, x1, y1, cols) => gstops(c.createLinearGradient(x0, y0, x1, y1), cols);
const RG = (c, x, y, r, cols, fx = -0.35, fy = -0.4) => gstops(c.createRadialGradient(x + fx * r, y + fy * r, r * 0.05, x, y, r), cols);
const metal = (base, k = 1) => (k *= EK, [shadeHex(base, 1 + 0.32 * k), base, shadeHex(base, 1 - 0.42 * k)]);
function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
function sym(c, half) { // half: right-side points (x >= 0) from top to bottom -> mirrored closed path
  c.beginPath(); c.moveTo(half[0], half[1]);
  for (let i = 2; i < half.length; i += 2) c.lineTo(half[i], half[i + 1]);
  for (let i = half.length - 2; i >= 0; i -= 2) c.lineTo(-half[i], half[i + 1]);
  c.closePath();
}
const mirrorX = p => p.map((v, i) => i % 2 ? v : -v);
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); }
function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
function paint(c, fill, out = '#141018') {
  c.fillStyle = fill; c.fill();
  if (out) { c.strokeStyle = softColor(out); c.lineWidth = (GFX === 2 ? 0.5 : 0.35) * EK; c.stroke(); }
}
function lines(c, segs, col = '#202028', lw = 0.18) {
  c.strokeStyle = softColor(col); c.lineWidth = lw; c.beginPath();
  for (const s of segs) { c.moveTo(s[0], s[1]); for (let i = 2; i < s.length; i += 2) c.lineTo(s[i], s[i + 1]); }
  c.stroke();
}
function rivets(c, pts, col = '#202028') { if (!D3()) return; c.fillStyle = col; for (let i = 0; i < pts.length; i += 2) { c.beginPath(); c.arc(pts[i], pts[i + 1], 0.18, 0, 7); c.fill(); } }
function hilite(c, x, y, rx, ry, a = 0.75) { // specular glint
  a *= EK;
  if (GFX === 2) { c.globalAlpha = a; ell(c, x, y, rx * 0.55, ry * 0.55); c.fillStyle = '#fcfcfc'; c.fill(); c.globalAlpha = 1; return; }
  const g = c.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  g.addColorStop(0, 'rgba(236,232,224,' + a + ')'); g.addColorStop(1, 'rgba(236,232,224,0)');
  c.fillStyle = g; ell(c, x, y, rx, ry); c.fill();
}
function glass(c, x, y, rx, ry, col, rot = 0) {
  ell(c, x, y, rx, ry, rot); paint(c, RG(c, x, y, Math.max(rx, ry), [shadeHex(col, 1.5), col, shadeHex(col, 0.35)]), '#101018');
  hilite(c, x - rx * 0.35, y - ry * 0.4, rx * 0.45, ry * 0.35, 0.8);
}
function artCanvas(w, h, draw) {
  const c = newCanvas((w + 2) * HDU, (h + 2) * HDU), x = c.getContext('2d');
  x.scale(HDU, HDU); x.translate(w / 2 + 1, h / 2 + 1); x.lineJoin = 'round'; x.lineCap = 'round';
  draw(x); return { img: c, w: w + 2, h: h + 2 };
}

// enemy colour schemes (variant index = sprite variant 0/1/2)
const EVAR = [
  { hull: '#b8b4b0', dark: '#6c6870', acc: '#d83820', acc2: '#fc9838', glass: '#3cbcfc' },
  { hull: '#c088c8', dark: '#6c3478', acc: '#40a840', acc2: '#a8e070', glass: '#fcd800' },
  { hull: '#78a0e0', dark: '#2c4898', acc: '#fcd800', acc2: '#fce4a0', glass: '#d82800' }
];
const PJ = { hl: '#c0cbdc', hull: '#8b9bb4', dk: '#566c86', deep: '#333c57', red: '#b13e53', red2: '#ef7d57', glass: '#3b5dc9' };

// ---- vector art -------------------------------------------------------------------
// top views: enemies face DOWN (+y), the player faces UP. side views: player faces right, enemies left.
const ART = {
  player: () => artCanvas(25, 23, c => {
    const M = metal(PJ.hull);
    for (const s of [1, -1]) { // twin canted fins (under the wings' trailing edge)
      const fin = [2.3, 4.6, 4.3, 9.6, 4.1, 11.2, 2.1, 8.6]; poly(c, s > 0 ? fin : mirrorX(fin)); paint(c, LG(c, -5, 0, 5, 0, [PJ.hl, PJ.dk, PJ.deep]));
      lines(c, [[s * 2.4, 5.2, s * 4.2, 10.4]], PJ.red, 0.35);
    }
    for (const s of [1, -1]) { // wings + tailplanes
      const w = [2.4, 0.5, 11.6, 6.4, 11.6, 8.2, 2.6, 6.8]; poly(c, s > 0 ? w : mirrorX(w)); paint(c, LG(c, -12, 0, 12, 4, M));
      const tip = [8.6, 4.7, 11.6, 6.4, 11.6, 8.2, 8.7, 7.7]; poly(c, s > 0 ? tip : mirrorX(tip)); paint(c, LG(c, -12, 0, 12, 0, [PJ.red2, PJ.red, shadeHex(PJ.red, 0.6)]), null);
      const tp = [2.2, 7.6, 7.3, 10.1, 7.3, 11.4, 2.4, 10.8]; poly(c, s > 0 ? tp : mirrorX(tp)); paint(c, LG(c, -8, 0, 8, 0, M));
      lines(c, [[s * 3.2, 1.6, s * 10.8, 6.6], [s * 4.5, 2.7, s * 4.7, 7]], '#2a3048', 0.16);
      rr(c, s > 0 ? 2.1 : -3.4, -1.8, 1.3, 4.2, 0.4); paint(c, '#1c1e2c', null); // intakes
    }
    sym(c, [0, -11.6, 0.9, -9, 1.6, -5, 2.4, -1, 2.6, 6, 2.2, 10.6, 1.4, 11.4, 0, 11.4]);
    paint(c, LG(c, -2.6, 0, 2.6, 0, M));
    sym(c, [0, -11.6, 0.9, -9, 1.2, -7.6, 0, -7.6]); paint(c, LG(c, -1.2, 0, 1.2, 0, metal(PJ.dk)), null); // radome
    poly(c, [-1.6, 0.4, 0, -0.6, 1.6, 0.4, 1.4, 1.2, 0, 0.3, -1.4, 1.2]); paint(c, PJ.red, null); // chevron
    glass(c, 0, -4.4, 1.15, 2.8, PJ.glass);
    lines(c, [[0, -1.2, 0, 9.8], [-2.5, 2.2, 2.5, 2.2], [-2.5, 6.2, 2.5, 6.2], [-1.6, -6.8, 1.6, -6.8]], '#2a3048', 0.16);
    rivets(c, [-1.8, 3.4, 1.8, 3.4, -1.9, 7.6, 1.9, 7.6, -1.2, -6, 1.2, -6, 6, 4.4, -6, 4.4]);
    for (const s of [-1, 1]) { ell(c, s * 0.95, 11.1, 0.9, 0.55); paint(c, '#24242c', null); }
  }),
  playerS: () => artCanvas(25, 13, c => {
    const M = metal(PJ.hull);
    poly(c, [-7.5, -1.6, -10.6, -6.2, -12.1, -6.2, -11.6, -1.2]); paint(c, LG(c, 0, -6, 0, 0, [PJ.hl, PJ.hull, PJ.dk])); // fin
    lines(c, [[-10.7, -5.9, -12, -5.9]], PJ.red, 0.5);
    c.beginPath(); c.moveTo(12.3, 1); c.quadraticCurveTo(9, -0.6, 5.5, -1.2); c.lineTo(0, -1.8); c.lineTo(-8, -1.6); c.lineTo(-12.3, -0.2);
    c.lineTo(-12.3, 1.6); c.lineTo(-6, 2.7); c.lineTo(2, 2.7); c.quadraticCurveTo(8, 2.4, 12.3, 1); c.closePath();
    paint(c, LG(c, 0, -2, 0, 2.8, M));
    poly(c, [-8, 0.1, 6, -0.2, 6, 0.4, -8, 0.7]); paint(c, PJ.red, null); // stripe
    c.beginPath(); c.moveTo(5.6, -1.2); c.quadraticCurveTo(3.2, -3.5, -0.4, -1.8); c.closePath(); paint(c, LG(c, 0, -3.2, 0, -1.2, ['#8ad0ff', PJ.glass, '#1c2450']));
    hilite(c, 2.4, -2.3, 1.4, 0.4, 0.7);
    poly(c, [-6, 1.2, 3, 0.9, 1.5, 2.4, -7, 2.5]); paint(c, LG(c, 0, 0.8, 0, 2.6, metal(PJ.dk))); // wing
    poly(c, [-9, 0.8, -12.6, 0.7, -12.1, 1.8, -9.5, 1.7]); paint(c, PJ.dk);
    rr(c, 0, 1.2, 3, 1.4, 0.3); paint(c, '#1c1e2c', null);
    lines(c, [[-4, -1.6, -4, 2.6], [1, -1.7, 1, 1], [8, -0.5, 8, 2.1]], '#2a3048', 0.15);
    rivets(c, [-6, -0.9, -2, -1, 4, -0.8, 9, 0]);
    rr(c, -13, -0.4, 1, 2, 0.3); paint(c, '#24242c', null);
  }),
  // fighter jet: needle fuselage, swept wings with underwing missiles, intakes, twin fins, twin afterburners (nose +y)
  dart: v => artCanvas(17, 16, c => {
    const V = EVAR[v], M = metal(V.hull), camo = shadeHex(V.hull, 0.7), camo2 = shadeHex(V.dark, 1.15);
    for (const s of [1, -1]) {
      const fin = [0.7, -4.6, 2.3, -7.6, 2.0, -8.3, 0.6, -7.2]; poly(c, s > 0 ? fin : mirrorX(fin)); paint(c, LG(c, -3, 0, 3, 0, metal(V.dark)));   // canted tail fins
      const tp = [1.2, -5.0, 4.8, -7.4, 4.9, -8.2, 1.0, -7.4]; poly(c, s > 0 ? tp : mirrorX(tp)); paint(c, LG(c, -5, 0, 5, 0, M));                // tailplanes
      const w = [1.3, 2.8, 7.8, -3.6, 7.6, -5.9, 1.8, -4.8]; poly(c, s > 0 ? w : mirrorX(w)); paint(c, LG(c, -8, -6, 8, 3, M));                    // swept wings
      const cm = [2.8, 0.4, 5.6, -2.2, 5.0, -3.4, 2.6, -1.4]; poly(c, s > 0 ? cm : mirrorX(cm)); paint(c, camo, null);                             // camo patch
      const tip = [6.4, -2.6, 7.8, -3.6, 7.6, -5.9, 6.0, -5.4]; poly(c, s > 0 ? tip : mirrorX(tip)); paint(c, LG(c, -8, 0, 8, 0, [V.acc2, V.acc, shadeHex(V.acc, 0.6)]), null);
      rr(c, s * 4.3 - 0.4, -2.6, 0.8, 3.6, 0.35); paint(c, LG(c, s * 4.3 - 0.4, 0, s * 4.3 + 0.4, 0, ['#e8e8ec', '#a8a8b0']), '#202028');   // AAM on the pylon
      poly(c, [s * 4.3 - 0.4, 1.0, s * 4.3, 1.9, s * 4.3 + 0.4, 1.0]); paint(c, V.acc, null);
      lines(c, [[s * 2.2, 1.6, s * 6.6, -3.4], [s * 2.2, -3.2, s * 6.9, -5]], V.dark, 0.15);
      ell(c, s * 3.4, -3.2, 0.75, 0.75); paint(c, '#f4f4f4', null); ell(c, s * 3.4, -3.2, 0.42, 0.42); paint(c, V.acc, null);                  // roundel
    }
    sym(c, [0, 8.4, 0.7, 7, 1.2, 4.6, 1.8, 1.4, 2.0, -3, 1.9, -7.2, 0, -7.2]); paint(c, LG(c, -2.2, 0, 2.2, 0, M));
    for (const s of [1, -1]) { rr(c, s * 1.9 - 0.55, -0.2, 1.1, 3.2, 0.5); paint(c, '#16141c', null); }                                               // intakes
    sym(c, [0, 8.4, 0.5, 7.4, 0.9, 6, 0, 6]); paint(c, LG(c, -1, 0, 1, 0, metal(V.dark)), null);                                                      // radome
    poly(c, [-1.1, 1.2, 0, 0.2, 1.1, 1.2, 0.9, 2.8, 0, 3.4, -0.9, 2.8]); paint(c, camo2, null);
    glass(c, 0, 3.8, 0.8, 1.9, V.glass);
    lines(c, [[0, -6.8, 0, 2.2], [-1.6, -2, 1.6, -2], [-1.5, -4.6, 1.5, -4.6]], V.dark, 0.14);
    rivets(c, [-1.2, -1, 1.2, -1, -1.2, -3.4, 1.2, -3.4, -4, -2, 4, -2]);
    for (const s of [-1, 1]) { rr(c, s * 0.9 - 0.8, -8.5, 1.6, 1.5, 0.5); paint(c, '#2c2830', null); ell(c, s * 0.9, -8.7, 0.62, 0.3); paint(c, '#fc9838', null); if (D3()) glow(c, s * 0.9, -9, 2.4, '#fc9838', 0.5); }
  }),
  dartS: v => artCanvas(15, 8, c => {
    const V = EVAR[v], camo = shadeHex(V.hull, 0.7);
    poly(c, [3.2, -0.6, 5.3, -3.7, 6.7, -3.7, 6.4, 0.2]); paint(c, LG(c, 0, -3.7, 0, 0, metal(V.dark)));                                              // tail fin
    c.beginPath(); c.moveTo(-7.6, 0.5); c.quadraticCurveTo(-4.5, -1.5, -1.5, -1.3); c.lineTo(2, -1); c.lineTo(6.6, -0.7); c.lineTo(6.9, 1.2); c.lineTo(0, 1.9); c.lineTo(-5, 1.6); c.closePath();
    paint(c, LG(c, 0, -1.6, 0, 2, metal(V.hull)));
    poly(c, [-2.6, 0.2, 2.2, -0.2, 2.4, 0.5, -2.6, 0.9]); paint(c, camo, null);
    poly(c, [-0.4, 1.1, 4.6, 0.9, 6.2, 2.6, 1.2, 2.6]); paint(c, LG(c, 0, 0.9, 0, 2.6, metal(V.dark)));                                              // wing
    rr(c, 0.2, 2.4, 4.2, 0.8, 0.35); paint(c, LG(c, 0, 2.4, 0, 3.2, ['#e8e8ec', '#a8a8b0']), '#202028'); poly(c, [-0.5, 2.5, -1.4, 2.8, -0.5, 3.1]); paint(c, V.acc, null); // missile
    poly(c, [6.9, -0.2, 7.9, 0.4, 6.9, 0.9]); paint(c, V.dark, null);                                                                                     // radome
    c.beginPath(); c.moveTo(-3.6, -1.1); c.quadraticCurveTo(-2, -2.9, 0.8, -1.3); c.closePath(); paint(c, LG(c, 0, -2.6, 0, -1, [shadeHex(V.glass, 1.5), V.glass, shadeHex(V.glass, 0.4)]));
    hilite(c, -1.4, -1.9, 0.9, 0.35, 0.6);
    ell(c, 0.6, 0.9, 0.55, 0.55); paint(c, V.acc, null);
    lines(c, [[2.8, -0.9, 2.8, 1.6]], V.dark, 0.14); rivets(c, [-0.5, 0.1, 4, 0]);
    rr(c, -8.4, -0.5, 1.2, 1.6, 0.4); paint(c, '#2c2830', null); ell(c, -8.5, 0.3, 0.35, 0.7); paint(c, '#fc9838', null);
    if (D3()) glow(c, -9, 0.3, 2.6, '#fc9838', 0.5);
  }),
  // alien/space gunboat: wedge hull, twin plasma nacelles on struts, dorsal dome + reactor core (nose +y)
  saucer: v => artCanvas(16, 12, c => {
    const V = EVAR[v], M = metal(V.hull), plasma = V.acc2;
    for (const s of [1, -1]) {
      poly(c, [s * 1.8, -0.8, s * 4.4, -1.6, s * 4.4, 0.8, s * 2.0, 1.8].map((q, i) => q)); paint(c, LG(c, 0, 0, s * 4.4, 0, M));                      // strut
      rr(c, s * 5.5 - 1.4, -5.2, 2.8, 8.8, 1.4); paint(c, LG(c, s * 5.5 - 1.4, 0, s * 5.5 + 1.4, 0, metal(V.dark)));                                   // nacelle
      ell(c, s * 5.5, 3.6, 1.0, 0.55); paint(c, '#101018', null);                                                                                        // intake mouth
      lines(c, [[s * 5.5 - 1.2, -1.6, s * 5.5 + 1.2, -1.6], [s * 5.5 - 1.2, 0.8, s * 5.5 + 1.2, 0.8]], V.dark, 0.14);
      ell(c, s * 5.5, -5.4, 0.95, 0.55); paint(c, RG(c, s * 5.5, -5.4, 1, ['#ffffff', plasma, V.acc]), null);                                            // exhaust plasma
      if (D3()) glow(c, s * 5.5, -6, 3.2, plasma, 0.5);
      ell(c, s * 5.5, 2.2, 0.28, 0.28); paint(c, s > 0 ? '#40e060' : '#ff3030', null);                                                                  // nav lights
    }
    sym(c, [0, 6.2, 1.2, 4.4, 2.4, 1.2, 3.0, -2.4, 2.2, -4.6, 0, -4.0]); paint(c, LG(c, -3, 0, 3, 0, M));
    poly(c, [-1.6, 3.6, 0, 4.8, 1.6, 3.6, 0, 2.6]); paint(c, V.dark, null);
    lines(c, [[-2.4, 0.6, 2.4, 0.6], [-2.6, -1.8, 2.6, -1.8], [0, -4, 0, 2.2]], V.dark, 0.15);
    for (const s of [1, -1]) { poly(c, [s * 0.6, -0.9, s * 2.2, -1.2, s * 2.4, -2.4, s * 0.6, -3.4]); paint(c, shadeHex(V.hull, 0.78), null); }       // armour plates
    ell(c, 0, -2.6, 1.15, 1.15); paint(c, RG(c, 0, -2.6, 1.2, ['#ffffff', V.acc2, V.acc, shadeHex(V.acc, 0.4)]));                                       // reactor core
    if (D3()) glow(c, 0, -2.6, 3.2, V.acc2, 0.35);
    glass(c, 0, 1.6, 0.95, 1.5, V.glass);
    rivets(c, [-1.6, 3, 1.6, 3, -2.2, -3.6, 2.2, -3.6]);
  }),
  saucerS: v => artCanvas(16, 8, c => {
    const V = EVAR[v], M = metal(V.hull);
    rr(c, -1.5, 1.4, 6.4, 1.9, 0.9); paint(c, LG(c, 0, 1.4, 0, 3.3, metal(V.dark)));                                                                   // lower nacelle
    ell(c, 5.1, 2.35, 0.45, 0.8); paint(c, '#101018', null);
    ell(c, -1.7, 2.35, 0.5, 0.9); paint(c, RG(c, -1.7, 2.35, 0.9, ['#ffffff', V.acc2, V.acc]), null);
    c.beginPath(); c.moveTo(-6.4, 0.6); c.lineTo(-3.6, -1.8); c.lineTo(2.6, -1.6); c.lineTo(7.2, 0.4); c.lineTo(5.4, 1.5); c.lineTo(-5.4, 1.5); c.closePath(); paint(c, LG(c, 0, -1.8, 0, 1.6, M)); // hull
    poly(c, [-5.8, 0.4, -3.2, -0.9, 0.4, -0.7, 0.6, 0.8, -5.4, 1]); paint(c, shadeHex(V.hull, 0.76), null);
    lines(c, [[-2.8, -1.7, -2.8, 1.4], [3, -1.5, 3, 1.4]], V.dark, 0.15);
    c.beginPath(); c.moveTo(0.8, -1.6); c.quadraticCurveTo(2.8, -3.6, 5, -0.9); c.closePath(); paint(c, LG(c, 0, -3.4, 0, -1.4, [shadeHex(V.glass, 1.5), V.glass, shadeHex(V.glass, 0.4)]));
    hilite(c, 2.6, -2.2, 0.9, 0.4, 0.7);
    ell(c, -3.6, -0.2, 0.7, 0.7); paint(c, RG(c, -3.6, -0.2, 0.8, ['#ffffff', V.acc2, V.acc]), null);
    ell(c, -6.9, 0.7, 0.4, 0.8); paint(c, RG(c, -6.9, 0.7, 0.8, ['#ffffff', V.acc2, V.acc]), null);
    if (D3()) glow(c, -7.4, 0.7, 2.8, V.acc2, 0.5);
    ell(c, 1.2, 1.6, 0.25, 0.25); paint(c, '#40e060', null);
  }),
  gunship: v => artCanvas(26, 16, c => {
    const V = EVAR[v], M = metal(V.hull);
    for (const s of [1, -1]) {
      const w = [2.5, -3.2, 12.6, -1.2, 12.6, 1.4, 3, 3.4]; poly(c, s > 0 ? w : mirrorX(w)); paint(c, LG(c, -13, -3, 13, 3, M));
      const fin = [1, -7.2, 4.6, -8, 4.4, -6.4, 1.2, -5.4]; poly(c, s > 0 ? fin : mirrorX(fin)); paint(c, LG(c, -5, 0, 5, 0, M));
      rr(c, s * 8 - 2.2, -5.4, 4.4, 10.6, 2); paint(c, LG(c, s * 8 - 2.2, 0, s * 8 + 2.2, 0, metal(V.dark)));
      ell(c, s * 8, 4.2, 1.7, 1.2); paint(c, RG(c, s * 8, 4.2, 1.8, [V.acc2, V.acc, shadeHex(V.acc, 0.4)]));
      ell(c, s * 8, -5.2, 1.3, 0.6); paint(c, '#201c24', null);
      lines(c, [[s * 8, -4, s * 8, 2.6], [s * 4, -2.6, s * 4, 2.8], [s * 10.6, -1.4, s * 10.6, 1.6]], '#24202a', 0.16);
      rivets(c, [s * 6.4, -3, s * 9.6, -3, s * 6.4, 1.4, s * 9.6, 1.4, s * 11.8, 0]);
    }
    rr(c, -3.2, -7.6, 6.4, 15.2, 3); paint(c, LG(c, -3.2, 0, 3.2, 0, M));
    glass(c, 0, 4.6, 2, 1.7, V.glass);
    ell(c, 0, -1.2, 1.9, 1.9); paint(c, RG(c, 0, -1.2, 2, ['#7c7880', '#3c3840', '#18161c']));
    ell(c, 0, -1.2, 0.7, 0.7); paint(c, '#0c0a10', null);
    lines(c, [[-3, 1.6, 3, 1.6], [-3, -4.4, 3, -4.4], [0, -7, 0, -3.4]], '#24202a', 0.16);
    rivets(c, [-2.2, 0.4, 2.2, 0.4, -2.2, -3, 2.2, -3, -2.2, -6, 2.2, -6]);
  }),
  gunshipS: v => artCanvas(26, 12, c => {
    const V = EVAR[v], M = metal(V.hull);
    poly(c, [8.6, -2.4, 11.6, -5.6, 12.8, -5.6, 12.4, -1]); paint(c, LG(c, 0, -5.6, 0, -1, M));
    rr(c, -11.6, -2.7, 23.4, 5.4, 2.6); paint(c, LG(c, 0, -2.7, 0, 2.7, M));
    c.beginPath(); c.moveTo(-11, -0.6); c.quadraticCurveTo(-9.5, -2.9, -6.4, -2.5); c.lineTo(-6.6, -0.6); c.closePath(); paint(c, LG(c, 0, -2.6, 0, -0.6, [shadeHex(V.glass, 1.5), V.glass, shadeHex(V.glass, 0.4)]));
    rr(c, -6.4, 2, 11, 3.4, 1.7); paint(c, LG(c, 0, 2, 0, 5.4, metal(V.dark)));
    ell(c, -6.1, 3.7, 1.2, 1.2); paint(c, RG(c, -6.1, 3.7, 1.3, [V.acc2, V.acc, shadeHex(V.acc, 0.4)]));
    ell(c, 1, -2.8, 2, 1); paint(c, '#3c3840');
    rr(c, 11.6, -1.4, 1.4, 2.8, 0.5); paint(c, V.acc2, null);
    lines(c, [[-3, -2.6, -3, 2.6], [3, -2.6, 3, 2.6], [7.4, -2.6, 7.4, 2.6], [-4, 0.4, 10, 0.4]], '#24202a', 0.15);
    rivets(c, [-4.6, -1.4, -1.4, -1.4, 1.6, -1.4, 4.8, -1.4, 9, -1.4]);
  }),
  carrier: () => artCanvas(22, 11, c => {
    const V = EVAR[0];
    rr(c, -10.2, -4.6, 20.4, 9.2, 3.6); paint(c, LG(c, 0, -4.6, 0, 4.6, metal(V.hull)));
    for (const s of [-1, 1]) {
      rr(c, s * 5.6 - 2.9, -3, 5.8, 5.4, 1.2); paint(c, LG(c, 0, -3, 0, 2.4, ['#fcd890', '#fc9838', '#a85010']));
      lines(c, [[s * 5.6, -2.8, s * 5.6, 2.2], [s * 5.6 - 2.7, -0.3, s * 5.6 + 2.7, -0.3]], '#6c3008', 0.16);
      ell(c, s * 5.6, -0.3, 0.6, 0.6); paint(c, '#fcd800', null);
      ell(c, s * 5.6, -4.6, 1.2, 0.5); paint(c, '#28242c', null);
    }
    glass(c, 0, 1.4, 1.4, 1.1, V.glass);
    lines(c, [[-1.8, -4.2, -1.8, 4.2], [1.8, -4.2, 1.8, 4.2]], '#3c3840', 0.16);
    rivets(c, [-9, -2, -9, 2, 9, -2, 9, 2, 0, -3.4]);
  }),
  carrierS: () => artCanvas(22, 10, c => {
    const V = EVAR[0];
    rr(c, -10.4, -3.2, 20.8, 6.4, 3); paint(c, LG(c, 0, -3.2, 0, 3.2, metal(V.hull)));
    for (const x of [-5.6, 2]) { rr(c, x, -2, 5, 3.6, 1); paint(c, LG(c, 0, -2, 0, 1.6, ['#fcd890', '#fc9838', '#a85010'])); ell(c, x + 2.5, -0.2, 0.5, 0.5); paint(c, '#fcd800', null); }
    c.beginPath(); c.moveTo(-10, -0.4); c.quadraticCurveTo(-9.2, -2.6, -7, -2.6); c.lineTo(-7, -0.4); c.closePath(); paint(c, LG(c, 0, -2.6, 0, -0.4, ['#a8e8ff', V.glass, '#184070']));
    rr(c, -3, 3, 6, 2, 1); paint(c, LG(c, 0, 3, 0, 5, metal(V.dark)));
    lines(c, [[-8, 1.8, 9, 1.8]], '#3c3840', 0.15); rivets(c, [-8.6, 1, 8.8, 1, -1, -2.6]);
  }),
  spore: () => artCanvas(13, 13, c => {
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; ell(c, Math.cos(a) * 5.4, Math.sin(a) * 5.4, 1.1, 1.1); paint(c, '#881488', '#300030'); }
    ell(c, 0, 0, 5.5, 5.5); paint(c, RG(c, 0, 0, 5.8, ['#f8b8f8', '#b800bc', '#480048']), '#280028');
    c.strokeStyle = softColor('#580058'); c.lineWidth = 0.22;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; c.beginPath(); c.moveTo(Math.cos(a) * 3.3, Math.sin(a) * 3.3); c.quadraticCurveTo(Math.cos(a + 0.4) * 4.4, Math.sin(a + 0.4) * 4.4, Math.cos(a + 0.2) * 5.3, Math.sin(a + 0.2) * 5.3); c.stroke(); }
    ell(c, 0, 0, 3, 3); paint(c, RG(c, 0, 0, 3.1, ['#b8f8b8', '#40a840', '#104010']), '#082008');
    ell(c, 0, 0, 1.5, 1.5); paint(c, '#100c10', null);
    ell(c, 0, 0, 0.65, 0.65); paint(c, '#fcd800', null);
    hilite(c, -2, -2.4, 1.6, 1, 0.8);
  }),
  mine: () => artCanvas(11, 11, c => {
    for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); poly(c, [-1, -3.4, 0, -5.4, 1, -3.4]); paint(c, LG(c, -1, 0, 1, 0, ['#fc7460', '#d82800', '#700800'])); c.restore(); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; ell(c, Math.cos(a) * 3.4, Math.sin(a) * 3.4, 0.6, 0.6); paint(c, '#7c7880', null); }
    ell(c, 0, 0, 3.7, 3.7); paint(c, RG(c, 0, 0, 3.9, ['#bcb8c0', '#6c6870', '#28242c']));
    lines(c, [[-3.6, 0, 3.6, 0], [0, -3.6, 0, 3.6]], '#28242c', 0.15);
    ell(c, 0, 0, 1.3, 1.3); paint(c, RG(c, 0, 0, 1.4, ['#fcb8a0', '#d82800', '#580000']), '#200000');
    hilite(c, -1.5, -1.8, 1.2, 0.8, 0.6);
  }),
  sweeper: () => artCanvas(17, 10, c => {
    for (const s of [-1, 1]) { poly(c, [-5.4, s * 2, -3, s * 4.6, -1.4, s * 4.6, 0.4, s * 1.8]); paint(c, LG(c, 0, s * 4.6, 0, s * 1.8, metal('#9c98a0'))); }
    c.beginPath(); c.moveTo(-4.4, -3.2); c.lineTo(6.2, -1.4); c.lineTo(6.2, 1.4); c.lineTo(-4.4, 3.2); c.arc(-4.4, 0, 3.2, Math.PI / 2, Math.PI * 1.5); c.closePath();
    paint(c, LG(c, 0, -3.2, 0, 3.2, metal('#b8b4b0')));
    lines(c, [[-1, -2.6, -1, 2.6], [2.6, -2, 2.6, 2]], '#3c3840', 0.15);
    rivets(c, [0.8, -1.6, 0.8, 1.6, 4.4, 0]);
    glass(c, -5, 0, 1.6, 1.6, '#00e8d8');
    rr(c, 6, -1.1, 1.6, 2.2, 0.6); paint(c, '#fc9838', null);
  })
};
// sprite -> art binding (called after buildSprites)
function softenEnemyArt() { // enemies: ~40% thinner outlines and weaker lighting than the player jet
  const wrap = fn => function () { EK = 0.6; try { return fn.apply(this, arguments); } finally { EK = 1; } };
  for (const n of ['dart', 'dartS', 'saucer', 'saucerS', 'gunship', 'gunshipS', 'carrier', 'carrierS', 'spore', 'mine', 'sweeper']) if (ART[n]) ART[n] = wrap(ART[n]);
  drawTankHD = wrap(drawTankHD);
}
function attachArt() {
  softenEnemyArt();
  SPR.player.art = ['player']; SPR.playerS.art = ['playerS'];
  for (let v = 0; v < 3; v++) {
    SPR.dart[v].art = ['dart', v]; SPR.dartS[v].art = ['dartS', v]; SPR.saucer[v].art = ['saucer', v]; SPR.saucerS[v].art = ['saucerS', v];
    SPR.gunship[v].art = ['gunship', v]; SPR.gunshipS[v].art = ['gunshipS', v];
  }
  SPR.carrier.art = ['carrier']; SPR.carrierS.art = ['carrierS']; SPR.spore.art = ['spore']; SPR.mine.art = ['mine']; SPR.sweeper.art = ['sweeper'];
}

// ---- tanks ------------------------------------------------------------------------------
function drawTankHD(c, e, f, col) {
  const x = e.x, y = e.y, body = f ? '#fcfcfc' : col[0], top = f ? '#fcfcfc' : col[1], tr = (BG.t * 0.5) % 2;
  const camoA = f ? '#fcfcfc' : shadeHex(body, 0.72), camoB = f ? '#fcfcfc' : shadeHex(top, 0.9);
  if (!e.part) { c.save(); c.globalAlpha = 0.32; rr(c, x - 8, y - 6.5, 18, 17, 3); c.fillStyle = '#0c0a14'; c.fill(); c.restore(); }
  if (e.part !== 'turret') {   // e.part ('hull' | 'turret') lets the 8-bit pixel-art generator render the halves separately
  for (const s of [-1, 1]) {                                            // tracks (links + road wheels peeking out front/rear) under side skirts
    rr(c, x + s * 6.2 - 2.2, y - 8, 4.4, 16.2, 1.5); paint(c, LG(c, x + s * 6.2 - 2.2, 0, x + s * 6.2 + 2.2, 0, ['#5c5860', '#2c2830', '#18161c']));
    c.strokeStyle = softColor('#7c7880'); c.lineWidth = 0.3; c.beginPath();
    for (let j = -7.6 + tr; j < 8; j += 1.6) { c.moveTo(x + s * 6.2 - 2, y + j); c.lineTo(x + s * 6.2 + 2, y + j); }
    c.stroke();
    for (const wy of [-7, 7.4]) { ell(c, x + s * 6.2, y + wy, 1.7, 1.2); paint(c, RG(c, x + s * 6.2, y + wy, 1.8, ['#9c98a0', '#4c4850', '#201c24']), '#101014'); }
    rr(c, x + s * 5.4 - 1.1, y - 6.6, 2.2, 12.4, 0.8); paint(c, LG(c, x + s * 5.4 - 1.1, 0, x + s * 5.4 + 1.1, 0, metal(body)), null);     // skirt plate
    lines(c, [[x + s * 5.4 - 1, y - 2.6, x + s * 5.4 + 1, y - 2.6], [x + s * 5.4 - 1, y + 1.6, x + s * 5.4 + 1, y + 1.6]], '#18161c', 0.16);
  }
  poly(c, [x - 4.6, y - 6.8, x + 4.6, y - 6.8, x + 5, y + 2.6, x + 3.6, y + 7.2, x - 3.6, y + 7.2, x - 5, y + 2.6]); paint(c, LG(c, x - 5, y - 6, x + 5, y + 6, metal(body)));   // hull
  poly(c, [x - 3.8, y + 4.4, x + 3.8, y + 4.4, x + 3.6, y + 7.2, x - 3.6, y + 7.2]); paint(c, f ? '#fcfcfc' : shadeHex(body, 1.22), null);                                  // sloped glacis
  poly(c, [x - 3.6, y - 1.2, x - 0.4, y - 3.4, x + 0.8, y - 2.2, x - 2.6, y + 1.4]); paint(c, camoA, null);                                                                 // camo patches
  poly(c, [x + 1.8, y + 1.2, x + 4.2, y - 0.6, x + 4.4, y + 2.6, x + 2.4, y + 3.4]); paint(c, camoB, null);
  c.fillStyle = softColor('#18161c'); for (let j = 0; j < 4; j++) c.fillRect(x - 3, y - 6.2 + j * 0.9, 6, 0.45);                                                              // engine deck grille
  ell(c, x - 2.4, y + 7, 0.45, 0.3); paint(c, '#fcf0a0', null); ell(c, x + 2.4, y + 7, 0.45, 0.3); paint(c, '#fcf0a0', null);                                                   // headlights
  rr(c, x - 3.2, y - 7.6, 1.1, 1.4, 0.4); paint(c, '#28242c', null); rr(c, x + 2.1, y - 7.6, 1.1, 1.4, 0.4); paint(c, '#28242c', null);                                          // exhausts
  rivets(c, [x - 4, y - 5.6, x + 4, y - 5.6, x - 4.2, y + 2.2, x + 4.2, y + 2.2]);
  }
  if (e.part !== 'hull') {
  c.save(); c.translate(x, y - 0.4); c.rotate(e.ang);
  rr(c, 3.4, -0.62, 7.4, 1.24, 0.5); paint(c, LG(c, 0, -0.62, 0, 0.62, ['#a8a4ac', '#55515a', '#201c24']));                                                               // barrel
  rr(c, 6.0, -0.95, 1.7, 1.9, 0.5); paint(c, '#46424a');                                                                                                                     // bore evacuator
  rr(c, 10.2, -1.0, 1.6, 2.0, 0.4); paint(c, '#2c2830'); lines(c, [[10.8, -0.9, 10.8, 0.9], [11.4, -0.9, 11.4, 0.9]], '#9c98a0', 0.12);                                        // muzzle brake
  poly(c, [-3.8, -2.6, 1.4, -3.2, 3.8, -1.8, 3.8, 1.8, 1.4, 3.2, -3.8, 2.6]); paint(c, LG(c, -4, -3, 4, 3, [f ? '#fcfcfc' : shadeHex(top, 1.25), body, shadeHex(body, 0.52)]));    // faceted turret
  poly(c, [-0.6, -1.4, 1.2, -1.9, 1.8, -0.4, 0.4, 0.2]); paint(c, camoA, null);
  rr(c, 3.0, -1.6, 1.4, 3.2, 0.5); paint(c, '#3c3840');                                                                                                                       // gun mantlet
  rr(c, -5.2, -1.9, 1.7, 3.8, 0.5); paint(c, shadeHex(body, 0.6));                                                                                                            // rear stowage bin
  ell(c, -1.5, -1.2, 1.0, 1.0); paint(c, RG(c, -1.5, -1.2, 1.1, ['#7c7880', '#38343c', '#18161c']));                                                                          // commander hatch
  ell(c, 0.4, 1.3, 0.55, 0.55); paint(c, '#28242c', null);                                                                                                                    // loader hatch
  lines(c, [[-3, 1.8, -7.8, 3.4]], '#202028', 0.16);                                                                                                                          // antenna
  rivets(c, [-2.4, 1.6, 1.8, -2.1, 1.8, 2.1]);
  c.restore();
  }
  if (D3() && !e.part) hilite(c, x - 1.8, y - 2.2, 1.6, 1, 0.45);
}
function drawTankSideHD(c, e, f, col) {
  upright(c, e.x, e.y, () => {
    const body = f ? '#fcfcfc' : col[0], top = f ? '#fcfcfc' : col[1], sa = e.ang + Math.PI / 2, tr = (BG.t >> 1) & 3;
    const camoA = f ? '#fcfcfc' : shadeHex(body, 0.72);
    if (e.part !== 'hull') {
    c.save(); c.translate(1.6, -3.4); c.rotate(sa);                                                                                                  // gun
    rr(c, 1, -0.6, 9.2, 1.2, 0.5); paint(c, LG(c, 0, -0.6, 0, 0.6, ['#a8a4ac', '#55515a', '#201c24']));
    rr(c, 4.6, -0.9, 1.6, 1.8, 0.5); paint(c, '#46424a'); rr(c, 9.6, -0.95, 1.6, 1.9, 0.4); paint(c, '#2c2830');
    c.restore();
    }
    rr(c, -8.8, 2.2, 17.6, 5.2, 2.6); paint(c, LG(c, 0, 2.2, 0, 7.4, ['#5c5860', '#2c2830', '#18161c']));                                              // track run
    c.strokeStyle = softColor('#7c7880'); c.lineWidth = 0.25; c.beginPath(); for (let j = -8 + tr * 0.5; j < 8.6; j += 1.5) { c.moveTo(j, 2.3); c.lineTo(j, 2.9); c.moveTo(j, 6.7); c.lineTo(j, 7.3); } c.stroke();
    for (let i = 0; i < 6; i++) { const wx = -6.6 + i * 2.65; ell(c, wx, 5, 1.2, 1.2); paint(c, RG(c, wx, 5, 1.3, ['#a8a4ac', '#4c4850', '#201c24']), '#101014'); ell(c, wx, 5, 0.38, 0.38); paint(c, '#18161c', null); }
    for (const wx of [-4.2, 0.2, 4.4]) { ell(c, wx, 2.8, 0.55, 0.55); paint(c, '#6c6870', null); }                                                    // return rollers
    ell(c, 7.2, 4.9, 1.7, 1.7); paint(c, RG(c, 7.2, 4.9, 1.8, ['#9c98a0', '#4c4850', '#201c24']), '#101014');                                            // sprocket
    poly(c, [-8, 2.6, -6.6, -1.2, 5.2, -1.2, 8.4, 2.6]); paint(c, LG(c, 0, -1.2, 0, 2.6, metal(body)));                                                 // hull with sloped glacis
    poly(c, [-3.4, 1.4, 0.4, -0.6, 2.8, -0.6, 0, 1.6]); paint(c, camoA, null);
    rr(c, -8, 2.4, 14, 1, 0.3); paint(c, shadeHex(body, 0.65), null);                                                                                    // skirt edge
    c.beginPath(); c.moveTo(-4.4, -1.2); c.lineTo(-3.4, -3.6); c.lineTo(2.4, -3.8); c.lineTo(4, -2.4); c.lineTo(4, -1.2); c.closePath();
    paint(c, LG(c, 0, -3.8, 0, -1.2, [f ? '#fcfcfc' : shadeHex(top, 1.25), body, shadeHex(body, 0.5)]));                                                    // faceted turret
    rr(c, 3.8, -3.6, 1.2, 2, 0.4); paint(c, '#3c3840');
    rr(c, -5.6, -3.2, 1.6, 2, 0.4); paint(c, shadeHex(body, 0.6));
    ell(c, -1, -4.1, 0.9, 0.45); paint(c, '#38343c');
    lines(c, [[-3, -3.6, -6.6, -7.2]], '#202028', 0.14);
    rivets(c, [-4, 0.4, 0, 0.4, 4, 0.4]);
  });
}


// ---- planets: per-pixel sphere with a real height field (terrain + craters), lit from the upper left -----
// kind 0 = grey cratered moon, 1 = rust-red world with a thin atmosphere. Craters get bowls, raised rims,
// central peaks and ejecta aprons; they foreshorten correctly towards the limb because they live on the sphere.
function planetImg(kind, R, seed) {
  const S = 3, N = Math.ceil((2 * R + 8) * S), rad = R * S, cx = N / 2, cy = N / 2;
  const pal = (kind === 1 ? ['#1c0c0c', '#5a2418', '#a8542e', '#e09060', '#f8d0a0'] : ['#0c0c14', '#34343c', '#74747c', '#b4b4bc', '#ececf0']).map(rgbOf);
  const mare = rgbOf(kind === 1 ? '#6a2c1a' : '#4c4c58');
  const cr = [];
  for (let i = 0; i < 70; i++) {
    const u = hash2(i, 1, seed) * 2 - 1, v = hash2(i, 2, seed) * 2 - 1;
    if (u * u + v * v > 1.1) continue;
    const q = Math.min(0.999, u * u + v * v), z = Math.sqrt(1 - q), n = Math.hypot(u, v, z) || 1;
    cr.push({ x: u / n, y: v / n, z: z / n, rho: 0.045 + Math.pow(hash2(i, 3, seed), 2.4) * 0.3, dep: 0.55 + hash2(i, 4, seed) * 0.45 });
  }
  const hgt = new Float32Array(N * N), msk = new Uint8Array(N * N), alb = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const nx = (i + 0.5 - cx) / rad, ny = (j + 0.5 - cy) / rad, r2 = nx * nx + ny * ny;
    if (r2 >= 1.02) continue;
    msk[j * N + i] = 1;
    const nz = Math.sqrt(Math.max(0, 1 - r2)), lon = Math.atan2(nx, nz) * 3, lat = Math.asin(Math.max(-1, Math.min(1, ny))) * 3;
    let h = (fbm(lon * 1.2 + 9, lat * 1.2, seed) - 0.5) * 0.05 + (fbm(lon * 5, lat * 5, seed + 3) - 0.5) * 0.012;
    alb[j * N + i] = sstep(0.42, 0.62, fbm(lon * 0.7 + 3, lat * 0.7 + 1, seed + 11)); // dark maria / light highlands
    for (const k of cr) {
      const dp = nx * k.x + ny * k.y + nz * k.z; if (dp < Math.cos(1.9 * k.rho)) continue;
      const t = Math.acos(Math.min(1, dp)) / k.rho;
      if (t < 1) h -= k.dep * 0.55 * k.rho * (1 - t * t) * (t < 0.2 ? 1 : 1);
      if (t < 1.5) h += 0.2 * k.rho * Math.exp(-Math.pow((t - 1) / 0.16, 2));            // raised rim
      if (k.rho > 0.17 && t < 0.35) h += 0.3 * k.rho * Math.exp(-Math.pow(t / 0.13, 2)); // central peak
      if (t > 1) h += 0.045 * k.rho * Math.exp(-Math.pow((t - 1.4) / 0.4, 2));          // ejecta apron
    }
    hgt[j * N + i] = h;
  }
  const img = newCanvas(N, N), x = img.getContext('2d'), im = x.createImageData(N, N), d = im.data;
  const L = [-0.5, -0.6, 0.62], ln = Math.hypot(...L); L[0] /= ln; L[1] /= ln; L[2] /= ln;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * N + i; if (!msk[o]) continue;
    const nx = (i + 0.5 - cx) / rad, ny = (j + 0.5 - cy) / rad, r2 = Math.min(1, nx * nx + ny * ny), nz = Math.sqrt(1 - r2);
    const sx = (hgt[o + 1] - hgt[o - 1]) * rad * 0.5, sy = (hgt[o + N] - hgt[o - N]) * rad * 0.5;
    let ax = nx - sx * 2.2, ay = ny - sy * 2.2, az = nz + 0.05; const an = Math.hypot(ax, ay, az) || 1; ax /= an; ay /= an; az /= an;
    let lam = Math.max(0, ax * L[0] + ay * L[1] + az * L[2]);
    lam = Math.pow(lam, 0.9) * (0.88 + 0.12 * (1 - r2));           // slight limb darkening
    let t = 0.06 + lam * 0.94; if (GFX === 2) t = Math.round(t * 6) / 6;
    let col = ramp(pal, t);
    col = mixc(col, mixc(col, mare, 0.7), (1 - alb[o]) * 0.55);
    const rim = Math.sqrt(r2), a = Math.max(0, Math.min(1, (1.0 - rim) * rad + 0.5));
    const p = o * 4; d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = a * 255;
  }
  x.putImageData(im, 0, 0);
  return { img, S, N };
}

// ---- backgrounds --------------------------------------------------------------------------
const BGHD = {
  key: '', chunks: new Map(), CH: 32, PX: 2,
  sync() {
    const k = BG.stage + ':' + BG.seed + ':' + GFX;
    if (k !== this.key) { this.key = k; this.chunks.clear(); this.waves = null; this.neb = null; this.tiles = null; this.clouds = new Map(); this.trees = new Map(); this.planets = new Map(); }
  },
  pal(names) { return names.map(rgbOf); },

  // ======== top view ========
  drawTop(c) {
    this.sync();
    if (BG.stage === 2) { this.drawStation(c); return; }
    const CH = this.CH, k0 = Math.floor(BG.scroll / CH), n = Math.ceil(H / CH) + 1;
    c.imageSmoothingEnabled = true;
    const list = [];
    for (let k = k0; k <= k0 + n; k++) { const ch = this.chunk(k), y = Math.round(H + BG.scroll - (k * CH + CH)); list.push([ch, y]); c.drawImage(ch.base, 0, y, W, CH + 1); }
    if (!this.prefetch(k0 + n + 1, 2)) {} else this.prefetch(k0 + n + 2, 2);
    if (BG.stage === 0) { // animated sea surface, then the land layer on top
      this.drawWaves(c);
      for (const [ch, y] of list) c.drawImage(ch.land, 0, y, W, CH + 1);
    }
    c.imageSmoothingEnabled = false;
    for (const key of this.chunks.keys()) if (key < k0 - 1) this.chunks.delete(key);
  },
  // chunks are built by generators (8 pixel rows per step) so upcoming ones can be made a
  // little each frame instead of in one 10ms burst; a visible chunk is finished at once.
  gen(k) { return BG.stage === 0 ? this.coastGen(k) : this.hiveGen(k); },
  chunk(k) {
    let ch = this.chunks.get(k);
    if (ch && ch.done) return ch;
    const g = ch ? ch.gen : this.gen(k); let r;
    while (!(r = g.next()).done);
    ch = Object.assign(r.value, { done: true }); this.chunks.set(k, ch); return ch;
  },
  prefetch(k, steps) {
    let ch = this.chunks.get(k);
    if (!ch) { ch = { gen: this.gen(k), done: false }; this.chunks.set(k, ch); }
    for (let i = 0; i < steps && !ch.done; i++) { const r = ch.gen.next(); if (r.done) { Object.assign(ch, r.value, { done: true }); } }
    return ch.done;
  },
  // stage 1: sea depth bands, shore foam, wet sand, grass, shaded tree canopies
  *coastGen(k) {
    const PX = this.PX, w = W * PX, h = this.CH * PX, s = BG.seed;
    const base = newCanvas(w, h), land = newCanvas(w, h), bi = base.getContext('2d').createImageData(w, h), li = land.getContext('2d').createImageData(w, h), bd = bi.data, ld = li.data;
    const WAT = this.pal(['#0a38b8', '#1458e0', '#2a84f8', '#3cb4fc', '#74dcff']), FOAM = rgbOf('#fcfcfc'), WET = rgbOf('#b89858');
    const SAND = this.pal(['#c8a860', '#fce4a0', '#fcf0c8']), GRASS = this.pal(['#004000', '#00a800', '#58d854', '#b8f8a0']), TREE = this.pal(['#002800', '#005800', '#00a800', '#58d854', '#b8f8a0']);
    const Lx = -0.5, Ly = -0.6, Lz = 0.62;
    const EW = w + 2, E = new Float32Array(EW * (h + 2));
    const field = (x, wy) => { const cc = x / 16 - 0.5, rr = wy / 16 - 0.5, sea = rr < 40 ? (40 - rr) * 0.02 : 0; return fbm(cc * 0.22, rr * 0.11, s) + Math.abs(cc - 7) * 0.025 - sea; };
    const wyOf = py => k * this.CH + this.CH - (py + 0.5) / PX;
    const fillE = j => { for (let i = -1; i <= w; i++) E[(j + 1) * EW + i + 1] = field((i + 0.5) / PX, wyOf(j)); };
    fillE(-1); fillE(0);
    const cell = 4.6; // tree spacing (logical px)
    const treeAt = (cx, cy) => { // jittered tree in cell (cx, cy), or null
      const key = cx * 100003 + cy; let t = this.trees.get(key);
      if (t === undefined) {
        const px = (cx + 0.2 + hash2(cx, cy, s + 1) * 0.6) * cell, py = (cy + 0.2 + hash2(cx, cy, s + 2) * 0.6) * cell;
        const f = fbm((px / 16 - 0.5) * 0.4, (py / 16 - 0.5) * 0.3, s + 5), e = field(px, py);
        t = (f > 0.6 && e > 0.605) ? { x: px, y: py, r: 2.5 + hash2(cx, cy, s + 3) * 1.4, tint: hash2(cx, cy, s + 4) } : null;
        this.trees.set(key, t);
      }
      return t;
    };
    for (let j = 0; j < h; j++) { fillE(j + 1); if ((j & 7) === 7) yield; for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4, x = (i + 0.5) / PX, wy = wyOf(j), e = E[(j + 1) * EW + i + 1];
      const gx = E[(j + 1) * EW + i + 2] - E[(j + 1) * EW + i], gy = E[(j + 2) * EW + i + 1] - E[j * EW + i + 1];
      const grain = hash2(i, j + k * 997, s) - 0.5;
      // water (always, so waves can show through the foam's alpha)
      let wc = ramp(WAT, band(sstep(0.25, 0.6, e)) * 0.97 + vnoise(x * 0.12, wy * 0.12, s + 9) * 0.06);
      wc = mixc(wc, WET, sstep(0.55, 0.6, e) * 0.35);
      bd[o] = wc[0]; bd[o + 1] = wc[1]; bd[o + 2] = wc[2]; bd[o + 3] = 255;
      if (e < 0.585) continue;
      if (e < 0.6) { // surf foam ring
        const k2 = 1 - Math.abs(e - 0.594) / 0.009, nz = vnoise(x * 0.35, wy * 0.35, s + 13);
        const a = Math.max(0, k2) * (nz > 0.35 ? 1 : 0.35);
        if (a > 0.05) { ld[o] = FOAM[0]; ld[o + 1] = FOAM[1]; ld[o + 2] = FOAM[2]; ld[o + 3] = (GFX === 2 ? (a > 0.5 ? 0.85 : 0.4) : a * 0.9) * 255; }
        continue;
      }
      const shade = Math.max(-1, Math.min(1, (gx * Lx + gy * Ly) * -30)); // hill shading from the terrain slope
      let col;
      const sandy = e < 0.635 + (vnoise(x * 0.1, wy * 0.1, s + 21) - 0.5) * 0.03;
      if (sandy) {
        const rip = Math.sin(x * 0.8 + wy * 0.35 + vnoise(x * 0.05, wy * 0.05, s) * 6) * 0.08;
        col = e < 0.607 ? mixc(WET, ramp(SAND, 0.3), (e - 0.6) / 0.007) : ramp(SAND, band(0.45 + rip + shade * 0.25 + grain * 0.12));
      } else {
        const patch = fbm(x * 0.045, wy * 0.045, s + 31);
        col = ramp(GRASS, band(0.25 + patch * 0.45 + shade * 0.3 + grain * 0.1));
      }
      // forest canopy: nearest overlapping tree wins
      let best = null, bh = 0, bdx = 0, bdy = 0;
      const cx0 = Math.floor(x / cell), cy0 = Math.floor(wy / cell);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const t = treeAt(cx0 + dx, cy0 + dy); if (!t) continue;
        const ex = x - t.x, ey = -(wy - t.y), d2 = (ex * ex + ey * ey) / (t.r * t.r);
        if (d2 < 1) { const hh = Math.sqrt(1 - d2) + t.r * 0.05; if (hh > bh) { bh = hh; best = t; bdx = ex / t.r; bdy = ey / t.r; } }
      }
      if (best) {
        const nz = Math.sqrt(Math.max(0, 1 - bdx * bdx - bdy * bdy)), lam = Math.max(0, bdx * Lx + bdy * Ly + nz * Lz);
        col = ramp(TREE, band(lam * 0.85 + best.tint * 0.12 + grain * (D3() ? 0.08 : 0.04)));
      } else {
        // ground under the trees' neighbours: soft contact shadow
        const fx = fbm((x / 16 - 0.5) * 0.4, (wy / 16 - 0.5) * 0.3, s + 5);
        if (fx > 0.6 && !sandy) col = mixc(col, TREE[0], 0.55);
      }
      ld[o] = col[0]; ld[o + 1] = col[1]; ld[o + 2] = col[2]; ld[o + 3] = 255;
    } }
    base.getContext('2d').putImageData(bi, 0, 0); land.getContext('2d').putImageData(li, 0, 0);
    return { base, land };
  },
  waveTex() { // tileable animated-sea highlight texture (64 x 64 logical)
    if (this.waves) return this.waves;
    const S = 64 * this.PX, t = newCanvas(S, S), x = t.getContext('2d'), im = x.createImageData(S, S), d = im.data, hi = rgbOf('#b8f8f8');
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = i / S, v = j / S;
      const n = Math.sin((v * 5 + Math.sin(u * Math.PI * 4) * 0.1) * Math.PI * 2) + Math.sin((u * 3 + v) * Math.PI * 2) * 0.55; // long whitecap crests with breaks
      const a = GFX === 2 ? (n > 1.12 ? 0.7 : 0) : sstep(0.95, 1.3, n);
      const o = (j * S + i) * 4; d[o] = hi[0]; d[o + 1] = hi[1]; d[o + 2] = hi[2]; d[o + 3] = a * 255;
    }
    x.putImageData(im, 0, 0); return (this.waves = t);
  },
  drawWaves(c, sc = BG.scroll) {
    const tex = this.waveTex(), p = c.createPattern(tex, 'repeat'), t = BG.t;
    p.setTransform(new DOMMatrix().translate(Math.sin(t * 0.01) * 6, (sc + t * 0.15) % 64).scale(1 / this.PX));
    c.save(); c.globalAlpha = GFX === 2 ? 0.28 : 0.35; c.fillStyle = p; c.fillRect(0, 0, SW, SH);
    if (D3()) { // twinkling sun glints
      c.globalAlpha = 1; c.fillStyle = '#fcfcfc';
      for (let i = 0; i < 26; i++) { const ph = (t * 0.05 + i * 1.7) % 6; if (ph > 1) continue; const gx = hash2(i, Math.floor((t * 0.05 + i * 1.7) / 6), 5) * SW, gy = hash2(i, 9, Math.floor((t * 0.05 + i * 1.7) / 6)) * SH; c.globalAlpha = Math.sin(ph * Math.PI) * 0.8; c.fillRect(gx - 1, gy, 2.5, 0.6); c.fillRect(gx, gy - 0.8, 0.6, 2.2); }
    }
    c.restore();
  },
  seaTop(c, sc) { // open sea for take-offs at stages 2/3
    this.sync();
    c.fillStyle = LG(c, 0, 0, 0, SH, ['#1838b8', '#2c5cd8', '#1838b8']); c.fillRect(0, 0, SW, SH);
    this.drawWaves(c, sc);
  },
  // stage 2: curved ribbed bone walls with teeth, veined flesh floor, glossy pods
  *hiveGen(k) {
    const PX = this.PX, w = W * PX, h = this.CH * PX, s = BG.seed;
    const base = newCanvas(w, h), bi = base.getContext('2d').createImageData(w, h), d = bi.data;
    const BONE = this.pal(['#300800', '#881400', '#ac7c00', '#fce4a0', '#fcf4dc']), FLESH = this.pal(['#180018', '#300030', '#580058', '#881488']);
    const VEIN = this.pal(['#580058', '#b800bc', '#f878f8']), MEM = this.pal(['#300030', '#881488', '#f878f8']), TOOTH = this.pal(['#ac7c00', '#fce4a0', '#fcfcf0']);
    const wall = (rr, z) => { const r0 = Math.floor(rr), t = sstep(0, 1, rr - r0), f = r => 1 + Math.floor(fbm(r * 0.07, z, s) * 4.5); return f(r0) + (f(r0 + 1) - f(r0)) * t; };
    for (let j = 0; j < h; j++) {
      if ((j & 7) === 7) yield;
      const wy = k * this.CH + this.CH - (j + 0.5) / PX, rr = wy / 16 - 0.5;
      const xL = (wall(rr, 1.5) - 1) * 16 + 12, xR = (15 - wall(rr, 9.5)) * 16 + 4;
      for (let i = 0; i < w; i++) {
        const o = (j * w + i) * 4, x = (i + 0.5) / PX, grain = hash2(i, j + k * 991, s) - 0.5;
        let col;
        const dL = xL - x, dR = x - xR;
        if (dL > 0 || dR > 0) { // bone wall: ribs read as cylinders, bulging towards the corridor
          const dd = Math.max(dL, dR), rib = Math.cos(wy * 0.55 + vnoise(x * 0.08, wy * 0.04, s) * 3);
          const bulge = 1 - sstep(0, 14, dd), side = dL > 0 ? 1 : -0.4;
          col = dd < 3 ? ramp(MEM, band(0.3 + (1 - dd / 3) * 0.5 * (side > 0 ? 1 : 0.6))) : ramp(BONE, band(0.22 + rib * 0.2 + bulge * 0.35 * (0.6 + 0.4 * side) + grain * 0.08));
        } else { // corridor
          const in0 = x - xL, in1 = xR - x, inn = Math.min(in0, in1), m = ((wy % 8) + 8) % 8;
          const half = (1 - inn / 4.5) * 3.2;
          if (inn < 4.5 && Math.abs(m - 4) < half) { // teeth
            col = ramp(TOOTH, band(0.35 + (m < 4 ? 0.4 : 0) * (1 - inn / 4.5) + (in0 < in1 ? 0.15 : 0)));
          } else {
            const rv = 1 - Math.abs(fbm(x * 0.05, wy * 0.05, s + 11) * 2 - 1), rv2 = 1 - Math.abs(vnoise(x * 0.16, wy * 0.16, s + 17) * 2 - 1);
            col = ramp(FLESH, band(0.35 + fbm(x * 0.03, wy * 0.03, s + 3) * 0.45 + grain * 0.1));
            if (rv > 0.9) col = ramp(VEIN, band((rv - 0.9) * 10 * (D3() ? 1 : 0.9)));
            else if (rv2 > 0.94) col = mixc(col, VEIN[0], 0.7);
            // pods
            const pc = 22, cx = Math.floor(x / pc), cy = Math.floor(wy / pc);
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
              const X = cx + a, Y = cy + b; if (hash2(X, Y, s + 7) > 0.32) continue;
              const px = (X + 0.25 + hash2(X, Y, s + 8) * 0.5) * pc, py = (Y + 0.25 + hash2(X, Y, s + 9) * 0.5) * pc, r = 3.8 + hash2(X, Y, s + 10) * 2.5;
              const ex = (x - px) / r, ey = -(wy - py) / r, q = ex * ex + ey * ey;
              if (q < 1) {
                const nz = Math.sqrt(1 - q), lam = Math.max(0, -0.5 * ex - 0.6 * ey + 0.62 * nz);
                col = q > 0.82 ? FLESH[0] : ramp(VEIN, band(lam * 0.75));
                if (lam > 0.93) col = rgbOf('#fce4fc');
              }
            }
          }
        }
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    base.getContext('2d').putImageData(bi, 0, 0);
    return { base };
  },
  // stage 3: nebula + soft stars + detailed hull plating tiles
  nebula() {
    if (this.neb) return this.neb;
    const w = W, h = H, t = newCanvas(w, h), x = t.getContext('2d'), im = x.createImageData(w, h), d = im.data, s = BG.seed;
    const A = rgbOf('#000010'), B = rgbOf('#200050'), C = rgbOf('#0058a8'), D = rgbOf('#b800bc');
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const v = (j / h), n = fbm(i * 0.012, v * 4 + Math.sin(i * 0.01) * 0.2, s + 50), m = fbm(i * 0.03, j * 0.03, s + 51);
      const yy = Math.min(j, h - j) / h; // tileable vertically: mirror fade
      let col = mixc(A, B, sstep(0.45, 0.8, n) * 0.8);
      col = mixc(col, C, sstep(0.6, 0.85, m) * 0.45 * (0.5 + yy));
      col = mixc(col, D, sstep(0.72, 0.9, n * m * 1.6) * 0.35);
      const o = (j * w + i) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0); return (this.neb = t);
  },
  stationTiles() {
    if (this.tiles) return this.tiles;
    const T = {}, mk = fn => { const cv2 = newCanvas(TS * HDU, TS * HDU), x = cv2.getContext('2d'); x.scale(HDU, HDU); x.lineJoin = 'round'; fn(x); return cv2; };
    const plate = (x, v) => {
      x.fillStyle = LG(x, 0, 0, 16, 16, ['#bcbcc4', '#8c8c94', '#5c5c64']); x.fillRect(0, 0, 16, 16);
      x.fillStyle = softColor('#d8d8e0'); x.fillRect(0, 0, 16, 0.6); x.fillRect(0, 0, 0.6, 16);
      x.fillStyle = softColor('#34343c'); x.fillRect(15.4, 0, 0.6, 16); x.fillRect(0, 15.4, 16, 0.6);
      if (v === 1) lines(x, [[8, 0.6, 8, 15.4]], '#44444c', 0.3);
      if (v === 2) { rr(x, 3, 3, 10, 10, 1); x.fillStyle = LG(x, 3, 3, 13, 13, ['#6c6c74', '#9c9ca4']); x.fill(); }
      if (v === 3) { x.fillStyle = softColor('#fcd800'); for (let i = 0; i < 4; i++) { poly(x, [1 + i * 3.6, 13, 3 + i * 3.6, 13, 1.4 + i * 3.6 + 2, 15, -0.6 + i * 3.6 + 2, 15]); x.fill(); } }
      for (const [a, b] of [[2, 2], [14, 2], [2, 14], [14, 14]]) { ell(x, a, b, 0.55, 0.55); x.fillStyle = RG(x, a, b, 0.6, ['#e0e0e8', '#6c6c74', '#2c2c34']); x.fill(); }
      if (D3()) { x.globalAlpha = 0.25; for (let i = 0; i < 18; i++) { x.fillStyle = softColor(i & 1 ? '#3c3c44' : '#dcdce4'); x.fillRect(hash2(i, v, 3) * 15, hash2(v, i, 4) * 15, 0.4 + hash2(i, i, v) * 1.6, 0.3); } x.globalAlpha = 1; }
    };
    for (let v = 0; v < 4; v++) T['plate' + v] = mk(x => plate(x, v));
    T.vent = mk(x => { plate(x, 0); rr(x, 3.4, 3.4, 9.2, 9.2, 0.8); x.fillStyle = softColor('#202028'); x.fill(); for (let y = 4.4; y < 12; y += 1.8) { x.fillStyle = LG(x, 0, y, 0, y + 1, ['#7c7c84', '#3c3c44']); x.fillRect(4, y, 8, 1); } });
    for (let f = 0; f < 2; f++) T['light' + f] = mk(x => { plate(x, 0); ell(x, 8, 8, 3.4, 3.4); x.fillStyle = RG(x, 8, 8, 3.5, ['#9c9ca4', '#3c3c44', '#1c1c24']); x.fill(); ell(x, 8, 8, 2.2, 2.2); x.fillStyle = RG(x, 8, 8, 2.3, f ? ['#fcf4c0', '#fcd800', '#a87800'] : ['#fcb8a0', '#d82800', '#600000']); x.fill(); });
    T.girder = mk(x => {
      x.fillStyle = LG(x, 0, 0, 0, 16, ['#5c5c64', '#34343c', '#202028']); x.fillRect(0, 0, 16, 16);
      x.save(); x.beginPath(); x.rect(0, 2.5, 16, 11); x.clip();
      for (let i = -16; i < 20; i += 5) { poly(x, [i, 13.5, i + 2.5, 13.5, i + 13.5, 2.5, i + 11, 2.5]); x.fillStyle = softColor('#fcd800'); x.fill(); }
      x.restore();
      x.fillStyle = LG(x, 0, 0, 0, 2.5, ['#9c9ca4', '#4c4c54']); x.fillRect(0, 0, 16, 2.5); x.fillStyle = LG(x, 0, 13.5, 0, 16, ['#6c6c74', '#24242c']); x.fillRect(0, 13.5, 16, 2.5);
      for (let i = 2; i < 16; i += 4) { ell(x, i, 1.2, 0.45, 0.45); x.fillStyle = softColor('#202028'); x.fill(); ell(x, i, 14.8, 0.45, 0.45); x.fill(); }
    });
    return (this.tiles = T);
  },
  drawPlanet(c, x, y, R, kind) {
    this.planets = this.planets || new Map();
    const key = kind + ':' + R; let e = this.planets.get(key);
    if (!e) this.planets.set(key, e = planetImg(kind, R, BG.seed + kind * 13));
    if (D3()) glow(c, x, y, R * 1.5, kind ? '#e08050' : '#8890b8', 0.22);       // soft atmosphere haze behind the disc
    c.imageSmoothingEnabled = true; c.drawImage(e.img, x - e.N / e.S / 2, y - e.N / e.S / 2, e.N / e.S, e.N / e.S);
    if (kind === 1) { c.save(); c.beginPath(); c.arc(x, y, R, 0, 7); c.clip(); const g = c.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.7, x, y, R * 1.02); g.addColorStop(0, 'rgba(255,170,120,0)'); g.addColorStop(1, 'rgba(255,170,120,0.28)'); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); c.restore(); }
  },
  drawStars(c, list) {
    for (const st of list) {
      const r = [0.35, 0.5, 0.75][st.l], tw = 0.6 + 0.4 * Math.sin(BG.t * 0.07 + st.x * 3);
      c.globalAlpha = tw; c.fillStyle = ['#7c7c9c', '#bcbcdc', '#fcfcfc'][st.l]; c.beginPath(); c.arc(st.x, st.y, r, 0, 7); c.fill();
      if (D3() && st.l === 2) glow(c, st.x, st.y, 3, '#b8f8f8', 0.25);
    }
    c.globalAlpha = 1;
  },
  drawStation(c) {
    const neb = this.nebula(), off = (BG.scroll * 0.1) % H;
    c.imageSmoothingEnabled = true; c.drawImage(neb, 0, off - H, W, H); c.drawImage(neb, 0, off, W, H);
    this.drawStars(c, BG.stars);
    { // a cratered world drifting past far below the station
      const R = 46, span = H + R * 2 + 140, ph = BG.scroll * 0.06, cyc = Math.floor(ph / span), py = (ph - cyc * span) - R - 30;
      this.drawPlanet(c, 40 + hash2(cyc, 3, BG.seed) * (W - 80), py, R, BG.seed > 1500 ? 1 : 0);
    }
    const T = this.stationTiles(), r0 = Math.floor(BG.scroll / TS), rows = Math.ceil(H / TS) + 1;
    // soft drop shadow of the station hull onto space
    for (let kk = 0; kk <= rows; kk++) {
      const r = r0 + kk, sy = H - (r * TS - BG.scroll) - TS;
      for (let col = 0; col < 15; col++) {
        let key = BG.tileAt(col, r); if (!key) continue;
        if (key === 'plate') key = 'plate' + Math.floor(hash2(col, r, 77) * 4);
        c.drawImage(T[key], col * TS, sy, TS, TS);
        if (D3() && key.startsWith('light')) glow(c, col * TS + 8, sy + 8, 7, key === 'light1' ? '#fcd800' : '#d82800', 0.45);
      }
    }
    c.imageSmoothingEnabled = false;
  },
  // ---- clouds (top + side), with ground shadows in top view ----
  cloudImg(cl, side) {
    const key = cl.n * 10 + (side ? 1 : 0); let e = this.clouds.get(key); if (e) return e;
    const R = side ? 6 : 7, w = cl.n * 9 + R * 2 + 6, h = R * 2 + 10, img = newCanvas(w * 2, h * 2), x = img.getContext('2d');
    x.scale(2, 2);
    const puffs = []; for (let i = 0; i < cl.n; i++) puffs.push([R + 3 + i * 9, h / 2 + ((i * 7) % 5) - 2, R * (0.85 + ((i * 37) % 5) * 0.06)]);
    puffs.push([R + 3 + cl.n * 4.5 - 4, h / 2 - R * 0.6, R * 0.8]);
    for (const [px, py, r] of puffs) { x.beginPath(); x.arc(px, py + 1.5, r, 0, 7); x.fillStyle = RG(x, px, py + 1.5, r, ['#dce4f4', '#98a8c8'], 0, -0.2); x.fill(); }
    for (const [px, py, r] of puffs) { x.beginPath(); x.arc(px, py, r * 0.92, 0, 7); x.fillStyle = RG(x, px, py, r, ['#ffffff', '#f4f8ff', '#d0daf0']); x.fill(); }
    const shadow = tintImg(img, '#0c0a14');
    e = { img, shadow, w, h }; this.clouds.set(key, e); return e;
  },
  drawOver(c) {
    this.sync();
    if (BG.stage === 0) {
      c.imageSmoothingEnabled = true;
      for (const cl of BG.clouds) { const e = this.cloudImg(cl, false), x = cl.x - cl.n * 4 - 10, y = cl.y - e.h / 2; c.globalAlpha = 0.18; c.drawImage(e.shadow, x + 16, y + 26, e.w, e.h); }
      c.globalAlpha = GFX === 3 ? 0.92 : 1;
      for (const cl of BG.clouds) { const e = this.cloudImg(cl, false); c.drawImage(e.img, cl.x - cl.n * 4 - 10, cl.y - e.h / 2, e.w, e.h); }
      c.globalAlpha = 1; c.imageSmoothingEnabled = false;
    } else if (BG.stage === 1) {
      for (const m of BG.motes) { c.fillStyle = (m.p > 3) ? '#f878f8' : '#58d854'; c.beginPath(); c.ellipse(m.x, m.y, 0.7, 1.2, 0, 0, 7); c.fill(); if (D3()) glow(c, m.x, m.y, 2.5, m.p > 3 ? '#f878f8' : '#58d854', 0.3); }
    }
  },
  drawOverSide(c) {
    this.sync();
    if (BG.stage === 0) {
      c.imageSmoothingEnabled = true;
      for (const cl of BG.clouds) { const e = this.cloudImg(cl, true); c.drawImage(e.img, cl.x - cl.n * 4 - 9, cl.y - e.h / 2, e.w, e.h); }
      c.imageSmoothingEnabled = false;
    } else if (BG.stage === 1) for (const m of BG.motes) { c.fillStyle = (m.p > 3) ? '#f878f8' : '#58d854'; c.beginPath(); c.ellipse(m.x, m.y, 1.2, 0.7, 0, 0, 7); c.fill(); }
  },

  // ======== side view ========
  contour(c, fn, fromTop) { // filled polygon of a height profile (screen columns)
    c.beginPath(); c.moveTo(0, fromTop ? 0 : SH);
    for (let sx = 0; sx <= SW; sx += 2) { const hgt = fn(BG.scroll + sx); c.lineTo(sx, fromTop ? hgt : SH - hgt); }
    c.lineTo(SW, fromTop ? 0 : SH); c.closePath();
  },
  drawSide(c) {
    this.sync();
    const sc = BG.scroll, st = BG.stage;
    if (st === 0) {
      skySeaHD(c, sc, BG.t);
      const fh = wx => BG.floorH(wx);
      this.contour(c, fh, false); c.fillStyle = LG(c, 0, SH - 44, 0, SH - 12, ['#58d854', '#00a800', '#005800']); c.fill();
      c.strokeStyle = softColor('#b8f8a0'); c.lineWidth = 1; c.beginPath();
      for (let sx = 0; sx <= SW; sx += 2) { const hh = fh(sc + sx); if (hh > 12) c.lineTo(sx, SH - hh + 0.5); else c.moveTo(sx, SH - hh); }
      c.stroke();
      for (let sx = -2; sx < SW + 2; sx += 1) { // bushes on the ridge + palms
        const wx = Math.floor(sc + sx), hh = fh(wx);
        if (hh <= 14) continue;
        if (wx % 7 === 0) { const r = 1.6 + hash2(wx, 1, 9) * 1.6; ell(c, sx, SH - hh, r * 1.3, r); c.fillStyle = RG(c, sx, SH - hh, r * 1.3, ['#58d854', '#00a800', '#004000']); c.fill(); }
        if (wx % 40 === 0 && hash2(Math.floor(wx / 40), 2, BG.seed) < 0.5 && hh > 22) palm(c, sx, SH - hh, hash2(wx, 3, 1));
      }
      c.fillStyle = LG(c, 0, SH - 18, 0, SH - 12, ['#fcf0c8', '#fce4a0', '#b89858']);
      for (let sx = 0; sx < SW; sx += 2) if (fh(sc + sx) > 12) c.fillRect(sx, SH - 17, 2.2, 5);
      c.fillStyle = LG(c, 0, SH - 12, 0, SH, ['#3c78f8', '#1838b8']); c.fillRect(0, SH - 12, SW, 12);
      c.fillStyle = '#fcfcfc';
      for (let kx = 0; kx < 18; kx++) { const x = ((kx * 23 - sc) % SW + SW) % SW, y = SH - 11 + (kx % 3) * 3.5; c.globalAlpha = 0.6 + 0.4 * Math.sin(BG.t * 0.1 + kx); c.beginPath(); c.ellipse(x, y, 3.5, 0.6, 0, 0, 7); c.fill(); }
      c.globalAlpha = 1;
    } else if (st === 1) {
      c.fillStyle = LG(c, 0, 0, 0, SH, ['#180018', '#300030', '#180018']); c.fillRect(0, 0, SW, SH);
      const px = sc * 0.3; // parallax sacs
      for (let i = -1; i < SW / 24 + 2; i++) for (let j = 0; j < SH / 24 + 1; j++) {
        const gx = Math.floor(px / 24) + i, hh = hash2(gx, j, BG.seed); if (hh > 0.3) continue;
        const x = gx * 24 - px + 12, y = j * 24 + 12, r = 4 + hh * 12;
        c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = RG(c, x, y, r, ['#881488', '#480048', '#200020']); c.fill();
      }
      const wallFill = (fromTop) => {
        this.contour(c, wx => fromTop ? BG.ceilH(wx) : BG.floorH(wx), fromTop);
        c.fillStyle = fromTop ? LG(c, 0, 0, 0, 40, ['#300800', '#881400', '#ac7c00', '#fce4a0']) : LG(c, 0, SH - 44, 0, SH, ['#fce4a0', '#ac7c00', '#881400', '#300800']); c.fill();
        c.save(); c.clip(); c.strokeStyle = softColor('#480c00'); c.lineWidth = 0.8; c.beginPath();
        for (let wx = Math.ceil(sc / 6) * 6; wx < sc + SW; wx += 6) { c.moveTo(wx - sc, 0); c.lineTo(wx - sc - 2, SH); }
        c.stroke(); c.restore();
        c.strokeStyle = softColor('#b800bc'); c.lineWidth = 1.6; c.beginPath();
        for (let sx = 0; sx <= SW; sx += 2) { const hh = fromTop ? BG.ceilH(sc + sx) : SH - BG.floorH(sc + sx); sx ? c.lineTo(sx, hh) : c.moveTo(sx, hh); }
        c.stroke();
        for (let wx = Math.ceil(sc / 8) * 8; wx < sc + SW + 8; wx += 8) { // teeth
          const sx = wx - sc, e0 = fromTop ? BG.ceilH(wx) : SH - BG.floorH(wx), dir = fromTop ? 1 : -1;
          poly(c, [sx - 2, e0, sx + 2, e0, sx + 0.4, e0 + dir * 4.2]); c.fillStyle = LG(c, sx - 2, 0, sx + 2, 0, ['#fcfcf0', '#fce4a0', '#ac7c00']); c.fill();
        }
      };
      wallFill(true); wallFill(false);
    } else {
      const neb = this.nebula(), off = (sc * 0.05) % SW;
      c.imageSmoothingEnabled = true;
      c.save(); c.translate(SW, 0); c.rotate(Math.PI / 2); c.drawImage(neb, 0, off - SW, SH, SW); c.drawImage(neb, 0, off, SH, SW); c.restore();
      this.drawStars(c, BG.stars);
      const plx = Math.round(SW - 60 - (sc * 0.03) % (SW + 120)) + 60;
      this.drawPlanet(c, plx, 70, 34, BG.seed > 1500 ? 1 : 0);
      const metalWall = (fromTop) => {
        this.contour(c, wx => fromTop ? BG.ceilH(wx) : BG.floorH(wx), fromTop);
        c.fillStyle = fromTop ? LG(c, 0, 0, 0, 28, ['#3c3c44', '#5c5c64', '#9c9ca4']) : LG(c, 0, SH - 34, 0, SH, ['#bcbcc4', '#7c7c84', '#3c3c44']); c.fill();
        c.save(); c.clip(); c.strokeStyle = softColor('#2c2c34'); c.lineWidth = 0.6; c.beginPath();
        for (let wx = Math.ceil(sc / 16) * 16; wx < sc + SW; wx += 16) { c.moveTo(wx - sc, 0); c.lineTo(wx - sc, SH); }
        c.stroke();
        if (D3()) { c.fillStyle = softColor('#2c2c34'); for (let wx = Math.ceil(sc / 8) * 8; wx < sc + SW; wx += 8) { c.fillRect(wx - sc - 0.3, fromTop ? 2 : SH - 3, 0.6, 0.6); } }
        c.restore();
        c.strokeStyle = softColor(fromTop ? '#fcd800' : '#dcdce4'); c.lineWidth = fromTop ? 1.5 : 0.9; c.setLineDash(fromTop ? [3, 3] : []); c.beginPath();
        for (let sx = 0; sx <= SW; sx += 2) { const hh = fromTop ? BG.ceilH(sc + sx) : SH - BG.floorH(sc + sx); if (fromTop && hh <= 0) { c.moveTo(sx + 2, 0); continue; } sx ? c.lineTo(sx, hh) : c.moveTo(sx, hh); }
        c.stroke(); c.setLineDash([]);
        if (!fromTop) for (let wx = Math.ceil(sc / 48) * 48 + 24; wx < sc + SW; wx += 48) { const sx = wx - sc, y = SH - BG.floorH(wx) + 5, on = (BG.t >> 5) & 1; ell(c, sx, y, 1.3, 1.3); c.fillStyle = on ? '#fcd800' : '#d82800'; c.fill(); if (D3()) glow(c, sx, y, 5, on ? '#fcd800' : '#d82800', 0.5); }
      };
      metalWall(false); metalWall(true);
      c.imageSmoothingEnabled = false;
    }
  }
};
function palm(c, x, y, r) {
  const lean = (r - 0.5) * 6;
  c.strokeStyle = softColor('#7c5000'); c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * 0.2, y - 7, x + lean, y - 13); c.stroke();
  c.strokeStyle = softColor('#ac7c00'); c.lineWidth = 0.4; for (let k = 2; k < 12; k += 2.2) { c.beginPath(); c.moveTo(x + lean * k / 13 - 0.8, y - k); c.lineTo(x + lean * k / 13 + 0.8, y - k - 0.3); c.stroke(); }
  const tx = x + lean, ty = y - 13;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.55, ex = tx + Math.cos(a) * 8, ey = ty + Math.sin(a) * 3 + 4;
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * 5, ty + Math.sin(a) * 5 - 1, ex, ey);
    c.quadraticCurveTo(tx + Math.cos(a) * 4, ty + Math.sin(a) * 4 + 0.8, tx, ty);
    c.fillStyle = i & 1 ? '#00a800' : '#58d854'; c.fill();
  }
  ell(c, tx, ty + 0.6, 1, 0.8); c.fillStyle = '#7c5000'; c.fill();
}
// side-view sky + sea (stage 1, take-off at sea, landing)
function skySeaHD(c, sc, t) {
  c.fillStyle = LG(c, 0, 0, 0, HORIZON, ['#102890', '#1838b8', '#2c5cd8', '#3c8cf0', '#78c8f8', '#c8ecf8']); c.fillRect(0, 0, SW, HORIZON);
  if (D3()) glow(c, 250, 104, 30, '#fce4a0', 0.4);
  c.beginPath(); c.arc(250, 104, 10, 0, 7); c.fillStyle = RG(c, 250, 104, 10, ['#fcfcfc', '#fcf0c8', '#fce4a0'], 0, 0); c.fill();
  for (const [rate, z, col, amp] of [[0.08, 3.3, '#7ca8d8', 40], [0.15, 7.1, '#2c6c58', 70]]) { // far haze islands, nearer islands
    c.beginPath(); c.moveTo(0, HORIZON);
    for (let sx = 0; sx <= SW; sx += 2) { const v = fbm((sc * rate + sx) * 0.02, z, 4242); c.lineTo(sx, HORIZON - Math.max(0, (v - 0.55) * amp)); }
    c.lineTo(SW, HORIZON); c.closePath(); c.fillStyle = col; c.fill();
  }
  c.fillStyle = LG(c, 0, HORIZON, 0, SH, ['#78b0e8', '#3c78f8', '#2c5cd8', '#1838b8', '#102890']); c.fillRect(0, HORIZON, SW, SH - HORIZON);
  for (let y = HORIZON + 2, row = 0; y < SH; y += 3 + row * 0.25, row++) { // waves with perspective
    const rate = 0.3 + (y - HORIZON) / 100, gap = 14 + row * 2.2, off = (sc * rate + row * 7) % gap, len = 1.5 + row * 0.5;
    c.fillStyle = row & 1 ? '#78c8f8' : '#5c9ce8';
    for (let x = -off; x < SW; x += gap) { c.beginPath(); c.ellipse(x + ((row * 5) % 12), y, len, 0.35 + row * 0.03, 0, 0, 7); c.fill(); }
  }
  c.fillStyle = '#fcfcf0'; // sun glitter column
  for (let i = 0; i < 18; i++) { const y = HORIZON + 2 + i * 5, wob = Math.sin(t * 0.2 + i * 1.3); c.globalAlpha = 0.35 + 0.35 * wob; c.fillRect(250 - 6 - i * 0.5 + wob * 2, y, 12 + i, 0.7); }
  c.globalAlpha = 1;
}

// ---- HD bosses (graphics 2/3, top view) ------------------------------------------------------
// Static hull = cached vector art; moving parts (turrets, eyes, mouth, cores, legs) are drawn live on top.
const BK = (c, fill, out = '#0a060c', lw = 0.7) => { c.fillStyle = fill; c.fill(); if (out) { c.strokeStyle = out; c.lineWidth = lw; c.stroke(); } };
const BOSSART = {};
function leviBody() {
  return artCanvas(112, 96, c => {
    sym(c, [0, -40, 44, -40, 52, -31, 52, 14, 42, 32, 20, 41, 0, 45]); BK(c, LG(c, -52, 0, 52, 0, ['#2c3550', '#6c7a98', '#6c7a98', '#2c3550']), '#06080e', 1.1);
    const deck = [0, -36, 40, -36, 47, -28, 47, 12, 38, 29, 18, 37, 0, 41];
    sym(c, deck); BK(c, LG(c, 0, -36, 0, 41, ['#b4c0d8', '#8794b2', '#5e6c88']), '#222a40', 0.6);
    c.save(); sym(c, deck); c.clip();
    c.strokeStyle = 'rgba(20,28,50,0.45)'; c.lineWidth = 0.35; c.beginPath();
    for (let y = -30; y < 42; y += 7) { c.moveTo(-50, y); c.lineTo(50, y); }
    for (const x of [-32, -16, 16, 32]) { c.moveTo(x, -38); c.lineTo(x, 42); }
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); for (let y = -29.5; y < 42; y += 7) { c.moveTo(-50, y); c.lineTo(50, y); } c.stroke();
    c.restore();
    rr(c, -9, -38, 18, 60, 3); BK(c, LG(c, -9, 0, 9, 0, ['#566480', '#e4ebf8', '#566480']), '#1c2338', 0.7);
    rr(c, -13, -32, 26, 18, 3); BK(c, LG(c, 0, -32, 0, -14, ['#8c98b4', '#4a5674', '#2a3248']), '#0c1020', 0.8);
    rr(c, -10.5, -29, 21, 5, 1); BK(c, '#0c1428', null);
    ell(c, 0, -5, 5, 5); BK(c, RG(c, 0, -5, 5, ['#ffffff', '#b8c4dc', '#5a6884']), '#1c2338', 0.6); hilite(c, -1.5, -6.5, 2, 1.4, 0.8);
    for (const j of [-24, -8, 28]) for (const s of [-1, 1]) { rr(c, s * 44 - 3.5, j, 7, 6, 1.2); BK(c, LG(c, 0, j, 0, j + 6, ['#7a86a2', '#2c344c']), '#080a12', 0.5); ell(c, s * 44, j + 3, 1.1, 1.1); BK(c, '#ff3820', null); }
    for (const s of [-1, 1]) { ell(c, s * 34, 4, 12.5, 12.5); BK(c, RG(c, s * 34, 4, 12.5, ['#3a4258', '#161a28']), '#06080e', 0.8); }
    ell(c, 0, 22, 12.5, 12.5); BK(c, RG(c, 0, 22, 12.5, ['#3a4258', '#161a28']), '#06080e', 0.8);
    poly(c, [-8, 31, 0, 37, 8, 31, 8, 33.5, 0, 39.5, -8, 33.5]); BK(c, '#d82800', null);
    for (const x of [-24, 0, 24]) { rr(c, x - 5, -44.5, 10, 5, 1.2); BK(c, '#1c2030', '#06080e', 0.6); ell(c, x, -43.5, 3.4, 1.4); BK(c, RG(c, x, -43.5, 3.4, ['#ffffff', '#ffc040', '#ff5010']), null); if (D3()) glow(c, x, -45, 7, '#ff9030', 0.7); }
    rivets(c, [-46, -30, 46, -30, -46, 8, 46, 8, -34, 33, 34, 33, -18, -34, 18, -34]);
  });
}
function hiveBody() {
  return artCanvas(130, 112, c => {
    for (let k = -2; k <= 2; k++) { const x = k * 10, y = -42 + Math.abs(k) * 2.4; poly(c, [x - 3.4, y, x, y - 12 + Math.abs(k) * 1.6, x + 3.4, y]); BK(c, LG(c, x - 3.4, 0, x + 3.4, 0, ['#fff4d8', '#d8bc84', '#7c5a30']), '#2a1808', 0.6); }
    const body = (rx, ry) => { c.beginPath(); for (let i = 0; i <= 56; i++) { const a = i / 56 * Math.PI * 2, f = 1 + 0.045 * Math.sin(a * 6) + 0.03 * Math.cos(a * 9); const px = Math.cos(a) * rx * f, py = Math.sin(a) * ry * f; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); };
    body(58, 44); BK(c, RG(c, 0, 0, 62, ['#f08cf0', '#b030b8', '#6a1070', '#26002c'], -0.15, -0.5), '#12001a', 1.1);
    c.save(); body(58, 44); c.clip();
    for (let i = 0; i < 6; i++) { const y = -34 + i * 12.5; c.strokeStyle = 'rgba(28,0,40,0.75)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-60, y); c.quadraticCurveTo(0, y + 11, 60, y); c.stroke(); c.strokeStyle = 'rgba(255,170,255,0.32)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-60, y - 1.6); c.quadraticCurveTo(0, y + 9.4, 60, y - 1.6); c.stroke(); }
    c.restore();
    sym(c, [0, -44, 5, -34, 7, 0, 5, 30, 0, 36]); BK(c, LG(c, -7, 0, 7, 0, ['#5c0a62', '#f6a0f6', '#5c0a62']), '#1c0024', 0.7);
    c.strokeStyle = 'rgba(255,160,240,0.5)'; c.lineWidth = 0.55; c.lineCap = 'round';
    for (const s of [-1, 1]) for (const v of [[5, -30, 22, -22, 30, -6], [6, -4, 22, 2, 36, 12], [5, 20, 24, 30, 42, 24]]) { c.beginPath(); c.moveTo(s * v[0], v[1]); c.quadraticCurveTo(s * v[2], v[3], s * v[4], v[5]); c.stroke(); }
    for (const [x, y, r] of [[-27, -26, 4.6], [27, -28, 4], [-45, 14, 4.2], [44, 10, 4.8], [-26, 34, 3.6], [-14, -36, 3], [16, -37, 3.2]]) { ell(c, x, y, r, r); BK(c, RG(c, x, y, r, ['#ffd0ff', '#d040d8', '#580a64']), '#18001e', 0.5); hilite(c, x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.3, 0.8); }
    for (const s of [-1, 1]) { ell(c, s * 36, -2, 13.5, 13.5); BK(c, RG(c, s * 36, -2, 13.5, ['#c050c8', '#561060', '#1c0024']), '#10001a', 0.9); }
    ell(c, 0, 26, 17, 11); BK(c, RG(c, 0, 26, 17, ['#d058d8', '#6a1272', '#22002a']), '#10001a', 0.9);
  });
}
function citBody() {
  return artCanvas(132, 96, c => {
    sym(c, [0, -42, 39, -42, 64, 0, 39, 42, 0, 42]); BK(c, LG(c, -64, 0, 64, 0, ['#2a3248', '#6a789a', '#98a6c4', '#6a789a', '#2a3248']), '#060810', 1.2);
    const deck = [0, -37, 35, -37, 57, 0, 35, 37, 0, 37];
    sym(c, deck); BK(c, LG(c, 0, -37, 0, 37, ['#b0bcd6', '#8794b2', '#66738e']), '#1e263c', 0.6);
    c.save(); sym(c, deck); c.clip();
    c.strokeStyle = 'rgba(18,26,48,0.45)'; c.lineWidth = 0.35; c.beginPath();
    for (let y = -34; y < 40; y += 7) { c.moveTo(-60, y); c.lineTo(60, y); }
    for (const x of [-48, -36, 36, 48]) { c.moveTo(x, -40); c.lineTo(x, 40); }
    c.stroke(); c.restore();
    c.save(); c.setLineDash([3, 2.5]); c.strokeStyle = '#fcd800'; c.lineWidth = 1.3;
    for (const s of [-1, 1]) for (const e of [[64, 0, 39, 42], [64, 0, 39, -42]]) { c.beginPath(); c.moveTo(s * (e[0] - 3.2), e[1] * 0.93); c.lineTo(s * (e[2] - 1.5), e[3] * 0.93); c.stroke(); }
    c.restore();
    rr(c, -30, -34, 60, 66, 5); BK(c, LG(c, -30, 0, 30, 0, ['#1c2238', '#46527a', '#1c2238']), '#080a14', 0.9);
    rr(c, -26, -31, 52, 5.5, 1.5); BK(c, '#0a1030', null);
    for (let k = 0; k < 6; k++) { rr(c, -25 + k * 8.7, -30, 6.2, 3.4, 0.8); BK(c, LG(c, 0, -30, 0, -26.6, ['#bdf0ff', '#2c90ff']), null); if (D3()) glow(c, -22 + k * 8.7, -28.3, 5, '#38a8ff', 0.5); }
    ell(c, 0, 10, 16.5, 16.5); BK(c, RG(c, 0, 10, 16.5, ['#3c4668', '#12182c']), '#04060c', 0.9);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; ell(c, Math.cos(a) * 14.4, 10 + Math.sin(a) * 14.4, 0.8, 0.8); BK(c, '#8a96b4', null); }
    for (const s of [-1, 1]) {
      ell(c, s * 44, 18, 12.5, 12.5); BK(c, RG(c, s * 44, 18, 12.5, ['#3a4668', '#10162a']), '#04060c', 0.9);
      rr(c, s * 22 - 9.5, -25.5, 19, 19, 2); BK(c, LG(c, 0, -25, 0, -6, ['#4a5678', '#161c30']), '#04060c', 0.9);
      c.strokeStyle = '#c8d2e8'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(s * 50, -20); c.lineTo(s * 58, -44); c.stroke(); ell(c, s * 58, -44.4, 1.1, 1.1); BK(c, '#ff4020', null);
      rr(c, s * 60 - 2.6, -3.4, 5.2, 6.8, 1.2); BK(c, '#3a2c08', '#06080e', 0.5);
    }
    rivets(c, [-56, -10, 56, -10, -56, 10, 56, 10, -26, 36, 26, 36, -26, -38, 26, -38]);
  });
}
function bossBody(kind) {
  const key = kind + ':' + GFX; let a = BOSSART[key];
  if (!a) { a = BOSSART[key] = [leviBody, hiveBody, citBody][kind](); a.shadow = tintImg(a.img, '#0c0a14'); }
  return a;
}
function bossTurret(c, x, y, p, pal) {
  const r = p.r;
  if (!p.alive) {
    ell(c, x, y, r, r); BK(c, RG(c, x, y, r, ['#4a4440', '#1a181c', '#0a0a0e']), '#000', 0.6);
    if ((G.t >> 3) & 1) { glow(c, x + 1, y, 6, '#ff8a20', 0.7); } return;
  }
  ell(c, x, y, r + 0.8, r + 0.8); BK(c, LG(c, x - r, y - r, x + r, y + r, ['#9aa4ba', '#3c4560', '#141826']), '#04060c', 0.7);
  c.save(); c.translate(x, y); c.rotate(p.ang);
  rr(c, 1, -1.8, r + 6.5, 3.6, 1.4); BK(c, LG(c, 0, -1.8, 0, 1.8, [pal.bh, pal.b, '#14161e']), '#04060c', 0.5);
  rr(c, r + 4.4, -2.5, 2.8, 5, 0.9); BK(c, '#1c2030', '#04060c', 0.4);
  c.restore();
  ell(c, x, y, r - 2, r - 2); BK(c, RG(c, x, y, r - 2, [pal.hi, pal.dome, pal.ring]), '#04060c', 0.6);
  hilite(c, x - 2.2, y - 2.6, 3, 2, 0.85);
  if (D3()) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.4; ell(c, x + Math.cos(a) * (r - 0.4), y + Math.sin(a) * (r - 0.4), 0.45, 0.45); BK(c, '#1c2030', null); }
}
function bossFlash(c, x, y, r, p) { if (p.flash > 0 && p.alive) { c.save(); c.globalAlpha = 0.75; ell(c, x, y, r, r); c.fillStyle = '#fff'; c.fill(); c.restore(); } }
function bossCoreOpenGlow(c, x, y, r, hot) {
  const pr = ((G.t >> 3) & 1) * 0.8;
  ell(c, x, y, r, r); BK(c, RG(c, x, y, r, [hot[0], hot[1], hot[2], hot[3]]), hot[4], 0.8);
  ell(c, x, y, r * 0.5 + pr, r * 0.5 + pr); BK(c, RG(c, x, y, r * 0.5, ['#ffffff', hot[0], hot[1]]), null);
  if (D3()) glow(c, x, y, r * 2.4, hot[1], 0.7);
}
function drawBossHD(c, b) {
  const t = G.t, X = b.x, Y = b.y, open = coreOpen(b), k = b.stage, art = bossBody(k);
  c.save(); c.imageSmoothingEnabled = true; c.lineJoin = 'round'; c.lineCap = 'round';
  if (k === 1) { // legs under the body
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const a = Math.sin(t * 0.08 + i) * 4, rx = X + s * (20 + i * 10), ry = Y + 30, kx = X + s * (28 + i * 13) + a, ky = Y + 46 + i * 3, tx = kx + s * 5 + a * 0.5, ty = ky + 12;
      for (const [col, w] of [['#12001a', 4.4], ['#8a1a92', 3.2], ['#e070e8', 1.1]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(rx, ry); c.quadraticCurveTo((rx + kx) / 2 + s * 4, (ry + ky) / 2 + 2, kx, ky); c.lineTo(tx, ty); c.stroke(); }
      ell(c, kx, ky, 2, 2); BK(c, '#c040c8', '#12001a', 0.5);
    }
  }
  c.save(); c.globalAlpha = 0.2; c.drawImage(art.shadow, X - art.w / 2 + 6, Y - art.h / 2 + 10, art.w, art.h); c.restore();
  c.drawImage(art.img, X - art.w / 2, Y - art.h / 2, art.w, art.h);
  if (k === 0) {
    for (let i = 0; i < 4; i++) { rr(c, -10 + X + i * 5.4, Y - 28, 4, 2.4, 0.6); c.fillStyle = (t >> 4) % 4 === i ? '#ffffff' : '#46c8ff'; c.fill(); }
    if (D3()) glow(c, X, Y - 27, 12, '#46c8ff', 0.35);
    for (const p of b.parts) {
      const x = X + p.dx, y = Y + p.dy;
      if (p.kind === 'turret') bossTurret(c, x, y, p, { hi: '#ffffff', dome: '#a8b4cc', ring: '#3a4260', b: '#8c98b0', bh: '#e8eef8' });
      else if (p.alive) {
        if (!open) { ell(c, x, y, p.r, p.r); BK(c, RG(c, x, y, p.r, ['#a8b2c8', '#5a6580', '#1e2438']), '#04060c', 0.8); c.strokeStyle = '#141828'; c.lineWidth = 0.6; c.beginPath(); for (let j = -6; j <= 6; j += 3) { c.moveTo(x - 7.5, y + j); c.lineTo(x + 7.5, y + j); } c.stroke(); }
        else bossCoreOpenGlow(c, x, y, p.r, ['#fcd800', '#ff7820', '#d82800', '#601000', '#200400']);
      }
      bossFlash(c, x, y, p.r, p);
    }
  } else if (k === 1) {
    for (const p of b.parts) {
      const x = X + p.dx, y = Y + p.dy;
      if (p.kind === 'eye') {
        if (!p.alive) { ell(c, x, y, p.r - 2, p.r - 2); BK(c, RG(c, x, y, p.r, ['#3a1830', '#0e0210']), '#000', 0.6); if ((t >> 3) & 1) glow(c, x, y, 7, '#ff6a20', 0.5); continue; }
        ell(c, x, y, p.r, p.r); BK(c, RG(c, x, y, p.r, ['#f6ffd8', '#a8e070', '#2a8a2a', '#0c3a0c']), '#06140a', 0.8);
        const a = aimAt(x, y), ix = x + Math.cos(a) * 3, iy = y + Math.sin(a) * 3;
        ell(c, ix, iy, 5.6, 5.6); BK(c, RG(c, ix, iy, 5.6, ['#f4ff70', '#58c030', '#146014']), '#06140a', 0.5);
        ell(c, ix, iy, 2.6, 2.6); BK(c, '#000', null);
        hilite(c, x - 3.4, y - 4, 2.6, 1.9, 0.95);
        if (D3()) glow(c, x, y, 16, '#58ff58', 0.22);
        c.strokeStyle = 'rgba(210,40,60,0.55)'; c.lineWidth = 0.35; c.beginPath(); for (const q of [0.6, 2.2, 3.8, 5.3]) { c.moveTo(x + Math.cos(q) * p.r, y + Math.sin(q) * p.r); c.lineTo(x + Math.cos(q) * (p.r - 4), y + Math.sin(q) * (p.r - 4)); } c.stroke();
      } else if (p.alive) {
        const op = open ? 6 + ((t >> 2) & 3) : 1;
        if (open && D3()) glow(c, x, y, 22, '#ff5a20', 0.5);
        rr(c, x - 13, y - op - 1.5, 26, op * 2 + 3, Math.min(6, op + 1.5)); BK(c, '#240028', '#0a0010', 0.8);
        rr(c, x - 11, y - op, 22, op * 2, Math.min(5, op)); BK(c, open ? RG(c, x, y, 12, ['#fff0a0', '#ff5018', '#6a0808']) : LG(c, 0, y - op, 0, y + op, ['#7a1a82', '#3a0a40']), null);
        c.fillStyle = '#fff6e0';
        for (let q = -9; q <= 9; q += 4.5) {
          poly(c, [x + q - 1.6, y - op, x + q + 1.6, y - op, x + q, y - op + 3.2]); c.fill();
          poly(c, [x + q - 1.6 + 2.2, y + op, x + q + 1.6 + 2.2, y + op, x + q + 2.2, y + op - 3.2]); c.fill();
        }
      }
      bossFlash(c, x, y, p.r, p);
    }
  } else {
    for (const s of [-1, 1]) { ell(c, X + s * 58, Y - 0.2, 2.2, 2.2); c.fillStyle = ((t >> 3) & 1) ^ (s > 0 ? 1 : 0) ? '#ffd800' : '#d82800'; c.fill(); if (D3()) glow(c, X + s * 58, Y, 7, '#ffb000', 0.55); }
    for (const p of b.parts) {
      const x = X + p.dx, y = Y + p.dy;
      if (p.kind === 'cannon') bossTurret(c, x, y, p, { hi: '#d4f0ff', dome: '#3c82f4', ring: '#0c1a80', b: '#b8c6e4', bh: '#f0f6ff' });
      else if (p.kind === 'pod') {
        if (!p.alive) { rr(c, x - 8, y - 8, 16, 16, 2); BK(c, '#1c1a20', '#000', 0.6); if ((t >> 3) & 1) glow(c, x, y, 7, '#ff8a20', 0.6); continue; }
        const o = (t % 150) > 120 ? 4 : 1;
        rr(c, x - 8, y - 8, 16, 16, 2); BK(c, '#14061c', '#04060c', 0.7);
        rr(c, x - 7, y - o, 14, o * 2, 0.6); BK(c, LG(c, 0, y - o, 0, y + o, ['#fff4a0', '#ffc800', '#ff8a00']), null);
        if (o > 2 && D3()) glow(c, x, y, 12, '#ffc030', 0.6);
        rr(c, x - 7, y - 7, 14, 7 - o, 1.2); BK(c, LG(c, 0, y - 7, 0, y - o, ['#f070f8', '#a020b4', '#5a0e70']), '#1c0626', 0.5);
        rr(c, x - 7, y + o, 14, 7 - o, 1.2); BK(c, LG(c, 0, y + o, 0, y + 7, ['#c040d0', '#7a1090', '#44095a']), '#1c0626', 0.5);
      } else if (p.alive) {
        if (!open) {
          ell(c, x, y, p.r, p.r); BK(c, RG(c, x, y, p.r, ['#aab4cc', '#58647e', '#1c2236']), '#04060c', 0.9);
          c.strokeStyle = '#10142a'; c.lineWidth = 0.55; c.beginPath(); for (let j = -9; j <= 9; j += 3) { const hh = Math.sqrt(Math.max(0, p.r * p.r - j * j)) - 0.8; c.moveTo(x + j, y - hh); c.lineTo(x + j, y + hh); } c.stroke();
          hilite(c, x - 3.5, y - 4, 3.6, 2.4, 0.5);
        } else {
          ell(c, x, y, p.r + 1.5, p.r + 1.5); BK(c, '#080e50', '#04060c', 0.8);
          bossCoreOpenGlow(c, x, y, p.r, ['#e8fcff', '#3ca8ff', '#0a3cd8', '#060c64', '#04083c']);
          for (let q = 0; q < 3; q++) { const a = b.spin + q * 2.094, sx = x + Math.cos(a) * (p.r + 4.5), sy = y + Math.sin(a) * (p.r + 4.5); ell(c, sx, sy, 1.5, 1.5); BK(c, RG(c, sx, sy, 1.5, ['#ffffff', '#58c0ff']), null); if (D3()) glow(c, sx, sy, 5, '#58c0ff', 0.7); }
        }
      }
      bossFlash(c, x, y, p.r, p);
    }
  }
  c.restore();
}
