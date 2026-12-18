'use strict';
// ---------------------------------------------------------------------------
// Cockpit panel under the playfield: damage status (left), canopy view (centre),
// artificial horizon + altimeter (right). Also the ship damage model helpers.
// ---------------------------------------------------------------------------
let PANEL_H = 58; // one row of equal-height modules; everything else is playfield (see resize())
const PANEL_MIN = 29, PANEL_ROW = 58, COMPACT_H = 44; // PANEL_ROW: status, canopy and instruments share one 52px-high row
const ZONES = ['eng', 'gun', 'lw', 'rw'];
const ZONE_NAME = { eng: 'ENG', gun: 'GUN', lw: 'L-W', rw: 'R-W' };
const CK = { roll: 0, pitch: 0, lastY: null, lastX: null, alt: 0 };

function resetDamage() { P.hp = 100; P.zones = { eng: 0, gun: 0, lw: 0, rw: 0 }; P.hitFlash = 0; }
function repairShip() { P.hp = 100; for (const k of ZONES) P.zones[k] = 0; }

// apply damage to the hull and to one random subsystem; returns true when the ship is destroyed
function damageShip(amount) {
  P.hp = Math.max(0, P.hp - amount);
  const z = ZONES[(Math.random() * 4) | 0];
  P.zones[z] = Math.min(1, P.zones[z] + amount / 55);
  P.hitFlash = 24;
  return P.hp <= 0;
}

function zoneColor(v) {
  if (v < 0.01) return '#58d854';
  if (v < 0.5) return '#fcd800';
  if (v < 1) return '#fc9838';
  return blink(8) ? '#d82800' : '#7c1400';
}

function drawStatusModule(c, x, y, w, h) {
  const hp = Math.max(0, Math.round(P.hp));
  if (h < COMPACT_H) { // compact strip: hull text, four zone pips, hull bar
    text(c, 'HULL ' + hp + '%', x + 3, y + 2, hp > 50 ? '#bcbcbc' : (hp > 25 ? '#fcd800' : (blink(10) ? '#fc7460' : '#d82800')));
    const pw = Math.floor((w - 12) / 4);
    ZONES.forEach((k, i) => {
      const px = x + 3 + i * (pw + 2), v = P.zones[k];
      c.fillStyle = '#202020'; c.fillRect(px, y + 10, pw, 4);
      c.fillStyle = zoneColor(v); c.fillRect(px, y + 10, Math.round(pw * (1 - v)), 4);
    });
    c.fillStyle = '#202020'; c.fillRect(x + 3, y + h - 6, w - 6, 4);
    c.fillStyle = hp > 50 ? '#58d854' : (hp > 25 ? '#fcd800' : '#d82800'); c.fillRect(x + 3, y + h - 6, Math.round((w - 6) * hp / 100), 4);
    return;
  }
  text(c, 'HULL ' + hp + '%', x + 3, y + 3, hp > 50 ? '#bcbcbc' : (hp > 25 ? '#fcd800' : (blink(10) ? '#fc7460' : '#d82800')));
  // zone list
  ZONES.forEach((k, i) => {
    const ry = y + 13 + i * 8, v = P.zones[k];
    text(c, ZONE_NAME[k], x + 3, ry, '#7c7c7c');
    c.fillStyle = '#202020'; c.fillRect(x + 22, ry, 16, 5);
    c.fillStyle = zoneColor(v); c.fillRect(x + 22, ry, Math.round(16 * (1 - v)), 5);
  });
  // top-view silhouette
  const ax = x + w - 20, ay = y + 12, Z = P.zones, fl = P.hitFlash > 0 && (P.hitFlash >> 1) & 1;
  const col = k => fl ? '#fcfcfc' : zoneColor(Z[k]);
  c.fillStyle = col('lw'); c.beginPath(); c.moveTo(ax - 2, ay + 12); c.lineTo(ax - 16, ay + 26); c.lineTo(ax - 16, ay + 29); c.lineTo(ax - 2, ay + 26); c.fill();
  c.fillStyle = col('rw'); c.beginPath(); c.moveTo(ax + 2, ay + 12); c.lineTo(ax + 16, ay + 26); c.lineTo(ax + 16, ay + 29); c.lineTo(ax + 2, ay + 26); c.fill();
  c.fillStyle = col('gun'); c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + 3, ay + 10); c.lineTo(ax - 3, ay + 10); c.fill();
  c.fillStyle = '#7c7c7c'; c.fillRect(ax - 3, ay + 10, 6, 13);
  c.fillStyle = col('eng'); c.fillRect(ax - 4, ay + 23, 3, 7); c.fillRect(ax + 1, ay + 23, 3, 7);
  // hull bar
  c.fillStyle = '#202020'; c.fillRect(x + 3, y + h - 8, w - 6, 5);
  c.fillStyle = hp > 50 ? '#58d854' : (hp > 25 ? '#fcd800' : '#d82800'); c.fillRect(x + 3, y + h - 8, Math.round((w - 6) * hp / 100), 5);
}

