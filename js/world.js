'use strict';
// ---------------------------------------------------------------------------
// Procedural scrolling backgrounds (tile based) for each stage.
//   Stage 1 CORAL COAST     - ocean + islands, parallax clouds
//   Stage 2 BIO HIVE        - Xenon-2-like biomechanical cavern walls
//   Stage 3 ORBITAL CITADEL - space station plating over parallax stars
// ---------------------------------------------------------------------------
function hash2(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s) { return vnoise(x, y, s) * 0.65 + vnoise(x * 2.1, y * 2.1, s + 7) * 0.35; }
function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function genTiles(s) {
  const T = {}, R = mulberry(99 + s * 13);
  const mk = fn => { const c = newCanvas(TS, TS); fn(c.getContext('2d')); return c; };
  const fill = (x, col) => { x.fillStyle = col; x.fillRect(0, 0, TS, TS); };
  const dots = (x, col, n) => { x.fillStyle = col; for (let i = 0; i < n; i++) x.fillRect(R() * TS | 0, R() * TS | 0, 1, 1); };
  if (s === 0) {
    for (let f = 0; f < 2; f++) T['water' + f] = mk(x => {
      fill(x, '#1838b8'); x.fillStyle = '#3c78f8';
      for (let k = 0; k < 4; k++) x.fillRect((k * 5 + f * 3) % 12, k * 4 + f * 2, 4, 1);
    });
    T.shallow = mk(x => { fill(x, '#3c78f8'); dots(x, '#3cbcfc', 16); dots(x, '#fcfcfc', 4); });
    T.sand = mk(x => { fill(x, '#fce4a0'); dots(x, '#ac7c00', 10); dots(x, '#fcd800', 8); });
    T.grass = mk(x => { fill(x, '#00a800'); dots(x, '#58d854', 18); dots(x, '#005800', 12); });
    T.tree = mk(x => {
      x.drawImage(T.grass, 0, 0);
      pcircle(x, 5, 5, 4, '#005800'); pcircle(x, 4, 4, 2, '#58d854');
      pcircle(x, 11, 11, 4, '#005800'); pcircle(x, 10, 10, 2, '#58d854');
      pcircle(x, 12, 3, 2, '#005800');
    });
  } else if (s === 1) {
    T.bone = mk(x => {
      fill(x, '#881400'); x.fillStyle = '#ac7c00';
      x.fillRect(0, 3, 16, 2); x.fillRect(0, 11, 16, 2);
      x.fillStyle = '#fce4a0'; x.fillRect(2, 3, 3, 1); x.fillRect(9, 11, 3, 1);
      dots(x, '#400000', 10);
    });
    const edge = flip => mk(x => {
      x.drawImage(T.bone, 0, 0);
      x.fillStyle = '#580058'; x.fillRect(flip ? 0 : 12, 0, 4, 16);
      x.fillStyle = '#fce4a0';
      for (const yy of [3, 11]) for (let i = 0; i < 4; i++) {
        const xx = flip ? 3 - i : 12 + i; x.fillRect(xx, yy - (3 - i) / 2 | 0, 1, 4 - i);
      }
    });
    T.edgeL = edge(false); T.edgeR = edge(true);
    T.flesh = mk(x => {
      fill(x, '#300030'); x.fillStyle = '#580058';
      let px = R() * 16 | 0; for (let y = 0; y < 16; y++) { px = (px + (R() * 3 | 0) - 1 + 16) % 16; x.fillRect(px, y, 1, 1); }
      dots(x, '#b800bc', 4);
    });
    T.vein = mk(x => {
      x.drawImage(T.flesh, 0, 0); x.fillStyle = '#b800bc';
      let px = 8; for (let y = 0; y < 16; y++) { px = Math.max(2, Math.min(13, px + (R() * 3 | 0) - 1)); x.fillRect(px, y, 2, 1); }
    });
    T.pod = mk(x => { x.drawImage(T.flesh, 0, 0); pcircle(x, 8, 8, 5, '#580058'); pcircle(x, 8, 8, 4, '#881488'); pcircle(x, 6, 6, 1, '#f878f8'); });
  } else {
    const plate = x => {
      fill(x, '#7c7c7c'); x.fillStyle = '#bcbcbc'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 0, 1, 16);
      x.fillStyle = '#404040'; x.fillRect(15, 0, 1, 16); x.fillRect(0, 15, 16, 1);
      x.fillRect(2, 2, 1, 1); x.fillRect(13, 2, 1, 1); x.fillRect(2, 13, 1, 1); x.fillRect(13, 13, 1, 1);
    };
    T.plate = mk(plate);
    T.vent = mk(x => { plate(x); x.fillStyle = '#202020'; for (let y = 4; y < 13; y += 3) x.fillRect(4, y, 8, 1); });
    for (let f = 0; f < 2; f++) T['light' + f] = mk(x => { plate(x); pcircle(x, 8, 8, 3, '#404040'); pcircle(x, 8, 8, 2, f ? '#fcd800' : '#d82800'); });
    T.girder = mk(x => {
      fill(x, '#404040');
      for (let i = -16; i < 16; i += 6) for (let k = 0; k < 3; k++) pline(x, i + k, 15, i + k + 15, 0, '#fcd800');
      x.fillStyle = '#202020'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1);
    });
  }
  return T;
}

