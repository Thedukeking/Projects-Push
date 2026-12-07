let ctx = null;
let enabled = true;
let hapticsOn = true;

export function setSound(on) {
  enabled = on;
}

export function setHaptics(on) {
  hapticsOn = on;
}

export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") ctx.resume();
}

function tone(freq, dur, type, gain, delay = 0, slide) {
  if (!enabled || !ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

function whoosh() {
  if (!enabled || !ctx) return;
  const t = ctx.currentTime;
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.12, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(900, t);
  filter.frequency.exponentialRampToValueAtTime(280, t + 0.12);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.04, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  src.start(t);
  src.stop(t + 0.13);
}

export function blip(kind) {
  if (!enabled) return;
  unlock();
  if (kind === "move") whoosh();
  else if (kind === "bump") tone(180, 0.09, "sine", 0.04, 0, 90);
  else if (kind === "berry") {
    tone(880, 0.09, "sine", 0.045);
    tone(1174, 0.12, "sine", 0.035, 0.07);
  } else if (kind === "star") tone(1320, 0.07, "triangle", 0.03);
  else if (kind === "win") {
    [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.16, "sine", 0.04, i * 0.1));
  }
}

export function buzz(kind) {
  if (!hapticsOn || kind !== "bump" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(12);
  } catch {
    /* vibration can be blocked */
  }
}
