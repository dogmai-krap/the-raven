'use strict';
// ---------------------------------------------------------------------------
// Enemies, wave scripts, bullets, items, effects and bosses.
// Relies on globals G (game state), P (player), BG, SPR, AU.
// ---------------------------------------------------------------------------
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

const EDEF = {
  dart:    { hp: 2,  score: 100,  coins: 1, hw: 5,  hh: 5 },
  saucer:  { hp: 3,  score: 150,  coins: 1, hw: 6,  hh: 4 },
  gunship: { hp: 30, score: 1000, coins: 5, hw: 11, hh: 7, big: true },
  tank:    { hp: 7,  score: 300,  coins: 2, hw: 7,  hh: 7, ground: true },
  polyp:   { hp: 8,  score: 400,  coins: 2, hw: 7,  hh: 7, ground: true },
  carrier: { hp: 14, score: 500,  coins: 2, hw: 9,  hh: 6 },
  spore:   { hp: 4,  score: 200,  coins: 1, hw: 6,  hh: 6 },
  sweeper: { hp: 4,  score: 200,  coins: 1, hw: 7,  hh: 4 },
  mine:    { hp: 3,  score: 250,  coins: 1, hw: 5,  hh: 5 }
};

function hpScale() { return (1 + G.stage * 0.25) * (1 + G.loop * 0.5); }

function mkEnemy(type, x, y, o = {}) {
  const d = EDEF[type];
  const e = Object.assign({
    type, x, y, t: 0, hp: d.hp * hpScale(), flash: 0, score: d.score, coins: d.coins,
    ground: !!d.ground, hw: d.hw * ESCALE, hh: d.hh * ESCALE, vx: 0, vy: 0, dead: false
  }, o);
  G.enemies.push(e); return e;
}
function later(t, fn) { G.delayed.push({ t, fn }); }

// ---- enemy bullets -----------------------------------------------------------
function eshot(x, y, ang, spd, big = false) {
  if (y > H - 24 || y < -4) return;
  spd *= G.bspd;
  G.eb.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: big ? 3 : 2, big });
}
function aimAt(x, y) { return P.dead ? Math.PI / 2 : Math.atan2(P.y - y, P.x - x); }
function shootAimed(x, y, spd, spread = [0], big = false) {
  const a = aimAt(x, y);
  for (const s of spread) eshot(x, y, a + s * Math.PI / 180, spd, big);
}
function ring(x, y, n, spd, off = 0, big = false) {
  for (let i = 0; i < n; i++) eshot(x, y, off + i / n * Math.PI * 2, spd, big);
}

// ---- wave templates -----------------------------------------------------------
const WAVES = {
  dartsV(x) {
    for (const [dx, dy] of [[0, 0], [-14, -12], [14, -12], [-28, -24], [28, -24]])
      mkEnemy('dart', x + dx, -10 + dy, { vy: 2.0, fireAt: 35 + (rnd(30) | 0) });
  },
  swoop(side) {
    for (let i = 0; i < 6; i++) later(i * 10, () => mkEnemy('dart', side < 0 ? -8 : W + 8, 30, { mode: 'swoop', vx: side < 0 ? 2.4 : -2.4, vy: 0.4, fireAt: 45 }));
  },
  waves(x) {
    for (let i = 0; i < 5; i++) later(i * 14, () => mkEnemy('saucer', x, -8, { x0: x, amp: 40, fireOff: (i * 23) % 100 }));
  },
  gunship(x) { mkEnemy('gunship', x, -20, { ty: rnd(55, 90) }); },
  tanks(n) {
    for (let i = 0; i < n; i++) later(i * 25, () => {
      const type = BG.stage === 1 ? 'polyp' : 'tank';
      mkEnemy(type, BG.groundX(), BG.groundY(), { vx: BG.stage === 1 || SIDE ? 0 : (rnd() < 0.5 ? 0 : (rnd() < 0.5 ? -0.3 : 0.3)), rate: 90 + (rnd(40) | 0), ang: Math.PI / 2 });
    });
  },
  carrier(x, drop) { mkEnemy('carrier', x, -12, { drop }); },
  spores(n) { for (let i = 0; i < n; i++) later(i * 20, () => mkEnemy('spore', rnd(30, W - 30), -10, { ph: rnd(6) })); },
  sweep(side) {
    for (let i = 0; i < 5; i++) later(i * 12, () => mkEnemy('sweeper', side < 0 ? -10 : W + 10, 36 + i * 9, { vx: side < 0 ? 2 : -2 }));
  },
  mines(n) { for (let i = 0; i < n; i++) later(i * 30, () => mkEnemy('mine', rnd(30, W - 30), -10)); }
};

