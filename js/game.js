'use strict';
// ---------------------------------------------------------------------------
// Game state machine, player, input, HUD, shop, title/ending, main loop.
//
// View modes: the simulation always runs in portrait coordinates (W x H,
// forward = -y). TOP view draws it as-is (240x320, bottom -> top). SIDE view
// draws the same world rotated 90 degrees on a 320x240 screen (left -> right)
// with side-profile sprites and backgrounds, so every wave/boss works in both.
// ---------------------------------------------------------------------------
const STAGES = [
  // bg / boss: which backdrop and boss design to use (each stage has its own boss)
  { name: 'CORAL COAST', song: 's1', bg: 0, boss: 0 },
  { name: 'BIO HIVE', song: 's2', bg: 1, boss: 1 },
  { name: 'ORBITAL CITADEL', song: 's3', bg: 2, boss: 2, land: 'tanker' },
  { name: 'MAGMA HIVE', song: 's4', bgm: 'boss3', bg: 1, boss: 3, tint: '#ff7a58', variant: 1, land: 'tanker' },
  { name: 'OMEGA CITADEL', song: 's5', bgm: 'boss4', bg: 2, boss: 4, tint: '#b890ff', variant: 1 }
];
const bossSong = () => STAGES[G.stage].bgm || 'boss' + STAGES[G.stage].boss;
const VULCAN = [null,
  [[-3, 0], [3, 0]],
  [[-3, 0], [3, 0], [-6, -8], [6, 8]],
  [[-3, 0], [3, 0], [-6, -8], [6, 8], [-8, -16], [8, 16]],
  [[0, 0], [-3, 0], [3, 0], [-6, -8], [6, 8], [-8, -16], [8, 16]],
  [[0, 0], [-3, 0], [3, 0], [-6, -6], [6, 6], [-8, -13], [8, 13], [-10, -22], [10, 22]]];

const VERSION = '1219E'; // shown on the title screen: confirms the browser loaded this build
let cv, ctx, G, P;

// ---- input -------------------------------------------------------------------
const KEYMAP = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  fire: ['KeyZ', 'Space', 'KeyJ'], bomb: ['KeyX', 'KeyK'], start: ['Enter', 'KeyZ', 'Space'],
  pause: ['KeyP', 'Escape'], mute: ['KeyM'], full: ['KeyF'], view: ['KeyV']
};
const keys = {}, pressed = {};
// Physical key code, with fallbacks for IMEs (e.g. Korean Hangul mode) that report an empty
// e.code: use keyCode, or map the Hangul jamo of the 2-beolsik layout back to its letter key.
const HANGUL_KEY = { 'ㅁ': 'A', 'ㅠ': 'B', 'ㅊ': 'C', 'ㅇ': 'D', 'ㄷ': 'E', 'ㄸ': 'E', 'ㄹ': 'F', 'ㅎ': 'G', 'ㅗ': 'H', 'ㅑ': 'I', 'ㅓ': 'J', 'ㅏ': 'K', 'ㅣ': 'L',
  'ㅡ': 'M', 'ㅜ': 'N', 'ㅐ': 'O', 'ㅒ': 'O', 'ㅔ': 'P', 'ㅖ': 'P', 'ㅂ': 'Q', 'ㅃ': 'Q', 'ㄱ': 'R', 'ㄲ': 'R', 'ㄴ': 'S', 'ㅅ': 'T', 'ㅆ': 'T', 'ㅕ': 'U', 'ㅍ': 'V', 'ㅈ': 'W', 'ㅉ': 'W', 'ㅌ': 'X', 'ㅛ': 'Y', 'ㅋ': 'Z' };
function keyCode(e) {
  if (e.code) return e.code;
  if (HANGUL_KEY[e.key]) return 'Key' + HANGUL_KEY[e.key];
  if (e.keyCode >= 65 && e.keyCode <= 90) return 'Key' + String.fromCharCode(e.keyCode);
  if (e.keyCode >= 48 && e.keyCode <= 57) return 'Digit' + (e.keyCode - 48);
  return '';
}
// dx/dy: drag accumulated since last frame (screen px). rdy: same, for swipe detection.
const touch = { id: null, active: false, lx: 0, ly: 0, dx: 0, dy: 0, sy: 0, tap: false, tapX: 0, tapY: 0, bomb: false };
const btn = n => KEYMAP[n].some(k => keys[k]);
const hit = n => KEYMAP[n].some(k => pressed[k]);
const bombBtn = () => ({ x: SW - 30, y: SH - 50, r: 18 });
const VIEW_BTN = { w: 62, h: 14 };

function setupInput() {
  // Browsers block audio until a user gesture: unlock on the first input of ANY kind (mapped key or not,
  // mouse, pointer, touch), and try once up front in case autoplay is already allowed.
  ['keydown', 'pointerdown', 'mousedown', 'touchend', 'click'].forEach(ev => addEventListener(ev, () => AU.init(), true));
  AU.init();
  addEventListener('keydown', e => {
    const code = keyCode(e); if (!code) return;
    if (!keys[code]) pressed[code] = true;
    keys[code] = true; AU.init();
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', e => { const code = keyCode(e); if (code) keys[code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (G.state === 'play') G.state = 'pause'; });
  const toGame = t => { const r = cv.getBoundingClientRect(); return { x: (t.clientX - r.left) / r.width * SW, y: (t.clientY - r.top) / r.height * (SH + PANEL_H) }; };
  cv.addEventListener('touchstart', e => {
    e.preventDefault(); AU.init(); G.touchUI = true;
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    for (const t of e.changedTouches) {
      const p = toGame(t), bb = bombBtn();
      touch.tap = true; touch.tapX = p.x; touch.tapY = p.y;
      if (G.state === 'play' && G.phase !== 'launch' && Math.hypot(p.x - bb.x, p.y - bb.y) < bb.r + 6) { touch.bomb = true; continue; }
      if (touch.id === null) { touch.id = t.identifier; touch.active = true; touch.lx = p.x; touch.ly = p.y; touch.sy = p.y; }
    }
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === touch.id) {
      const p = toGame(t); touch.dx += p.x - touch.lx; touch.dy += p.y - touch.ly; touch.lx = p.x; touch.ly = p.y;
    }
  }, { passive: false });
  const end = e => { for (const t of e.changedTouches) if (t.identifier === touch.id) { touch.id = null; touch.active = false; } };
  cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
  cv.addEventListener('mousedown', e => { AU.init(); const p = toGame(e); touch.tap = true; touch.tapX = p.x; touch.tapY = p.y; });
}

function resize() {
  const vw = window.visualViewport ? visualViewport.width : innerWidth, vh = window.visualViewport ? visualViewport.height : innerHeight;
  // Cockpit panel = one row where status, canopy view and instruments are the same height (PANEL_ROW); a short
  // window (desktop landscape) uses the compact PANEL_MIN strip instead. Everything else is playfield:
  // TOP view grows the world taller (H); SIDE view keeps 320x240 (its short axis is the world width).
  const tw = SIDE ? H0 : W, base = SIDE ? W : H0, T = vh / (vw / tw); // logical height available at full width
  PANEL_H = PANEL_ROW; // always the full row: plane silhouette, hull zones, altimeter tape (no compact strip)
  // SIDE view: the world's height becomes the screen width, so a wide (16:9 and beyond) window widens the world instead of leaving bars
  H = SIDE ? Math.max(H0, Math.min(SIDE_WMAX, Math.floor(vw / vh * (W + PANEL_H)))) : Math.max(H0, Math.min(480, Math.floor(T - PANEL_H)));
  SW = SIDE ? H : W; SH = SIDE ? W : H;
  let s = Math.min(vw / SW, vh / (SH + PANEL_H));
  // desktop: whole-number zoom keeps pixels sharp; phones: use every pixel of the screen
  if (s >= 1 && !matchMedia('(pointer: coarse)').matches) s = s >= 3 ? Math.floor(s) : Math.floor(s * 4) / 4; // quarter steps below 3x so a taller panel doesn't drop a whole zoom level
  // backing store: >= 2 px per logical px (1.5x enemies stay crisp), up to the display density
  RES = Math.max(2, Math.min(4, 2 * Math.ceil(s * (window.devicePixelRatio || 1) / 2)));
  if (cv.width !== SW * RES || cv.height !== (SH + PANEL_H) * RES) { cv.width = SW * RES; cv.height = (SH + PANEL_H) * RES; }
  cv.style.width = (SW * s) + 'px'; cv.style.height = ((SH + PANEL_H) * s) + 'px';
  cv.style.left = ((vw - SW * s) / 2) + 'px'; cv.style.top = ((vh - (SH + PANEL_H) * s) / 2) + 'px';
}
function toggleFull() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.();
}

// ---- view mode -------------------------------------------------------------------
function loadView() { return false; } // the game always starts in TOP view (the VIEW toggle only lasts for the session)
let VIEW_PREF = false;
function setView(side) {
  SIDE = side;
  resize(); // sets H / SW / SH for the new view
}
// The Android app follows the phone's orientation: landscape = SIDE view, portrait = TOP view.
const TOUCH_GAIN = 0.8; // plane travel per finger travel (both in screen terms, so independent of screen size); was 1.3
const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const SIDE_WMAX = 560; // widest SIDE view (logical px): about 20:9 with the panel
let lastLand = null;
function viewSize() { return { w: window.visualViewport ? visualViewport.width : innerWidth, h: window.visualViewport ? visualViewport.height : innerHeight }; }
function onResize() {
  if (NATIVE) {
    const v = viewSize(), land = v.w > v.h;
    if (land !== lastLand) { lastLand = land; VIEW_PREF = land; if (SIDE !== land) { setView(land); return; } }
  }
  resize();
}
function toggleView() {
  VIEW_PREF = !SIDE; setView(VIEW_PREF); AU.sfx('select'); G.viewToast = 90;
}
// run fn with the sim -> screen transform (rotation in side view)
function inSim(c, fn) { c.save(); if (SIDE) c.transform(0, 1, -1, 0, SW, 0); fn(); c.restore(); }
// keyboard / drag in screen directions -> sim directions
function simInput() {
  const kx = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0), ky = (btn('down') ? 1 : 0) - (btn('up') ? 1 : 0);
  return SIDE ? { dx: ky, dy: -kx, tdx: touch.dy, tdy: -touch.dx } : { dx: kx, dy: ky, tdx: touch.dx, tdy: touch.dy };
}

// ---- state -------------------------------------------------------------------
function loadHi() { try { return +localStorage.getItem('strato_hi') || 20000; } catch (e) { return 20000; } }
function saveHi() { G.hi = Math.max(G.hi, G.score); try { localStorage.setItem('strato_hi', String(G.hi)); } catch (e) { } }

function newPlayer() {
  return { x: W / 2, y: H + 20, weapon: 'V', power: 1, missile: 0, speed: 0, shield: 0, inv: 0, dead: false, respawn: 0, fireCd: 0, mCd: 0, entering: true, bank: 0, hp: 100, zones: { eng: 0, gun: 0, lw: 0, rw: 0 }, hitFlash: 0 };
}
const START_BOMBS = 6, MAX_BOMBS = 9;
const PLAYER_HIT_R = 2; // player hit radius vs enemy bullets (px from the plane centre; bullet radius is added: 4 normal, 5 big)
function initGame() {
  G = {
    state: 'title', t: 0, stage: 0, loop: 0, score: 0, hi: loadHi(), lives: 2, bombs: START_BOMBS, credits: 0,
    phase: 'intro', phaseT: 0, stageT: 0, si: 0, enemies: [], pb: [], eb: [], items: [], fx: [], delayed: [],
    boss: null, bombT: 0, flash: 0, shake: 0, noMiss: true, sel: 0, shopMsg: '', continueT: 0, touchUI: false,
    bspd: 1, nextExt: 100000, goPending: false, clearBonus: 0, continues: 0, carrier: null, launch: null, land: null,
    stars: Array.from({ length: 100 }, (_, i) => ({ x: Math.random() * H, y: Math.random() * H, l: i % 3 }))
  };
  P = newPlayer();
  AU.play('title');
}
function startGame(stage = 0) {
  Object.assign(G, { score: 0, loop: 0, lives: 2, bombs: START_BOMBS, credits: 0, continues: 0, nextExt: 100000 });
  P = newPlayer();
  AU.sfx('start');
  startStage(stage);
}
function startStage(i) {
  Object.assign(G, {
    state: 'play', stage: i, phase: 'intro', phaseT: 0, stageT: 0, si: 0, enemies: [], pb: [], eb: [], items: [], fx: [], delayed: [],
    boss: null, bombT: 0, noMiss: true, bspd: 1 + i * 0.08 + G.loop * 0.2, carrier: null, launch: null, fadeIn: 0
  });
  BG.setStage(STAGES[i].bg, STAGES[i].variant || 0);
  Object.assign(P, { x: W / 2, y: H + 20, entering: true, dead: false, inv: 150 });
  AU.play(STAGES[i].song);
  setupLaunch(); // every sortie starts on the carrier deck
}
function addScore(n) {
  G.score += n;
  if (G.score >= G.nextExt) { G.lives++; G.nextExt += 200000; AU.sfx('oneup'); ftext(P.x, P.y - 24, '1UP', '#58d854'); }
}

// ---- carrier (shared by takeoff and landing) ----------------------------------------
// Distances along the deck are measured forward from the stern.
const CARR_LEN = 345, ELEV = 80, WIRES = [16, 30, 44, 58, 72], DECK_Y = 196, KT = 50;
const TAKEOFF_V = 2.2, LAUNCH_MAX_V = 3.2;
const LAUNCH_ACC = 1.05 * TAKEOFF_V * TAKEOFF_V / (2 * (CARR_LEN * 0.8 - ELEV)); // liftoff speed at ~4/5 of the deck, then +5% acceleration
const CAM_D = 150, TURN_T = 85; // deck scrolls once the plane is past CAM_D; TURN_T = frames of the go-around bank

