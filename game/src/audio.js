// audio.js — every sound is synthesized with WebAudio: engine hum that follows
// your speed, countdown beeps, item jingles, boost whoosh, spin wobble, and a
// bouncy little marimba loop. No audio files, nothing loaded over the network.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let musicTimer = null;
let musicStep = 0;

export function startAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 70;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 620;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();
  startMusicLoop();
}

function tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, gain = 0.14, freq = 1400) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start();
}

export function engineSound(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const target = racing ? 62 + Math.abs(speedRatio) * 165 : 55;
  engineOsc.frequency.setTargetAtTime(target, ctx.currentTime, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.035 : 0.012, ctx.currentTime, 0.1);
}

export const sfx = {
  countBeep: () => tone(440, 0.16, 'square', 0.1),
  goBeep: () => tone(880, 0.42, 'square', 0.13),
  pickup: () => { tone(660, 0.1, 'triangle', 0.16); tone(990, 0.14, 'triangle', 0.16, 0.08); },
  itemReady: () => { tone(784, 0.1, 'triangle', 0.15); tone(1175, 0.16, 'triangle', 0.15, 0.09); },
  boost: () => { noiseBurst(0.55, 0.16, 900); tone(300, 0.5, 'sawtooth', 0.06, 0, 900); },
  shell: () => tone(1200, 0.3, 'sine', 0.12, 0, 500),
  peel: () => tone(500, 0.18, 'sine', 0.12, 0, 240),
  shield: () => tone(520, 0.3, 'sine', 0.13, 0, 1040),
  star: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.15, i * 0.09)),
  hit: () => { noiseBurst(0.25, 0.2, 500); tone(220, 0.45, 'square', 0.1, 0, 90); },
  shieldBlock: () => tone(1560, 0.22, 'sine', 0.14, 0, 900),
  lap: () => { tone(587, 0.14, 'triangle', 0.16); tone(880, 0.2, 'triangle', 0.16, 0.12); },
  finish: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.34, 'triangle', 0.17, i * 0.15)),
  drift: () => noiseBurst(0.18, 0.05, 2400),
};

// A cheerful original loop: marimba-ish melody over a walking bass, 8 bars.
const MELODY = [523, 0, 659, 784, 0, 659, 587, 0, 523, 0, 587, 659, 784, 0, 0, 0,
  440, 0, 523, 587, 0, 523, 494, 0, 392, 0, 494, 587, 523, 0, 0, 0];
const BASS = [131, 196, 165, 196, 147, 196, 131, 196];
function startMusicLoop() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const note = MELODY[musicStep % MELODY.length];
    if (note) tone(note, 0.22, 'triangle', 0.055);
    if (musicStep % 4 === 0) tone(BASS[(musicStep / 4 | 0) % BASS.length], 0.4, 'sine', 0.09);
    musicStep++;
  }, 215);
}
