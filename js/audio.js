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

// ---------------------------------------------------------------------------
// Original compositions. Each lead token = one 16th step; 16 steps = one bar.
// '-' sustains, '.' rests.  Styles were studied from classic arcade-fighter
// hero themes (heroic fanfare in Mixolydian, stoic minor-key motif with a rising
// fourth, bright syncopated major riff) -- the melodies themselves are new.
// chords: type+root, M major / m minor / 7 dominant / d diminished.
// ---------------------------------------------------------------------------
const CHT = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], d: [0, 3, 6] };
const chs = s => s.trim().split(/\s+/).map(x => [+x.slice(1), x[0]]);
const bars = (...b) => mel(b.join(' '));
const BASS = {
  drive:  [1,0,1,0,2,0,1,0,1,0,1,0,2,0,3,0],
  gallop: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,2,1],
  sync:   [1,0,0,1,0,0,2,0,1,0,0,1,0,0,3,0],
  half:   [1,0,2,0,1,0,2,0,1,0,2,0,1,0,3,0],
  mars:   [1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0] // quarter-note pulse, 30 steps = one 5/4 bar
};
const DRUM = {
  rock:  { k: [0,3,8,10], s: [4,12], h: 2 },
  drive: { k: [0,4,8,10,12], s: [4,12], h: 1, open: [14] },
  boss:  { k: [0,2,4,6,8,10,12,14], s: [4,12], h: 1, open: [6,14] },
  half:  { k: [0,8], s: [], h: 0 }
};

// ---- STAGE 1  CORAL COAST: bright, syncopated major riff (D major) ----
const S1A = [
  'F#5 . . F#5 . . A5 . D6 - - . A5 . . .',
  'E5 . . E5 . . G5 . C#6 - - . G5 . . .',
  'D5 . . D5 . . F#5 . B5 - - . F#5 . A5 -',
  'G5 - - . B5 - - . A5 . G5 . F#5 . E5 .'];
const S1B = [
  'B5 . B5 . D6 . B5 . G5 . B5 . D6 - - .',
  'C#6 . C#6 . E6 . C#6 . A5 . C#6 . E6 - - .',
  'A5 . A5 . C#6 . A5 . F#5 . A5 . C#6 - B5 -',
  'D6 - - . B5 - - . F#5 - A5 - B5 - - -'];
// ---- STAGE 2  BIO HIVE: stoic minor motif, rising fourth then stepwise fall (E minor) ----
const S2A = [
  'B4 . E5 . . . G5 . F#5 . E5 . . . B4 .',
  'B4 . E5 . . . G5 . A5 - - - B5 - - -',
  'A5 . G5 . E5 . G5 . C5 . E5 . G5 . E5 .',
  'F#5 - - . A5 - - . D6 - C6 - A5 - F#5 -'];
const S2B = [
  'E6 - - . C6 . A5 . E6 - - . C6 . A5 .',
  'D6 - - . B5 . G5 . D6 - - . B5 . G5 .',
  'E6 - D6 - C6 - G5 - E5 - G5 - C6 - - -',
  'D#6 . F#6 . B6 - - - A6 - G#6 - F#6 - D#6 -'];
// ---- STAGE 3  ORBITAL CITADEL: heroic fanfare, I - bVII - IV (G mixolydian) ----
const S3A = [
  'D5 . . D5 G5 - - - - - B5 - D6 - - -',
  'C5 . . C5 F5 - - - - - A5 - C6 - - -',
  'G5 . . G5 C6 - - - - - E6 - G6 - - -',
  'F6 - E6 - D6 - B5 - G5 . B5 . D6 - - -'];
const S3B = [
  'B5 - - . E6 - - . G6 - F#6 - E6 - - -',
  'G5 - - . C6 - - . E6 - D6 - C6 - - -',
  'D6 - - . G6 - - . B6 - A6 - G6 - - -',
  'F#6 - E6 - D6 - A5 - D6 . F#6 . A6 - - -'];

