'use strict';
// ---------------------------------------------------------------------------
// Chiptune audio: WebAudio square/triangle/noise SFX + tiny step sequencer.
// ---------------------------------------------------------------------------
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function mfreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function nfreq(tok) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(tok);
  if (!m) return 0;
  let s = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return mfreq((+m[3] + 1) * 12 + s);
}
const mel = s => s.trim().split(/\s+/);

// Original compositions (4 bars x 16 steps each).
const SONGS = {
  s1: {
    bpm: 140, roots: [45, 41, 48, 43], kick: [0, 8], hat: true,
    lead: mel(`E5 - A5 - E5 . C5 . A4 . C5 . E5 - D5 .
               C5 - F5 - C5 . A4 . F4 . A4 . C5 - D5 .
               E5 - G5 - C6 - B5 . G5 . E5 . G5 - A5 .
               B5 - A5 - G5 - D5 . G5 . B5 . D6 - - -`)
  },
  s2: {
    bpm: 120, roots: [38, 34, 36, 33], kick: [0, 6, 8], hat: true,
    lead: mel(`D5 - - - F5 - - - A5 - G5 - F5 - E5 -
               D5 - - - Bb4 - - - D5 - F5 - Bb5 - A5 -
               G5 - - - E5 - - - C5 - E5 - G5 - F5 -
               E5 - - - C#5 - - - A4 - C#5 - E5 - - -`)
  },
  s3: {
    bpm: 156, roots: [40, 36, 38, 35], kick: [0, 4, 8, 12], hat: true,
    lead: mel(`E5 . E5 . G5 . B5 . E6 - D6 . B5 . G5 .
               C6 . G5 . E5 . G5 . C6 - B5 . G5 . E5 .
               D6 . A5 . F#5 . A5 . D6 - C6 . A5 . F#5 .
               B5 - - - F#5 - - - D#5 - F#5 - B5 - - -`)
  },
  boss: {
    bpm: 168, roots: [40, 41, 40, 39], kick: [0, 4, 8, 10, 12], hat: true,
    lead: mel(`E5 . B4 . E5 . F5 . E5 . B4 . G5 . F5 .
               F5 . C5 . F5 . G5 . F5 . C5 . A5 . G5 .
               E5 . B4 . E5 . F5 . E5 . B4 . G5 . F5 .
               D#5 . B4 . D#5 . F#5 . A5 . F#5 . D#5 . B4 .`)
  },
  shop: {
    bpm: 110, roots: [48, 45, 41, 43], kick: [0], hat: false, wave: 'triangle',
    lead: mel(`C5 - E5 - G5 - E5 - C5 - E5 - G5 - - -
               A4 - C5 - E5 - C5 - A4 - C5 - E5 - - -
               F4 - A4 - C5 - A4 - F4 - A4 - C5 - - -
               G4 - B4 - D5 - F5 - E5 - D5 - B4 - - -`)
  }
};
SONGS.title = SONGS.s1;