// [seconds, wave, arg1, arg2]
const SCRIPTS = [
  [[2, 'dartsV', 70], [4, 'dartsV', 170], [7, 'swoop', -1], [9, 'swoop', 1], [11, 'tanks', 2], [13, 'carrier', 120, 'P'],
   [15, 'waves', 60], [17, 'waves', 180], [20, 'gunship', 120], [23, 'tanks', 3], [25, 'swoop', -1], [26, 'swoop', 1],
   [29, 'dartsV', 120], [31, 'carrier', 70, 'M'], [33, 'gunship', 60], [34, 'gunship', 180], [37, 'tanks', 3],
   [39, 'waves', 50], [40, 'waves', 190], [43, 'swoop', 1], [44, 'dartsV', 80], [46, 'carrier', 170, 'P'],
   [48, 'dartsV', 160], [50, 'gunship', 120], [52, 'tanks', 4], [55, 'swoop', -1], [56, 'swoop', 1],
   [58, 'carrier', 120, 'B'], [60, 'waves', 120], [63, 'gunship', 70], [63, 'gunship', 170], [66, 'tanks', 3], [71, 'boss']],
  [[2, 'spores', 4], [4, 'dartsV', 120], [6, 'swoop', 1], [8, 'tanks', 2], [10, 'carrier', 120, 'P'], [12, 'spores', 5],
   [14, 'waves', 80], [15, 'waves', 160], [18, 'gunship', 120], [20, 'tanks', 3], [22, 'swoop', -1], [23, 'swoop', 1],
   [25, 'spores', 6], [28, 'carrier', 80, 'M'], [30, 'gunship', 70], [31, 'gunship', 170], [34, 'tanks', 3],
   [36, 'dartsV', 60], [37, 'dartsV', 180], [40, 'spores', 6], [42, 'carrier', 160, 'P'], [44, 'waves', 120],
   [46, 'swoop', -1], [47, 'swoop', 1], [50, 'gunship', 120], [52, 'tanks', 4], [55, 'spores', 8], [57, 'carrier', 120, 'B'],
   [59, 'dartsV', 120], [62, 'gunship', 60], [62, 'gunship', 180], [66, 'spores', 6], [71, 'boss']],
  [[2, 'sweep', -1], [4, 'sweep', 1], [6, 'dartsV', 120], [8, 'mines', 3], [10, 'carrier', 120, 'P'], [12, 'tanks', 3],
   [14, 'swoop', -1], [15, 'swoop', 1], [18, 'gunship', 80], [19, 'gunship', 160], [22, 'mines', 4], [24, 'sweep', -1],
   [25, 'waves', 120], [28, 'carrier', 80, 'M'], [30, 'tanks', 4], [32, 'dartsV', 70], [33, 'dartsV', 170],
   [36, 'gunship', 120], [38, 'mines', 5], [40, 'sweep', 1], [41, 'sweep', -1], [44, 'carrier', 160, 'P'],
   [46, 'swoop', -1], [47, 'swoop', 1], [49, 'gunship', 60], [50, 'gunship', 180], [53, 'tanks', 4], [56, 'mines', 5],
   [58, 'carrier', 120, 'B'], [60, 'waves', 60], [60, 'waves', 180], [63, 'gunship', 120], [66, 'sweep', -1], [67, 'sweep', 1], [73, 'boss']],
  // stage 4: MAGMA HIVE
  [[2, 'spores', 6], [3, 'dartsV', 70], [4, 'dartsV', 170], [6, 'swoop', -1], [7, 'swoop', 1], [9, 'tanks', 3], [10, 'carrier', 120, 'P'],
   [12, 'spores', 8], [14, 'waves', 60], [15, 'waves', 180], [17, 'gunship', 70], [18, 'gunship', 170], [21, 'tanks', 3],
   [23, 'sweep', -1], [24, 'sweep', 1], [26, 'mines', 3], [28, 'carrier', 80, 'M'], [30, 'spores', 8], [32, 'gunship', 120],
   [34, 'dartsV', 60], [35, 'dartsV', 180], [37, 'tanks', 4], [39, 'swoop', -1], [40, 'swoop', 1], [42, 'carrier', 160, 'P'],
   [44, 'mines', 4], [46, 'gunship', 60], [46, 'gunship', 180], [49, 'waves', 120], [51, 'sweep', 1], [52, 'sweep', -1],
   [55, 'spores', 10], [57, 'carrier', 120, 'B'], [59, 'gunship', 70], [59, 'gunship', 170], [62, 'tanks', 4], [64, 'mines', 5],
   [67, 'dartsV', 120], [73, 'boss']],
  // stage 5: OMEGA CITADEL (final)
  [[2, 'sweep', -1], [3, 'sweep', 1], [5, 'dartsV', 120], [6, 'mines', 4], [8, 'carrier', 120, 'P'], [10, 'tanks', 4],
   [12, 'swoop', -1], [13, 'swoop', 1], [15, 'gunship', 70], [15, 'gunship', 170], [18, 'mines', 5], [20, 'sweep', -1],
   [21, 'waves', 60], [21, 'waves', 180], [24, 'carrier', 80, 'M'], [26, 'tanks', 4], [28, 'dartsV', 70], [29, 'dartsV', 170],
   [31, 'gunship', 120], [33, 'mines', 6], [35, 'sweep', 1], [36, 'sweep', -1], [39, 'carrier', 160, 'P'], [41, 'swoop', -1],
   [42, 'swoop', 1], [44, 'gunship', 60], [44, 'gunship', 120], [44, 'gunship', 180], [48, 'tanks', 5], [50, 'mines', 6],
   [53, 'carrier', 120, 'B'], [55, 'waves', 60], [55, 'waves', 180], [58, 'gunship', 70], [58, 'gunship', 170], [61, 'sweep', -1],
   [62, 'sweep', 1], [64, 'mines', 6], [67, 'dartsV', 120], [74, 'boss']]
];

// ---- enemy behaviour ------------------------------------------------------------
const EUPD = {
  dart(e) {
    if (e.mode === 'swoop') { e.vy += 0.045; e.vx *= 0.985; }
    e.x += e.vx; e.y += e.vy;
    if (e.t === e.fireAt) shootAimed(e.x, e.y, 2.2);
  },
  saucer(e) {
    e.y += 1.0; e.x = e.x0 + Math.sin(e.t * 0.05) * e.amp;
    if (e.t % 100 === e.fireOff && e.y > 10) shootAimed(e.x, e.y, 1.8);
  },
  gunship(e) {
    if (e.t < 70) e.y += (e.ty - e.y) * 0.05;
    else if (e.t > 380) e.y += 1.0;
    e.x += Math.sin(e.t * 0.02) * 0.3;
    if (e.t > 40 && e.t < 380 && e.t % 60 === 0) shootAimed(e.x, e.y + 8, 2.0, [-15, 0, 15]);
  },
  tank(e) {
    e.y += BG.speed; e.x += e.vx;
    const a = aimAt(e.x, e.y);
    let da = a - e.ang; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    e.ang += Math.max(-0.04, Math.min(0.04, da));
    if (e.y > 8 && e.t % e.rate === 0 && Math.abs(da) < 0.3) eshot(e.x + Math.cos(e.ang) * 9, e.y + Math.sin(e.ang) * 9, e.ang, 1.8);
  },
  polyp(e) {
    e.y += BG.speed;
    if (e.y > 8 && e.t % 120 === 60) shootAimed(e.x, e.y, 1.6, [-18, 0, 18]);
  },
  carrier(e) { e.y += 0.6; e.x += Math.sin(e.t * 0.03) * 0.6; },
  spore(e) { e.y += 0.7; e.x += Math.sin(e.t * 0.04 + e.ph) * 0.8; },
  sweeper(e) {
    e.x += e.vx; e.y += Math.sin(e.t * 0.1) * 0.5;
    if (e.t % 32 === 16 && e.x > 10 && e.x < W - 10) eshot(e.x, e.y + 4, Math.PI / 2, 2.2);
  },
  mine(e) {
    const a = aimAt(e.x, e.y);
    e.vx += Math.cos(a) * 0.03; e.vy += Math.sin(a) * 0.03 + 0.005;
    const sp = Math.hypot(e.vx, e.vy); if (sp > 1) { e.vx /= sp; e.vy /= sp; }
    e.x += e.vx; e.y += e.vy;
    if (e.t >= 300) { ring(e.x, e.y, 10, 1.5, rnd(1)); boom(e.x, e.y, 8); e.dead = true; }
  }
};

