// Shared rules for the Ink & Muffin board.
// Both characters take the same step, then keep going until neither can.
// A lily sinks once it is left empty. Homes only count when someone stops.

export const DIRS = [
  { id: "U", x: 0, y: -1 },
  { id: "D", x: 0, y: 1 },
  { id: "L", x: -1, y: 0 },
  { id: "R", x: 1, y: 0 },
];

const DIR_BY_ID = Object.fromEntries(DIRS.map((d) => [d.id, d]));

export function parse(def) {
  const rows = def.rows;
  const h = rows.length;
  const w = rows[0].length;
  if (rows.some((r) => r.length !== w)) {
    throw new Error(`${def.id} has uneven rows`);
  }
  const tiles = [];
  let ink = null;
  let muffin = null;
  let cushion = null;
  let basket = null;
  const berries = [];
  const lilies = [];
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) {
      const c = rows[y][x];
      const id = y * w + x;
      if (c === "I") {
        ink = { x, y };
        row.push(".");
      } else if (c === "M") {
        muffin = { x, y };
        row.push(".");
      } else if (c === "C") {
        cushion = { x, y };
        row.push(".");
      } else if (c === "B") {
        basket = { x, y };
        row.push(".");
      } else if (c === "*") {
        berries.push(id);
        row.push(".");
      } else if (c === "L") {
        lilies.push(id);
        row.push("L");
      } else if (c === "#" || c === "R" || c === "W" || c === ".") {
        row.push(c);
      } else {
        throw new Error(`${def.id} has unknown tile '${c}'`);
      }
    }
    tiles.push(row);
  }
  if (!ink || !muffin || !cushion || !basket) {
    throw new Error(`${def.id} is missing a piece`);
  }
  const lilyIndex = new Map(lilies.map((id, i) => [id, i]));
  return {
    id: def.id,
    zone: def.zone,
    par: def.par,
    w,
    h,
    tiles,
    ink,
    muffin,
    cushion,
    basket,
    berries,
    lilies,
    lilyIndex,
  };
}

export function initialState(level) {
  return {
    ix: level.ink.x,
    iy: level.ink.y,
    mx: level.muffin.x,
    my: level.muffin.y,
    sunk: 0,
  };
}

function blocked(level, x, y, sunk) {
  if (x < 0 || y < 0 || x >= level.w || y >= level.h) return true;
  const t = level.tiles[y][x];
  if (t === "#" || t === "R" || t === "W") return true;
  if (t === "L") {
    const bit = level.lilyIndex.get(y * level.w + x);
    if ((sunk & (1 << bit)) !== 0) return true;
  }
  return false;
}

function sinkLeft(level, x, y, moved, ix, iy, mx, my, sunk, sink) {
  if (!moved) return sunk;
  if (level.tiles[y][x] !== "L") return sunk;
  const id = y * level.w + x;
  if ((iy * level.w + ix) === id || (my * level.w + mx) === id) return sunk;
  const bit = level.lilyIndex.get(id);
  const mask = 1 << bit;
  if ((sunk & mask) !== 0) return sunk;
  sink.push(id);
  return sunk | mask;
}