// Top view after the stage-1 reference art: a riveted grey deck in big panels, dark frame with equipment galleries and
// sponsons, two full-length yellow lines, white dashed centreline, wires with end posts, a deck-edge elevator and a long
// island superstructure on a sponson off the port edge. The static deck is prerendered once (CARR_TOP); lights, beacon,
// radar, wake and the centre elevator are drawn live. Canvas x = CT_X + offset from the centreline, y = 0 at the bow.
const CT_X = 44, CT_HW = 26, CT_ISL = [CARR_LEN - 196, CARR_LEN - 132]; // island fore / aft ends (from the bow)
let CARR_TOP = null;
function carrierTopImg() {
  if (CARR_TOP) return CARR_TOP;
  const cv = newCanvas(CT_X * 2, CARR_LEN + 4), x = cv.getContext('2d'), L = CARR_LEN;
  const R = (col, a, y, w, h) => { x.fillStyle = col; x.fillRect(CT_X + a, y, w, h); };
  const hwAt = y => Math.min(CT_HW, y < 7 ? 19 + y : L - y < 5 ? 21 + (L - y) : CT_HW); // chamfered bow / stern corners
  for (let y = 0; y <= L; y++) { // frame + galleries + deck surface
    const hw = hwAt(y);
    R('#24272f', -hw, y, hw * 2, 1);
    R('#454955', -hw + 1, y, hw * 2 - 2, 1);
    if (hw > 6) R('#5a5e6a', -hw + 3, y, hw * 2 - 6, 1);
  }
  const PX = [-23, -8, 8, 23];                       // panel columns
  for (let py = 4, row = 0; py < L - 2; py += 22, row++) for (let k = 0; k < 3; k++) {
    const a = PX[k] + 1, b = PX[k + 1], y0 = py + 1, y1 = Math.min(L - 3, py + 22), v = hash2(k, row, 17);
    const col = v < 0.3 ? '#6a6e7a' : v < 0.75 ? '#70747f' : '#777b86';
    for (let y = y0; y < y1; y++) { const hw = hwAt(y) - 3; const l = Math.max(a, -hw), r = Math.min(b, hw); if (r > l) R(col, l, y, r - l, 1); }
    R('#7f838e', a, y0, b - a, 1);                    // lit top seam
    for (const [rx, ry] of [[a + 1, y0 + 1], [b - 2, y0 + 1], [a + 1, y1 - 2], [b - 2, y1 - 2]]) if (Math.abs(rx) < hwAt(ry) - 3) R('#8c909b', rx, ry, 1, 1); // rivets
    for (let n = 0; n < 5; n++) { const sx = a + 1 + (hash2(k, row, n) * (b - a - 2) | 0), sy = y0 + 2 + (hash2(row, k, n) * (y1 - y0 - 4) | 0); R(n & 1 ? '#646873' : '#7a7e89', sx, sy, 1, 1); } // wear
  }
  for (let y = 4; y < L - 2; y += 22) R('#4e525d', -22, y, 44, 1); // transverse seams
  for (const sx of [-8, 8]) R('#565a65', sx, 4, 1, L - 7);           // longitudinal seams
  for (let y = 9; y < L - 6; y += 8) { // gallery details: vents, boxes, rails
    const h = hash2(y, 3, 5); R('#353842', -25, y, 2, 3); R('#353842', 23, y + 4, 2, 3);
    if (h < 0.35) { R('#8a8e98', -25, y, 1, 1); R('#8a8e98', 24, y + 4, 1, 1); }
  }
  for (const [sy, side, len] of [[40, 1, 14], [96, 1, 10], [150, -1, 12], [230, 1, 16], [292, -1, 10], [312, 1, 12]]) { // sponsons
    const ax = side > 0 ? CT_HW : -CT_HW - 3;
    R('#24272f', ax, sy - 1, 3, len + 2); R('#4c505c', ax + (side > 0 ? 0 : 1), sy, 2, len); R('#6c707c', ax + (side > 0 ? 0 : 1), sy, 2, 1);
    R('#2a2d36', ax + (side > 0 ? 0 : 1), sy + 3, 2, 2);
  }
  R('#a8acb8', -19, 0, 38, 1); R('#8c909c', -20, 1, 1, 6); R('#8c909c', 19, 1, 1, 6); // lit bow edge
  R('#fcd800', -16, 10, 1, L - 16); R('#fcd800', 15, 10, 1, L - 16);               // yellow edge lines
  R('#c8a800', -16, 10, 1, 1); R('#c8a800', 15, 10, 1, 1);
  for (let y = 24; y < L - 8; y += 12) R('#eceef4', -1, y, 2, 6);                  // centreline dashes
  x.save(); x.translate(CT_X - 5, 34); text(x, '07', 0, 0, '#e8eaf0'); x.restore();
  // deck-edge elevator (port, ahead of the island), outlined with yellow hazard corners
  const ey = CT_ISL[0] - 30;
  R('#2c2f38', -23, ey, 16, 20); R('#666a76', -22, ey + 1, 14, 18); R('#5e626e', -22, ey + 10, 14, 1);
  for (const [a, b, w, h] of [[-22, ey + 1, 4, 1], [-22, ey + 1, 1, 4], [-12, ey + 1, 4, 1], [-9, ey + 1, 1, 4], [-22, ey + 18, 4, 1], [-22, ey + 15, 1, 4], [-12, ey + 18, 4, 1], [-9, ey + 15, 1, 4]]) R('#fcd800', a, b, w, h);
  // arresting wires: cable between the yellow lines, sheave posts outside them
  for (const w of WIRES) { const y = L - w; R('#16181e', -19, y, 38, 1); for (const px of [-21, 19]) { R('#16181e', px, y - 1, 3, 3); R('#9a9ea8', px + 1, y - 1, 1, 1); } }
  // island superstructure on its sponson off the port edge, shadow cast onto the deck
  const [i0, i1] = CT_ISL, ix0 = -36, ix1 = -22;
  x.globalAlpha = 0.35; R('#000818', ix1, i0 + 4, 7, i1 - i0 - 2); x.globalAlpha = 1;
  R('#24272f', ix0 + 1, i0 - 2, ix1 - ix0 + 2, i1 - i0 + 5); R('#4a4e5a', ix0 + 2, i0 - 1, ix1 - ix0, i1 - i0 + 3); // sponson
  for (let y = i0; y < i1; y++) { // hull of the island: tapered fore and aft, lit from the left
    const f = Math.min(1, (y - i0) / 8, (i1 - y) / 6), a = Math.round(ix0 + 4 + (1 - f) * 3), b = Math.round(ix1 - 1 - (1 - f) * 3);
    R('#2a2d36', a - 1, y, b - a + 2, 1); R('#aeb2be', a, y, b - a, 1); R('#c8ccd6', a, y, 2, 1); R('#878b97', b - 2, y, 2, 1);
  }
  const bx = ix0 + 6;
  R('#2a2d36', bx - 1, i0 + 3, 9, 4); R('#9ea2ae', bx, i0 + 4, 7, 2);                                                  // forward platform
  R('#2a2d36', bx - 1, i0 + 7, 9, 14); R('#d4d8e2', bx, i0 + 8, 7, 12); R('#1c2c4c', bx, i0 + 8, 7, 2); R('#5c8cc8', bx + 1, i0 + 8, 2, 1); R('#5c8cc8', bx + 4, i0 + 8, 1, 1); // bridge + windows
  R('#9ea2ae', bx + 5, i0 + 10, 2, 10); R('#2a2d36', bx + 1, i0 + 13, 4, 4); R('#3c4a6a', bx + 2, i0 + 14, 2, 2);         // phased-array panel
  R('#2a2d36', bx + 1, i0 + 21, 5, 2);
  R('#2a2d36', bx, i0 + 23, 7, 9); R('#7a7e8a', bx + 1, i0 + 24, 5, 7); R('#16181e', bx + 2, i0 + 26, 3, 3);   // funnel
  R('#c0c4ce', bx + 1, i0 + 35, 5, 12); R('#e4e8f0', bx + 1, i0 + 35, 5, 1); R('#8c909c', bx + 5, i0 + 36, 1, 11); // aft block
  pcircle(x, CT_X + bx + 3.5, i0 + 52, 2.4, '#2a2d36'); pcircle(x, CT_X + bx + 3.5, i0 + 52, 1.8, '#eef0f6');     // radome
  x.fillStyle = '#5c606c'; x.fillRect(CT_X + bx + 3, i0 + 52, 2, 1);
  return (CARR_TOP = cv);
}
function drawCarrierTop(c, off, elevP) {
  const cx = W / 2, y0 = Math.round(H - 10 - CARR_LEN + off), y1 = Math.round(H - 10 + off), t = G.t, env = STAGES[G.stage].bg;
  if (env === 2) for (const sx of [-12, 12]) { // orbital station: stern thrusters instead of a wake
    const fl = 6 + ((t >> 1) & 3) * 2; drawGlow(c, cx + sx, y1 + 6, 16, '#5aa0ff', 0.6);
    c.fillStyle = '#9cd0ff'; c.fillRect(cx + sx - 2, y1 + 2, 4, fl); c.fillStyle = '#fcfcfc'; c.fillRect(cx + sx - 1, y1 + 2, 2, fl >> 1);
  }
  if (env === 0) { // churned wake spreading behind the stern, bow wave along the hull
    for (let k = 0; k < 26; k++) {
      const d = k * 4 + ((t >> 1) & 3), w = 10 + d * 0.55, a = Math.max(0, 1 - d / 110);
      c.globalAlpha = 0.75 * a;
      for (const sd of [-1, 1]) { const jx = (hash2(k, (t >> 3) + k, sd + 2) - 0.5) * 3; c.fillStyle = (k + sd) & 1 ? '#fcfcfc' : '#b8f0f8'; c.fillRect(Math.round(cx + sd * w / 2 + jx - 1), y1 + 2 + d, 3, 2); }
      if (d < 50) { c.fillStyle = '#d8f8fc'; c.fillRect(Math.round(cx - 6 + (hash2(k, t >> 2, 9) * 12)), y1 + 2 + d, 2, 1); } // prop wash
    }
    c.globalAlpha = 0.7; c.fillStyle = '#fcfcfc';
    for (let k = 0; k < 7; k++) { const yy = y0 + 4 + k * 5 + ((t >> 3) & 1); c.fillRect(cx - CT_HW - 2 - k, yy, 2, 1); c.fillRect(cx + CT_HW + k, yy, 2, 1); }
    c.globalAlpha = 1;
  }
  c.globalAlpha = 0.3; c.fillStyle = '#001040'; c.fillRect(cx - CT_HW + 7, y0 + 5, CT_HW * 2, CARR_LEN); c.globalAlpha = 1; // hull shadow
  c.drawImage(carrierTopImg(), cx - CT_X, y0);
  for (let y = y0 + 20; y < y1 - 4; y += 24) { // deck-edge lights
    if (y < -8 || y > H + 8) continue;
    const on = ((t >> 4) + (y >> 3)) & 1;
    drawGlow(c, cx - 24, y, 5, '#ffb040', on ? 0.55 : 0.2); drawGlow(c, cx + 24, y, 5, '#ffb040', on ? 0.2 : 0.55);
    c.fillStyle = '#ffd890'; c.fillRect(cx - 25, y, 1, 1); c.fillRect(cx + 24, y, 1, 1);
  }
  const iy = y0 + CT_ISL[0], bx = cx - 30; // island: mast with a turning radar bar, beacon
  const ra = Math.cos(t * 0.08) * 4; c.fillStyle = '#16181e'; c.fillRect(bx + 2, iy + 33, 3, 1); // mast crossbar, turning radar bar
  c.fillStyle = '#eef0f6'; c.fillRect(Math.round(bx + 3.5 - Math.abs(ra)), iy + 32, Math.max(1, Math.round(Math.abs(ra) * 2)), 1);
  c.fillStyle = (t >> 4) & 1 ? '#d82800' : '#fcd800'; c.fillRect(bx + 3, iy + 30, 1, 1);
  drawGlow(c, bx + 3, iy + 30, 6, (t >> 4) & 1 ? '#ff3020' : '#ffd040', 0.5);
  const ey = y1 - ELEV; // centre elevator the jet rises on (dark while it is still down)
  c.fillStyle = '#16181e'; c.fillRect(cx - 10, ey - 10, 20, 20);
  c.fillStyle = elevP < 1 ? '#3a3d46' : '#6e7280'; c.fillRect(cx - 9, ey - 9, 18, 18);
  c.fillStyle = '#fcd800'; for (const [a, b] of [[-9, -9], [6, -9], [-9, 8], [6, 8]]) c.fillRect(cx + a, ey + b, 3, 1);
  for (const [a, b] of [[-9, -9], [8, -9], [-9, 6], [8, 6]]) c.fillRect(cx + a, ey + b, 1, 3);
}
// side profile, screen space; xs = stern screen x. o.wireCol(w) lets the landing colour the cables.
function drawCarrierSide(c, xs, o = {}) {
  const xb = xs + CARR_LEN, t = G.t, env = o.env || 0, X = Math.round(xs), WL = SH - 12;
  const F = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
  if (env === 2) { // orbital station: stern thrusters
    const fl = 8 + ((t >> 1) & 3) * 3; drawGlow(c, xs - 6, DECK_Y + 14, 20, '#5aa0ff', 0.6);
    c.fillStyle = '#9cd0ff'; c.fillRect(X - fl, DECK_Y + 11, fl, 3); c.fillRect(X - fl, DECK_Y + 19, fl, 3);
    c.fillStyle = '#fcfcfc'; c.fillRect(X - (fl >> 1), DECK_Y + 12, fl >> 1, 1); c.fillRect(X - (fl >> 1), DECK_Y + 20, fl >> 1, 1);
  }
  // hull: undercut transom at the stern, raked flared bow under the flight-deck overhang; grey bands, boot-topping, red below
  for (let y = DECK_Y + 3; y < SH; y++) {
    const k = y - DECK_Y - 3, l = Math.round(xs + 3 + k * 0.35), r = Math.round(xb + 6 - k * 1.1);
    const col = env !== 2 && y >= WL ? (y >= SH - 5 ? '#5c0c10' : '#8c1c10') : env !== 2 && y >= WL - 2 ? '#1c1e24'
      : k < 2 ? '#24272f' : k < 11 ? '#6a6f7c' : k < 22 ? '#5b606d' : '#4d525f';
    F(col, l, y, r - l, 1);
    if (k >= 2 && y < WL - 2 && (k === 11 || k === 22) && ((y + (l >> 1)) & 1) === 0) F(k === 11 ? '#6a6f7c' : '#5b606d', l, y, r - l, 1); // dithered band edge
    if (k === 2) F('#7c818e', l + 1, y, r - l - 2, 1);
  }
  for (let x = xs + 30; x < xb - 60; x += 46) { F('#1c1e26', x, DECK_Y + 6, 16, 6); F('#3a3d48', x, DECK_Y + 6, 16, 1); F('#2c2f38', x + 2, DECK_Y + 8, 3, 3); } // hangar openings
  for (let x = xs + 16; x < xb - 40; x += 7) F('#30333c', x, DECK_Y + 16, 1, 1); // portholes
  for (const [dx, w] of [[8, 14], [96, 10], [210, 18], [280, 12]]) { F('#24272f', xs + dx, DECK_Y + 3, w, 5); F('#4c505c', xs + dx + 1, DECK_Y + 3, w - 2, 3); } // sponsons under the deck edge
  text(c, '07', Math.round(xb - 64), DECK_Y + 13, '#eef0f6', 2);
  // flight deck edge, catwalk rail, antennas
  F('#5a5e6a', xs - 4, DECK_Y, CARR_LEN + 14, 3); F('#c8ccd8', xs - 4, DECK_Y, CARR_LEN + 14, 1); F('#24272f', xs - 4, DECK_Y + 2, CARR_LEN + 14, 1);
  for (let x = xs + 2; x < xb + 6; x += 5) F('#3a3d48', x, DECK_Y + 3, 1, 1);
  c.globalAlpha = 0.3; F('#000820', xs + 4, DECK_Y + 4, CARR_LEN - 6, 2); c.globalAlpha = 1; // shadow under the deck edge
  for (const dx of [60, 176, 250]) pline(c, xs + dx, DECK_Y + 2, xs + dx - 4, DECK_Y - 9, '#8c909c');
  for (let x = xs + 20; x < xb - 10; x += 60) drawGlow(c, x, DECK_Y - 1, 4, '#ffb040', ((t >> 4) + (x >> 5)) & 1 ? 0.5 : 0.15); // deck lights
  // island: base block, bridge tier with windows, funnel, lattice mast with turning radar and beacon
  const ix = Math.round(xs + 112), D = DECK_Y;
  F('#24272f', ix, D - 16, 34, 16); F('#a4a8b4', ix + 1, D - 15, 32, 15); F('#c4c8d2', ix + 1, D - 15, 32, 1); F('#80848f', ix + 1, D - 8, 32, 1);
  for (let x = ix + 4; x < ix + 30; x += 6) F('#4a4e5a', x, D - 12, 2, 2);                        // hatches / scuttles
  F('#24272f', ix + 6, D - 28, 24, 13); F('#b8bcc8', ix + 7, D - 27, 22, 12); F('#dce0ea', ix + 7, D - 27, 22, 1);
  F('#1c2c4c', ix + 8, D - 24, 20, 3); for (let x = ix + 9; x < ix + 27; x += 3) F('#5c8cc8', x, D - 24, 1, 1); // bridge windows
  F('#3c4a6a', ix + 20, D - 20, 6, 4); F('#24272f', ix + 20, D - 20, 6, 1);                          // phased-array panel
  F('#24272f', ix + 11, D - 36, 12, 9); F('#8a8e9a', ix + 12, D - 35, 10, 8); F('#16181e', ix + 12, D - 36, 10, 2); // funnel
  pline(c, ix + 17, D - 36, ix + 17, D - 52, '#6c707c'); pline(c, ix + 15, D - 40, ix + 17, D - 50, '#6c707c'); pline(c, ix + 19, D - 40, ix + 17, D - 50, '#6c707c');
  F('#9ca0ac', ix + 12, D - 46, 11, 1); F('#9ca0ac', ix + 14, D - 42, 7, 1);                         // yardarms
  const ra = Math.abs(Math.cos(t * 0.1) * 6); F('#eef0f6', ix + 17 - ra, D - 49, Math.max(1, Math.round(ra * 2)), 1);
  F((t >> 4) & 1 ? '#d82800' : '#fcd800', ix + 16, D - 54, 3, 2);
  drawGlow(c, ix + 17, D - 53, 9, (t >> 4) & 1 ? '#ff3020' : '#ffd040', 0.6);
  for (const w of WIRES) { // arresting-wire sheaves
    const x = Math.round(xs + w); F('#202020', x - 1, D - 2, 3, 2);
    F(o.wireCol ? o.wireCol(w) : '#fcd800', x, D - 1, 1, 1);
  }
  if (o.elevP !== undefined && o.elevP < 1) F('#000', xs + ELEV - 9, D, 18, 3);
  if (env !== 0) return;
  c.fillStyle = '#fcfcfc'; // bow wave + stern wake
  for (let k = 0; k < 8; k++) c.fillRect(Math.round(xs - 6 - k * 8 - ((t >> 2) % 8)), WL + (k % 2) * 3, 5 - (k >> 2), 1);
  const bw = Math.round(xb + 6 - (WL - D - 3) * 1.1);
  c.fillRect(bw - 6, WL - 1, 10, 1); c.fillRect(bw + 2 + ((t >> 3) & 1), WL + 1, 5, 1); c.fillRect(bw + 6, WL + 3, 3, 1);
}
function carrierSternX() { return SW - (H - 10 + G.carrier.off); } // side view, screen x of the stern
function drawCarrier(c, front) {
  const L = G.launch, elevP = L && L.st === 'elev' ? Math.min(1, L.t / 90) : 1;
  if (!SIDE) { if (!front) drawCarrierTop(c, G.carrier.off, elevP); return; }
  const xs = carrierSternX();
  if (!front) drawCarrierSide(c, xs, { elevP, env: STAGES[G.stage].bg });
  else if (elevP < 1) { // hull in front of the elevator shaft hides the rising plane
    c.fillStyle = '#404040'; c.fillRect(Math.round(xs + ELEV - 12), DECK_Y + 3, 24, 16);
    c.fillStyle = '#202020'; c.fillRect(Math.round(xs + ELEV - 12), DECK_Y + 3, 24, 2);
  }
}