function updateEnemies() {
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.t++; if (e.flash > 0) e.flash--;
    EUPD[e.type](e);
    if (e.y > H + 30 || (e.t > 60 && (e.y < -60 || e.x < -40 || e.x > W + 40))) e.dead = true;
  }
  G.enemies = G.enemies.filter(e => !e.dead);
}

function hurtEnemy(e, d) {
  if (e.dead) return;
  e.hp -= d; e.flash = 2;
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true;
  const big = EDEF[e.type].big;
  boom(e.x, e.y, big ? 16 : (e.ground ? 10 : 8));
  addScore(e.score);
  if (big) ftext(e.x, e.y - 10, String(e.score), '#fcd800');
  dropCoins(e.x, e.y, e.coins);
  if (e.drop) spawnItem(e.x, e.y, e.drop);
  if (e.type === 'spore') ring(e.x, e.y, 8, 1.3, rnd(1));
}

const TANKCOL = [['#ac7c00', '#fce4a0'], ['#580058', '#b800bc'], ['#0058f8', '#3cbcfc']];
// sprite at sim (x, y): upright profile sprite in side view, top-down sprite otherwise
function drawUp(c, top, side, x, y, f, flip) {
  if (SIDE && side) upright(c, x, y, () => drawSpr(c, side, 0, 0, f));
  else {
    if (GFX > 1) { c.save(); c.globalAlpha = 0.3; blit(c, top, 'shadow', x + 6, y + 9, flip); c.restore(); } // drop shadow on the ground
    drawSpr(c, top, x, y, f, flip);
  }
}
// rounded/shaded box for procedural units: flat pixels at 8-bit, rounded at 16-bit, gradient at 32-bit
function ubox(c, x, y, w, h, col, r = 1.5) {
  if (GFX === 1) { c.fillStyle = col; c.fillRect(x, y, w, h); return; }
  if (GFX === 3 && /^#[0-9a-f]{6}$/i.test(col)) {
    const g = c.createLinearGradient(x, y, x + w * 0.4, y + h);
    g.addColorStop(0, softColor(shadeHex(col, 1.3))); g.addColorStop(0.5, softColor(col)); g.addColorStop(1, softColor(shadeHex(col, 0.62)));
    c.fillStyle = g;
  } else c.fillStyle = col;
  c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); c.fill();
}
function drawTankSide(c, e, f, col) {
  upright(c, e.x, e.y, () => {
    const tr = (BG.t >> 2) & 1, sa = e.ang + Math.PI / 2; // sim angle -> screen angle
    pline(c, 0, -3, Math.cos(sa) * 10, -3 + Math.sin(sa) * 10, '#202020', 2);
    ubox(c, -8, 3, 16, 4, '#202020', 2);
    c.fillStyle = '#7c7c7c'; for (let k = -7 + tr * 2; k < 8; k += 4) c.fillRect(k, 4, 2, 2);
    ubox(c, -7, -1, 14, 4, f ? '#fcfcfc' : col[0]);
    c.fillStyle = f ? '#fcfcfc' : col[1]; c.fillRect(-6, -1, 12, 1);
    pcircle(c, 0, -3, 3, f ? '#fcfcfc' : '#404040'); c.fillStyle = '#bcbcbc'; c.fillRect(-1, -5, 1, 1);
  });
}
function drawEnemy(c, e) {
  c.save(); c.translate(e.x, e.y); c.scale(ESCALE, ESCALE); c.translate(-e.x, -e.y);
  drawEnemyBody(c, e);
  c.restore();
}
function drawEnemyBody(c, e) {
  const st = BG.stage, f = e.flash > 0;
  switch (e.type) {
    case 'tank': {
      if (GFX > 1) { if (SIDE) drawTankSideHD(c, e, f, TANKCOL[st]); else drawTankHD(c, e, f, TANKCOL[st]); break; }
      if (SPR.tankHull) { drawTankPx(c, e, f, st); break; }   // 8-bit: pixel-art hull + turret (px.js)
      if (SIDE) { drawTankSide(c, e, f, TANKCOL[st]); break; }
      const x = Math.round(e.x), y = Math.round(e.y), tr = (BG.t >> 2) & 1, col = TANKCOL[st];
      if (GFX > 1) { c.save(); c.globalAlpha = 0.3; ubox(c, x - 7, y - 5, 17, 15, '#0c0a14', 3); c.restore(); }
      ubox(c, x - 8, y - 7, 4, 14, '#202020'); ubox(c, x + 4, y - 7, 4, 14, '#202020');
      c.fillStyle = '#7c7c7c'; for (let j = -7 + tr * 2; j < 7; j += 4) { c.fillRect(x - 8, y + j, 4, 1); c.fillRect(x + 4, y + j, 4, 1); }
      ubox(c, x - 5, y - 6, 10, 12, f ? '#fcfcfc' : col[0], 2);
      c.fillStyle = f ? '#fcfcfc' : col[1]; c.fillRect(x - 4, y - 5, 8, 1);
      pline(c, x, y, x + Math.cos(e.ang) * 9, y + Math.sin(e.ang) * 9, '#202020', 2);
      pcircle(c, x, y, 3, f ? '#fcfcfc' : '#404040'); c.fillStyle = '#bcbcbc'; c.fillRect(x - 1, y - 1, 1, 1);
      break;
    }
    case 'polyp': {
      const r = 6 + Math.sin(e.t * 0.1);
      pcircle(c, e.x, e.y, r + 1, '#300030'); pcircle(c, e.x, e.y, r, f ? '#fcfcfc' : '#b800bc');
      const warn = e.t % 120 > 35 && e.t % 120 < 60;
      pcircle(c, e.x, e.y, warn ? 3 : 2, warn ? '#fcd800' : '#f878f8');
      c.fillStyle = '#000'; c.fillRect(Math.round(e.x), Math.round(e.y), 1, 1);
      break;
    }
    case 'dart': drawUp(c, SPR.dart[st], SPR.dartS[st], e.x, e.y, f); break;
    case 'saucer': drawUp(c, SPR.saucer[st], SPR.saucerS[st], e.x, e.y, f); break;
    case 'gunship': drawUp(c, SPR.gunship[st], SPR.gunshipS[st], e.x, e.y, f); break;
    case 'carrier': drawUp(c, SPR.carrier, SPR.carrierS, e.x, e.y, f); break;
    case 'spore': drawSpr(c, SPR.spore, e.x, e.y + Math.sin(e.t * 0.2), f); break;
    case 'sweeper': drawSpr(c, SPR.sweeper, e.x, e.y, f, e.vx > 0); break;
    case 'mine': drawSpr(c, SPR.mine, e.x, e.y, f || (e.t > 220 && (e.t >> 2) & 1)); break;
  }
}

