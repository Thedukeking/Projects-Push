import { DIRS, boatCells } from "./logic.js";

export const PALETTES = {
  harbour: ["#e23b32", "#f0b429", "#148f4e", "#2f6fed", "#ef5da8", "#7a5af5"],
  sun: ["#ff6b3d", "#ffd166", "#fff4dc", "#ff4d8d", "#ff9f1c", "#e85d04"],
  paint: ["#d7263d", "#ffd23f", "#143d4f", "#f46036", "#7bd859", "#3a86ff"],
  moon: ["#e7f0ff", "#f7b2c4", "#9ad7d3", "#d5c4f5", "#ffe29a", "#b9e0ff"],
};

export const PALETTE_LABELS = {
  harbour: "Harbour",
  sun: "Sun bleach",
  paint: "Dock paint",
  moon: "Moon gloss",
};

export const THEMES = {
  bay: {
    rim: "#f6e7c8",
    rimEdge: "#e4cf9e",
    waterTop: "#b7f3ee",
    waterMid: "#3eb4c0",
    waterBot: "#1f8ea3",
    slip: "rgba(255,255,255,0.28)",
    night: false,
    plank: false,
  },
  dock: {
    rim: "#d08945",
    rimEdge: "#8d5424",
    waterTop: "#8fd0cf",
    waterMid: "#2f8ea3",
    waterBot: "#17627a",
    slip: "rgba(255,255,255,0.16)",
    night: false,
    plank: true,
  },
  ice: {
    rim: "#c5d6ee",
    rimEdge: "#24385f",
    waterTop: "#24579c",
    waterMid: "#12366e",
    waterBot: "#0a1c3c",
    slip: "rgba(214,232,255,0.12)",
    night: true,
    plank: false,
  },
};

const ANG = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 };

export function layoutFor(level, maxW, maxH) {
  const rimRatio = 0.2;
  const pad = 10;
  const cell = Math.max(8, Math.floor(Math.min(
    (maxW - pad * 2) / (level.cols + rimRatio * 2),
    (maxH - pad * 2) / (level.rows + rimRatio * 2),
  )));
  const rim = Math.max(10, Math.round(cell * rimRatio));
  return {
    cell,
    rim,
    pad,
    width: cell * level.cols + rim * 2 + pad * 2,
    height: cell * level.rows + rim * 2 + pad * 2,
    cols: level.cols,
    rows: level.rows,
  };
}

export function cellOrigin(layout, c, r) {
  const pad = layout.pad || 0;
  return { x: pad + layout.rim + c * layout.cell, y: pad + layout.rim + r * layout.cell };
}

export function cellCenter(layout, c, r) {
  const origin = cellOrigin(layout, c, r);
  return { x: origin.x + layout.cell / 2, y: origin.y + layout.cell / 2 };
}

export function boatPose(layout, boat, offset, shake) {
  const center = cellCenter(layout, boat.c, boat.r);
  const d = DIRS[boat.dir];
  const x = center.x + d.c * offset - d.r * shake;
  const y = center.y + d.r * offset + d.c * shake;
  const ang = ANG[boat.dir];
  const stern = (boat.len - 1) * layout.cell;
  return {
    x,
    y,
    ang,
    sternX: x - Math.cos(ang) * stern,
    sternY: y - Math.sin(ang) * stern,
  };
}

export function fitCanvas(canvas, cssW, cssH) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.round(cssW * dpr));
  const height = Math.max(1, Math.round(cssH * dpr));
  canvas.style.width = cssW + "px";
  canvas.style.height = cssH + "px";
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  return ctx;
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

function hullPath(ctx, len, cell) {
  const span = (len - 1) * cell;
  const back = -span - cell * 0.3;
  const shoulder = cell * 0.02;
  const tip = cell * 0.5;
  const w = cell * (len === 1 ? 0.3 : 0.34);
  ctx.beginPath();
  ctx.moveTo(back, -w * 0.7);
  ctx.quadraticCurveTo(back + cell * 0.22, -w, shoulder, -w);
  ctx.quadraticCurveTo(tip * 0.62, -w * 0.96, tip, 0);
  ctx.quadraticCurveTo(tip * 0.62, w * 0.96, shoulder, w);
  ctx.quadraticCurveTo(back + cell * 0.22, w, back, w * 0.7);
  ctx.quadraticCurveTo(back - cell * 0.1, 0, back, -w * 0.7);
  ctx.closePath();
  return w;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp(((n >> 16) & 255) + amt);
  const g = clamp(((n >> 8) & 255) + amt);
  const b = clamp((n & 255) + amt);
  return "rgb(" + r + "," + g + "," + b + ")";
}

