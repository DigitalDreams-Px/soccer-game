// audio.js — every sound is synthesised live with WebAudio: no audio
// files are shipped, so the game stays a handful of small text files.
// Whistle, kick thump, crowd roar and a goal jingle, all from oscillators
// and filtered noise. Created lazily on the first user gesture.

let ctx = null;
let muted = false;
let noiseBuffer = null;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const len = ctx.sampleRate * 1.2;
  noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return ctx;
}

// Call from any key or click handler so the browser allows sound.
export function unlockAudio() {
  const ac = ensureContext();
  if (ac && ac.state === 'suspended') ac.resume();
}

function tone(freq, dur, type, gain, when = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, gain, filterFreq, when = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac || !noiseBuffer) return;
  const t0 = ac.currentTime + when;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export function playKick() {
  tone(150, 0.12, 'sine', 0.5);
  noise(0.08, 0.25, 900);
}

export function playWhistle(long) {
  tone(2350, long ? 0.9 : 0.35, 'square', 0.12);
  tone(2480, long ? 0.9 : 0.35, 'square', 0.08);
}

export function playCheer() {
  noise(1.8, 0.5, 700);
  noise(1.4, 0.3, 1400, 0.1);
}

export function playGoalJingle() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.3, i * 0.11));
  playCheer();
}

export function playClick() {
  tone(880, 0.06, 'triangle', 0.15);
}