// ---- items ----------------------------------------------------------------------
function dropCoins(x, y, n) {
  for (let i = 0; i < n; i++) G.items.push({ kind: '$', x: x + rnd(-4, 4), y: y + rnd(-4, 4), vx: rnd(-1, 1), vy: rnd(-2.5, -1), t: 0 });
}
function spawnItem(x, y, kind) { G.items.push({ kind, x, y, vx: rnd() < 0.5 ? -0.8 : 0.8, vy: 0.6, t: 0 }); }
function itemColor(it) { return ((it.t / 120) | 0) % 2 === 0 ? 'V' : 'L'; }

function updateItems() {
  for (const it of G.items) {
    it.t++;
    if (it.kind === '$') {
      it.vx *= 0.96; it.vy = Math.min(it.vy + 0.06, 1.4);
      const dx = P.x - it.x, dy = P.y - it.y, d = Math.hypot(dx, dy) || 1;
      if (!P.dead && d < 40) { it.x += dx / d * 3; it.y += dy / d * 3; } else { it.x += it.vx; it.y += it.vy; }
    } else {
      it.x += it.vx; it.y += it.vy;
      if ((it.x < 8 && it.vx < 0) || (it.x > W - 8 && it.vx > 0)) it.vx = -it.vx;
      if (it.t < 480 && ((it.y < 24 && it.vy < 0) || (it.y > H - 50 && it.vy > 0))) it.vy = -it.vy;
      if (it.t >= 480) it.vy = 0.8;
    }
    if (it.y > H + 12) it.dead = true;
    if (!P.dead && Math.abs(it.x - P.x) < 11 && Math.abs(it.y - P.y) < 11) { collect(it); it.dead = true; }
  }
  G.items = G.items.filter(i => !i.dead);
}

function collect(it) {
  switch (it.kind) {
    case '$': G.credits += 10; addScore(50); AU.sfx('coin'); return;
    case 'P': {
      const col = itemColor(it);
      if (P.weapon === col) { if (P.power < 5) { P.power++; ftext(P.x, P.y - 16, 'POWER UP', '#fcd800'); } else { addScore(5000); ftext(P.x, P.y - 16, '5000', '#fcd800'); } }
      else { P.weapon = col; ftext(P.x, P.y - 16, col === 'V' ? 'VULCAN' : 'LASER', col === 'V' ? '#fc7460' : '#3cbcfc'); }
      break;
    }
    case 'M': if (P.missile < 3) { P.missile++; ftext(P.x, P.y - 16, 'MISSILE', '#58d854'); } else addScore(5000); break;
    case 'B': if (G.bombs < MAX_BOMBS) { G.bombs++; ftext(P.x, P.y - 16, 'BOMB', '#fcd800'); } else addScore(5000); break;
  }
  AU.sfx('power');
}

function drawItem(c, it) { upright(c, it.x, it.y, () => drawItemAt(c, it, 0, 0)); }
function drawItemAt(c, it, x, y) {
  if (it.kind === '$') {
    // round gold coin, spinning about its vertical axis (pixel-row disc, squashed horizontally)
    const k = Math.max(0.22, Math.abs(Math.cos(it.t * 0.15)));
    const disc = (r, col) => { c.fillStyle = col; for (let dy = -r; dy <= r; dy++) { const hw = Math.max(1, Math.round(Math.sqrt(r * r + 0.5 - dy * dy) * k)); c.fillRect(x - hw, y + dy, hw * 2, 1); } };
    disc(5, '#a86800');            // rim
    disc(4, '#fcd800');            // face
    if (k > 0.5) { disc(2, '#e8a800'); c.fillStyle = '#fcfcfc'; c.fillRect(x - Math.round(2 * k), y - 3, 1, 2); } // embossed centre + glint
    return;
  }
  let bg, fg = '#fcfcfc', ch = it.kind;
  if (it.kind === 'P') bg = itemColor(it) === 'V' ? '#d82800' : '#0058f8';
  else if (it.kind === 'M') bg = '#00a800';
  else { bg = '#fcd800'; fg = '#000'; }
  const blink = (it.t >> 5) & 1; // slow pulse (fast strobing tires the eyes)
  c.fillStyle = blink ? '#fcfcfc' : '#404040'; c.fillRect(x - 6, y - 6, 12, 12);
  c.fillStyle = bg; c.fillRect(x - 5, y - 5, 10, 10);
  text(c, ch, x - 2, y - 2, fg);
}