// ---- takeoff: elevator -> hold FIRE to accelerate -> UP to lift off -------------------
function deckX() { return SIDE ? DECK_Y - 5 : W / 2; }
function setupLaunch() {
  G.phase = 'launch'; G.phaseT = 0; G.carrier = { off: 0 };
  G.launch = { st: 'elev', t: 0, spd: 0, d: ELEV, msg: '', msgT: 0 };
  Object.assign(P, { x: deckX() + (SIDE ? 12 : 0), y: H - 10 - ELEV, entering: false, inv: 0, bank: 0 });
}
function updateLaunch() {
  const L = G.launch; L.t++; if (L.msgT > 0) L.msgT--;
  // touch: keep the finger down to accelerate, then drag it ~12px up from where it started to rotate (down to brake)
  const drag = touch.active ? touch.ly - touch.sy : 0;
  const gas = btn('fire') || touch.active, brake = btn('down') || touch.dy > 5 || drag > 12, up = hit('up') || touch.dy < -5 || drag < -12;
  switch (L.st) {
    case 'elev': {
      const p = Math.min(1, L.t / 90);
      P.x = deckX() + (SIDE ? (1 - p) * 12 : 0); P.y = H - 10 - ELEV;
      G.carrier.off = 0; L.d = ELEV;
      if (L.t === 1) AU.sfx('elev');
      if (L.t >= 100) { L.st = 'roll'; L.t = 0; }
      break;
    }
    case 'roll':
      P.x = deckX();
      if (brake) L.spd = Math.max(0, L.spd - 0.12);                  // wheel brakes (aircraft cannot reverse)
      else if (gas) L.spd = Math.min(LAUNCH_MAX_V, L.spd + LAUNCH_ACC);
      else L.spd = Math.max(0, L.spd - 0.03);
      L.d += L.spd;
      G.carrier.off = Math.max(0, L.d - CAM_D); P.y = H - 10 - L.d + G.carrier.off; // camera follows the plane down the long deck
      if (gas && L.t % 6 === 0) AU.sfx('engine');
      if (up) {
        if (L.spd >= TAKEOFF_V) { L.st = 'lift'; L.t = 0; AU.sfx('power'); }
        else { L.msg = 'TOO SLOW!'; L.msgT = 50; AU.sfx('deny'); }
      }
      if (L.st === 'roll' && L.d > CARR_LEN + 6) { L.st = 'ditch'; L.t = 0; L.msg = 'NO LIFT-OFF!'; L.msgT = 130; L.fall = 0; AU.sfx('deny'); }
      break;
    case 'ditch': { // ran off the bow below flying speed: the jet drops nose-first into the sea, then a fresh one comes up
      if (!L.hide) {
        L.spd = Math.max(0.6, L.spd * 0.985); L.d += L.spd;
        G.carrier.off = Math.max(0, L.d - CAM_D); P.y = H - 10 - L.d + G.carrier.off;
        L.fall = Math.min(1, L.fall + 0.022 + L.t * 0.0006);
        if (SIDE) P.x = deckX() + (SH - 10 - deckX()) * L.fall * L.fall;
        if (L.fall >= 1) { L.hide = true; L.t = 0; AU.sfx('splash'); G.shake = 10; L.msg = 'DITCHED IN THE SEA'; L.msgT = 110; }
      } else if (L.t > 110) { L.st = 'elev'; L.t = 0; L.spd = 0; L.d = ELEV; L.hide = false; L.fall = 0; G.carrier.off = 0; P.x = deckX() + (SIDE ? 12 : 0); }
      break;
    }
    case 'lift':
      G.carrier.off += 2.5 + L.t * 0.08;
      P.y += (H - 80 - P.y) * 0.015;
      if (SIDE) P.x += (W * 0.5 - P.x) * 0.05;
      if (L.t >= 90) {
        G.phase = 'fight'; G.phaseT = 0; P.inv = 60; G.launch = null;
        }
      break;
  }
}
// visual parameters of the player during takeoff (top: scale/altitude, side: pitch)
function playerLook() {
  const L = G.phase === 'launch' ? G.launch : null;
  if (!L) return { s: 1, dim: 0, pitch: 0, alt: 1 };
  if (L.st === 'elev') { const p = Math.min(1, L.t / 90); return { s: 0.55 + 0.2 * p, dim: 1 - p, pitch: 0, alt: 0, gear: 1 }; }
  if (L.st === 'roll') return { s: 0.75, dim: 0, pitch: 0, alt: 0, gear: 1 };
  if (L.st === 'ditch') { const f = L.fall || 0; return { s: 0.75 - 0.3 * f, dim: 0.5 * f, pitch: 0.55 * f, alt: 0, gear: 1, hide: L.hide, sink: f, splashT: L.hide ? L.t : -1 }; }
  const p = Math.min(1, L.t / 60);
  return { s: 0.75 + 0.25 * p, dim: 0, pitch: -0.3 * Math.sin(Math.min(1, L.t / 60) * Math.PI), alt: p, gear: Math.max(0, 1 - L.t / 30) }; // gear folds up just after liftoff
}

// ---- player ------------------------------------------------------------------
function playerSafe() { return P.dead || P.inv > 0 || G.bombT > 0 || G.phase === 'clear' || G.phase === 'launch'; }

function playerHit(dmg = 20) {
  if (playerSafe()) return;
  if (P.shield > 0) {
    P.shield--; P.inv = 90; AU.sfx('shield'); G.fx.push({ k: 'ring', x: P.x, y: P.y, t: 0, dur: 12 });
    G.eb = G.eb.filter(b => Math.hypot(b.x - P.x, b.y - P.y) > 40);
    return;
  }
  if (!damageShip(dmg)) { // survives: shaken, damaged, briefly invulnerable
    P.inv = 40; G.shake = 10; AU.sfx('hit'); spark(P.x, P.y); boom(P.x, P.y, 6, false);
    return;
  }
  boom(P.x, P.y, 20, false); AU.sfx('die'); G.shake = 20;
  P.dead = true; P.respawn = 120; G.noMiss = false;
  P.power = Math.max(1, P.power - 1); P.missile = Math.max(0, P.missile - 1); P.speed = Math.max(0, P.speed - 1);
  if (G.lives <= 0) G.goPending = true; else G.lives--;
  G.bombs = Math.max(G.bombs, START_BOMBS);
}

// Side view: the nose pitches with the cockpit horizon tilt (see drawPlayer), so shots leave along the nose.
// aimAng() = nose angle in sim terms (0 = straight ahead, + = toward +x); noseVec turns a (lateral, forward) offset into a sim offset.
function noseTilt() { return SIDE && G.phase !== 'launch' ? -CK.pitch * 0.031 : 0; } // side view: nose angle on screen (+ = clockwise = nose down), follows the cockpit pitch
function aimAng() { return noseTilt(); }
function noseVec(a, u, v) { return [u * Math.cos(a) + v * Math.sin(a), u * Math.sin(a) - v * Math.cos(a)]; }
function fireWeapons(held) {
  if (P.fireCd > 0) P.fireCd--;
  if (P.mCd > 0) P.mCd--;
  if (!held) return;
  if (P.fireCd <= 0) {
    if (P.weapon === 'V') {
      P.fireCd = 6 + Math.round(P.zones.gun * 4);
      const aim = aimAng();
      for (const [ox, a] of VULCAN[P.power]) {
        const r = a * Math.PI / 180, [px, py] = noseVec(aim, ox, 12), [vx, vy] = noseVec(aim, Math.sin(r) * 7, Math.cos(r) * 7);
        G.pb.push({ kind: 'v', x: P.x + px, y: P.y + py, vx, vy, dmg: 1 });
      }
      AU.sfx('shot');
    } else {
      P.fireCd = 4 + Math.round(P.zones.gun * 4);
      const aim = aimAng(), [px, py] = noseVec(aim, 0, 16), [vx, vy] = noseVec(aim, 0, 10);
      G.pb.push({ kind: 'l', x: P.x + px, y: P.y + py, vx, vy, dmg: 0.9 + P.power * 0.45, w: [0, 3, 5, 7, 9, 12][P.power] });
      AU.sfx('laser');
    }
  }
  if (P.missile > 0 && P.mCd <= 0) {
    P.mCd = 36 - P.missile * 6;
    const n = P.missile >= 3 ? 2 : 1;
    const aim = aimAng();
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
      const [px, py] = noseVec(aim, s * (10 + k * 5), -2 - k * 4), [vx, vy] = noseVec(aim, s * 1.5, 1);
      G.pb.push({ kind: 'm', x: P.x + px, y: P.y + py, vx, vy, dmg: 2.5, t: 0 });
    }
    AU.sfx('missile');
  }
}

function updatePlayer() {
  if (P.dead) {
    if (--P.respawn <= 0) {
      if (G.goPending) { G.goPending = false; G.state = 'gameover'; G.continueT = 600; AU.stop(); return; }
      Object.assign(P, { dead: false, x: W / 2, y: H + 20, entering: true, inv: 180 }); repairShip();
    }
    return;
  }
  if (P.inv > 0) P.inv--;
  if (G.phase === 'launch') { touch.dx = 0; touch.dy = 0; return; }
  if (G.phase === 'clear' && G.phaseT > 180) { P.y -= 3 + (G.phaseT - 180) * 0.1; P.bank = 0; }
  else if (P.entering) { P.y -= 2; if (P.y <= H - 50) P.entering = false; }
  else {
    const m = simInput();
    const sp = (1.6 + 0.35 * P.speed) * (1 - 0.3 * P.zones.eng), n = m.dx && m.dy ? 0.7071 : 1;
    P.x += (P.zones.lw - P.zones.rw) * 0.35; // a damaged wing drags the ship sideways
    P.x += m.dx * sp * n + m.tdx * TOUCH_GAIN; P.y += m.dy * sp * n + m.tdy * TOUCH_GAIN;
    P.bank = Math.sign(m.dx + m.tdx * 0.5);
    let xmin = 12, xmax = W - 12;
    if (SIDE) { // keep clear of the cave/station floor and ceiling
      const wx = BG.scroll + SW - P.y;
      xmin = Math.max(xmin, BG.ceilH(wx) + 8); xmax = Math.min(xmax, W - BG.floorH(wx) - 8);
    }
    P.x = Math.max(xmin, Math.min(xmax, P.x)); P.y = Math.max(18, Math.min(H - 14, P.y));
  }
  touch.dx = 0; touch.dy = 0;
  const canAct = !P.entering && G.phase !== 'clear' && G.phase !== 'intro';
  fireWeapons(canAct && (btn('fire') || touch.active));

  if ((hit('bomb') || touch.bomb) && canAct && G.bombs > 0 && G.bombT <= 0) {
    G.bombs--; G.bombT = 110; G.flash = 12; G.shake = 25; AU.sfx('bomb');
    G.fx.push({ k: 'ring', x: P.x, y: P.y, t: 0, dur: 40 });
  }
  if (G.bombT > 0) {
    G.bombT--;
    if (G.bombT > 30) G.eb.length = 0;
    if (G.bombT % 3 === 0 && G.bombT > 40) boom(rnd(W), rnd(H - 40), rnd(10, 18), G.bombT % 12 === 0);
    if (G.bombT % 8 === 0 && G.bombT > 30) {
      for (const e of G.enemies) if (e.y > -8) hurtEnemy(e, 4);
      if (G.boss && !G.boss.enter) for (const p of G.boss.parts) damagePart(G.boss, p, 3);
    }
  }
}

// ---- bullets & collision ---------------------------------------------------------
function nearestTarget(b) {
  let best = null, bd = 1e9;
  for (const e of G.enemies) {
    if (e.dead || e.y < 0) continue;
    const d = (e.x - b.x) ** 2 + (e.y - b.y) ** 2; if (d < bd) { bd = d; best = e; }
  }
  if (G.boss && !G.boss.dying) for (const p of G.boss.parts) if (partVulnerable(G.boss, p)) {
    const x = G.boss.x + p.dx, y = G.boss.y + p.dy, d = (x - b.x) ** 2 + (y - b.y) ** 2;
    if (d < bd) { bd = d; best = { x, y }; }
  }
  return best;
}
function updateBullets() {
  for (const b of G.pb) {
    if (b.kind === 'm') {
      b.t++;
      if (b.t > 8) {
        const tg = nearestTarget(b);
        let cur = Math.atan2(b.vy, b.vx);
        if (tg) {
          let da = Math.atan2(tg.y - b.y, tg.x - b.x) - cur;
          while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          cur += Math.max(-0.15, Math.min(0.15, da));
        } else cur += (-Math.PI / 2 - cur) * 0.1;
        const sp = Math.min(6, Math.hypot(b.vx, b.vy) + 0.25);
        b.vx = Math.cos(cur) * sp; b.vy = Math.sin(cur) * sp;
      }
      if ((b.t & 1) === 0) G.fx.push({ k: 'deb', x: b.x, y: b.y + 3, vx: 0, vy: 0.3, t: 0, dur: 8, col: '#7c7c7c' });
      if (b.t > 150) b.dead = true;
    }
    b.x += b.vx; b.y += b.vy;
    if (b.y < -16 || b.y > H + 16 || b.x < -16 || b.x > W + 16) b.dead = true;
  }
  for (const b of G.eb) { b.x += b.vx; b.y += b.vy; if (b.y < -10 || b.y > H + 10 || b.x < -10 || b.x > W + 10) b.dead = true; }
}
function collide() {
  for (const b of G.pb) {
    if (b.dead) continue;
    const bw = b.kind === 'l' ? b.w / 2 : 1.5, bh = b.kind === 'l' ? 7 : 3;
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (Math.abs(b.x - e.x) < e.hw + bw && Math.abs(b.y - e.y) < e.hh + bh) {
        hurtEnemy(e, b.dmg); b.dead = true; spark(b.x, b.y - 3);
        if ((G.t & 3) === 0) AU.sfx('hit');
        break;
      }
    }
    if (!b.dead && hitBoss(b, bw)) b.dead = true;
  }
  if (!playerSafe()) {
    for (const b of G.eb) {
      const dx = b.x - P.x, dy = b.y - P.y;
      if (dx * dx + dy * dy < (b.r + PLAYER_HIT_R) ** 2) { b.dead = true; playerHit(); break; }
    }
  }
  if (!playerSafe()) {
    for (const e of G.enemies) if (!e.ground && !e.dead && Math.abs(e.x - P.x) < e.hw * 0.7 + 2 && Math.abs(e.y - P.y) < e.hh * 0.7 + 2) { hurtEnemy(e, 10); playerHit(40); break; }
  }
  G.pb = G.pb.filter(b => !b.dead);
  G.eb = G.eb.filter(b => !b.dead);
}

