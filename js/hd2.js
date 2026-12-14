'use strict';
// ---------------------------------------------------------------------------
// Mechanically-plausible aircraft art (graphics 2/3). Overrides the first-pass ART.* entries
// from hd.js. Every aircraft is built from real hardware: ramp intakes with bleed slots,
// rotary cannon muzzles, petal-ring afterburner nozzles, hardpoints with missiles / rocket
// pods / bombs, flap + aileron hinges, canted fins, canopies with frames and seats.
// Authoring convention: top views are drawn NOSE UP (-y); enemies are flipped to face down.
// ---------------------------------------------------------------------------
const mx = (a, s) => s > 0 ? a : mirrorX(a);
function both(fn) { return c => { for (const s of [1, -1]) fn(c, s); }; }
function flipDown(c, fn) { c.save(); c.scale(1, -1); fn(); c.restore(); }
function box(c, pts, col = '#202028', lw = 0.14) { lines(c, [pts], col, lw); }

// afterburner nozzle seen from behind/above: collar, convergent petals, glowing throat
function nozzle(c, x, y, rx, ry, hot = ['#ffffff', '#ffc050', '#ff5010']) {
  ell(c, x, y, rx + 0.4, ry + 0.35); paint(c, LG(c, x - rx, 0, x + rx, 0, ['#a0a0ac', '#4a4a56', '#15151c']), '#06060a');
  ell(c, x, y, rx, ry); paint(c, '#16161c', null);
  c.strokeStyle = softColor('#8a8a98'); c.lineWidth = 0.13; c.beginPath();
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; c.moveTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry); c.lineTo(x + Math.cos(a) * rx * 0.66, y + Math.sin(a) * ry * 0.66); }
  c.stroke();
  ell(c, x, y, rx * 0.62, ry * 0.62); paint(c, RG(c, x, y, rx * 0.62, hot, 0, 0), null);
  if (D3()) glow(c, x, y + ry * 0.6, rx * 3.4, hot[1], 0.5);
}
// short-range / medium-range AAM, nose toward -y
function aam(c, x, y, len, acc = '#d83820') {
  rr(c, x - 0.4, y, 0.8, len, 0.38); paint(c, LG(c, x - 0.4, 0, x + 0.4, 0, ['#f6f6fa', '#b6b6c0', '#686874']), '#1a1a22');
  poly(c, [x - 0.4, y + 0.5, x, y - 0.9, x + 0.4, y + 0.5]); paint(c, '#2a2a34', null);
  c.fillStyle = softColor(acc); c.fillRect(x - 0.4, y + len * 0.35, 0.8, 0.3); c.fillRect(x - 0.4, y + len * 0.7, 0.8, 0.25);
  for (const s of [-1, 1]) { poly(c, [x + s * 0.4, y + len - 1.4, x + s * 1.25, y + len + 0.1, x + s * 0.4, y + len]); paint(c, '#8a8a96', '#1a1a22'); }
  rr(c, x - 0.22, y + len, 0.44, 0.5, 0.2); paint(c, '#ff9030', null);
}
// 6-barrel rotary cannon muzzle (M61 / GAU-8 style) seen end-on
function muzzle(c, x, y, r) {
  ell(c, x, y, r, r); paint(c, RG(c, x, y, r, ['#6c6c78', '#2a2a32', '#0c0c10']), '#05050a');
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ell(c, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.2, r * 0.2); paint(c, '#030306', null); }
  ell(c, x, y, r * 0.2, r * 0.2); paint(c, '#9a9aa6', null);
}
// ramp intake trunk on the right of the fuselage (mirror for the left): raked lip, dark throat, bleed slots
function intake(c, s, x0, x1, y0, y1, col) {
  const trunk = [x0, y0 + 0.6, x1, y0 - 0.5, x1, y1, x0, y1 + 0.6];
  poly(c, mx(trunk, s)); paint(c, LG(c, -x1, 0, x1, 0, metal(col, 0.8)));
  poly(c, mx([x0 + 0.1, y0 + 0.55, x1 - 0.1, y0 - 0.45, x1 - 0.1, y0 + 0.5, x0 + 0.1, y0 + 1.5], s)); paint(c, '#0a0a10', null); // dark throat
  lines(c, [mx([x0, y0 + 0.6, x1, y0 - 0.5], s)], '#e4e8f2', 0.22);                                                         // bright raked lip
  const bl = []; for (let y = y0 + 2.4; y < y1 - 0.6; y += 1.15) bl.push(mx([x0 + 0.3, y, x1 - 0.3, y], s));
  lines(c, bl, '#1a1c28', 0.1);                                                                                              // bleed / boundary-layer slots
}