// ---- effects ----------------------------------------------------------------------
function boom(x, y, size = 8, snd = true) {
  G.fx.push({ k: 'ex', x, y, t: 0, dur: 16 + size, size });
  const cols = ['#fcd800', '#fc9838', '#fcfcfc', '#7c7c7c'];
  for (let i = 0; i < size; i++) {
    const a = rnd(Math.PI * 2), s = rnd(0.5, 2.5);
    G.fx.push({ k: 'deb', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, dur: 20 + (rnd(20) | 0), col: cols[i % 4] });
  }
  if (snd) AU.sfx(size > 14 ? 'bigboom' : 'boom');
}
function spark(x, y) { G.fx.push({ k: 'spark', x, y, t: 0, dur: 5 }); }
function ftext(x, y, str, col = '#fcfcfc') { G.fx.push({ k: 'txt', x, y, t: 0, dur: 50, str, col }); }

function updateFx() {
  for (const f of G.fx) {
    f.t++;
    if (f.k === 'deb') { f.x += f.vx; f.y += f.vy; f.vx *= 0.96; f.vy *= 0.96; }
  }
  G.fx = G.fx.filter(f => f.t < f.dur);
}
function drawFx(c) {
  for (const f of G.fx) {
    const p = f.t / f.dur;
    if (f.k === 'ex') {
      const r = f.size * (0.35 + 0.65 * Math.sqrt(p));
      const cols = p < 0.15 ? ['#fcfcfc', '#fcfcfc'] : p < 0.4 ? ['#fcd800', '#fcfcfc'] : p < 0.7 ? ['#fc9838', '#fcd800'] : p < 0.85 ? ['#d82800', '#fc9838'] : ['#404040', '#202020'];
      pcircle(c, f.x, f.y, r, cols[0]);
      if (p < 0.85) pcircle(c, f.x, f.y - r * 0.2, r * 0.5, cols[1]);
    } else if (f.k === 'deb') { c.fillStyle = f.col; c.fillRect(f.x | 0, f.y | 0, 2, 2); }
    else if (f.k === 'spark') {
      c.fillStyle = f.t & 1 ? '#fcfcfc' : '#fcd800';
      c.fillRect((f.x | 0) - 2, f.y | 0, 5, 1); c.fillRect(f.x | 0, (f.y | 0) - 2, 1, 5);
    } else if (f.k === 'txt') upright(c, f.x, f.y, () => text(c, f.str, 0, -f.t * 0.4, f.col, 1, 'center'));
    else if (f.k === 'ring') { pring(c, f.x, f.y, f.t * 5, '#fcfcfc'); pring(c, f.x, f.y, f.t * 5 - 3, '#fcd800'); }
  }
}

// ---- bosses ---------------------------------------------------------------------
const BOSSES = [
  { name: 'IRON LEVIATHAN', hw: 54, hh: 40, parts: [
    { kind: 'turret', dx: -34, dy: 4, r: 9, hp: 60 }, { kind: 'turret', dx: 34, dy: 4, r: 9, hp: 60 },
    { kind: 'core', dx: 0, dy: 22, r: 9, hp: 170 }] },
  { name: 'HIVE QUEEN', hw: 58, hh: 42, parts: [
    { kind: 'eye', dx: -36, dy: -2, r: 10, hp: 80 }, { kind: 'eye', dx: 36, dy: -2, r: 10, hp: 80 },
    { kind: 'core', dx: 0, dy: 26, r: 10, hp: 210 }] },
  { name: 'OVERMIND CITADEL', hw: 62, hh: 42, parts: [
    { kind: 'cannon', dx: -44, dy: 18, r: 9, hp: 80 }, { kind: 'cannon', dx: 44, dy: 18, r: 9, hp: 80 },
    { kind: 'pod', dx: -22, dy: -16, r: 8, hp: 60 }, { kind: 'pod', dx: 22, dy: -16, r: 8, hp: 60 },
    { kind: 'core', dx: 0, dy: 10, r: 11, hp: 270 }] }
];

function makeBoss(stage) {
  const kind = STAGES[stage].boss, def = BOSSES[kind], hs = (1 + G.loop * 0.5) * (stage > kind ? 1.5 : 1); // stages 4-5 rematch tougher
  const b = { stage: kind, name: def.name + (stage > kind ? ' MK2' : ''), hw: def.hw, hh: def.hh, x: W / 2, y: -60, restY: 78, t: 0, enter: true, dying: 0, spin: 0, parts: [] };
  for (const p of def.parts) b.parts.push(Object.assign({}, p, { hp: p.hp * hs, max: p.hp * hs, alive: true, flash: 0, ang: Math.PI / 2 }));
  return b;
}
function coreOpen(b) { return b.parts.every(p => p.kind === 'core' || !p.alive); }
function partVulnerable(b, p) { return p.alive && (p.kind !== 'core' || coreOpen(b)); }
function bossHpFrac(b) { let h = 0, m = 0; for (const p of b.parts) { h += Math.max(0, p.hp); m += p.max; } return h / m; }

