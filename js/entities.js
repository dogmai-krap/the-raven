'use strict';
// ---------------------------------------------------------------------------
// Enemies, wave scripts, bullets, items, effects and bosses.
// Relies on globals G (game state), P (player), BG, SPR, AU.
// ---------------------------------------------------------------------------
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

const EDEF = {
  dart:    { hp: 2,  score: 100,  coins: 1, hw: 7,  hh: 9 },
  saucer:  { hp: 3,  score: 150,  coins: 1, hw: 7,  hh: 9 },
  gunship: { hp: 30, score: 1000, coins: 5, hw: 14, hh: 9, big: true },
  tank:    { hp: 7,  score: 300,  coins: 2, hw: 7,  hh: 10, ground: true },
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
    ground: !!d.ground, hw: d.hw * ESCALE * topK(type), hh: d.hh * ESCALE * topK(type), vx: 0, vy: 0, dead: false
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
    const spawn = (tries) => {
      const type = BG.stage === 1 ? 'polyp' : 'tank', sp = BG.groundSpot();
      if (!sp) { if (tries > 0) later(20, () => spawn(tries - 1)); return; } // open sea ahead: wait for land (up to ~10 s), never spawn on water
      mkEnemy(type, sp.x, sp.y, { vx: BG.stage === 1 || SIDE ? 0 : (rnd() < 0.5 ? 0 : (rnd() < 0.5 ? -0.3 : 0.3)), rate: 90 + (rnd(40) | 0), ang: Math.PI / 2, design: rnd(5) | 0 });
    };
    for (let i = 0; i < n; i++) later(i * 25, () => spawn(30));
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
    e.y += BG.speed;
    if (e.vx && !SIDE) { // drive along the land only: turn back at the shoreline (water / shallows / screen edge) or another unit, stop if boxed in
      const ahead = x => [-13, 0, 13].every(o => BG.landAt(x + Math.sign(e.vx) * 9, e.y + o)) // leading side of the hull on land, front to back,
        && !G.enemies.some(o => o !== e && o.ground && !o.dead && Math.abs(o.y - e.y) < 30 && Math.abs(o.x - x) < 22 && Math.sign(o.x - e.x) === Math.sign(e.vx)); // and no unit in the way
      if (!ahead(e.x + e.vx)) { e.vx = -e.vx; if (!ahead(e.x + e.vx)) e.vx = 0; }
      e.x += e.vx;
    }
    if (!SIDE && BG.stage === 0) { // the coastline curves as it scrolls past: edge back onto firm ground if part of the hull is over water
      const f0 = tankFoot(e.x, e.y);
      if (f0 < 9) { const fl = tankFoot(e.x - 1.5, e.y), fr = tankFoot(e.x + 1.5, e.y); if (Math.max(fl, fr) > f0) e.x += fl > fr ? -1.5 : 1.5; }
    }
    // The gun turns first, then fires: a reloaded tank waits until its barrel points at the player, and the shell leaves the
    // muzzle along the barrel (the drawn turret / side-view barrel use this same e.ang).
    const wrap = d => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
    const a = aimAt(e.x, e.y), turn = wrap(a - e.ang);
    e.ang = wrap(e.ang + Math.max(-0.035, Math.min(0.035, turn)));
    if (e.y > 8 && e.t % e.rate === 0) e.loaded = true;
    if (e.loaded && e.y > 8 && Math.abs(wrap(a - e.ang)) < 0.04) {
      const [mx, my] = tankMuzzle(e);
      eshot(mx, my, e.ang, 1.8); spark(mx, my); e.loaded = false;
    }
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

// sprite at sim (x, y): upright profile sprite in side view, top-down sprite otherwise
function drawUp(c, top, side, x, y, f, flip) {
  if (SIDE && side) upright(c, x, y, () => drawSpr(c, side, 0, 0, f));
  else {
    drawSpr(c, top, x, y, f, flip);
  }
}
// how many of nine hull points (corners, edge midpoints, centre) of a top-view tank at x lie on land
function tankFoot(x, y) { let n = 0; for (const dx of [-8, 0, 8]) for (const dy of [-13, 0, 13]) if (BG.landAt(x + dx, y + dy)) n++; return n; }
const PLANE_K = { dart: 1.3, saucer: 1.3, gunship: 1.3 };
// top view only: the formation fighters (V, swoop line, snaking line) are drawn and hit-tested at 80%, so the tight formations do not overlap
const TOP_K = { dart: 0.8, saucer: 0.8 };
function topK(type) { return SIDE ? 1 : (TOP_K[type] || 1); }
function drawEnemy(c, e) {
  const k = ESCALE * (PLANE_K[e.type] || 1) * topK(e.type); // attack planes are drawn 1.3x larger than the other enemies
  c.save(); c.translate(e.x, e.y); c.scale(k, k); c.translate(-e.x, -e.y);
  drawEnemyBody(c, e);
  c.restore();
}
function drawEnemyBody(c, e) {
  const st = BG.stage, f = e.flash > 0;
  switch (e.type) {
    case 'tank': {
      drawTankPx(c, e, f, st); // five designs, assets/tank/*.png (px.js)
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
  G.fx.push({ k: 'ex', x, y, t: 0, dur: 16 + size, size, bl: makeBlobs(size) });
  const cols = ['#fcd800', '#fc9838', '#fcfcfc', '#fc5818'];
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
      drawBoom(c, f);
    } else if (f.k === 'deb') {
      c.fillStyle = '#3c2018'; c.fillRect((f.x - f.vx * 2) | 0, (f.y - f.vy * 2) | 0, 1, 1); // short ember trail
      c.fillStyle = f.col; c.fillRect(f.x | 0, f.y | 0, 2, 2);
      if (p < 0.5) drawGlow(c, f.x, f.y, 4, '#ff7a20', 0.5 * (1 - p * 2));
    }
    else if (f.k === 'spark') {
      drawGlow(c, f.x, f.y, 7, '#ffd060', 0.8);
      c.fillStyle = f.t & 1 ? '#fcfcfc' : '#fcd800';
      c.fillRect((f.x | 0) - 2, f.y | 0, 5, 1); c.fillRect(f.x | 0, (f.y | 0) - 2, 1, 5);
    } else if (f.k === 'txt') upright(c, f.x, f.y, () => text(c, f.str, 0, -f.t * 0.4, f.col, 1, 'center'));
    else if (f.k === 'ring') { pring(c, f.x, f.y, f.t * 5, '#fcfcfc'); pring(c, f.x, f.y, f.t * 5 - 3, '#fcd800'); }
  }
}

// ---- bosses ---------------------------------------------------------------------
// One boss per stage. Size comes from the sprite (js/bossdata.js, made by art/make_bosses.py); part offsets (dx, dy from the
// sprite centre, r = hit radius) sit on the matching features of the artwork. restY = hover height.
// side: where each part sits on the left-facing profile (side view sprite), as (u, v) px from its centre, u = right, v = down.
// The side view draws the world rotated (world dx = screen down, world dy = screen left), so there a part's world offset is (v, -u).
const BOSSES = [
  { name: 'STEEL MANTA', restY: 62, glow: '#58e8ff', parts: [      // stage 1: winged gunship, nose down
    { kind: 'turret', dx: -37, dy: 20, r: 9, hp: 60 }, { kind: 'turret', dx: 37, dy: 20, r: 9, hp: 60 },
    { kind: 'core', dx: 0, dy: 8, r: 11, hp: 170 }], side: [[-30, 18], [-42, -15], [-8, -2]] },
  { name: 'ABYSS ANGLER', restY: 66, glow: '#b890ff', parts: [     // stage 2: armoured anglerfish with a plasma lure
    { kind: 'cannon', dx: -16, dy: 20, r: 8, hp: 70 }, { kind: 'cannon', dx: 16, dy: 20, r: 8, hp: 70 },
    { kind: 'orb', dx: 0, dy: 45, r: 9, hp: 80 },
    { kind: 'core', dx: 0, dy: -2, r: 11, hp: 230 }], side: [[-28, -4], [-22, 12], [-42, -12], [10, -6]] },
  { name: 'STORM MEDUSA', restY: 66, glow: '#ff6cf0', parts: [      // stage 3: cybernetic jellyfish
    { kind: 'cannon', dx: -23, dy: 37, r: 7, hp: 80 }, { kind: 'cannon', dx: 23, dy: 37, r: 7, hp: 80 },
    { kind: 'pod', dx: -33, dy: 19, r: 7, hp: 60 }, { kind: 'pod', dx: 33, dy: 19, r: 7, hp: 60 },
    { kind: 'core', dx: 0, dy: -30, r: 12, hp: 280 }], side: [[-25, 29], [25, 29], [-35, 16], [34, 14], [0, -24]] },
  { name: 'IRON HERMIT', restY: 66, glow: '#c878ff', parts: [       // stage 4: hermit crab in a gun-turret shell
    { kind: 'claw', dx: -17, dy: 41, r: 10, hp: 90 }, { kind: 'claw', dx: 17, dy: 41, r: 10, hp: 90 },
    { kind: 'cannon', dx: -24, dy: -19, r: 8, hp: 70 }, { kind: 'cannon', dx: 24, dy: -19, r: 8, hp: 70 },
    { kind: 'core', dx: 0, dy: -10, r: 11, hp: 320 }], side: [[-45, 12], [-24, 28], [-14, -27], [-26, -13], [12, -4]] },
  { name: 'CRIMSON KRAKEN', restY: 64, glow: '#58ff70', parts: [    // stage 5: final boss, mechanical octopus
    { kind: 'cannon', dx: -16, dy: -12, r: 8, hp: 90 }, { kind: 'cannon', dx: 16, dy: -12, r: 8, hp: 90 },
    { kind: 'claw', dx: -15, dy: 46, r: 8, hp: 80 }, { kind: 'claw', dx: 15, dy: 46, r: 8, hp: 80 },
    { kind: 'core', dx: 0, dy: -24, r: 12, hp: 400 }], side: [[-2, -6], [18, -9], [-36, 22], [28, 30], [28, -24]] }
];
const bossImg = name => { const i = new Image(); i.src = 'assets/boss/' + name + '.png'; return i; };
const BOSS_IMG = BOSS_SPR.map((_, k) => [0, 1, 2].map(s => bossImg('boss' + k + '_' + s)));      // top view
const BOSS_IMG_S = BOSS_SPR.map((_, k) => [0, 1, 2].map(s => bossImg('boss' + k + '_s' + s)));  // side view

function makeBoss(stage) {
  const kind = STAGES[stage].boss, def = BOSSES[kind], S = BOSS_SPR[kind], hs = 1 + G.loop * 0.5;
  const b = { stage: kind, name: def.name, x: W / 2, y: -Math.max(S.h, S.side.w) / 2 - 6, t: 0, enter: true, dying: 0, spin: 0, parts: [], view: null };
  def.parts.forEach((p, i) => { const [su, sv] = def.side[i]; b.parts.push(Object.assign({}, p, { tdx: p.dx, tdy: p.dy, su, sv, hp: p.hp * hs, max: p.hp * hs, alive: true, flash: 0, ang: Math.PI / 2 })); });
  bossView(b);
  return b;
}
// Part offsets, half extents (hw: across = world x, hh: along = world y) and hover height for the current view. Called every
// frame, so switching TOP <-> SIDE mid-fight just swaps them (the side profile is longer than it is tall, and its parts sit elsewhere).
function bossView(b) {
  if (b.view === SIDE) return;
  b.view = SIDE; b.order = null;
  const S = BOSS_SPR[b.stage], def = BOSSES[b.stage];
  if (SIDE) { b.hw = S.side.h / 2; b.hh = S.side.w / 2; b.restY = Math.max(def.restY, S.side.w / 2 + 4); for (const p of b.parts) { p.dx = p.sv; p.dy = -p.su; } }
  else { b.hw = S.w / 2; b.hh = S.h / 2; b.restY = def.restY; for (const p of b.parts) { p.dx = p.tdx; p.dy = p.tdy; } }
}
function coreOpen(b) { return b.parts.every(p => p.kind === 'core' || !p.alive); }
function partVulnerable(b, p) { return p.alive && (p.kind !== 'core' || coreOpen(b)); }
function bossHpFrac(b) { let h = 0, m = 0; for (const p of b.parts) { h += Math.max(0, p.hp); m += p.max; } return h / m; }

function updateBoss() {
  const b = G.boss; if (!b) return;
  bossView(b); b.t++;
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

  const rt = p => p.tdx > 0 ? 1 : 0; // right-hand part of a pair (fires on the off-beat)
  if (b.stage === 0) { // STEEL MANTA: two wing turrets, then the reactor
    b.x = W / 2 + Math.sin(t * 0.012) * 50; b.y = b.restY + Math.sin(t * 0.02) * 8;
    for (const p of b.parts) {
      if (!p.alive) continue;
      const [px, py] = pos(p);
      if (p.kind === 'turret') {
        const per = alive === 1 ? 45 : 70;
        if ((t + rt(p) * 35) % per === 0) for (const s of [-12, 0, 12]) eshot(px + Math.cos(p.ang) * 12, py + Math.sin(p.ang) * 12, p.ang + s * Math.PI / 180, 2.0);
      } else if (open) {
        const c = t % 240;
        if (c < 120 && c % 40 === 0) ring(px, py, 14, 1.6, t * 0.1);
        if (c >= 140 && c < 200 && c % 6 === 0) shootAimed(px, py, 3.0);
        if (t % 300 === 150) WAVES.swoop(rnd() < 0.5 ? -1 : 1);
      } else if (t % 160 === 80) shootAimed(px, py, 1.6, [-30, 30]);
    }
  } else if (b.stage === 1) { // ABYSS ANGLER: arm cannons, lure that rings and spawns spores, spiral core
    b.x = W / 2 + Math.sin(t * 0.015) * 45; b.y = b.restY + Math.sin(t * 0.03) * 8;
    for (const p of b.parts) {
      if (!p.alive) continue;
      const [px, py] = pos(p);
      if (p.kind === 'cannon') {
        if ((t + rt(p) * 40) % 80 === 0) for (const s of [-14, 0, 14]) eshot(px + Math.cos(p.ang) * 10, py + Math.sin(p.ang) * 10, p.ang + s * Math.PI / 180, 2.0);
      } else if (p.kind === 'orb') {
        if (t % 110 === 55) ring(px, py, 10, 1.4, t * 0.05);
        if (t % 240 === 120) mkEnemy('spore', px, py + 8, { ph: rnd(6) });
        if (t % 170 === 0) shootAimed(px, py, 2.4, [-10, 0, 10]);
      } else if (open) {
        if (t % 4 === 0) { eshot(px, py, b.spin, 1.7); eshot(px, py, b.spin + Math.PI, 1.7); }
        if (t % 90 === 45) shootAimed(px, py, 2.4, [-20, -10, 0, 10, 20], true);
        if (t % 260 === 130) WAVES.swoop(rnd() < 0.5 ? -1 : 1);
      }
    }
    b.spin += open ? 0.17 : 0.25;
  } else if (b.stage === 2) { // STORM MEDUSA: tentacle-tip cannons, mine-laying tentacle pods, three-arm spiral core
    b.x = W / 2 + Math.sin(t * 0.01) * 40; b.y = b.restY + Math.sin(t * 0.025) * 6;
    for (const p of b.parts) {
      if (!p.alive) continue;
      const [px, py] = pos(p);
      if (p.kind === 'cannon') {
        if ((t + rt(p) * 40) % 80 === 0) for (const s of [-24, -12, 0, 12, 24]) eshot(px + Math.cos(p.ang) * 8, py + Math.sin(p.ang) * 8, p.ang + s * Math.PI / 180, 2.2);
      } else if (p.kind === 'pod') {
        if ((t + rt(p) * 75) % 150 === 0) mkEnemy('mine', px, py + 8);
        if ((t + rt(p) * 50) % 100 === 0) ring(px, py, 8, 1.4, t * 0.05);
      } else if (open) {
        if (t % 3 === 0) for (let k = 0; k < 3; k++) eshot(px, py, b.spin + k * Math.PI * 2 / 3, 1.5);
        if (t % 70 === 35) shootAimed(px, py, 2.8, [-8, 0, 8], true);
        if (t % 200 === 100) ring(px, py, 20, 1.3, 0, true);
      }
    }
    b.spin += 0.11;
  } else if (b.stage === 3) { // IRON HERMIT: shell cannons fire quick pairs, claws throw fans, crystal core spins
    b.x = W / 2 + Math.sin(t * 0.011) * 42; b.y = b.restY + Math.sin(t * 0.022) * 7;
    for (const p of b.parts) {
      if (!p.alive) continue;
      const [px, py] = pos(p);
      if (p.kind === 'claw') {
        if ((t + rt(p) * 45) % 90 === 0) shootAimed(px, py, 2.2, [-30, -15, 0, 15, 30]);
        if ((t + rt(p) * 120) % 240 === 0) ring(px, py, 12, 1.5, t * 0.05);
      } else if (p.kind === 'cannon') {
        const c = (t + rt(p) * 30) % 60;
        if (c < 12 && c % 6 === 0) eshot(px + Math.cos(p.ang) * 10, py + Math.sin(p.ang) * 10, p.ang, 2.7);
      } else if (open) {
        if (t % 5 === 0) for (let k = 0; k < 2; k++) eshot(px, py, b.spin + k * Math.PI, 1.6);
        if (t % 80 === 40) shootAimed(px, py, 2.8, [-10, 0, 10], true);
        if (t % 220 === 110) ring(px, py, 18, 1.4, 0, true);
        if (t % 300 === 150) WAVES.swoop(rnd() < 0.5 ? -1 : 1);
      }
    }
    b.spin += 0.13;
  } else { // CRIMSON KRAKEN (final): arm cannons, sweeping claw streams + mines, four-arm spiral core
    b.x = W / 2 + Math.sin(t * 0.012) * 45; b.y = b.restY + Math.sin(t * 0.028) * 7;
    for (const p of b.parts) {
      if (!p.alive) continue;
      const [px, py] = pos(p);
      if (p.kind === 'cannon') {
        if ((t + rt(p) * 35) % 70 === 0) for (const s of [-24, -12, 0, 12, 24]) eshot(px + Math.cos(p.ang) * 10, py + Math.sin(p.ang) * 10, p.ang + s * Math.PI / 180, 2.3);
      } else if (p.kind === 'claw') {
        if (t % 10 === 0) eshot(px, py, Math.PI / 2 + Math.sin(t * 0.05) * 0.9 * (p.tdx > 0 ? -1 : 1), 1.8);
        if ((t + rt(p) * 100) % 200 === 0) mkEnemy('mine', px, py + 8);
      } else if (open) {
        if (t % 3 === 0) for (let k = 0; k < 4; k++) eshot(px, py, b.spin + k * Math.PI / 2, 1.5);
        if (t % 60 === 30) shootAimed(px, py, 2.9, [-12, 0, 12], true);
        if (t % 160 === 80) ring(px, py, 22, 1.3, 0, true);
        if (t % 240 === 120) WAVES.swoop(rnd() < 0.5 ? -1 : 1);
      }
    }
    b.spin += open ? 0.09 : 0.1;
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
function inHull(b, x, y) { // inside the boss's silhouette (per-row left/right extent of the sprite drawn in this view)
  if (SIDE) { const S = BOSS_SPR[b.stage].side, sp = S.spans[Math.floor(x - b.x + S.h / 2)], u = -(y - b.y) + S.w / 2; return !!sp && u >= sp[0] && u <= sp[1]; }
  const S = BOSS_SPR[b.stage], row = Math.floor(y - b.y + S.h / 2), sp = S.spans[row], u = x - b.x + S.w / 2;
  return !!sp && u >= sp[0] && u <= sp[1];
}
function hitBoss(bl, bw) {
  const b = G.boss;
  if (!b || b.dying || b.y < 10) return false;
  bossView(b);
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
  if (inHull(b, bl.x, bl.y)) { spark(bl.x, bl.y); return true; }
  return false;
}

// ---- boss drawing ------------------------------------------------------------
// The artwork has three damage states (intact / battered / wrecked) picked from the remaining hull: a top view (top view and
// cockpit) and a left-facing profile (side view, drawn upright).
function bossState(b) { const f = bossHpFrac(b); return b.dying || f < 0.38 ? 2 : f < 0.7 ? 1 : 0; }
function drawBossSprite(c, b, x, y, w, h, side) { // centred on (x, y), scaled to w x h
  const img = (side ? BOSS_IMG_S : BOSS_IMG)[b.stage][bossState(b)]; if (!img.complete || !img.naturalWidth) return false;
  c.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h)); return true;
}
function drawBoss(c, b) {
  bossView(b);
  const jx = b.dying ? ((G.t & 1) * 2 - 1) * 1.5 : 0;
  if (SIDE) {
    const S = BOSS_SPR[b.stage].side;
    upright(c, b.x + jx, b.y, () => { c.imageSmoothingEnabled = false; drawBossSprite(c, b, 0, 0, S.w, S.h, true); drawBossDamage(c, b, 0, 0, S.w, S.h, false, true); });
    return;
  }
  const S = BOSS_SPR[b.stage];
  c.save(); c.imageSmoothingEnabled = false;
  drawBossSprite(c, b, b.x + jx, b.y, S.w, S.h);
  c.restore();
  drawBossDamage(c, b, b.x + jx, b.y, S.w, S.h, false);
}