const CK_SKY = [['#3cbcfc', '#0058f8'], ['#580058', '#881400'], ['#000020', '#0c0c48']];

function drawHorizon(c, cx, cy, r, roll, pitch, pal, stars) {
  c.save(); c.translate(cx, cy); c.rotate(roll);
  const hy = pitch;
  c.fillStyle = pal[0]; c.fillRect(-r * 2, -r * 3 + hy, r * 4, r * 3);
  c.fillStyle = pal[1]; c.fillRect(-r * 2, hy, r * 4, r * 3);
  if (stars) { c.fillStyle = '#fcfcfc'; for (let i = 0; i < 14; i++) c.fillRect(((i * 37) % (r * 3)) - r * 1.5, hy - 4 - ((i * 53) % (r * 2)), 1, 1); }
  c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(-r * 2, hy, r * 4, 1);
  c.restore();
}


// ---- forward contacts: silhouettes sized by the unit's real extent -------------------------
// Apparent size = unit span x perspective (70 / (distance + 30)), so a boss (~110 wide) fills the
// canopy as it closes in while a dart (~15 wide) stays a speck.  Shapes are drawn in [-1,1] space.
const CT_DOT = { dart: '#d82800', saucer: '#9ca4b0', gunship: '#9ca4b0', carrier: '#8c94a0', spore: '#58d854', sweeper: '#b0b8c4',
  mine: '#7c7c7c', boss0: '#9ca4b0', boss1: '#b800bc', boss2: '#586070', bullet: '#fcd800' };
