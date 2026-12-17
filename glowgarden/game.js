/* Glow Garden: rough playable test with the mirror tray and spare jar. Shapes only, no art. */
(function () {
  "use strict";
  var C = window.GGCore;
  var KEY = "glowgarden.test.v3";
  var LONG_PRESS = 450;
  var qs = new URLSearchParams(location.search);
  var DEBUG = qs.has("debug");

  var el = {
    level: document.getElementById("level"),
    best: document.getElementById("best"),
    tray: document.getElementById("tray"),
    jar: document.getElementById("jar"),
    jarCount: document.getElementById("jar-count"),
    trowel: document.getElementById("trowel"),
    board: document.getElementById("board"),
    canvas: document.getElementById("canvas"),
    panel: document.getElementById("panel"),
    panelTitle: document.getElementById("panel-title"),
    stars: document.getElementById("stars"),
    panelText: document.getElementById("panel-text"),
    panelBtn: document.getElementById("panel-btn"),
    msg: document.getElementById("msg"),
    light: document.getElementById("light"),
    debug: document.getElementById("debug")
  };
  var ctx = el.canvas.getContext("2d");

  function loadSave() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || "{}"); return { level: s.level || 1, best: s.best || {} }; }
    catch (e) { return { level: 1, best: {} }; }
  }
  function writeSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
  var save = loadSave();

  // slots: one per needed mirror. "full" = mirror waiting in the tray, "placed" = on the board, "cracked" = lost.
  var S = { level: 1, lv: null, mir: null, slots: [], jar: 0, opened: 0, armed: false, phase: "placing", beam: null, beamProg: 0, beamAlpha: 0, lit: false, cs: 40, timer: 0, raf: 0, puffs: [], popSlot: -1 };

  function num(v, fallback) { v = Number(v); return isFinite(v) ? v : fallback; }
  function needed() { return Math.max(0, num(S.lv && S.lv.budget, 0)); }
  function countSlots(kind) { var c = 0; for (var i = 0; i < S.slots.length; i++) if (S.slots[i] === kind) c++; return c; }
  function starsFor() { return S.opened === 0 ? 3 : S.opened === 1 ? 2 : 1; }
  function onBoard() { var u = 0; for (var i = 0; i < S.mir.length; i++) if (S.mir[i]) u++; return u; }

  function startLevel(L) {
    cancelAnimationFrame(S.raf); clearTimeout(S.timer);
    S.level = L;
    S.lv = C.generate(L);
    S.mir = new Int8Array(S.lv.size * S.lv.size);
    S.slots = [];
    for (var i = 0; i < needed(); i++) S.slots.push("full");
    S.jar = Math.max(0, num(S.lv.spares, 0)); S.opened = 0; S.armed = false;
    S.phase = "placing"; S.beam = null; S.beamProg = 0; S.beamAlpha = 0; S.lit = false; S.puffs = []; S.popSlot = -1;
    el.panel.hidden = true;
    document.querySelector(".actions").hidden = false;
    el.msg.hidden = false;
    msg(L <= 3 ? "Tap squares to place mirrors from the tray, then light the lamp." : "");
    layout(); hud(); draw();
  }

  function msg(t) { el.msg.textContent = t; }

  function hud() {
    el.level.textContent = "Level " + S.level;
    var b = num(save.best[S.level], 0), bh = "";
    if (b > 0) for (var k = 1; k <= 3; k++) bh += k <= b ? "★" : "☆";
    el.best.textContent = bh;

    var h = "";
    for (var i = 0; i < S.slots.length; i++) h += '<span class="slot ' + S.slots[i] + (i === S.popSlot ? " pop" : "") + '" data-slot="' + i + '"></span>';
    el.tray.innerHTML = h;
    S.popSlot = -1;
    var inTray = countSlots("full"), cracked = countSlots("cracked");
    el.tray.setAttribute("aria-label", "Mirror tray: " + inTray + " to place" + (cracked ? ", " + cracked + " cracked" : ""));

    el.jarCount.textContent = String(Math.max(0, num(S.jar, 0)));
    el.jar.classList.toggle("empty", S.jar <= 0);
    el.jar.setAttribute("aria-label", "Spare jar: " + Math.max(0, num(S.jar, 0)) + " spares");

    el.trowel.setAttribute("aria-pressed", S.armed ? "true" : "false");
    el.board.classList.toggle("armed", S.armed);
    var busy = S.phase === "animating" || S.phase === "won" || S.phase === "failed";
    el.light.disabled = busy;
    el.trowel.disabled = busy;
    el.jar.disabled = busy;
    if (DEBUG) {
      el.debug.hidden = false;
      el.debug.textContent = "seed glowgarden:" + S.level + ":" + S.lv.attempt + "  size " + S.lv.size + "x" + S.lv.size +
        "\nneeded " + needed() + "  spares " + S.lv.spares + "  lanterns " + S.lv.lanternCount +
        "\nsolutions " + (S.lv.unique ? "1 (unique)" : "2+") + "  crossings " + S.lv.crossings +
        "\nslots " + S.slots.join(",") + "  jar " + S.jar + "  opened " + S.opened + "  on board " + onBoard();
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


    // ---------- puffs ----------
  function drawPuffs() {
    if (!S.puffs.length) return;
    var cs = S.cs, now = performance.now(), alive = [];
    S.puffs.forEach(function (p) {
      var t = (now - p.t0) / 520;
      if (t >= 1) return;
      alive.push(p);
      var cx = (p.c % S.lv.size + 0.5) * cs, cy = (((p.c / S.lv.size) | 0) + 0.5) * cs;
      ctx.save();
      glow(cx, cy, cs * (0.35 + 0.45 * t), "255, 226, 170", 0.55 * (1 - t));
      for (var i = 0; i < 7; i++) {
        var a = (i / 7) * Math.PI * 2 + p.spin, r = cs * (0.12 + 0.42 * t);
        var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, s = cs * 0.07 * (1 - t) + 1;
        ctx.fillStyle = "rgba(255, 240, 205, " + (0.95 * (1 - t)) + ")";
        ctx.beginPath();
        ctx.moveTo(x, y - s * 1.6); ctx.lineTo(x + s * 0.5, y); ctx.lineTo(x, y + s * 1.6); ctx.lineTo(x - s * 0.5, y);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    });
    S.puffs = alive;
    if (alive.length) S.raf = requestAnimationFrame(function () { draw(); });
  }
  var baseDraw = draw;
  draw = function () { baseDraw(); drawPuffs(); };

  // ---------- board changes ----------
  function boardChanged() {
    // Any change hides the beam until the lamp is lit again.
    cancelAnimationFrame(S.raf);
    S.beam = null; S.beamAlpha = 0; S.lit = false;
    if (S.phase === "lit") S.phase = "placing";
  }

  function puff(c) { S.puffs.push({ c: c, t0: performance.now(), spin: Math.random() * 6 }); }

  function removeMirror(c) {
    if (!S.mir[c]) return;
    boardChanged();
    S.mir[c] = 0;
    S.armed = false;
    var placed = S.slots.indexOf("placed");
    if (placed >= 0) S.slots[placed] = "cracked";
    puff(c);
    msg("Mirror lost. Its tray slot is cracked.");
    hud(); draw();
    if (countSlots("cracked") > 0 && S.jar <= 0) fail("A tray slot is cracked and the spare jar is empty.");
    else if (countSlots("cracked") > 0) msg("Mirror lost. Tap the spare jar to replace it.");
  }

  function tap(c) {
    if (c < 0 || (S.phase !== "placing" && S.phase !== "lit")) return;
    if (S.lv.cells[c] !== C.EMPTY) return; // fixed pieces can't be tapped
    if (S.armed) {
      if (S.mir[c]) { removeMirror(c); return; }
      S.armed = false;
      msg("Tap a mirror with the trowel to remove it.");
      hud(); draw();
      return;
    }
    if (S.mir[c]) {
      boardChanged();
      S.mir[c] = S.mir[c] === 1 ? 2 : 1;
      msg("");
    } else {
      var full = S.slots.indexOf("full");
      if (full < 0) {
        if (countSlots("cracked") > 0 && S.jar > 0) msg("The tray is empty. Tap the spare jar to fill the cracked slot.");
        else msg("The tray is empty. All " + needed() + " mirrors are on the board.");
        draw();
        return;
      }
      boardChanged();
      S.mir[c] = 1;
      S.slots[full] = "placed";
      msg("");
    }
    hud(); draw();
  }

  el.jar.addEventListener("click", function () {
    if (S.phase !== "placing" && S.phase !== "lit") return;
    var cracked = S.slots.indexOf("cracked");
    if (S.jar <= 0) { hintJar("The spare jar is empty."); return; }
    if (cracked < 0) { hintJar("Spares are for replacing removed mirrors."); return; }
    S.slots[cracked] = "full";
    S.jar--; S.opened++;
    S.popSlot = cracked;
    msg("A spare mirror pops into the tray.");
    hud();
  });
  function hintJar(t) {
    msg(t);
    el.jar.classList.remove("shake");
    void el.jar.offsetWidth;
    el.jar.classList.add("shake");
  }

  // ---------- pointer: tap, and long-press to remove ----------
  var press = { id: null, c: -1, x: 0, y: 0, timer: 0, long: false };
  function endPress() { clearTimeout(press.timer); press.id = null; }

  el.canvas.addEventListener("pointerdown", function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    press.id = e.pointerId; press.c = cellAt(e.clientX, e.clientY); press.x = e.clientX; press.y = e.clientY; press.long = false;
    clearTimeout(press.timer);
    var c = press.c;
    if (c >= 0 && S.mir[c] && !S.armed && (S.phase === "placing" || S.phase === "lit")) {
      press.timer = setTimeout(function () {
        press.long = true;
        if (navigator.vibrate) { try { navigator.vibrate(20); } catch (x) { /* ignore */ } }
        removeMirror(c);
      }, LONG_PRESS);
    }
  });
  el.canvas.addEventListener("pointermove", function (e) {
    if (press.id !== e.pointerId) return;
    if (Math.abs(e.clientX - press.x) > 10 || Math.abs(e.clientY - press.y) > 10) clearTimeout(press.timer);
  });
  el.canvas.addEventListener("pointerup", function (e) {
    if (press.id !== e.pointerId) return;
    clearTimeout(press.timer);
    var wasLong = press.long, c = press.c;
    endPress();
    if (wasLong) return; // the long press already removed the mirror
    if (cellAt(e.clientX, e.clientY) === c) tap(c);
  });
  el.canvas.addEventListener("pointercancel", endPress);
  el.canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  el.trowel.addEventListener("click", function () {
    if (S.phase !== "placing" && S.phase !== "lit") return;
    S.armed = !S.armed;
    msg(S.armed ? "Trowel ready: tap a mirror to remove it." : "");
    hud();
  });

  function cellAt(clientX, clientY) {
    var r = el.canvas.getBoundingClientRect();
    var x = Math.floor((clientX - r.left) / S.cs), y = Math.floor((clientY - r.top) / S.cs);
    if (x < 0 || y < 0 || x >= S.lv.size || y >= S.lv.size) return -1;
    return y * S.lv.size + x;
  }

  el.light.addEventListener("click", function () {
    if (S.phase !== "placing" && S.phase !== "lit") return;
    S.armed = false;
    S.beam = C.trace(S.lv, S.mir);
    S.beamProg = 0; S.beamAlpha = 1; S.phase = "animating";
    msg(""); hud();
    var total = S.beam.length, dur = Math.max(600, total * 90), t0 = performance.now();
    function frame(now) {
      var t = Math.min(1, (now - t0) / dur);
      S.beamProg = total * t;
      baseDraw();
      if (t < 1) { S.raf = requestAnimationFrame(frame); return; }
      finishLight();
    }
    cancelAnimationFrame(S.raf);
    S.raf = requestAnimationFrame(frame);
  });

  function finishLight() {
    var b = S.beam, missing = S.lv.lanternCount - b.lit.length;
    S.lit = true;
    if (b.won) {
      S.phase = "won";
      var stars = starsFor(), used = S.opened;
      if (!save.best[S.level] || save.best[S.level] < stars) save.best[S.level] = stars;
      save.level = Math.max(save.level, S.level + 1);
      writeSave();
      hud(); draw();
      S.timer = setTimeout(function () {
        showPanel("The garden glows!", stars, used === 0 ? "No spares opened." : used + (used === 1 ? " spare" : " spares") + " opened.", "Next level", function () { startLevel(S.level + 1); });
      }, 450);
      return;
    }
    S.phase = "lit";
    msg(missing + (missing === 1 ? " lantern" : " lanterns") + " still dark.");
    hud(); draw();
  }

  function fail(why) {
    S.phase = "failed";
    S.armed = false;
    hud(); draw();
    S.timer = setTimeout(function () {
      showPanel("No mirrors left", -1, why + " Try this garden again.", "Retry", function () { startLevel(S.level); });
    }, 650);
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