// ---- play state ---------------------------------------------------------------------
function runScript() {
  const sc = SCRIPTS[G.stage];
  while (G.si < sc.length && sc[G.si][0] * 60 <= G.stageT) {
    const ev = sc[G.si++];
    if (ev[1] === 'boss') { G.phase = 'warning'; G.phaseT = 0; AU.stop(); }
    else WAVES[ev[1]](ev[2], ev[3]);
  }
}
function updatePlay() {
  G.phaseT++; BG.update(); if (G.fadeIn > 0) G.fadeIn--;
  if (G.shake > 0) G.shake--; if (G.flash > 0) G.flash--;
  if (G.carrier && G.phase !== 'launch') { G.carrier.off += 4; if (G.carrier.off > 420) G.carrier = null; }
  switch (G.phase) {
    case 'launch': updateLaunch(); break;
    case 'intro': if (G.phaseT >= 150) { G.phase = 'fight'; G.phaseT = 0; } break;
    case 'fight': G.stageT++; runScript(); break;
    case 'warning':
      if (G.phaseT % 40 === 1 && G.phaseT < 160) AU.sfx('warn');
      if (G.phaseT >= 170) { G.boss = makeBoss(G.stage); G.phase = 'boss'; G.phaseT = 0; AU.play(bossSong()); }
      break;
    case 'bossdead':
      if (G.phaseT >= 180) {
        G.phase = 'clear'; G.phaseT = 0; G.eb.length = 0;
        G.clearBonus = (G.stage + 1) * 10000 + (G.noMiss ? 20000 : 0);
        addScore(G.clearBonus); AU.sfx('clear');
      }
      break;
    case 'clear':
      if (G.phaseT >= 330 || (G.phaseT > 120 && (hit('fire') || touch.tap))) { startLanding(); return; }
      break;
  }
  for (const d of G.delayed) if (--d.t <= 0) { d.fn(); d.done = true; }
  G.delayed = G.delayed.filter(d => !d.done);
  updatePlayer(); if (G.state !== 'play') return;
  updateEnemies(); updateBoss(); updateBullets(); updateItems(); updateFx(); collide();
}
function endStage() {
  saveHi();
  if (G.stage < STAGES.length - 1) {
    G.state = 'shop'; G.sel = 0; G.phaseT = 0;
    G.shopMsg = ['WELCOME BACK, PILOT!', 'FINE GOODS, FAIR PRICES.', 'CREDITS TALK. BUY SOMETHING!'][G.stage % 3];
    AU.play('shop');
  } else { G.state = 'ending'; G.phaseT = 0; AU.play('shop'); }
}

// ---- carrier landing mission (always shown in side view) --------------------------------
// Screen-space mini game: throttle back (LEFT) to a safe speed, glide down (UP/DOWN pitch)
// and touch down before the last arresting wire. Too fast and the wire snaps.
const GEAR_V = 3.8; // landing: gear comes down once airspeed drops below this (~190 KT)
const LH = 240; // landing / refuelling scenes are laid out on a fixed 240-high stage
const LAND = { safeLo: 2.4, safeHi: 3.4, stall: 2.3, hardVy: 1.9, shipV: 1.0, planeX: 70, tries: 1 }; // tries = attempts per mission (1 = no retry after a crash; set 3 to restore the old 3 tries)
// U-turn: hold the slow key (LEFT while flying right, RIGHT while flying left) below stall speed for UT_HOLD frames;
// the plane then banks through a half circle over UT_T frames and flies back the other way. Passing the carrier
// (wave-off / bolter) is no longer a failure: just turn around and make another pass.
const UT_HOLD = 30, UT_T = 84, UT_V = 2.6, UT_ZD = 110;
// The turn is a flat half circle seen from the side: it swings out ahead (x), then back, while coming toward the camera (zd = depth, drawn as
// a larger sprite sitting lower on screen) and heading through head-on at the apex. The camera stays put during the turn (L.ux), so the
// plane really traces a big U on screen; afterwards the extra depth fades out as it flies away.
function uTurnStart(L) { L.turn = { t: 0, from: L.dir, px0: L.px }; L.v = UT_V; L.hold = 0; AU.sfx('elev'); }
// one frame of the turn: heading swings 180 degrees, speed along the old heading is v*cos(theta); returns true on the last frame
function uTurnStep(L, minY) {
  const T = L.turn; T.t++;
  const th = Math.min(1, T.t / UT_T) * Math.PI;
  L.px += T.from * L.v * Math.cos(th);
  L.ux = L.px - T.px0; L.zd = UT_ZD * (1 - Math.cos(th)) / 2;
  L.vy += (-0.05 - L.vy) * 0.15; L.py = Math.max(minY, L.py + L.vy);
  if (th >= Math.PI / 2) L.dir = -T.from;
  return T.t >= UT_T;
}
function uTurnEnd(L) { L.turn = null; L.hold = 0; L.v = UT_V; }
// per-frame upkeep: screen side of the plane, depth/offset settling after a turn, vapour trail
function uTurnFx(L) {
  L.sx += (((L.turn ? L.turn.from : L.dir) > 0 ? LAND.planeX : SW - LAND.planeX) - L.sx) * 0.06; // the plane drifts to the trailing side so the view ahead is open
  if (!L.turn) { L.zd *= 0.97; L.ux *= 0.9; }
  if (L.turn && L.t % 2 === 0) { // vapour puff off the tail, anchored in the world so the U shows up as a curved trail
    const hd = L.turn.from > 0 ? Math.min(1, L.turn.t / UT_T) * Math.PI : Math.PI - Math.min(1, L.turn.t / UT_T) * Math.PI;
    L.trail.push({ x: L.px - Math.cos(hd) * 11 * (1 + L.zd / 220), y: L.py + 3 + L.zd * 0.12, a: 0, s: 3 + L.zd / 60 });
  }
  for (const p of L.trail) p.a++;
  if (L.trail.length && L.trail[0].a >= 60) L.trail = L.trail.filter(p => p.a < 60);
}
const UT_FIELDS = { dir: 1, sx: LAND.planeX, turn: null, hold: 0, waved: false, ux: 0, zd: 0 };
function startLanding() {
  G.state = 'landing'; G.phaseT = 0; // works in both views: portrait draws the scene bottom-aligned (see sceneBegin)
  G.eb.length = 0; G.pb.length = 0; G.enemies.length = 0; G.items.length = 0; G.fx.length = 0; G.delayed.length = 0;
  G.carrier = null; G.shake = 0; G.flash = 0; BG.flat = true;
  G.land = { fails: 0, bonus: 0 };
  if (STAGES[G.stage].land === 'tanker') { G.land.kind = 'refuel'; resetRefuel(); G.land.msg = 'RENDEZVOUS WITH TANKER'; G.land.msgT = 150; }
  else { resetApproach(); G.land.msg = 'RETURN TO CARRIER'; G.land.msgT = 150; }
  AU.play('shop');
}
// Landing / refuel scenes are laid out for a 240-high screen. On a taller (portrait) screen the scene is drawn
// bottom-aligned, the sky is extended upward with drifting clouds, and the HUD stays at the top of the screen.
let sceneSH = 0;
function sceneBegin(c, camX) {
  const off = SH - LH; sceneSH = SH; if (off <= 0) return;
  const env = STAGES[G.stage].bg; // the extra band above the scene matches the stage: sky / dark cavern / open space
  c.fillStyle = env === 0 ? SKY[0][1] : env === 1 ? '#2c0034' : '#02020e'; c.fillRect(0, 0, SW, off + 1);
  if (env === 2) { c.fillStyle = '#7c88b8'; for (let k = 0; k < 18; k++) c.fillRect((k * 53 + 17) % SW, (k * 37 + 11) % Math.max(8, off), 1, 1); }
  c.fillStyle = '#5c8cf8';
  for (let k = 0; env === 0 && k < 7; k++) { // sparse clouds in the extra sky
    const w = 26 + (k * 13) % 22, x = (((k * 83 - camX * (0.12 + (k % 3) * 0.05)) % (SW + 60)) + SW + 60) % (SW + 60) - 30, y = 14 + ((k * 47) % Math.max(20, off - 24));
    c.fillRect(Math.round(x), y, w, 4); c.fillRect(Math.round(x) + 6, y - 3, w - 14, 3);
  }
  c.save(); c.translate(0, off); SH = LH;
}
function sceneEnd(c) { if (sceneSH - LH > 0) { c.restore(); SH = sceneSH; } }
function resetApproach() {
  Object.assign(G.land, { st: 'approach', t: 0, px: 0, py: 60, v: 5, vy: 0.3, cx: 1000, wire: 0, tdVy: 0, hide: false, snapT: 0, gear: 0, trail: [] }, UT_FIELDS);
}
function landFail(msg, crash) {
  const L = G.land;
  L.st = crash ? 'crash' : 'goaround'; L.t = 0; L.msg = msg; L.msgT = 110;
  if (crash) { L.hide = true; boom(L.sx, L.py, 18, false); AU.sfx(L.py > DECK_Y ? 'splash' : 'die'); G.shake = 16; }
  else AU.sfx('deny');
}
function landRetry() {
  const L = G.land; L.fails++;
  if (L.fails >= LAND.tries) { L.st = 'abort'; L.t = 0; L.msg = 'LANDING ABORTED'; L.msgT = 999; L.bonus = 0; return; }
  resetApproach(); L.msg = 'TRY AGAIN  (' + (LAND.tries - L.fails) + ' LEFT)'; L.msgT = 100;
}
function landHook(L) { return L.px - 10 - L.cx; } // tail hook, measured from the stern
function updateLanding() {
  BG.t++; BG.updateSide(); // keeps stars / spores / clouds of the backdrop moving
  if (G.land.kind === 'refuel') { updateRefuel(); return; }
  const L = G.land; L.t++; G.phaseT++; if (L.msgT > 0 && L.msgT < 999) L.msgT--;
  if (G.shake > 0) G.shake--;
  const kx = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0) + Math.sign(Math.round(touch.dx)),
    ky = (btn('down') ? 1 : 0) - (btn('up') ? 1 : 0) + Math.max(-1, Math.min(1, touch.dy * 0.4));
  touch.dx = 0; touch.dy = 0;
  L.cx += LAND.shipV;
  uTurnFx(L);
  const gearWant = (!L.turn && (L.v < GEAR_V || L.st !== 'approach')) ? 1 : 0, gp = L.gear; // gear tucked away through the turn
  L.gear = gearWant ? Math.min(1, L.gear + 0.04) : Math.max(0, L.gear - 0.04);
  if (gp === 0 && L.gear > 0) { AU.sfx('elev'); L.msg = 'LANDING GEAR DOWN'; L.msgT = 60; }
  switch (L.st) {
    case 'approach': {
      const dir = L.dir;
      if (L.turn) {
        const done = uTurnStep(L, 16);
        if (L.py + 5 >= LH - 12) landFail('SPLASH!', true);
        else if (done) { uTurnEnd(L); L.msg = L.dir > 0 ? 'HEADING EAST - BACK TO THE STERN' : 'HEADING WEST'; L.msgT = 70; }
        break;
      }
      const fwd = kx * dir; // + = throttle up, - = throttle back
      if (fwd < 0) L.v = Math.max(1.2, L.v - 0.035); else if (fwd > 0) L.v = Math.min(5.5, L.v + 0.035);
      if (fwd < 0 && L.v <= LAND.stall) L.hold++; else if (fwd > 0) L.hold = 0; else L.hold = Math.max(0, L.hold - 1);
      const stall = L.hold > 0 ? 0 : Math.max(0, LAND.stall - L.v) * 2.5; // holding for the turn: the plane is kept level
      L.vy += (0.35 + Math.max(-1, Math.min(1, ky)) * 0.9 + stall - L.vy) * 0.12;
      L.px += L.v * dir; L.py = Math.max(16, L.py + L.vy);
      if (L.hold >= UT_HOLD) { uTurnStart(L); L.msg = 'U-TURN!'; L.msgT = 60; break; }
      const hook = landHook(L), bottom = L.py + 5;
      if (dir > 0) {
        if (L.px < L.cx) L.waved = false;
        if (bottom >= DECK_Y && hook >= -2 && L.px - 8 <= L.cx + CARR_LEN) { // touchdown on the deck
          L.py = DECK_Y - 5; L.tdVy = L.vy;
          if (L.vy > LAND.hardVy) { landFail('HARD LANDING!', true); break; }
          const w = WIRES.find(x => x >= hook - 2);
          if (w === undefined) { L.st = 'bolter'; L.t = 0; L.msg = 'BOLTER! MISSED THE WIRES'; L.msgT = 110; AU.sfx('deny'); break; }
          L.wire = w; L.st = 'roll'; L.t = 0; AU.sfx('hit');
        } else if (bottom > DECK_Y + 2 && L.px + 8 >= L.cx && hook < -2) landFail('RAMP STRIKE!', true);
        else if (bottom >= LH - 12) landFail('SPLASH!', true);
        else if (L.px - 12 > L.cx + CARR_LEN && !L.waved) { L.waved = true; L.msg = 'WAVE OFF!  HOLD LEFT TO TURN'; L.msgT = 140; AU.sfx('deny'); } // no penalty: turn around and come back
      } else {
        const over = L.px + 8 > L.cx && L.px - 8 < L.cx + CARR_LEN;
        if (bottom >= LH - 12) landFail('SPLASH!', true);
        else if (over && bottom >= DECK_Y) landFail('WRONG WAY!', true); // the wires only catch a plane coming in from the stern
      }
      break;
    }
    case 'roll': // hook rolling toward the wire it will catch
      L.px += L.v;
      if (landHook(L) >= L.wire) {
        if (L.v > LAND.safeHi) { L.st = 'snap'; L.t = 0; L.msg = 'WIRE SNAPPED!'; L.msgT = 120; AU.sfx('snap'); G.shake = 8; }
        else { L.st = 'trap'; L.t = 0; AU.sfx('trap'); }
      }
      break;
    case 'trap':
      L.v += (LAND.shipV - L.v) * 0.03; L.px += L.v; // 0.03 = 4x the original stopping distance (0.12), ~63px from the wire
      if (L.t === 140) {
        const perfect = L.tdVy < 1.0 && L.v >= 0 && Math.abs(L.vAtWire - 2.9) <= 0.25;
        L.bonus = Math.max(5000, 20000 - L.fails * 5000) + (perfect ? 10000 : 0);
        addScore(L.bonus); AU.sfx('clear');
        L.msg = perfect ? 'PERFECT TRAP!' : 'SAFE LANDING!'; L.msgT = 999; L.st = 'done'; L.t = 0;
      }
      break;
    case 'snap':
      L.px += L.v; L.v *= 0.997;
      if (L.px - 8 > L.cx + CARR_LEN) { L.vy = Math.min(4, L.vy + 0.15); L.py += L.vy; } else { L.vy = 0; L.py = DECK_Y - 5; }
      if (L.py + 5 >= LH - 12) landFail('SPLASH!', true);
      break;
    case 'bolter':
      L.px += L.v; L.vy = -0.9; L.py += L.vy;
      if (L.t >= 90) { L.st = 'approach'; L.t = 0; L.vy = 0; L.waved = true; L.msg = 'GO AROUND  HOLD LEFT TO TURN'; L.msgT = 140; } // free flight: no try is lost
      break;
    case 'goaround':
      L.px += L.v; L.vy += (-0.8 - L.vy) * 0.1; L.py = Math.max(16, L.py + L.vy);
      if (L.t >= 90) landRetry();
      break;
    case 'crash': if (L.t >= 110) landRetry(); break;
    case 'done': L.px += LAND.shipV; /* parked on the deck: keep pace with the moving ship */ if (L.t >= 200 || (L.t > 60 && (hit('fire') || hit('start') || touch.tap))) finishLanding(); break;
    case 'abort': if (L.t >= 150 || (L.t > 60 && (hit('fire') || hit('start') || touch.tap))) finishLanding(); break;
  }
  if (L.st === 'roll' || L.st === 'trap') { if (L.vAtWire === undefined || L.st === 'roll') L.vAtWire = L.v; }
  updateFx();
}
// ---- aerial refuelling mission (after stages 3 and 4; side view) -----------------------------
// A transport tanker trails a hose with a drogue (nozzle).  Match its speed (LEFT/RIGHT), line the
// nose probe up with the nozzle (UP/DOWN) and plug in.  Too fast = drogue hit; drifting out of the
// window while connected = disconnect.  Hold the connection until the tanks are full.
const REF = { tv: 2.6, tolV: 0.5, winX: 16, winY: 12, tries: 1, // tries: attempts per mission (1 = no retry; 3 = old behaviour)
  probe: 17, hoseX: -50, hoseY: 8, hoseL: 74 };