function drawContact(c, type, sx, sy, pw, ph, obj) {
  if (pw < 4.5) { // too far to see detail: outlined dot
    const w = Math.max(1, Math.round(pw)), h = Math.max(1, Math.round(ph));
    c.fillStyle = '#000'; c.fillRect(Math.round(sx - w / 2) - 1, Math.round(sy - h / 2) - 1, w + 2, h + 2);
    c.fillStyle = CT_DOT[type] || '#fff'; c.fillRect(Math.round(sx - w / 2), Math.round(sy - h / 2), w, h);
    return;
  }
  const hw = pw / 2, hh = ph / 2, X = u => Math.round(sx + u * hw), Y = v => Math.round(sy + v * hh);
  const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.closePath(); c.fill(); };
  const rect = (u0, v0, u1, v1, col) => { c.fillStyle = col; c.fillRect(X(u0), Y(v0), Math.max(1, X(u1) - X(u0)), Math.max(1, Y(v1) - Y(v0))); };
  const oval = (u, v, ru, rv, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(X(u), Y(v), Math.max(0.6, ru * hw), Math.max(0.6, rv * hh), 0, 0, Math.PI * 2); c.fill(); };
  switch (type) {
    case 'dart': poly([[0, -1], [1, 0.8], [0.3, 0.35], [0, 0.9], [-0.3, 0.35], [-1, 0.8]], '#d82800'); rect(-0.12, -0.5, 0.12, 0.6, '#fc9838'); break;
    case 'saucer': oval(0, 0.25, 1, 0.5, '#7c8490'); oval(0, -0.1, 0.5, 0.6, '#3cbcfc'); rect(-0.9, 0.2, 0.9, 0.32, '#c8d0dc'); break;
    case 'gunship': poly([[-1, 0.25], [-0.4, -0.25], [0.4, -0.25], [1, 0.25], [0.5, 0.7], [-0.5, 0.7]], '#6c7480');
      poly([[0, -1], [0.3, 0.7], [-0.3, 0.7]], '#b0b8c4'); rect(-0.8, 0.2, -0.55, 0.7, '#fcd800'); rect(0.55, 0.2, 0.8, 0.7, '#fcd800'); oval(0, -0.2, 0.12, 0.25, '#3cbcfc'); break;
    case 'carrier': rect(-1, -0.4, 1, 0.55, '#505860'); rect(-1, -0.4, 1, -0.2, '#8c94a0'); rect(-0.5, 0, 0.5, 0.45, '#181c20'); rect(-0.92, 0.1, -0.78, 0.25, '#d82800'); rect(0.78, 0.1, 0.92, 0.25, '#d82800'); break;
    case 'spore': oval(0, 0, 1, 1, '#2c8c34'); oval(0, 0, 0.7, 0.7, '#58d854'); oval(-0.2, -0.2, 0.2, 0.2, '#c8fc9c'); break;
    case 'sweeper': poly([[-1, 0], [-0.3, -0.6], [0.3, -0.6], [1, 0], [0.3, 0.55], [-0.3, 0.55]], '#b0b8c4'); rect(-1, -0.12, -0.8, 0.12, '#d82800'); rect(0.8, -0.12, 1, 0.12, '#d82800'); break;
    case 'mine': oval(0, 0, 0.75, 0.75, '#7c7c7c'); rect(-1, -0.1, 1, 0.1, '#7c7c7c'); rect(-0.1, -1, 0.1, 1, '#7c7c7c'); oval(0, 0, 0.25, 0.25, blink(10) ? '#fc3c28' : '#7c1400'); break;
    case 'boss0': // IRON LEVIATHAN: armoured hull, twin turrets, bridge, glowing core
      poly([[-1, 0.1], [-0.82, -0.35], [0.82, -0.35], [1, 0.1], [0.6, 0.85], [-0.6, 0.85]], '#6c7480'); rect(-0.85, -0.5, 0.85, -0.32, '#9ca4b0');
      oval(-0.62, -0.5, 0.17, 0.3, '#404850'); oval(0.62, -0.5, 0.17, 0.3, '#404850'); rect(-0.66, -1, -0.58, -0.5, '#303840'); rect(0.58, -1, 0.66, -0.5, '#303840');
      rect(-0.12, -0.85, 0.12, -0.35, '#b0b8c4'); rect(-0.7, 0.2, 0.7, 0.28, '#404850'); oval(0, 0.5, 0.2, 0.25, blink(14) ? '#fc7460' : '#d82800'); break;
    case 'boss1': // HIVE QUEEN: organic body, glaring eyes, toothed maw
      oval(0, 0, 1, 0.92, '#6c1c58'); oval(0, -0.1, 0.8, 0.7, '#8c2c78'); rect(-0.08, -1, 0.08, -0.5, '#a83c90');
      oval(-0.6, -0.2, 0.2, 0.26, '#fcd800'); oval(0.6, -0.2, 0.2, 0.26, '#fcd800'); oval(-0.6, -0.2, 0.07, 0.2, '#300018'); oval(0.6, -0.2, 0.07, 0.2, '#300018');
      oval(0, 0.5, 0.42, 0.32, '#300018'); for (let t = -3; t <= 3; t += 2) rect(t * 0.1 - 0.04, 0.3, t * 0.1 + 0.04, 0.45, '#fcfcfc'); break;
    case 'boss2': // OVERMIND CITADEL: station block, railguns, mine pods, cyan core
      rect(-0.4, -0.55, 0.4, 0.85, '#586070'); rect(-1, 0, -0.4, 0.55, '#404850'); rect(0.4, 0, 1, 0.55, '#404850');
      rect(-1, 0.1, -0.82, 0.95, '#7c8490'); rect(0.82, 0.1, 1, 0.95, '#7c8490'); oval(-0.52, -0.6, 0.2, 0.28, '#9ca4b0'); oval(0.52, -0.6, 0.2, 0.28, '#9ca4b0');
      rect(-0.04, -1, 0.04, -0.55, '#b0b8c4'); oval(0, 0.2, 0.26, 0.3, blink(12) ? '#fcfcfc' : '#3cbcfc'); break;
    default: c.fillStyle = CT_DOT[type] || '#fff'; c.fillRect(X(-1), Y(-1), Math.max(1, pw), Math.max(1, ph));
  }
  if (obj && type.startsWith('boss')) drawBossDamage(c, obj, sx, sy, pw, ph);
}
// Boss damage on the forward contact: where each part sits on the head-on silhouette (same order as BOSSES[].parts)
const BOSS_ANCHOR = [
  [[-0.62, -0.5], [0.62, -0.5], [0, 0.5]],                          // IRON LEVIATHAN: turret, turret, core
  [[-0.6, -0.2], [0.6, -0.2], [0, 0.5]],                            // HIVE QUEEN: eye, eye, maw core
  [[-0.91, 0.5], [0.91, 0.5], [-0.52, -0.6], [0.52, -0.6], [0, 0.2]] // OVERMIND CITADEL: cannon x2, pod x2, core
];
// Hit flash on the part that is being shot, charred holes with embers and smoke where parts were destroyed, smoke from badly hurt parts,
// scorch marks as the whole hull weakens, a hull bar, and blasts while the boss is going down.
function drawBossDamage(c, b, sx, sy, pw, ph) {
  const A = BOSS_ANCHOR[b.stage]; if (!A) return;
  const hw = pw / 2, hh = ph / 2, t = G.t, frac = bossHpFrac(b), ap = (u, v) => [Math.round(sx + u * hw), Math.round(sy + v * hh)];
  const blob = (u, v, r, col, al = 1) => { c.globalAlpha = al; c.fillStyle = col; const q = ap(u, v); c.beginPath(); c.ellipse(q[0], q[1], Math.max(0.8, r * hw), Math.max(0.8, r * hh), 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; };
  const smoke = (u, v, n, k0) => { for (let k = 0; k < n; k++) { const ph0 = ((t * 0.025 + k / n + k0 * 0.31) % 1); blob(u + Math.sin(ph0 * 6 + k0 + k) * 0.1, v - ph0 * 0.9, 0.06 + ph0 * 0.12, '#303030', 0.7 * (1 - ph0)); } };
  if (frac < 0.75) { const n = frac < 0.4 ? 4 : 2; for (let k = 0; k < n; k++) blob(Math.sin(k * 5.1 + b.stage) * 0.6, Math.cos(k * 3.7 + b.stage) * 0.5, 0.14 + 0.03 * k, '#101010', 0.55); } // scorch marks
  b.parts.forEach((p, i) => {
    const a = A[i]; if (!a) return;
    const r = p.kind === 'core' ? 0.26 : 0.2;
    if (!p.alive) { // destroyed: charred crater, embers, smoke
      blob(a[0], a[1], r * 1.1, '#101010'); blob(a[0], a[1], r * 0.62, '#2a1408');
      if (((t + i * 5) >> 2) & 1) blob(a[0] + 0.05, a[1] - 0.03, 0.06, '#fc9838');
      if (!b.dying) smoke(a[0], a[1], 3, i);
    } else if (p.flash > 0) blob(a[0], a[1], r * 1.2, '#fcfcfc'); // being hit
    else if (p.hp < p.max * 0.5) { smoke(a[0], a[1], 1, i); if (((t + i * 7) % 18) < 3) blob(a[0], a[1], 0.07, '#fcd800'); } // badly hurt
  });
  if (b.dying) { // going down: a string of blasts over the hull
    for (let k = 0; k < 5; k++) {
      const q = Math.floor(t / 4) + k * 7, u = Math.sin(q * 12.9898) * 0.85, v = Math.sin(q * 78.233) * 0.8, f = ((t >> 1) + k) % 4;
      blob(u, v, 0.14 + f * 0.05, f < 2 ? '#fcfcfc' : '#fc9838', 0.9 - f * 0.15);
    }
  } else if (pw >= 14) { // hull bar over the contact
    const bx = Math.round(sx - hw), by = Math.round(sy - hh) - 4, bw = Math.max(4, Math.round(pw));
    c.fillStyle = '#000'; c.fillRect(bx - 1, by - 1, bw + 2, 4); c.fillStyle = '#404040'; c.fillRect(bx, by, bw, 2);
    c.fillStyle = frac > 0.5 ? '#d82800' : (blink(8) ? '#fcd800' : '#d82800'); c.fillRect(bx, by, Math.round(bw * frac), 2);
  }
}

// ---- carrier seen from the cockpit on final approach ------------------------------------------
// Perspective: a point D ahead and e below the eye lands at (cx + u*Fx/D, hy + e*Fy/D).
function drawCarrierAhead(c, cx, hy, S) {
  const L = G.land, Fx = 90 * S, Fy = 70 * S, DW = 40;
  // dir > 0: coming in over the stern; dir < 0 (after a U-turn): seen from the bow end, the whole picture mirrored
  const dir = L.dir || 1, eye = Math.max(2, DECK_Y - L.py + 1), near = dir > 0 ? L.cx - L.px : L.px - (L.cx + CARR_LEN), far = near + CARR_LEN;
  if (far < 5) return; // flown past the far end
  const nD = Math.max(near, 5);
  const Y = (e, D) => Math.round(hy + e * Fy / D), X = (u, D) => Math.round(cx + u * Fx / D);
  if (near > 5) { // stern face + waterline
    const x0 = X(-DW * 0.92, nD), x1 = X(DW * 0.92, nD), yN = Y(eye, nD), yB = Y(eye + 22, nD);
    c.fillStyle = '#2c3036'; c.fillRect(x0, yN, Math.max(1, x1 - x0), Math.max(1, yB - yN));
    c.fillStyle = '#881400'; c.fillRect(x0, yB - 1, Math.max(1, x1 - x0), 1);
  }
  c.fillStyle = '#4c5058'; c.beginPath(); // flight deck
  c.moveTo(X(-DW, nD), Y(eye, nD)); c.lineTo(X(DW, nD), Y(eye, nD)); c.lineTo(X(DW, far), Y(eye, far)); c.lineTo(X(-DW, far), Y(eye, far)); c.closePath(); c.fill();
  c.strokeStyle = '#9ca4b0'; c.lineWidth = 1; c.beginPath();
  c.moveTo(X(-DW, nD) + 0.5, Y(eye, nD)); c.lineTo(X(-DW, far) + 0.5, Y(eye, far)); c.moveTo(X(DW, nD) + 0.5, Y(eye, nD)); c.lineTo(X(DW, far) + 0.5, Y(eye, far)); c.stroke();
  c.fillStyle = '#fcfcfc'; // centre-line dashes
  for (let j = 0; j < 12; j++) { const D = near + j * 30 + 8; if (D < 6) continue; const y2 = Y(eye, D + 12), y1 = Y(eye, D); c.fillRect(Math.round(cx - Math.max(0.5, 0.6 * Fx / D)), y2, Math.max(1, Math.round(1.2 * Fx / D)), Math.max(1, y1 - y2)); }
  c.fillStyle = '#fcd800'; // arresting wires
  for (const w of WIRES) { const D = near + (dir > 0 ? w : CARR_LEN - w); if (D > 5) c.fillRect(X(-DW, D), Y(eye, D), Math.max(1, X(DW, D) - X(-DW, D)), 1); }
  const Dm = near + (dir > 0 ? 230 : CARR_LEN - 230), mi = dir > 0 ? 1 : -1; // island superstructure on the port (left) side: clear of the plane's line of sight in the side view
  if (Dm > 6) {
    const x0 = Math.min(X(-54 * mi, Dm), X(-26 * mi, Dm)), x1 = Math.max(X(-54 * mi, Dm), X(-26 * mi, Dm)), yT = Y(eye - 36, Dm), yB = Y(eye, Dm);
    c.fillStyle = '#8c94a0'; c.fillRect(x0, yT, Math.max(1, x1 - x0), Math.max(1, yB - yT));
    c.fillStyle = '#5c646c'; c.fillRect(x0, Y(eye - 12, Dm), Math.max(1, x1 - x0), Math.max(1, yB - Y(eye - 12, Dm)));
    c.fillStyle = '#3cbcfc'; c.fillRect(x0, yT + 1, Math.max(1, x1 - x0), 1);
    c.fillStyle = '#b0b8c4'; c.fillRect(Math.round((x0 + x1) / 2), yT - Math.max(1, Math.round(10 * Fy / Dm)), 1, Math.max(1, Math.round(10 * Fy / Dm)));
  }
  for (let j = 0; j < 10; j++) { // edge lights: green port / red starboard, chasing
    const D = near + j * 35 + 6; if (D < 6) continue; const on = ((G.t >> 3) + j) % 4 === 0, y = Y(eye, D);
    c.fillStyle = on ? '#fcfcfc' : (dir > 0 ? '#58d854' : '#d82800'); c.fillRect(X(-DW - 2, D), y, 1, 1);
    c.fillStyle = on ? '#fcfcfc' : (dir > 0 ? '#d82800' : '#58d854'); c.fillRect(X(DW + 2, D), y, 1, 1);
  }
}


// ---- tanker + drogue seen from behind during aerial refuelling --------------------------------
// Same perspective as the carrier view: a point D ahead, e below the eye -> (cx + u*Fx/D, hy + e*Fy/D).
function drawTankerAhead(c, cx, hy, w, h, x, y, S, fb) {
  const L = G.land, Fx = 90 * S, Fy = 70 * S, eyeY = L.py - 2, probeX = L.px + REF.probe;
  const d = drogueAt(L), plug = L.st === 'plug', done = L.st === 'done';
  const X = (u, D) => Math.round(cx + u * Fx / D), Y = (wy, D) => Math.round(hy + (wy - eyeY) * Fy / D);
  const R = (u0, wy0, u1, wy1, D, col) => { // box in world units at distance D, never thinner than 1 px
    const xa = X(u0, D), xb = X(u1, D), ya = Y(wy0, D), yb = Y(wy1, D);
    c.fillStyle = col; c.fillRect(Math.min(xa, xb), Math.min(ya, yb), Math.max(1, Math.abs(xb - xa)), Math.max(1, Math.abs(yb - ya)));
  };
  const O = (u, wy, ru, rv, D, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(X(u, D), Y(wy, D), Math.max(0.8, ru * Fx / D), Math.max(0.8, rv * Fy / D), 0, 0, Math.PI * 2); c.fill(); };
  const Dm = Math.max(L.tx - 40 - L.px, 8), Dt = Math.max(L.tx - 64 - L.px, 8); // wings / tail distances
  if (L.tx - 20 - L.px > 8) {
    const ty = L.ty;
    R(-62, ty - 1, -6, ty + 4, Dm, '#7c8490'); R(6, ty - 1, 62, ty + 4, Dm, '#7c8490'); // wings
    R(-62, ty - 1, 62, ty, Dm, '#d0d8e4'); // leading edge highlight
    O(-26, ty + 7, 3.2, 3.2, Dm, '#4c5460'); O(26, ty + 7, 3.2, 3.2, Dm, '#4c5460'); // engine pods
    O(-26, ty + 7, 1.8, 1.8, Dm, '#181c20'); O(26, ty + 7, 1.8, 1.8, Dm, '#181c20');
    O(0, ty, 6.5, 6.5, Dm, '#9ca4b0'); O(0, ty - 2, 4.5, 3.5, Dm, '#d0d8e4'); // fuselage
    R(-3, ty - 3, 3, ty + 1, Dt, '#4c5460'); // cargo ramp / tail cone
    R(-2, ty - 30, 2, ty - 4, Dt, '#b0b8c4'); R(-2, ty - 30, 2, ty - 24, Dt, '#d82800'); // tail fin
    R(-22, ty - 26, 22, ty - 23, Dt, '#9ca4b0'); // T-tail stabiliser
  }
  // hose from the tanker's pod to the drogue
  const ax = L.tx + REF.hoseX, ay = L.ty + REF.hoseY;
  const Da = Math.max(ax - L.px, 8), Dd = Math.max((plug ? probeX + 3 : d.x + 4) - probeX, 8);
  const dy = plug ? eyeY : done ? ay + 4 : d.y;
  const x0 = X(0, Da), y0 = Y(ay, Da), x1 = X(0, Dd), y1 = Y(dy, Dd);
  c.strokeStyle = '#202028'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0 + 0.5, y0 + 0.5); c.lineTo(x1 + 0.5, y1 + 0.5); c.stroke();
  if (!(done && L.t > 40)) { // drogue: orange ring, dark coupling at the centre
    const r = Math.min(7 * Fx / Dd, 11 * S); // capped: right up close it must not swallow the canopy
    c.fillStyle = '#000'; c.beginPath(); c.arc(x1, y1, Math.max(2.5, r + 1), 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fc7c20'; c.beginPath(); c.arc(x1, y1, Math.max(2, r), 0, Math.PI * 2); c.fill();
    c.fillStyle = '#d85010'; c.beginPath(); c.arc(x1, y1, Math.max(1.2, r * 0.62), 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fcfcfc'; c.beginPath(); c.arc(x1, y1, Math.max(0.8, r * 0.3), 0, Math.PI * 2); c.fill();
    if (plug && blink(8)) { c.fillStyle = '#58d854'; c.fillRect(x1 - 1, y1 - Math.round(r) - 3, 3, 1); }
  }
  // our own refuelling probe, pointing at the reticle from the bottom of the canopy
  c.fillStyle = '#bcbcbc'; c.fillRect(cx, hy + Math.round(h * 0.18), 1, Math.max(2, y + h - fb - (hy + Math.round(h * 0.18)))); c.fillStyle = '#fcfcfc'; c.fillRect(cx - 1, hy + Math.round(h * 0.18) - 1, 3, 2);
}

function drawCockpitView(c, x, y, w, h) {
  const lnd = G.state === 'landing' && G.land, ref = lnd && G.land.kind === 'refuel';
  const st = STAGES[G.stage] ? STAGES[G.stage].bg : 0, pal = CK_SKY[st], S = w / 77;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  const cx = x + w / 2, cy = y + h / 2, hz = CK.pitch;
  drawHorizon(c, cx, cy, w, CK.roll, hz, pal, st === 2);
  // ground rush lines (rotate with the horizon)
  c.save(); c.translate(cx, cy); c.rotate(CK.roll);
  c.fillStyle = 'rgba(255,255,255,0.25)';
  for (let k = 0; k < 5; k++) { const f = ((k + (G.t * 0.02) % 1) / 5), yy = hz + 2 + f * f * h; c.fillRect(-w, yy, w * 2, 1); }
  for (let k = -3; k <= 3; k++) c.fillRect(k * f2(w), hz, 1, 0.5);
  c.restore();
  const hy = cy + hz;
  if (lnd && !ref) drawCarrierAhead(c, cx, hy, S);
  if (ref && G.land.dir > 0) drawTankerAhead(c, cx, hy, w, h, x, y, S, h < COMPACT_H ? 2 : 5); // after a U-turn the tanker is behind us
  if (!lnd) { // contacts ahead, far to near
    const list = [];
    const place = (ox, oy, spanW, spanH, maxDz, type, obj) => {
      const dz = P.y - oy; if (dz < 4 || dz > maxDz) return;
      const k = 70 / (dz + 30), pw = Math.max(1.5, spanW * k * S), ph = Math.max(1.5, spanH * k * S * 0.55);
      list.push({ dz, type, pw, ph, obj, sx: cx + (ox - P.x) * k * 0.9 * S + (obj && obj.dying ? ((G.t & 1) * 2 - 1) * 1.5 : 0), sy: hy - 2 + 10 * k * S });
    };
    for (const e of G.enemies) if (!e.dead && !e.ground && e.y < P.y) place(e.x, e.y, e.hw * 2, e.hh * 2, 300, e.type);
    if (G.boss && G.boss.y != null) place(G.boss.x, G.boss.y, G.boss.hw * 2, G.boss.hh * 2, 600, 'boss' + (G.boss.stage | 0), G.boss);
    for (const b of G.eb) if (b.y < P.y) place(b.x, b.y, 3, 3, 300, 'bullet');
    list.sort((a, b) => b.dz - a.dz);
    for (const o of list) drawContact(c, o.type, o.sx, o.sy, o.pw, o.ph, o.obj);
  }
  // HUD reticle
  c.fillStyle = '#58d854'; c.fillRect(cx - 5, cy, 3, 1); c.fillRect(cx + 3, cy, 3, 1); c.fillRect(cx, cy - 5, 1, 3); c.fillRect(cx, cy + 3, 1, 3);
  // canopy frame
  const fb = h < COMPACT_H ? 2 : 5, fs = Math.max(5, Math.round(w * 0.13));
  c.fillStyle = '#181818';
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + fs, y); c.lineTo(x, y + h * 0.55); c.fill();
  c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w - fs, y); c.lineTo(x + w, y + h * 0.55); c.fill();
  c.fillRect(x, y + h - fb, w, fb); c.fillRect(cx - 1, y, 2, h < COMPACT_H ? 2 : 4);
  c.fillStyle = '#404040'; c.fillRect(x, y + h - fb - 1, w, 1);
  // cracked glass
  const hp = P.hp;
  c.fillStyle = 'rgba(255,255,255,0.75)';
  const crack = (x0, y0, pts) => { for (let i = 0; i < pts.length; i += 2) { const px = x + x0 + pts[i], py = y + y0 + pts[i + 1]; c.fillRect(px, py, 1, 1); } };
  if (hp < 70) crack(w * 0.62, 6, [0, 0, 1, 1, 2, 2, 3, 2, 4, 3, 5, 5, 6, 6, 3, 3, 2, 5, 1, 7]);
  if (hp < 45) crack(w * 0.18, 10, [0, 0, 1, 1, 2, 1, 3, 2, 4, 4, 5, 5, 6, 7, 2, 3, 1, 4, 0, 6, 7, 8]);
  if (hp < 25) { crack(w * 0.4, 4, [0, 0, 1, 2, 2, 3, 3, 5, 4, 6, 5, 8, 6, 9, 7, 11, -1, 3, -3, 4, -5, 6, 3, 2, 5, 1, 7, 1]); c.fillStyle = 'rgba(0,0,0,' + (blink(6) ? 0.45 : 0.15) + ')'; c.fillRect(x, y, w, h); }
  if (P.hitFlash > 0) { c.fillStyle = 'rgba(216,40,0,' + Math.min(0.6, P.hitFlash / 40) + ')'; c.fillRect(x, y, w, h); }
  c.restore();
}
function f2(w) { return w / 7; }

