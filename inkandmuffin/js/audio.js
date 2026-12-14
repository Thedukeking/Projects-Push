// Short cosy tones. No audio files. Music is a quiet loop with its own switch.

export function createAudio(getPrefs) {
  let ctx = null;
  let musicTimer = null;
  let step = 0;

  function ac() {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, delay = 0) {
    if (!getPrefs().sound) return;
    try {
      const c = ac();
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.value = freq;
      const t = c.currentTime + delay;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {
      /* autoplay or a missing context should never break the game */
    }
  }

  function noise(dur, gain) {
    if (!getPrefs().sound) return;
    try {
      const c = ac();
      const n = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, n, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      const g = c.createGain();
      g.gain.value = gain;
      src.connect(filter);
      filter.connect(g);
      g.connect(c.destination);
      src.start();
    } catch {
      /* ignore */
    }
  }

  const play = {
    tap() { tone(520, 0.06, "sine", 0.05); },
    pop() { tone(340, 0.08, "triangle", 0.07); tone(520, 0.1, "sine", 0.04, 0.04); },
    merge() { tone(480, 0.09, "triangle", 0.08); tone(720, 0.12, "sine", 0.05, 0.06); },
    lucky() { tone(660, 0.1, "sine", 0.06); tone(880, 0.14, "sine", 0.05, 0.08); tone(1180, 0.16, "triangle", 0.03, 0.14); },
    order() { tone(523, 0.12, "triangle", 0.07); tone(659, 0.14, "triangle", 0.06, 0.1); tone(784, 0.2, "sine", 0.05, 0.18); },
    repair() { noise(0.18, 0.08); tone(880, 0.16, "sine", 0.04, 0.08); tone(1320, 0.2, "triangle", 0.03, 0.16); },
    perfect() { tone(523, 0.12, "triangle", 0.06); tone(659, 0.14, "triangle", 0.06, 0.1); tone(784, 0.16, "sine", 0.05, 0.2); tone(1046, 0.28, "sine", 0.04, 0.3); },
    coin() { tone(980, 0.08, "square", 0.03); tone(1310, 0.12, "sine", 0.05, 0.06); },
    reveal() { tone(700, 0.1, "sine", 0.05); tone(1050, 0.16, "triangle", 0.04, 0.08); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, "triangle", 0.06, i * 0.12)); },
    nope() { tone(220, 0.08, "sine", 0.04); },
    jar() { tone(420, 0.08, "sine", 0.05); tone(640, 0.12, "triangle", 0.04, 0.06); },
    // A soft shutter click, timed with the camera flash.
    photo() { setTimeout(() => { noise(0.05, 0.07); tone(1600, 0.03, "square", 0.015, 0.02); }, 1480); },
  };

  function startMusic() {
    if (musicTimer || !getPrefs().music) return;
    const notes = [262, 294, 330, 392, 330, 294, 349, 330];
    musicTimer = setInterval(() => {
      if (!getPrefs().music) return;
      try {
        const c = ac();
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "triangle";
        o.frequency.value = notes[step % notes.length];
        step += 1;
        const t = c.currentTime;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.012, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        o.connect(g);
        g.connect(c.destination);
        o.start(t);
        o.stop(t + 0.5);
      } catch {
        /* ignore */
      }
    }, 700);
  }

  function stopMusic() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
  }

  function syncMusic() {
    if (getPrefs().music) startMusic();
    else stopMusic();
  }

  return {
    unlock() {
      try { ac(); } catch { /* ignore */ }
      syncMusic();
    },
    play(name) {
      if (play[name]) play[name]();
    },
    syncMusic,
  };
}
