let ctx = null;
let enabled = true;

export function setSound(on) {
  enabled = on;
}

export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") ctx.resume();
}

function tone(freq, dur, type, gain, delay = 0) {
  if (!enabled || !ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function blip(kind) {
  if (!enabled) return;
  unlock();
  if (kind === "move") tone(540, 0.07, "sine", 0.05);
  else if (kind === "bump") tone(150, 0.07, "triangle", 0.045);
  else if (kind === "berry") {
    tone(760, 0.08, "sine", 0.055);
    tone(1020, 0.1, "sine", 0.045, 0.06);
  } else if (kind === "win") {
    [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.13, "sine", 0.055, i * 0.09));
  }
}

export function buzz(kind) {
  if (!enabled || typeof navigator.vibrate !== "function") return;
  const pattern = {
    move: 10,
    bump: 18,
    berry: [8, 28, 10],
    win: [12, 36, 12, 36, 20],
  }[kind] || 10;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* some browsers throw if vibration is blocked */
  }
}
