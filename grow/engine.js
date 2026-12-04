"use strict";

/* Deterministic vine rules. No randomness in outcomes. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GrowEngine = api;
})(typeof self !== "undefined" ? self : this, function () {
  const DIRS = {
    N: { x: 0, y: -1, name: "north" },
    E: { x: 1, y: 0, name: "east" },
    S: { x: 0, y: 1, name: "south" },
    W: { x: -1, y: 0, name: "west" },
  };
  const DIR_LIST = ["N", "E", "S", "W"];

  function key(x, y) {
    return x + "," + y;
  }

  function popcount(n) {
    let c = 0;
    let v = n;
    while (v) {
      v &= v - 1;
      c++;
    }
    return c;
  }

  function prepare(def) {
    const rows = def.rows;
    if (!rows || !rows.length) throw new Error(def.id + ": no rows");
    const h = rows.length;
    const w = Math.max.apply(null, rows.map((r) => r.length));
    const targets = [];
    const targetByKey = new Map();
    const blocked = new Set();
    let start = null;
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x] || ".";
        if (ch === "#" || ch === "S") {
          const cell = { x: x, y: y, idx: targets.length };
          targets.push(cell);
          targetByKey.set(key(x, y), cell);
          if (ch === "S") {
            if (start) throw new Error(def.id + ": two starts");
            start = cell;
          }
        } else if (ch === "X") {
          blocked.add(key(x, y));
        } else if (ch !== ".") {
          throw new Error(def.id + ": bad cell " + ch);
        }
      }
    }
    if (!start) throw new Error(def.id + ": no start");
    if (targets.length > 20) throw new Error(def.id + ": too many beds");
    const cadence = def.cadence.slice();
    if (!cadence.length || cadence.some((n) => n < 1)) {
      throw new Error(def.id + ": bad cadence");
    }
    const bonusAt = new Map();
    const bonuses = (def.bonuses || []).map((b) => {
      const k = key(b.x, b.y);
      if (!targetByKey.has(k)) throw new Error(def.id + ": bonus off the bed");
      if (bonusAt.has(k)) throw new Error(def.id + ": stacked bonus");
      const bonus = { x: b.x, y: b.y, kind: b.kind, dx: b.dx || 0, dy: b.dy || 0 };
      if (bonus.kind === "branch") {
        const side = targetByKey.get(key(bonus.x + bonus.dx, bonus.y + bonus.dy));
        if (!side) throw new Error(def.id + ": branch leads nowhere");
        if (Math.abs(bonus.dx) + Math.abs(bonus.dy) !== 1) {
          throw new Error(def.id + ": branch not adjacent");
        }
      } else if (bonus.kind !== "dew" && bonus.kind !== "burst") {
        throw new Error(def.id + ": unknown bonus " + bonus.kind);
      }
      bonusAt.set(k, bonus);
      return bonus;
    });
    return {
      id: def.id,
      name: def.name,
      blurb: def.blurb || "",
      cost: def.cost,
      reward: def.reward,
      hard: !!def.hard,
      cadence: cadence,
      rows: rows,
      w: w,
      h: h,
      targets: targets,
      targetByKey: targetByKey,
      blocked: blocked,
      start: start,
      bonuses: bonuses,
      bonusAt: bonusAt,
      fullMask: (2 ** targets.length) - 1,
    };
  }

  function reachAt(level, pulse) {
    return level.cadence[pulse % level.cadence.length];
  }

  function initialPos(level) {
    return {
      mask: 1 << level.start.idx,
      x: level.start.x,
      y: level.start.y,
      pulse: 0,
    };
  }

  function remaining(level, pos) {
    return level.targets.length - popcount(pos.mask);
  }

  function isWin(level, pos) {
    return pos.mask === level.fullMask;
  }

  /* Grow in a straight reach. Burst tiles add one more step in the same
     direction, including bursts entered by that extra step (capped).
     Blossom tiles fill one marked neighbouring bed after the reach, if it
     is still empty. Dew is recorded when the vine itself enters it. */
  function simulate(level, pos, dir) {
    const d = DIRS[dir];
    if (!d) return { ok: false, fail: "edge", cells: [], extras: [], dew: [] };
    const reach = reachAt(level, pos.pulse);
    const cells = [];
    const extras = [];
    const dew = [];
    let x = pos.x;
    let y = pos.y;
    let mask = pos.mask;

    function step() {
      const nx = x + d.x;
      const ny = y + d.y;
      const k = key(nx, ny);
      if (nx < 0 || ny < 0 || nx >= level.w || ny >= level.h || !level.targetByKey.has(k)) {
        if (level.blocked.has(k)) {
          return { fail: "stone", x: nx, y: ny };
        }
        return { fail: "edge", x: nx, y: ny };
      }
      if (level.blocked.has(k)) return { fail: "stone", x: nx, y: ny };
      const t = level.targetByKey.get(k);
      if (mask & (1 << t.idx)) return { fail: "vine", x: nx, y: ny };
      mask |= 1 << t.idx;
      x = nx;
      y = ny;
      cells.push({ x: nx, y: ny, idx: t.idx });
      return null;
    }

    for (let i = 0; i < reach; i++) {
      const err = step();
      if (err) {
        return {
          ok: false,
          fail: err.fail,
          failX: err.x,
          failY: err.y,
          cells: cells,
          extras: [],
          dew: [],
          reach: reach,
        };
      }
    }

    const burstSeen = new Set();
    let scan = 0;
    let guard = 0;
    while (guard++ < 5) {
      let extra = 0;
      for (let i = scan; i < cells.length; i++) {
        const c = cells[i];
        const b = level.bonusAt.get(key(c.x, c.y));
        if (b && b.kind === "burst" && !burstSeen.has(key(c.x, c.y))) {
          burstSeen.add(key(c.x, c.y));
          extra++;
        }
      }
      scan = cells.length;
      if (!extra) break;
      for (let i = 0; i < extra; i++) {
        const err = step();
        if (err) {
          return {
            ok: false,
            fail: err.fail,
            failX: err.x,
            failY: err.y,
            cells: cells,
            extras: [],
            dew: [],
            reach: reach,
            burst: true,
          };
        }
      }
    }

    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const b = level.bonusAt.get(key(c.x, c.y));
      if (!b) continue;
      if (b.kind === "branch") {
        const sx = c.x + b.dx;
        const sy = c.y + b.dy;
        const side = level.targetByKey.get(key(sx, sy));
        if (side && !(mask & (1 << side.idx))) {
          mask |= 1 << side.idx;
          extras.push({ x: sx, y: sy, idx: side.idx, fromX: c.x, fromY: c.y });
        }
      } else if (b.kind === "dew") {
        dew.push({ x: c.x, y: c.y });
      }
    }

    return {
      ok: true,
      cells: cells,
      extras: extras,
      dew: dew,
      mask: mask,
      x: x,
      y: y,
      pulse: pos.pulse + 1,
      reach: reach,
      burst: burstSeen.size > 0,
    };
  }

  function legalDirs(level, pos) {
    const out = [];
    for (let i = 0; i < DIR_LIST.length; i++) {
      const dir = DIR_LIST[i];
      const sim = simulate(level, pos, dir);
      if (sim.ok) out.push(dir);
    }
    return out;
  }

  function solve(level, pos, nodeLimit) {
    const limit = nodeLimit || 250000;
    const full = level.fullMask;
    if (pos.mask === full) return [];
    const startKey = pos.mask + ":" + pos.x + "," + pos.y + ":" + pos.pulse;
    const q = [{ mask: pos.mask, x: pos.x, y: pos.y, pulse: pos.pulse, path: [] }];
    const seen = new Set([startKey]);
    let head = 0;
    let nodes = 0;
    while (head < q.length) {
      const cur = q[head++];
      if (cur.mask === full) return cur.path;
      for (let i = 0; i < DIR_LIST.length; i++) {
        const dir = DIR_LIST[i];
        const sim = simulate(level, cur, dir);
        if (!sim.ok) continue;
        const nk = sim.mask + ":" + sim.x + "," + sim.y + ":" + sim.pulse;
        if (seen.has(nk)) continue;
        seen.add(nk);
        q.push({
          mask: sim.mask,
          x: sim.x,
          y: sim.y,
          pulse: sim.pulse,
          path: cur.path.concat(dir),
        });
        nodes++;
        if (nodes > limit) return null;
      }
    }
    return null;
  }

  function preview(level, pos, dir) {
    const sim = simulate(level, pos, dir);
    const base = {
      dir: dir,
      reach: reachAt(level, pos.pulse),
      ok: sim.ok,
      cells: sim.cells,
      extras: sim.extras || [],
      dew: sim.dew || [],
      fail: sim.fail || null,
      failX: sim.failX,
      failY: sim.failY,
      burst: !!sim.burst,
      win: false,
      deadEnd: false,
      pulse: sim.ok ? sim.pulse : pos.pulse,
    };
    if (!sim.ok) return base;
    const next = { mask: sim.mask, x: sim.x, y: sim.y, pulse: sim.pulse };
    base.win = isWin(level, next);
    if (!base.win) base.deadEnd = legalDirs(level, next).length === 0;
    base.next = next;
    return base;
  }

  return {
    DIRS: DIRS,
    DIR_LIST: DIR_LIST,
    key: key,
    popcount: popcount,
    prepare: prepare,
    reachAt: reachAt,
    initialPos: initialPos,
    remaining: remaining,
    isWin: isWin,
    simulate: simulate,
    legalDirs: legalDirs,
    solve: solve,
    preview: preview,
  };
});
