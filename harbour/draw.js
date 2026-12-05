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
    slip: "rgba(255,255,255,0.12)",
    night: false,
    plank: false,
  },
  dock: {
    rim: "#d08945",
    rimEdge: "#8d5424",
    waterTop: "#8fd0cf",
    waterMid: "#2f8ea3",
    waterBot: "#17627a",
    slip: "rgba(255,255,255,0.08)",
    night: false,
    plank: true,
  },
  ice: {
    rim: "#c5d6ee",
    rimEdge: "#24385f",
    waterTop: "#24579c",
    waterMid: "#12366e",
    waterBot: "#0a1c3c",
    slip: "rgba(214,232,255,0.07)",
    night: true,
    plank: false,
  },
};

const ANG = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 };

export function layoutFor(level, maxW, maxH) {
  const rimRatio = 0.07;
  const pad = 4;
  const cell = Math.max(8, Math.floor(Math.min(
    (maxW - pad * 2) / (level.cols + rimRatio * 2),
    (maxH - pad * 2) / (level.rows + rimRatio * 2),
  )));
  const rim = Math.max(8, Math.round(cell * rimRatio));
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
  if (len === 1) {
    const half = cell * 0.3;
    const stern = -cell * 0.26;
    const bow = cell * 0.4;
    ctx.beginPath();
    ctx.moveTo(bow, 0);
    ctx.quadraticCurveTo(cell * 0.02, -half, stern + cell * 0.1, -half * 0.72);
    ctx.quadraticCurveTo(stern - cell * 0.14, -half * 0.18, stern, 0);
    ctx.quadraticCurveTo(stern - cell * 0.14, half * 0.18, stern + cell * 0.1, half * 0.72);
    ctx.quadraticCurveTo(cell * 0.02, half, bow, 0);
    ctx.closePath();
    return { half, stern, bow, shoulder: cell * 0.05, span: 0 };
  }
  const span = (len - 1) * cell;
  const half = cell * 0.38;
  const stern = -span - cell * 0.2;
  const bow = cell * 0.42;
  const shoulder = bow - cell * (len === 1 ? 0.34 : 0.4);
  ctx.beginPath();
  ctx.moveTo(bow, 0);
  ctx.quadraticCurveTo(shoulder + cell * 0.06, -half * 0.22, shoulder, -half * 0.86);
  ctx.quadraticCurveTo((stern + shoulder) * 0.5, -half * 1.08, stern + cell * 0.22, -half * 0.72);
  ctx.quadraticCurveTo(stern - cell * 0.18, -half * 0.15, stern + cell * 0.02, 0);
  ctx.quadraticCurveTo(stern - cell * 0.18, half * 0.15, stern + cell * 0.22, half * 0.72);
  ctx.quadraticCurveTo((stern + shoulder) * 0.5, half * 1.08, shoulder, half * 0.86);
  ctx.quadraticCurveTo(shoulder + cell * 0.06, half * 0.22, bow, 0);
  ctx.closePath();
  return { half, stern, bow, shoulder, span };
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp(((n >> 16) & 255) + amt);
  const g = clamp(((n >> 8) & 255) + amt);
  const b = clamp((n & 255) + amt);
  return "rgb(" + r + "," + g + "," + b + ")";
}

function paintHull(ctx, len, cell, color) {
  const geo = hullPath(ctx, len, cell);
  const grad = ctx.createLinearGradient(0, -geo.half, 0, geo.half);
  grad.addColorStop(0, shade(color, 36));
  grad.addColorStop(0.42, color);
  grad.addColorStop(1, shade(color, -38));
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(2.5, cell * 0.055);
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.stroke();
  ctx.lineWidth = Math.max(1.2, cell * 0.028);
  ctx.strokeStyle = "rgba(16, 24, 32, 0.4)";
  ctx.stroke();
  return geo;
}

