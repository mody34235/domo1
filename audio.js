/* ═══════════════════════════════════════════════════
   MuseAI — audio.js
   Web Audio Synthesis Engine — Per-Instrument Module
   Realistic piano, drums, guitar, violin, synth, etc.
═══════════════════════════════════════════════════ */

// ── STATE ─────────────────────────────────────────
let audioCtx        = null;
let masterGain      = null;
let reverbSend      = null;
let analyserNode    = null;
let isPlaying       = false;
let playTimeout     = null;
let songSchedule    = [];
let songStartTime   = 0;
let songDuration    = 0;
let tempoMult       = 1.0;
let playStyle       = 'full';
let animFrame       = null;
let currentSongData = null;
let activeInstruments = new Set();
let isMuted         = false;
let currentVol      = 0.72;
let pauseOffset     = 0;
let currentBPM      = 120;

// ── NOTE TABLES ───────────────────────────────────
const SEMITONES = {
  'C':0,'C#':1,'Db':1,'D':2,'D#':3,'Eb':3,
  'E':4,'F':5,'F#':6,'Gb':6,'G':7,'G#':8,
  'Ab':8,'A':9,'A#':10,'Bb':10,'B':11
};

const CHORD_SHAPES = {
  '':    [0,4,7],
  'm':   [0,3,7],
  '7':   [0,4,7,10],
  'm7':  [0,3,7,10],
  'maj7':[0,4,7,11],
  'M7':  [0,4,7,11],
  'dim': [0,3,6],
  'dim7':[0,3,6,9],
  'aug': [0,4,8],
  'sus2':[0,2,7],
  'sus4':[0,5,7],
  '9':   [0,4,7,10,14],
  'maj9':[0,4,7,11,14],
  'm9':  [0,3,7,10,14],
  'add9':[0,4,7,14],
  '6':   [0,4,7,9],
  'm6':  [0,3,7,9],
  '11':  [0,4,7,10,14,17],
  '13':  [0,4,7,10,14,21]
};

// ── MATH HELPERS ─────────────────────────────────
function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function noteToMidi(note, oct) { return (oct + 1) * 12 + (SEMITONES[note] || 0); }

function parseChord(name) {
  const s = String(name || 'C').replace(/[()\/\\s]/g,'').trim();
  const m = s.match(/^([A-G][#b]?)/);
  if (!m) return { root:'C', intervals:[0,4,7] };
  const root = m[1];
  const quality = s.slice(root.length) || '';
  return { root, intervals: CHORD_SHAPES[quality] || CHORD_SHAPES[''] };
}

function parseBPM(str) {
  const m = String(str||'').match(/(\d{2,3})/);
  const bpm = m ? parseInt(m[1]) : 120;
  return Math.min(Math.max(bpm, 55), 200);
}

// ── AUDIO CONTEXT INIT ───────────────────────────
function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  // Master chain: masterGain → compressor → reverb send → analyser → destination
  masterGain = audioCtx.createGain();
  masterGain.gain.value = currentVol;

  const comp = audioCtx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 10;
  comp.ratio.value = 3;
  comp.attack.value = 0.003;
  comp.release.value = 0.18;
  masterGain.connect(comp);

  analyserNode = audioCtx.createAnalyser();
  analyserNode.fftSize = 1024;
  comp.connect(analyserNode);
  analyserNode.connect(audioCtx.destination);

  // Reverb (convolution impulse)
  reverbSend = audioCtx.createConvolver();
  const irLen = audioCtx.sampleRate * 2.2;
  const ir    = audioCtx.createBuffer(2, irLen, audioCtx.sampleRate);
  for (let ch=0; ch<2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i=0; i<irLen; i++)
      d[i] = (Math.random()*2-1) * Math.pow(1 - i/irLen, 3.0) * (ch===0 ? 1 : 0.85);
  }
  reverbSend.buffer = ir;
  const revGain = audioCtx.createGain();
  revGain.gain.value = 0.14;
  masterGain.connect(revGain);
  revGain.connect(reverbSend);
  reverbSend.connect(analyserNode);
}

// ── PRIMITIVE TONE BUILDER ───────────────────────
// Precise ADSR envelope on a single oscillator node
function tone(freq, start, dur, type, peak,
              attack=0.008, decay=0.12, sustain=0.55, release=0.18, detune=0) {
  if (!audioCtx || peak <= 0) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.connect(g); g.connect(masterGain);
  o.type = type;
  o.frequency.value = freq;
  if (detune) o.detune.value = detune;
  const end = start + dur;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak,           start + attack);
  g.gain.linearRampToValueAtTime(peak * sustain, start + attack + decay);
  g.gain.setValueAtTime(peak * sustain,           Math.max(start + attack + decay, end - release));
  g.gain.exponentialRampToValueAtTime(0.0001,     end + 0.01);
  o.start(start);
  o.stop(end + 0.06);
}