// Cloud shapes: 0 = small round puff, 1 = medium row of puffs, 2 = big towering cumulus (side view only: the far backdrop, see drawSkySea).
function cloudPuffs(cl, r) {
  if (cl.k === 0) return [[-r * 0.5, 0, r * 0.75], [r * 0.5, 1, r * 0.6]];
  if (cl.k === 2) {
    const p = []; for (let i = 0; i < 7; i++) p.push([(i - 3) * r * 1.35, 2 + ((i * 5) % 3), r * 1.1]); // flat base
    p.push([-r * 1.9, -r * 0.7, r * 1.25], [r * 0.2, -r * 1.35, r * 1.7], [r * 2.3, -r * 0.6, r * 1.3]); // towers
    return p;
  }
  const p = []; for (let i = 0; i < cl.n; i++) p.push([i * 9 - cl.n * 4, (i * 7) % 5, r]);
  return p;
}
// Puffs billow slowly: every puff has its own phase, so its radius breathes and it drifts a pixel or two (period ~10-20 s).
function drawCloud(c, cl, r, t = 0) {
  const ph = cl.ph || 0, p = cloudPuffs(cl, r).map(([dx, dy, pr], i) => {
    const a = ph + i * 1.9, big = cl.k === 2 ? 1.5 : 1;
    return [dx + Math.sin(t * 0.005 + a * 1.3) * 1.6 * big, dy + Math.cos(t * 0.004 + a) * 1.2 * big, pr * (1 + Math.sin(t * 0.008 + a * 2.1) * 0.1 * big)];
  });
  for (const [dx, dy, pr] of p) pcircle(c, cl.x + dx, cl.y + dy + 2, pr, '#bcbcbc');
  for (const [dx, dy, pr] of p) pcircle(c, cl.x + dx, cl.y + dy, pr, '#fcfcfc');
}
const BG = {
  stage: 0, scroll: 0, speed: 0.6, tiles: null, t: 0, seed: 0, clouds: [], stars: [], motes: [], birds: [],
  setStage(s, variant = 0) {
    this.stage = s; this.flat = false; this.scroll = 0; this.t = 0; this.seed = 1000 + s * 77 + variant * 911;
    this.speed = [0.6, 0.55, 0.7][s];
    this.tiles = genTiles(s);
    this.clouds = []; for (let i = 0; i < 5; i++) this.clouds.push({ x: Math.random() * H, y: Math.random() * H, s: 0.6 + Math.random() * 0.8, n: 3 + (Math.random() * 3 | 0), k: i % 2, ph: Math.random() * 6.28 });
    this.stars = []; for (let i = 0; i < 70; i++) this.stars.push({ x: Math.random() * H, y: Math.random() * H, l: i % 3 });
    this.motes = []; for (let i = 0; i < 30; i++) this.motes.push({ x: Math.random() * H, y: Math.random() * H, p: Math.random() * 6 });
    this.birds = []; if (s === 0) for (let i = 0; i < 4; i++) this.birds.push({ x: Math.random() * W, y: Math.random() * H, sp: 0.8 + Math.random() * 0.4, ph: Math.random() * 10 });
  },
  update() {
    this.t++; this.scroll += this.speed;
    if (SIDE) { this.updateSide(); return; }
    for (const c of this.clouds) { c.y += this.speed * 1.8 * c.s; if (c.y > H + 40) { c.y = -40; c.x = Math.random() * W; c.k = Math.random() * 2 | 0; } }
    for (const s of this.stars) { s.y += [0.25, 0.6, 1.3][s.l]; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } }
    for (const m of this.motes) { m.y += this.speed * 2.2; m.x += Math.sin(this.t * 0.02 + m.p) * 0.3; if (m.y > H) { m.y = 0; m.x = Math.random() * W; } }
    for (const b of this.birds) { b.y += this.speed * 0.5 * b.sp; b.x += Math.sin(this.t * 0.03 + b.ph) * 0.5; if (b.y > H + 20) { b.y = -20; b.x = Math.random() * W; } }
  },
  tileAt(c, r) {
    const s = this.seed;
    if (this.stage === 0) {
      const v = fbm(c * 0.22, r * 0.11, s) + Math.abs(c - 7) * 0.025;
      const sea = r < 40 ? (40 - r) * 0.02 : 0; // open sea around the carrier at the start
      if (v - sea > 0.6) { const f = fbm(c * 0.4, r * 0.3, s + 5); return f > 0.62 ? 'tree' : (v > 0.64 ? 'grass' : 'sand'); }
      if (v - sea > 0.54) return 'shallow';
      return 'water' + ((this.t >> 4) & 1);
    }
    if (this.stage === 1) {
      const wl = 1 + Math.floor(fbm(r * 0.07, 1.5, s) * 4.5), wr = 1 + Math.floor(fbm(r * 0.07, 9.5, s) * 4.5);
      const re = 15 - wr;
      if (c < wl - 1 || c > re) return 'bone';
      if (c === wl - 1) return 'edgeL';
      if (c === re) return 'edgeR';
      if (r < 40) return 'flesh'; // clear cavern floor around the carrier at the start
      const v = fbm(c * 0.3, r * 0.2, s + 3);
      return v > 0.68 ? 'pod' : (v > 0.5 ? 'vein' : 'flesh');
    }
    if (r < 40) return null; // open space around the carrier at the start
    const m = ((r % 36) + 36) % 36;
    if (m < 2) return 'girder';
    const v = fbm(c * 0.25, r * 0.14, s);
    if (v > 0.56) { const h = hash2(c, r, s); return h < 0.1 ? 'light' + ((this.t >> 5) & 1) : (h < 0.2 ? 'vent' : 'plate'); }
    return null;
  },
  isGround(k) {
    if (this.stage === 0) return k === 'grass' || k === 'sand' || k === 'tree';
    if (this.stage === 1) return k === 'edgeL' || k === 'edgeR';
    return k === 'plate' || k === 'vent' || k === 'girder';
  },
  spawnRow() { return Math.floor((this.scroll + H) / TS) + 1; },
  groundX() {
    if (SIDE) return W - this.floorH(this.scroll + SW + 10) - 10; // sit on the floor at the right edge
    const r = this.spawnRow(), cand = [];
    for (let c = 0; c < 15; c++) if (this.isGround(this.tileAt(c, r))) cand.push(c);
    return cand.length ? cand[Math.random() * cand.length | 0] * TS + 8 : 24 + Math.random() * (W - 48);
  },
  groundY() {
    if (SIDE) return -10;
    return H - ((this.spawnRow() * TS + 8) - this.scroll); },
  // Is sim point (x, y) on solid ground (top view)? Stage 1 water / shallows are not.
  landAt(x, y) {
    if (x < 0 || x >= W) return false;
    return this.isGround(this.tileAt(Math.floor(x / TS), Math.ceil((H + this.scroll - y) / TS) - 1));
  },
  // Where a ground unit can enter: a ground tile on one of the two rows just above the screen (top view), or the floor
  // at the right edge (side view; on the sea stage only an island, never open water). null = no free ground there yet (try again later).
  groundSpot() {
    const free = p => !G.enemies.some(e => e.ground && !e.dead && Math.abs(e.x - p.x) < 24 && Math.abs(e.y - p.y) < 30); // not on top of another unit
    if (SIDE) {
      if (this.stage !== 0) return { x: this.groundX(), y: -10 };
      for (let d = 0; d <= 40; d += 8) { // the whole hull (+-16 px) on raised island ground, not a sand bar at sea level
        const wx = this.scroll + SW + 10 + d, sp = { x: W - this.floorH(wx) - 10, y: -10 - d };
        if ([-16, 0, 16].every(o => this.floorH(wx + o) >= 16) && free(sp)) return sp;
      }
      return null;
    }
    for (let k = 0; k < 2; k++) {
      const r = this.spawnRow() + k, cand = [];
      const y = H - ((r * TS + 8) - this.scroll);
      for (let c = 0; c < 15; c++) if ([-1, 0, 1].every(o => this.isGround(this.tileAt(c, r + o))) && free({ x: c * TS + 8, y })) cand.push(c); // hull is ~2 tiles long
      if (cand.length) return { x: cand[Math.random() * cand.length | 0] * TS + 8, y };
    }
    return null;
  },
  draw(c) {
    if (this.stage === 2) {
      c.fillStyle = '#02020e'; c.fillRect(0, 0, W, H);
      drawNebula(c, this.scroll, 0.35);
      drawStars(c, this.stars, this.t);
    }
    const r0 = Math.floor(this.scroll / TS), rows = Math.ceil(H / TS) + 1;
    for (let k = 0; k <= rows; k++) {
      const r = r0 + k, sy = Math.round(H - (r * TS - this.scroll) - TS);
      for (let col = 0; col < 15; col++) {
        const key = this.tileAt(col, r);
        if (key) {
          c.drawImage(this.tiles[key], col * TS, sy);
          if (this.stage === 0) { // sea: depth + wave crests, land: hill shading (locked to the ground tile)
            if (key.charCodeAt(0) === 119 || key === 'shallow') { const ry = (((r * TS) % 512) + 512) % 512; c.drawImage(reliefImg('water'), col * TS, ry, TS, TS, col * TS, sy, TS, TS); }
          }
          if (this.stage === 0 && key.charCodeAt(0) === 119) { // 'w'ater: sparkling sun glints
            const h = hash2(col, r, 77);
            if (h < 0.16 && (((this.t >> 3) + (h * 100 | 0)) % 9) < 3) {
              const gx = col * TS + (hash2(col, r, 5) * 12 | 0) + 2, gy = sy + (hash2(col, r, 6) * 12 | 0) + 2;
              c.fillStyle = '#b8f8ff'; c.fillRect(gx, gy, 2, 1); c.fillStyle = '#fcfcfc'; c.fillRect(gx + 1, gy, 1, 1);
            }
          }
        }
      }
    }
  },
  // parallax layer drawn above ground units, below aircraft
  drawOver(c) {
    drawRelief(c, this.scroll, this.stage); // soft shadow / highlight blotches on the ground
    if (this.stage === 1) drawNebula(c, this.scroll, 0.7, 'hive', 0.2); // dark membrane haze
    if (this.stage === 0) {
      for (const cl of this.clouds) drawCloud(c, cl, 7, this.t);
      for (const b of this.birds) {
        const wing = Math.sin(this.t * 0.2 + b.ph) * 3;
        c.strokeStyle = '#fcfcfc'; c.lineWidth = 1; c.beginPath();
        c.moveTo(b.x - 3, b.y - wing); c.lineTo(b.x, b.y); c.lineTo(b.x + 3, b.y - wing);
        c.stroke();
      }
    } else if (this.stage === 1) {
      for (const m of this.motes) { c.fillStyle = (m.p > 3) ? '#7c3c88' : '#3c7c4c'; c.fillRect(m.x | 0, m.y | 0, 1, 2); }
    }
  },

  // ===================== SIDE VIEW (left -> right) =====================
  // World x of a screen column: wx = scroll + sx. The front layer scrolls at
  // BG.speed, exactly like ground units, so tanks stay glued to the floor.
  updateSide() {
    for (const c of this.clouds) { c.x -= this.speed * 1.8 * c.s; if (c.x < -60) { c.x = SW + 60; c.k = Math.random() * 2 | 0; c.y = 10 + Math.random() * 110; } }
    for (const s of this.stars) { s.x -= [0.25, 0.6, 1.3][s.l]; if (s.x < 0) { s.x = SW; s.y = Math.random() * SH; } }
    for (const m of this.motes) { m.x -= this.speed * 2.2; m.y += Math.sin(this.t * 0.02 + m.p) * 0.3; if (m.x < 0) { m.x = SW; m.y = Math.random() * SH; } }
  },
  floorH(wx) {
    const s = this.seed;
    if (this.stage === 0) {
      if (wx < 900) return 12; // open sea around the carrier
      const v = fbm(wx * 0.008, 3.3, s);
      return v > 0.55 ? Math.min(44, 12 + Math.round((v - 0.55) * 160)) : 12;
    }
    if (this.flat || wx < 900) return this.stage === 1 ? 14 : 12; // flat ground / open space around the carrier
    if (this.stage === 1) return 14 + Math.round(fbm(wx * 0.02, 1.5, s) * 30);
    const b = Math.floor(wx / 48);
    return 12 + (hash2(b, 0, s) < 0.35 ? 0 : 8 + (hash2(b, 1, s) * 14 | 0));
  },
  ceilH(wx) {
    const s = this.seed;
    if (this.flat || wx < 900) return this.stage === 1 ? 10 : 0; // open cavern / open space around the carrier
    if (this.stage === 1) return 10 + Math.round(fbm(wx * 0.02, 9.5, s) * 28);
    if (this.stage === 2) { const b = Math.floor(wx / 64); return hash2(b, 5, s) < 0.6 ? 0 : 14 + (hash2(b, 6, s) * 14 | 0); }
    return 0;
  },
  drawSide(c, sc = this.scroll) {
    if (this.stage === 0) {
      drawSkySea(c, sc, this.t);
      drawHills(c, sc, wx => this.floorH(wx), this.seed);
      for (let sx = 0; sx < SW; sx += 2) {
        const wx = sc + sx, h = this.floorH(wx);
        if (h <= 12) continue;
        const top = SH - h;
        c.fillStyle = '#fce4a0'; c.fillRect(sx, SH - 16, 2, 4);
        const b = Math.floor(wx / 40);
        if (Math.floor(wx) % 40 < 2 && hash2(b, 2, this.seed) < 0.5 && h > 22) { // palm tree
          c.fillStyle = '#ac7c00'; c.fillRect(sx, top - 12, 2, 12);
          c.fillStyle = '#005800'; c.fillRect(sx - 6, top - 14, 14, 2); c.fillRect(sx - 4, top - 16, 10, 2);
          c.fillStyle = '#58d854'; c.fillRect(sx - 5, top - 15, 4, 1); c.fillRect(sx + 3, top - 15, 4, 1);
        }
      }
      // breaking surf in front
      c.fillStyle = '#3c78f8'; c.fillRect(0, SH - 12, SW, 12);
      c.fillStyle = '#fcfcfc';
      for (let k = 0; k < 14; k++) { const x = ((k * 29 - sc * 1.0) % SW + SW) % SW; c.fillRect(x | 0, SH - 12 + (k % 3) * 4, 5, 1); }
    } else if (this.stage === 1) {
      c.fillStyle = '#300030'; c.fillRect(0, 0, SW, SH);
      const px = sc * 0.3, o = px % 16;
      for (let i = -1; i < SW / 16 + 1; i++) for (let j = 0; j < SH / 16; j++) {
        const h = hash2(Math.floor(px / 16) + i, j, this.seed);
        const x = Math.round(i * 16 - o), y = j * 16;
        if (h < 0.18) { pcircle(c, x + 8, y + 8, 4, '#580058'); c.fillStyle = '#881488'; c.fillRect(x + 6, y + 6, 2, 2); }
        else if (h < 0.4) { c.fillStyle = '#580058'; c.fillRect(x, y + (h * 40 | 0) % 16, 16, 1); }
      }
      for (let sx = 0; sx < SW; sx += 2) {
        const wx = sc + sx, ch = this.ceilH(wx), fh = this.floorH(wx), tooth = (Math.floor(wx / 2) % 4) === 0;
        const WALL = ['#d05028', '#b02c10', '#881400', '#6c0c10', '#500818', '#3c0818'];
        shadeColumn(c, sx, ch, ch, WALL, true, 6); shadeColumn(c, sx, SH - fh, fh, WALL, false, 6);
        c.fillStyle = '#ac7c00'; c.fillRect(sx, ch - 7, 2, 2); c.fillRect(sx, SH - fh + 5, 2, 2);
        c.fillStyle = '#580058'; c.fillRect(sx, ch - 2, 2, 2); c.fillRect(sx, SH - fh, 2, 2);
        if (tooth) { c.fillStyle = '#fce4a0'; c.fillRect(sx, ch, 2, 3); c.fillRect(sx, SH - fh - 3, 2, 3); }
      }
    } else {
      c.fillStyle = '#02020e'; c.fillRect(0, 0, SW, SH);
      drawNebula(c, sc, 0.35);
      drawStars(c, this.stars, this.t);
      const plx = Math.round(SW - 60 - (sc * 0.03) % (SW + 120)) + 60;
      drawPlanet(c, plx, 70, 34);
      for (let sx = 0; sx < SW; sx += 2) {
        const wx = sc + sx, fh = this.floorH(wx), ch = this.ceilH(wx), seam = Math.floor(wx) % 16 < 2;
        shadeColumn(c, sx, SH - fh, fh, ['#dce4f4', '#a8b0c4', '#7c8094', '#60667a', '#484e62'], false, 5);
        c.fillStyle = '#f4f8ff'; c.fillRect(sx, SH - fh, 2, 1);
        c.fillStyle = '#404040'; c.fillRect(sx, SH - 4, 2, 4);
        if (seam) { c.fillStyle = '#404040'; c.fillRect(sx, SH - fh + 1, 1, fh); }
        if (Math.floor(wx) % 48 === 24 || Math.floor(wx) % 48 === 25) { c.fillStyle = (this.t >> 5) & 1 ? '#fcd800' : '#d82800'; c.fillRect(sx, SH - fh + 4, 2, 2); }
        if (ch > 0) {
          shadeColumn(c, sx, ch, ch, ['#7c8094', '#60667a', '#484e62', '#363a4c', '#2a2e3e'], true, 5);
          if (Math.floor(wx) % 6 < 2) { c.fillStyle = '#fcd800'; c.fillRect(sx, ch - 6, 2, 4); }
          c.fillStyle = '#202020'; c.fillRect(sx, ch - 1, 2, 1);
        }
      }
    }
  },
  drawOverSide(c) {
    if (this.stage === 1) drawNebula(c, this.scroll, 0.7, 'hive', 0.2);
    if (this.stage === 0) {
      for (const cl of this.clouds) drawCloud(c, cl, 6, this.t);
    } else if (this.stage === 1) {
      for (const m of this.motes) { c.fillStyle = (m.p > 3) ? '#7c3c88' : '#3c7c4c'; c.fillRect(m.x | 0, m.y | 0, 2, 1); }
    }
  }
};