function updateBoss() {
  const b = G.boss; if (!b) return;
  b.t++;
  for (const p of b.parts) if (p.flash > 0) p.flash--;
  if (b.dying) {
    b.dying++;
    if (b.dying % 6 === 0) boom(b.x + rnd(-b.hw, b.hw), b.y + rnd(-b.hh, b.hh), rnd(8, 14), b.dying % 12 === 0);
    G.shake = 4;
    if (b.dying >= 150) {
      for (let i = 0; i < 6; i++) boom(b.x + rnd(-30, 30), b.y + rnd(-20, 20), 22, i === 0);
      G.flash = 16; G.shake = 30;
      dropCoins(b.x, b.y, 25);
      const bonus = 30000 * (G.stage + 1);
      addScore(bonus); ftext(b.x, b.y, String(bonus), '#fcd800');
      G.boss = null;
    }
    return;
  }
  if (b.enter) { b.y += 0.7; if (b.y >= b.restY) { b.enter = false; b.t = 0; } return; }

  const open = coreOpen(b), t = b.t;
  const pos = p => [b.x + p.dx, b.y + p.dy];
  for (const p of b.parts) if (p.alive && p.kind !== 'eye') {
    const [px, py] = pos(p); const a = aimAt(px, py);
    let da = a - p.ang; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    p.ang += Math.max(-0.05, Math.min(0.05, da));
  }
  const alive = b.parts.filter(p => p.alive && p.kind !== 'core').length;

  if (b.stage === 0) {
    b.x = W / 2 + Math.sin(t * 0.012) * 50; b.y = b.restY + Math.sin(t * 0.02) * 8;
    for (const p of b.parts) {
      if (!p.alive) continue;
      const [px, py] = pos(p);
      if (p.kind === 'turret') {
        const per = alive === 1 ? 45 : 70;
        if ((t + (p.dx > 0 ? 35 : 0)) % per === 0) for (const s of [-12, 0, 12]) eshot(px + Math.cos(p.ang) * 12, py + Math.sin(p.ang) * 12, p.ang + s * Math.PI / 180, 2.0);
      } else if (open) {
        const c = t % 240;
        if (c < 120 && c % 40 === 0) ring(px, py, 14, 1.6, t * 0.1);
        if (c >= 140 && c < 200 && c % 6 === 0) shootAimed(px, py, 3.0);
        if (t % 300 === 150) WAVES.swoop(rnd() < 0.5 ? -1 : 1);
      } else if (t % 160 === 80) shootAimed(px, py, 1.6, [-30, 30]);
    }
  } else if (b.stage === 1) {
    b.x = W / 2 + Math.sin(t * 0.015) * 45; b.y = b.restY + Math.sin(t * 0.03) * 12;
    for (const p of b.parts) {
      if (!p.alive) continue;
      const [px, py] = pos(p);
      if (p.kind === 'eye') {
        if (t % 150 < 60 && t % 6 === 0) eshot(px, py, b.spin + (p.dx > 0 ? Math.PI : 0), 1.6);
        if (t % 220 === (p.dx > 0 ? 110 : 0)) mkEnemy('spore', px, py + 10, { ph: rnd(6) });
      } else if (open) {
        if (t % 4 === 0) { eshot(px, py, b.spin, 1.7); eshot(px, py, b.spin + Math.PI, 1.7); }
        if (t % 90 === 45) shootAimed(px, py, 2.4, [-20, -10, 0, 10, 20], true);
        if (t % 260 === 130) WAVES.swoop(rnd() < 0.5 ? -1 : 1);
      }
    }
    b.spin += open ? 0.17 : 0.25;
  } else {
    b.x = W / 2 + Math.sin(t * 0.01) * 40; b.y = b.restY + Math.sin(t * 0.025) * 6;
    for (const p of b.parts) {
      if (!p.alive) continue;
      const [px, py] = pos(p);
      if (p.kind === 'cannon') {
        if ((t + (p.dx > 0 ? 40 : 0)) % 80 === 0) for (const s of [-24, -12, 0, 12, 24]) eshot(px + Math.cos(p.ang) * 12, py + Math.sin(p.ang) * 12, p.ang + s * Math.PI / 180, 2.2);
      } else if (p.kind === 'pod') {
        if ((t + (p.dx > 0 ? 75 : 0)) % 150 === 0) mkEnemy('mine', px, py + 8);
        if ((t + (p.dx > 0 ? 50 : 0)) % 100 === 0) ring(px, py, 8, 1.4, t * 0.05);
      } else if (open) {
        if (t % 3 === 0) for (let k = 0; k < 3; k++) eshot(px, py, b.spin + k * Math.PI * 2 / 3, 1.5);
        if (t % 70 === 35) shootAimed(px, py, 2.8, [-8, 0, 8], true);
        if (t % 200 === 100) ring(px, py, 20, 1.3, 0, true);
      }
    }
    b.spin += 0.11;
  }
}

function killPart(b, p) {
  p.alive = false; p.hp = 0;
  const px = b.x + p.dx, py = b.y + p.dy;
  boom(px, py, 18); addScore(5000); ftext(px, py, '5000', '#fcd800'); dropCoins(px, py, 6); G.shake = 12;
  if (p.kind === 'core') { b.dying = 1; G.phase = 'bossdead'; G.phaseT = 0; G.eb.length = 0; AU.stop(); }
}
function damagePart(b, p, d) {
  if (!partVulnerable(b, p) || b.dying) return;
  p.hp -= d; p.flash = 2;
  if (p.hp <= 0) killPart(b, p);
}

// bullet b (player) against boss; returns true if absorbed
function hitBoss(bl, bw) {
  const b = G.boss;
  if (!b || b.dying || b.y < 10) return false;
  // Top-down view: a part mounted on the hull is hit by any bullet in its column
  // (lowest parts first), so the hull never shields a part from below.
  if (!b.order) b.order = b.parts.slice().sort((p, q) => q.dy - p.dy);
  for (const p of b.order) {
    if (!p.alive) continue;
    const px = b.x + p.dx, py = b.y + p.dy;
    if (Math.abs(bl.x - px) < p.r + bw && bl.y < Math.max(py + p.r + 3, b.y + b.hh * 0.6 + 8) && bl.y > b.y - b.hh) {
      if (!partVulnerable(b, p)) { spark(bl.x, bl.y); AU.sfx('ping'); return true; }
      damagePart(b, p, bl.dmg);
      if ((G.t & 3) === 0) AU.sfx('hit');
      return true;
    }
  }
  if (Math.abs(bl.x - b.x) < b.hw - 6 && bl.y < b.y + b.hh * 0.6 && bl.y > b.y - b.hh) { spark(bl.x, bl.y); return true; }
  return false;
}