// Filtered noise burst — used for drums, breath, attack transients
function noiseBurst(start, dur, vol, filterType, filterFreq, filterQ=1.0) {
  if (!audioCtx || vol <= 0) return;
  const len = Math.ceil(audioCtx.sampleRate * (dur + 0.03));
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const d   = buf.getChannelData(0);
  for (let i=0; i<len; i++) d[i] = Math.random()*2-1;
  const src    = audioCtx.createBufferSource();
  const filt   = audioCtx.createBiquadFilter();
  const g      = audioCtx.createGain();
  filt.type          = filterType;
  filt.frequency.value = filterFreq;
  filt.Q.value       = filterQ;
  src.buffer = buf;
  src.connect(filt); filt.connect(g); g.connect(masterGain);
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.start(start); src.stop(start + dur + 0.04);
}

// ════════════════════════════════════════════════════
// ── INSTRUMENT SYNTHS ──
// Each instrument has a unique timbre: waveform, ADSR, harmonics
// ════════════════════════════════════════════════════

// ── PIANO ─────────────────────────────────────────
// Simulated with triangle fundamental + 3 harmonic partials
// Short attack (hammer), medium decay, low sustain — concert grand feel
function playPianoNote(midi, start, dur, vel=0.9) {
  const freq = midiToFreq(midi);
  const v    = vel * 0.32;
  // Fundamental — warm triangle
  tone(freq,     start, dur,       'triangle', v,    0.003, 0.18, 0.28, 0.20);
  // 2nd partial (octave) — adds brightness
  tone(freq*2,   start, dur*0.55,  'sine',     v*0.28, 0.002, 0.10, 0.15, 0.10);
  // 3rd partial — piano character
  tone(freq*3,   start, dur*0.32,  'sine',     v*0.12, 0.002, 0.07, 0.08, 0.07);
  // Hammer transient noise
  noiseBurst(start, 0.018, v*0.18, 'bandpass', freq*2, 8);
}

function playPiano(rootMidi, intervals, start, dur) {
  // Strum delay — slight humanization per finger
  intervals.forEach((iv, i) => {
    playPianoNote(rootMidi + iv, start + i*0.022, dur * 0.88, 0.82 + i*0.04);
  });
  // Bass octave — left hand deep note
  playPianoNote(rootMidi - 12, start, dur * 0.92, 0.95);
  playPianoNote(rootMidi - 24, start, dur * 0.5,  0.55);
}

// ── ACOUSTIC GUITAR ───────────────────────────────
// Karplus-Strong inspired: pluck transient + fast decay sawtooth
function playGuitarNote(midi, start, dur, vel=0.8) {
  const freq = midiToFreq(midi);
  const v = vel;
  // Pluck attack: bandpass noise burst at string frequency
  noiseBurst(start, 0.025, v*0.20, 'bandpass', freq, 14);
  // String body — sawtooth decays quickly (guitar has short sustain)
  tone(freq,   start+0.008, dur*0.70, 'sawtooth', v*0.16, 0.001, 0.06, 0.38, 0.22);
  // 2nd harmonic
  tone(freq*2, start+0.010, dur*0.40, 'sine',     v*0.06, 0.001, 0.04, 0.18, 0.12);
}

