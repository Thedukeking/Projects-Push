"use strict";

/* Board painter for the night conservatory. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GrowRender = api;
})(typeof self !== "undefined" ? self : this, function () {
  function hash(x, y, n) {
    let h = (x * 374761393 + y * 668265263 + n * 1440662683) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mix(a, b, t) {
    const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
    const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
    const c = pa.map(function (v, i) { return Math.round(lerp(v, pb[i], t)); });
    return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";
  }

  function ease(t) {
    return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  }

  function layoutOf(level, w, h) {
    const margin = Math.max(14, Math.min(w, h) * 0.05);
    const cell = Math.max(28, Math.floor(Math.min((w - margin * 2) / level.w, (h - margin * 2) / level.h)));
    const gw = cell * level.w;
    const gh = cell * level.h;
    return {
      cell: cell,
      ox: Math.floor((w - gw) / 2),
      oy: Math.max(8, Math.floor((h - gh) * 0.28)),
    };
  }

  function center(x, y, L) {
    return {
      x: L.ox + (x + 0.5) * L.cell,
      y: L.oy + (y + 0.5) * L.cell,
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function shownInfo(view, now) {
    const anim = view.anim;
    if (anim && anim.vine && (anim.kind === "grow" || anim.kind === "undo")) {
      const t = ease((now - anim.t0) / anim.dur);
      return { vine: anim.vine, shown: anim.from + (anim.to - anim.from) * t };
    }
    return { vine: view.state.vine, shown: view.state.vine.length };
  }

  function pointsFor(vine, shown, L, now, reduced) {
    const pts = [];
    if (!vine.length) return pts;
    const maxIdx = Math.max(0, shown - 1);
    const whole = Math.min(vine.length - 1, Math.floor(maxIdx + 1e-6));
    for (let i = 0; i <= whole; i++) pts.push(place(vine[i], i, vine, L, now, reduced));
    const frac = maxIdx - whole;
    if (frac > 0.01 && whole + 1 < vine.length) {
      const a = place(vine[whole], whole, vine, L, now, reduced);
      const b = place(vine[whole + 1], whole + 1, vine, L, now, reduced);
      pts.push({ x: lerp(a.x, b.x, frac), y: lerp(a.y, b.y, frac) });
    }
    return pts;
  }

  function place(cell, i, vine, L, now, reduced) {
    const c = center(cell.x, cell.y, L);
    if (reduced || vine.length < 2) return c;
    const prev = vine[Math.max(0, i - 1)];
    const next = vine[Math.min(vine.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const sway = Math.sin(now * 0.0015 + i * 0.8) * L.cell * 0.04;
    return { x: c.x - dy * sway, y: c.y + dx * sway };
  }

  function drawBed(ctx, level, L) {
    let minX = level.w;
    let minY = level.h;
    let maxX = 0;
    let maxY = 0;
    level.targets.forEach(function (t) {
      if (t.x < minX) minX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.x > maxX) maxX = t.x;
      if (t.y > maxY) maxY = t.y;
    });
    const x = L.ox + minX * L.cell - L.cell * 0.12;
    const y = L.oy + minY * L.cell - L.cell * 0.12;
    const w = (maxX - minX + 1) * L.cell + L.cell * 0.24;
    const h = (maxY - minY + 1) * L.cell + L.cell * 0.24;
    roundRect(ctx, x, y, w, h, L.cell * 0.28);
    ctx.fillStyle = "rgba(18, 92, 40, 0.45)";
    ctx.fill();
    ctx.strokeStyle = "rgba(190, 255, 80, 0.35)";
    ctx.stroke();
  }

  function drawSoil(ctx, level, state, preview, L) {
    const filled = state.filled;
    const previewCells = {};
    const bad = {};
    if (preview) {
      preview.cells.forEach(function (c) { previewCells[c.x + "," + c.y] = true; });
      (preview.extras || []).forEach(function (c) { previewCells[c.x + "," + c.y] = "side"; });
      if (!preview.ok && preview.failX != null) bad[preview.failX + "," + preview.failY] = true;
    }
    level.targets.forEach(function (t) {
      const k = t.x + "," + t.y;
      const x = L.ox + t.x * L.cell + L.cell * 0.08;
      const y = L.oy + t.y * L.cell + L.cell * 0.08;
      const s = L.cell * 0.84;
      roundRect(ctx, x, y, s, s, L.cell * 0.22);
      if (filled[k]) {
        ctx.fillStyle = "#1ea84a";
      } else if (previewCells[k] === "side") {
        ctx.fillStyle = "rgba(255, 105, 170, 0.72)";
      } else if (previewCells[k]) {
        ctx.fillStyle = preview && preview.ok ? "rgba(210, 255, 70, 0.85)" : "rgba(255, 120, 90, 0.55)";
      } else {
        const g = ctx.createLinearGradient(x, y, x, y + s);
        g.addColorStop(0, "#ffe7a8");
        g.addColorStop(1, "#f0b84a");
        ctx.fillStyle = g;
      }
      ctx.fill();
      ctx.strokeStyle = filled[k] ? "#d6ff6a" : "#1f8a32";
      ctx.lineWidth = filled[k] ? 2 : 3;
      ctx.stroke();
      if (!filled[k]) {
        for (let n = 0; n < 4; n++) {
          ctx.fillStyle = "rgba(150, 80, 20, " + (0.18 + hash(t.x, t.y, n) * 0.22) + ")";
          ctx.beginPath();
          ctx.arc(
            x + s * (0.2 + hash(t.x, t.y, n + 3) * 0.6),
            y + s * (0.2 + hash(t.y, t.x, n + 5) * 0.6),
            1.1,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
    });
    if (preview && !preview.ok && bad) {
      Object.keys(bad).forEach(function (k) {
        const parts = k.split(",");
        const x = Number(parts[0]);
        const y = Number(parts[1]);
        if (x < 0 || y < 0 || x >= level.w || y >= level.h) return;
        const px = L.ox + x * L.cell + L.cell * 0.08;
        const py = L.oy + y * L.cell + L.cell * 0.08;
        roundRect(ctx, px, py, L.cell * 0.84, L.cell * 0.84, L.cell * 0.22);
        ctx.fillStyle = "rgba(255, 90, 80, 0.28)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 160, 150, 0.9)";
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }
  }

  function drawStone(ctx, x, y, L, now) {
    const c = center(x, y, L);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(hash(x, y, 2) * 0.6);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(2, 6, L.cell * 0.28, L.cell * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(-10, -12, 8, 12);
    g.addColorStop(0, "#9aa4b5");
    g.addColorStop(0.45, "#5c6778");
    g.addColorStop(1, "#2c3340");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, L.cell * 0.3, L.cell * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.ellipse(-L.cell * 0.08, -L.cell * 0.06, L.cell * 0.1, L.cell * 0.05, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(90, 130, 80, 0.35)";
    ctx.beginPath();
    ctx.ellipse(L.cell * 0.08, L.cell * 0.08, L.cell * 0.08, L.cell * 0.04, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    void now;
  }

  function drawDew(ctx, x, y, L, now, spent) {
    const c = center(x, y, L);
    const bob = Math.sin(now * 0.003 + x) * 2;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    const s = L.cell * (spent ? 0.16 : 0.22);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.95, -s * 0.1, s * 0.85, s * 0.85, 0, s);
    ctx.bezierCurveTo(-s * 0.85, s * 0.85, -s * 0.95, -s * 0.1, 0, -s);
    ctx.fillStyle = spent ? "rgba(140, 210, 230, 0.55)" : "#3ad7ff";
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();
    ctx.ellipse(-s * 0.22, -s * 0.15, s * 0.18, s * 0.28, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFlower(ctx, x, y, L, now, scale) {
    const c = center(x, y, L);
    const bob = Math.sin(now * 0.0025 + y) * 1.5;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.scale(scale, scale);
    const r = L.cell * 0.1;
    for (let i = 0; i < 5; i++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(0, -r * 1.15, r * 0.55, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ff5fa2";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe14a";
    ctx.fill();
    ctx.restore();
  }

  function drawBurst(ctx, x, y, L, now) {
    const c = center(x, y, L);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(now * 0.0006);
    ctx.strokeStyle = "#ffcc00";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, L.cell * 0.12);
      ctx.lineTo(0, L.cell * 0.26);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, L.cell * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe14a";
    ctx.fill();
    ctx.restore();
  }

  function drawBonuses(ctx, level, state, L, now) {
    level.bonuses.forEach(function (b) {
      const k = b.x + "," + b.y;
      if (state.filled[k]) return;
      if (b.kind === "dew") drawDew(ctx, b.x, b.y, L, now, !!state.spentDew[k]);
      else if (b.kind === "burst" && !state.filled[k]) drawBurst(ctx, b.x, b.y, L, now);
      else if (b.kind === "branch" && !state.filled[k]) {
        drawFlower(ctx, b.x, b.y, L, now, 1);
        const sx = b.x + b.dx;
        const sy = b.y + b.dy;
        const a = center(b.x, b.y, L);
        const c = center(sx, sy, L);
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = "#ff4d94";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(c.x, c.y);
        ctx.stroke();
        ctx.restore();
        const x = L.ox + sx * L.cell + L.cell * 0.16;
        const y = L.oy + sy * L.cell + L.cell * 0.16;
        roundRect(ctx, x, y, L.cell * 0.68, L.cell * 0.68, L.cell * 0.2);
        ctx.strokeStyle = "#ff4d94";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    });
  }

  function strokeVine(ctx, pts, L) {
    if (pts.length < 2) {
      if (pts.length === 1) {
        ctx.fillStyle = "#18c043";
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, L.cell * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 1; i < pts.length; i++) {
      const t = i / (pts.length - 1);
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x + 1.5, pts[i - 1].y + 3);
      ctx.lineTo(pts[i].x + 1.5, pts[i].y + 3);
      ctx.strokeStyle = "rgba(0,0,0,0.28)";
      ctx.lineWidth = L.cell * 0.3;
      ctx.stroke();
    }
    for (let i = 1; i < pts.length; i++) {
      const t = i / (pts.length - 1);
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = mix("#128f32", "#f4ff6a", t);
      ctx.lineWidth = L.cell * (0.3 - t * 0.06);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x - 0.8, pts[i - 1].y - 1.4);
      ctx.lineTo(pts[i].x - 0.8, pts[i].y - 1.4);
      ctx.strokeStyle = "rgba(255,255,210,0.75)";
      ctx.lineWidth = Math.max(1, L.cell * 0.045);
      ctx.stroke();
    }
  }

  function drawLeaves(ctx, vine, shown, L, now, reduced) {
    const last = Math.floor(shown - 0.15);
    for (let i = 0; i < last && i < vine.length; i++) {
      if (i === vine.length - 1 && shown >= vine.length - 0.05) continue;
      const prev = vine[Math.max(0, i - 1)];
      const cell = vine[i];
      const dirx = cell.x - prev.x;
      const diry = cell.y - prev.y;
      const ang = Math.atan2(diry, dirx);
      const side = i % 2 === 0 ? 1 : -1;
      const p = place(cell, i, vine, L, now, reduced);
      const leafAng = ang + side * 0.9;
      const appear = i === last - 1 ? Math.min(1, Math.max(0, shown - i)) : 1;
      const pop = reduced || appear >= 1 ? 1 : 1 + 0.35 * Math.sin(appear * Math.PI);
      const len = L.cell * 0.36 * (0.8 + hash(cell.x, cell.y, 1) * 0.35) * appear * pop;
      if (len < 2) continue;
      const wig = reduced ? 0 : Math.sin(now * 0.002 + i) * 0.08;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(leafAng + wig);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.35, -len * 0.32, len * 0.78, -len * 0.2, len, 0);
      ctx.bezierCurveTo(len * 0.78, len * 0.2, len * 0.35, len * 0.32, 0, 0);
      ctx.fillStyle = i / vine.length > 0.55 ? "#d6ff4a" : "#2fce4e";
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTip(ctx, pts, L, now, reduced) {
    if (!pts.length) return;
    const p = pts[pts.length - 1];
    const pulse = reduced ? 1 : 0.85 + Math.sin(now * 0.005) * 0.15;
    const rad = L.cell * 0.22 * pulse;
    const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, rad * 2.2);
    g.addColorStop(0, "rgba(255, 255, 140, 1)");
    g.addColorStop(0.35, "rgba(180, 255, 60, 0.65)");
    g.addColorStop(1, "rgba(180, 255, 60, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f4ffcf";
    ctx.beginPath();
    ctx.arc(p.x, p.y, L.cell * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRunners(ctx, runners, vine, shown, L) {
    runners.forEach(function (r) {
      let idx = -1;
      for (let i = 0; i < vine.length; i++) {
        if (vine[i].x === r.fromX && vine[i].y === r.fromY) idx = i;
      }
      if (idx < 0 || idx > shown - 0.85) return;
      const a = center(r.fromX, r.fromY, L);
      const b = center(r.x, r.y, L);
      ctx.strokeStyle = "#3cb85a";
      ctx.lineWidth = L.cell * 0.12;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2 + 6, (a.y + b.y) / 2, b.x, b.y);
      ctx.stroke();
      drawFlower(ctx, r.x, r.y, L, 0, 0.7);
    });
  }

  function drawGhost(ctx, preview, L) {
    if (!preview || !preview.cells || !preview.cells.length) return;
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.lineCap = "round";
    ctx.strokeStyle = preview.ok ? "rgba(210, 255, 170, 0.9)" : "rgba(255, 170, 160, 0.85)";
    ctx.lineWidth = L.cell * 0.12;
    ctx.beginPath();
    const origin = preview.from;
    if (origin) ctx.moveTo(origin.x, origin.y);
    preview.cells.forEach(function (c, i) {
      const p = center(c.x, c.y, L);
      if (i === 0 && !origin) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  function drawFloats(ctx, floats, L, now) {
    (floats || []).forEach(function (f) {
      const age = (now - f.t0) / 900;
      if (age < 0 || age > 1) return;
      const p = center(f.x, f.y, L);
      ctx.globalAlpha = 1 - age;
      ctx.fillStyle = "#d8f6ff";
      ctx.font = "600 16px Palatino, Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(f.text, p.x, p.y - 18 - age * 22);
      ctx.globalAlpha = 1;
    });
  }

  const bits = [];

  function spray(x, y, colors, n) {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + (i % 2) * 0.4;
      const sp = 1.1 + (i % 3) * 0.7;
      bits.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 0.6,
        life: 1,
        color: colors[i % colors.length],
        r: 2.2 + (i % 3),
      });
    }
  }

  function tickJuice(ctx, view, info, L) {
    const anim = view.anim;
    if (!view.reduced && anim && anim.kind === "grow" && info.vine) {
      if (anim._juice == null) anim._juice = anim.from;
      const upto = Math.min(info.vine.length, Math.floor(info.shown + 0.05));
      while (anim._juice < upto) {
        const c = info.vine[anim._juice];
        if (c) spray(center(c.x, c.y, L).x, center(c.x, c.y, L).y, ["#e8ff6a", "#ffe56a", "#ff7eb6"], 7);
        anim._juice++;
      }
    }
    if (!view.reduced && anim && anim.kind === "win" && !anim._juiced) {
      anim._juiced = true;
      view.state.vine.forEach(function (c, i) {
        const p = center(c.x, c.y, L);
        spray(p.x, p.y, ["#ffe14a", "#ff5fa2", "#b6ff3a"], i % 2 ? 8 : 12);
      });
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.05;
      p.life -= 0.035;
      if (p.life <= 0) {
        bits.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function paint(ctx, w, h, view) {
    const now = view.now || 0;
    const level = view.level;
    const L = layoutOf(level, w, h);
    ctx.clearRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.15, 10, w * 0.5, h * 0.4, w * 0.7);
    glow.addColorStop(0, "rgba(180, 200, 150, 0.08)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    drawBed(ctx, level, L);
    drawSoil(ctx, level, view.state, view.preview, L);
    level.blocked && level.blocked.forEach(function (k) {
      const parts = k.split(",");
      drawStone(ctx, Number(parts[0]), Number(parts[1]), L, now);
    });
    drawBonuses(ctx, level, view.state, L, now);

    const info = shownInfo(view, now);
    const pts = pointsFor(info.vine, info.shown, L, now, view.reduced);
    const root = pts[0];
    if (root) {
      ctx.fillStyle = "#114828";
      ctx.beginPath();
      ctx.arc(root.x, root.y, L.cell * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    strokeVine(ctx, pts, L);
    drawLeaves(ctx, info.vine, info.shown, L, now, view.reduced);
    const runners = (view.anim && view.anim.kind === "undo") ? view.state.runners : view.state.runners;
    drawRunners(ctx, runners, info.vine, info.shown, L);
    if (!(view.anim && view.anim.kind === "wilt")) drawTip(ctx, pts, L, now, view.reduced);

    const tipCell = info.vine[info.vine.length - 1];
    const fromTip = tipCell ? center(tipCell.x, tipCell.y, L) : null;
    if (view.anim && view.anim.kind === "wilt" && view.anim.ghostCells && view.anim.ghostCells.length && fromTip) {
      drawGhost(ctx, { ok: false, cells: view.anim.ghostCells, from: fromTip }, L);
    } else if (view.preview && !view.anim && fromTip) {
      drawGhost(ctx, { ok: view.preview.ok, cells: view.preview.cells, from: fromTip }, L);
      if (view.preview.ok && view.preview.extras) {
        view.preview.extras.forEach(function (e) {
          drawFlower(ctx, e.x, e.y, L, now, 0.85);
        });
      }
    }
    if (view.anim && view.anim.kind === "win") {
      const t = (now - view.anim.t0) / view.anim.dur;
      view.state.vine.forEach(function (c, i) {
        const local = Math.min(1, Math.max(0, t * 1.4 - i * 0.06));
        if (local > 0) drawFlower(ctx, c.x, c.y, L, now, local);
      });
    } else if (view.bloom) {
      view.state.vine.forEach(function (c, i) {
        if (i % 2 === 0) drawFlower(ctx, c.x, c.y, L, now, 0.62);
      });
    }
    tickJuice(ctx, view, info, L);
    drawFloats(ctx, view.floats, L, now);
  }

  function fit(canvas, w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const bw = Math.max(1, Math.round(w * dpr));
    const bh = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  return { paint: paint, fit: fit };
});