function resetRefuel() {
  Object.assign(G.land, { st: 'approach', t: 0, px: 0, py: 120, v: 5, vy: 0, tx: 520, ty: 64, tv: REF.tv,
    fuel: 0, rx: 0, hide: false, sloppy: false, whip: 0, gear: 0, plug: 0, trail: [] }, UT_FIELDS);
}
function drogueAt(L) { // resting nozzle position (world x, y)
  return { x: L.tx + REF.hoseX - REF.hoseL + Math.sin(L.t * 0.045) * 2.5,
           y: L.ty + REF.hoseY + 7 + Math.sin(L.t * 0.07) * 3 + Math.sin(L.t * 0.031) * 2 };
}
function refFail(msg) {
  const L = G.land; L.st = 'miss'; L.t = 0; L.msg = msg; L.msgT = 100; L.whip = 1; AU.sfx('deny');
}
function refRetry() {
  const L = G.land; L.fails++;
  if (L.fails >= REF.tries) { L.st = 'abort'; L.t = 0; L.msg = 'REFUELING ABORTED'; L.msgT = 999; L.bonus = 0; return; }
  resetRefuel(); L.msg = 'TRY AGAIN  (' + (REF.tries - L.fails) + ' LEFT)'; L.msgT = 100;
}
function updateRefuel() {
  const L = G.land; L.t++; G.phaseT++; if (L.msgT > 0 && L.msgT < 999) L.msgT--;
  const kx = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0) + Math.sign(Math.round(touch.dx)),
    ky = (btn('down') ? 1 : 0) - (btn('up') ? 1 : 0) + Math.max(-1, Math.min(1, touch.dy * 0.4));
  touch.dx = 0; touch.dy = 0;
  L.ty = 64 + Math.sin(L.t * 0.02) * 1.5; L.tx += L.tv; L.whip *= 0.96;
  const flying = L.st === 'approach' || L.st === 'plug';
  uTurnFx(L);
  if (flying) {
    if (L.turn) { // U-turn (not while plugged in): the plane swings round and re-approaches the tanker
      const done = uTurnStep(L, 24);
      if (L.py + 5 >= LH - 12) { L.hide = true; boom(L.sx + L.ux, L.py, 18, false); AU.sfx('splash'); G.shake = 16; L.st = 'crash'; L.t = 0; L.msg = 'SPLASH!'; L.msgT = 110; }
      else if (done) { uTurnEnd(L); L.msg = L.dir > 0 ? 'HEADING EAST - BACK TO THE TANKER' : 'HEADING WEST'; L.msgT = 70; }
    } else {
      const dir = L.dir, fwd = kx * dir; // + = throttle up, - = throttle back
      if (fwd < 0) L.v = Math.max(1.2, L.v - 0.035); else if (fwd > 0) L.v = Math.min(5.5, L.v + 0.035);
      if (L.st === 'approach' && fwd < 0 && L.v <= 1.8) L.hold++; else if (fwd > 0 || L.st !== 'approach') L.hold = 0; else L.hold = Math.max(0, L.hold - 1);
      const stall = L.hold > 0 ? 0 : Math.max(0, 1.8 - L.v) * 2.5; // holding for the turn: the plane is kept level
      L.vy += (Math.max(-1, Math.min(1, ky)) * 1.3 + stall - L.vy) * 0.15;
      L.px += L.v * dir; L.py = Math.max(24, L.py + L.vy);
      if (L.py + 5 >= LH - 12) { L.hide = true; boom(L.sx + L.ux, L.py, 18, false); AU.sfx('splash'); G.shake = 16; L.st = 'crash'; L.t = 0; L.msg = 'SPLASH!'; L.msgT = 110; }
      else if (L.hold >= UT_HOLD) { uTurnStart(L); L.msg = 'U-TURN!'; L.msgT = 60; }
    }
  }
  const d = drogueAt(L), tipX = L.px + REF.probe, tipY = L.py - 2;
  switch (L.st) {
    case 'approach':
      if (L.dir > 0 && !L.turn) {
        if (tipX < d.x - 3) L.waved = false;
        else {
          if (Math.abs(tipY - d.y) <= 6) {
            if (Math.abs(L.v - L.tv) <= REF.tolV) { L.st = 'plug'; L.t = 0; L.rx = 0; AU.sfx('trap'); L.msg = 'CONNECTED! HOLD POSITION'; L.msgT = 90; }
            else refFail('TOO FAST!  DROGUE HIT');
          } else if (tipX > d.x + 6 && !L.waved) { L.waved = true; L.msg = 'MISSED THE NOZZLE  HOLD LEFT TO TURN'; L.msgT = 140; AU.sfx('deny'); } // no penalty: turn around and come back
        }
      }
      break;
    case 'plug': {
      L.rx += L.v - L.tv; L.v += (L.tv - L.v) * 0.02; // the hose drags the plane toward tanker speed
      const ry = tipY - d.y;
      if (Math.abs(L.rx) > 10 || Math.abs(ry) > 8) L.sloppy = true;
      L.fuel += (Math.abs(L.rx) < 7 && Math.abs(ry) < 5) ? 0.7 : 0.4;
      if (L.t % 12 === 0) AU.sfx('elev');
      if (Math.abs(L.rx) > REF.winX || Math.abs(ry) > REF.winY) refFail('DISCONNECTED!');
      else if (L.fuel >= 100) {
        L.fuel = 100; L.st = 'done'; L.t = 0;
        L.bonus = Math.max(5000, 20000 - L.fails * 5000) + (!L.sloppy && L.fails === 0 ? 10000 : 0);
        addScore(L.bonus); AU.sfx('clear');
        G.bombs = Math.min(MAX_BOMBS, Math.max(G.bombs, START_BOMBS) + 1);
        L.msg = (!L.sloppy && L.fails === 0) ? 'PERFECT REFUEL!' : 'TANKS FULL!'; L.msgT = 999;
      }
      break;
    }
    case 'miss': // peel away and drop back from the tanker
      L.px += L.v; L.v += (L.tv - 0.9 - L.v) * 0.05; L.vy += (1.2 - L.vy) * 0.08; L.py = Math.max(24, L.py + L.vy);
      if (L.t >= 90) refRetry();
      break;
    case 'crash': if (L.t >= 110) refRetry(); break;
    case 'done':
      L.px += L.v; L.v += (L.tv - L.v) * 0.02; L.tv += 0.015; L.py += Math.sin(L.t * 0.05) * 0.1;
      if (L.t >= 220 || (L.t > 60 && (hit('fire') || hit('start') || touch.tap))) finishLanding();
      break;
    case 'abort': if (L.t >= 150 || (L.t > 60 && (hit('fire') || hit('start') || touch.tap))) finishLanding(); break;
  }
  updateFx();
}
function drawTanker(c, x, y) {
  c.save(); c.translate(Math.round(x), Math.round(y));
  const R = (rx, ry, w, h, col) => { c.fillStyle = col; c.fillRect(rx, ry, w, h); };
  for (let r = 0; r < 22; r++) R(-66, -28 + r, Math.round(r * 0.64) + 8, 1, r < 3 ? '#d82800' : '#b0b8c4'); // tail fin
  R(-62, -24, 18, 1, '#e8e8f0'); R(-64, -26, 20, 2, '#7c8490'); // T-tail stabiliser
  R(-66, -6, 10, 7, '#9ca4b0'); R(-56, -6, 108, 11, '#9ca4b0'); R(52, -4, 4, 8, '#9ca4b0'); R(56, -2, 3, 5, '#8c94a0');
  R(-56, -6, 108, 2, '#d0d8e4'); R(-56, 3, 108, 2, '#6c7480'); R(-66, 0, 10, 1, '#6c7480');
  R(-40, -1, 76, 1, '#d82800'); // cargo-liner stripe
  R(-60, 1, 14, 4, '#4c5460'); R(-60, 1, 14, 1, '#303840'); // rear cargo ramp
  R(-8, 5, 24, 3, '#7c8490'); // landing-gear fairing
  R(-54, 5, 10, 3, '#404858'); R(-52, 8, 4, 1, '#202028'); // hose reel pod
  R(46, -5, 6, 2, '#3cbcfc'); R(45, -5, 1, 3, '#202028'); // cockpit
  for (let k = 0; k < 7; k++) R(-30 + k * 9, -3, 2, 1, '#3c4048'); // windows
  pcircle(c, 28, -1, 3, '#2850c8'); pcircle(c, 28, -1, 1, '#fcfcfc');
  R(-14, -10, 40, 3, '#7c8490'); R(-14, -10, 40, 1, '#b4bcc8'); // high wing seen edge-on
  for (const [ex, ey] of [[-6, -1], [16, -4]]) { // two of the four turboprops
    R(ex, ey, 13, 5, '#5c6470'); R(ex, ey, 13, 1, '#8c94a0'); R(ex + 13, ey + 1, 2, 3, '#303840');
    c.globalAlpha = (G.t & 1) ? 0.55 : 0.3; R(ex + 15, ey - 6, 1, 17, '#e8e8e8'); c.globalAlpha = 1;
  }
  if (((G.t >> 4) & 1) === 0) { R(-63, -29, 2, 2, '#d82800'); drawGlow(c, -62, -28, 8, '#ff3020', 0.8); } // beacon
  for (const [ex, ey] of [[-6, -1], [16, -4]]) for (let i = 1; i <= 26; i++) { // engine contrails
    c.globalAlpha = 0.34 * (1 - i / 26); c.fillStyle = '#fff'; c.fillRect(ex - 1 - i * 2, ey + 2 + Math.round(Math.sin(i * 0.5 + G.t * 0.1) * 0.8), 2, 1);
  }
  c.globalAlpha = 1;
  c.restore();
}
// Landing and refuelling happen in the stage's own backdrop: sea + sky, bio-hive cavern or orbital station.
// The player jet with the U-turn animation, shared by the carrier landing and the refuelling scene.
// Heading h: 0 = flying right (profile), PI/2 = head-on, PI = flying left. Frames every 22.5 degrees from SPR.playerT, the profile
// sprite (flipped) at both ends. The plane banks into the turn, grows as it swings toward the camera and leaves a vapour trail.
// o: { pitch (nose angle when flying straight), hook (tail hook), probe (refuelling probe), gear }
function drawTurnJet(c, L, o) {
  const camX = L.px - L.sx - L.ux;
  const T = L.turn, th = T ? Math.min(1, T.t / UT_T) * Math.PI : 0, sn = Math.sin(th);
  const h = T ? (T.from > 0 ? th : Math.PI - th) : (L.dir > 0 ? 0 : Math.PI);
  const fi = Math.round(h / (Math.PI / 8)), prof = fi <= 0 || fi >= 8; // 0..8
  const zs = 1 + L.zd / 220, px = Math.round(L.sx + L.ux), py = Math.round(L.py) - 1 + Math.round(L.zd * 0.12);
  c.save(); c.translate(px, py); c.scale(zs, zs);
  if (T) c.rotate(-0.5 * sn * T.from); // bank into the turn (right turn when flying east, left when flying west)
  else if (o.pitch) c.rotate((L.dir > 0 ? 1 : -1) * o.pitch);
  if (prof) {
    c.scale(fi >= 8 ? -1 : 1, 1);
    if (o.hook) pline(c, -9, 3, -12, 7, '#fcd800'); // tail hook down
    drawPlayerSide(c, { dim: 0, gear: o.gear || 0 });
    if (o.probe) { c.fillStyle = '#bcbcbc'; c.fillRect(9, -1, 9, 1); c.fillStyle = '#fcfcfc'; c.fillRect(16, -1, 2, 1); } // refuelling probe
  } else drawSpr(c, SPR.playerT[fi - 1], 0, 0);
  c.restore();
  if (L.trail.length) { // vapour trail: world-anchored puffs that fade
    for (const p of L.trail) { c.globalAlpha = Math.max(0, 0.55 * (1 - p.a / 60)); c.fillStyle = '#fcfcfc'; const r = Math.max(1, Math.round(p.s * (1 - p.a / 90))); c.fillRect(Math.round(p.x - camX) - (r >> 1), Math.round(p.y) - (r >> 1), r, r); }
    c.globalAlpha = 1;
  }
  if (!T && L.hold > 0 && L.st === 'approach') { // turn-in progress while the slow key is held
    const bw = 30, bx = Math.round(L.sx - bw / 2), by = Math.round(L.py) + 12;
    c.fillStyle = '#000'; c.fillRect(bx - 1, by - 1, bw + 2, 4); c.fillStyle = '#404040'; c.fillRect(bx, by, bw, 2);
    c.fillStyle = '#fcd800'; c.fillRect(bx, by, Math.round(bw * Math.min(1, L.hold / UT_HOLD)), 2);
    text(c, 'U-TURN', Math.round(L.sx), by + 5, '#fcd800', 1, 'center');
  }
}
function drawLandBackdrop(c, camX) {
  if (STAGES[G.stage].bg === 0) drawSkySea(c, camX, G.t); else BG.drawSide(c, camX);
  if (STAGES[G.stage].tint) { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = STAGES[G.stage].tint; c.fillRect(0, 0, SW, SH); c.restore(); }
}
function drawRefuel(c) {
  const L = G.land, camX = L.px - L.sx - L.ux, cx = SW / 2;
  sceneBegin(c, camX);
  drawLandBackdrop(c, camX);
  const sx = L.tx - camX, d = drogueAt(L);
  let dx = d.x - camX, dy = d.y;
  const ax = sx + REF.hoseX, ay = L.ty + REF.hoseY;
  if (L.st === 'plug') { dx = L.px + REF.probe - camX + 3; dy = L.py - 2; }
  else if (L.st === 'done') { const k = Math.min(1, L.t / 40); dx = (L.px + REF.probe + 3 - camX) * (1 - k) + (ax - 4) * k; dy = (L.py - 2) * (1 - k) + (ay + 4) * k; }
  else if (L.st === 'miss' && L.whip > 0.05) dy += Math.sin(L.t * 0.7) * 8 * L.whip;
  if (sx > -90 && sx < SW + 100) {
    drawTanker(c, sx, L.ty);
    const taut = L.st === 'plug' ? 1.5 : 5 + Math.sin(G.t * 0.1) * 1.2;
    let px0 = ax, py0 = ay;
    for (let i = 1; i <= 14; i++) {
      const f = i / 14, hx = ax + (dx - ax) * f, hy = ay + (dy - ay) * f + Math.sin(Math.PI * f) * taut;
      pline(c, Math.round(px0), Math.round(py0), Math.round(hx), Math.round(hy), '#202028'); px0 = hx; py0 = hy;
    }
    // drogue: orange cone opening toward the plane, with the coupling at its centre
    const X = Math.round(dx), Y = Math.round(dy);
    for (let i = 0; i < 7; i++) { const h = 9 - i; c.fillStyle = i === 0 ? '#fcfcfc' : (i & 1 ? '#fc7c20' : '#d85010'); c.fillRect(X - 3 + i, Y - (h >> 1), 1, h); }
    c.fillStyle = '#303840'; c.fillRect(X - 4, Y - 1, 3, 2);
    if (L.st === 'plug' && blink(8)) { c.fillStyle = '#58d854'; c.fillRect(X - 5, Y - 1, 1, 2); drawGlow(c, X - 4, Y, 9, '#58d854', 0.7); }
  }
  if (STAGES[G.stage].bg === 0) { c.fillStyle = '#fcfcfc'; for (let k = 0; k < 12; k++) { const x = ((k * 31 - camX * 1.2) % SW + SW) % SW; c.fillRect(x | 0, SH - 6 + (k % 3) * 2, 6, 1); } } // surf (sea only)
  if (!L.hide) drawTurnJet(c, L, { probe: true, pitch: L.st === 'plug' ? 0 : Math.max(-0.3, Math.min(0.35, L.vy * 0.15)) });
  drawFx(c);
  sceneEnd(c);
  // ---- HUD ----
  drawScoreLine(c);
  const rel = L.v - L.tv, ok = Math.abs(rel) <= REF.tolV, ry = (L.py - 2) - d.y;
  text(c, 'REL SPEED', 6, 16, '#bcbcbc');
  textS(c, (rel >= 0 ? '+' : '-') + Math.abs(Math.round(rel * KT)) + ' KT', 66, 16, ok ? '#58d854' : '#fc9838');
  drawGauge(c, 6, 26, 110, rel, -1.5, 3, -REF.tolV, REF.tolV);
  text(c, 'TANKER ' + Math.round(L.tv * KT) + ' KT', 6, 34, '#58d854');
  text(c, 'FUEL', SW - 110, 16, '#bcbcbc');
  c.fillStyle = '#000'; c.fillRect(SW - 81, 16, 76, 6); c.fillStyle = '#404040'; c.fillRect(SW - 80, 17, 74, 4);
  c.fillStyle = L.fuel >= 100 ? '#58d854' : '#fcd800'; c.fillRect(SW - 80, 17, Math.round(74 * L.fuel / 100), 4);
  if (L.st === 'approach' && L.dir < 0) text(c, 'HEADING WEST', SW - 110, 28, '#bcbcbc');
  else if (L.st === 'approach') {
    const dist = Math.max(0, Math.round(d.x - (L.px + REF.probe)));
    text(c, 'DIST ' + dist + 'M', SW - 110, 28, '#bcbcbc');
    const alt = Math.round(-ry);
    text(c, Math.abs(alt) <= 5 ? 'ALT ALIGNED' : alt > 0 ? 'ALT CLIMB' : 'ALT DESCEND', SW - 110, 38, Math.abs(alt) <= 5 ? '#58d854' : '#fcd800');
    if (L.v < 1.8 && blink(6)) textS(c, 'STALL!', cx, 56, '#fc9838', 2, 'center');
  } else if (L.st === 'plug') {
    const good = Math.abs(L.rx) < 7 && Math.abs(ry) < 5;
    text(c, good ? 'FUELING' : 'DRIFTING!', SW - 110, 28, good ? '#58d854' : '#d82800');
    if (!good) { text(c, (L.rx > 0 ? 'EASE OFF ' : 'SPEED UP ') + (ry > 0 ? 'CLIMB' : ry < -5 ? 'DESCEND' : ''), SW - 110, 38, '#fcd800'); }
  }
  const rSlow = L.dir > 0 ? 'LEFT' : 'RIGHT', rFast = L.dir > 0 ? 'RIGHT' : 'LEFT';
  textS(c, G.touchUI ? 'DRAG L/R: SPEED   U/D: ALTITUDE' : rSlow + ': SLOW ' + rFast + ': FAST UP/DN: ALT', cx, SH - 9, '#fcfcfc', 1, 'center');
  if (L.st === 'approach' && !L.turn) text(c, 'HOLD ' + rSlow + ' AT LOW SPEED: U-TURN', cx, SH - 19, '#7c7c7c', 1, 'center');
  for (let i = 0; i < REF.tries - L.fails; i++) blitTL(c, SPR.life, SW - 10 - i * 9, 48);
  if (L.msgT > 0) {
    const big = L.st === 'done' || L.st === 'crash' || L.st === 'abort';
    textS(c, L.msg, cx, 150, L.st === 'done' ? FIRE_GRAD : (L.st === 'approach' || L.st === 'plug' ? '#fcfcfc' : '#d82800'), big && L.msg.length <= 15 ? 2 : 1, 'center');
    if (L.msg === 'RENDEZVOUS WITH TANKER') textS(c, 'MATCH SPEED, PLUG PROBE IN NOZZLE', cx, 166, '#3cbcfc', 1, 'center');
  }
  if (L.st === 'done') {
    textS(c, 'REFUEL BONUS ' + pad(L.bonus, 6), cx, 176, '#fcfcfc', 1, 'center');
    textS(c, 'BOMB +1', cx, 188, '#fcd800', 1, 'center');
    if (L.t > 60 && blink(15)) textS(c, 'PRESS FIRE', cx, 202, '#3cbcfc', 1, 'center');
  } else if (L.st === 'abort') textS(c, 'NO REFUEL BONUS', cx, 176, '#7c7c7c', 1, 'center');
}
function finishLanding() {
  BG.flat = false; G.land = null; G.fx.length = 0; repairShip();
  if (SIDE !== VIEW_PREF) setView(VIEW_PREF);
  endStage();
}

