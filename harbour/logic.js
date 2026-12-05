// Board rules for Cast Off. Boats only leave or bounce back.
// A state is a bitmask: bit i set means boat i is still on the board.

export const DIRS = {
  N: { c: 0, r: -1 },
  E: { c: 1, r: 0 },
  S: { c: 0, r: 1 },
  W: { c: -1, r: 0 },
};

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

export function cellKey(c, r) {
  return r * 16 + c;
}

export function boatsTouch(a, b) {
  const ca = boatCells(a);
  const cb = boatCells(b);
  for (const p of ca) {
    for (const q of cb) {
      if (Math.abs(p.c - q.c) + Math.abs(p.r - q.r) === 1) return true;
    }
  }
  return false;
}

function obstacleAt(level, c, r) {
  for (const block of level.blocks) {
    if (block.c === c && block.r === r) return block;
  }
  return null;
}

function boatAt(level, mask, c, r, ignore) {
  for (let i = 0; i < level.boats.length; i++) {
    if (i === ignore) continue;
    if ((mask & (1 << i)) === 0) continue;
    for (const cell of boatCells(level.boats[i])) {
      if (cell.c === c && cell.r === r) return i;
    }
  }
  return -1;
}

// What happens if this boat sails forward with the given boats still aboard.
// type clear: it leaves. steps is how many cells it travels before the edge.
// type boat/block: it stops after `steps` free cells and bumps.
// type tie: it is still tied and does not sail.
export function trace(level, mask, index) {
  const boat = level.boats[index];
  if ((mask & (1 << index)) === 0) return { type: "gone", steps: 0 };
  if (boat.tie != null && (mask & (1 << boat.tie)) !== 0) {
    return { type: "tie", steps: 0, partner: boat.tie };
  }
  const ray = rayCells(boat, level.cols, level.rows);
  for (let s = 0; s < ray.length; s++) {
    const cell = ray[s];
    const block = obstacleAt(level, cell.c, cell.r);
    if (block) return { type: "block", steps: s, at: cell, kind: block.kind };
    const other = boatAt(level, mask, cell.c, cell.r, index);
    if (other >= 0) return { type: "boat", steps: s, at: cell, boat: other };
  }
  return { type: "clear", steps: ray.length };
}

export function canExit(level, mask, index) {
  return trace(level, mask, index).type === "clear";
}

export function fullMask(level) {
  return (1 << level.boats.length) - 1;
}

// Shortest sequence of successful exits. Null if the level cannot be cleared.
export function solve(level) {
  const n = level.boats.length;
  const start = fullMask(level);
  const prev = new Map();
  const via = new Map();
  const q = [start];
  prev.set(start, -1);
  while (q.length) {
    const mask = q.shift();
    if (mask === 0) break;
    for (let i = 0; i < n; i++) {
      if ((mask & (1 << i)) === 0) continue;
      if (!canExit(level, mask, i)) continue;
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

// Longest chain of "must leave before". -1 if the dependency graph cycles.
export function chainDepth(level) {
  const n = level.boats.length;
  const edges = Array.from({ length: n }, () => []);
  const indeg = Array(n).fill(0);
  const full = fullMask(level);

  for (let i = 0; i < n; i++) {
    const ray = rayCells(level.boats[i], level.cols, level.rows);
    const seen = new Set();
    for (const cell of ray) {
      const other = boatAt(level, full, cell.c, cell.r, i);
      if (other >= 0 && !seen.has(other)) {
        seen.add(other);
        edges[other].push(i);
        indeg[i]++;
      }
    }
    const tie = level.boats[i].tie;
    if (tie != null) {
      edges[tie].push(i);
      indeg[i]++;
    }
  }

  const q = [];
  for (let i = 0; i < n; i++) if (indeg[i] === 0) q.push(i);
  const dist = Array(n).fill(1);
  let seen = 0;
  let best = 1;
  while (q.length) {
    const u = q.shift();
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

export function gapBlocks(level) {
  let gaps = 0;
  const full = fullMask(level);
  for (let i = 0; i < level.boats.length; i++) {
    const ray = rayCells(level.boats[i], level.cols, level.rows);
    for (let s = 0; s < ray.length; s++) {
      const other = boatAt(level, full, ray[s].c, ray[s].r, i);
      if (other >= 0) {
        if (s > 0) gaps++;
        break;
      }
    }
  }
  return gaps;
}

function overlapOrOffboard(level) {
  const seen = new Set();
  for (const boat of level.boats) {
    if (![1, 2, 3].includes(boat.len)) return "bad length";
    if (!DIRS[boat.dir]) return "bad dir";
    for (const cell of boatCells(boat)) {
      if (cell.c < 0 || cell.r < 0 || cell.c >= level.cols || cell.r >= level.rows) {
        return "off board";
      }
      const key = cellKey(cell.c, cell.r);
      if (seen.has(key)) return "overlap";
      seen.add(key);
    }
  }
  for (const block of level.blocks || []) {
    if (block.c < 0 || block.r < 0 || block.c >= level.cols || block.r >= level.rows) {
      return "block off board";
    }
    if (seen.has(cellKey(block.c, block.r))) return "block overlap";
    seen.add(cellKey(block.c, block.r));
  }
  return null;
}

export function validate(level) {
  const errors = [];
  const bad = overlapOrOffboard(level);
  if (bad) errors.push(bad);
  for (let i = 0; i < level.boats.length; i++) {
    const boat = level.boats[i];
    const ray = rayCells(boat, level.cols, level.rows);
    for (const cell of ray) {
      if (obstacleAt(level, cell.c, cell.r)) {
        errors.push("boat " + i + " faces an obstacle");
        break;
      }
    }
    if (boat.tie != null) {
      if (boat.tie === i || boat.tie < 0 || boat.tie >= level.boats.length) {
        errors.push("boat " + i + " has a bad tie");
      } else if (!boatsTouch(boat, level.boats[boat.tie])) {
        errors.push("boat " + i + " is not beside its tie");
      }
    }
  }
  const solution = errors.length ? null : solve(level);
  if (!solution) errors.push("no solution");
  return {
    ok: errors.length === 0,
    errors,
    solution,
    free: freeBoats(level).length,
    chain: chainDepth(level),
    gaps: gapBlocks(level),
    dirs: new Set(level.boats.map((b) => b.dir)).size,
    ties: level.boats.filter((b) => b.tie != null).length,
    blocks: (level.blocks || []).length,
    longs: level.boats.filter((b) => b.len === 3).length,
  };
}

export function arrowChar(dir) {
  return { N: "^", E: ">", S: "v", W: "<" }[dir];
}

export function drawAscii(level) {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  const grid = Array.from({ length: level.rows }, () => Array(level.cols).fill("."));
  for (const block of level.blocks || []) {
    grid[block.r][block.c] = block.kind === "buoy" ? "o" : block.kind === "floe" ? "*" : "#";
  }
  level.boats.forEach((boat, i) => {
    const cells = boatCells(boat);
    cells.forEach((cell, k) => {
      grid[cell.r][cell.c] = k === 0 ? arrowChar(boat.dir) : letters[i];
    });
  });
  const ties = level.boats
    .map((boat, i) => (boat.tie != null ? letters[i] + " tied to " + letters[boat.tie] : null))
    .filter(Boolean);
  return grid.map((row) => row.join("")).join("\n") + (ties.length ? "\n" + ties.join(", ") : "");
}