// ---- boss drawing ------------------------------------------------------------
function drawPartFlash(c, b, p) {
  if (p.flash > 0 && p.alive) pcircle(c, b.x + p.dx, b.y + p.dy, p.r, '#fcfcfc');
}
function drawTurret(c, x, y, p, cols) {
  if (!p.alive) { pcircle(c, x, y, p.r - 1, '#202020'); if ((G.t >> 3) & 1) { c.fillStyle = '#fc9838'; c.fillRect(x - 2, y, 2, 2); c.fillRect(x + 3, y - 2, 1, 1); } return; }
  pcircle(c, x, y, p.r, cols[0]); pcircle(c, x, y, p.r - 2, cols[1]);
  pline(c, x, y, x + Math.cos(p.ang) * (p.r + 5), y + Math.sin(p.ang) * (p.r + 5), cols[0], 3);
  pline(c, x, y, x + Math.cos(p.ang) * (p.r + 4), y + Math.sin(p.ang) * (p.r + 4), cols[2], 1);
  pcircle(c, x - 2, y - 2, 2, cols[2]);
}
// IRON LEVIATHAN seen from the side: a flying battleship, bow to the left.
// Local (screen-aligned) offset of a part is (-dy, dx).
function drawLeviathanSide(c, b) {
  const t = G.t, open = coreOpen(b);
  upright(c, b.x, b.y, () => {
    for (let y = -24; y <= 24; y++) {
      const q = 1 - (y / 26) ** 2, hl = Math.round(56 * Math.sqrt(Math.max(0, q))), hr = Math.round(46 * Math.sqrt(Math.max(0, q)));
      const l = -hl + (y > 8 ? (y - 8) * 0.8 : 0);
      c.fillStyle = '#202020'; c.fillRect(Math.round(l), y, hr - Math.round(l), 1);
      c.fillStyle = y % 8 === 0 ? '#404040' : (y < -14 ? '#bcbcbc' : '#7c7c7c'); c.fillRect(Math.round(l) + 2, y, Math.max(0, hr - Math.round(l) - 4), 1);
    }
    c.fillStyle = '#d82800'; c.fillRect(-50, 4, 92, 2);
    for (let k = -40; k <= 30; k += 10) { c.fillStyle = '#202020'; c.fillRect(k, -6, 3, 3); }
    c.fillStyle = '#404040'; c.fillRect(-16, -32, 26, 10); c.fillStyle = '#bcbcbc'; c.fillRect(-14, -30, 22, 8);   // bridge tower
    for (let i = 0; i < 4; i++) { c.fillStyle = (t >> 4) % 4 === i ? '#fcfcfc' : '#3cbcfc'; c.fillRect(-12 + i * 5, -28, 3, 2); }
    pline(c, 4, -32, 4, -44, '#7c7c7c'); c.fillStyle = (t >> 3) & 1 ? '#d82800' : '#fcd800'; c.fillRect(3, -45, 3, 2);
    c.fillStyle = '#404040'; c.fillRect(-14, 22, 20, 10); c.fillStyle = '#7c7c7c'; c.fillRect(-12, 24, 16, 6);   // ventral gondola
    for (const y of [-12, 0, 12]) { c.fillStyle = '#404040'; c.fillRect(44, y - 3, 8, 6); c.fillStyle = (t >> 1) & 1 ? '#fcd800' : '#fc9838'; c.fillRect(52, y - 2, 3 + ((t >> 1) & 1) * 2, 4); }
    for (const p of b.parts) {
      const x = -p.dy, y = p.dx;
      if (p.kind === 'turret') drawTurret(c, x, y, Object.assign({}, p, { ang: p.ang + Math.PI / 2 }), ['#202020', '#bcbcbc', '#fcfcfc']);
      else if (p.alive) {
        if (!open) { pcircle(c, x, y, p.r, '#404040'); c.fillStyle = '#7c7c7c'; for (let k = -6; k <= 6; k += 3) c.fillRect(x + k, y - 7, 1, 14); }
        else { const pr = 1 + ((t >> 3) & 1); pcircle(c, x, y, p.r, '#881400'); pcircle(c, x, y, p.r - 2, '#d82800'); pcircle(c, x, y, 3 + pr, '#fc9838'); pcircle(c, x, y, 2, '#fcd800'); }
      }
      if (p.flash > 0 && p.alive) pcircle(c, x, y, p.r, '#fcfcfc');
    }
  });
}
function drawBoss(c, b) {
  const X = Math.round(b.x), Y = Math.round(b.y), t = G.t, open = coreOpen(b);
  if (GFX > 1 && !(b.stage === 0 && SIDE)) { drawBossHD(c, b); return; }
  if (b.stage === 0 && SIDE) drawLeviathanSide(c, b);
  else if (b.stage === 0) {
    for (let j = -40; j <= 40; j++) {
      const hw = Math.round(j < 20 ? 52 - Math.max(0, -j - 30) * 2 : 52 - (j - 20) * 2.2);
      c.fillStyle = '#202020'; c.fillRect(X - hw, Y + j, hw * 2, 1);
      c.fillStyle = (j + 40) % 10 === 0 ? '#404040' : '#7c7c7c'; c.fillRect(X - hw + 2, Y + j, hw * 2 - 4, 1);
    }
    c.fillStyle = '#bcbcbc'; c.fillRect(X - 10, Y - 36, 20, 60);
    c.fillStyle = '#404040'; c.fillRect(X - 12, Y - 30, 24, 16);
    c.fillStyle = '#7c7c7c'; c.fillRect(X - 10, Y - 28, 20, 12);
    for (let i = 0; i < 4; i++) { c.fillStyle = (t >> 4) % 4 === i ? '#fcfcfc' : '#3cbcfc'; c.fillRect(X - 8 + i * 5, Y - 24, 3, 2); }
    for (const j of [-24, -8, 28]) for (const s of [-1, 1]) { c.fillStyle = '#404040'; c.fillRect(X + s * 44 - 3, Y + j, 6, 5); c.fillStyle = '#d82800'; c.fillRect(X + s * 44 - 1, Y + j + 1, 2, 2); }
    c.fillStyle = '#fcfcfc'; for (let i = 0; i < 3; i++) c.fillRect(X - 1, Y + 30 + i * 3, 2, 1);
    for (const p of b.parts) {
      const x = X + p.dx, y = Y + p.dy;
      if (p.kind === 'turret') drawTurret(c, x, y, p, ['#202020', '#bcbcbc', '#fcfcfc']);
      else if (p.alive) {
        if (!open) { pcircle(c, x, y, p.r, '#404040'); c.fillStyle = '#7c7c7c'; for (let k = -6; k <= 6; k += 3) c.fillRect(x - 7, y + k, 14, 1); }
        else { const pr = 1 + ((t >> 3) & 1); pcircle(c, x, y, p.r, '#881400'); pcircle(c, x, y, p.r - 2, '#d82800'); pcircle(c, x, y, 3 + pr, '#fc9838'); pcircle(c, x, y, 2, '#fcd800'); }
      }
      drawPartFlash(c, b, p);
    }
  } else if (b.stage === 1) {
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
      const a = Math.sin(t * 0.08 + k) * 4;
      pline(c, X + s * (20 + k * 10), Y + 30, X + s * (26 + k * 12) + a, Y + 50 + k * 2, '#580058', 3);
      pline(c, X + s * (20 + k * 10), Y + 30, X + s * (26 + k * 12) + a, Y + 50 + k * 2, '#b800bc', 1);
    }
    for (let j = -44; j <= 44; j++) {
      const q = 1 - (j / 46) * (j / 46);
      const hw = Math.round(58 * Math.sqrt(Math.max(0, q)) * (1 + 0.05 * Math.sin(j * 0.3 + t * 0.1)));
      c.fillStyle = '#300030'; c.fillRect(X - hw, Y + j, hw * 2, 1);
      c.fillStyle = (j + 44) % 7 < 2 ? '#580058' : '#881488'; c.fillRect(X - hw + 2, Y + j, Math.max(0, hw * 2 - 4), 1);
      if (Math.abs(j) < 30) { c.fillStyle = '#b800bc'; c.fillRect(X - 4, Y + j, 8, 1); }
    }
    for (let k = -2; k <= 2; k++) { c.fillStyle = '#fce4a0'; c.fillRect(X + k * 9, Y - 38 + Math.abs(k) * 2, 2, 5); }
    for (const p of b.parts) {
      const x = X + p.dx, y = Y + p.dy;
      if (p.kind === 'eye') {
        if (!p.alive) { pcircle(c, x, y, p.r - 2, '#202020'); continue; }
        pcircle(c, x, y, p.r, '#005800'); pcircle(c, x, y, p.r - 2, '#58d854');
        const a = aimAt(x, y); pcircle(c, x + Math.cos(a) * 3, y + Math.sin(a) * 3, 3, '#000');
        c.fillStyle = '#fcfcfc'; c.fillRect(x - 4, y - 5, 2, 2);
      } else if (p.alive) {
        const op = open ? 6 + ((t >> 2) & 3) : 1;
        c.fillStyle = '#300030'; c.fillRect(x - 12, y - op - 1, 24, op * 2 + 2);
        c.fillStyle = open ? '#d82800' : '#580058'; c.fillRect(x - 10, y - op, 20, op * 2);
        if (open) { pcircle(c, x, y, 3, '#fcd800'); c.fillStyle = '#fcfcfc'; for (let k = -8; k <= 6; k += 4) { c.fillRect(x + k, y - op, 2, 3); c.fillRect(x + k + 1, y + op - 3, 2, 3); } }
      }
      drawPartFlash(c, b, p);
    }
  } else {
    for (let j = -42; j <= 42; j++) {
      const hw = Math.round(64 - Math.abs(j) * 0.6);
      c.fillStyle = '#202020'; c.fillRect(X - hw, Y + j, hw * 2, 1);
      c.fillStyle = (j + 42) % 8 === 0 ? '#bcbcbc' : '#7c7c7c'; c.fillRect(X - hw + 2, Y + j, hw * 2 - 4, 1);
    }
    c.fillStyle = '#404040'; c.fillRect(X - 30, Y - 34, 60, 66);
    c.fillStyle = '#0000a8'; for (let k = 0; k < 6; k++) c.fillRect(X - 26 + k * 9, Y - 30, 6, 3);
    c.fillStyle = (t >> 3) & 1 ? '#fcd800' : '#d82800'; c.fillRect(X - 60, Y - 2, 4, 4); c.fillRect(X + 56, Y - 2, 4, 4);
    pline(c, X - 50, Y - 20, X - 58, Y - 44, '#bcbcbc'); pline(c, X + 50, Y - 20, X + 58, Y - 44, '#bcbcbc');
    for (const p of b.parts) {
      const x = X + p.dx, y = Y + p.dy;
      if (p.kind === 'cannon') drawTurret(c, x, y, p, ['#000058', '#0058f8', '#3cbcfc']);
      else if (p.kind === 'pod') {
        if (!p.alive) { c.fillStyle = '#202020'; c.fillRect(x - 7, y - 7, 14, 14); continue; }
        c.fillStyle = '#300030'; c.fillRect(x - 8, y - 8, 16, 16);
        const o = (t % 150) > 120 ? 4 : 1;
        c.fillStyle = '#b800bc'; c.fillRect(x - 7, y - 7, 14, 7 - o); c.fillRect(x - 7, y + o, 14, 7 - o);
        c.fillStyle = '#fcd800'; c.fillRect(x - 6, y - o, 12, o * 2);
      } else if (p.alive) {
        pcircle(c, x, y, p.r + 2, '#202020');
        if (!open) { pcircle(c, x, y, p.r, '#404040'); c.fillStyle = '#7c7c7c'; for (let k = -9; k <= 9; k += 3) c.fillRect(x + k, y - 8, 1, 16); }
        else {
          pcircle(c, x, y, p.r, '#0000a8'); pcircle(c, x, y, p.r - 3, '#0058f8'); pcircle(c, x, y, 4, '#3cbcfc'); pcircle(c, x, y, 2, '#fcfcfc');
          for (let k = 0; k < 3; k++) { const a = b.spin + k * 2.094; c.fillStyle = '#fcfcfc'; c.fillRect(Math.round(x + Math.cos(a) * (p.r + 4)), Math.round(y + Math.sin(a) * (p.r + 4)), 2, 2); }
        }
      }
      drawPartFlash(c, b, p);
    }
  }
}