// One swipe. Frames include the start cell, then each step of the slide.
export function slide(level, state, dir) {
  let { ix, iy, mx, my, sunk } = state;
  const frames = [{ ix, iy, mx, my, sink: [], berries: [] }];
  const berryAt = new Set(level.berries);
  const picked = new Set();
  let moved = false;

  const limit = level.w + level.h + 2;
  for (let n = 0; n < limit; n++) {
    const iwx = ix + dir.x;
    const iwy = iy + dir.y;
    const mwx = mx + dir.x;
    const mwy = my + dir.y;
    let iGo = !blocked(level, iwx, iwy, sunk);
    let mGo = !blocked(level, mwx, mwy, sunk);

    // The one behind can follow only if the one in front actually leaves.
    for (let k = 0; k < 3; k++) {
      const idx = iGo ? iwx : ix;
      const idy = iGo ? iwy : iy;
      const mdx = mGo ? mwx : mx;
      const mdy = mGo ? mwy : my;
      const iOk = iGo && !(iwx === mdx && iwy === mdy);
      const mOk = mGo && !(mwx === idx && mwy === idy);
      if (iOk === iGo && mOk === mGo) break;
      iGo = iOk;
      mGo = mOk;
    }
    if (!iGo && !mGo) break;

    moved = true;
    const pix = ix;
    const piy = iy;
    const pmx = mx;
    const pmy = my;
    if (iGo) {
      ix = iwx;
      iy = iwy;
    }
    if (mGo) {
      mx = mwx;
      my = mwy;
    }

    const sink = [];
    sunk = sinkLeft(level, pix, piy, pix !== ix || piy !== iy, ix, iy, mx, my, sunk, sink);
    sunk = sinkLeft(level, pmx, pmy, pmx !== mx || pmy !== my, ix, iy, mx, my, sunk, sink);

    const berries = [];
    // Every tile entered this step, for whoever actually moved.
    // Muffin's column is mx, not my (that mix-up skipped berries he crossed).
    const entered = [];
    if (iGo) entered.push(iy * level.w + ix);
    if (mGo) entered.push(my * level.w + mx);
    for (const id of entered) {
      if (berryAt.has(id) && !picked.has(id)) {
        picked.add(id);
        berries.push(id);
      }
    }
    frames.push({ ix, iy, mx, my, sink, berries });
  }

  return { ix, iy, mx, my, sunk, moved, frames };
}

export function won(level, state) {
  return (
    state.ix === level.cushion.x &&
    state.iy === level.cushion.y &&
    state.mx === level.basket.x &&
    state.my === level.basket.y
  );
}

function keyOf(level, state) {
  const n = level.w * level.h;
  const ip = state.ix + state.iy * level.w;
  const mp = state.mx + state.my * level.w;
  return ip + mp * n + state.sunk * n * n;
}

export function solve(level, cap = 400000) {
  const start = initialState(level);
  const queue = [start];
  const prev = new Map();
  prev.set(keyOf(level, start), { dir: null, from: null });
  let qi = 0;
  let found = null;

  while (qi < queue.length) {
    const cur = queue[qi++];
    if (won(level, cur)) {
      found = cur;
      break;
    }
    for (const dir of DIRS) {
      const next = slide(level, cur, dir);
      if (!next.moved) continue;
      const state = {
        ix: next.ix,
        iy: next.iy,
        mx: next.mx,
        my: next.my,
        sunk: next.sunk,
      };
      const k = keyOf(level, state);
      if (prev.has(k)) continue;
      prev.set(k, { dir: dir.id, from: keyOf(level, cur) });
      queue.push(state);
      if (queue.length > cap) return null;
    }
  }
  if (!found) return null;

  const dirs = [];
  let k = keyOf(level, found);
  while (prev.get(k).dir) {
    dirs.push(prev.get(k).dir);
    k = prev.get(k).from;
  }
  dirs.reverse();
  return { par: dirs.length, dirs, visited: prev.size };
}

export function playDirs(level, dirs) {
  let state = initialState(level);
  const picked = [];
  for (const id of dirs) {
    const dir = DIR_BY_ID[id];
    if (!dir) throw new Error(`bad dir ${id}`);
    const next = slide(level, state, dir);
    for (const frame of next.frames) {
      for (const b of frame.berries) picked.push(b);
    }
    state = {
      ix: next.ix,
      iy: next.iy,
      mx: next.mx,
      my: next.my,
      sunk: next.sunk,
    };
  }
  return { state, won: won(level, state), picked };
}

export function starsFor(swipes, par) {
  if (swipes <= par) return 3;
  if (swipes <= par + 2) return 2;
  return 1;
}
