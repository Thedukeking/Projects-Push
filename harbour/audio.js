// Short synthesized tones. Nothing is fetched.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function setMuted(value) {
    muted = value;
  }

  function ac() {
    if (muted) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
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
    blip() { tone(660, 0.04, "sine", 0.03); },
    sail() { tone(420, 0.1, "sine", 0.045, 680); },
    leave() {
      tone(520, 0.12, "sine", 0.05, 760);
      noise(0.12, 0.04, 900);
    },
    bump() {
      tone(120, 0.09, "triangle", 0.06, 70);
      noise(0.1, 0.07, 220);
    },
    clink() { tone(980, 0.07, "sine", 0.035, 1400); },
    thaw() { tone(720, 0.1, "sine", 0.04, 1100); },
    win() {
      tone(523, 0.12, "sine", 0.05);
      setTimeout(() => tone(659, 0.12, "sine", 0.05), 90);
      setTimeout(() => tone(784, 0.2, "sine", 0.055), 180);
    },
    fail() { tone(360, 0.22, "sine", 0.05, 160); },
  };
}