function windowDot(ctx, x, y, r) {
  ctx.beginPath();
  ctx.fillStyle = "#1d3e66";
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

function drawBoatShape(ctx, len, cell, color, frost, flash) {
  const geo = paintHull(ctx, len, cell, color);
  const deck = shade(color, 42);
  if (len === 1) {
    roundRect(ctx, geo.stern + cell * 0.28, -geo.half * 0.42, cell * 0.28, geo.half * 0.84, cell * 0.06);
    ctx.fillStyle = "#f3e2c4";
    ctx.fill();
    windowDot(ctx, geo.stern + cell * 0.42, 0, cell * 0.045);
  } else if (len === 2) {
    const cabinX = -cell * 0.55;
    const cabinW = cell * 0.5;
    const cabinH = geo.half * 1.15;
    roundRect(ctx, cabinX, -cabinH / 2, cabinW, cabinH, cell * 0.08);
    ctx.fillStyle = "#fffaf3";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(16,24,32,0.3)";
    ctx.stroke();
    windowDot(ctx, cabinX + cabinW * 0.55, 0, cell * 0.055);
    ctx.beginPath();
    ctx.fillStyle = shade(color, -55);
    ctx.arc(cabinX - cell * 0.02, 0, cell * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.strokeStyle = deck;
    ctx.lineWidth = Math.max(2, cell * 0.04);
    ctx.moveTo(cabinX + cabinW + cell * 0.06, 0);
    ctx.lineTo(geo.shoulder - cell * 0.02, 0);
    ctx.stroke();
  } else {
    const cabinX = -cell * 1.15;
    const cabinW = cell * 1.05;
    const cabinH = geo.half * 1.2;
    roundRect(ctx, cabinX, -cabinH / 2, cabinW, cabinH, cell * 0.1);
    ctx.fillStyle = "#fffaf3";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(16,24,32,0.3)";
    ctx.stroke();
    windowDot(ctx, cabinX + cabinW * 0.32, 0, cell * 0.05);
    windowDot(ctx, cabinX + cabinW * 0.68, 0, cell * 0.05);
    ctx.beginPath();
    ctx.strokeStyle = deck;
    ctx.lineWidth = Math.max(2, cell * 0.045);
    ctx.moveTo(cabinX + cabinW + cell * 0.08, 0);
    ctx.lineTo(geo.shoulder, 0);
    ctx.stroke();
  }

  if (frost > 0.02) {
    ctx.save();
    ctx.globalAlpha = 0.55 * frost;
    hullPath(ctx, len, cell);
    ctx.fillStyle = "rgba(236, 248, 255, 0.88)";
    ctx.fill();
    ctx.restore();
  }
  if (flash > 0.04) {
    hullPath(ctx, len, cell);
    ctx.save();
    ctx.globalAlpha = flash;
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(4, cell * 0.12);
    ctx.strokeStyle = "#ffe14a";
    ctx.stroke();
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

  ctx.save();
  roundRect(ctx, waterX, waterY, waterW, waterH, waterR);
  ctx.clip();

  const phase = view.reduce ? 0 : (view.time || 0) / 2200;
  ctx.strokeStyle = theme.night ? "rgba(210, 230, 255, 0.14)" : "rgba(255,255,255,0.2)";
  ctx.lineWidth = 1.25;
  for (let i = 0; i < 3; i++) {
    const base = waterY + waterH * (0.28 + i * 0.22);
    ctx.beginPath();
    const left = waterX + layout.cell * 0.3;
    const right = waterX + waterW - layout.cell * 0.3;
    ctx.moveTo(left, base);
    for (let x = left; x <= right; x += 10) {
      const y = base + Math.sin(x / 36 + phase * 2 + i * 1.4) * 2;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      const origin = cellOrigin(layout, c, r);
      const inset = layout.cell * 0.1;
      roundRect(ctx, origin.x + inset, origin.y + inset, layout.cell - inset * 2, layout.cell - inset * 2, layout.cell * 0.2);
      ctx.fillStyle = theme.slip;
      ctx.fill();
    }
  }

  for (const block of level.blocks || []) drawObstacle(ctx, block, layout, theme);
  if (view.blockFlash && view.blockFlash.t > 0.04) {
    const spot = cellCenter(layout, view.blockFlash.c, view.blockFlash.r);
    ctx.beginPath();
    ctx.strokeStyle = "rgba(255, 225, 74, " + view.blockFlash.t + ")";
    ctx.lineWidth = 4;
    ctx.arc(spot.x, spot.y, layout.cell * 0.4, 0, Math.PI * 2);
    ctx.stroke();
  }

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
    const still = !state.offset && !state.shake && !view.reduce;
    const bob = still ? Math.sin((view.time || 0) / 700 + i) * 1.1 : 0;
    const pose = boatPose(layout, boat, state.offset || 0, state.shake || 0);
    const span = (boat.len - 1) * layout.cell;
    ctx.save();
    ctx.translate(pose.x, pose.y + bob);
    ctx.save();
    ctx.translate(-Math.cos(pose.ang) * span * 0.45, -Math.sin(pose.ang) * span * 0.45 + 5);
    ctx.rotate(pose.ang);
    ctx.fillStyle = "rgba(8, 24, 34, 0.22)";
    ctx.beginPath();
    ctx.ellipse(0, 0, layout.cell * (0.34 + boat.len * 0.28), layout.cell * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (state.hint > 0.02) {
      const pulse = 0.65 + Math.sin((view.time || 0) / 180) * 0.35;
      ctx.beginPath();
      ctx.strokeStyle = "rgba(255, 225, 74, " + (0.35 + state.hint * 0.55) + ")";
      ctx.lineWidth = 3;
      ctx.arc(0, 0, layout.cell * (0.42 + boat.len * 0.16) * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.rotate(pose.ang);
    if (view.hover === i) ctx.translate(2, 0);
    const color = palette[boat.hue % palette.length];
    drawBoatShape(ctx, boat.len, layout.cell, color, state.frost || 0, state.flash || 0);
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
  const boats = [
    { x: w * 0.24, y: h * 0.66, len: 2, ang: 0.15, color: palette[0], phase: 0 },
    { x: w * 0.56, y: h * 0.36, len: 3, ang: -0.08, color: palette[2], phase: 1.2 },
    { x: w * 0.8, y: h * 0.7, len: 1, ang: Math.PI, color: palette[1], phase: 2.1 },
  ];
  const cell = Math.min(46, h * 0.34);
  const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const boat of boats) {
    const drift = still ? 0 : Math.sin(time / 900 + boat.phase);
    ctx.save();
    ctx.translate(boat.x + drift * 3, boat.y + (still ? 0 : Math.sin(time / 700 + boat.phase) * 3.2));
    ctx.rotate(boat.ang + (still ? 0 : drift * 0.05));
    ctx.translate(0, 4);
    ctx.fillStyle = "rgba(8,30,40,0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 0, cell * (0.4 + boat.len * 0.28), cell * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0, -4);
    drawBoatShape(ctx, boat.len, cell, boat.color, 0, 0);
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