function playGuitar(rootMidi, intervals, start, dur) {
  // Downstroke strum: low strings first, slight timing offset per string
  intervals.forEach((iv, i) => {
    playGuitarNote(rootMidi + iv, start + i*0.020, dur*0.78, 0.75 + Math.random()*0.1);
  });
  // Low E bass thump
  tone(midiToFreq(rootMidi-12), start, dur*0.52, 'triangle', 0.24, 0.002, 0.06, 0.30, 0.14);
}

// ── BASS GUITAR ───────────────────────────────────
// Deep sawtooth pluck, strong fundamental, finger noise
function playBassGuitar(rootMidi, start, dur) {
  const bFreq = midiToFreq(rootMidi - 12);
  // Pluck body
  tone(bFreq,   start, dur*0.82, 'sawtooth', 0.38, 0.004, 0.08, 0.55, 0.18);
  // Sub bass
  tone(bFreq/2, start, dur*0.45, 'sine',     0.20, 0.003, 0.06, 0.35, 0.12);
  // Finger click
  noiseBurst(start, 0.02, 0.10, 'lowpass', 600);
  // Walking note (halfway through bar)
  const walk = rootMidi - 12 + 2; // step up 2 semitones
  tone(midiToFreq(walk), start + dur*0.52, dur*0.40, 'sawtooth', 0.28, 0.003, 0.06, 0.45, 0.14);
}

// ── DRUMS ─────────────────────────────────────────
// Each drum fully synthesized with unique character:

function drumKick(t) {
  // Sine sweep: 160Hz → 42Hz in 90ms (thump)
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.connect(g); g.connect(masterGain);
  o.type = 'sine';
  o.frequency.setValueAtTime(160, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.09);
  g.gain.setValueAtTime(0.92, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
  o.start(t); o.stop(t + 0.30);
  // Click transient
  noiseBurst(t, 0.012, 0.22, 'lowpass', 180);
}

function drumSnare(t) {
  // Pitched body (200Hz triangle)
  tone(200, t, 0.07, 'triangle', 0.28, 0.001, 0.015, 0.05, 0.03);
  // Snare wire noise: two noise bursts at different frequencies
  noiseBurst(t, 0.14, 0.40, 'bandpass', 2800, 0.6);
  noiseBurst(t, 0.08, 0.22, 'highpass', 4500, 1.0);
  // Crack transient
  noiseBurst(t, 0.006, 0.35, 'bandpass', 1200, 3);
}

function drumHihatClosed(t) {
  noiseBurst(t, 0.038, 0.18, 'highpass', 9500, 0.8);
  noiseBurst(t, 0.020, 0.10, 'bandpass', 12000, 2.0);
}

function drumHihatOpen(t) {
  noiseBurst(t, 0.22, 0.16, 'highpass', 8800, 0.7);
  noiseBurst(t, 0.12, 0.10, 'bandpass', 11000, 1.5);
}

function drumRide(t) {
  // Bell tone + shimmer
  tone(midiToFreq(83), t, 0.35, 'sine', 0.08, 0.001, 0.04, 0.4, 0.18);
  tone(midiToFreq(90), t, 0.18, 'sine', 0.04, 0.001, 0.03, 0.2, 0.10);
  noiseBurst(t, 0.06, 0.06, 'highpass', 10500);
}

function drumCrash(t) {
  noiseBurst(t, 0.55, 0.22, 'bandpass', 7000, 0.4);
  noiseBurst(t, 0.30, 0.14, 'highpass', 9000);
  tone(midiToFreq(72), t, 0.40, 'sine', 0.06, 0.001, 0.05, 0.25, 0.20);
}

// Genre-specific drum patterns — returns array of {pos:0..1, type}
function getDrumPattern(genre, mood) {
  const g = (genre||'').toLowerCase();
  const m = (mood||'').toLowerCase();

  if (g.includes('jazz')) {
    // Jazz: ride-driven, swing feel, brushy snare
    return [
      {pos:0,    type:'ride'},    {pos:0.33,  type:'ride'},
      {pos:0.50, type:'ride'},    {pos:0.83,  type:'ride'},
      {pos:0,    type:'kick'},    {pos:0.58,  type:'kick'},
      {pos:0.25, type:'snare'},   {pos:0.75,  type:'snare'},
      {pos:0.5,  type:'hihat'}
    ];
  } else if (g.includes('hip') || g.includes('lo-fi') || g.includes('r&b') || g.includes('trap')) {
    // Hip-hop: heavy kick, snare 2&4, 16th hat pattern
    return [
      {pos:0,    type:'kick'},    {pos:0.375, type:'kick'},
      {pos:0.5,  type:'snare'},   {pos:0.875, type:'snare'},
      {pos:0,    type:'hihat'},   {pos:0.125, type:'hihat'},
      {pos:0.25, type:'hihat'},   {pos:0.375, type:'openhat'},
      {pos:0.5,  type:'hihat'},   {pos:0.625, type:'hihat'},
      {pos:0.75, type:'hihat'},   {pos:0.875, type:'hihat'}
    ];
  } else if (g.includes('rock') || g.includes('metal') || g.includes('punk')) {
    // Rock: double kick, 8th hats, crash on 1
    return [
      {pos:0,    type:'crash'},
      {pos:0,    type:'kick'},    {pos:0.25,  type:'kick'},
      {pos:0.5,  type:'kick'},    {pos:0.75,  type:'kick'},
      {pos:0.5,  type:'snare'},
      {pos:0,    type:'hihat'},   {pos:0.125, type:'hihat'},
      {pos:0.25, type:'hihat'},   {pos:0.375, type:'hihat'},
      {pos:0.5,  type:'hihat'},   {pos:0.625, type:'hihat'},
      {pos:0.75, type:'hihat'},   {pos:0.875, type:'hihat'}
    ];
  } else if (g.includes('electronic') || g.includes('dance') || g.includes('edm')) {
    // Four-on-the-floor
    return [
      {pos:0,    type:'kick'},    {pos:0.25,  type:'kick'},
      {pos:0.5,  type:'kick'},    {pos:0.75,  type:'kick'},
      {pos:0.25, type:'snare'},   {pos:0.75,  type:'snare'},
      {pos:0,    type:'openhat'}, {pos:0.125, type:'hihat'},
      {pos:0.25, type:'openhat'}, {pos:0.375, type:'hihat'},
      {pos:0.5,  type:'openhat'}, {pos:0.625, type:'hihat'},
      {pos:0.75, type:'openhat'}, {pos:0.875, type:'hihat'}
    ];
  } else if (g.includes('latin') || g.includes('bossa') || g.includes('reggae')) {
    return [
      {pos:0,    type:'kick'},    {pos:0.5,   type:'kick'},
      {pos:0.25, type:'snare'},   {pos:0.625, type:'snare'},
      {pos:0,    type:'ride'},    {pos:0.25,  type:'ride'},
      {pos:0.375,type:'ride'},    {pos:0.5,   type:'ride'},
      {pos:0.75, type:'ride'},    {pos:0.875, type:'ride'},
      {pos:0.125,type:'hihat'},   {pos:0.625, type:'hihat'}
    ];
  } else {
    // Default Pop — kick 1&3, snare 2&4, eighth hats
    const energetic = m.includes('epic') || m.includes('euphoric') || m.includes('angry');
    return [
      {pos:0,    type:'kick'},
      {pos:energetic?0.25:0.5, type: energetic?'kick':'kick'},
      {pos:0.5,  type:'kick'},
      {pos:0.25, type:'snare'},
      {pos:0.75, type:'snare'},
      {pos:0,    type:'hihat'},   {pos:0.125, type:'hihat'},
      {pos:0.25, type:'hihat'},   {pos:0.375, type:'hihat'},
      {pos:0.5,  type:'hihat'},   {pos:0.625, type:'hihat'},
      {pos:0.75, type:'hihat'},   {pos:0.875, type:'hihat'}
    ];
  }
}

function playDrums(start, beatDur, genre, mood) {
  const pattern = getDrumPattern(genre, mood);
  pattern.forEach(hit => {
    const t = start + hit.pos * beatDur;
    switch(hit.type) {
      case 'kick':    drumKick(t); break;
      case 'snare':   drumSnare(t); break;
      case 'hihat':   drumHihatClosed(t); break;
      case 'openhat': drumHihatOpen(t); break;
      case 'ride':    drumRide(t); break;
      case 'crash':   drumCrash(t); break;
    }
  });
}

// ── VIOLIN ─────────────────────────────────────────
// Bowed string: long bow attack, bright sawtooth, rich harmonics
function playViolin(rootMidi, intervals, start, dur) {
  intervals.slice(0, 3).forEach((iv, i) => {
    const freq = midiToFreq(rootMidi + iv);
    tone(freq,    start + i*0.035, dur*0.92, 'sawtooth', 0.16, 0.14, 0.16, 0.78, 0.18);
    tone(freq*1.5,start + i*0.035, dur*0.65, 'sine',     0.05, 0.18, 0.10, 0.50, 0.12);
    tone(freq*2,  start + i*0.035, dur*0.40, 'sine',     0.03, 0.18, 0.07, 0.30, 0.08);
  });
}

// ── CELLO ──────────────────────────────────────────
// Dark warm low register, very slow bow attack
function playCello(rootMidi, intervals, start, dur) {
  intervals.slice(0, 2).forEach((iv, i) => {
    const freq = midiToFreq(rootMidi - 12 + iv);
    tone(freq,   start, dur*0.96, 'sawtooth', 0.18, 0.22, 0.20, 0.82, 0.22);
    tone(freq*2, start, dur*0.70, 'sine',     0.05, 0.24, 0.12, 0.45, 0.14);
  });
}

// ── SYNTHESIZER ────────────────────────────────────
// Dual detuned oscillators, fat and wide electronic pad sound
function playSynth(rootMidi, intervals, start, dur) {
  intervals.forEach((iv) => {
    const freq = midiToFreq(rootMidi + iv);
    // Detuned pair (±10 cents) for chorus effect
    tone(freq, start, dur*0.94, 'sawtooth', 0.14, 0.025, 0.10, 0.72, 0.14, -10);
    tone(freq, start, dur*0.94, 'sawtooth', 0.11, 0.025, 0.10, 0.72, 0.14, +10);
    // Sub octave
    tone(freq*0.5, start, dur*0.80, 'sine', 0.16, 0.018, 0.08, 0.60, 0.12);
    // Bright square for edge
    tone(freq, start, dur*0.50, 'square', 0.05, 0.010, 0.06, 0.30, 0.10);
  });
}

// ── TRUMPET ────────────────────────────────────────
// Bright brass: fast attack, sawtooth + square harmonics
function playTrumpet(rootMidi, start, dur) {
  const freq = midiToFreq(rootMidi + 12); // Trumpet sounds an octave up
  tone(freq,   start, dur*0.80, 'sawtooth', 0.20, 0.018, 0.05, 0.68, 0.14);
  tone(freq*2, start, dur*0.55, 'square',   0.07, 0.018, 0.04, 0.35, 0.10);
  tone(freq*3, start, dur*0.30, 'sine',     0.03, 0.018, 0.03, 0.18, 0.07);
  noiseBurst(start, 0.022, 0.08, 'bandpass', freq*1.4, 4);
}

// ── FLUTE ──────────────────────────────────────────
// Pure breathy tone: sine dominant, airy noise, high register
function playFlute(rootMidi, start, dur) {
  const freq = midiToFreq(rootMidi + 24); // High register
  tone(freq,    start, dur*0.90, 'sine',  0.20, 0.065, 0.10, 0.82, 0.18);
  tone(freq*2,  start, dur*0.55, 'sine',  0.06, 0.08,  0.07, 0.50, 0.12);
  // Breath noise — bandpass around fundamental
  noiseBurst(start, 0.06, 0.055, 'bandpass', freq*1.3, 5);
  // Soft vibrato shimmer (3rd partial)
  tone(freq*1.5, start + dur*0.15, dur*0.65, 'sine', 0.03, 0.08, 0.06, 0.40, 0.10);
}

// ── MASTER CHORD EVENT DISPATCHER ────────────────
// Reads activeInstruments set and fires the right synths
function playChordEvent(ev, startAt) {
  if (!audioCtx) return;
  const { root, intervals } = parseChord(ev.chord);
  const rootMidi = noteToMidi(root, 4);
  const dur      = ev.duration;
  const genre    = ev.genre || '';
  const mood     = ev.mood  || '';
  const inst     = activeInstruments;

  // ── Chord instruments ──
  if (inst.has('Piano')) {
    playPiano(rootMidi, intervals, startAt, dur);
  }

  if (inst.has('Acoustic Guitar')) {
    if (playStyle === 'arp') {
      // Arp guitar — individual notes in sequence
      intervals.forEach((iv, i) => {
        const freq = midiToFreq(rootMidi + iv);
        const t = startAt + i * (dur / (intervals.length + 1));
        noiseBurst(t, 0.022, 0.16, 'bandpass', freq, 12);
        tone(freq, t+0.01, dur*0.45, 'sawtooth', 0.13, 0.001, 0.04, 0.35, 0.18);
      });
      tone(midiToFreq(rootMidi-12), startAt, dur*0.42, 'triangle', 0.20, 0.002, 0.05, 0.28, 0.12);
    } else {
      playGuitar(rootMidi, intervals, startAt, dur);
    }
  }

  if (inst.has('Violin'))     playViolin(rootMidi, intervals, startAt, dur);
  if (inst.has('Cello'))      playCello(rootMidi, intervals, startAt, dur);
  if (inst.has('Synthesizer'))playSynth(rootMidi, intervals, startAt, dur);
  if (inst.has('Trumpet'))    playTrumpet(rootMidi, startAt, dur);
  if (inst.has('Flute'))      playFlute(rootMidi, startAt, dur);

  // ── Bass layer ──
  if (inst.has('Bass Guitar')) {
    playBassGuitar(rootMidi, startAt, dur);
  } else {
    // Auto-generate bass even if no bass instrument, at lower volume
    const bassVol = inst.has('Piano') ? 0.0 : 0.18; // Piano already has bass
    if (bassVol > 0) {
      tone(midiToFreq(rootMidi-24), startAt, dur*0.80, 'sine', bassVol, 0.003, 0.07, 0.48, 0.14);
    }
  }

  // ── Drums ──
  if (inst.has('Drums')) {
    playDrums(startAt, dur, genre, mood);
  }

  // ── Fallback: if zero chord instruments selected, use piano ──
  const chordInsts = ['Piano','Acoustic Guitar','Violin','Cello','Synthesizer'];
  const hasChord   = chordInsts.some(i => inst.has(i));
  if (!hasChord) {
    playPiano(rootMidi, intervals, startAt, dur);
  }
}

// ── SCHEDULE BUILDER ─────────────────────────────
function buildSchedule(data) {
  if (!data || !data.chords || !data.chords.length) return;
  songSchedule = [];
  currentBPM   = parseBPM(data.tempo);
  const beatSec      = (60 / currentBPM) / tempoMult;
  const beatsPerBar  = 4;
  const totalLoops   = 4;
  let t = 0;
  for (let loop=0; loop<totalLoops; loop++) {
    data.chords.forEach(c => {
      const dur = beatSec * beatsPerBar;
      songSchedule.push({
        chord:    c.chord,
        startTime: t,
        duration: dur,
        genre:    data.genre || '',
        mood:     data.mood  || ''
      });
      t += dur;
    });
  }
  songDuration = t;
  const el = document.getElementById('timeTotal');
  if (el) el.textContent = fmtTime(songDuration);
}

// ── PLAYER CONTROLS ──────────────────────────────
function buildMusicPlayer(data) {
  currentSongData = data;

  // Read selected instruments from UI
  activeInstruments = new Set(
    Array.from(document.querySelectorAll('#instrumentGrid .inst-pill.selected'))
      .map(p => p.dataset.inst)
  );
  if (activeInstruments.size === 0) {
    activeInstruments = new Set(['Piano', 'Drums']);
  }

  const card = document.getElementById('musicPlayerCard');
  if (card) card.style.display = 'block';

  const bpm      = parseBPM(data.tempo);
  const instList = Array.from(activeInstruments).join(' · ');
  const titleEl  = document.getElementById('playerTitle');
  const subEl    = document.getElementById('playerSub');
  const playBtn  = document.getElementById('playBtn');
  if (titleEl) titleEl.textContent = data.title || 'Generated Song';
  if (subEl)   subEl.textContent   = `${data.songKey || ''} · ${bpm} BPM · ${instList}`;
  if (playBtn) playBtn.disabled    = false;

  stopMusic();
  buildSchedule(data);
}

function fmtTime(s) {
  const m = Math.floor(s/60);
  return m + ':' + String(Math.floor(s%60)).padStart(2,'0');
}

function togglePlay() {
  if (!currentSongData) return;
  initAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  isPlaying ? pauseMusic() : startMusic();
}

function startMusic() {
  if (!currentSongData) return;
  initAudio();
  buildSchedule(currentSongData);
  isPlaying = true;

  const pb  = document.getElementById('playBtn');
  const idm = document.getElementById('playerIdleMsg');
  if (pb)  pb.textContent  = '⏸';
  if (idm) idm.style.display = 'none';

  songStartTime = audioCtx.currentTime - pauseOffset;

  songSchedule.forEach(ev => {
    const absStart = songStartTime + ev.startTime;
    if (absStart > audioCtx.currentTime - 0.05) {
      playChordEvent(ev, Math.max(absStart, audioCtx.currentTime + 0.03));
    }
  });

  const remaining = (songDuration - pauseOffset) * 1000;
  playTimeout = setTimeout(() => {
    pauseOffset = 0;
    if (isPlaying) startMusic();
  }, remaining);

  drawVisualizer();
}

function pauseMusic() {
  isPlaying = false;
  pauseOffset = Math.min(audioCtx.currentTime - songStartTime, songDuration);
  clearTimeout(playTimeout);
  const pb = document.getElementById('playBtn');
  if (pb) pb.textContent = '▶';
  masterGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.07);
  setTimeout(() => {
    if (!isPlaying && masterGain && audioCtx)
      masterGain.gain.setValueAtTime(currentVol, audioCtx.currentTime);
  }, 130);
  if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }
}