const SONGS = {
  // ---- TITLE: opening 4 bars of Holst's "Mars, the Bringer of War" (public domain, 1914).
  // 5/4 col-legno ostinato on G, quiet; 6 steps per beat (spb 30) so the triplet fits.
  title: {
    bpm: 126, sub: 6, spb: 30, arp: null, bass: 'mars', drum: null,
    dyn: [0.5, 0.68, 0.85, 1],            // per-bar loudness: crescendo across the 4 bars
    pad: [[], [43], [43, 48], [43, 48, 49]], // per-bar sustained low tones (MIDI), stacking up; bar 4 adds the Db clash
    chords: chs('m43 m43 m43 m43'),
    lead: bars('G3 . G3 . G3 . G3 . . . . . G3 . . . . . G3 . . G3 . . G3 . . . . .',
      'G3 . G3 . G3 . G3 . . . . . G3 . . . . . G3 . . G3 . . G3 . . . . .',
      'G3 . G3 . G3 . G3 . . . . . G3 . . . . . G3 . . G3 . . G3 . . . . .',
      'G3 . G3 . G3 . G3 . . . . . G3 . . . . . G3 . . G3 . . G3 . . . . .')
  },
  s1: {
    bpm: 150, arp: 'stab', bass: 'sync', drum: 'rock',
    chords: chs('M38 M45 m47 M43 M38 M45 m47 745  M43 M45 m42 m47 M43 M45 M38 M45'),
    lead: bars(...S1A,
      S1A[0], S1A[1], S1A[2], 'A5 - - . G5 . F#5 . E5 . F#5 . G5 . A5 .',
      ...S1B,
      S1B[0], S1B[1], 'D6 - - . F#6 - - . E6 . D6 . A5 . F#5 .', 'E5 . E5 . G5 . A5 . C#6 - - - - . A5 .')
  },
  s2: {
    bpm: 138, arp: 'arp', bass: 'drive', drum: 'drive',
    chords: chs('m40 m40 M36 M38 m40 M43 M36 747  m45 M43 M36 747 m45 M43 M41 747'),
    lead: bars(...S2A,
      S2A[0], 'D5 . G5 . . . B5 . A5 . G5 . . . D5 .', 'E5 . G5 . C6 . B5 . G5 . E5 . G5 . C6 .',
      'B5 - A5 - G#5 - F#5 - D#5 . F#5 . B5 - - -',
      ...S2B,
      S2B[0], S2B[1], 'A5 . C6 . F6 - - . E6 . D6 . C6 . A5 .', 'B5 . B5 . D#6 . F#6 . B6 - - - - - - -')
  },
  s3: {
    bpm: 132, arp: 'pulse', bass: 'drive', drum: 'drive',
    chords: chs('M43 M41 M48 M43 M43 M41 M48 M38  m40 M48 M43 M38 m40 M48 M38 M43'),
    lead: bars(...S3A,
      S3A[0], S3A[1], 'E6 - - . G6 - - . E6 - C6 - G5 - - -', 'A5 . A5 . D6 - - . C6 . B5 . A5 . F#5 .',
      ...S3B,
      'E6 . E6 . G6 . B6 . A6 - G6 - E6 - - -', 'C6 . C6 . E6 . G6 . F6 - E6 - C6 - - -',
      'D6 . D6 . F#6 . A6 . B6 - A6 - F#6 - D6 -', 'G6 - - - - - - - D6 . D6 . D6 - - .')
  },
  // ---- STAGE 4  MAGMA HIVE: harder minor, flat-two menace (C minor), 16th gallop bass ----
  s4: {
    bpm: 152, arp: 'arp', bass: 'gallop', drum: 'drive',
    chords: chs('m36 M37 m36 M34 m36 M44 M34 743  m41 M44 M39 M43 m41 M37 743 m36'),
    lead: bars(
      'G4 . C5 . Eb5 . G5 . F5 . Eb5 . C5 . G4 .',
      'Ab4 . Db5 . F5 . Ab5 . G5 . F5 . Db5 . Ab4 .',
      'G4 . C5 . Eb5 . G5 . C6 - - - B5 - - -',
      'Bb5 - A5 - G5 - F5 - D5 . F5 . Bb5 - - -',
      'G4 . C5 . Eb5 . G5 . F5 . Eb5 . C5 . G4 .',
      'Eb5 . Ab5 . C6 . Eb6 . D6 . C6 . Ab5 . Eb5 .',
      'D5 . F5 . Bb5 . D6 . C6 . Bb5 . F5 . D5 .',
      'B5 . D6 . G6 - - . F6 - Eb6 - D6 - B5 -',
      'C6 - - . F6 - - . Ab6 - G6 - F6 - C6 -',
      'C6 - - . Eb6 - - . Ab6 - G6 - Eb6 - C6 -',
      'Bb5 . Eb6 . G6 . Bb6 . Ab6 - G6 - Eb6 - - -',
      'D6 . G6 . B6 - - . D6 . B5 . G5 . D5 .',
      'C6 - - . F6 - - . Ab6 - G6 - F6 - C6 -',
      'F6 - - . Ab6 - - . Db6 - F6 - Ab6 - - -',
      'G5 . B5 . D6 . F6 . G6 . F6 . D6 . B5 .',
      'C6 - - - - - - - G5 . G5 . C6 - - .')
  },
  // ---- STAGE 5  OMEGA CITADEL: grand finale, minor fanfare to a major lift (D minor) ----
  s5: {
    bpm: 160, arp: 'pulse', bass: 'gallop', drum: 'drive',
    chords: chs('m38 M46 M48 m38 m38 M46 745 745  m43 M41 M46 745 m43 M41 745 m38'),
    lead: bars(
      'A4 . . A4 D5 - - - - - F5 - A5 - - -',
      'Bb4 . . Bb4 D5 - - - - - F5 - Bb5 - - -',
      'C5 . . C5 E5 - - - - - G5 - C6 - - -',
      'D6 - C6 - A5 - F5 - A5 . D6 . F6 - - -',
      'F6 . F6 . E6 . D6 . C6 . D6 . E6 - - -',
      'D6 . D6 . C6 . Bb5 . A5 . Bb5 . C6 - - -',
      'E6 . E6 . A6 - - . G6 . F6 . E6 . C#6 .',
      'A5 . C#6 . E6 . A6 . G6 - E6 - C#6 - A5 -',
      'D6 - - . G6 - - . Bb6 - A6 - G6 - D6 -',
      'C6 - - . F6 - - . A6 - G6 - F6 - C6 -',
      'D6 . F6 . Bb6 - - . A6 . G6 . F6 . D6 .',
      'E6 - - . A6 - - . G6 . E6 . C#6 . E6 .',
      'Bb6 . Bb6 . A6 . G6 . F6 . G6 . A6 - - -',
      'A6 . A6 . G6 . F6 . E6 . F6 . G6 - - -',
      'A6 . G6 . F6 . E6 . D6 . C#6 . E6 . A5 .',
      'D6 - - - - - - - A5 . A5 . D6 - - .')
  },
  // ---- BOSS THEMES (one per boss design) ----
  boss0: {  // Iron Leviathan: relentless E phrygian
    bpm: 168, arp: 'pulse', bass: 'gallop', drum: 'boss',
    chords: chs('m40 M41 m40 M41 m40 M43 M41 747'),
    lead: bars(
      'E5 E5 . B4 E5 . G5 . F5 . E5 . B4 . E5 .',
      'F5 F5 . C5 F5 . A5 . G5 . F5 . C5 . F5 .',
      'E5 E5 . B4 E5 . G5 . B5 - - . G5 . E5 .',
      'C6 - - . A5 - - . F5 . A5 . C6 - B5 -',
      'E5 E5 . B4 E5 . G5 . F5 . E5 . B4 . E5 .',
      'G5 G5 . D5 G5 . B5 . A5 . G5 . D5 . G5 .',
      'A5 - G5 - F5 - E5 - F5 . G5 . A5 - - -',
      'B5 . A5 . G#5 . F#5 . D#5 . F#5 . B5 - - -')
  },
  boss1: {  // Hive Queen: creeping A minor / diminished
    bpm: 172, arp: 'arp', bass: 'gallop', drum: 'boss',
    chords: chs('m45 m45 d47 740 m45 M41 d47 740'),
    lead: bars(
      'A5 . . A5 . C6 . B5 . A5 . E5 . A5 . .',
      'A5 . . A5 . C6 . E6 . D6 . C6 . B5 . A5',
      'B5 . . B5 . D6 . F6 . E6 . D6 . C6 . B5',
      'G#5 . B5 . E6 - - . D6 . B5 . G#5 - - -',
      'E6 . E6 . D6 . C6 . B5 . C6 . D6 . E6 .',
      'F6 . F6 . E6 . D6 . C6 . D6 . E6 . F6 .',
      'D6 . F6 . B6 - - . A6 . F6 . D6 . B5 .',
      'E6 - - . G#5 . B5 . E6 . G#6 . E6 - - -')
  },
  boss2: {  // Overmind Citadel: epic G minor with brass stabs
    bpm: 176, arp: 'pulse', bass: 'gallop', drum: 'boss',
    chords: chs('m43 M39 M46 M38 m43 M39 m36 738'),
    lead: bars(
      'D5 D5 . D5 G5 - - . Bb5 - - . D6 - - -',
      'Eb5 Eb5 . Eb5 G5 - - . Bb5 - - . Eb6 - - -',
      'D5 D5 . D5 F5 - - . Bb5 - - . D6 - - -',
      'F#5 . A5 . D6 - - . C6 . A5 . F#5 . D5 .',
      'G6 - F6 - D6 - Bb5 - G5 . Bb5 . D6 - - -',
      'Eb6 - D6 - Bb5 - G5 - Eb5 . G5 . Bb5 - - -',
      'C6 . Eb6 . G6 - - . F6 . Eb6 . D6 . C6 .',
      'D6 . F#6 . A6 - - . G6 . F#6 . D6 - - -')
  },
  boss3: {  // Magma Hive Queen: F phrygian-dominant, furious
    bpm: 184, arp: 'arp', bass: 'gallop', drum: 'boss',
    chords: chs('m41 M42 m41 M42 m41 M44 M42 736'),
    lead: bars(
      'F5 F5 . C5 F5 . Ab5 . G5 . F5 . C5 . F5 .',
      'Gb5 Gb5 . Db5 Gb5 . Bb5 . Ab5 . Gb5 . Db5 . Gb5 .',
      'F5 F5 . C5 F5 . Ab5 . C6 - - . Ab5 . F5 .',
      'Db6 - - . Bb5 - - . Gb5 . Bb5 . Db6 - C6 -',
      'F6 . F6 . Eb6 . Db6 . C6 . Db6 . Eb6 . F6 .',
      'Eb6 . Eb6 . Db6 . C6 . Ab5 . C6 . Eb6 - - -',
      'Gb6 - F6 - Eb6 - Db6 - Bb5 . Db6 . Gb6 - - -',
      'E5 . G5 . Bb5 . C6 . E6 - - . C6 . G5 .')
  },
  boss4: {  // Omega Overmind: final showdown, D minor, relentless fanfare
    bpm: 188, arp: 'pulse', bass: 'gallop', drum: 'boss',
    chords: chs('m38 M46 M48 745 m38 M46 m43 745'),
    lead: bars(
      'D5 D5 . D5 A5 - - . D6 - - . F6 - - -',
      'Bb4 Bb4 . Bb4 F5 - - . Bb5 - - . D6 - - -',
      'C5 C5 . C5 G5 - - . C6 - - . E6 - - -',
      'C#6 . E6 . A6 - - . G6 . E6 . C#6 . A5 .',
      'A6 - G6 - F6 - E6 - D6 . F6 . A6 - - -',
      'Bb6 - A6 - G6 - F6 - D6 . F6 . Bb6 - - -',
      'D6 . G6 . Bb6 - - . A6 . G6 . F6 . D6 .',
      'E6 . E6 . G6 . A6 . C#6 . E6 . A6 - - -')
  },
  shop: {
    bpm: 110, arp: 'arp', bass: 'half', drum: null, wave: 'triangle',
    chords: chs('M48 m45 M41 M43'),
    lead: mel(`C5 - E5 - G5 - E5 - C5 - E5 - G5 - - -
               A4 - C5 - E5 - C5 - A4 - C5 - E5 - - -
               F4 - A4 - C5 - A4 - F4 - A4 - C5 - - -
               G4 - B4 - D5 - F5 - E5 - D5 - B4 - - -`)
  }
};