function drawBoatShape(ctx, len, cell, color, frost) {
  const w = hullPath(ctx, len, cell);
  ctx.fillStyle = "rgba(20, 30, 40, 0.2)";
  ctx.fill();

  hullPath(ctx, len, cell);
  const span = (len - 1) * cell;
  const grad = ctx.createLinearGradient(0, -w, 0, w);
  grad.addColorStop(0, shade(color, 28));
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, shade(color, -32));
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.ellipse(-span * 0.15, -w * 0.35, cell * 0.55, w * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  hullPath(ctx, len, cell);
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, cell * 0.075);
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.stroke();
  ctx.lineWidth = Math.max(1.5, cell * 0.035);
  ctx.strokeStyle = "rgba(16, 24, 32, 0.45)";
  ctx.stroke();

  if (len >= 2) {
    const cabinW = cell * (len === 3 ? 0.86 : 0.52);
    const cabinH = w * 1.15;
    const cabinX = -span * 0.38 - cabinW * 0.35;
    roundRect(ctx, cabinX, -cabinH / 2, cabinW, cabinH, cell * 0.1);
    ctx.fillStyle = "#fffaf4";
    ctx.fill();
    ctx.lineWidth = Math.max(1, cell * 0.03);
    ctx.strokeStyle = "rgba(16,24,32,0.35)";
    ctx.stroke();
    const dots = len === 3 ? 2 : 1;
    for (let i = 0; i < dots; i++) {
      const px = cabinX + cabinW * (dots === 1 ? 0.5 : 0.32 + i * 0.36);
      ctx.beginPath();
      ctx.fillStyle = "#1d3e66";
      ctx.arc(px, 0, Math.max(1.5, cell * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.fillStyle = "rgba(16, 36, 52, 0.55)";
    ctx.arc(-cell * 0.1, 0, Math.max(1.6, cell * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }

  if (frost > 0.02) {
    ctx.save();
    ctx.globalAlpha = 0.62 * frost;
    hullPath(ctx, len, cell);
    ctx.fillStyle = "rgba(236, 248, 255, 0.82)";
    ctx.fill();
    ctx.globalAlpha = frost;
    ctx.fillStyle = "#f7fcff";
    for (let i = 0; i < len + 1; i++) {
      const px = -span + (i / len) * (span + cell * 0.1);
      ctx.beginPath();
      ctx.arc(px, -w * 0.15, cell * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawObstacle(ctx, block, layout, theme) {
  const c = cellCenter(layout, block.c, block.r);
  const s = layout.cell;
  ctx.save();
  ctx.translate(c.x, c.y);
  if (block.kind === "buoy") {
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.08, s * 0.22, s * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff8a1d";
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fffaf3";
    ctx.fillRect(-s * 0.24, -s * 0.06, s * 0.48, s * 0.12);
    ctx.fillStyle = "#ff8a1d";
    ctx.beginPath();
    ctx.arc(0, -s * 0.02, s * 0.1, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "rgba(16,24,32,0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.24, 0, Math.PI * 2);
    ctx.stroke();
  } else if (block.kind === "floe") {
    ctx.fillStyle = "rgba(214, 236, 255, 0.95)";
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, -s * 0.05);
    ctx.lineTo(-s * 0.08, -s * 0.26);
    ctx.lineTo(s * 0.22, -s * 0.16);
    ctx.lineTo(s * 0.3, s * 0.08);
    ctx.lineTo(s * 0.06, s * 0.26);
    ctx.lineTo(-s * 0.24, s * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(90, 140, 180, 0.45)";
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, -s * 0.08);
    ctx.lineTo(s * 0.1, s * 0.1);
    ctx.stroke();
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.1, s * 0.26, s * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8b93a0";
    ctx.beginPath();
    ctx.arc(-s * 0.1, s * 0.02, s * 0.22, 0, Math.PI * 2);
    ctx.arc(s * 0.12, -s * 0.02, s * 0.2, 0, Math.PI * 2);
    ctx.arc(0, -s * 0.1, s * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(-s * 0.04, -s * 0.1, s * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRope(ctx, layout, a, b, pulse, theme) {
  let best = null;
  let bestD = 99;
  for (const p of boatCells(a)) {
    for (const q of boatCells(b)) {
      const dist = Math.abs(p.c - q.c) + Math.abs(p.r - q.r);
      if (dist < bestD) {
        bestD = dist;
        best = [p, q];
      }
    }
  }
  if (!best) return;
  const A = cellCenter(layout, best[0].c, best[0].r);
  const B = cellCenter(layout, best[1].c, best[1].r);
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len = Math.hypot(dx, dy) || 1;
  const inset = layout.cell * 0.22;
  const ax = A.x + (dx / len) * inset;
  const ay = A.y + (dy / len) * inset;
  const bx = B.x - (dx / len) * inset;
  const by = B.y - (dy / len) * inset;
  const sag = layout.cell * 0.14;
  const mx = (ax + bx) / 2 - (dy / len) * sag;
  const my = (ay + by) / 2 + (dx / len) * sag;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = theme.night ? "rgba(186, 214, 240, 0.95)" : "rgba(255,255,255,0.9)";
  ctx.lineWidth = Math.max(2.5, layout.cell * 0.07) + pulse * 1.5;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx, my, bx, by);
  ctx.stroke();
  ctx.strokeStyle = pulse > 0.2 ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.35)";
  ctx.lineWidth = Math.max(1, layout.cell * 0.025);
  ctx.stroke();
  ctx.fillStyle = "#f4fbff";
  ctx.beginPath();
  ctx.arc(ax, ay, layout.cell * 0.06, 0, Math.PI * 2);
  ctx.arc(bx, by, layout.cell * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawBoard(ctx, layout, level, view) {
  const theme = THEMES[view.area] || THEMES.bay;
  const palette = PALETTES[view.palette] || PALETTES.harbour;
  const w = layout.width;
  const h = layout.height;
  const pad = layout.pad || 0;
  const frameW = w - pad * 2;
  const frameH = h - pad * 2;
  const radius = Math.max(16, layout.cell * 0.28);

  ctx.save();
  ctx.shadowColor = "rgba(16, 40, 50, 0.18)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, pad, pad, frameW, frameH, radius);
  ctx.fillStyle = theme.rim;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, pad, pad, frameW, frameH, radius);
  ctx.clip();
  if (theme.plank) {
    ctx.strokeStyle = "rgba(90, 42, 16, 0.18)";
    ctx.lineWidth = 2;
    for (let y = pad + 7; y < pad + frameH; y += 8) {
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(pad + frameW, y);
      ctx.stroke();
    }
  }
  ctx.restore();

  const inset = layout.rim - 2;
  const waterX = pad + inset;
  const waterY = pad + inset;
  const waterW = frameW - inset * 2;
  const waterH = frameH - inset * 2;
  const waterR = Math.max(12, radius - 6);
  roundRect(ctx, waterX, waterY, waterW, waterH, waterR);
  const water = ctx.createLinearGradient(0, waterY, 0, waterY + waterH);
  water.addColorStop(0, theme.waterTop);
  water.addColorStop(0.45, theme.waterMid);
  water.addColorStop(1, theme.waterBot);
  ctx.fillStyle = water;
  ctx.fill();

  if (theme.night) {
    const mx = waterX + waterW * 0.78;
    const my = waterY + waterH * 0.16;
    const glow = ctx.createRadialGradient(mx, my, 2, mx, my, layout.cell * 1.4);
    glow.addColorStop(0, "rgba(255, 244, 214, 0.95)");
    glow.addColorStop(0.4, "rgba(255, 244, 214, 0.25)");
    glow.addColorStop(1, "rgba(255, 244, 214, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, layout.cell * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.beginPath();
    ctx.ellipse(mx, my + waterH * 0.42, layout.cell * 0.28, waterH * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const drift = Math.sin((view.time || 0) / 1400);
  ctx.fillStyle = theme.night ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.ellipse(waterX + waterW * 0.3, waterY + waterH * (0.35 + drift * 0.02), waterW * 0.22, layout.cell * 0.35, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  roundRect(ctx, waterX, waterY, waterW, waterH, waterR);
  ctx.clip();

  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      const origin = cellOrigin(layout, c, r);
      const pad = layout.cell * 0.08;
      roundRect(ctx, origin.x + pad, origin.y + pad, layout.cell - pad * 2, layout.cell - pad * 2, layout.cell * 0.18);
      ctx.fillStyle = theme.slip;
      ctx.fill();
    }
  }

  for (const block of level.blocks || []) drawObstacle(ctx, block, layout, theme);

  for (let i = 0; i < level.boats.length; i++) {
    const boat = level.boats[i];
    const state = view.boats[i];
    if (!state || state.hidden || state.frost < 0.02) continue;
    if (boat.tie == null) continue;
    const partner = view.boats[boat.tie];
    if (!partner || partner.hidden) continue;
    drawRope(ctx, layout, boat, level.boats[boat.tie], state.pulse || 0, theme);
  }

  for (const particle of view.particles || []) drawParticle(ctx, particle);

  for (let i = 0; i < level.boats.length; i++) {
    const state = view.boats[i];
    if (!state || state.hidden) continue;
    const boat = level.boats[i];
    const bob = state.offset || state.shake ? 0 : Math.sin((view.time || 0) / 700 + i) * 1.1;
    const pose = boatPose(layout, boat, state.offset || 0, state.shake || 0);
    ctx.save();
    ctx.translate(pose.x, pose.y + bob);
    ctx.rotate(pose.ang);
    if (view.hover === i) ctx.translate(0, -1);
    const color = palette[boat.hue % palette.length];
    ctx.save();
    ctx.translate(2, 3);
    hullPath(ctx, boat.len, layout.cell);
    ctx.fillStyle = "rgba(10, 20, 30, 0.18)";
    ctx.fill();
    ctx.restore();
    drawBoatShape(ctx, boat.len, layout.cell, color, state.frost || 0);
    ctx.restore();
  }
  ctx.restore();
}

function drawParticle(ctx, particle) {
  const k = particle.life / particle.max;
  const alpha = Math.max(0, 1 - k);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (particle.kind === "wake") {
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.ellipse(particle.x, particle.y, particle.size * (1 + k * 2.2), particle.size * (0.55 + k), 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (particle.kind === "ring") {
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * (0.3 + k * 2.4), 0, Math.PI * 2);
    ctx.stroke();
  } else if (particle.kind === "spark") {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, Math.max(0.5, particle.size * (1 - k)), 0, Math.PI * 2);
    ctx.fill();
  } else if (particle.kind === "ice") {
    ctx.translate(particle.x, particle.y);
    ctx.rotate(particle.spin || 0);
    ctx.fillStyle = "#f5fbff";
    ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 0.65);
  }
  ctx.restore();
}

export function drawHero(ctx, w, h, time, paletteName) {
  const palette = PALETTES[paletteName] || PALETTES.harbour;
  const radius = 22;
  roundRect(ctx, 0, 0, w, h, radius);
  const water = ctx.createLinearGradient(0, 0, 0, h);
  water.addColorStop(0, "#c9f7f3");
  water.addColorStop(1, "#1f8ea3");
  ctx.fillStyle = water;
  ctx.fill();
  ctx.save();
  roundRect(ctx, 0, 0, w, h, radius);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.ellipse(w * 0.3, h * 0.42 + Math.sin(time / 800) * 3, w * 0.22, 14, -0.3, 0, Math.PI * 2);
  ctx.fill();
  const boats = [
    { x: w * 0.24, y: h * 0.66, len: 2, ang: 0.15, color: palette[0], phase: 0 },
    { x: w * 0.56, y: h * 0.36, len: 3, ang: -0.08, color: palette[2], phase: 1.2 },
    { x: w * 0.8, y: h * 0.7, len: 1, ang: Math.PI, color: palette[1], phase: 2.1 },
  ];
  const cell = Math.min(46, h * 0.34);
  for (const boat of boats) {
    ctx.save();
    ctx.translate(boat.x, boat.y + Math.sin(time / 650 + boat.phase) * 2);
    ctx.rotate(boat.ang);
    ctx.translate(2, 3);
    hullPath(ctx, boat.len, cell);
    ctx.fillStyle = "rgba(10,30,40,0.16)";
    ctx.fill();
    ctx.translate(-2, -3);
    drawBoatShape(ctx, boat.len, cell, boat.color, 0);
    ctx.restore();
  }
  ctx.restore();
}

export function drawConfetti(ctx, pieces) {
  for (const piece of pieces) {
    const k = piece.life / piece.max;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - k);
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin + piece.life / 180);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size * 0.55);
    ctx.restore();
  }
}
