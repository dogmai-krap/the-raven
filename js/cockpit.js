'use strict';
// ---------------------------------------------------------------------------
// Cockpit panel under the playfield: damage status (left), canopy view (centre),
// artificial horizon + altimeter (right). Also the ship damage model helpers.
// ---------------------------------------------------------------------------
let PANEL_H = 58; // grows on tall screens so the canvas fills the whole display (see resize())
const PANEL_MIN = 58;
const ZONES = ['eng', 'gun', 'lw', 'rw'];
const ZONE_NAME = { eng: 'ENG', gun: 'GUN', lw: 'L-W', rw: 'R-W' };
const CK = { roll: 0, pitch: 0, lastY: null, alt: 0 };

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

function drawCockpitView(c, x, y, w, h) {
  const st = Math.min(2, G.stage | 0), pal = CK_SKY[st];
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  const cx = x + w / 2, cy = y + h / 2, hz = CK.pitch;
  drawHorizon(c, cx, cy, w, CK.roll, hz, pal, st === 2);
  // ground rush lines (rotate with the horizon)
  c.save(); c.translate(cx, cy); c.rotate(CK.roll);
  c.fillStyle = 'rgba(255,255,255,0.25)';
  for (let k = 0; k < 5; k++) { const f = ((k + (G.t * 0.02) % 1) / 5), yy = hz + 2 + f * f * h; c.fillRect(-w, yy, w * 2, 1); }
  for (let k = -3; k <= 3; k++) c.fillRect(k * f2(w) , hz, 1, 0.5);
  c.restore();
  // contacts ahead
  const hy = cy + hz;
  const proj = (ox, oy, size, col) => {
    const dz = P.y - oy; if (dz < 4 || dz > 300) return;
    const sc = 1 / (1 + dz / 70), sx = cx + (ox - P.x) * 0.55 * sc * 1.6, sy = hy + 12 * sc - 4, sz = Math.max(1, Math.round(size * sc));
    c.fillStyle = '#000'; c.fillRect(Math.round(sx - sz / 2) - 1, Math.round(sy - sz / 2) - 1, sz + 2, sz + 2);
    c.fillStyle = col; c.fillRect(Math.round(sx - sz / 2), Math.round(sy - sz / 2), sz, sz);
  };
  for (const e of G.enemies) if (!e.dead && !e.ground && e.y < P.y) proj(e.x, e.y, 9, '#d82800');
  if (G.boss && !G.boss.dying && G.boss.y != null) proj(G.boss.x, G.boss.y, 20, '#b800bc');
  for (const b of G.eb) if (b.y < P.y) proj(b.x, b.y, 2, '#fcd800');
  // HUD reticle
  c.fillStyle = '#58d854'; c.fillRect(cx - 5, cy, 3, 1); c.fillRect(cx + 3, cy, 3, 1); c.fillRect(cx, cy - 5, 1, 3); c.fillRect(cx, cy + 3, 1, 3);
  // canopy frame
  c.fillStyle = '#181818';
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + 10, y); c.lineTo(x, y + h * 0.55); c.fill();
  c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w - 10, y); c.lineTo(x + w, y + h * 0.55); c.fill();
  c.fillRect(x, y + h - 5, w, 5); c.fillRect(cx - 1, y, 2, 4);
  c.fillStyle = '#404040'; c.fillRect(x, y + h - 6, w, 1);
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
  const st = Math.min(2, G.stage | 0), r = Math.min(h / 2 - 3, 21), gx = x + r + 3, gy = y + h / 2 - 1;
  // artificial horizon ball
  c.save(); c.beginPath(); c.arc(gx, gy, r, 0, Math.PI * 2); c.clip();
  drawHorizon(c, gx, gy, r, CK.roll * 1.8, CK.pitch * 1.4, CK_SKY[st], st === 2);
  c.save(); c.translate(gx, gy); c.rotate(CK.roll * 1.8);
  c.fillStyle = '#fcfcfc'; for (const d of [-12, -6, 6, 12]) c.fillRect(-(d % 12 ? 3 : 5), d + CK.pitch * 1.4, d % 12 ? 6 : 10, 1);
  c.restore(); c.restore();
  c.strokeStyle = '#7c7c7c'; c.lineWidth = 1.5; c.beginPath(); c.arc(gx, gy, r, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#fcd800'; c.fillRect(gx - 8, gy, 5, 1); c.fillRect(gx + 4, gy, 5, 1); c.fillRect(gx - 1, gy - 1, 3, 3);
  c.fillRect(gx - 8, gy, 1, 2); c.fillRect(gx + 8, gy, 1, 2);
  // altimeter tape
  const tx = gx + r + 5, tw = x + w - tx - 2, th = h - 14, ty = y + 11;
  text(c, 'ALT', tx, y + 2, '#7c7c7c');
  c.fillStyle = '#080c10'; c.fillRect(tx, ty, tw, th);
  c.save(); c.beginPath(); c.rect(tx, ty, tw, th); c.clip();
  const alt = CK.alt, step = 200, per = 6, mid = ty + th / 2;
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
  const y0 = SH, h = PANEL_H;
  // smooth flight attitude from player motion
  if (CK.lastY == null || P.dead) CK.lastY = P.y;
  const vy = P.y - CK.lastY; CK.lastY = P.y;
  CK.roll += ((-(P.bank || 0) * 0.28) - CK.roll) * 0.1;
  CK.pitch += (Math.max(-10, Math.min(10, vy * 3)) - CK.pitch) * 0.1;
  const base = [4000, 1500, 60000][Math.min(2, G.stage | 0)];
  CK.alt += (base + (H - P.y) * 14 + Math.sin(G.t * 0.02) * 40 - CK.alt) * 0.08;
  if (P.hitFlash > 0) P.hitFlash--;

  c.setTransform(RES, 0, 0, RES, 0, 0);
  c.fillStyle = '#16181c'; c.fillRect(0, y0, SW, h);
  c.fillStyle = '#404850'; c.fillRect(0, y0, SW, 1);
  c.fillStyle = '#000'; c.fillRect(0, y0 + 1, SW, 1);
  const mod = (x, y, w, h, bg, fn) => {
    c.fillStyle = '#080a0c'; c.fillRect(x - 1, y - 1, w + 2, h + 2);
    c.fillStyle = bg; c.fillRect(x, y, w, h); fn(c, x, y, w, h);
  };
  if (h >= 100) { // tall screen: big canopy view on top, status + instruments below
    const bh = PANEL_MIN - 6, vh = h - bh - 9, hw = Math.floor((SW - 8) / 2);
    mod(3, y0 + 3, SW - 6, vh, '#000', drawCockpitView);
    mod(3, y0 + h - bh - 3, hw, bh, '#0c1014', drawStatusModule);
    mod(5 + hw, y0 + h - bh - 3, SW - 8 - hw, bh, '#0c1014', drawInstruments);
    return;
  }
  const mw = Math.floor((SW - 8) / 3), my = y0 + 3, mh = h - 6;
  mod(3, my, mw, mh, '#0c1014', drawStatusModule);
  mod(4 + mw, my, mw, mh, '#000', drawCockpitView);
  mod(5 + 2 * mw, my, mw, mh, '#0c1014', drawInstruments);
}
