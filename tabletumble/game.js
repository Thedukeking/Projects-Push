/* Table Tumble — 3×4 Rack Prototype.
   Layered tile pile feeds a 3-wide × 4-tall wooden rack. Horizontal or vertical
   runs of 3 identical tiles clear; tiles above tumble down and can chain. */
(function (root) {
  "use strict";

  const ALL_TYPES = [
    "muffin", "teacup", "strawberry", "honeypot", "clover", "lavender",
    "croissant", "mushroom", "jamjar", "lemontart", "teapot", "daisy"
  ];
  const COLS = 3, ROWS = 4;

  // Level 1: 24 tiles / 5 types / 3 layers. 2–4: 30–42 / 6–8 / 3–4. 5–10: 48–66 / 8–11 / 4–5.
  const LEVELS = {
    1:  { count: 24, types: 5,  layers: 3, shape: "pyramid" },
    2:  { count: 30, types: 6,  layers: 3, shape: "diamond" },
    3:  { count: 36, types: 7,  layers: 3, shape: "tiers" },
    4:  { count: 42, types: 8,  layers: 4, shape: "frame" },
    5:  { count: 48, types: 8,  layers: 4, shape: "cross" },
    6:  { count: 51, types: 9,  layers: 4, shape: "twinstacks" },
    7:  { count: 54, types: 9,  layers: 5, shape: "pyramid" },
    8:  { count: 60, types: 10, layers: 5, shape: "diamond" },
    9:  { count: 63, types: 10, layers: 5, shape: "tiers" },
    10: { count: 66, types: 11, layers: 5, shape: "frame" }
  };
  const MAX_LEVEL = 10;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  // Coverage: tile b on a higher layer blocks a if |dx| < 2 and |dy| < 2 (tiles are 2x2 half-grid units).
  function computeCovered(tiles) {
    for (let i = 0; i < tiles.length; i++) {
      const a = tiles[i];
      if (a.removed) { a.covered = false; continue; }
      let blocked = false;
      for (let j = 0; j < tiles.length; j++) {
        const b = tiles[j];
        if (!b.removed && b.layer > a.layer && Math.abs(b.gx - a.gx) < 2 && Math.abs(b.gy - a.gy) < 2) { blocked = true; break; }
      }
      a.covered = blocked;
    }
  }

  function buildShapeSlots(shape, targetCount, maxLayers, rng) {
    const slots = [];
    const add = (gx, gy, layer) => {
      if (gx < 0 || gx > 8 || gy < 0 || gy > 8 || layer < 0 || layer >= maxLayers) return;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (s.layer === layer && Math.abs(s.gx - gx) < 2 && Math.abs(s.gy - gy) < 2) return;
      }
      slots.push({ gx, gy, layer });
    };
    if (shape === "pyramid") {
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) add(c * 2, r * 2, 0);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) add(1 + c * 2, 1 + r * 2, 1);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) add(2 + c * 2, 2 + r * 2, 2);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) add(3 + c * 2, 3 + r * 2, 3);
      add(4, 4, 4); add(2, 4, 4); add(6, 4, 4); add(4, 2, 4); add(4, 6, 4);
    } else if (shape === "twinstacks") {
      for (let l = 0; l < maxLayers; l++) {
        const off = l % 2;
        for (let r = 0; r < 4; r++) {
          add(0 + off, r * 2 + off, l); add(2 + off, r * 2 + off, l);
          add(6 - off, r * 2 + off, l); add(8 - off, r * 2 + off, l);
        }
        add(4, 2 + (l % 3) * 2, l);
      }
      for (let c = 0; c < 5; c++) { add(c * 2, 0, 0); add(c * 2, 8, 0); }
    } else if (shape === "diamond") {
      const rings = [
        [[4,0],[2,2],[4,2],[6,2],[0,4],[2,4],[4,4],[6,4],[8,4],[2,6],[4,6],[6,6],[4,8],[0,2],[8,2],[0,6],[8,6],[2,0],[6,0],[2,8],[6,8],[0,0],[8,0],[0,8],[8,8]],
        [[3,1],[5,1],[1,3],[3,3],[5,3],[7,3],[1,5],[3,5],[5,5],[7,5],[3,7],[5,7],[1,1],[7,1],[1,7],[7,7]],
        [[4,2],[2,4],[4,4],[6,4],[4,6],[2,2],[6,2],[2,6],[6,6]],
        [[3,3],[5,3],[3,5],[5,5],[1,4],[7,4],[4,1],[4,7]],
        [[4,4],[2,4],[6,4],[4,2],[4,6]]
      ];
      for (let l = 0; l < Math.min(maxLayers, rings.length); l++) rings[l].forEach(([gx, gy]) => add(gx, gy, l));
    } else if (shape === "frame") {
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) add(c * 2, r * 2, 0);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) add(1 + c * 2, 1 + r * 2, 1);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) add(2 + c * 2, 2 + r * 2, 2);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) add(3 + c * 2, 3 + r * 2, 3);
      add(2, 2, 4); add(6, 2, 4); add(2, 6, 4); add(6, 6, 4); add(4, 4, 4);
    } else if (shape === "cross") {
      for (let l = 0; l < maxLayers; l++) {
        const shift = l % 2;
        const maxI = shift === 0 ? 5 : 4;
        for (let r = 0; r < maxI; r++) for (let c = 0; c < maxI; c++) {
          const gx = c * 2 + shift, gy = r * 2 + shift;
          if (Math.abs(gx - 4) <= 2 || Math.abs(gy - 4) <= 2) add(gx, gy, l);
        }
      }
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) add(c * 2, r * 2, 0);
    } else {
      for (let l = 0; l < maxLayers; l++) {
        const off = l % 2;
        const maxC = off === 0 ? 5 : 4;
        for (let r = 0; r < maxC; r++) for (let c = 0; c < maxC; c++) add(c * 2 + off, r * 2 + off, l);
      }
    }

    const jitter = new Map();
    slots.forEach((s) => jitter.set(s, rng() * 0.6));
    slots.sort((a, b) => {
      if (a.layer !== b.layer) return a.layer - b.layer;
      return (Math.hypot(a.gx - 4, a.gy - 4) + jitter.get(a)) - (Math.hypot(b.gx - 4, b.gy - 4) + jitter.get(b));
    });
    for (let l = 0; l < maxLayers && slots.length < targetCount; l++) {
      const off = l % 2;
      const maxC = off === 0 ? 5 : 4;
      for (let r = 0; r < maxC && slots.length < targetCount; r++)
        for (let c = 0; c < maxC && slots.length < targetCount; c++) add(c * 2 + off, r * 2 + off, l);
    }

    const byLayer = [];
    for (let l = 0; l < maxLayers; l++) byLayer.push(slots.filter((s) => s.layer === l));
    let quotas;
    if (maxLayers === 3) quotas = [0.48, 0.34, 0.18];
    else if (maxLayers === 4) quotas = [0.38, 0.30, 0.20, 0.12];
    else quotas = [0.32, 0.26, 0.20, 0.14, 0.08];

    const chosen = [], chosenSet = new Set();
    for (let l = maxLayers - 1; l >= 0; l--) {
      const want = Math.max(2, Math.round(targetCount * (quotas[l] || 0.15)));
      const pool = byLayer[l] || [];
      for (let i = 0; i < Math.min(want, pool.length) && chosen.length < targetCount; i++) { chosen.push(pool[i]); chosenSet.add(pool[i]); }
    }
    for (let i = 0; i < slots.length && chosen.length < targetCount; i++) {
      if (!chosenSet.has(slots[i])) { chosen.push(slots[i]); chosenSet.add(slots[i]); }
    }
    return chosen.slice(0, targetCount);
  }

  /* ================= Rack rules (pure) ================= */
  function cloneRack(r) { return r.map((c) => c.slice()); }
  function rackCount(r) { return r[0].length + r[1].length + r[2].length; }

  // Find all tiles that belong to a horizontal row of 3 or a vertical run of 3.
  function findMatches(r) {
    const hit = [new Set(), new Set(), new Set()];
    for (let row = 0; row < ROWS; row++) {
      const a = r[0][row], b = r[1][row], c = r[2][row];
      if (a && a === b && b === c) { hit[0].add(row); hit[1].add(row); hit[2].add(row); }
    }
    for (let c = 0; c < COLS; c++) {
      for (let s = 0; s + 2 < ROWS; s++) {
        const a = r[c][s];
        if (a && a === r[c][s + 1] && a === r[c][s + 2]) { hit[c].add(s); hit[c].add(s + 1); hit[c].add(s + 2); }
      }
    }
    return hit;
  }

  // Resolve all clears + gravity cascades. Returns list of steps:
  // { clear: [[rows col0],[col1],[col2]], after: rack snapshot after gravity }
  function resolveRack(rack) {
    let r = cloneRack(rack);
    const steps = [];
    for (let guard = 0; guard < 20; guard++) {
      const hit = findMatches(r);
      const n = hit[0].size + hit[1].size + hit[2].size;
      if (!n) break;
      const cleared = hit.map((s) => Array.from(s).sort((a, b) => a - b));
      r = r.map((col, c) => col.filter((_, row) => !hit[c].has(row)));
      steps.push({ clear: cleared, after: cloneRack(r) });
    }
    return { rack: r, steps };
  }

  function dropInto(rack, col, type) {
    const r = cloneRack(rack);
    r[col].push(type);
    return resolveRack(r);
  }

  /* ================= Solvability search (rack rules) ================= */
  // DFS over (tile, column) choices with memo on failure; proves a winning line exists.
  function solveRack(tiles, nodeBudget) {
    const n = tiles.length;
    const blockers = tiles.map(() => []); // tiles directly above
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (tiles[j].layer > tiles[i].layer && Math.abs(tiles[j].gx - tiles[i].gx) < 2 && Math.abs(tiles[j].gy - tiles[i].gy) < 2) blockers[i].push(j);
    }
    const removed = new Array(n).fill(false);
    const failed = new Set();
    let nodes = 0, budgetHit = false;
    const key = (rack) => removed.map((x) => (x ? 1 : 0)).join("") + "|" + rack.map((c) => c.join(",")).join("/");

    function free() {
      const out = [];
      for (let i = 0; i < n; i++) {
        if (removed[i]) continue;
        let cov = false;
        for (const b of blockers[i]) if (!removed[b]) { cov = true; break; }
        if (!cov) out.push(i);
      }
      return out;
    }

    function dfs(rack, left) {
      if (left === 0) return rackCount(rack) === 0;
      if (++nodes > nodeBudget) { budgetHit = true; return false; }
      const k = key(rack);
      if (failed.has(k)) return false;
      const fr = free();
      const moves = [];
      const seenTypes = new Set();
      for (const i of fr) {
        // symmetric free tiles of same type: try one
        const tk = tiles[i].type + "@" + tiles[i].layer;
        if (seenTypes.has(tk)) continue;
        seenTypes.add(tk);
        for (let c = 0; c < COLS; c++) {
          if (rack[c].length >= ROWS) continue;
          const res = dropInto(rack, c, tiles[i].type);
          const after = res.rack;
          const cnt = rackCount(after);
          if (cnt >= COLS * ROWS && left - 1 > 0) continue; // full rack = fail
          let score = res.steps.length * 100 - cnt * 3;
          // reward setups: tile landing next to same type
          const col = after[c];
          if (col.length >= 2 && col[col.length - 2] === tiles[i].type) score += 12;
          moves.push({ i, c, after, score });
        }
      }
      moves.sort((a, b) => b.score - a.score);
      for (const m of moves) {
        removed[m.i] = true;
        const ok = dfs(m.after, left - 1);
        removed[m.i] = false;
        if (ok) { solution.push([m.i, m.c]); return true; }
        if (budgetHit) return false;
      }
      failed.add(k);
      return false;
    }
    const solution = [];
    const ok = dfs([[], [], []], n);
    return { ok, nodes, budgetHit, solution: solution.reverse() };
  }

  function levelSpec(level) {
    const L = Math.max(1, Math.min(MAX_LEVEL, level | 0));
    return Object.assign({ level: L }, LEVELS[L]);
  }

  // Pre-generated deterministic levels (same generator + rack solvability search, run offline
  // so the page never stalls). Each is proven solvable under the 3x4 rack rules.
  const BAKED = {"1":{"shape":"pyramid","typeCount":5,"layerCount":3,"layersUsed":3,"salt":0,"tiles":[[4,4,2,"lavender"],[6,4,2,"mushroom"],[2,4,2,"mushroom"],[4,6,2,"mushroom"],[3,3,1,"lavender"],[5,3,1,"lemontart"],[5,5,1,"mushroom"],[3,5,1,"lemontart"],[5,7,1,"croissant"],[1,5,1,"croissant"],[1,3,1,"clover"],[3,1,1,"clover"],[4,4,0,"clover"],[2,4,0,"lavender"],[4,2,0,"lavender"],[6,4,0,"lavender"],[4,6,0,"mushroom"],[6,6,0,"mushroom"],[2,2,0,"clover"],[6,2,0,"clover"],[2,6,0,"lavender"],[8,4,0,"croissant"],[0,4,0,"lemontart"],[4,0,0,"clover"]],"solution":[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[7,0],[6,1],[8,1],[9,1],[21,1],[16,1],[17,1],[10,1],[11,1],[12,1],[13,1],[14,2],[22,0],[15,0],[20,0],[18,0],[19,0],[23,0]]},"2":{"shape":"diamond","typeCount":6,"layerCount":3,"layersUsed":3,"salt":0,"tiles":[[4,4,2,"jamjar"],[6,4,2,"croissant"],[2,4,2,"strawberry"],[4,2,2,"croissant"],[4,6,2,"strawberry"],[5,3,1,"jamjar"],[3,3,1,"strawberry"],[3,5,1,"honeypot"],[5,5,1,"jamjar"],[1,5,1,"jamjar"],[5,1,1,"strawberry"],[5,7,1,"croissant"],[7,3,1,"croissant"],[7,5,1,"jamjar"],[3,1,1,"jamjar"],[4,4,0,"daisy"],[4,6,0,"teacup"],[6,4,0,"croissant"],[4,2,0,"honeypot"],[2,4,0,"daisy"],[6,2,0,"teacup"],[2,2,0,"strawberry"],[6,6,0,"strawberry"],[2,6,0,"teacup"],[0,4,0,"teacup"],[4,0,0,"honeypot"],[8,4,0,"daisy"],[4,8,0,"croissant"],[0,6,0,"teacup"],[2,8,0,"teacup"]],"solution":[[0,0],[1,0],[3,0],[12,0],[5,0],[13,0],[2,0],[4,0],[6,0],[7,0],[8,0],[9,0],[14,0],[10,0],[21,0],[11,0],[15,1],[19,1],[26,1],[18,1],[25,2],[16,1],[20,1],[17,1],[22,0],[23,1],[24,2],[28,2],[27,2],[29,2]]},"3":{"shape":"tiers","typeCount":7,"layerCount":3,"layersUsed":3,"salt":6,"tiles":[[4,4,2,"lavender"],[2,4,2,"lemontart"],[4,6,2,"lavender"],[4,2,2,"jamjar"],[6,4,2,"jamjar"],[2,6,2,"lavender"],[3,3,1,"jamjar"],[3,5,1,"jamjar"],[5,3,1,"lemontart"],[5,5,1,"jamjar"],[7,3,1,"teacup"],[1,5,1,"mushroom"],[3,7,1,"lemontart"],[1,3,1,"mushroom"],[5,7,1,"mushroom"],[7,5,1,"lemontart"],[3,1,1,"mushroom"],[5,1,1,"mushroom"],[4,4,0,"muffin"],[2,4,0,"mushroom"],[4,2,0,"daisy"],[4,6,0,"daisy"],[6,4,0,"muffin"],[6,2,0,"lemontart"],[2,6,0,"jamjar"],[6,6,0,"daisy"],[2,2,0,"lemontart"],[4,0,0,"teacup"],[4,8,0,"daisy"],[0,4,0,"teacup"],[0,6,0,"daisy"],[2,0,0,"muffin"],[2,8,0,"daisy"],[8,4,0,"muffin"],[6,8,0,"muffin"],[0,2,0,"muffin"]],"solution":[[0,0],[2,0],[5,0],[1,0],[12,0],[3,0],[4,0],[6,1],[7,1],[9,1],[8,1],[15,2],[10,0],[11,1],[13,1],[14,1],[16,1],[17,1],[19,1],[18,1],[22,1],[31,1],[20,1],[21,1],[25,1],[23,1],[26,2],[24,0],[28,1],[30,1],[27,1],[32,1],[33,2],[34,2],[29,2],[35,2]]},"4":{"shape":"frame","typeCount":8,"layerCount":4,"layersUsed":4,"salt":4,"tiles":[[3,3,3,"teapot"],[5,5,3,"daisy"],[5,3,3,"daisy"],[3,5,3,"daisy"],[4,4,2,"honeypot"],[6,4,2,"teapot"],[4,6,2,"clover"],[4,2,2,"honeypot"],[2,4,2,"lavender"],[2,2,2,"croissant"],[2,6,2,"clover"],[6,6,2,"teapot"],[5,5,1,"croissant"],[3,5,1,"lavender"],[3,3,1,"daisy"],[5,3,1,"daisy"],[3,1,1,"honeypot"],[1,3,1,"honeypot"],[7,3,1,"honeypot"],[7,5,1,"honeypot"],[3,7,1,"clover"],[5,7,1,"croissant"],[1,5,1,"daisy"],[5,1,1,"lemontart"],[7,1,1,"croissant"],[4,4,0,"clover"],[6,4,0,"lavender"],[4,2,0,"teacup"],[4,6,0,"lemontart"],[2,4,0,"lavender"],[6,2,0,"teacup"],[6,6,0,"croissant"],[2,2,0,"clover"],[2,6,0,"lemontart"],[0,4,0,"lemontart"],[4,8,0,"croissant"],[8,4,0,"lavender"],[0,6,0,"clover"],[4,0,0,"teacup"],[0,2,0,"lemontart"],[8,2,0,"lavender"],[2,8,0,"lemontart"]],"solution":[[0,0],[1,0],[2,0],[3,0],[5,0],[11,0],[4,0],[7,0],[18,0],[6,0],[10,0],[20,0],[8,0],[13,0],[9,0],[12,0],[14,1],[15,1],[22,1],[16,1],[17,1],[19,1],[21,1],[24,1],[31,1],[23,1],[28,1],[33,1],[25,1],[32,1],[37,1],[26,1],[29,2],[35,0],[36,0],[40,0],[27,0],[30,0],[38,0],[34,0],[39,0],[41,0]]},"5":{"shape":"cross","typeCount":8,"layerCount":4,"layersUsed":4,"salt":2,"tiles":[[5,5,3,"teacup"],[3,5,3,"mushroom"],[3,3,3,"teacup"],[5,3,3,"jamjar"],[1,3,3,"jamjar"],[1,5,3,"daisy"],[4,4,2,"daisy"],[2,4,2,"mushroom"],[6,4,2,"lavender"],[4,2,2,"mushroom"],[4,6,2,"teacup"],[6,2,2,"jamjar"],[2,2,2,"teacup"],[2,6,2,"lavender"],[6,6,2,"daisy"],[4,0,2,"teacup"],[5,5,1,"mushroom"],[3,3,1,"lavender"],[3,5,1,"daisy"],[5,3,1,"teacup"],[1,3,1,"jamjar"],[5,7,1,"mushroom"],[7,3,1,"muffin"],[3,7,1,"muffin"],[3,1,1,"jamjar"],[5,1,1,"muffin"],[1,5,1,"croissant"],[7,5,1,"mushroom"],[4,4,0,"honeypot"],[4,2,0,"lavender"],[2,4,0,"honeypot"],[4,6,0,"honeypot"],[6,4,0,"muffin"],[6,6,0,"jamjar"],[2,6,0,"lavender"],[6,2,0,"croissant"],[2,2,0,"honeypot"],[8,4,0,"daisy"],[4,8,0,"honeypot"],[2,0,0,"daisy"],[0,6,0,"muffin"],[4,0,0,"lavender"],[0,4,0,"honeypot"],[8,2,0,"muffin"],[8,6,0,"croissant"],[6,8,0,"croissant"],[6,0,0,"croissant"],[0,2,0,"croissant"]],"solution":[[0,0],[2,0],[15,0],[1,0],[3,0],[4,0],[11,0],[9,0],[5,0],[6,0],[7,1],[8,1],[13,1],[10,2],[12,2],[17,1],[19,2],[14,1],[16,2],[18,0],[21,0],[27,0],[20,0],[24,0],[33,0],[39,1],[22,0],[37,1],[23,0],[25,0],[26,0],[35,0],[44,0],[28,0],[30,0],[31,0],[29,0],[34,0],[41,0],[32,0],[40,0],[43,0],[36,0],[38,0],[42,0],[45,0],[46,0],[47,0]]},"6":{"shape":"twinstacks","typeCount":9,"layerCount":4,"layersUsed":4,"salt":7,"tiles":[[3,3,3,"mushroom"],[5,3,3,"daisy"],[3,5,3,"mushroom"],[5,5,3,"honeypot"],[1,3,3,"honeypot"],[5,1,3,"daisy"],[2,4,2,"jamjar"],[4,6,2,"lavender"],[6,4,2,"daisy"],[6,2,2,"lavender"],[2,6,2,"honeypot"],[6,6,2,"lavender"],[2,2,2,"mushroom"],[8,4,2,"jamjar"],[0,4,2,"lavender"],[2,0,2,"jamjar"],[5,3,1,"muffin"],[3,5,1,"lavender"],[3,3,1,"daisy"],[5,5,1,"daisy"],[1,5,1,"lemontart"],[5,1,1,"mushroom"],[1,3,1,"teapot"],[7,3,1,"mushroom"],[3,1,1,"lemontart"],[3,7,1,"lemontart"],[5,7,1,"daisy"],[7,5,1,"teapot"],[1,1,1,"lavender"],[1,7,1,"muffin"],[7,1,1,"mushroom"],[4,2,0,"honeypot"],[6,4,0,"muffin"],[2,4,0,"jamjar"],[6,2,0,"muffin"],[6,6,0,"teacup"],[2,6,0,"lemontart"],[2,2,0,"jamjar"],[4,8,0,"lemontart"],[8,4,0,"muffin"],[0,4,0,"jamjar"],[4,0,0,"honeypot"],[2,8,0,"teapot"],[8,2,0,"lemontart"],[6,8,0,"honeypot"],[6,0,0,"muffin"],[2,0,0,"teacup"],[0,2,0,"teapot"],[8,6,0,"teapot"],[0,6,0,"teacup"],[0,8,0,"teapot"]],"solution":[[0,0],[2,0],[1,0],[5,0],[3,1],[4,1],[10,1],[6,1],[13,1],[15,1],[7,1],[9,1],[11,1],[8,1],[19,1],[26,1],[12,1],[21,2],[18,0],[23,0],[30,0],[14,0],[17,0],[28,0],[16,0],[29,0],[34,0],[20,0],[24,0],[25,0],[22,0],[27,0],[42,0],[31,0],[41,0],[44,0],[32,0],[39,0],[45,0],[33,0],[37,0],[40,0],[35,0],[46,0],[49,0],[36,0],[38,0],[43,0],[47,0],[48,0],[50,0]]},"7":{"shape":"pyramid","typeCount":9,"layerCount":5,"layersUsed":5,"salt":5,"tiles":[[4,4,4,"mushroom"],[6,4,4,"teacup"],[2,4,4,"teacup"],[4,2,4,"teacup"],[5,5,3,"daisy"],[3,5,3,"mushroom"],[3,3,3,"teapot"],[5,3,3,"mushroom"],[4,4,2,"jamjar"],[6,4,2,"lavender"],[2,4,2,"mushroom"],[4,6,2,"lavender"],[4,2,2,"daisy"],[2,2,2,"daisy"],[2,6,2,"teapot"],[6,6,2,"strawberry"],[6,2,2,"teapot"],[5,5,1,"jamjar"],[3,5,1,"jamjar"],[3,3,1,"teacup"],[5,3,1,"honeypot"],[1,3,1,"honeypot"],[5,1,1,"lavender"],[7,5,1,"jamjar"],[3,7,1,"strawberry"],[3,1,1,"honeypot"],[7,3,1,"strawberry"],[5,7,1,"daisy"],[1,5,1,"strawberry"],[1,7,1,"mushroom"],[7,1,1,"mushroom"],[4,4,0,"lemontart"],[4,6,0,"lemontart"],[2,4,0,"teapot"],[6,4,0,"lemontart"],[4,2,0,"lemontart"],[6,6,0,"teacup"],[2,2,0,"lemontart"],[6,2,0,"honeypot"],[2,6,0,"jamjar"],[4,0,0,"jamjar"],[8,4,0,"lemontart"],[4,8,0,"honeypot"],[0,4,0,"daisy"],[6,0,0,"strawberry"],[0,2,0,"lavender"],[2,0,0,"lavender"],[8,2,0,"daisy"],[2,8,0,"strawberry"],[6,8,0,"lavender"],[0,6,0,"teacup"],[8,6,0,"teapot"],[8,0,0,"teapot"],[0,8,0,"honeypot"]],"solution":[[0,0],[1,0],[2,0],[3,0],[5,0],[7,0],[4,0],[6,0],[14,0],[16,0],[12,0],[13,0],[8,0],[9,0],[11,0],[22,0],[10,0],[29,0],[30,0],[18,0],[15,0],[24,0],[17,1],[23,2],[26,0],[19,0],[20,0],[21,0],[25,1],[38,1],[53,1],[27,1],[47,1],[28,2],[43,1],[44,2],[48,2],[31,1],[32,1],[34,1],[33,1],[51,1],[52,1],[35,1],[37,1],[41,1],[39,1],[40,2],[42,0],[36,0],[50,0],[45,0],[46,0],[49,0]]},"8":{"shape":"diamond","typeCount":10,"layerCount":5,"layersUsed":5,"salt":4,"tiles":[[4,4,4,"croissant"],[4,2,4,"teapot"],[6,4,4,"jamjar"],[4,6,4,"croissant"],[2,4,4,"teapot"],[3,5,3,"jamjar"],[3,3,3,"jamjar"],[5,5,3,"teapot"],[5,3,3,"daisy"],[4,1,3,"teapot"],[7,4,3,"honeypot"],[1,4,3,"teapot"],[4,7,3,"croissant"],[4,4,2,"daisy"],[4,6,2,"mushroom"],[2,4,2,"honeypot"],[4,2,2,"daisy"],[6,4,2,"lemontart"],[6,2,2,"strawberry"],[2,2,2,"teapot"],[6,6,2,"honeypot"],[2,6,2,"mushroom"],[5,3,1,"lemontart"],[3,3,1,"jamjar"],[5,5,1,"clover"],[3,5,1,"jamjar"],[5,1,1,"lemontart"],[1,3,1,"strawberry"],[5,7,1,"jamjar"],[3,7,1,"clover"],[7,3,1,"clover"],[7,5,1,"lavender"],[3,1,1,"mushroom"],[1,5,1,"mushroom"],[7,7,1,"strawberry"],[1,1,1,"mushroom"],[1,7,1,"mushroom"],[7,1,1,"croissant"],[4,4,0,"daisy"],[4,2,0,"lavender"],[4,6,0,"croissant"],[6,4,0,"lavender"],[2,4,0,"clover"],[6,6,0,"lemontart"],[6,2,0,"strawberry"],[2,6,0,"daisy"],[2,2,0,"strawberry"],[0,4,0,"honeypot"],[4,0,0,"clover"],[4,8,0,"daisy"],[8,4,0,"lavender"],[0,2,0,"clover"],[2,0,0,"lavender"],[8,2,0,"honeypot"],[0,6,0,"strawberry"],[6,0,0,"croissant"],[2,8,0,"lavender"],[8,6,0,"lemontart"],[6,8,0,"honeypot"],[8,0,0,"lemontart"]],"solution":[[0,0],[3,0],[12,0],[1,0],[4,0],[9,0],[2,0],[5,0],[6,0],[7,0],[11,0],[19,0],[8,0],[13,0],[16,0],[10,0],[15,0],[20,0],[14,0],[21,0],[32,0],[17,0],[18,0],[27,0],[34,0],[22,0],[26,0],[23,0],[25,0],[28,0],[24,0],[29,0],[30,0],[31,0],[39,0],[41,0],[33,0],[35,0],[36,0],[37,0],[40,0],[55,0],[38,0],[45,0],[49,0],[42,0],[48,0],[51,0],[43,0],[57,0],[59,0],[44,0],[46,0],[54,0],[47,0],[53,0],[58,0],[50,0],[52,0],[56,0]]},"9":{"shape":"tiers","typeCount":10,"layerCount":5,"layersUsed":5,"salt":6,"tiles":[[4,4,4,"croissant"],[6,4,4,"lemontart"],[4,2,4,"mushroom"],[4,6,4,"lemontart"],[2,4,4,"lemontart"],[3,3,3,"croissant"],[5,3,3,"strawberry"],[5,5,3,"muffin"],[3,5,3,"croissant"],[3,7,3,"croissant"],[1,5,3,"croissant"],[3,1,3,"croissant"],[7,3,3,"mushroom"],[5,1,3,"mushroom"],[4,4,2,"daisy"],[6,4,2,"clover"],[4,6,2,"honeypot"],[4,2,2,"strawberry"],[2,4,2,"muffin"],[6,2,2,"strawberry"],[6,6,2,"honeypot"],[2,6,2,"honeypot"],[2,2,2,"daisy"],[0,4,2,"teapot"],[4,8,2,"muffin"],[8,4,2,"honeypot"],[4,0,2,"clover"],[3,5,1,"teapot"],[5,3,1,"daisy"],[5,5,1,"teapot"],[3,3,1,"strawberry"],[1,3,1,"teapot"],[7,5,1,"mushroom"],[1,5,1,"honeypot"],[5,7,1,"teapot"],[3,7,1,"clover"],[7,3,1,"honeypot"],[3,1,1,"clover"],[5,1,1,"daisy"],[1,7,1,"teapot"],[7,1,1,"clover"],[1,1,1,"daisy"],[7,7,1,"daisy"],[4,4,0,"jamjar"],[6,4,0,"lemontart"],[4,6,0,"mushroom"],[4,2,0,"jamjar"],[2,4,0,"strawberry"],[2,6,0,"strawberry"],[6,6,0,"lemontart"],[2,2,0,"jamjar"],[6,2,0,"muffin"],[0,4,0,"muffin"],[4,0,0,"lemontart"],[8,4,0,"mushroom"],[4,8,0,"mushroom"],[2,0,0,"clover"],[0,2,0,"jamjar"],[8,2,0,"mushroom"],[6,0,0,"mushroom"],[0,6,0,"muffin"],[8,6,0,"jamjar"],[6,8,0,"jamjar"]],"solution":[[0,0],[1,0],[3,0],[4,0],[8,0],[9,0],[2,0],[12,0],[13,0],[5,0],[10,0],[11,0],[6,0],[17,0],[19,0],[7,0],[18,0],[24,0],[14,0],[22,0],[41,0],[15,0],[26,0],[37,0],[16,0],[20,0],[21,0],[23,0],[27,0],[29,0],[25,0],[33,0],[36,0],[28,0],[38,0],[42,0],[30,0],[31,0],[34,0],[39,0],[47,0],[32,0],[54,0],[35,1],[40,1],[56,1],[43,1],[46,1],[50,1],[44,1],[49,1],[53,1],[51,1],[52,1],[45,1],[55,1],[57,2],[61,2],[58,2],[59,2],[48,0],[60,1],[62,2]]},"10":{"shape":"frame","typeCount":11,"layerCount":5,"layersUsed":5,"salt":8,"tiles":[[4,4,4,"jamjar"],[2,2,4,"jamjar"],[2,6,4,"strawberry"],[6,6,4,"strawberry"],[6,2,4,"jamjar"],[3,3,3,"croissant"],[5,3,3,"strawberry"],[3,5,3,"lavender"],[5,5,3,"strawberry"],[4,4,2,"teacup"],[2,4,2,"croissant"],[4,2,2,"lemontart"],[4,6,2,"lemontart"],[6,4,2,"lavender"],[6,6,2,"croissant"],[2,2,2,"teacup"],[6,2,2,"lavender"],[2,6,2,"teacup"],[0,0,2,"strawberry"],[2,0,2,"lemontart"],[4,0,2,"strawberry"],[6,0,2,"teapot"],[5,5,1,"muffin"],[5,3,1,"daisy"],[3,5,1,"clover"],[3,3,1,"croissant"],[5,1,1,"teapot"],[3,1,1,"daisy"],[1,3,1,"clover"],[7,3,1,"mushroom"],[3,7,1,"teacup"],[7,5,1,"teapot"],[1,5,1,"muffin"],[5,7,1,"muffin"],[7,1,1,"clover"],[1,7,1,"lavender"],[1,1,1,"teacup"],[7,7,1,"muffin"],[4,4,0,"mushroom"],[6,4,0,"daisy"],[4,2,0,"mushroom"],[2,4,0,"daisy"],[4,6,0,"teapot"],[6,6,0,"mushroom"],[6,2,0,"lemontart"],[2,6,0,"mushroom"],[2,2,0,"mushroom"],[8,4,0,"jamjar"],[4,0,0,"clover"],[4,8,0,"muffin"],[8,6,0,"teapot"],[6,0,0,"croissant"],[0,4,0,"daisy"],[0,2,0,"lavender"],[2,0,0,"lavender"],[6,8,0,"croissant"],[8,2,0,"clover"],[0,6,0,"clover"],[2,8,0,"jamjar"],[8,0,0,"jamjar"],[0,0,0,"lemontart"],[0,8,0,"lemontart"],[8,8,0,"daisy"],[8,0,2,"teapot"],[0,2,2,"teacup"],[8,2,2,"muffin"]],"solution":[[0,0],[1,0],[4,0],[2,0],[3,0],[6,0],[5,0],[7,0],[16,0],[8,0],[9,1],[15,1],[17,1],[10,1],[14,2],[18,0],[11,1],[12,1],[19,1],[13,1],[35,2],[20,0],[21,0],[26,0],[31,0],[22,0],[32,0],[33,0],[23,0],[27,0],[24,0],[25,1],[30,1],[64,1],[36,1],[28,1],[48,1],[57,1],[37,1],[49,1],[65,1],[55,1],[29,1],[38,2],[40,2],[43,2],[39,2],[41,2],[52,2],[42,2],[50,2],[63,2],[34,1],[44,2],[60,2],[61,2],[47,2],[58,2],[45,2],[56,2],[62,0],[53,0],[46,0],[51,1],[54,0],[59,2]]}};

  function generateLevel(level) {
    const spec = levelSpec(level);
    const B = BAKED[spec.level];
    const tiles = B.tiles.map((t, i) => ({ uid: i, gx: t[0], gy: t[1], layer: t[2], type: t[3], removed: false, covered: false }));
    return { level: spec.level, shape: B.shape, typeCount: B.typeCount, layerCount: B.layerCount, layersUsed: B.layersUsed, tiles, solvable: true, solution: B.solution.map((m) => m.slice()) };
  }
  function cloneLevel(L) {
    return Object.assign({}, L, { tiles: L.tiles.map((t) => Object.assign({}, t, { removed: false, covered: false })) });
  }

  const api = { ALL_TYPES, LEVELS, MAX_LEVEL, levelSpec, generateLevel, computeCovered, resolveRack, dropInto, findMatches, solveRack, COLS, ROWS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window === "undefined" || typeof document === "undefined") return;
  root.TableTumbleCore = api;

  /* ==================== BROWSER GAME RUNTIME ==================== */
  const $ = (id) => document.getElementById(id);
  const elBoard = $("boardFrame"), elStage = $("stackStage"), elTilesLeft = $("tilesLeftPill");
  const elRack = $("rack"), elRackCols = $("rackCols"), elRackTiles = $("rackTiles"), elChuteRow = $("chuteRow");
  const elToastTumble = $("tumbleToast"), elHint = $("rackHint"), elFx = $("fxLayer");
  const elUndo = $("btnUndo"), elRestart = $("btnRestart"), elSelect = $("levelSelect");
  const modalFail = $("modalFail"), modalWin = $("modalWin");

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const S = {
    level: 1,
    board: null,
    rack: [[], [], []],   // each cell: { id, type }
    active: 1,
    phase: "playing",     // playing | busy | failed | won
    undo: [],
    moves: 0,
    cascades: 0,
    nextId: 1
  };

  const Sound = (() => {
    let ctx = null;
    function tone(freq, dur, vol, delay, type) {
      try {
        if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); }
        if (ctx.state === "suspended") ctx.resume();
        const t0 = ctx.currentTime + (delay || 0);
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || "sine"; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g); g.connect(ctx.destination);
        o.start(t0); o.stop(t0 + dur + 0.02);
      } catch (_) {}
    }
    return {
      drop() { tone(330, 0.09, 0.07, 0, "triangle"); },
      clear(k) { const base = 520 + (k || 0) * 90; tone(base, 0.14, 0.08, 0); tone(base * 1.25, 0.16, 0.07, 0.06); tone(base * 1.5, 0.2, 0.06, 0.12); },
      nope() { tone(200, 0.12, 0.06, 0, "triangle"); },
      win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 0.08, i * 0.11)); },
      fail() { tone(300, 0.2, 0.07, 0, "triangle"); tone(230, 0.3, 0.07, 0.16, "triangle"); }
    };
  })();

  /* ---------- Rack DOM ---------- */
  const colEls = [], chuteEls = [], slotEls = [[], [], []];
  function buildRackDom() {
    elRackCols.innerHTML = ""; elChuteRow.innerHTML = "";
    for (let c = 0; c < COLS; c++) {
      const chute = document.createElement("button");
      chute.type = "button"; chute.className = "chute"; chute.dataset.col = String(c);
      chute.setAttribute("aria-label", "Aim at column " + (c + 1));
      const arrow = document.createElement("span"); arrow.className = "arrow";
      chute.appendChild(arrow);
      chute.addEventListener("click", () => setActive(c));
      elChuteRow.appendChild(chute); chuteEls.push(chute);

      const col = document.createElement("div");
      col.className = "rack-col"; col.dataset.col = String(c);
      col.setAttribute("role", "button");
      col.setAttribute("aria-label", "Column " + (c + 1));
      // Column is flex column-reverse, so DOM order is bottom-up: row 0 first => visually at the BOTTOM.
      for (let row = 0; row < ROWS; row++) {
        const slot = document.createElement("div");
        slot.className = "rack-slot"; slot.dataset.row = String(row);
        col.appendChild(slot);
        slotEls[c][row] = slot;
      }
      col.addEventListener("click", () => setActive(c));
      elRackCols.appendChild(col); colEls.push(col);
    }
  }

  function setActive(c) {
    if (S.phase === "won") return;
    S.active = c;
    renderActive();
  }
  function renderActive() {
    colEls.forEach((el, c) => el.classList.toggle("active", c === S.active));
    chuteEls.forEach((el, c) => el.classList.toggle("active", c === S.active));
    colEls.forEach((el, c) => el.classList.toggle("full-warn", S.rack[c].length >= ROWS));
  }

  function slotRect(c, row) { return slotEls[c][row].getBoundingClientRect(); }

  const rackEls = new Map(); // id -> element
  function makeRackTileEl(cell) {
    const el = document.createElement("div");
    el.className = "rack-tile"; el.dataset.id = String(cell.id); el.dataset.type = cell.type;
    const base = document.createElement("img"); base.className = "t-base"; base.src = "./assets/tile-base.png"; base.alt = "";
    const ico = document.createElement("img"); ico.className = "t-icon"; ico.src = "./assets/tile-" + cell.type + ".png"; ico.alt = cell.type;
    el.appendChild(base); el.appendChild(ico);
    return el;
  }
  function placeEl(el, c, row) {
    const sr = slotRect(c, row), rr = elRack.getBoundingClientRect();
    const inset = Math.round(sr.width * 0.06);
    el.style.left = (sr.left - rr.left + inset) + "px";
    el.style.top = (sr.top - rr.top + inset * 0.6) + "px";
    el.style.width = (sr.width - inset * 2) + "px";
    el.style.height = (sr.height - inset * 1.4) + "px";
    el.dataset.col = String(c); el.dataset.row = String(row);
  }
  // Sync rack tile DOM to S.rack positions (creates missing, moves existing, removes gone).
  function syncRackDom(opts) {
    opts = opts || {};
    const live = new Set();
    for (let c = 0; c < COLS; c++) for (let row = 0; row < S.rack[c].length; row++) {
      const cell = S.rack[c][row];
      live.add(cell.id);
      let el = rackEls.get(cell.id);
      if (!el) {
        el = makeRackTileEl(cell);
        elRackTiles.appendChild(el);
        rackEls.set(cell.id, el);
        placeEl(el, c, row);
        if (opts.dropId === cell.id) {
          const sr = slotRect(c, row);
          el.style.setProperty("--drop-from", Math.round(sr.top - elRack.getBoundingClientRect().top + sr.height) + "px");
          el.classList.add("dropping");
        }
      } else {
        placeEl(el, c, row);
      }
    }
    for (const [id, el] of Array.from(rackEls.entries())) {
      if (!live.has(id)) { el.remove(); rackEls.delete(id); }
    }
  }
  function clearRackDom() {
    elRackTiles.innerHTML = ""; rackEls.clear();
  }

  /* ---------- Board ---------- */
  function computeBoardLayout() {
    const rect = elBoard.getBoundingClientRect();
    const fw = rect.width || 366, fh = rect.height || 360;
    let minGx = 99, maxGx = -99, minGy = 99, maxGy = -99;
    S.board.tiles.forEach((t) => {
      minGx = Math.min(minGx, t.gx); maxGx = Math.max(maxGx, t.gx + 2);
      minGy = Math.min(minGy, t.gy); maxGy = Math.max(maxGy, t.gy + 2);
    });
    const spanX = Math.max(2, maxGx - minGx), spanY = Math.max(2, maxGy - minGy);
    const desktop = window.innerWidth >= 820;
    const topSafe = desktop ? 34 : 30, botSafe = 10, sideSafe = desktop ? 24 : 12;
    const availW = Math.max(160, fw - sideSafe * 2);
    const availH = Math.max(120, fh - topSafe - botSafe);
    const maxTileW = desktop ? 76 : 62;
    const aspect = 140 / 128;
    const stepFromW = availW / (spanX * 0.5);
    const stepFromH = availH / ((spanY - 2) * 0.5 * aspect + aspect + 0.25);
    const tileW = Math.max(30, Math.min(maxTileW, Math.floor(Math.min(stepFromW, stepFromH))));
    const tileH = Math.round(tileW * aspect);
    const halfStepX = tileW / 2;
    const halfStepY = (tileH + 3) / 2;
    const layerLift = Math.max(2, Math.round(tileW * 0.045));
    const totalW = spanX * halfStepX;
    const totalH = (spanY - 2) * halfStepY + tileH;
    const originX = Math.round((fw - totalW) / 2 - minGx * halfStepX);
    const originY = Math.round(topSafe + (availH - totalH) / 2 - minGy * halfStepY + layerLift * (S.board.layersUsed - 1) / 2);
    return { tileW, tileH, halfStepX, halfStepY, layerLift, originX, originY };
  }

  function renderBoard() {
    computeCovered(S.board.tiles);
    const lay = computeBoardLayout();
    elStage.innerHTML = "";
    const ordered = S.board.tiles.filter((t) => !t.removed).sort((a, b) => a.layer - b.layer || a.gy - b.gy || a.gx - b.gx);
    ordered.forEach((t) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile " + (t.covered ? "covered" : "uncovered") + " layer-" + t.layer;
      btn.dataset.uid = String(t.uid); btn.dataset.type = t.type;
      btn.disabled = t.covered;
      btn.setAttribute("aria-label", t.type + (t.covered ? " (covered)" : ""));
      btn.style.left = Math.round(lay.originX + t.gx * lay.halfStepX) + "px";
      btn.style.top = Math.round(lay.originY + t.gy * lay.halfStepY - t.layer * lay.layerLift) + "px";
      btn.style.width = lay.tileW + "px";
      btn.style.height = lay.tileH + "px";
      btn.style.zIndex = String(t.layer * 100 + t.gy * 5 + t.gx);
      const base = document.createElement("img");
      base.className = "t-base"; base.src = t.covered ? "./assets/tile-base-covered.png" : "./assets/tile-base.png"; base.alt = "";
      const ico = document.createElement("img");
      ico.className = "t-icon"; ico.src = "./assets/tile-" + t.type + ".png"; ico.alt = t.type;
      btn.appendChild(base); btn.appendChild(ico);
      if (!t.covered) btn.addEventListener("click", () => onTapBoardTile(t, btn));
      elStage.appendChild(btn);
    });
    const left = S.board.tiles.filter((t) => !t.removed).length;
    elTilesLeft.textContent = left + (left === 1 ? " tile left" : " tiles left");
  }

  /* ---------- Hints / toasts ---------- */
  let hintTimer = null;
  function showHint(msg) {
    elHint.textContent = msg;
    elHint.classList.add("show");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => elHint.classList.remove("show"), 1500);
  }
  function showTumble(n) {
    elToastTumble.textContent = "Tumble ×" + n + "!";
    elToastTumble.classList.remove("show");
    void elToastTumble.offsetWidth;
    elToastTumble.classList.add("show");
  }
  function spawnSparkles(cx, cy) {
    for (let i = 0; i < 6; i++) {
      const s = document.createElement("div");
      s.className = "sparkle";
      const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.5, d = 18 + Math.random() * 14;
      s.style.left = cx + "px"; s.style.top = cy + "px";
      s.style.setProperty("--dx", Math.round(Math.cos(ang) * d) + "px");
      s.style.setProperty("--dy", Math.round(Math.sin(ang) * d) + "px");
      elFx.appendChild(s);
      setTimeout(() => s.remove(), 520);
    }
  }

  /* ---------- Snapshots / Undo ---------- */
  function snapshot() {
    return {
      removed: S.board.tiles.map((t) => t.removed),
      rack: S.rack.map((c) => c.map((x) => ({ id: x.id, type: x.type }))),
      active: S.active, moves: S.moves, cascades: S.cascades
    };
  }
  function restore(snap) {
    S.board.tiles.forEach((t, i) => { t.removed = snap.removed[i]; });
    S.rack = snap.rack.map((c) => c.map((x) => ({ id: x.id, type: x.type })));
    S.active = snap.active; S.moves = snap.moves; S.cascades = snap.cascades;
  }
  function updateButtons() {
    elUndo.disabled = S.undo.length === 0 || S.phase === "busy";
  }

  function doUndo() {
    if (S.phase === "busy" || S.undo.length === 0) return;
    const snap = S.undo.pop();
    restore(snap);
    S.phase = "playing";
    modalFail.classList.add("hidden");
    modalWin.classList.add("hidden");
    clearRackDom();
    renderBoard(); syncRackDom(); renderActive(); updateButtons();
  }

  /* ---------- Drop flow ---------- */
  function flyTo(sourceEl, type, c, row) {
    return new Promise((resolve) => {
      const a = sourceEl.getBoundingClientRect();
      const b = slotRect(c, row);
      const f = document.createElement("div");
      f.className = "flying-tile";
      f.style.left = a.left + "px"; f.style.top = a.top + "px";
      f.style.width = a.width + "px"; f.style.height = a.height + "px";
      const base = document.createElement("img"); base.className = "t-base"; base.src = "./assets/tile-base.png";
      const ico = document.createElement("img"); ico.className = "t-icon"; ico.src = "./assets/tile-" + type + ".png";
      f.appendChild(base); f.appendChild(ico);
      elFx.appendChild(f);
      requestAnimationFrame(() => {
        f.style.left = b.left + "px"; f.style.top = Math.max(b.top - b.height * 0.9, elRack.getBoundingClientRect().top - b.height) + "px";
        f.style.width = b.width + "px"; f.style.height = b.height + "px";
      });
      setTimeout(() => { f.remove(); resolve(); }, 165);
    });
  }

  async function onTapBoardTile(t, btnEl) {
    if (S.phase !== "playing" || t.removed || t.covered) return;
    const c = S.active;
    if (S.rack[c].length >= ROWS) {
      // Full column guard: never fail on a mis-tap while another column has room.
      const col = colEls[c];
      col.classList.remove("shake"); void col.offsetWidth; col.classList.add("shake");
      Sound.nope();
      showHint("Column full — tap another column");
      return;
    }
    S.phase = "busy";
    updateButtons();
    S.undo.push(snapshot());
    S.moves++;
    t.removed = true;
    const targetRow = S.rack[c].length;
    btnEl.classList.add("leaving");
    await flyTo(btnEl, t.type, c, targetRow);
    const cell = { id: S.nextId++, type: t.type };
    S.rack[c].push(cell);
    Sound.drop();
    renderBoard();
    syncRackDom({ dropId: cell.id });
    renderActive();
    await sleep(190);
    await resolveCascadesAnimated();
    checkEndState();
    if (S.phase === "busy") S.phase = "playing";
    renderActive();
    updateButtons();
  }

  async function resolveCascadesAnimated() {
    let chain = 0;
    for (let guard = 0; guard < 20; guard++) {
      const hit = findMatches(S.rack.map((col) => col.map((x) => x.type)));
      const n = hit[0].size + hit[1].size + hit[2].size;
      if (!n) break;
      chain++;
      Sound.clear(chain - 1);
      if (chain >= 2) { S.cascades++; showTumble(chain); }
      for (let c = 0; c < COLS; c++) for (const row of hit[c]) {
        const cell = S.rack[c][row];
        const el = rackEls.get(cell.id);
        if (el) {
          el.classList.add("clearing");
          const r = el.getBoundingClientRect();
          spawnSparkles(r.left + r.width / 2, r.top + r.height / 2);
        }
      }
      await sleep(270);
      S.rack = S.rack.map((col, c) => col.filter((_, row) => !hit[c].has(row)));
      syncRackDom(); // gravity: surviving tiles transition down
      await sleep(230);
    }
  }

  function checkEndState() {
    const left = S.board.tiles.filter((t) => !t.removed).length;
    const inRack = S.rack.reduce((a, c) => a + c.length, 0);
    if (left === 0 && inRack === 0) {
      S.phase = "won";
      Sound.win();
      $("winBody").textContent = "Lovely tidying! Every tile found its match.";
      $("winStats").innerHTML = "<span>" + S.moves + " moves</span><span>" + S.cascades + " cascade" + (S.cascades === 1 ? "" : "s") + "</span>";
      $("btnNextLevel").textContent = S.level >= MAX_LEVEL ? "Play Level 1 →" : "Next Level →";
      setTimeout(() => modalWin.classList.remove("hidden"), 250);
      return;
    }
    if (inRack >= COLS * ROWS) {
      S.phase = "failed";
      Sound.fail();
      setTimeout(() => modalFail.classList.remove("hidden"), 250);
      return;
    }
    if (left === 0 && inRack > 0) {
      showHint("Tiles left in the rack — Undo or Restart");
    }
  }

  /* ---------- Levels ---------- */
  function startLevel(lvl) {
    S.level = Math.max(1, Math.min(MAX_LEVEL, lvl | 0));
    S.board = generateLevel(S.level);
    S.rack = [[], [], []];
    S.active = 1;
    S.phase = "playing";
    S.undo = [];
    S.moves = 0; S.cascades = 0;
    modalFail.classList.add("hidden"); modalWin.classList.add("hidden");
    elSelect.value = String(S.level);
    clearRackDom();
    renderBoard(); syncRackDom(); renderActive(); updateButtons();
    try { history.replaceState(null, "", "?level=" + S.level); } catch (_) {}
  }

  function buildSelect() {
    for (let i = 1; i <= MAX_LEVEL; i++) {
      const o = document.createElement("option");
      o.value = String(i); o.textContent = "Level " + i;
      elSelect.appendChild(o);
    }
    elSelect.addEventListener("change", () => startLevel(parseInt(elSelect.value, 10)));
  }

  buildRackDom();
  buildSelect();
  elUndo.addEventListener("click", doUndo);
  elRestart.addEventListener("click", () => startLevel(S.level));
  $("btnFailUndo").addEventListener("click", doUndo);
  $("btnFailRetry").addEventListener("click", () => startLevel(S.level));
  $("btnNextLevel").addEventListener("click", () => startLevel(S.level >= MAX_LEVEL ? 1 : S.level + 1));
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (S.board) { renderBoard(); syncRackDom(); } }, 80);
  });

  const qLevel = parseInt(new URLSearchParams(location.search).get("level") || "1", 10);
  startLevel(isNaN(qLevel) ? 1 : qLevel);

  // Debug/testing hooks (used by the local E2E script only).
  root.TT = {
    state: S,
    startLevel,
    core: api,
    setActive,
    isIdle: () => S.phase !== "busy",
    // Directly arrange a rack (array of columns, bottom->top types) and optionally override free-tile types.
    debugSetRack(cols) {
      clearRackDom();
      S.rack = cols.map((col) => col.map((type) => ({ id: S.nextId++, type })));
      syncRackDom(); renderActive();
    },
    solution: () => (S.board.solution || []).slice(),
    rackTypes: () => S.rack.map((c) => c.map((x) => x.type))
  };
})(typeof window !== "undefined" ? window : globalThis);
