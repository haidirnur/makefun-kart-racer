// WebAudio synth: engine hum, item jingles and a breezy marimba loop.
// Everything is generated — no audio files, starts on first user input.
let ctx = null, master = null, engine = null, engineGain = null, musicTimer = null, step = 0;
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, -1];

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 70;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engine.connect(filter); filter.connect(engineGain); engineGain.connect(master);
  engine.start();
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const note = MELODY[step % MELODY.length]; step++;
    if (note >= 0) tone(SCALE[note], 0.22, 'triangle', 0.10);
    if (step % 4 === 0) tone(131, 0.4, 'sine', 0.12);
    if (step % 2 === 0) noise(0.03, 0.015);
  }, 235);
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
}
function noise(dur, vol) {
  if (!ctx) return;
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(g); g.connect(master); src.start();
}
export function engineSound(speedRatio, racing) {
  if (!ctx || !engine) return;
  engine.frequency.value = 65 + Math.abs(speedRatio) * 165;
  engineGain.gain.value = racing ? 0.035 + Math.abs(speedRatio) * 0.03 : 0;
}
export const sfx = {
  count: () => tone(440, 0.16, 'square', 0.14),
  go: () => { tone(880, 0.4, 'square', 0.18); tone(1320, 0.4, 'triangle', 0.12); },
  item: () => { tone(660, 0.1, 'triangle', 0.16); setTimeout(() => tone(990, 0.14, 'triangle', 0.16), 80); },
  boost: () => tone(300, 0.35, 'sawtooth', 0.10, 900),
  hit: () => { noise(0.25, 0.2); tone(220, 0.3, 'square', 0.12, 90); },
  lap: () => { tone(784, 0.14, 'triangle', 0.16); setTimeout(() => tone(1047, 0.2, 'triangle', 0.16), 110); },
  finish: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.18), i * 140)),
};