// ---- shop ----------------------------------------------------------------------------
const SHOP = [
  { name: 'REPAIR', cost: 200, desc: 'RESTORE HULL AND SYSTEMS', can: () => P.hp < 100 || ZONES.some(k => P.zones[k] > 0), buy: () => repairShip() },
  { name: 'POWER UP', cost: 300, desc: 'MAIN WEAPON LEVEL +1', can: () => P.power < 5, buy: () => P.power++ },
  { name: 'VULCAN', cost: 100, desc: 'WIDE SPREAD SHOT', can: () => P.weapon !== 'V', buy: () => { P.weapon = 'V'; } },
  { name: 'LASER', cost: 100, desc: 'FOCUSED HIGH DAMAGE BEAM', can: () => P.weapon !== 'L', buy: () => { P.weapon = 'L'; } },
  { name: 'HOMING MISSILE', cost: 400, desc: 'MISSILE LEVEL +1', can: () => P.missile < 3, buy: () => P.missile++ },
  { name: 'SPEED UP', cost: 200, desc: 'SHIP SPEED +1', can: () => P.speed < 3, buy: () => P.speed++ },
  { name: 'SHIELD', cost: 400, desc: 'ABSORBS ONE HIT', can: () => P.shield < 2, buy: () => P.shield++ },
  { name: 'BOMB', cost: 150, desc: 'SMART BOMB +1', can: () => G.bombs < MAX_BOMBS, buy: () => G.bombs++ },
  { name: 'EXTRA SHIP', cost: 1200, desc: 'ONE MORE LIFE', can: () => G.lives < 9, buy: () => G.lives++ },
  { name: 'LAUNCH!', cost: 0, desc: 'ON TO THE NEXT STAGE', exit: true }
];
const shopY = () => SIDE ? 92 : 112, shopRow = () => SIDE ? 11 : 14;
function shopBuy(i) {
  const it = SHOP[i];
  if (it.exit) { AU.sfx('start'); startStage(G.stage + 1); return; }
  if (!it.can()) { G.shopMsg = 'YOU ALREADY HAVE THE MAX!'; AU.sfx('deny'); return; }
  if (G.credits < it.cost) { G.shopMsg = 'NOT ENOUGH CREDITS, PAL.'; AU.sfx('deny'); return; }
  G.credits -= it.cost; it.buy(); G.shopMsg = 'THANK YOU! ANYTHING ELSE?'; AU.sfx('buy');
}
function moveStars(sp) {
  for (const s of G.stars) {
    if (SIDE) { s.x -= sp[s.l]; if (s.x < 0) { s.x = SW; s.y = Math.random() * SH; } }
    else { s.y += sp[s.l]; if (s.y > SH) { s.y = 0; s.x = Math.random() * SW; } }
  }
}
function updateShop() {
  G.phaseT++;
  moveStars([0.2, 0.5, 1]);
  if (G.phaseT < 20) return;
  const n = SHOP.length;
  if (hit('up')) { G.sel = (G.sel + n - 1) % n; AU.sfx('select'); }
  if (hit('down')) { G.sel = (G.sel + 1) % n; AU.sfx('select'); }
  if (hit('fire') || hit('start')) shopBuy(G.sel);
  else if (hit('bomb')) shopBuy(n - 1);
  else if (touch.tap) {
    const i = Math.floor((touch.tapY - shopY() + 3) / shopRow());
    if (i >= 0 && i < n) { G.sel = i; shopBuy(i); }
  }
}

// ---- other states ------------------------------------------------------------------
function viewBtnHit() { return touch.tap && touch.tapX > SW - VIEW_BTN.w - 4 && touch.tapY < VIEW_BTN.h + 6; }
function updateTitle() {
  moveStars([0.3, 0.7, 1.5]);
  if (viewBtnHit()) { toggleView(); return; }
  for (let k = 1; k <= STAGES.length; k++) if (pressed['Digit' + k] || pressed['Numpad' + k]) { startGame(k - 1); return; } // 1..5: start at that stage
  if (hit('start') || touch.tap) startGame(0);
}
function updateGameOver() {
  G.continueT--;
  if (G.continueT < 570 && (hit('start') || touch.tap)) {
    Object.assign(G, { state: 'play', lives: 2, bombs: START_BOMBS, continues: G.continues + 1, score: 0, nextExt: 100000 });
    Object.assign(P, { dead: false, x: W / 2, y: H + 20, entering: true, inv: 180 }); repairShip();
    AU.play(G.boss ? bossSong() : STAGES[G.stage].song);
    return;
  }
  if (G.continueT <= 0) { saveHi(); G.state = 'title'; AU.play('title'); }
}
function updateEnding() {
  G.phaseT++;
  moveStars([0.3, 0.7, 1.5]);
  if (G.phaseT > 240 && (hit('start') || touch.tap)) { G.loop++; AU.sfx('start'); startStage(0); }
}

function update() {
  G.t++;
  if (hit('mute')) AU.toggleMute();
  if (hit('full')) toggleFull();
  if (hit('view') && G.state !== 'landing') toggleView();
  switch (G.state) {
    case 'title': updateTitle(); break;
    case 'play':
      if (hit('pause')) { G.state = 'pause'; break; }
      if (keys.Digit9 && G.phase === 'fight') { G.si = SCRIPTS[G.stage].length - 1; G.stageT = SCRIPTS[G.stage][G.si][0] * 60; } // debug: warp to boss
      if (keys.Digit8 && G.phase === 'fight') { startLanding(); break; } // debug: jump to the landing mission
      updatePlay(); break;
    case 'landing': updateLanding(); break;
    case 'pause': if (hit('pause') || hit('start') || touch.tap) G.state = 'play'; break;
    case 'gameover': updateGameOver(); break;
    case 'shop': updateShop(); break;
    case 'ending': updateEnding(); break;
  }
  for (const k in pressed) delete pressed[k];
  touch.tap = false; touch.bomb = false;
  if (G.state !== 'play' && G.state !== 'landing') { touch.dx = 0; touch.dy = 0; }
}

// ---- rendering --------------------------------------------------------------------------
const pad = (n, l = 8) => String(n).padStart(l, '0');
const blink = (p = 16) => (G.t % (p * 2)) < p;
const FIRE_GRAD = r => ['#fcfcfc', '#fce4a0', '#fcd800', '#fc9838', '#d82800'][r];
const ICE_GRAD = r => ['#fcfcfc', '#b8f8f8', '#3cbcfc', '#0058f8', '#0000a8'][r];

function drawStars(c) { for (const s of G.stars) { c.fillStyle = ['#404040', '#7c7c7c', '#fcfcfc'][s.l]; c.fillRect(s.x | 0, s.y | 0, 1, 1); } }
function sprImg(c, s, kind) { blit(c, s, kind, 0, 0); }