const AU = {
  ctx: null, tempo: 1, pmul: 1, muted: false, song: null, step: 0, nextT: 0, lastShot: 0, pending: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.6; this.master.connect(c.destination);
    this.mus = c.createGain(); this.mus.gain.value = 0.5;
    const cp = this.comp = c.createDynamicsCompressor();
    cp.threshold.value = -20; cp.knee.value = 12; cp.ratio.value = 4; cp.attack.value = 0.004; cp.release.value = 0.2;
    this.mus.connect(cp); cp.connect(this.master);
    this.lbus = c.createGain(); this.lbus.connect(this.mus);
    this.dly = c.createDelay(1); const fb = c.createGain(), wet = c.createGain();
    fb.gain.value = 0.28; wet.gain.value = 0.2;
    this.lbus.connect(this.dly); this.dly.connect(fb); fb.connect(this.dly); this.dly.connect(wet); wet.connect(this.mus);
    // electric-guitar amp sim: highpass -> tanh distortion (4x oversampled) -> mid boost -> speaker-cab lowpass
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 4 + 0.12) - Math.tanh(0.12); }
    const amp = (dest, vol) => {
      const inp = c.createGain(), hp = c.createBiquadFilter(), sh = c.createWaveShaper(), pk = c.createBiquadFilter(), lp = c.createBiquadFilter(), out = c.createGain();
      hp.type = 'highpass'; hp.frequency.value = 110; sh.curve = curve; sh.oversample = '4x';
      pk.type = 'peaking'; pk.frequency.value = 1900; pk.Q.value = 0.9; pk.gain.value = 5;
      lp.type = 'lowpass'; lp.frequency.value = 4800; lp.Q.value = 0.7; out.gain.value = vol;
      inp.connect(hp); hp.connect(sh); sh.connect(pk); pk.connect(lp); lp.connect(out); out.connect(dest); return inp;
    };
    this.ampL = amp(this.lbus, 0.16); this.ampR = amp(this.mus, 0.13);
    this.fx = c.createGain(); this.fx.gain.value = 0.7; this.fx.connect(this.master);
    const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.nbuf = buf;
    setInterval(() => this.tick(), 25);
    if (this.pending) this.play(this.pending, this.pmul || 1);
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
  play(name, mul = 1) {
    this.pending = name; this.pmul = mul;
    if (!this.ctx) return;
    this.song = SONGS[name] || null; this.step = 0; this.nextT = this.ctx.currentTime + 0.06;
    this.tempo = mul;
    if (this.song) this.dly.delayTime.value = 60 / (this.song.bpm * mul) * 0.75;
  },
  stop() { this.song = null; this.pending = null; },
  tick() {
    const c = this.ctx; if (!c || !this.song) return;
    const s = this.song, sd = 60 / (s.bpm * (this.tempo || 1)) / (s.sub || 4);
    if (this.nextT < c.currentTime - 0.2) this.nextT = c.currentTime + 0.02; // tab was hidden
    while (this.nextT < c.currentTime + 0.15) {
      this.playStep(s, this.step, this.nextT, sd);
      this.nextT += sd; this.step = (this.step + 1) % s.lead.length;
    }
  },
  // lead voice: attack/decay envelope, delayed vibrato, detuned double
  leadNote(f, dur, t, wave) {
    const c = this.ctx, d = Math.max(dur, 0.1);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.connect(this.lbus);
    const mk = (fr, type, vol) => {
      const o = c.createOscillator(), v = c.createGain();
      o.type = type; o.frequency.value = fr; v.gain.value = vol;
      o.connect(v); v.connect(g); o.start(t); o.stop(t + d + 0.02); return o;
    };
    const o1 = mk(f, wave, 1);
    mk(f * 1.007, 'square', 0.4);
    if (d > 0.25) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(f * 0.009, t + Math.min(0.3, d));
      l.connect(lg); lg.connect(o1.frequency); l.start(t); l.stop(t + d + 0.02);
    }
  },
  // distorted guitar lead: scooped pick attack, sustain, delayed vibrato
  guitarLead(f, dur, t, dv = 1) {
    const c = this.ctx, d = Math.max(dur, 0.12), g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.55 * dv, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.38 * dv, t + 0.12);
    g.gain.setValueAtTime(0.38 * dv, t + Math.max(0.12, d - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.connect(this.ampL);
    const oscs = [['sawtooth', f, 1], ['square', f * 1.004, 0.35]].map(([type, fr, v]) => {
      const o = c.createOscillator(), vg = c.createGain();
      o.type = type; o.frequency.setValueAtTime(fr * 0.972, t); o.frequency.exponentialRampToValueAtTime(fr, t + 0.045);
      vg.gain.value = v; o.connect(vg); vg.connect(g); o.start(t); o.stop(t + d + 0.02); return o;
    });
    if (d > 0.25) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.011, t + Math.min(0.3, d));
      l.connect(lg); oscs.forEach(o => lg.connect(o.frequency)); l.start(t); l.stop(t + d + 0.02);
    }
    this.noise(0.02, 0.05, 3200, this.mus, t, 'bandpass'); // pick noise
  },
  // sustained low brass-like tone: slow swell over the whole bar, low-passed
  padNote(f, dur, t, dv = 1) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1400, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09 * dv, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(this.mus);
    for (const [type, fr] of [['sawtooth', f], ['sawtooth', f * 1.006], ['square', f / 2]]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = fr; o.connect(lp); o.start(t); o.stop(t + dur + 0.02);
    }
  },
  // power chord (root + fifth + octave); ring=false is a palm-muted chug
  powerChord(r, dur, t, ring) {
    const c = this.ctx, g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.003);
    if (ring) { g.gain.exponentialRampToValueAtTime(0.3, t + 0.2); g.gain.setValueAtTime(0.3, t + Math.max(0.2, dur - 0.05)); }
    g.gain.exponentialRampToValueAtTime(0.0001, t + (ring ? dur : Math.min(dur, 0.1)));
    g.connect(this.ampR);
    [r + 12, r + 19, r + 24].forEach((m, i) => {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mfreq(m) * (i === 1 ? 1.003 : 1);
      o.connect(g); o.start(t); o.stop(t + dur + 0.02);
    });
  },
  playStep(s, st, t, sd) {
    const SB = s.spb || 16, i = st % SB, bar = Math.floor(st / SB), tok = s.lead[st], L = s.lead.length;
    const ch = s.chords[bar % s.chords.length], tones = CHT[ch[1]];
    let r = ch[0]; while (r < 38) r += 12; while (r > 49) r -= 12;
    const base = 60 + (ch[0] % 12), dv = s.dyn ? s.dyn[bar % s.dyn.length] : 1;
    if (i === 0 && s.pad) for (const m of s.pad[bar % s.pad.length]) this.padNote(mfreq(m), sd * SB * 0.98, t, dv);
    if (tok !== '-' && tok !== '.') {
      let n = 1; while (n < SB && s.lead[(st + n) % L] === '-') n++;
      if (s.wave) this.leadNote(nfreq(tok), n * sd * 0.94, t, s.wave); else this.guitarLead(nfreq(tok), n * sd * 0.94, t, dv);
    }
    // harmony voice
    if (s.arp === 'arp') {
      const k = [0, 1, 2, 1][i & 3] % tones.length;
      this.tone(mfreq(base + tones[k]), sd * 0.8, 'square', 0.028, 0, this.mus, t);
    } else if (s.arp === 'stab') {
      if (!s.wave && (i === 2 || i === 6 || i === 10 || i === 14)) this.powerChord(r, sd * 2.2, t, true);
      else if (i === 2 || i === 6 || i === 10 || i === 14) tones.slice(0, 3).forEach(x => this.tone(mfreq(base + x), sd * 1.5, 'square', 0.03, 0, this.mus, t));
    } else if (s.arp === 'pulse') {
      if (i % 2 === 0 && !s.wave) this.powerChord(r, i % 4 === 0 ? sd * 1.7 : sd * 0.9, t, i % 8 === 0);
      else if (i % 2 === 0) tones.slice(0, 3).forEach(x => this.tone(mfreq(base + x - 12), sd * 1.4, 'sawtooth', 0.02, 0, this.mus, t));
    }
    // bass
    const bp = BASS[s.bass || 'drive'], bv = bp[i];
    if (bv) {
      const off = bv === 2 ? 12 : bv === 3 ? 7 : 0, bd = sd * (bp[(i + 1) % bp.length] ? 0.9 : 1.8), bf = mfreq(r + off);
      this.tone(bf, bd, 'triangle', 0.22 * dv, 0, this.mus, t);
      this.tone(bf, bd, 'sawtooth', 0.055 * dv, 0, this.mus, t);
    }
    // drums with a fill every 4th bar and a crash on the downbeat
    const dr = s.drum && DRUM[s.drum];
    if (!dr) return;
    const fill = (bar & 3) === 3 && i >= 12 && s.drum !== 'half';
    if (dr.k.includes(i)) this.tone(150, 0.14, 'sine', 0.45, 35, this.mus, t);
    if (fill) {
      if (i < 14) this.tone(i === 12 ? 200 : 155, 0.14, 'sine', 0.32, 80, this.mus, t);
      else { this.noise(0.12, 0.16, 1800, this.mus, t, 'bandpass'); this.tone(200, 0.08, 'triangle', 0.08, 120, this.mus, t); }
    } else if (dr.s.includes(i)) {
      this.noise(0.12, 0.15, 1800, this.mus, t, 'bandpass'); this.tone(200, 0.08, 'triangle', 0.08, 120, this.mus, t);
    }
    if (dr.open && dr.open.includes(i)) this.noise(0.16, 0.05, 7500, this.mus, t, 'highpass');
    else if (dr.h && i % dr.h === (dr.h === 1 ? 0 : 1 % dr.h) && !fill) this.noise(0.03, (i & 1) ? 0.03 : 0.045, 7000, this.mus, t, 'highpass');
    if (i === 0 && (bar & 3) === 0 && s.drum !== 'half') this.noise(0.6, 0.12, 5000, this.mus, t, 'highpass');
  }
};
