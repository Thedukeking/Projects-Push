// Cast Off, ported from the harbour boat rules.
// A boat sails straight out in the direction it faces, or it bumps.

import { hashString, mulberry32 } from "./rng.js";

export const DIRS = {
  N: { c: 0, r: -1 },
  E: { c: 1, r: 0 },
  S: { c: 0, r: 1 },
  W: { c: -1, r: 0 },
};

const DIR_NAMES = ["N", "E", "S", "W"];

export function boatCells(boat) {
  const d = DIRS[boat.dir];
  const cells = [];
  for (let i = 0; i < boat.len; i++) {
    cells.push({ c: boat.c - d.c * i, r: boat.r - d.r * i });
  }
  return cells;
}

export function rayCells(boat, cols, rows) {
  const d = DIRS[boat.dir];
  const cells = [];
  let c = boat.c + d.c;
  let r = boat.r + d.r;
  while (c >= 0 && r >= 0 && c < cols && r < rows) {
    cells.push({ c, r });
    c += d.c;
    r += d.r;
  }
  return cells;
}

function boatAt(boats, mask, c, r, ignore) {
  for (let i = 0; i < boats.length; i++) {
    if (i === ignore || (mask & (1 << i)) === 0) continue;
    for (const cell of boatCells(boats[i])) {
      if (cell.c === c && cell.r === r) return i;
    }
  }
  return -1;
}

export function trace(level, mask, index) {
  if ((mask & (1 << index)) === 0) return { type: "gone", steps: 0 };
  const boat = level.boats[index];
  const ray = rayCells(boat, level.cols, level.rows);
  for (let s = 0; s < ray.length; s++) {
    const other = boatAt(level.boats, mask, ray[s].c, ray[s].r, index);
    if (other >= 0) return { type: "boat", steps: s, at: ray[s], boat: other };
  }
  return { type: "clear", steps: ray.length };
}

export function canExit(level, mask, index) {
  return trace(level, mask, index).type === "clear";
}

export function fullMask(level) {
  return (1 << level.boats.length) - 1;
}

export function solve(level, start = fullMask(level)) {
  const n = level.boats.length;
  const prev = new Map();
  const via = new Map();
  const q = [start];
  prev.set(start, -1);
  let head = 0;
  while (head < q.length) {
    const mask = q[head++];
    if (mask === 0) break;
    for (let i = 0; i < n; i++) {
      if ((mask & (1 << i)) === 0 || !canExit(level, mask, i)) continue;
      const next = mask & ~(1 << i);
      if (prev.has(next)) continue;
      prev.set(next, mask);
      via.set(next, i);
      q.push(next);
    }
  }
  if (!prev.has(0)) return null;
  const path = [];
  let cur = 0;
  while (cur !== start) {
    path.push(via.get(cur));
    cur = prev.get(cur);
  }
  path.reverse();
  return path;
}

export function freeBoats(level, mask = fullMask(level)) {
  const free = [];
  for (let i = 0; i < level.boats.length; i++) {
    if ((mask & (1 << i)) === 0) continue;
    if (canExit(level, mask, i)) free.push(i);
  }
  return free;
}

export function chainDepth(level) {
  const n = level.boats.length;
  const edges = Array.from({ length: n }, () => []);
  const indeg = Array(n).fill(0);
  const full = fullMask(level);
  for (let i = 0; i < n; i++) {
    const seen = new Set();
    for (const cell of rayCells(level.boats[i], level.cols, level.rows)) {
      const other = boatAt(level.boats, full, cell.c, cell.r, i);
      if (other >= 0 && !seen.has(other)) {
        seen.add(other);
        edges[other].push(i);
        indeg[i]++;
      }
    }
  }
  const q = [];
  for (let i = 0; i < n; i++) if (indeg[i] === 0) q.push(i);
  const dist = Array(n).fill(1);
  let seen = 0;
  let best = 1;
  let head = 0;
  while (head < q.length) {
    const u = q[head++];
    seen++;
    for (const v of edges[u]) {
      if (dist[u] + 1 > dist[v]) dist[v] = dist[u] + 1;
      if (dist[v] > best) best = dist[v];
      indeg[v]--;
      if (indeg[v] === 0) q.push(v);
    }
  }
  if (seen !== n) return -1;
  return best;
}

function overlaps(level) {
  const seen = new Set();
  for (const boat of level.boats) {
    if (boat.len !== 2 && boat.len !== 3) return true;
    if (!DIRS[boat.dir]) return true;
    for (const cell of boatCells(boat)) {
      if (cell.c < 0 || cell.r < 0 || cell.c >= level.cols || cell.r >= level.rows) return true;
      const key = cell.r * 16 + cell.c;
      if (seen.has(key)) return true;
      seen.add(key);
    }
  }
  return false;
}