// 3-tone afterburner: orange outer, yellow body, white core. horiz=true points it left.
function drawFlame(c, x, y, len, horiz) {
  drawGlow(c, horiz ? x - len / 2 - 2 : x + 1, horiz ? y + 1 : y + len / 2 + 1, 6 + len * 0.6, '#ff8a30', 0.45);
  const r = (a, b, w, h) => horiz ? c.fillRect(x - b - h, y + a, h, w) : c.fillRect(x + a, y + b, w, h);
  c.fillStyle = '#d82800'; r(-1, 0, 4, len + 2);
  c.fillStyle = '#fc9838'; r(-1, 0, 4, len);
  c.fillStyle = '#fcd800'; r(0, 0, 2, len - 1);
  c.fillStyle = '#fcfcfc'; r(0, 0, 2, Math.max(1, len >> 1));
}
// landing gear, side profile (g = 0 retracted .. 1 down); drawn in plane-local coords, nose to +x
function drawGearSide(c, g) {
  if (g <= 0) return;
  const len = 0.5 + 0.7 * g;                                                  // short legs: wheel bottoms end at y = 5 (the ground line under the hull)
  for (const gx of [-4, 7]) {
    c.fillStyle = '#7c7c7c'; c.fillRect(gx, 2.6, 1, len + 0.4);               // strut
    if (g > 0.35) { c.fillStyle = '#202020'; c.fillRect(gx - 1, 2.6 + len - 0.3, 3, 1.7); c.fillStyle = '#bcbcbc'; c.fillRect(gx, 2.6 + len, 1, 0.8); } // wheel
  }
}
// landing gear, top view: wheels swing out from under the fuselage
function drawGearTop(c, g) {
  if (g <= 0) return;
  c.globalAlpha = Math.min(1, g * 1.5);
  const ox = 3 + 4 * g;
  for (const sx of [-1, 1]) { c.fillStyle = '#202020'; c.fillRect(Math.round(sx * ox) - 1, 2, 3, 5); c.fillStyle = '#7c7c7c'; c.fillRect(Math.round(sx * ox), 3, 1, 3); }
  c.fillStyle = '#202020'; c.fillRect(-1, -8, 3, 4); c.fillStyle = '#7c7c7c'; c.fillRect(0, -7, 1, 2);
  c.globalAlpha = 1;
}
function drawPlayerSide(c, lk) {
  const fl = (G.t >> 1) & 1;
  drawGearSide(c, lk.gear || 0);
  drawFlame(c, -14, -2, 4 + fl * 2 + ((G.t >> 2) & 1), true);
  drawSpr(c, SPR.playerS, 0, 0);
  if (lk.dim > 0) { c.globalAlpha = lk.dim; sprImg(c, SPR.playerS, 'dark'); c.globalAlpha = 1; }
}
// takeoff failure: rings and spray where the jet went into the water
function drawSplash(c, t) {
  upright(c, P.x, P.y, () => {
    const a = Math.max(0, 1 - t / 100);
    c.globalAlpha = a;
    for (let k = 0; k < 3; k++) { const r = (t - k * 12) * 0.35; if (r > 1) { c.save(); c.scale(1, SIDE ? 0.3 : 1); pcircle(c, 0, 0, r, '#e8f4fc'); c.restore(); } }
    if (t < 50) for (let i = 0; i < 14; i++) { // spray thrown up and falling back
      const ang = i * 2.4, v = 0.6 + (i * 37 % 10) / 10, tt = t * 0.9;
      const x = Math.cos(ang) * v * tt * 0.5, y = SIDE ? -v * 3.4 * tt + 0.07 * tt * tt : Math.sin(ang) * v * tt * 0.5;
      if (!SIDE || y < 2) { c.fillStyle = i & 1 ? '#fcfcfc' : '#a8d8f8'; c.fillRect(Math.round(x), Math.round(y), 2, 2); }
    }
    if (t < 30) { c.globalAlpha = a * (1 - t / 30); c.fillStyle = '#fcfcfc'; c.beginPath(); c.ellipse(0, 0, 8 + t * 0.4, SIDE ? 3 : 8 + t * 0.4, 0, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  });
}
function drawPlayer(c) {
  if (P.dead || (P.inv > 0 && (G.t >> 2) & 1 && G.phase !== 'intro')) return;
  const lk = playerLook();
  if (lk.splashT >= 0) drawSplash(c, lk.splashT);
  if (lk.hide) return;
  upright(c, P.x, P.y, () => {
    if (SIDE) {
      c.save(); c.rotate(lk.pitch + noseTilt()); // side view: moving up/down = climb/dive, the nose follows the cockpit horizon pitch
      if (lk.turn) { const cs = Math.cos(lk.turn); c.scale(Math.abs(cs) < 0.12 ? 0.12 * (cs < 0 ? -1 : 1) : cs, 1); } // banking away: the profile squashes through edge-on and comes out facing back
      drawPlayerSide(c, lk); c.restore();
    }
    else {
      // roll angle eases towards the strafe direction (3D jet banks, sprites squash)
      const want = G.phase === 'launch' ? (lk.bankWant || 0) * 0.9 : (P.bank || 0) * 0.55;
      P.roll = (P.roll || 0) + (want - (P.roll || 0)) * 0.18;
      // ground shadow: while climbing off the deck in every mode; always in 16/32-bit
      const sh = lk.alt > 0 && lk.alt < 1 ? lk.alt : 0;
      const bankS = 1;
      if (sh > 0) {
        c.save(); c.globalAlpha = 0.4; c.translate(sh * 10, sh * 14); c.rotate(lk.turn || 0); c.scale(lk.s * bankS, lk.s);
        sprImg(c, SPR.player, 'dark');
        c.restore();
      }
      c.save(); c.rotate(lk.turn || 0); c.scale(lk.s, lk.s);
      const fl = (G.t >> 1) & 1;
      drawFlame(c, -2, 14, 4 + fl * 2 + ((G.t >> 2) & 1)); drawFlame(c, 0, 14, 4 + fl * 2 + ((G.t >> 3) & 1)); 
      const rr = G.phase === 'launch' ? 0 : -CK.roll; // aircraft roll (+ = right wing down): exactly what the cockpit horizon shows
      if (rr) c.scale(Math.cos(Math.min(1.2, Math.abs(rr) * 2.6)), 1); // banking: the planform narrows
      drawSpr(c, SPR.player, 0, 0);
      if (Math.abs(rr) > 0.02) { // the lowered wing falls into shade
        c.save(); c.beginPath(); c.rect(rr > 0 ? 0 : -24, -24, 24, 48); c.clip();
        c.globalAlpha = Math.min(0.4, Math.abs(rr) * 1.6); sprImg(c, SPR.player, 'dark'); c.restore();
      }
      drawGearTop(c, lk.gear || 0);
      if (lk.dim > 0) { c.globalAlpha = lk.dim; sprImg(c, SPR.player, 'dark'); c.globalAlpha = 1; }
      c.restore();
    }
    if (P.shield > 0) pring(c, 0, 0, 17, (G.t >> 2) & 1 ? '#3cbcfc' : '#00e8d8');
  });
}
function drawPB(c) {
  for (const b of G.pb) {
    const x0 = Math.round(b.x), y0 = Math.round(b.y), ang = Math.atan2(b.vx, -b.vy); // shots are drawn along their own heading
    drawGlow(c, x0, y0, b.kind === 'l' ? 11 : 7, b.kind === 'l' ? '#3c9cff' : b.kind === 'm' ? '#ff8a30' : '#ffd040', b.kind === 'l' ? 0.6 : 0.5);
    c.save(); c.translate(x0, y0); if (Math.abs(ang) > 0.01) c.rotate(ang); const x = 0, y = 0;
    if (b.kind === 'v') { c.fillStyle = '#fcd800'; c.fillRect(x - 1, y - 3, 2, 6); c.fillStyle = '#fcfcfc'; c.fillRect(x - 1, y - 3, 2, 2); }
    else if (b.kind === 'l') {
      c.fillStyle = '#0058f8'; c.fillRect(x - (b.w >> 1) - 1, y - 7, b.w + 2, 14);
      c.fillStyle = '#3cbcfc'; c.fillRect(x - (b.w >> 1), y - 7, b.w, 14);
      c.fillStyle = '#fcfcfc'; c.fillRect(x - Math.max(1, b.w >> 2), y - 7, Math.max(1, b.w >> 1), 14);
    } else { c.fillStyle = '#fcfcfc'; c.fillRect(x - 1, y - 2, 2, 5); c.fillStyle = (G.t & 1) ? '#fc9838' : '#d82800'; c.fillRect(x - 1, y + 3, 2, 2); }
    c.restore();
  }
}
function drawEB(c) {
  const f = (G.t >> 2) & 1;
  for (const b of G.eb) { drawGlow(c, b.x, b.y, b.big ? 10 : 7, '#ff3c70', 0.55); drawSpr(c, b.big ? (f ? SPR.ebBigA : SPR.ebBigB) : (f ? SPR.ebA : SPR.ebB), b.x, b.y); }
}
function drawGauge(c, x, y, w, v, lo, hi, zLo, zHi, zCol = '#58d854') {
  const X = q => x + Math.round((Math.max(lo, Math.min(hi, q)) - lo) / (hi - lo) * w);
  c.fillStyle = '#000'; c.fillRect(x - 1, y - 1, w + 2, 6);
  c.fillStyle = '#404040'; c.fillRect(x, y, w, 4);
  c.fillStyle = zCol; c.fillRect(X(zLo), y, X(zHi) - X(zLo), 4);
  c.fillStyle = '#fcfcfc'; c.fillRect(X(v) - 1, y - 2, 2, 8);
}

function drawScoreLine(c) {
  text(c, '1P', 4, 4, '#fc7460'); text(c, pad(G.score), 18, 4, '#fcfcfc');
  text(c, 'HI', SW - 92, 4, '#fcd800'); text(c, pad(Math.max(G.hi, G.score)), SW - 78, 4, '#fcfcfc');
}
function drawHUD(c) {
  drawScoreLine(c);
  for (let i = 0; i < Math.min(G.lives, 7); i++) blitTL(c, SPR.life, 4 + i * 9, SH - 10);
  for (let i = 0; i < G.bombs; i++) blitTL(c, SPR.bombI, 4 + i * 9, SH - 20);
  text(c, '$' + G.credits, SW - 4, SH - 9, '#fcd800', 1, 'right');
  const wcol = P.weapon === 'V' ? '#fc7460' : '#3cbcfc';
  text(c, (P.weapon === 'V' ? 'VUL' : 'LSR') + P.power + (P.missile ? ' M' + P.missile : '') + (P.shield ? ' S' + P.shield : ''), SW - 4, SH - 18, wcol, 1, 'right');
  if (G.boss && !G.boss.dying) {
    c.fillStyle = '#404040'; c.fillRect(30, 13, SW - 60, 4);
    c.fillStyle = blink(4) || bossHpFrac(G.boss) > 0.3 ? '#d82800' : '#fcd800'; c.fillRect(31, 14, Math.round((SW - 62) * bossHpFrac(G.boss)), 2);
  }
  if (G.touchUI && G.state === 'play' && G.phase !== 'launch') {
    const bb = bombBtn();
    pring(c, bb.x, bb.y, bb.r, G.bombs ? '#fcd800' : '#404040');
    text(c, 'BOMB', bb.x, bb.y - 2, G.bombs ? '#fcd800' : '#404040', 1, 'center');
  }
}

function drawFade(c) {
  let a = 0;
  const L = G.launch;
  if (G.fadeIn > 0) a = G.fadeIn / 30;
  if (a > 0) { c.globalAlpha = Math.min(1, a); c.fillStyle = '#000'; c.fillRect(0, 0, SW, SH); c.globalAlpha = 1; }
}
function drawWorld(c) {
  c.fillStyle = '#000'; c.fillRect(0, 0, SW, SH);
  if (SIDE) BG.drawSide(c); else BG.draw(c);
  if (STAGES[G.stage].tint) { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = STAGES[G.stage].tint; c.fillRect(0, 0, SW, SH); c.restore(); }
  inSim(c, () => { for (const e of G.enemies) if (e.ground) drawEnemy(c, e); });
  if (G.carrier) drawCarrier(c, false);
  if (G.phase !== 'launch') { if (SIDE) BG.drawOverSide(c); else BG.drawOver(c); }
  inSim(c, () => {
    if (G.boss) drawBoss(c, G.boss);
    for (const e of G.enemies) if (!e.ground) drawEnemy(c, e);
    for (const it of G.items) drawItem(c, it);
    drawPB(c); drawPlayer(c);
  });
  if (G.carrier) drawCarrier(c, true);
  inSim(c, () => { drawEB(c); drawFx(c); });
  if (G.flash > 0) { c.globalAlpha = Math.min(0.4, G.flash / 30); // soft flash: no full-screen white strobe
    c.fillStyle = G.flash & 2 ? '#fcfcfc' : '#fcd800'; c.fillRect(0, 0, SW, SH); c.globalAlpha = 1; }
}
function drawLaunchText(c) {
  const L = G.launch, cx = SW / 2, y0 = SIDE ? 40 : 22;
  textS(c, 'STAGE ' + (G.stage + 1), cx, y0, FIRE_GRAD, 2, 'center');
  textS(c, STAGES[G.stage].name, cx, y0 + 16, '#3cbcfc', 1, 'center');
  if (G.loop) textS(c, 'LOOP ' + (G.loop + 1), cx, y0 + 26, '#f878f8', 1, 'center');
  const y1 = y0 + 40;
  if (L.st === 'elev') textS(c, 'ELEVATOR UP...', cx, y1, '#fcfcfc', 1, 'center');
  else if (L.st === 'roll') {
    if (L.spd < TAKEOFF_V) textS(c, G.touchUI ? 'HOLD TOUCH TO ACCELERATE' : 'HOLD SPACE TO ACCELERATE', cx, y1, blink(12) ? '#fcfcfc' : '#bcbcbc', 1, 'center');
    else if (blink(6)) textS(c, G.touchUI ? 'DRAG FINGER UP TO TAKE OFF!' : 'PRESS UP TO TAKE OFF!', cx, y1, '#58d854', 1, 'center');
    const gw = 100, gx = cx - gw / 2, gy = y1 + 14;
    drawGauge(c, gx, gy, gw, L.spd, 0, LAUNCH_MAX_V, TAKEOFF_V, LAUNCH_MAX_V);
    textS(c, 'SPD ' + Math.round(L.spd * KT) + ' KT', cx, gy + 9, L.spd >= TAKEOFF_V ? '#58d854' : '#fcd800', 1, 'center');
    if (CARR_LEN - L.d < 110 && L.spd < TAKEOFF_V && blink(8)) textS(c, G.touchUI ? 'DECK ENDING! DRAG DOWN TO BRAKE' : 'DECK ENDING! HOLD DOWN TO BRAKE', cx, gy + 20, '#d82800', 1, 'center');
  }
  if (L.msgT > 0) textS(c, L.msg, cx, y1 + 40, '#d82800', L.msg.length > 10 ? 1 : 2, 'center');
}
function drawPhaseText(c) {
  const st = STAGES[G.stage], cx = SW / 2, cy = SH / 2;
  if (G.phase === 'launch' && G.launch) drawLaunchText(c);
  else if (G.phase === 'intro') {
    textS(c, 'STAGE ' + (G.stage + 1), cx, cy - 50, FIRE_GRAD, 3, 'center');
    textS(c, st.name, cx, cy - 20, '#3cbcfc', 2, 'center');
    if (G.loop) textS(c, 'LOOP ' + (G.loop + 1), cx, cy + 2, '#f878f8', 1, 'center');
    if (blink(8)) textS(c, 'GET READY!', cx, cy + 20, '#fcfcfc', 1, 'center');
  } else if (G.phase === 'warning') {
    if (blink(10)) {
      c.fillStyle = '#d82800'; c.fillRect(0, cy - 42, SW, 3); c.fillRect(0, cy - 2, SW, 3);
      textS(c, 'WARNING!', cx, cy - 32, '#d82800', 3, 'center');
    }
    textS(c, 'HUGE ENEMY APPROACHING', cx, cy + 8, '#fcd800', 1, 'center');
  } else if (G.phase === 'boss' && G.boss && G.boss.enter) {
    textS(c, G.boss.name, cx, cy - 20, '#fc7460', 1, 'center');
  } else if (G.phase === 'clear') {
    textS(c, 'STAGE CLEAR!', cx, cy - 60, ICE_GRAD, 2, 'center');
    if (G.phaseT > 30) textS(c, 'STAGE BONUS  ' + pad((G.stage + 1) * 10000, 6), cx, cy - 30, '#fcfcfc', 1, 'center');
    if (G.phaseT > 60) textS(c, 'NO MISS      ' + pad(G.noMiss ? 20000 : 0, 6), cx, cy - 18, G.noMiss ? '#58d854' : '#7c7c7c', 1, 'center');
    if (G.phaseT > 90) textS(c, 'CREDITS      $' + String(G.credits).padStart(5, ' '), cx, cy - 2, '#fcd800', 1, 'center');
    if (G.phaseT > 120) textS(c, STAGES[G.stage].land === 'tanker' ? 'NEXT: AERIAL REFUELING' : 'NEXT: RETURN TO CARRIER', cx, cy + 18, '#3cbcfc', 1, 'center');
  }
}

function drawLanding(c) {
  if (G.land.kind === 'refuel') { drawRefuel(c); return; }
  const L = G.land, camX = L.px - L.sx - L.ux, cx = SW / 2;
  sceneBegin(c, camX);
  drawLandBackdrop(c, camX);
  const xs = Math.round(L.cx - camX);
  if (xs < SW + 60 && xs + CARR_LEN > -80) {
    const wireCol = w => (L.st === 'snap' && w === L.wire) ? '#d82800' : ((L.st === 'trap' || L.st === 'done') && w === L.wire ? '#58d854' : '#fcd800');
    drawCarrierSide(c, xs, { wireCol, env: STAGES[G.stage].bg });
    const hx = Math.round(L.sx - 12), wx = xs + L.wire;
    if ((L.st === 'trap' || L.st === 'snap') && L.t < 34) { // sparks where the hook bites the wire
      const sx0 = L.st === 'snap' ? wx : hx, k = 1 - L.t / 34;
      drawGlow(c, sx0, DECK_Y - 2, 6 + 14 * k, '#ffd070', 0.85 * k);
      c.fillStyle = '#fff0a0'; for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = L.t * (0.5 + (i % 3) * 0.35); c.fillRect(Math.round(sx0 - Math.abs(Math.cos(a)) * r * 1.4), Math.round(DECK_Y - 2 - Math.sin(a) * r * 0.9 + L.t * L.t * 0.012), 1, 1); }
    }
    if (L.st === 'trap' || L.st === 'done') { // stretched cable from both sheaves to the hook
      pline(c, wx, DECK_Y - 1, hx, DECK_Y - 2, '#fcd800');
      pline(c, wx + 1, DECK_Y - 1, hx, DECK_Y - 2, '#ac7c00');
    } else if (L.st === 'snap' && L.t < 40) { // whipping broken ends
      const a = Math.sin(L.t * 0.8) * 6;
      pline(c, wx, DECK_Y - 1, wx - 10, DECK_Y - 4 + a, '#fcd800'); pline(c, wx, DECK_Y - 1, wx + 10, DECK_Y - 4 - a, '#fcd800');
    }
  }
  if (STAGES[G.stage].bg === 0) { c.fillStyle = '#fcfcfc'; for (let k = 0; k < 12; k++) { const x = ((k * 31 - camX * 1.2) % SW + SW) % SW; c.fillRect(x | 0, SH - 6 + (k % 3) * 2, 6, 1); } } // surf (sea only)
  if (!L.hide) {
    const onDeckNow = L.st === 'roll' || L.st === 'trap' || L.st === 'done' || (L.st === 'snap' && L.vy === 0);
    drawTurnJet(c, L, { hook: true, gear: L.gear, pitch: onDeckNow ? 0 : Math.max(-0.3, Math.min(0.35, (L.vy - 0.4) * 0.2)) });
  }
  drawFx(c);
  sceneEnd(c);
  // ---- landing HUD ----
  drawScoreLine(c);
  const fast = L.v > LAND.safeHi, slow = L.v < LAND.stall;
  text(c, 'SPEED', 6, 16, '#bcbcbc');
  textS(c, Math.round(L.v * KT) + ' KT', 42, 16, fast ? '#d82800' : slow ? '#fc9838' : '#58d854');
  drawGauge(c, 6, 26, 110, L.v, 1.2, 5.5, LAND.safeLo, LAND.safeHi);
  text(c, Math.round(LAND.safeLo * KT) + '-' + Math.round(LAND.safeHi * KT) + ' SAFE', 6, 34, '#58d854');
  text(c, L.gear >= 1 ? 'GEAR DOWN' : L.gear > 0 ? 'GEAR ...' : 'GEAR UP', 6, 42, L.gear >= 1 ? '#58d854' : '#fcd800');
  const sink = Math.max(0, L.vy);
  text(c, 'SINK', SW - 110, 16, '#bcbcbc');
  drawGauge(c, SW - 80, 17, 74, sink, 0, 3, 0, LAND.hardVy);
  if (L.st === 'approach' && L.dir < 0) text(c, 'HEADING WEST', SW - 110, 28, '#bcbcbc');
  if (L.st === 'approach') {
    const dist = (L.cx + 30) - (L.px - 7);
    if (dist > 0 && L.dir > 0) {
      text(c, 'DIST ' + Math.round(dist) + 'M', SW - 110, 28, '#bcbcbc');
      const err = (L.py + 5) - (DECK_Y - dist * 0.2);
      const [gs, gc] = err < -14 ? ['HIGH', '#fcd800'] : err > 14 ? ['LOW', '#d82800'] : ['ON GLIDE', '#58d854'];
      text(c, 'GLIDE ' + gs, SW - 110, 38, gc);
    }
    if (slow && blink(6)) textS(c, 'STALL!', cx, 56, '#fc9838', 2, 'center');
    else if (fast && L.cx - L.px < 500 && blink(10)) textS(c, 'TOO FAST - SLOW DOWN!', cx, 58, '#d82800', 1, 'center');
  }
  const slowK = L.dir > 0 ? 'LEFT' : 'RIGHT', fastK = L.dir > 0 ? 'RIGHT' : 'LEFT';
  textS(c, G.touchUI ? 'DRAG L/R: SPEED   U/D: PITCH' : slowK + ': SLOW  ' + fastK + ': FAST  UP/DOWN: PITCH', cx, SH - 9, '#fcfcfc', 1, 'center');
  if (L.st === 'approach' && !L.turn) text(c, 'HOLD ' + slowK + ' AT LOW SPEED: U-TURN', cx, SH - 19, '#7c7c7c', 1, 'center');
  for (let i = 0; i < LAND.tries - L.fails; i++) blitTL(c, SPR.life, SW - 10 - i * 9, 48);
  if (L.msgT > 0) {
    const big = L.st === 'done' || L.st === 'crash' || L.st === 'snap' || L.st === 'abort';
    textS(c, L.msg, cx, 84, L.st === 'done' ? FIRE_GRAD : (L.st === 'approach' ? '#fcfcfc' : '#d82800'), big && L.msg.length <= 13 ? 2 : 1, 'center');
    if (L.msg === 'RETURN TO CARRIER') textS(c, 'SLOW DOWN AND CATCH THE WIRE', cx, 100, '#3cbcfc', 1, 'center');
  }
  if (L.st === 'done') {
    textS(c, 'LANDING BONUS ' + pad(L.bonus, 6), cx, 108, '#fcfcfc', 1, 'center');
    if (L.t > 60 && blink(15)) textS(c, 'PRESS FIRE', cx, 122, '#3cbcfc', 1, 'center');
  } else if (L.st === 'abort') textS(c, 'NO LANDING BONUS', cx, 108, '#7c7c7c', 1, 'center');
}

function drawTitle(c) {
  c.fillStyle = '#000'; c.fillRect(0, 0, SW, SH);
  drawStars(c);
  const cx = SW / 2, s = SIDE;
  drawCopper(c, G.t, s ? 18 : 30, s ? 52 : 70);
  textS(c, 'THE', cx, s ? 20 : 38, FIRE_GRAD, 3, 'center');
  textS(c, 'RAVEN', cx, s ? 42 : 62, ICE_GRAD, 5, 'center');
  textS(c, (s ? '- HORIZONTAL SHOOTER -' : '- VERTICAL SHOOTER -'), cx, s ? 88 : 112, '#f878f8', 1, 'center');
  text(c, 'HI ' + pad(G.hi), s ? 4 : cx, 6, '#fcd800', 1, s ? 'left' : 'center');
  // view toggle button (tap or V)
  const bx = SW - VIEW_BTN.w - 2;
  c.fillStyle = '#0000a8'; c.fillRect(bx, 2, VIEW_BTN.w, VIEW_BTN.h);
  text(c, 'VIEW:' + (s ? 'SIDE' : 'TOP'), bx + VIEW_BTN.w / 2, 6, '#fcfcfc', 1, 'center');
  const bob = Math.sin(G.t * 0.05) * 4;
  if (s) { c.save(); c.translate(Math.round(cx), Math.round(112 + bob)); drawPlayerSide(c, { dim: 0 }); c.restore(); }
  else {
    const y = 168 + bob;
    drawFlame(c, Math.round(cx) - 2, Math.round(y) + 14, 5 + ((G.t >> 1) & 1)); drawFlame(c, Math.round(cx), Math.round(y) + 14, 5 + ((G.t >> 1) & 1));
    drawSpr(c, SPR.player, cx, y);
  }
  if (blink(20)) textS(c, 'PRESS Z OR TAP TO START', cx, s ? 130 : 200, '#fcfcfc', 1, 'center');
  const lines = [['ARROWS', 'MOVE'], ['Z / SPACE', 'FIRE (HOLD)'], ['X', 'BOMB'], ['V', 'VIEW TOP / SIDE'], ['P', 'PAUSE'], ['M / F', 'MUTE / FULLSCREEN'], ['1-5', 'START AT STAGE']];
  const ly = s ? 148 : 224, lx = s ? 148 : 108;
  lines.forEach(([k, v], i) => { text(c, k, lx, ly + i * 10, '#3cbcfc', 1, 'right'); text(c, v, lx + 10, ly + i * 10, '#bcbcbc'); });
  text(c, '(C) 2026 ph.d.park@gmail.com', cx, SH - 10, '#bcbcbc', 1, 'center');
  text(c, 'VER ' + VERSION, 3, 6, '#7c7c7c', 1, 'left');
}

function wrap(str, n) {
  const out = []; let line = '';
  for (const w of str.split(' ')) { if ((line + ' ' + w).trim().length > n) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }
  if (line) out.push(line); return out;
}
function drawShop(c) {
  c.fillStyle = '#000018'; c.fillRect(0, 0, SW, SH);
  drawStars(c);
  const dy = SIDE ? -18 : 0, cx = SW / 2;
  drawCopper(c, G.t, 0, SIDE ? 20 : 30, 3);
  textS(c, 'SUPPLY DEPOT', cx, SIDE ? 8 : 14, FIRE_GRAD, 2, 'center');
  c.fillStyle = '#404040'; c.fillRect(10, 46 + dy, 52, 52); c.fillStyle = '#000058'; c.fillRect(12, 48 + dy, 48, 48);
  c.save(); c.beginPath(); c.rect(12, 48 + dy, 48, 48); c.clip(); c.translate(36, 72 + dy); c.scale(3, 3); blit(c, SPR.merchant, 'img', 0, 0); c.restore();
  if ((G.t % 90) < 6) { c.fillStyle = '#7c7c7c'; c.fillRect(21, 57 + dy, 30, 6); }
  c.fillStyle = '#fcfcfc'; c.fillRect(70, 48 + dy, 162, 34); c.fillStyle = '#000'; c.fillRect(71, 49 + dy, 160, 32);
  c.fillStyle = '#fcfcfc'; c.fillRect(66, 60 + dy, 4, 3);
  wrap(G.shopMsg, 25).slice(0, 3).forEach((l, i) => text(c, l, 76, 54 + dy + i * 9, '#fcfcfc'));
  text(c, 'CREDITS $' + G.credits, 76, 88 + dy, '#fcd800');
  const y0 = shopY(), row = shopRow();
  SHOP.forEach((it, i) => {
    const y = y0 + i * row, sel = i === G.sel;
    if (sel) { c.fillStyle = '#0000a8'; c.fillRect(8, y - 3, SW - 16, 11); }
    const ok = it.exit || (it.can() && G.credits >= it.cost);
    if (sel && blink(8)) text(c, '>', 12, y, '#fcd800');
    text(c, it.name, 22, y, it.exit ? '#58d854' : ok ? '#fcfcfc' : '#7c7c7c');
    if (!it.exit) text(c, it.can() ? '$' + it.cost : 'MAX', SW - 14, y, ok ? '#fcd800' : '#7c7c7c', 1, 'right');
  });
  text(c, SHOP[G.sel].desc, cx, SH - 42, '#3cbcfc', 1, 'center');
  text(c, (P.weapon === 'V' ? 'VULCAN' : 'LASER') + P.power + '  MSL' + P.missile + '  SPD' + P.speed + '  SHD' + P.shield + '  BMB' + G.bombs + '  SHIP' + G.lives, cx, SH - 28, '#bcbcbc', 1, 'center');
  text(c, G.touchUI ? 'TAP ITEM TO BUY' : 'UP/DOWN  Z: BUY  X: LAUNCH', cx, SH - 12, '#7c7c7c', 1, 'center');
}
function drawEnding(c) {
  c.fillStyle = '#000'; c.fillRect(0, 0, SW, SH);
  drawStars(c);
  const lines = ['CONGRATULATIONS!', '', 'THE OVERMIND CITADEL', 'HAS FALLEN.', '', 'PEACE RETURNS', 'TO THE SKY...', '', 'FOR NOW.', '', 'SCORE ' + pad(G.score), 'CONTINUES ' + G.continues, '', 'NEXT: LOOP ' + (G.loop + 2), 'ENEMIES GROW STRONGER'];
  const sp = SIDE ? 11 : 12, y0 = Math.max(SIDE ? 24 : 60, SH - G.phaseT * 0.8);
  lines.forEach((l, i) => textS(c, l, SW / 2, y0 + i * sp, i === 0 ? '#fcd800' : '#fcfcfc', i === 0 ? 2 : 1, 'center'));
  if (G.phaseT > 240 && blink(20)) textS(c, 'PRESS FIRE', SW / 2, SH - 30, '#3cbcfc', 1, 'center');
  c.fillStyle = '#000'; c.fillRect(0, SH - 18, SW, 18);
  text(c, '(C) 2026 ph.d.park@gmail.com', SW / 2, SH - 10, '#bcbcbc', 1, 'center');
}

function render() {
  const c = ctx, cx = SW / 2, cy = SH / 2;
  c.setTransform(RES, 0, 0, RES, 0, 0); c.imageSmoothingEnabled = false;
  c.fillStyle = '#000'; c.fillRect(0, 0, SW, SH + PANEL_H);
  c.save(); c.beginPath(); c.rect(0, 0, SW, SH); c.clip();
  c.save();
  if (G.shake > 0 && (G.state === 'play' || G.state === 'landing')) c.translate(Math.round(rnd(-2, 2)), Math.round(rnd(-2, 2)));
  switch (G.state) {
    case 'title': drawTitle(c); break;
    case 'shop': drawShop(c); break;
    case 'ending': drawEnding(c); break;
    case 'landing': drawLanding(c); break;
    default: drawWorld(c); drawFade(c); drawPhaseText(c);
  }
  c.restore();
  if (G.state === 'play' || G.state === 'pause' || G.state === 'gameover') drawHUD(c);
  if (G.viewToast > 0) {
    G.viewToast--;
    const msg = SIDE ? 'SIDE VIEW' : 'TOP VIEW', w = msg.length * 6 + 10;
    c.fillStyle = '#000058'; c.fillRect(SW / 2 - w / 2, SH - 40, w, 13);
    text(c, msg, SW / 2, SH - 36, '#fcd800', 1, 'center');
  }
  if (G.state === 'pause') { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, 0, SW, SH); textS(c, 'PAUSED', cx, cy - 10, '#fcfcfc', 3, 'center'); textS(c, 'V: SWITCH VIEW', cx, cy + 16, '#bcbcbc', 1, 'center'); }
  if (G.state === 'gameover') {
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, 0, SW, SH);
    textS(c, 'GAME OVER', cx, cy - 40, '#d82800', 3, 'center');
    textS(c, 'CONTINUE?', cx, cy, '#fcfcfc', 2, 'center');
    textS(c, String(Math.max(0, Math.ceil(G.continueT / 60) - 1)), cx, cy + 24, '#fcd800', 3, 'center');
    if (blink(15)) textS(c, 'PRESS FIRE / TAP', cx, cy + 54, '#3cbcfc', 1, 'center');
  }
  c.restore();
  if (G.state === 'play' || G.state === 'pause' || G.state === 'gameover' || G.state === 'landing') drawCockpitPanel(c);
}

// ---- boot ------------------------------------------------------------------------------
function boot() {
  cv = document.getElementById('screen'); ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
  buildSprites(); applyPixelArt(); initGame(); setupInput();
  VIEW_PREF = loadView(); if (NATIVE) { const v = viewSize(); lastLand = v.w > v.h; VIEW_PREF = lastLand; } setView(VIEW_PREF);
  addEventListener('resize', onResize); addEventListener('orientationchange', () => setTimeout(onResize, 200)); document.addEventListener('fullscreenchange', () => setTimeout(onResize, 100)); if (window.visualViewport) visualViewport.addEventListener('resize', onResize);
  let last = performance.now(), acc = 0;
  const STEP = 1000 / 60;
  function frame(now) {
    acc += Math.min(100, now - last); last = now;
    while (acc >= STEP) { update(); acc -= STEP; }
    render(); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