function stopMusic() {
  isPlaying   = false;
  pauseOffset = 0;
  clearTimeout(playTimeout);
  if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }
  const pb = document.getElementById('playBtn');
  const pf = document.getElementById('progressFill');
  const te = document.getElementById('timeElapsed');
  if (pb) pb.textContent  = '▶';
  if (pf) pf.style.width  = '0%';
  if (te) te.textContent  = '0:00';
  if (masterGain && audioCtx) {
    masterGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.07);
    setTimeout(() => {
      if (masterGain && audioCtx)
        masterGain.gain.setValueAtTime(currentVol, audioCtx.currentTime);
    }, 130);
  }
  clearCanvas();
}

function setVolume(val) {
  currentVol = val / 100;
  if (masterGain && audioCtx && !isMuted)
    masterGain.gain.setValueAtTime(currentVol, audioCtx.currentTime);
}

function toggleMute() {
  isMuted = !isMuted;
  const vi = document.querySelector('.vol-icon');
  if (vi) vi.textContent = isMuted ? '🔇' : '🔊';
  if (masterGain && audioCtx)
    masterGain.gain.setValueAtTime(isMuted ? 0 : currentVol, audioCtx.currentTime);
}

function setTempo(mult, el) {
  tempoMult = mult;
  document.querySelectorAll('.tempo-chip').forEach(c => {
    if (['0.6×','1×','1.4×','1.8×'].includes(c.textContent))
      c.classList.remove('active-tempo');
  });
  if (el) el.classList.add('active-tempo');
  if (isPlaying) { pauseOffset=0; stopMusic(); startMusic(); }
  else if (currentSongData) buildSchedule(currentSongData);
}

