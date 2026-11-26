// audio.js — Caldera Skies sounds, all WebAudio, no files.
// An engine hum that follows the throttle, a chime for rings, a beep for
// warnings, a thud for crashes and a small fanfare for a good landing.
// Everything is guarded: no AudioContext, no sound, no crash.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch (e) {
    ctx = null;
  }
  return ctx;
}

// Call from a user gesture (start button / first keypress).
export function startAudio() {
  const ac = ensure();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  if (!engineOsc) {
    engineOsc = ac.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    engineGain = ac.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ac.destination);
    engineOsc.start();
  }
}

export function setEngine(throttle, flying) {
  if (!ctx || !engineOsc || !engineGain) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(48 + throttle * 55, t, 0.1);
  engineGain.gain.setTargetAtTime(muted ? 0 : flying ? 0.035 + throttle * 0.05 : 0, t, 0.2);
}

function blip(freq, dur, type, vol, when) {
  const ac = ensure();
  if (!ac || muted) return;
  const t = ac.currentTime + (when || 0);
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol || 0.12, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(ac.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function ringChime() {
  blip(880, 0.25, 'sine', 0.14);
  blip(1318, 0.35, 'sine', 0.12, 0.08);
}

export function checkpointChime() {
  blip(660, 0.2, 'sine', 0.12);
  blip(990, 0.3, 'sine', 0.12, 0.07);
}

export function warnBeep() {
  blip(220, 0.18, 'square', 0.06);
}

export function crashThud() {
  const ac = ensure();
  if (!ac || muted) return;
  const t = ac.currentTime;
  const dur = 0.5;
  const buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const g = ac.createGain();
  g.gain.value = 0.25;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 300;
  src.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  src.start(t);
  blip(90, 0.5, 'sine', 0.2);
}

export function landingFanfare() {
  [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.3, 'sine', 0.12, i * 0.11));
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