function drawInstruments(c, x, y, w, h) {
  const lnd = G.state === 'landing' && G.land, st = STAGES[G.stage] ? STAGES[G.stage].bg : 0;
  const compact = h < COMPACT_H, r = Math.floor(Math.min(h / 2 - (compact ? 2 : 3), 21)), gx = x + r + 3, gy = y + h / 2 - (compact ? 0 : 1);
  // artificial horizon ball
  c.save(); c.beginPath(); c.arc(gx, gy, r, 0, Math.PI * 2); c.clip();
  drawHorizon(c, gx, gy, r, CK.roll * 1.8, CK.pitch * 1.4, CK_SKY[st], st === 2);
  c.save(); c.translate(gx, gy); c.rotate(CK.roll * 1.8);
  c.fillStyle = '#fcfcfc'; for (const d of [-12, -6, 6, 12]) c.fillRect(-(d % 12 ? 3 : 5), d + CK.pitch * 1.4, d % 12 ? 6 : 10, 1);
  c.restore(); c.restore();
  c.strokeStyle = '#7c7c7c'; c.lineWidth = 1.5; c.beginPath(); c.arc(gx, gy, r, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#fcd800'; c.fillRect(gx - 8, gy, 5, 1); c.fillRect(gx + 4, gy, 5, 1); c.fillRect(gx - 1, gy - 1, 3, 3);
  c.fillRect(gx - 8, gy, 1, 2); c.fillRect(gx + 8, gy, 1, 2);
  const alt = CK.alt;
  if (compact) { // altitude as a plain read-out
    const tx = gx + r + 6;
    text(c, 'ALT', tx, y + 3, '#7c7c7c');
    text(c, String(Math.max(0, Math.round(alt / 10) * 10)), tx, y + 12, '#58d854');
    return;
  }
  // altimeter tape
  const tx = gx + r + 5, tw = x + w - tx - 2, th = h - 14, ty = y + 11;
  text(c, 'ALT', tx, y + 2, '#7c7c7c');
  c.fillStyle = '#080c10'; c.fillRect(tx, ty, tw, th);
  c.save(); c.beginPath(); c.rect(tx, ty, tw, th); c.clip();
  const step = 200, per = 6, mid = ty + th / 2;
  for (let a = Math.floor((alt - 800) / step) * step; a <= alt + 800; a += step) {
    const yy = Math.round(mid + (alt - a) / step * per);
    const big = a % 1000 === 0;
    c.fillStyle = big ? '#fcfcfc' : '#7c7c7c'; c.fillRect(tx + tw - (big ? 8 : 4), yy, big ? 8 : 4, 1);
    if (big && Math.abs(yy - mid) > 5) text(c, String(Math.max(0, a / 1000)), tx + 2, yy - 2, '#bcbcbc');
  }
  c.restore();
  c.fillStyle = '#000'; c.fillRect(tx, mid - 4, tw, 9);
  c.fillStyle = '#58d854'; c.fillRect(tx, mid - 4, tw, 1); c.fillRect(tx, mid + 4, tw, 1);
  text(c, String(Math.max(0, Math.round(alt / 10) * 10)), tx + tw - 2, mid - 2, '#58d854', 1, 'right');
}

function drawCockpitPanel(c) {
  const lnd = G.state === 'landing' && G.land, L = G.land;
  if (lnd) { // flight attitude from the landing model: descending drops the nose, the horizon rises
    CK.roll += (0 - CK.roll) * 0.1;
    CK.pitch += (Math.max(-8, Math.min(8, -((L.vy || 0) - 0.35) * 7)) - CK.pitch) * 0.1;
    const target = L.kind === 'refuel' ? 15000 : Math.max(0, DECK_Y - (L.py || 0) - 5) * 8;
    CK.alt += (target - CK.alt) * 0.1;
    CK.lastY = null;
  } else {
    // smooth flight attitude from player motion
    if (CK.lastY == null || P.dead) CK.lastY = P.y;
    const vy = P.y - CK.lastY; CK.lastY = P.y;
    if (SIDE) { // side view: moving up / down the screen is a climb / dive -> the horizon pitches (no roll)
      if (CK.lastX == null || P.dead) CK.lastX = P.x;
      const vx = P.x - CK.lastX; CK.lastX = P.x;
      CK.roll += (0 - CK.roll) * 0.1;
      CK.pitch += (Math.max(-10, Math.min(10, -vx * 5)) - CK.pitch) * 0.1; // + = nose up (horizon drops)
    } else {
      CK.roll += ((-(P.bank || 0) * 0.28) - CK.roll) * 0.1;
      CK.pitch += (Math.max(-10, Math.min(10, -vy * 3)) - CK.pitch) * 0.1; // up the screen = climb: nose up, horizon drops (same as side view)
    }
    const base = [4000, 1500, 60000][(STAGES[G.stage] ? STAGES[G.stage].bg : 0)];
    CK.alt += (base + (H - P.y) * 14 + Math.sin(G.t * 0.02) * 40 - CK.alt) * 0.08;
  }
  if (P.hitFlash > 0) P.hitFlash--;

  const y0 = SH, h = PANEL_H, SWd = SW;
  c.setTransform(RES, 0, 0, RES, 0, 0);
  c.fillStyle = '#16181c'; c.fillRect(0, y0, SWd, h);
  c.fillStyle = '#404850'; c.fillRect(0, y0, SWd, 1);
  c.fillStyle = '#000'; c.fillRect(0, y0 + 1, SWd, 1);
  const mod = (x, y, w, h, bg, fn) => {
    c.fillStyle = '#080a0c'; c.fillRect(x - 1, y - 1, w + 2, h + 2);
    c.fillStyle = bg; c.fillRect(x, y, w, h); fn(c, x, y, w, h);
  };
  const mw = Math.floor((SWd - 8) / 3), my = y0 + 3, mh = h - 6;
  mod(3, my, mw, mh, '#0c1014', drawStatusModule);
  mod(4 + mw, my, mw, mh, '#000', drawCockpitView);
  mod(5 + 2 * mw, my, mw, mh, '#0c1014', drawInstruments);
}