function setStyle(style, el) {
  playStyle = style;
  document.querySelectorAll('.tempo-chip').forEach(c => {
    if (['Arp','Full','Melody'].includes(c.textContent))
      c.classList.remove('active-tempo');
  });
  if (el) el.classList.add('active-tempo');
  if (isPlaying) { pauseOffset=0; stopMusic(); startMusic(); }
}

function seekMusic(e) {
  if (!currentSongData || !songDuration) return;
  const ratio = Math.max(0, Math.min(1, e.offsetX / e.currentTarget.offsetWidth));
  const newOff = ratio * songDuration;
  if (isPlaying) { pauseOffset=newOff; stopMusic(); pauseOffset=newOff; startMusic(); }
  else {
    pauseOffset = newOff;
    const pf = document.getElementById('progressFill');
    const te = document.getElementById('timeElapsed');
    if (pf) pf.style.width    = (ratio*100)+'%';
    if (te) te.textContent    = fmtTime(newOff);
  }
}

// ── DUAL VISUALIZER ──────────────────────────────
// Bottom: frequency spectrum bars; Center: waveform line
function drawVisualizer() {
  const canvas = document.getElementById('playerCanvas');
  if (!canvas || !analyserNode) return;
  const ctx2d = canvas.getContext('2d');
  const dpr   = window.devicePixelRatio || 1;
  canvas.width  = canvas.offsetWidth  * dpr;
  canvas.height = canvas.offsetHeight * dpr;

  const bufLen   = analyserNode.frequencyBinCount;
  const freqData = new Uint8Array(bufLen);
  const waveData = new Uint8Array(analyserNode.fftSize);

  function draw() {
    if (!isPlaying) return;
    animFrame = requestAnimationFrame(draw);

    // Update progress bar
    if (audioCtx && songStartTime && songDuration) {
      const elapsed = Math.min(audioCtx.currentTime - songStartTime, songDuration);
      const pf = document.getElementById('progressFill');
      const te = document.getElementById('timeElapsed');
      if (pf) pf.style.width = (elapsed/songDuration*100)+'%';
      if (te) te.textContent = fmtTime(elapsed);
    }

    const W = canvas.width, H = canvas.height;
    analyserNode.getByteFrequencyData(freqData);
    analyserNode.getByteTimeDomainData(waveData);
    ctx2d.clearRect(0,0,W,H);

    // Frequency bars — bottom 70% of canvas
    const barCount = Math.min(bufLen, 80);
    const barW     = W / barCount;
    for (let i=0; i<barCount; i++) {
      const v    = freqData[i] / 255;
      const h    = v * H * 0.72;
      const hue  = 255 + v*75;   // purple → pink
      const alpha= 0.45 + v*0.55;
      ctx2d.fillStyle = `hsla(${hue},72%,62%,${alpha})`;
      ctx2d.fillRect(i*barW, H-h, Math.max(barW-1.5, 1), h);
    }

    // Waveform line — centre
    ctx2d.beginPath();
    ctx2d.strokeStyle = 'rgba(192,132,252,0.6)';
    ctx2d.lineWidth   = 1.8 * dpr;
    const sliceW = W / waveData.length;
    for (let i=0; i<waveData.length; i++) {
      const y = (waveData[i]/128) * H*0.32 + H*0.12;
      i===0 ? ctx2d.moveTo(i*sliceW, y) : ctx2d.lineTo(i*sliceW, y);
    }
    ctx2d.stroke();
  }
  draw();
}

function clearCanvas() {
  const canvas = document.getElementById('playerCanvas');
  if (!canvas) return;
  canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  const msg = document.getElementById('playerIdleMsg');
  if (msg) msg.style.display = '';
}