export function assess(level) {
  if (overlaps(level)) return { ok: false };
  const solution = solve(level);
  if (!solution || solution.length !== level.boats.length) return { ok: false };
  return {
    ok: true,
    solution,
    free: freeBoats(level).length,
    chain: chainDepth(level),
    dirs: new Set(level.boats.map((boat) => boat.dir)).size,
    longs: level.boats.filter((boat) => boat.len === 3).length,
  };
}

function occupied(boats) {
  const set = new Set();
  for (const boat of boats) {
    for (const cell of boatCells(boat)) set.add(cell.r * 16 + cell.c);
  }
  return set;
}

function onBoard(boat, cols, rows) {
  return boatCells(boat).every((cell) => cell.c >= 0 && cell.r >= 0 && cell.c < cols && cell.r < rows);
}

function firstHit(boat, boats, cols, rows) {
  for (const cell of rayCells(boat, cols, rows)) {
    for (let i = 0; i < boats.length; i++) {
      for (const part of boatCells(boats[i])) {
        if (part.c === cell.c && part.r === cell.r) return i;
      }
    }
  }
  return -1;
}

function choose(rng, list, usedDirs) {
  if (!list.length) return null;
  const fresh = list.filter((boat) => !usedDirs.has(boat.dir));
  const pool = fresh.length ? fresh : list;
  return pool[(rng() * pool.length) | 0];
}

function placeFree(rng, boats, cols, rows) {
  const occ = occupied(boats);
  const list = [];
  for (const dir of DIR_NAMES) {
    for (let len = 2; len <= 3; len++) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const boat = { c, r, len, dir, hue: 0 };
          if (!onBoard(boat, cols, rows)) continue;
          if (boatCells(boat).some((cell) => occ.has(cell.r * 16 + cell.c))) continue;
          if (rayCells(boat, cols, rows).length < 1) continue;
          list.push(boat);
        }
      }
    }
  }
  return choose(rng, list, new Set());
}

function placeBlocked(rng, boats, cols, rows, blocker, usedDirs) {
  const occ = occupied(boats);
  const list = [];
  const targets = boatCells(boats[blocker]);
  for (const dir of DIR_NAMES) {
    const d = DIRS[dir];
    for (const target of targets) {
      for (let gap = 1; gap <= 4; gap++) {
        for (let len = 2; len <= 3; len++) {
          const boat = {
            c: target.c - d.c * gap,
            r: target.r - d.r * gap,
            len,
            dir,
            hue: 0,
          };
          if (!onBoard(boat, cols, rows)) continue;
          if (boatCells(boat).some((cell) => occ.has(cell.r * 16 + cell.c))) continue;
          if (firstHit(boat, boats, cols, rows) !== blocker) continue;
          list.push(boat);
        }
      }
    }
  }
  return choose(rng, list, usedDirs);
}

function build(rng) {
  const cols = 6;
  const rows = 6;
  const chainLen = 3 + ((rng() * 3) | 0);
  const n = rng() < 0.5 ? 6 : 7;
  const boats = [];
  const used = new Set();
  const first = placeFree(rng, boats, cols, rows);
  if (!first) return null;
  if (first.len !== 3 && rng() < 0.7) first.len = 3;
  if (!onBoard(first, cols, rows)) return null;
  boats.push(first);
  used.add(first.dir);
  for (let i = 1; i < n; i++) {
    const blocker = i < chainLen ? i - 1 : 0;
    const boat = placeBlocked(rng, boats, cols, rows, blocker, used);
    if (!boat) return null;
    boats.push(boat);
    used.add(boat.dir);
  }
  boats.forEach((boat, index) => {
    boat.hue = index % 5;
  });
  return { cols, rows, boats };
}

function fair(report, level) {
  return report.ok
    && level.boats.length >= 6
    && level.boats.length <= 7
    && report.chain >= 3
    && report.chain <= 5
    && report.free >= 1
    && report.free <= 2
    && report.dirs >= 3
    && report.longs >= 1;
}

const cache = new Map();

export function dailyCastOff(dateStr) {
  if (cache.has(dateStr)) return cache.get(dateStr);
  const rng = mulberry32(hashString("castoff|" + dateStr));
  for (let attempt = 0; attempt < 2000; attempt++) {
    const level = build(rng);
    if (!level) continue;
    const report = assess(level);
    if (!fair(report, level)) continue;
    level.solution = report.solution;
    cache.set(dateStr, level);
    return level;
  }
  throw new Error("No Cast Off board for " + dateStr);
}

export function boardKey(level) {
  return level.boats
    .map((boat) => `${boat.c},${boat.r},${boat.len},${boat.dir}`)
    .sort()
    .join("|");
}

export function castOffStars(bumps) {
  if (bumps >= 3) return 0;
  return 3 - bumps;
}
