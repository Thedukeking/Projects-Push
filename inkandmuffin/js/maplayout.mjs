// Map geometry shared by the game and check.mjs.
// Positions are chosen so zone signs miss nodes, locks and the path,
// and the two map pets sit beside the current node.

export const PET_W = 74;
export const PET_H = 66;
export const SIGN_W = 132;
export const FROST_SIGN_W = 156;
export const TEASE_W = 152;
export const TEASE_H = 70;
export const LAYOUT_WIDTHS = [375, 390, 430];

const ZONE_RATIO = 1820 / 1024;
const SIGN_RATIO = 415 / 800;
const LOCK_W = 20;
const LOCK_H = 20 * (160 / 118);
const PATH_HALF = 17;
const MEADOW_N = 12;
const POND_N = 9;

export function pathX(t) {
  if (t < 1 / 3) {
    const u = t * 3;
    return 50 - Math.sin(u * Math.PI) * 16 + Math.sin(u * Math.PI * 2) * 10;
  }
  if (t < 2 / 3) {
    const u = (t - 1 / 3) * 3;
    return 50 + Math.sin(u * Math.PI * 2) * 18;
  }
  const u = (t - 2 / 3) * 3;
  return 50 + Math.sin(u * Math.PI) * 14 + Math.sin(u * Math.PI * 3) * 12;
}

export function spotFor(zone, indexInZone, count) {
  const local = 0.88 - (indexInZone / Math.max(1, count - 1)) * 0.74;
  const origin = zone === "meadow" ? 2 : zone === "pond" ? 1 : 0;
  const globalT = (origin + local) / 3;
  const worldTop = (origin * 100) / 3 + local * (100 / 3);
  return { top: worldTop, left: pathX(globalT), local };
}

export function pathD() {
  let d = "";
  for (let i = 0; i <= 90; i++) {
    const t = i / 90;
    d += `${i ? "L" : "M"}${pathX(t).toFixed(2)} ${(t * 300).toFixed(2)} `;
  }
  return d;
}

function metricsFor(width) {
  const zoneH = width * ZONE_RATIO;
  return { width, zoneH, worldH: zoneH * 3 };
}

function disc(cx, cy, size) {
  return { l: cx - size / 2, t: cy - size / 2, r: cx + size / 2, b: cy + size / 2 };
}

function lockOf(small) {
  return {
    l: small.r + 4 - LOCK_W,
    t: small.b + 2 - LOCK_H,
    r: small.r + 4,
    b: small.b + 2,
  };
}

function inflate(r, p) {
  return { l: r.l - p, t: r.t - p, r: r.r + p, b: r.b + p };
}

function hit(a, b) {
  return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
}

function hitsAny(rect, rects) {
  return rects.some((r) => hit(rect, r));
}

function onScreen(rect, metrics, margin) {
  return rect.l >= margin && rect.r <= metrics.width - margin && rect.t >= margin && rect.b <= metrics.worldH - margin;
}

function pathHits(rect, metrics, gap) {
  const half = PATH_HALF + gap;
  const y0 = Math.max(0, rect.t);
  const y1 = Math.min(metrics.worldH, rect.b);
  for (let y = y0; y <= y1; y += 4) {
    const cx = (pathX(y / metrics.worldH) / 100) * metrics.width;
    if (rect.r > cx - half && rect.l < cx + half) return true;
  }
  return false;
}

function nodeList(metrics) {
  const nodes = [];
  const add = (zone, count, numberStart) => {
    for (let i = 0; i < count; i++) {
      const spot = spotFor(zone, i, count);
      const cx = (spot.left / 100) * metrics.width;
      const cy = (spot.top / 100) * metrics.worldH;
      const small = disc(cx, cy, 54);
      nodes.push({
        n: numberStart + i,
        zone,
        cx,
        cy,
        disc: small,
        discNow: disc(cx, cy, 66),
        lock: lockOf(small),
      });
    }
  };
  add("meadow", MEADOW_N, 1);
  add("pond", POND_N, 13);
  return nodes;
}

function bridgeRects(metrics) {
  const h = 92 * (900 / 511);
  return [1 / 3, 2 / 3].map((t) => {
    const cx = (pathX(t) / 100) * metrics.width;
    const cy = t * metrics.worldH;
    return { l: cx - 46, t: cy - h / 2, r: cx + 46, b: cy + h / 2 };
  });
}

function bigLockRects(metrics) {
  return [0, 1].map((zone) => {
    const cx = metrics.width * 0.5;
    const cy = zone * metrics.zoneH + metrics.zoneH * 0.58;
    return { l: cx - 32, t: cy - 32, r: cx + 32, b: cy + 32 };
  });
}