const HD2 = {
  // twin-engine air-superiority fighter (F-15 / Su-27 lineage), nose up
  player: () => artCanvas(27, 29, c => {
    const M = metal(PJ.hull), D = metal(PJ.dk);
    for (const s of [1, -1]) { // canted twin vertical fins
      poly(c, mx([2.8, 2.4, 3.9, 2.4, 5.5, 10.6, 4.3, 11.4], s)); paint(c, LG(c, -6, 0, 6, 0, [PJ.hl, PJ.dk, PJ.deep]));
      lines(c, [mx([3.5, 4.4, 4.8, 10.2], s)], '#141c2c', 0.13); lines(c, [mx([3.2, 3.2, 4.7, 9.6], s)], PJ.red, 0.38);
      ell(c, s * 5.3, 11.2, 0.3, 0.3); paint(c, s > 0 ? '#ff4040' : '#40ff70', null);
    }
    for (const s of [1, -1]) { // all-moving stabilators with pivot boss
      poly(c, mx([2.6, 7.6, 8.8, 11.2, 8.8, 13.2, 3.0, 12.6], s)); paint(c, LG(c, -9, 0, 9, 0, M));
      lines(c, [mx([3.6, 9.0, 8.4, 11.9], s)], '#1c2438', 0.12); ell(c, s * 3.4, 9.4, 0.55, 0.55); paint(c, '#262e44', '#0a0c14');
    }
    for (const s of [1, -1]) { // swept wing: LE slat, flap + aileron hinges, fence, tip rail
      poly(c, mx([3.4, -3.8, 12.5, 3.0, 12.5, 6.5, 3.6, 8.8], s)); paint(c, LG(c, -13, -4, 13, 6, M));
      poly(c, mx([3.5, -3.7, 12.4, 2.9, 12.4, 3.7, 3.6, -2.8], s)); paint(c, LG(c, -13, 0, 13, 0, [PJ.hl, PJ.hull]), null);
      lines(c, [mx([4.2, 6.9, 9.2, 6.0], s), mx([9.4, 5.9, 12.4, 5.3], s), mx([9.4, 5.6, 9.6, 6.7], s), mx([7.4, 0.9, 7.7, 5.9], s), mx([4.0, -1.6, 11.6, 4.6], s)], '#222a40', 0.13);
      poly(c, mx([10.9, 2.0, 12.5, 3.0, 12.5, 6.5, 10.6, 6.8], s)); paint(c, LG(c, -13, 0, 13, 0, [PJ.red2, PJ.red, shadeHex(PJ.red, 0.55)]), null);
      aam(c, s * 7.9, -1.6, 5.4, '#d83820'); aam(c, s * 12.2, 0.8, 5.6, '#ffffff');                                    // underwing AAM + wingtip rail AAM
    }
    for (const s of [1, -1]) poly(c, mx([1.2, -8.2, 3.7, -4.0, 2.0, -3.2], s)), paint(c, LG(c, -4, 0, 4, 0, M));      // LERX
    for (const s of [1, -1]) intake(c, s, 1.8, 4.2, -5.4, 4.6, PJ.dk);
    sym(c, [0, -12.4, 0.7, -10.4, 1.5, -7.4, 2.1, -3.8, 2.3, 3, 2.5, 9, 2.4, 12.8, 0, 12.8]); paint(c, LG(c, -2.5, 0, 2.5, 0, M));
    rr(c, -3.8, 9, 7.6, 4.6, 1.2); paint(c, LG(c, 0, 9, 0, 13.6, [PJ.dk, PJ.deep]));                                       // engine bay boat-tail
    sym(c, [0, -12.4, 0.7, -10.4, 1.0, -8.6, 0, -8.6]); paint(c, LG(c, -1, 0, 1, 0, [PJ.dk, '#2a3042', PJ.deep]), null); // radome
    lines(c, [[0, -12.4, 0, -13.6]], '#c8ccd8', 0.2);                                                                      // pitot boom
    rr(c, -2.0, -8.3, 0.9, 2.8, 0.4); paint(c, LG(c, -2, 0, -1, 0, [PJ.hl, PJ.hull]), '#10141e'); muzzle(c, -1.55, -8.3, 0.46); // M61 gun blister + muzzle
    box(c, [-1.1, 3.2, 1.1, 3.2, 1.1, 6.0, -1.1, 6.0, -1.1, 3.2], '#1c2438', 0.12);                                          // airbrake
    ell(c, 0, -4.5, 1.45, 3.4); paint(c, '#161a28', '#06080e');
    ell(c, 0, -4.5, 1.12, 3.05); paint(c, LG(c, 0, -7.4, 0, -1.6, ['#bfe6ff', '#4a74e0', '#142060']), null);
    ell(c, 0, -3.9, 0.5, 0.6); paint(c, '#0c0e18', null); rr(c, -0.5, -3.4, 1.0, 0.45, 0.2); paint(c, '#0c0e18', null);   // pilot + seat
    lines(c, [[-1.1, -5.9, 1.1, -5.9], [0, -7.4, 0, -1.6]], '#10141e', 0.14); hilite(c, -0.5, -6.3, 0.5, 1.4, 0.75);
    poly(c, [-1.5, 0.4, 0, -0.6, 1.5, 0.4, 1.3, 1.1, 0, 0.1, -1.3, 1.1]); paint(c, PJ.red, null);
    lines(c, [[0, -1.2, 0, 9.0], [-2.4, 7.6, 2.4, 7.6]], '#222a40', 0.13);
    rivets(c, [-1.9, 1.8, 1.9, 1.8, -2.0, 8.0, 2.0, 8.0, 7.2, 3.8, -7.2, 3.8]);
    for (const s of [1, -1]) nozzle(c, s * 1.95, 12.6, 1.3, 0.72);
    lines(c, [[0, 13.0, 0, 14.0]], '#15151c', 0.22);                                                                        // arrestor hook
  }),
  // interceptor: delta wing + canards, twin tails, side intakes, wingtip rails (drawn nose up, then flipped)
  dart: v => artCanvas(19, 21, c => {
    const V = EVAR[v], M = metal(V.hull); flipDown(c, () => {
      for (const s of [1, -1]) {
        poly(c, mx([2.3, 3.0, 3.1, 3.0, 4.3, 9.0, 3.4, 9.6], s)); paint(c, LG(c, -5, 0, 5, 0, metal(V.dark)));                   // canted fin
        lines(c, [mx([2.9, 4.2, 3.8, 8.6], s)], V.acc, 0.3);
        poly(c, mx([1.4, 5.6, 5.6, 8.4, 5.6, 9.6, 1.6, 9.0], s)); paint(c, LG(c, -6, 0, 6, 0, M));                                 // tailplane
        poly(c, mx([1.6, -2.8, 8.6, 5.2, 8.6, 7.0, 1.8, 6.4], s)); paint(c, LG(c, -9, -2, 9, 6, M));                               // delta wing
        poly(c, mx([2.4, -2.2, 8.5, 4.9, 8.5, 5.5, 2.6, -1.4], s)); paint(c, LG(c, -9, 0, 9, 0, [V.hull, shadeHex(V.hull, 0.7)]), null);
        lines(c, [mx([2.6, 5.2, 8.4, 6.0], s), mx([5.0, 1.0, 5.4, 6.2], s)], V.dark, 0.12);                                       // elevon hinge + fence
        poly(c, mx([6.8, 3.0, 8.6, 5.2, 8.6, 7.0, 6.4, 6.6], s)); paint(c, LG(c, -9, 0, 9, 0, [V.acc2, V.acc, shadeHex(V.acc, 0.55)]), null);
        aam(c, s * 8.2, 2.2, 4.8, V.acc);                                                                                           // wingtip rail missile
        poly(c, mx([1.3, -6.8, 3.4, -5.0, 1.5, -4.6], s)); paint(c, LG(c, -4, 0, 4, 0, M));                                         // canard
        intake(c, s, 1.5, 3.4, -3.8, 1.4, V.dark);
      }
      sym(c, [0, -10.4, 0.6, -8.6, 1.2, -5.4, 1.8, -1, 2.0, 5, 1.8, 9.4, 0, 9.4]); paint(c, LG(c, -2.1, 0, 2.1, 0, M));
      sym(c, [0, -10.4, 0.55, -8.8, 0.8, -7.4, 0, -7.4]); paint(c, LG(c, -1, 0, 1, 0, metal(V.dark)), null);                       // radome
      lines(c, [[0, -10.4, 0, -11.4]], '#c8ccd8', 0.18);
      ell(c, 0, -4.6, 0.95, 2.3); paint(c, '#161824', '#06080e'); ell(c, 0, -4.6, 0.7, 2.0); paint(c, LG(c, 0, -6.6, 0, -2.8, [shadeHex(V.glass, 1.6), V.glass, shadeHex(V.glass, 0.3)]), null);
      lines(c, [[-0.8, -5.2, 0.8, -5.2], [0, -6.5, 0, -2.9]], '#10141e', 0.12); hilite(c, -0.3, -5.6, 0.35, 0.9, 0.7);
      rr(c, -2.7, 4.5, 5.4, 4.2, 1); paint(c, LG(c, 0, 4.5, 0, 8.7, [V.dark, shadeHex(V.dark, 0.5)]));                              // engine bay
      lines(c, [[-1.2, -1.2, 1.2, -1.2], [-1.4, 3.0, 1.4, 3.0]], V.dark, 0.12);
      muzzle(c, 1.05, -7.0, 0.3);                                                                                                  // nose gun port
      for (const s of [1, -1]) nozzle(c, s * 1.0, 9.8, 0.95, 0.55, ['#ffffff', V.acc2, V.acc]);
    });
  }),
  // armoured ground-attack gunship (A-10 lineage): nose rotary cannon, bathtub cockpit, pylon engines, H-tail
  gunship: v => artCanvas(31, 25, c => {
    const V = EVAR[v], M = metal(V.hull), D = metal(V.dark); flipDown(c, () => {
      for (const s of [1, -1]) { // H-tail
        poly(c, mx([2.0, 8.6, 9.8, 8.8, 9.8, 11.0, 2.2, 11.2], s)); paint(c, LG(c, -10, 0, 10, 0, M));
        poly(c, mx([8.8, 6.6, 9.8, 6.6, 9.8, 11.8, 8.8, 11.8], s)); paint(c, LG(c, -11, 0, 11, 0, D));                              // twin end fins
        lines(c, [mx([3.0, 10.0, 9.4, 9.8], s), mx([9.3, 7.4, 9.3, 11.4], s)], V.dark, 0.13);
      }
      for (const s of [1, -1]) { // straight wing with flaps, drooped tips, hardpoints
        poly(c, mx([2.6, -3.0, 14.0, -2.2, 14.6, 1.8, 14.0, 4.6, 2.8, 5.4], s)); paint(c, LG(c, -15, -3, 15, 4, M));
        lines(c, [mx([3.2, 3.6, 8.2, 3.6, 8.2, 5.2], s), mx([8.2, 3.6, 13.6, 3.2], s), mx([5.6, -2.4, 5.6, 3.6], s), mx([10.2, -2.3, 10.2, 3.4], s)], V.dark, 0.13);
        poly(c, mx([13.6, -2.2, 14.6, -2.0, 14.9, 4.4, 13.9, 4.6], s)); paint(c, LG(c, -15, 0, 15, 0, [V.acc2, V.acc, shadeHex(V.acc, 0.55)]), null);
        // pylons + 2 stores: Mk82 bomb (inner) and a 7-tube rocket pod (outer)
        rr(c, s * 6.2 - 0.5, -4.6, 1.0, 6.0, 0.4); paint(c, '#3a3a46', null);
        ell(c, s * 6.2, -5.4, 0.95, 1.35); paint(c, LG(c, s * 5.2, 0, s * 7.2, 0, ['#8a9a6a', '#4a5a34', '#242e18']), '#10140a');
        poly(c, mx([6.2 - 0.0, 0.0, 7.2, 1.0, 6.2, 2.0, 5.2, 1.0], s)); paint(c, '#222a18', null);
        rr(c, s * 10.6 - 1.25, -6.4, 2.5, 6.8, 1.1); paint(c, LG(c, s * 10.6 - 1.25, 0, s * 10.6 + 1.25, 0, ['#8a8e80', '#5a5e50', '#2a2e24']), '#10120c');
        ell(c, s * 10.6, -6.4, 1.15, 0.45); paint(c, '#0c0c0a', null);
        for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; ell(c, s * 10.6 + Math.cos(a) * 0.62, -6.4 + Math.sin(a) * 0.2, 0.2, 0.12); paint(c, '#d83820', null); }
        lines(c, [mx([9.4, -3.0, 11.8, -3.0], s), mx([9.4, -0.6, 11.8, -0.6], s)], '#1a1c14', 0.14);
      }
      for (const s of [1, -1]) { // podded turbofans high on the rear fuselage: intake lip + fan face, nacelle, nozzle
        rr(c, s * 3.6 - 0.9, 0.4, 1.8, 3.6, 0.5); paint(c, '#3a3a46', null);                                                         // pylon
        rr(c, s * 5.0 - 2.1, -1.2, 4.2, 10.2, 2.0); paint(c, LG(c, s * 5.0 - 2.1, 0, s * 5.0 + 2.1, 0, metal(V.dark, 1.1)));
        lines(c, [mx([3.1, 2.6, 6.9, 2.6], s), mx([3.1, 5.4, 6.9, 5.4], s)], '#14161e', 0.14);
        ell(c, s * 5.0, -1.1, 2.1, 0.9); paint(c, LG(c, s * 5.0 - 2.1, 0, s * 5.0 + 2.1, 0, ['#f0f0f6', '#9a9aa6']), '#10101a');    // intake lip
        ell(c, s * 5.0, -1.0, 1.55, 0.62); paint(c, '#08080e', null);
        c.strokeStyle = softColor('#6a6a7a'); c.lineWidth = 0.1; c.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; c.moveTo(s * 5.0, -1.0); c.lineTo(s * 5.0 + Math.cos(a) * 1.5, -1.0 + Math.sin(a) * 0.6); } c.stroke();
        ell(c, s * 5.0, -1.0, 0.35, 0.18); paint(c, '#9a9aa8', null);                                                                  // spinner
        nozzle(c, s * 5.0, 9.2, 1.5, 0.75, ['#ffe8b0', V.acc2, V.acc]);
      }
      sym(c, [0, -9.4, 0.9, -8.4, 2.1, -5, 3.0, 0, 2.8, 6, 2.0, 10, 0, 10.6]); paint(c, LG(c, -3, 0, 3, 0, M));                     // fuselage
      for (const s of [1, -1]) poly(c, mx([1.0, -7.6, 2.5, -4.6, 2.6, 0.2, 1.2, 0.2], s)), paint(c, LG(c, -3, 0, 3, 0, D), null);   // armour tub side plates
      rr(c, -1.15, -12.0, 2.3, 4.0, 0.6); paint(c, LG(c, -1.15, 0, 1.15, 0, ['#8a8a96', '#4a4a56', '#1c1c24']), '#08080c');        // GAU-8 barrel cluster
      lines(c, [[-0.4, -11.9, -0.4, -8.4], [0.4, -11.9, 0.4, -8.4]], '#0a0a10', 0.12);
      rr(c, -1.5, -12.3, 3.0, 0.7, 0.3); paint(c, '#2a2a34', '#06060a');                                                          // muzzle shroud
      rr(c, -1.7, -8.6, 3.4, 1.1, 0.4); paint(c, LG(c, 0, -8.6, 0, -7.5, ['#6a6a78', '#2a2a32']), '#08080c');                    // gun housing
      ell(c, 0, -4.2, 1.5, 2.6); paint(c, '#14161e', '#06080e'); ell(c, 0, -4.2, 1.2, 2.3); paint(c, LG(c, 0, -6.6, 0, -1.8, [shadeHex(V.glass, 1.6), V.glass, shadeHex(V.glass, 0.3)]), null);
      lines(c, [[-1.2, -4.6, 1.2, -4.6], [0, -6.5, 0, -1.9]], '#0c0e16', 0.13); hilite(c, -0.5, -5.2, 0.5, 1.2, 0.7);
      poly(c, [-1.2, 1.8, 0, 1.0, 1.2, 1.8, 1.0, 2.6, -1.0, 2.6]); paint(c, V.acc, null);
      lines(c, [[0, 2.8, 0, 9.6], [-2.4, 4.8, 2.4, 4.8], [-2.2, 7.2, 2.2, 7.2]], V.dark, 0.13);
      rivets(c, [-2.0, 3.6, 2.0, 3.6, -1.8, 8.2, 1.8, 8.2, -12, 0.5, 12, 0.5, -8, 0.9, 8, 0.9]);
    });
  }),
  // alien strike craft: prow turret, twin plasma-cannon pods (coil rings, radiators), reactor grille, main thruster
  saucer: v => artCanvas(21, 21, c => {
    const V = EVAR[v], M = metal(V.hull), plasma = V.acc2; flipDown(c, () => {
      for (const s of [1, -1]) {
        poly(c, mx([1.6, -1.2, 5.6, -2.4, 5.6, 2.4, 2.0, 3.4], s)); paint(c, LG(c, 0, 0, s * 6, 0, M));                               // strut
        rr(c, s * 7.4 - 1.7, -5.6, 3.4, 11.8, 1.5); paint(c, LG(c, s * 7.4 - 1.7, 0, s * 7.4 + 1.7, 0, metal(V.dark)));             // cannon pod
        for (let y = -3.6; y < 4.2; y += 1.6) { lines(c, [[s * 7.4 - 1.5, y, s * 7.4 + 1.5, y]], '#101018', 0.12); }               // radiator fins
        for (const y of [-1.2, 2.2]) { rr(c, s * 7.4 - 1.95, y, 3.9, 0.55, 0.25); paint(c, LG(c, 0, 0, 0, 1, [plasma, V.acc]), '#101018'); }    // plasma coil rings
        rr(c, s * 7.4 - 0.45, -10.2, 0.9, 5.0, 0.35); paint(c, LG(c, s * 7.4 - 0.45, 0, s * 7.4 + 0.45, 0, ['#8a8a98', '#3c3c48', '#14141a']), '#06060a'); // barrel
        for (const y of [-9.4, -8.2]) { rr(c, s * 7.4 - 0.75, y, 1.5, 0.45, 0.2); paint(c, '#5a5a68', '#06060a'); }                   // muzzle brake
        ell(c, s * 7.4, -10.4, 0.5, 0.35); paint(c, RG(c, s * 7.4, -10.4, 0.5, ['#ffffff', plasma, V.acc]), null);
        if (D3()) glow(c, s * 7.4, -10.7, 3.2, plasma, 0.55);
        nozzle(c, s * 7.4, 6.4, 1.25, 0.7, ['#ffffff', plasma, V.acc]);
        ell(c, s * 8.9, 0.4, 0.28, 0.28); paint(c, s > 0 ? '#40e060' : '#ff3030', null);
      }
      sym(c, [0, -8.2, 1.5, -5.4, 3.0, -1.4, 3.6, 3, 3.0, 6.4, 0, 6.8]); paint(c, LG(c, -3.6, 0, 3.6, 0, M));
      poly(c, [-1.0, -8.2, 0, -9.0, 1.0, -8.2, 0.7, -6.4, -0.7, -6.4]); paint(c, V.dark, null);                                    // prow sensor spike
      lines(c, [[-2.6, -2.2, 2.6, -2.2], [-3.1, 0.6, 3.1, 0.6], [0, -6, 0, 0]], V.dark, 0.14);
      ell(c, 0, -3.4, 1.35, 1.35); paint(c, RG(c, 0, -3.4, 1.4, ['#8a8a98', '#3c3c48', '#14141a']), '#06060a');                  // turret ring
      for (const s of [-1, 1]) { rr(c, s * 0.5 - 0.3, -6.6, 0.6, 3.4, 0.25); paint(c, '#1c1c24', '#06060a'); ell(c, s * 0.5, -6.7, 0.3, 0.2); paint(c, plasma, null); }  // twin barrels
      glass(c, 0, 0.4, 0.9, 1.1, V.glass);
      rr(c, -2.2, 2.0, 4.4, 3.4, 0.6); paint(c, '#101018', '#06060a');                                                              // reactor grille
      for (let i = 0; i < 4; i++) { rr(c, -2.0, 2.2 + i * 0.8, 4.0, 0.35, 0.12); paint(c, LG(c, 0, 0, 0, 1, [plasma, V.acc]), null); }
      nozzle(c, 0, 7.2, 1.7, 0.9, ['#ffffff', plasma, V.acc]);
      rivets(c, [-2.6, 1.6, 2.6, 1.6, -2.4, -1.0, 2.4, -1.0]);
    });
  })
};
// ---- side views (player nose right; enemies drawn nose right then mirrored) ----------------------
function aamH(c, x, y, len, acc) { c.save(); c.translate(x, y); c.rotate(Math.PI / 2); aam(c, 0, -len / 2, len, acc); c.restore(); }
function nozzleSide(c, x, y, h, len, hot = ['#ffffff', '#ffc050', '#ff5010']) { // tube seen edge-on, tail at x
  rr(c, x, y - h / 2, len, h, 0.35); paint(c, LG(c, 0, y - h / 2, 0, y + h / 2, ['#b0b0bc', '#52525e', '#16161c']), '#06060a');
  lines(c, [[x + len * 0.35, y - h / 2, x + len * 0.35, y + h / 2], [x + len * 0.7, y - h / 2, x + len * 0.7, y + h / 2]], '#20202a', 0.1);
  ell(c, x, y, len * 0.3, h * 0.42); paint(c, RG(c, x, y, h * 0.42, hot, 0, 0), null);
  if (D3()) glow(c, x - 0.6, y, h * 1.6, hot[1], 0.5);
}
Object.assign(HD2, {
  playerS: () => artCanvas(28, 15, c => {
    const M = metal(PJ.hull);
    poly(c, [-7.0, -1.2, -9.4, -6.0, -10.6, -6.0, -10.4, -1.0]); paint(c, LG(c, 0, -6, 0, -1, [PJ.dk, PJ.deep]));                                    // far fin
    poly(c, [-5.8, -1.6, -9.0, -7.6, -11.0, -7.6, -10.8, -1.2]); paint(c, LG(c, 0, -7.6, 0, -1, [PJ.hl, PJ.hull, PJ.dk]));                             // near fin
    lines(c, [[-9.1, -7.1, -10.8, -7.1]], PJ.red, 0.5); lines(c, [[-8.6, -5.0, -10.6, -5.0]], '#1c2438', 0.12);
    poly(c, [-8.4, 1.4, -12.6, 2.9, -12.4, 3.7, -8.0, 2.6]); paint(c, LG(c, 0, 1, 0, 3.6, metal(PJ.dk)));                                            // stabilator
    c.beginPath(); c.moveTo(13.2, 1.0); c.quadraticCurveTo(10, -0.6, 6.4, -1.2); c.lineTo(0, -1.8); c.lineTo(-8, -1.6); c.lineTo(-12.4, -0.5);
    c.lineTo(-12.4, 2.0); c.lineTo(-6, 2.8); c.lineTo(2, 2.8); c.quadraticCurveTo(9, 2.5, 13.2, 1.0); c.closePath(); paint(c, LG(c, 0, -2, 0, 3, M));
    poly(c, [12.2, 0.6, 13.2, 1.0, 12.2, 1.5]); paint(c, '#2a3042', null); lines(c, [[13.2, 1.0, 14.3, 1.0]], '#c8ccd8', 0.2);                         // radome + pitot
    poly(c, [-8, 0.1, 7, -0.2, 7, 0.4, -8, 0.7]); paint(c, PJ.red, null);
    poly(c, [0.6, 0.1, 6.2, -0.2, 6.2, 2.3, 0.6, 2.9]); paint(c, LG(c, 0, 0, 0, 3, [PJ.dk, PJ.deep]));                                              // intake trunk
    poly(c, [5.9, -0.1, 6.5, -0.2, 6.5, 2.4, 5.9, 2.7]); paint(c, '#0a0a10', null); lines(c, [[6.3, -0.2, 6.3, 2.4]], '#e4e8f2', 0.2);             // dark throat + lip
    lines(c, [[1.4, 0.4, 5.4, 0.4], [1.4, 1.3, 5.4, 1.5], [1.4, 2.2, 5.4, 2.5]], '#1a1c28', 0.1);
    c.beginPath(); c.moveTo(6.2, -1.2); c.quadraticCurveTo(3.4, -3.8, -0.8, -1.8); c.closePath(); paint(c, LG(c, 0, -3.4, 0, -1.2, ['#bfe6ff', '#4a74e0', '#142060']));
    lines(c, [[2.6, -2.9, 2.6, -1.5]], '#10141e', 0.14); hilite(c, 3.4, -2.5, 1.6, 0.5, 0.75);
    muzzle(c, 8.6, 0.2, 0.42);
    poly(c, [-7, 1.4, 3, 1.0, 1.4, 2.8, -7.4, 3.0]); paint(c, LG(c, 0, 0.8, 0, 3, metal(PJ.dk)));
    aamH(c, 0.4, 3.9, 5.2, '#d83820'); aamH(c, -9.6, 3.9, 0.01, '#fff');
    lines(c, [[-4, -1.6, -4, 2.6], [-9, -1.2, -9, 2.2]], '#2a3048', 0.13); rivets(c, [-6, -0.9, -2, -1, 5, -0.8]);
    nozzleSide(c, -13.2, 0.5, 2.3, 1.2);
  }),
  dartS: v => artCanvas(21, 11, c => {
    const V = EVAR[v], M = metal(V.hull); c.scale(-1, 1);
    poly(c, [-3.6, -0.8, -6.2, -4.8, -7.8, -4.8, -7.4, -0.2]); paint(c, LG(c, 0, -4.8, 0, 0, metal(V.dark))); lines(c, [[-6.7, -4.4, -7.7, -4.4]], V.acc, 0.4);
    poly(c, [-5.6, 0.8, -8.6, 1.9, -8.6, 2.5, -5.4, 2.0]); paint(c, V.dark, null);
    c.beginPath(); c.moveTo(10.2, 0.9); c.quadraticCurveTo(7, -0.8, 3.6, -1.2); c.lineTo(-1.2, -1.1); c.lineTo(-6.8, -1.0); c.lineTo(-7.8, 0.8); c.lineTo(-4, 2.0); c.lineTo(3, 1.9); c.closePath();
    paint(c, LG(c, 0, -1.5, 0, 2.1, M));
    lines(c, [[10.2, 0.9, 11.2, 0.9]], '#c8ccd8', 0.18);
    poly(c, [-5.8, 1.4, 2.6, 1.3, 0.6, 2.7, -5.8, 2.7]); paint(c, LG(c, 0, 1.2, 0, 2.8, metal(V.dark)));
    poly(c, [1.0, -0.1, 3.8, 0.3, 3.8, 2.0, 1.0, 2.0]); paint(c, LG(c, 0, 0, 0, 2, metal(V.dark)));
    poly(c, [3.5, 0.35, 3.9, 0.4, 3.9, 1.95, 3.5, 2.0]); paint(c, '#0a0a10', null); lines(c, [[3.8, 0.3, 3.8, 2]], '#e4e8f2', 0.18);
    lines(c, [[1.4, 0.7, 3.2, 0.7], [1.4, 1.4, 3.2, 1.4]], '#14161e', 0.1);
    c.beginPath(); c.moveTo(5.4, -1.2); c.quadraticCurveTo(3.2, -3.4, 0.4, -1.4); c.closePath(); paint(c, LG(c, 0, -3.2, 0, -1.2, [shadeHex(V.glass, 1.6), V.glass, shadeHex(V.glass, 0.3)]));
    lines(c, [[2.8, -2.6, 2.8, -1.3]], '#10141e', 0.12); hilite(c, 2.8, -2.2, 0.9, 0.35, 0.7);
    muzzle(c, 6.6, 0.1, 0.3);
    aamH(c, -0.8, 3.2, 4.4, V.acc);
    nozzleSide(c, -9.6, 0.5, 1.9, 1.1, ['#ffffff', V.acc2, V.acc]);
  }),
  gunshipS: v => artCanvas(32, 17, c => {
    const V = EVAR[v], M = metal(V.hull), D = metal(V.dark); c.scale(-1, 1);
    poly(c, [-8.6, -2.6, -9.8, -8.0, -12.6, -8.0, -12.2, -2.4]); paint(c, LG(c, 0, -8, 0, -2, [shadeHex(V.dark, 1.2), V.dark]));                    // far fin
    poly(c, [-8.0, -2.8, -9.2, -8.8, -12.2, -8.8, -11.8, -2.6]); paint(c, LG(c, 0, -8.8, 0, -2.4, M)); lines(c, [[-9.2, -7.6, -12, -7.6]], V.acc, 0.5);
    rr(c, -13.2, -3.4, 6.2, 1.0, 0.4); paint(c, LG(c, 0, -3.4, 0, -2.4, M));                                                                       // stabiliser
    rr(c, -4.2, -4.6, 1.6, 2.6, 0.4); paint(c, '#3a3a46', null); rr(c, -9.2, -4.6, 1.6, 2.6, 0.4); paint(c, '#3a3a46', null);                       // engine pylons
    rr(c, -11.0, -7.4, 12.6, 3.8, 1.9); paint(c, LG(c, 0, -7.4, 0, -3.6, metal(V.dark, 1.1)));                                                       // nacelle
    lines(c, [[-8.6, -7.3, -8.6, -3.7], [-5.0, -7.3, -5.0, -3.7]], '#14161e', 0.14);
    ell(c, 1.5, -5.5, 0.85, 1.95); paint(c, LG(c, 0, -7.4, 0, -3.6, ['#f0f0f6', '#8a8a96']), '#10101a'); ell(c, 1.5, -5.5, 0.55, 1.55); paint(c, '#08080e', null);
    c.strokeStyle = softColor('#6a6a7a'); c.lineWidth = 0.1; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(1.6, -5.5); c.lineTo(1.6, -7.0 + i * 0.5); } c.stroke();
    nozzleSide(c, -12.4, -5.5, 3.0, 1.4, ['#ffe8b0', V.acc2, V.acc]);
    c.beginPath(); c.moveTo(10.2, 0.6); c.quadraticCurveTo(8.4, -2.2, 4, -2.6); c.lineTo(-6, -2.4); c.lineTo(-10, -1.6); c.lineTo(-11.4, 0.6);
    c.lineTo(-8, 2.6); c.lineTo(5, 2.8); c.closePath(); paint(c, LG(c, 0, -2.6, 0, 3, M));
    rr(c, 9.4, -0.2, 6.2, 1.5, 0.5); paint(c, LG(c, 0, -0.2, 0, 1.3, ['#8a8a96', '#4a4a56', '#1c1c24']), '#08080c');                                  // rotary cannon
    lines(c, [[10.4, 0.2, 15.4, 0.2], [10.4, 0.9, 15.4, 0.9]], '#0a0a10', 0.11); rr(c, 14.6, -0.5, 0.9, 2.6, 0.3); paint(c, '#2a2a34', '#06060a');
    rr(c, 8.2, -0.8, 2.2, 2.6, 0.5); paint(c, '#34343e', '#08080c');
    c.beginPath(); c.moveTo(7.8, -2.0); c.quadraticCurveTo(6.4, -4.6, 3.6, -2.6); c.closePath(); paint(c, LG(c, 0, -4.4, 0, -2.2, [shadeHex(V.glass, 1.6), V.glass, shadeHex(V.glass, 0.3)]));
    lines(c, [[5.8, -3.6, 5.8, -2.4]], '#0c0e16', 0.13); hilite(c, 6.0, -3.5, 1, 0.4, 0.7);
    poly(c, [-6, 1.8, 6, 1.5, 4.6, 3.0, -6.4, 3.2]); paint(c, LG(c, 0, 1.4, 0, 3.2, M));
    rr(c, 0.4, 3.0, 0.9, 1.2, 0.3); paint(c, '#3a3a46', null); ell(c, 0.9, 5.0, 2.1, 0.95); paint(c, LG(c, 0, 4, 0, 6, ['#9aaa7a', '#4a5a34', '#242e18']), '#10140a');   // Mk82 on pylon
    poly(c, [-1.4, 5.0, -2.9, 4.1, -2.9, 5.9]); paint(c, '#2a3220', null);
    rr(c, -5.6, 3.0, 0.9, 1.0, 0.3); paint(c, '#3a3a46', null); rr(c, -7.6, 3.9, 4.8, 1.5, 0.7); paint(c, LG(c, 0, 3.9, 0, 5.4, ['#9a9e90', '#5a5e50', '#2a2e24']), '#10120c');  // rocket pod
    for (let i = 0; i < 3; i++) { ell(c, -3.0, 4.2 + i * 0.4, 0.18, 0.12); paint(c, '#d83820', null); }
    poly(c, [-2.4, -0.4, 2.8, -0.5, 2.8, 0.1, -2.4, 0.3]); paint(c, V.acc, null);
    lines(c, [[-3, -2.4, -3, 2.7], [3, -2.5, 3, 2.7], [-7, -1.8, -7, 2.4]], V.dark, 0.13); rivets(c, [-5, -1.2, -1, -1.4, 1.4, -1.4]);
  }),
  saucerS: v => artCanvas(23, 13, c => {
    const V = EVAR[v], M = metal(V.hull), plasma = V.acc2; c.scale(-1, 1);
    rr(c, -2.4, -3.8, 5.4, 2.4, 1); paint(c, LG(c, 0, -3.8, 0, -1.4, M));                                                                            // far pod behind hull
    rr(c, -3.6, -1.2, 10.6, 3.4, 1.5); paint(c, LG(c, 0, -1.2, 0, 2.2, metal(V.dark)));                                                              // near cannon pod
    for (const x of [-1.6, 1.4, 4.2]) { rr(c, x, -1.4, 0.6, 3.8, 0.25); paint(c, LG(c, 0, 0, 0, 1, [plasma, V.acc]), '#101018'); }                     // coil rings
    lines(c, [[-0.4, -1.1, -0.4, 2.1], [2.9, -1.1, 2.9, 2.1], [5.6, -1.1, 5.6, 2.1]], '#101018', 0.12);
    rr(c, 7.0, -0.1, 5.4, 0.9, 0.35); paint(c, LG(c, 0, -0.1, 0, 0.8, ['#8a8a98', '#3c3c48', '#14141a']), '#06060a');                                  // barrel
    for (const x of [8.4, 9.6]) { rr(c, x, -0.45, 0.45, 1.6, 0.2); paint(c, '#5a5a68', '#06060a'); }
    ell(c, 12.6, 0.35, 0.35, 0.5); paint(c, RG(c, 12.6, 0.35, 0.5, ['#ffffff', plasma, V.acc]), null); if (D3()) glow(c, 13, 0.35, 3, plasma, 0.55);
    c.beginPath(); c.moveTo(7.4, -0.4); c.lineTo(4.4, -3.2); c.lineTo(-3.4, -3.4); c.lineTo(-5.6, -1.0); c.lineTo(-4.6, 0.6); c.lineTo(5.0, 0.6); c.closePath(); paint(c, LG(c, 0, -3.4, 0, 0.6, M));
    ell(c, 0.6, -3.5, 1.5, 0.7); paint(c, RG(c, 0.6, -3.5, 1.5, ['#8a8a98', '#3c3c48', '#14141a']), '#06060a');                                         // turret ring
    for (const dy of [-0.2, 0.3]) { rr(c, 1.2, -5.2 + dy, 3.4, 0.4, 0.15); paint(c, '#1c1c24', '#06060a'); }                                          // twin barrels
    c.beginPath(); c.moveTo(1.6, -3.4); c.quadraticCurveTo(3.4, -5.0, 5.0, -3.0); c.closePath(); paint(c, LG(c, 0, -4.8, 0, -3, [shadeHex(V.glass, 1.6), V.glass, shadeHex(V.glass, 0.3)]));
    lines(c, [[-2.4, -2.4, 2.4, -2.4]], V.dark, 0.14);
    nozzleSide(c, -6.8, 0.5, 2.8, 1.2, ['#ffffff', plasma, V.acc]);
  })
});
// ---- more aircraft: sweeper jet, item transport ------------------------------------------------------
Object.assign(HD2, {
  // small strike jet crossing the screen sideways: nose to -x, nozzle at +x
  sweeper: () => artCanvas(17, 10, c => {
    c.rotate(-Math.PI / 2); const V = EVAR[0], M = metal('#b8b4b0'), DK = '#6c6870';
    for (const s of [1, -1]) {
      poly(c, mx([1.0, 3.6, 2.0, 3.6, 3.5, 7.6, 2.6, 7.8], s)); paint(c, LG(c, -4, 0, 4, 0, metal(DK)));
      poly(c, mx([1.0, 5.4, 4.4, 7.2, 4.4, 8.2, 1.2, 7.8], s)); paint(c, LG(c, -5, 0, 5, 0, M));
      poly(c, mx([1.3, -2.4, 4.6, 3.2, 4.6, 5.0, 1.5, 4.2], s)); paint(c, LG(c, -5, 0, 5, 0, M));
      lines(c, [mx([1.6, 3.6, 4.5, 4.4], s)], DK, 0.1);
      poly(c, mx([3.4, 1.2, 4.6, 3.2, 4.6, 5.0, 3.2, 4.6], s)); paint(c, '#d83820', null);
      aam(c, s * 4.7, 0.8, 3.4, '#d83820');
      intake(c, s, 1.1, 2.5, -3.2, 1.6, DK);
    }
    sym(c, [0, -8.5, 0.5, -7.2, 0.9, -4.4, 1.3, 0, 1.4, 5.4, 1.0, 8.2, 0, 8.2]); paint(c, LG(c, -1.4, 0, 1.4, 0, M));
    sym(c, [0, -8.5, 0.5, -7.2, 0.7, -6.2, 0, -6.2]); paint(c, DK, null); lines(c, [[0, -8.5, 0, -9.3]], '#c8ccd8', 0.15);
    ell(c, 0, -3.4, 0.7, 1.7); paint(c, '#14161e', '#06080e'); ell(c, 0, -3.4, 0.5, 1.45); paint(c, LG(c, 0, -5, 0, -1.8, ['#a8fff4', '#00c8b8', '#044a48']), null);
    lines(c, [[0, 1, 0, 6.2]], '#3c3840', 0.1);
    nozzle(c, 0, 8.4, 1.0, 0.5, ['#ffffff', '#ffb040', '#ff5010']);
  }),
  // item transport: swept-wing airlifter, 4 turbofans, dorsal cargo rack with two orange containers, chin turret
  carrier: () => artCanvas(28, 25, c => {
    const V = EVAR[0], M = metal('#b4b0ac'), DK = '#6c6870'; flipDown(c, () => {
      for (const s of [1, -1]) { // T-tail
        poly(c, mx([1.4, 9.0, 8.6, 10.4, 8.6, 11.8, 1.6, 11.6], s)); paint(c, LG(c, -9, 0, 9, 0, M)); lines(c, [mx([2.0, 10.6, 8.2, 11.1], s)], DK, 0.12);
      }
      rr(c, -0.8, 5.4, 1.6, 6.8, 0.5); paint(c, LG(c, -1, 0, 1, 0, metal(DK)));
      for (const s of [1, -1]) { // wing + 2 underslung turbofans each
        poly(c, mx([2.8, -2.4, 13.4, 3.0, 13.4, 5.4, 2.8, 4.6], s)); paint(c, LG(c, -14, -3, 14, 5, M));
        poly(c, mx([2.9, -2.3, 13.3, 2.9, 13.3, 3.6, 2.9, -1.4], s)); paint(c, LG(c, -14, 0, 14, 0, ['#e4e0dc', '#b4b0ac']), null);
        lines(c, [mx([3.6, 3.9, 8.8, 4.2], s), mx([9.0, 4.2, 13.2, 4.6], s), mx([8.9, 3.4, 9.1, 5.0], s)], DK, 0.12);
        for (const [nx, ny] of [[5.8, -3.6], [10.2, -1.0]]) {
          rr(c, s * nx - 1.5, ny, 3.0, 8.4, 1.4); paint(c, LG(c, s * nx - 1.5, 0, s * nx + 1.5, 0, metal(DK, 1.1)));
          lines(c, [[s * nx - 1.4, ny + 3.0, s * nx + 1.4, ny + 3.0], [s * nx - 1.4, ny + 5.4, s * nx + 1.4, ny + 5.4]], '#14161e', 0.12);
          ell(c, s * nx, ny, 1.5, 0.7); paint(c, LG(c, s * nx - 1.5, 0, s * nx + 1.5, 0, ['#f4f4f8', '#9a9aa6']), '#10101a');
          ell(c, s * nx, ny + 0.05, 1.08, 0.5); paint(c, '#08080e', null);
          c.strokeStyle = softColor('#7a7a8a'); c.lineWidth = 0.09; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; c.moveTo(s * nx, ny); c.lineTo(s * nx + Math.cos(a) * 1.05, ny + Math.sin(a) * 0.47); } c.stroke();
          nozzle(c, s * nx, ny + 8.4, 1.1, 0.5, ['#ffe8c0', '#ff9a30', '#d03010']);
        }
      }
      sym(c, [0, -11.2, 1.3, -10, 2.5, -7, 3.2, -2, 3.2, 6, 2.6, 9.6, 1.5, 12.4, 0, 12.4]); paint(c, LG(c, -3.4, 0, 3.4, 0, M));
      sym(c, [0, -11.2, 0.8, -10.4, 1.2, -9.2, 0, -9.2]); paint(c, metal(DK)[1], null);                                           // weather radome
      ell(c, 0, -7.6, 1.5, 1.2); paint(c, '#14161e', '#06080e'); glass(c, 0, -7.6, 1.2, 0.9, '#3cbcfc');                         // flight deck
      lines(c, [[-0.2, -8.5, -0.2, -6.7], [0.9, -8.2, 0.9, -7]], '#0c0e16', 0.1);
      rr(c, -1.2, 8.8, 2.4, 3.0, 0.3); box(c, [-1.2, 8.8, 1.2, 8.8, 1.2, 11.8, -1.2, 11.8, -1.2, 8.8], '#2a2830', 0.12);          // aft cargo ramp
      lines(c, [[-3.0, -5.6, 3.0, -5.6], [-3.1, 5.6, 3.1, 5.6]], DK, 0.12);
      for (const y of [-4.7, 0.4]) { // dorsal rack: 2 cargo containers with tie-down straps + clamps
        rr(c, -2.5, y, 5.0, 4.6, 0.5); paint(c, LG(c, 0, y, 0, y + 4.6, ['#ffd890', '#fc9838', '#a85010']), '#3a1c04');
        lines(c, [[-2.5, y + 1.5, 2.5, y + 1.5], [-2.5, y + 3.1, 2.5, y + 3.1], [0, y + 0.2, 0, y + 4.4]], '#6c3008', 0.12);
        rr(c, -0.5, y + 1.8, 1.0, 1.0, 0.3); paint(c, '#fcd800', '#6c3008');
        for (const sx of [-1, 1]) { rr(c, sx * 2.9 - 0.3, y + 0.4, 0.6, 0.9, 0.2); paint(c, '#2a2830', null); rr(c, sx * 2.9 - 0.3, y + 3.3, 0.6, 0.9, 0.2); paint(c, '#2a2830', null); }
      }
      for (const s of [-1, 1]) { rr(c, s * 0.5 - 0.22, -13.0, 0.44, 3.6, 0.2); paint(c, '#1c1c24', '#06060a'); }                          // chin turret barrels
      ell(c, 0, -9.6, 1.0, 0.8); paint(c, RG(c, 0, -9.6, 1.0, ['#8a8a98', '#3c3c48', '#14141a']), '#06060a');
      ell(c, -11.6, 4.2, 0.28, 0.28); paint(c, '#ff3030', null); ell(c, 11.6, 4.2, 0.28, 0.28); paint(c, '#40ff70', null);
      rivets(c, [-2.4, -9, 2.4, -9, -2.7, 7, 2.7, 7, -7, 1, 7, 1]);
    });
  }),
  carrierS: () => artCanvas(26, 13, c => {
    const M = metal('#b4b0ac'), DK = '#6c6870'; c.scale(-1, 1);
    poly(c, [-9.6, -1.6, -11.0, -6.6, -13.0, -6.6, -12.6, -1.4]); paint(c, LG(c, 0, -6.6, 0, -1.4, M));                                     // fin
    rr(c, -13.6, -7.2, 5.0, 0.9, 0.3); paint(c, LG(c, 0, -7.2, 0, -6.3, M));                                                                 // T-tailplane
    c.beginPath(); c.moveTo(11.6, 0.9); c.quadraticCurveTo(10.2, -2.6, 6.6, -3.0); c.lineTo(-6, -2.8); c.lineTo(-13.4, -1.8); c.lineTo(-13.4, -0.4);
    c.lineTo(-8.6, 2.8); c.lineTo(6.4, 2.8); c.closePath(); paint(c, LG(c, 0, -3, 0, 3, M));
    for (const [x, w] of [[-8.4, 6.0], [-1.4, 6.0]]) { rr(c, x, -5.9, w, 3.2, 0.5); paint(c, LG(c, 0, -5.9, 0, -2.7, ['#ffd890', '#fc9838', '#a85010']), '#3a1c04'); lines(c, [[x + w / 2, -5.8, x + w / 2, -2.8]], '#6c3008', 0.12); rr(c, x + w / 2 - 0.5, -4.8, 1.0, 1.0, 0.3); paint(c, '#fcd800', null); }
    poly(c, [-4.0, 0.0, 4.4, 0.0, 3.6, 1.0, -4.4, 1.0]); paint(c, LG(c, 0, 0, 0, 1, metal(DK)));                                             // wing root
    rr(c, 0.6, 1.9, 0.9, 1.2, 0.3); paint(c, '#3a3a46', null); rr(c, -5.4, 1.9, 0.9, 1.2, 0.3); paint(c, '#3a3a46', null);
    for (const x of [-5.6, 0.4]) { rr(c, x - 0.2, 2.6, 6.6, 3.0, 1.4); paint(c, LG(c, 0, 2.6, 0, 5.6, metal(DK, 1.1))); ell(c, x + 6.5, 4.1, 0.7, 1.5); paint(c, LG(c, 0, 2.6, 0, 5.6, ['#f4f4f8', '#9a9aa6']), '#10101a'); ell(c, x + 6.5, 4.1, 0.45, 1.15); paint(c, '#08080e', null); nozzleSide(c, x - 1.0, 4.1, 2.2, 1.2, ['#ffe8c0', '#ff9a30', '#d03010']); }
    c.beginPath(); c.moveTo(10.2, -0.4); c.quadraticCurveTo(9.4, -2.4, 7.2, -2.7); c.lineTo(7.2, -0.4); c.closePath(); paint(c, LG(c, 0, -2.7, 0, -0.4, ['#a8e8ff', '#3cbcfc', '#184070']));
    rr(c, 11.0, 0.3, 2.4, 0.5, 0.2); paint(c, '#1c1c24', '#06060a');
    lines(c, [[-10, -1.4, 10, -1.4]], DK, 0.1); rivets(c, [-12, -1.2, 5, -1.9]);
  })
});

