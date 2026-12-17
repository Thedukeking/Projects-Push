/* Glow Garden: rough playable test. Shapes only, no art. */
(function () {
  "use strict";
  var C = window.GGCore;
  var KEY = "glowgarden.test.v1";
  var OIL = 3;
  var qs = new URLSearchParams(location.search);
  var DEBUG = qs.has("debug");

  var el = {
    level: document.getElementById("level"),
    oil: document.getElementById("oil"),
    mirrors: document.getElementById("mirrors"),
    board: document.getElementById("board"),
    canvas: document.getElementById("canvas"),
    panel: document.getElementById("panel"),
    panelTitle: document.getElementById("panel-title"),
    stars: document.getElementById("stars"),
    panelText: document.getElementById("panel-text"),
    panelBtn: document.getElementById("panel-btn"),
    msg: document.getElementById("msg"),
    light: document.getElementById("light"),
    clear: document.getElementById("clear"),
    debug: document.getElementById("debug")
  };
  var ctx = el.canvas.getContext("2d");

  function loadSave() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || "{}"); return { level: s.level || 1, best: s.best || {} }; }
    catch (e) { return { level: 1, best: {} }; }
  }
  function writeSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
  var save = loadSave();

  var S = { level: 1, lv: null, mir: null, oil: OIL, tries: 0, phase: "placing", beam: null, beamProg: 0, beamAlpha: 0, cs: 40, timer: 0, raf: 0 };

  function used() { var u = 0; for (var i = 0; i < S.mir.length; i++) if (S.mir[i]) u++; return u; }

  function startLevel(L) {
    cancelAnimationFrame(S.raf); clearTimeout(S.timer);
    S.level = L;
    S.lv = C.generate(L);
    S.mir = new Int8Array(S.lv.size * S.lv.size);
    S.oil = OIL; S.tries = 0; S.phase = "placing"; S.beam = null; S.beamProg = 0; S.beamAlpha = 0;
    el.panel.hidden = true;
    document.querySelector(".actions").hidden = false;
    el.msg.hidden = false;
    msg(L <= 2 ? "Tap squares to place mirrors, then light the lamp." : "");
    layout(); hud(); draw();
  }

  function msg(t) { el.msg.textContent = t; }

  function hud() {
    el.level.textContent = "Level " + S.level;
    var h = "";
    for (var i = 0; i < OIL; i++) h += '<span class="drop' + (i < S.oil ? "" : " used") + '"></span>';
    el.oil.innerHTML = h;
    el.mirrors.textContent = "Mirrors " + used() + "/" + S.lv.budget;
    var busy = S.phase === "animating" || S.phase === "won" || S.phase === "failed";
    el.light.disabled = busy;
    el.clear.disabled = busy;
    if (DEBUG) {
      el.debug.hidden = false;
      var p = C.params(S.level);
      el.debug.textContent = "seed glowgarden:" + S.level + ":" + S.lv.attempt + "  size " + S.lv.size + "x" + S.lv.size +
        "\nmirrors " + S.lv.budget + " (designed " + p.mirrors + ")  lanterns " + S.lv.lanternCount +
        "\nsolutions " + (S.lv.unique ? "1 (unique)" : "2+") + "  solver nodes " + S.lv.nodes;
    }
  }

  function layout() {
    var n = S.lv.size;
    var w = Math.min(el.board.clientWidth || 360, 460);
    var cs = Math.floor(w / n);
    S.cs = cs;
    var px = cs * n, dpr = window.devicePixelRatio || 1;
    el.canvas.style.width = px + "px";
    el.canvas.style.height = px + "px";
    el.canvas.width = Math.round(px * dpr);
    el.canvas.height = Math.round(px * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---------- drawing ----------
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function glow(cx, cy, r, color, alpha) {
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, "rgba(" + color + "," + alpha + ")");
    g.addColorStop(1, "rgba(" + color + ",0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }

  function litSet() {
    var set = {};
    if (!S.beam || S.beamAlpha <= 0) return set;
    S.beam.lit.forEach(function (c) { if (S.beam.litAt[c] <= S.beamProg) set[c] = true; });
    return set;
  }

  function draw() {
    var lv = S.lv, n = lv.size, cs = S.cs, W = cs * n;
    ctx.clearRect(0, 0, W, W);
    rr(0, 0, W, W, cs * 0.35); ctx.fillStyle = "#121829"; ctx.fill();
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      rr(x * cs + 2, y * cs + 2, cs - 4, cs - 4, cs * 0.22);
      ctx.fillStyle = (x + y) % 2 ? "#18203a" : "#1a2340";
      ctx.fill();
    }
    var lit = litSet();
    for (var c = 0; c < n * n; c++) {
      var k = lv.cells[c], cx = (c % n + 0.5) * cs, cy = (((c / n) | 0) + 0.5) * cs;
      if (k === C.BLOCK) drawHedge(cx, cy, cs);
      if (S.mir[c]) drawMirror(cx, cy, cs, S.mir[c]);
    }
    drawBeam();
    for (c = 0; c < n * n; c++) {
      var k2 = lv.cells[c], x2 = (c % n + 0.5) * cs, y2 = (((c / n) | 0) + 0.5) * cs;
      if (k2 === C.LANTERN) drawLantern(x2, y2, cs, !!lit[c] || S.phase === "won");
      if (k2 === C.LAMP) drawLamp(x2, y2, cs, lv.lamp.d);
    }
  }

  function drawHedge(cx, cy, cs) {
    var r = cs * 0.2;
    ctx.fillStyle = "#2a5444";
    [[-0.17, 0.08], [0.17, 0.08], [0, -0.1]].forEach(function (o) { ctx.beginPath(); ctx.arc(cx + o[0] * cs, cy + o[1] * cs, r, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = "#3b7460";
    [[-0.2, 0.02], [0.13, 0.02], [-0.04, -0.15]].forEach(function (o) { ctx.beginPath(); ctx.arc(cx + o[0] * cs, cy + o[1] * cs, r * 0.45, 0, Math.PI * 2); ctx.fill(); });
  }

  function drawMirror(cx, cy, cs, type) {
    var a = cs * 0.3, s = type === 1 ? 1 : -1;
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(170, 185, 255, 0.7)";
    ctx.shadowBlur = cs * 0.25;
    ctx.strokeStyle = "#cfd6ff";
    ctx.lineWidth = cs * 0.13;
    ctx.beginPath(); ctx.moveTo(cx - a, cy + a * s); ctx.lineTo(cx + a, cy - a * s); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = cs * 0.035;
    ctx.beginPath(); ctx.moveTo(cx - a * 0.7, cy + a * 0.7 * s); ctx.lineTo(cx + a * 0.3, cy - a * 0.3 * s); ctx.stroke();
    ctx.restore();
  }

  function drawLantern(cx, cy, cs, on) {
    if (on) glow(cx, cy, cs * 0.85, "255,196,110", 0.55);
    ctx.strokeStyle = on ? "#c9934a" : "#5b5478";
    ctx.lineWidth = cs * 0.04; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(cx, cy - cs * 0.36); ctx.lineTo(cx, cy - cs * 0.26); ctx.stroke();
    rr(cx - cs * 0.12, cy - cs * 0.28, cs * 0.24, cs * 0.07, cs * 0.03);
    ctx.fillStyle = on ? "#c9934a" : "#4a4466"; ctx.fill();
    rr(cx - cs * 0.17, cy - cs * 0.22, cs * 0.34, cs * 0.42, cs * 0.13);
    ctx.fillStyle = on ? "#ffd889" : "#2b2742"; ctx.fill();
    ctx.lineWidth = cs * 0.035; ctx.strokeStyle = on ? "#fff0c8" : "#6f6694"; ctx.stroke();
    if (on) { ctx.fillStyle = "rgba(255,255,240,0.9)"; ctx.beginPath(); ctx.arc(cx, cy, cs * 0.06, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = "#6f6694"; ctx.beginPath(); ctx.arc(cx - cs * 0.06, cy - cs * 0.02, cs * 0.022, 0, Math.PI * 2); ctx.arc(cx + cs * 0.06, cy - cs * 0.02, cs * 0.022, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawLamp(cx, cy, cs, d) {
    glow(cx, cy, cs * 0.95, "255,190,100", 0.5);
    var dx = C.DX[d], dy = C.DY[d];
    ctx.fillStyle = "#ffcf7f";
    ctx.beginPath();
    ctx.moveTo(cx + dx * cs * 0.42, cy + dy * cs * 0.42);
    ctx.lineTo(cx + dx * cs * 0.18 - dy * cs * 0.14, cy + dy * cs * 0.18 + dx * cs * 0.14);
    ctx.lineTo(cx + dx * cs * 0.18 + dy * cs * 0.14, cy + dy * cs * 0.18 - dx * cs * 0.14);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, cs * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd98f"; ctx.fill();
    ctx.lineWidth = cs * 0.04; ctx.strokeStyle = "#fff3d6"; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - cs * 0.06, cy - cs * 0.06, cs * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fill();
  }

  function beamPoints(limit) {
    var pts = S.beam.points, out = [pts[0]], acc = 0;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (acc + len >= limit) { var t = len ? (limit - acc) / len : 0; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); return out; }
      acc += len; out.push(b);
    }
    return out;
  }

  function drawBeam() {
    if (!S.beam || S.beamAlpha <= 0) return;
    var cs = S.cs, n = S.lv.size, pts = beamPoints(S.beamProg), A = S.beamAlpha;
    ctx.save();
    rr(0, 0, cs * n, cs * n, cs * 0.35); ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    function path() {
      ctx.beginPath();
      pts.forEach(function (q, i) { var X = q[0] * cs, Y = q[1] * cs; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
    }
    // soft outer glow ribbon
    ctx.shadowColor = "rgba(255, 170, 80, " + (0.9 * A) + ")";
    ctx.shadowBlur = cs * 0.7;
    ctx.strokeStyle = "rgba(255, 180, 95, " + (0.28 * A) + ")";
    ctx.lineWidth = cs * 0.34;
    path(); ctx.stroke();
    // warm body
    ctx.shadowBlur = cs * 0.3;
    ctx.strokeStyle = "rgba(255, 205, 130, " + (0.45 * A) + ")";
    ctx.lineWidth = cs * 0.16;
    path(); ctx.stroke();
    // gentle bright core
    ctx.shadowBlur = cs * 0.12;
    ctx.shadowColor = "rgba(255, 230, 180, " + A + ")";
    ctx.strokeStyle = "rgba(255, 246, 225, " + (0.8 * A) + ")";
    ctx.lineWidth = cs * 0.055;
    path(); ctx.stroke();
    ctx.shadowBlur = 0;
    var h = pts[pts.length - 1];
    if (S.phase === "animating") glow(h[0] * cs, h[1] * cs, cs * 0.45, "255,230,170", 0.8 * A);
    ctx.restore();
  }

  // ---------- input ----------
  function cellAt(clientX, clientY) {
    var r = el.canvas.getBoundingClientRect();
    var x = Math.floor((clientX - r.left) / S.cs), y = Math.floor((clientY - r.top) / S.cs);
    if (x < 0 || y < 0 || x >= S.lv.size || y >= S.lv.size) return -1;
    return y * S.lv.size + x;
  }

  function hideBeam() { clearTimeout(S.timer); S.beam = null; S.beamAlpha = 0; S.phase = "placing"; }

  function tap(c) {
    if (c < 0) return;
    if (S.phase === "showing") hideBeam();
    if (S.phase !== "placing") return;
    if (S.lv.cells[c] !== C.EMPTY) return;
    var m = S.mir[c];
    if (m === 0) {
      if (used() >= S.lv.budget) { msg("All " + S.lv.budget + " mirrors are placed. Tap one to turn or remove it."); draw(); return; }
      S.mir[c] = 1;
    } else S.mir[c] = m === 1 ? 2 : 0;
    msg("");
    hud(); draw();
  }

  el.canvas.addEventListener("click", function (e) { tap(cellAt(e.clientX, e.clientY)); });

  el.clear.addEventListener("click", function () {
    if (S.phase === "showing") hideBeam();
    if (S.phase !== "placing") return;
    S.mir.fill(0); msg(""); hud(); draw();
  });

  el.light.addEventListener("click", function () {
    if (S.phase === "showing") hideBeam();
    if (S.phase !== "placing" || S.oil <= 0) return;
    S.oil--; S.tries++;
    S.beam = C.trace(S.lv, S.mir);
    S.beamProg = 0; S.beamAlpha = 1; S.phase = "animating";
    msg(""); hud();
    var total = S.beam.length, dur = Math.max(700, total * 110), t0 = performance.now();
    function frame(now) {
      var t = Math.min(1, (now - t0) / dur);
      S.beamProg = total * t;
      draw();
      if (t < 1) { S.raf = requestAnimationFrame(frame); return; }
      finishTry();
    }
    S.raf = requestAnimationFrame(frame);
  });

  function finishTry() {
    var b = S.beam, missing = S.lv.lanternCount - b.lit.length;
    if (b.won) {
      S.phase = "won";
      var stars = Math.max(1, 4 - S.tries);
      if (!save.best[S.level] || save.best[S.level] < stars) save.best[S.level] = stars;
      save.level = Math.max(save.level, S.level + 1);
      writeSave();
      hud(); draw();
      S.timer = setTimeout(function () {
        showPanel("The garden glows!", stars, S.tries === 1 ? "Solved on the first try." : "Solved on try " + S.tries + ".", "Next level", function () { startLevel(S.level + 1); });
      }, 450);
      return;
    }
    if (S.oil <= 0) {
      S.phase = "failed";
      hud(); draw();
      S.timer = setTimeout(function () {
        showPanel("Out of oil", -1, missing + (missing === 1 ? " lantern" : " lanterns") + " stayed dark. Try this garden again.", "Retry", function () { startLevel(S.level); });
      }, 900);
      return;
    }
    S.phase = "showing";
    msg(missing + (missing === 1 ? " lantern" : " lanterns") + " still dark. " + S.oil + (S.oil === 1 ? " drop" : " drops") + " of oil left.");
    hud(); draw();
    S.timer = setTimeout(function () {
      var t0 = performance.now();
      function fade(now) {
        if (S.phase !== "showing") return;
        S.beamAlpha = Math.max(0, 1 - (now - t0) / 450);
        draw();
        if (S.beamAlpha > 0) S.raf = requestAnimationFrame(fade); else { S.beam = null; S.phase = "placing"; draw(); }
      }
      S.raf = requestAnimationFrame(fade);
    }, 2600);
  }

  function showPanel(title, stars, text, btn, onClick) {
    el.panelTitle.textContent = title;
    var h = "";
    if (stars > 0) for (var i = 1; i <= 3; i++) h += '<span class="' + (i <= stars ? "on" : "off") + '">★</span>';
    el.stars.innerHTML = h;
    el.stars.hidden = stars <= 0;
    el.panelText.textContent = text;
    el.panelBtn.textContent = btn;
    el.panelBtn.onclick = onClick;
    el.panel.hidden = false;
    document.querySelector(".actions").hidden = true;
    el.msg.hidden = true;
  }

  window.addEventListener("resize", function () { layout(); draw(); });

  // Small hooks for automated checks.
  window.GG = {
    state: S,
    cellCenter: function (c) {
      var r = el.canvas.getBoundingClientRect(), n = S.lv.size;
      return { x: r.left + (c % n + 0.5) * S.cs, y: r.top + (((c / n) | 0) + 0.5) * S.cs };
    }
  };

  var start = parseInt(qs.get("level"), 10);
  startLevel(start > 0 ? start : save.level);
})();