// Side-view sky + sea backdrop (stage 1 and the carrier landing). sc = horizontal scroll.
const SKY = [[0, '#1838b8'], [34, '#0058f8'], [74, '#3c78f8'], [108, '#3cbcfc'], [130, '#b8f8f8']];
const HORIZON = 140;
function drawSkySea(c, sc, t) {
  for (let i = 0; i < SKY.length; i++) {
    const y0 = SKY[i][0], y1 = i + 1 < SKY.length ? SKY[i + 1][0] : HORIZON;
    c.fillStyle = SKY[i][1]; c.fillRect(0, y0, SW, y1 - y0);
  }
  pcircle(c, 250, 104, 12, '#fce4a0'); pcircle(c, 250, 104, 9, '#fcfcfc');
  for (let i = 0; i < 3; i++) { // towering cumulus on the far horizon, drifting very slowly (side view only)
    const span = SW + 200, x = Math.round((((i * 190 - sc * 0.05) % span) + span) % span) - 100;
    drawCloud(c, { x, y: 92 + ((i * 23) % 26), k: 2, ph: i * 2.1 }, 8, t);
  }
  drawRidge(c, 'far', sc * 0.05, HORIZON);    // misty blue ridge
  drawRidge(c, 'rock', sc * 0.1, HORIZON);    // craggy teal mountains
  drawRidge(c, 'forest', sc * 0.18, HORIZON); // forested foothills
  c.drawImage(seaSkyBase(SW, SH, HORIZON), 0, 0); // sea only: lit haze -> deep water
  for (let y = HORIZON + 3, row = 0; y < SH; y += 6, row++) { // wave crests, brighter and finer toward the horizon
    const rate = 0.3 + (y - HORIZON) / 100, off = (sc * rate + row * 7) % 24, len = 2 + (row >> 1);
    c.fillStyle = row < 3 ? '#9cccff' : row < 8 ? '#5c98f8' : '#3c78f8';
    for (let x = -off; x < SW; x += 24) c.fillRect(Math.round(x + ((row * 5) % 12)), y, len, 1);
  }
  const fl = (t >> 3); // sun glitter path: flickering glints widening toward the viewer
  for (let y = HORIZON + 2; y < SH; y += 3) {
    const half = 3 + (y - HORIZON) * 0.3;
    for (let k = 0; k < 2; k++) {
      const gx = 250 + (hash2(y, k, fl + (y >> 2)) - 0.5) * 2 * half;
      c.fillStyle = k ? '#fff4c8' : '#ffffff'; c.fillRect(Math.round(gx), y, 2 + k, 1);
    }
  }
}
