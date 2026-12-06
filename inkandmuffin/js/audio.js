// Soft pencil, page, and stamp sounds. Nothing is fetched.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function setMuted(value) {
    muted = value;
  }

  function ac() {
    if (muted) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slide) {
    const audio = ac();
    if (!audio) return;
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, freq) {
    const audio = ac();
    if (!audio) return;
    const n = Math.max(1, Math.floor(audio.sampleRate * dur));
    const buffer = audio.createBuffer(1, n, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = audio.createBufferSource();
    src.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = freq;
    const amp = audio.createGain();
    amp.gain.value = gain;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(audio.destination);
    src.start();
  }

  return {
    setMuted,
    pencil() {
      noise(0.045, 0.035, 1800);
      tone(520, 0.03, "triangle", 0.015);
    },
    page() {
      noise(0.18, 0.05, 700);
      tone(180, 0.12, "sine", 0.02, 90);
    },
    stamp() {
      noise(0.08, 0.06, 400);
      tone(220, 0.09, "triangle", 0.04, 140);
    },
    bump() {
      tone(110, 0.1, "triangle", 0.05, 60);
      noise(0.09, 0.05, 240);
    },
    sail() {
      tone(420, 0.14, "sine", 0.03, 640);
    },
    win() {
      tone(523, 0.1, "sine", 0.035);
      setTimeout(() => tone(659, 0.12, "sine", 0.035), 90);
      setTimeout(() => tone(784, 0.16, "sine", 0.03), 180);
    },
    fail() {
      tone(330, 0.2, "sine", 0.035, 180);
    },
  };
}