function critterRects(metrics) {
  const { width, zoneH } = metrics;
  const ladyH = 64 * (256 / 197);
  const meadowTop = 2 * zoneH;
  const lady = {
    l: width * 0.04,
    t: meadowTop + zoneH * 0.95 - ladyH,
    r: width * 0.04 + 64,
    b: meadowTop + zoneH * 0.95,
  };
  const duckH = 64 * (468 / 512);
  const duckR = width * 0.92;
  const duck = {
    l: duckR - 64,
    t: zoneH + zoneH * 0.42,
    r: duckR,
    b: zoneH + zoneH * 0.42 + duckH,
  };
  return [lady, duck];
}

function signRect(zoneIndex, leftPct, topPct, w, metrics) {
  const h = w * SIGN_RATIO;
  const cx = (leftPct / 100) * metrics.width;
  const cy = zoneIndex * metrics.zoneH + (topPct / 100) * metrics.zoneH;
  return { l: cx - w / 2, t: cy - h / 2, r: cx + w / 2, b: cy + h / 2 };
}

function clearance(rect, blockers) {
  let min = 80;
  blockers.forEach((b) => {
    const dx = Math.max(b.l - rect.r, rect.l - b.r, 0);
    const dy = Math.max(b.t - rect.b, rect.t - b.b, 0);
    const d = Math.hypot(dx, dy);
    if (d < min) min = d;
  });
  return min;
}

const ZONES = [
  { id: "frost", index: 0, w: FROST_SIGN_W, preferTop: 32 },
  { id: "pond", index: 1, w: SIGN_W, preferTop: 24 },
  { id: "meadow", index: 2, w: SIGN_W, preferTop: 48 },
];

function placeSigns(metrics, nodes) {
  const furniture = [...bridgeRects(metrics), ...bigLockRects(metrics), ...critterRects(metrics)];
  const nodeBoxes = nodes.flatMap((n) => [n.discNow, n.lock]);
  const signs = {};
  ZONES.forEach((zone) => {
    let best = null;
    for (let top = 12; top <= 80; top += 2) {
      for (let left = 16; left <= 84; left += 2) {
        const rect = signRect(zone.index, left, top, zone.w, metrics);
        if (!onScreen(rect, metrics, 6)) continue;
        if (pathHits(rect, metrics, 8)) continue;
        if (hitsAny(rect, nodeBoxes) || hitsAny(rect, furniture)) continue;
        const score = clearance(rect, [...nodeBoxes, ...furniture]) * 2 - Math.abs(top - zone.preferTop) * 0.7;
        if (!best || score > best.score) best = { left, top, w: zone.w, rect, score };
      }
    }
    signs[zone.id] = best;
  });
  return signs;
}

function teaseRect(leftPct, topPct, metrics) {
  const cx = (leftPct / 100) * metrics.width;
  const cy = metrics.zoneH + (topPct / 100) * metrics.zoneH;
  return {
    l: cx - TEASE_W / 2,
    t: cy - TEASE_H / 2,
    r: cx + TEASE_W / 2,
    b: cy + TEASE_H / 2,
  };
}

function placeTease(metrics, nodes, signs) {
  const blockers = [
    ...nodes.flatMap((n) => [n.discNow, n.lock]),
    ...bridgeRects(metrics),
    ...bigLockRects(metrics),
    ...critterRects(metrics),
    ...Object.values(signs).filter(Boolean).map((s) => s.rect),
  ];
  let best = null;
  for (let top = 14; top <= 82; top += 2) {
    for (let left = 18; left <= 82; left += 2) {
      const rect = teaseRect(left, top, metrics);
      if (!onScreen(rect, metrics, 6)) continue;
      if (pathHits(rect, metrics, 8)) continue;
      if (hitsAny(rect, blockers)) continue;
      const score = clearance(rect, blockers) * 2 - Math.abs(top - 70) * 0.4;
      if (!best || score > best.score) best = { left, top, rect, score };
    }
  }
  return best;
}

function petRect(cx, cy) {
  return { l: cx - PET_W / 2, t: cy - PET_H / 2, r: cx + PET_W / 2, b: cy + PET_H / 2, cx, cy };
}