Object.assign(ART, HD2);

// ---- bosses: weapons and propulsion that look like they work ------------------------------------------------
// twin-barrel armoured turret (heavy gun or coil railgun); p.ang = aim direction, 0 = +x
function bossTurret(c, x, y, p, pal) {
  const r = p.r;
  if (!p.alive) {
    ell(c, x, y, r, r); BK(c, RG(c, x, y, r, ['#4a4440', '#1a181c', '#0a0a0e']), '#000', 0.6);
    c.strokeStyle = '#0a0a0e'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.2); c.lineTo(x + r * 0.3, y + r * 0.5); c.stroke();   // torn barrel stump
    if ((G.t >> 3) & 1) glow(c, x + 1, y, 6, '#ff8a20', 0.7);
    return;
  }
  ell(c, x, y, r + 1, r + 1); BK(c, LG(c, x - r, y - r, x + r, y + r, ['#a4aec4', '#3c4560', '#121624']), '#04060c', 0.7);        // barbette ring
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 0.4; c.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; c.moveTo(x + Math.cos(a) * (r - 0.8), y + Math.sin(a) * (r - 0.8)); c.lineTo(x + Math.cos(a) * (r + 0.8), y + Math.sin(a) * (r + 0.8)); } c.stroke();
  c.save(); c.translate(x, y); c.rotate(p.ang);
  for (const sy of [-1, 1]) { // twin barrels: breech sleeve, long tube, muzzle brake (coils on the railgun)
    rr(c, 1, sy * r * 0.34 - 1.5, r * 0.9, 3.0, 1.0); BK(c, LG(c, 0, sy * r * 0.34 - 1.5, 0, sy * r * 0.34 + 1.5, [pal.bh, pal.b, '#10121a']), '#04060c', 0.4);
    rr(c, r * 0.8, sy * r * 0.34 - 0.95, r + 6.5, 1.9, 0.7); BK(c, LG(c, 0, sy * r * 0.34 - 0.95, 0, sy * r * 0.34 + 0.95, [pal.bh, pal.b, '#10121a']), '#04060c', 0.35);
    rr(c, r * 1.85 + 5.0, sy * r * 0.34 - 1.5, 2.2, 3.0, 0.5); BK(c, '#20222e', '#04060c', 0.35);
    c.fillStyle = '#04060c'; c.fillRect(r * 1.85 + 5.5, sy * r * 0.34 - 0.5, 1.2, 1.0);
    if (pal.coil) for (let k = 0; k < 4; k++) { rr(c, r * 1.1 + k * 2.4, sy * r * 0.34 - 1.5, 0.7, 3.0, 0.3); BK(c, pal.coil, null); if (D3()) glow(c, r * 1.1 + k * 2.4 + 0.35, sy * r * 0.34, 3, pal.coil, 0.35); }
  }
  c.beginPath(); c.moveTo(-r * 0.72, -r * 0.72); c.lineTo(r * 0.45, -r * 0.82); c.lineTo(r * 0.9, -r * 0.42); c.lineTo(r * 0.9, r * 0.42); c.lineTo(r * 0.45, r * 0.82); c.lineTo(-r * 0.72, r * 0.72); c.closePath();
  BK(c, LG(c, 0, -r, 0, r, [pal.hi, pal.dome, pal.ring]), '#04060c', 0.7);                                                         // armoured gun house
  rr(c, -r * 0.3, -r * 0.3, r * 0.5, r * 0.6, 0.6); BK(c, '#10121c', '#04060c', 0.4);                                               // rangefinder hood
  lines(c, [[-r * 0.5, -r * 0.5, r * 0.5, -r * 0.55], [-r * 0.5, r * 0.5, r * 0.5, r * 0.55]], '#10121c', 0.2);
  c.restore();
  hilite(c, x - r * 0.3, y - r * 0.35, r * 0.36, r * 0.25, 0.55);
}
function leviBody() {
  return artCanvas(112, 100, c => {
    sym(c, [0, -40, 44, -40, 52, -31, 52, 14, 42, 32, 20, 41, 0, 45]); BK(c, LG(c, -52, 0, 52, 0, ['#2c3550', '#6c7a98', '#6c7a98', '#2c3550']), '#06080e', 1.1);
    for (const s of [-1, 1]) for (let y = -28; y < 10; y += 4.4) { rr(c, s * 49.4 - 1.5, y, 3, 1.5, 0.4); BK(c, '#0a0e1c', null); }   // radiator / exhaust louvres in the armour belt
    const deck = [0, -36, 40, -36, 47, -28, 47, 12, 38, 29, 18, 37, 0, 41];
    sym(c, deck); BK(c, LG(c, 0, -36, 0, 41, ['#b4c0d8', '#8794b2', '#5e6c88']), '#222a40', 0.6);
    c.save(); sym(c, deck); c.clip();
    c.strokeStyle = 'rgba(20,28,50,0.45)'; c.lineWidth = 0.35; c.beginPath();
    for (let y = -30; y < 42; y += 7) { c.moveTo(-50, y); c.lineTo(50, y); }
    for (const x of [-32, 32]) { c.moveTo(x, -38); c.lineTo(x, 42); }
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.2)'; c.beginPath(); for (let y = -29.5; y < 42; y += 7) { c.moveTo(-50, y); c.lineTo(50, y); } c.stroke();
    c.restore();
    rr(c, -9, -38, 18, 60, 3); BK(c, LG(c, -9, 0, 9, 0, ['#566480', '#e4ebf8', '#566480']), '#1c2338', 0.7);
    rr(c, -13, -32, 26, 18, 3); BK(c, LG(c, 0, -32, 0, -14, ['#8c98b4', '#4a5674', '#2a3248']), '#0c1020', 0.8);
    rr(c, -10.5, -29, 21, 5, 1); BK(c, '#0c1428', null);
    lines(c, [[-9, -14, -9, -10], [9, -14, 9, -10]], '#1c2338', 0.5);
    ell(c, 0, -5, 5, 5); BK(c, RG(c, 0, -5, 5, ['#ffffff', '#b8c4dc', '#5a6884']), '#1c2338', 0.6); hilite(c, -1.5, -6.5, 2, 1.4, 0.8);
    c.strokeStyle = '#c8d2e8'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-5, -5); c.lineTo(5, -5); c.moveTo(0, -10); c.lineTo(0, 0); c.stroke();   // radar sweep struts
    for (const s of [-1, 1]) { // VLS banks: 3 x 3 launch cells with hinged hatches
      rr(c, s * 23 - 8, -36, 16, 16, 1.2); BK(c, '#1c2438', '#06080e', 0.7);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const cx0 = s * 23 - 6.2 + i * 4.6, cy0 = -34.2 + j * 4.6; rr(c, cx0, cy0, 3.6, 3.6, 0.5); BK(c, LG(c, 0, cy0, 0, cy0 + 3.6, ['#7a86a2', '#3a4460']), '#080a14', 0.35); lines(c, [[cx0 + 0.4, cy0 + 1.8, cx0 + 3.2, cy0 + 1.8]], '#10162a', 0.2); }
    }
    for (const s of [-1, 1]) { // CIWS gatlings (bow + stern corners) and twin flak mounts
      for (const [gx, gy] of [[s * 41, -31], [s * 41, 25]]) {
        ell(c, gx, gy, 3.1, 3.1); BK(c, RG(c, gx, gy, 3.1, ['#9aa4ba', '#3c4560', '#141826']), '#04060c', 0.6);
        for (let k = 0; k < 3; k++) { rr(c, gx - 1.2 + k * 0.85, gy + 1, 0.55, 5.2, 0.2); BK(c, '#1c2030', null); }
        rr(c, gx - 1.5, gy - 1.6, 3, 2.2, 0.6); BK(c, '#c8d0e0', '#04060c', 0.3);
      }
      for (const j of [-18, 2, 36]) { rr(c, s * 46 - 3.4, j, 6.8, 5.2, 1.0); BK(c, LG(c, 0, j, 0, j + 5.2, ['#7a86a2', '#2c344c']), '#080a12', 0.5); for (const b of [-1.3, 1.3]) { rr(c, s * 46 + b - 0.4, j + 4.4, 0.8, 4.6, 0.3); BK(c, '#14161e', null); } ell(c, s * 46, j + 2, 1.0, 1.0); BK(c, '#ff3820', null); }
    }
    for (const s of [-1, 1]) { ell(c, s * 34, 4, 12.5, 12.5); BK(c, RG(c, s * 34, 4, 12.5, ['#3a4258', '#161a28']), '#06080e', 0.8); }
    ell(c, 0, 22, 12.5, 12.5); BK(c, RG(c, 0, 22, 12.5, ['#3a4258', '#161a28']), '#06080e', 0.8);
    for (const s of [-1, 1]) { rr(c, s * 3.6 - 1, 33, 2, 14, 0.8); BK(c, LG(c, s * 3.6 - 1, 0, s * 3.6 + 1, 0, ['#8a96b0', '#3a4460', '#12161e']), '#04060c', 0.4); rr(c, s * 3.6 - 1.5, 46, 3, 1.6, 0.5); BK(c, '#20222e', '#04060c', 0.3); }   // fixed bow chasers
    poly(c, [-8, 30, 0, 36, 8, 30, 8, 32.5, 0, 38.5, -8, 32.5]); BK(c, '#d82800', null);
    for (const x of [-26, 0, 26]) { // main engines: nacelle block + large afterburner nozzle
      rr(c, x - 8.4, -47.5, 16.8, 9, 2); BK(c, LG(c, x - 8.4, 0, x + 8.4, 0, ['#8a96b0', '#3c4660', '#12161e']), '#06080e', 0.8);
      lines(c, [[x - 8, -43.8, x + 8, -43.8]], '#0a0e1c', 0.3);
      nozzle(c, x, -46.8, 6, 2.2, ['#ffffff', '#ffc050', '#ff5010']);
    }
    rivets(c, [-46, -30, 46, -30, -46, 8, 46, 8, -34, 33, 34, 33]);
  });
}
function hiveBody() {
  return artCanvas(130, 118, c => {
    const body = (rx, ry) => { c.beginPath(); for (let i = 0; i <= 56; i++) { const a = i / 56 * Math.PI * 2, f = 1 + 0.045 * Math.sin(a * 6) + 0.03 * Math.cos(a * 9); const px = Math.cos(a) * rx * f, py = Math.sin(a) * ry * f; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); };
    for (let k = -2; k <= 2; k++) { const x = k * 10, y = -42 + Math.abs(k) * 2.4; poly(c, [x - 3.4, y, x, y - 12 + Math.abs(k) * 1.6, x + 3.4, y]); BK(c, LG(c, x - 3.4, 0, x + 3.4, 0, ['#fff4d8', '#d8bc84', '#7c5a30']), '#2a1808', 0.6); }
    body(58, 44); BK(c, RG(c, 0, 0, 62, ['#f08cf0', '#b030b8', '#6a1070', '#26002c'], -0.15, -0.5), '#12001a', 1.1);
    c.save(); body(58, 44); c.clip();
    for (let i = 0; i < 6; i++) { const y = -34 + i * 12.5; c.strokeStyle = 'rgba(28,0,40,0.75)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-60, y); c.quadraticCurveTo(0, y + 11, 60, y); c.stroke(); c.strokeStyle = 'rgba(255,170,255,0.32)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-60, y - 1.6); c.quadraticCurveTo(0, y + 9.4, 60, y - 1.6); c.stroke(); }
    c.restore();
    sym(c, [0, -44, 5, -34, 7, 0, 5, 30, 0, 36]); BK(c, LG(c, -7, 0, 7, 0, ['#5c0a62', '#f6a0f6', '#5c0a62']), '#1c0024', 0.7);
    c.strokeStyle = 'rgba(255,160,240,0.5)'; c.lineWidth = 0.55; c.lineCap = 'round';
    for (const s of [-1, 1]) for (const v of [[5, -30, 22, -22, 30, -6], [6, -4, 22, 2, 36, 12], [5, 20, 24, 30, 42, 24]]) { c.beginPath(); c.moveTo(s * v[0], v[1]); c.quadraticCurveTo(s * v[2], v[3], s * v[4], v[5]); c.stroke(); }
    for (const [x, y, r] of [[-45, 14, 4.2], [44, 10, 4.8], [-26, 34, 3.6], [0, -38, 3]]) { ell(c, x, y, r, r); BK(c, RG(c, x, y, r, ['#ffd0ff', '#d040d8', '#580a64']), '#18001e', 0.5); hilite(c, x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.3, 0.8); }
    for (const s of [-1, 1]) { // acid-spitter organs: muscular barrel with sphincter rings, venom sac, glowing nozzle
      c.save(); c.translate(s * 21, -26); c.rotate(s * 0.28);
      rr(c, -3.0, -17, 6, 17, 2.6); BK(c, LG(c, -3, 0, 3, 0, ['#4a0a50', '#e060e8', '#4a0a50']), '#14001a', 0.8);
      for (let k = 0; k < 4; k++) { c.strokeStyle = 'rgba(20,0,30,0.7)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-3, -3.6 - k * 3.4); c.lineTo(3, -3.6 - k * 3.4); c.stroke(); }
      ell(c, 0, -17.2, 3.2, 1.7); BK(c, RG(c, 0, -17.2, 3.2, ['#f4ff90', '#98e028', '#2a6a0c']), '#14001a', 0.5); if (D3()) glow(c, 0, -17.2, 8, '#a8ff30', 0.55);
      ell(c, 0, 1.2, 5.2, 4.8); BK(c, RG(c, 0, 1.2, 5.2, ['#e8ffa0', '#78c020', '#245a0c']), '#14001a', 0.7); hilite(c, -1.6, -0.6, 1.8, 1.2, 0.8);
      c.restore();
    }
    for (const s of [-1, 1]) { // serrated mandibles flanking the maw
      c.beginPath(); c.moveTo(s * 11, 30); c.quadraticCurveTo(s * 25, 36, s * 20, 52); c.quadraticCurveTo(s * 18, 44, s * 12, 40); c.closePath();
      BK(c, LG(c, s * 10, 0, s * 24, 0, ['#fff4d8', '#d8bc84', '#6a4a24']), '#2a1808', 0.8);
      for (let k = 0; k < 4; k++) { const t = 0.2 + k * 0.2, px = s * (11 + 9 * t), py = 36 + 14 * t; poly(c, [px, py, px - s * 3.4, py + 1.4, px - s * 0.6, py + 3.2]); BK(c, '#fff4d8', '#2a1808', 0.3); }
    }
    for (const s of [-1, 1]) { ell(c, s * 36, -2, 13.5, 13.5); BK(c, RG(c, s * 36, -2, 13.5, ['#c050c8', '#561060', '#1c0024']), '#10001a', 0.9); }
    ell(c, 0, 26, 17, 11); BK(c, RG(c, 0, 26, 17, ['#d058d8', '#6a1272', '#22002a']), '#10001a', 0.9);
  });
}
function citBody() {
  return artCanvas(136, 104, c => {
    for (const x of [-30, -10, 10, 30]) { // main thruster banks along the stern
      rr(c, x - 6, -50, 12, 8, 1.6); BK(c, LG(c, x - 6, 0, x + 6, 0, ['#8a96b0', '#3c4660', '#12161e']), '#06080e', 0.8);
      lines(c, [[x - 5.6, -46, x + 5.6, -46]], '#0a0e1c', 0.3); nozzle(c, x, -49.6, 4.8, 2.0, ['#ffffff', '#58c8ff', '#1858e8']);
    }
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
    // docking bay with launch rails, hazard frame and bay lights
    rr(c, -14, 26, 28, 9, 1.4); BK(c, '#06080e', '#fcd800', 0.9); for (const x of [-9, -3, 3, 9]) { rr(c, x - 0.4, 27, 0.8, 7, 0.2); BK(c, '#46527a', null); }
    for (const x of [-12.4, 12.4]) { ell(c, x, 30.5, 0.7, 0.7); BK(c, '#38d868', null); }
    for (const s of [-1, 1]) {
      ell(c, s * 44, 18, 12.5, 12.5); BK(c, RG(c, s * 44, 18, 12.5, ['#3a4668', '#10162a']), '#04060c', 0.9);
      rr(c, s * 22 - 9.5, -25.5, 19, 19, 2); BK(c, LG(c, 0, -25, 0, -6, ['#4a5678', '#161c30']), '#04060c', 0.9);
      // shield-projector dish: concentric reflector rings + emitter tip
      ell(c, s * 42, -27, 6.6, 6.6); BK(c, RG(c, s * 42, -27, 6.6, ['#c8d2e8', '#6a789a', '#2a3248']), '#060810', 0.7);
      ell(c, s * 42, -27, 4.2, 4.2); BK(c, RG(c, s * 42, -27, 4.2, ['#1a2240', '#46527a']), null); ell(c, s * 42, -27, 1.6, 1.6); BK(c, RG(c, s * 42, -27, 1.6, ['#ffffff', '#58d8ff', '#1858e8']), null); if (D3()) glow(c, s * 42, -27, 7, '#58d8ff', 0.5);
      for (const [gx, gy] of [[s * 54, -10], [s * 54, 12]]) { // point-defence twin guns
        ell(c, gx, gy, 3, 3); BK(c, RG(c, gx, gy, 3, ['#9aa4ba', '#3c4560', '#141826']), '#04060c', 0.5); for (const b of [-0.8, 0.8]) { rr(c, gx + b - 0.35, gy + 1, 0.7, 4.8, 0.2); BK(c, '#14161e', null); }
      }
      c.strokeStyle = '#c8d2e8'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(s * 50, -20); c.lineTo(s * 58, -44); c.stroke(); ell(c, s * 58, -44.4, 1.1, 1.1); BK(c, '#ff4020', null);
      rr(c, s * 62 - 2.6, -3.4, 5.2, 6.8, 1.2); BK(c, '#3a2c08', '#06080e', 0.5);
    }
    rivets(c, [-56, -10, 56, -10, -56, 10, 56, 10, -26, 36, 26, 36, -26, -38, 26, -38]);
  });
}