const AU = {
  ctx: null, muted: false, song: null, step: 0, nextT: 0, lastShot: 0, pending: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.6; this.master.connect(c.destination);
    this.mus = c.createGain(); this.mus.gain.value = 0.45; this.mus.connect(this.master);
    this.fx = c.createGain(); this.fx.gain.value = 0.7; this.fx.connect(this.master);
    const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.nbuf = buf;
    setInterval(() => this.tick(), 25);
    if (this.pending) this.play(this.pending);
  },
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.6; },
  tone(f, dur, type = 'square', vol = 0.1, slide = 0, dest, when) {
    const c = this.ctx; if (!c || !f) return;
    const t = when || c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(slide, 1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.fx); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.2, freq = 2000, dest, when, ftype = 'lowpass', slide = 0) {
    const c = this.ctx; if (!c) return;
    const t = when || c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.nbuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(freq, t);
    if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.fx);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  },
  sfx(name) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime;
    switch (name) {
      case 'shot': if (t - this.lastShot < 0.06) return; this.lastShot = t; this.tone(1200, 0.04, 'square', 0.035, 500); break;
      case 'laser': if (t - this.lastShot < 0.06) return; this.lastShot = t; this.tone(1800, 0.05, 'sawtooth', 0.03, 900); break;
      case 'missile': this.noise(0.12, 0.05, 3000, null, null, 'bandpass'); break;
      case 'hit': this.tone(220, 0.03, 'square', 0.04); break;
      case 'ping': this.tone(2400, 0.03, 'square', 0.03); break;
      case 'boom': this.noise(0.35, 0.35, 1400, null, null, 'lowpass', 200); this.tone(160, 0.25, 'square', 0.1, 40); break;
      case 'bigboom': this.noise(1.0, 0.6, 1000, null, null, 'lowpass', 80); this.tone(90, 0.8, 'sawtooth', 0.2, 20); break;
      case 'bomb': this.noise(1.4, 0.6, 3000, null, null, 'lowpass', 60); this.tone(400, 1.2, 'square', 0.15, 30); break;
      case 'die': this.tone(900, 0.9, 'square', 0.15, 40); this.noise(0.8, 0.4, 1200, null, null, 'lowpass', 100); break;
      case 'coin': this.tone(1319, 0.05, 'square', 0.05); this.tone(1976, 0.08, 'square', 0.05, 0, null, t + 0.05); break;
      case 'power': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.08, 'square', 0.07, 0, null, t + i * 0.05)); break;
      case 'oneup': [784, 988, 1175, 1568, 1175, 1568].forEach((f, i) => this.tone(f, 0.08, 'square', 0.08, 0, null, t + i * 0.07)); break;
      case 'warn': this.tone(440, 0.22, 'square', 0.12, 0, null, t); this.tone(330, 0.22, 'square', 0.12, 0, null, t + 0.25); break;
      case 'select': this.tone(660, 0.05, 'square', 0.07); break;
      case 'buy': this.tone(880, 0.06, 'square', 0.08); this.tone(1320, 0.1, 'square', 0.08, 0, null, t + 0.06); break;
      case 'deny': this.tone(150, 0.15, 'square', 0.1); break;
      case 'shield': this.tone(600, 0.3, 'triangle', 0.25, 1800); break;
      case 'clear': [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.12, 'square', 0.08, 0, null, t + i * 0.1)); break;
      case 'engine': this.noise(0.1, 0.07, 500, null, null, 'lowpass'); this.tone(70, 0.1, 'sawtooth', 0.04, 90); break;
      case 'elev': this.tone(110, 1.4, 'triangle', 0.12, 220); break;
      case 'snap': this.tone(2200, 0.18, 'sawtooth', 0.12, 150); this.noise(0.25, 0.3, 4000, null, null, 'highpass'); break;
      case 'trap': this.noise(0.5, 0.3, 900, null, null, 'bandpass', 200); this.tone(260, 0.4, 'square', 0.08, 90); break;
      case 'splash': this.noise(0.9, 0.45, 4000, null, null, 'lowpass', 250); break;
      case 'start': [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.1, 'square', 0.08, 0, null, t + i * 0.08)); break;
    }
  },
  play(name) {
    this.pending = name;
    if (!this.ctx) return;
    this.song = SONGS[name] || null; this.step = 0; this.nextT = this.ctx.currentTime + 0.06;
  },
  stop() { this.song = null; this.pending = null; },
  tick() {
    const c = this.ctx; if (!c || !this.song) return;
    const s = this.song, sd = 60 / s.bpm / 4;
    if (this.nextT < c.currentTime - 0.2) this.nextT = c.currentTime + 0.02; // tab was hidden
    while (this.nextT < c.currentTime + 0.15) {
      this.playStep(s, this.step, this.nextT, sd);
      this.nextT += sd; this.step = (this.step + 1) % s.lead.length;
    }
  },
  playStep(s, st, t, sd) {
    const i = st % 16, bar = Math.floor(st / 16), L = s.lead.length;
    const tok = s.lead[st];
    if (tok !== '-' && tok !== '.') {
      let n = 1; while (n < 16 && s.lead[(st + n) % L] === '-') n++;
      const f = nfreq(tok);
      this.tone(f, n * sd * 0.92, s.wave || 'square', 0.055, 0, this.mus, t);
      this.tone(f * 1.006, n * sd * 0.9, 'square', 0.02, 0, this.mus, t + 0.015); // Amiga-ish chorus
    }
    if (i % 2 === 0) {
      const r = s.roots[bar % s.roots.length] + (i % 4 === 2 ? 12 : 0);
      this.tone(mfreq(r), sd * 1.8, 'triangle', 0.22, 0, this.mus, t);
    }
    if (s.kick.includes(i)) this.tone(140, 0.14, 'sine', 0.45, 35, this.mus, t);
    if (i === 4 || i === 12) this.noise(0.12, 0.14, 1800, this.mus, t, 'bandpass');
    if (s.hat && i % 2 === 1) this.noise(0.03, 0.04, 7000, this.mus, t, 'highpass');
  }
};