function placePets(metrics, nodes, blockers, index) {
  const cur = nodes[index];
  const keep = [...blockers];
  nodes.forEach((n, i) => {
    keep.push(i === index ? n.discNow : n.disc);
    if (i !== index) keep.push(n.lock);
  });
  const next = nodes[index + 1];
  const candidates = [];
  for (let dx = -150; dx <= 150; dx += 8) {
    for (let dy = -72; dy <= 72; dy += 8) {
      if (Math.hypot(dx, dy) < 46) continue;
      const rect = petRect(cur.cx + dx, cur.cy + dy);
      if (!onScreen(rect, metrics, 2)) continue;
      if (hitsAny(rect, keep)) continue;
      const away = next && (next.cx - cur.cx) * dx > 0 ? 18 : 0;
      candidates.push({ rect, dx, dy, score: -Math.hypot(dx, dy) - away });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const pool = candidates.slice(0, 48);
  let best = null;
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      const a = pool[i];
      const b = pool[j];
      if (hit(inflate(a.rect, 4), b.rect)) continue;
      const opposite = a.dx * b.dx < 0 ? 30 : 0;
      const score = a.score + b.score + opposite;
      if (!best || score > best.score) best = { a, b, score };
    }
  }
  if (!best) return null;
  const ink = best.a.rect.cx <= best.b.rect.cx ? best.a.rect : best.b.rect;
  const muffin = ink === best.a.rect ? best.b.rect : best.a.rect;
  return { ink, muffin };
}

function worldPercent(rect, metrics) {
  return {
    left: ((rect.l + rect.r) / 2 / metrics.width) * 100,
    top: ((rect.t + rect.b) / 2 / metrics.worldH) * 100,
  };
}

export function mapLayout(width) {
  const metrics = metricsFor(width);
  const nodes = nodeList(metrics);
  const signs = placeSigns(metrics, nodes);
  const tease = placeTease(metrics, nodes, signs);
  const furniture = [
    ...bridgeRects(metrics),
    ...bigLockRects(metrics),
    ...critterRects(metrics),
    ...Object.values(signs).filter(Boolean).map((s) => s.rect),
  ];
  const pets = nodes.map((_, index) => placePets(metrics, nodes, furniture, index));
  return { metrics, nodes, signs, tease, pets };
}

let cachedWidth = -1;
let cachedLayout = null;

function layoutFor(width) {
  const w = Math.max(320, Math.round(width));
  if (cachedLayout && cachedWidth === w) return cachedLayout;
  cachedWidth = w;
  cachedLayout = mapLayout(w);
  return cachedLayout;
}

export function layoutProblems(width) {
  const { metrics, nodes, signs, tease, pets } = mapLayout(width);
  const problems = [];
  ZONES.forEach((zone) => {
    const sign = signs[zone.id];
    if (!sign) {
      problems.push(`${zone.id} sign has no clear spot at ${width}`);
      return;
    }
    if (pathHits(sign.rect, metrics, 8)) problems.push(`${zone.id} sign sits on the path at ${width}`);
    nodes.forEach((node) => {
      if (hit(sign.rect, node.disc) || hit(sign.rect, node.discNow)) {
        problems.push(`${zone.id} sign hits node ${node.n} at ${width}`);
      }
      if (hit(sign.rect, node.lock)) problems.push(`${zone.id} sign hits the lock on node ${node.n} at ${width}`);
    });
  });
  if (!tease) problems.push(`friend bubble has no clear spot at ${width}`);
  else {
    if (pathHits(tease.rect, metrics, 8)) problems.push(`friend bubble sits on the path at ${width}`);
    nodes.forEach((node) => {
      if (hit(tease.rect, node.disc) || hit(tease.rect, node.discNow) || hit(tease.rect, node.lock)) {
        problems.push(`friend bubble hits node ${node.n} at ${width}`);
      }
    });
  }
  pets.forEach((pair, index) => {
    if (!pair) {
      problems.push(`pets at node ${index + 1} have no clear spot at ${width}`);
      return;
    }
    [pair.ink, pair.muffin].forEach((pet) => {
      nodes.forEach((node, nIndex) => {
        const disc = nIndex === index ? node.discNow : node.disc;
        if (hit(pet, disc)) problems.push(`a pet at node ${index + 1} hits node ${node.n} at ${width}`);
        if (nIndex !== index && hit(pet, node.lock)) {
          problems.push(`a pet at node ${index + 1} hits the lock on node ${node.n} at ${width}`);
        }
      });
    });
  });
  return problems;
}

export function signSpots(width) {
  const { signs } = layoutFor(width);
  const out = {};
  ZONES.forEach((zone) => {
    const sign = signs[zone.id];
    out[zone.id] = sign ? { left: sign.left, top: sign.top, w: sign.w } : { left: 20, top: 40, w: zone.w };
  });
  return out;
}

export function bubbleSpot(width, index) {
  const layout = layoutFor(width);
  if (!layout.tease) return null;
  const pair = layout.pets[index];
  if (pair && (hit(pair.ink, layout.tease.rect) || hit(pair.muffin, layout.tease.rect))) return null;
  return { left: layout.tease.left, top: layout.tease.top };
}

export function petSpots(width, index) {
  const layout = layoutFor(width);
  const pair = layout.pets[index];
  if (!pair) return null;
  return {
    ink: worldPercent(pair.ink, layout.metrics),
    muffin: worldPercent(pair.muffin, layout.metrics),
  };
}
