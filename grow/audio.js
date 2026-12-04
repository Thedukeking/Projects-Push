"use strict";

/* Small synthesized tones. Nothing is fetched. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GrowAudio = api;
})(typeof self !== "undefined" ? self : this, function () {
  let ctx = null;
  let muted = false;

  function ac() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, delay, slide) {
    if (muted) return;
    const a = ac();
    if (!a) return;
    const t = a.currentTime + (delay || 0);
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  return {
    setMuted: function (m) { muted = !!m; },
    resume: function () { try { ac(); } catch (e) { /* autoplay */ } },
    ui: function () { tone(620, 0.04, "sine", 0.02); },
    grow: function () {
      tone(392, 0.09, "sine", 0.045);
      tone(588, 0.11, "triangle", 0.025, 0.03);
    },
    dew: function () {
      tone(880, 0.12, "sine", 0.04);
      tone(1320, 0.16, "sine", 0.025, 0.05);
    },
    branch: function () {
      tone(523, 0.1, "sine", 0.035);
      tone(784, 0.14, "triangle", 0.025, 0.04);
    },
    burst: function () { tone(440, 0.16, "sine", 0.04, 0, 880); },
    shield: function () { tone(220, 0.14, "triangle", 0.04, 0, 140); },
    fail: function () {
      tone(311, 0.18, "triangle", 0.04);
      tone(196, 0.28, "sine", 0.035, 0.06);
    },
    win: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        tone(f, 0.2, "sine", 0.04, i * 0.08);
      });
    },
  };
});
