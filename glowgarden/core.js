/* Glow Garden core: seeded level generator, beam tracer and solver.
   Works in the browser (window.GGCore) and in Node (module.exports). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.GGCore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Directions: 0 up, 1 right, 2 down, 3 left.
  var DX = [0, 1, 0, -1];
  var DY = [-1, 0, 1, 0];
  var SLASH = [1, 0, 3, 2]; // "/" mirror: up->right, right->up, down->left, left->down
  var BACK = [3, 2, 1, 0];  // "\" mirror: up->left, right->down, down->right, left->up
  var EMPTY = 0, BLOCK = 1, LAMP = 2, LANTERN = 3;
  var MAX_ATTEMPTS = 150;

  function hash(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Difficulty ramp by level. Levels 1-10 climb one small step at a time.
  var EARLY = {
    1: [5, 1, 1, 0], 2: [5, 2, 2, 0], 3: [5, 2, 2, 1], 4: [6, 2, 2, 1], 5: [6, 3, 2, 1],
    6: [6, 3, 3, 2], 7: [6, 3, 3, 2], 8: [6, 4, 3, 2], 9: [6, 4, 4, 2], 10: [6, 4, 4, 3]
  };
  function params(level) {
    var L = Math.max(1, level | 0), size, mirrors, lanterns, blocks;
    if (EARLY[L]) { size = EARLY[L][0]; mirrors = EARLY[L][1]; lanterns = EARLY[L][2]; blocks = EARLY[L][3]; }
    else {
      size = L <= 49 ? 7 : 8;
      mirrors = L <= 15 ? 4 : L <= 34 ? 5 : L <= 79 ? 6 : 7;
      lanterns = Math.min(mirrors + 1, size <= 7 ? 5 : 7, 2 + Math.floor(L / 5));
      blocks = Math.min(size + 1, 1 + Math.floor(L / 4));
    }
    // Spare mirrors in the pouch (proposal): 3 early, 2 later.
    var spares = L <= 15 ? 3 : 2;
    return { level: L, size: size, mirrors: mirrors, lanterns: lanterns, blocks: blocks, spares: spares };
  }

  // Count places where the solution beam crosses a square it has already passed, going the other way.
  function crossings(lv, solution) {
    var n = lv.size, mir = new Int8Array(n * n);
    solution.forEach(function (m) { mir[m[0]] = m[1]; });
    var seen = {}, states = {}, cross = 0, x = lv.lamp.x, y = lv.lamp.y, d = lv.lamp.d;
    for (;;) {
      var nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) break;
      var c = ny * n + nx, k = lv.cells[c];
      if (k === BLOCK || k === LAMP || states[c * 4 + d]) break;
      states[c * 4 + d] = 1;
      if (c in seen) { if (seen[c] % 2 !== d % 2) cross++; } else seen[c] = d;
      x = nx; y = ny;
      var m = mir[c];
      if (m) d = m === 1 ? SLASH[d] : BACK[d];
    }
    return cross;
  }

  // Follow the beam through the board with the given mirrors (Int8Array: 0 none, 1 "/", 2 "\").
  function trace(lv, mir) {
    var n = lv.size, x = lv.lamp.x, y = lv.lamp.y, d = lv.lamp.d;
    var seen = new Uint8Array(n * n * 4);
    var points = [[x + 0.5, y + 0.5]];
    var lit = [], litAt = {}, dist = 0;
    for (;;) {
      var nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) { points.push([x + 0.5 + DX[d] * 0.5, y + 0.5 + DY[d] * 0.5]); dist += 0.5; break; }
      var c = ny * n + nx, k = lv.cells[c];
      if (k === BLOCK || k === LAMP) { points.push([x + 0.5 + DX[d] * 0.5, y + 0.5 + DY[d] * 0.5]); dist += 0.5; break; }
      if (seen[c * 4 + d]) { points.push([nx + 0.5, ny + 0.5]); dist += 1; break; }
      seen[c * 4 + d] = 1;
      x = nx; y = ny; dist += 1;
      if (k === LANTERN && !(c in litAt)) { litAt[c] = dist; lit.push(c); }
      var m = mir[c];
      if (m) { points.push([x + 0.5, y + 0.5]); d = m === 1 ? SLASH[d] : BACK[d]; }
    }
    return { points: points, length: dist, lit: lit, litAt: litAt, won: lit.length === lv.lanternCount };
  }

  // Count mirror layouts (up to "limit") that light every lantern using at most "budget" mirrors.
  // Mirrors are only tried on cells the beam actually crosses, so each layout is counted once.
  function solve(lv, budget, limit) {
    var n = lv.size, N = n * n, cells = lv.cells;
    var dec = new Int8Array(N).fill(-1);
    var seen = new Uint8Array(N * 4);
    var bit = new Int32Array(N), nb = 0;
    for (var i = 0; i < N; i++) if (cells[i] === LANTERN) bit[i] = 1 << nb++;
    var full = (1 << nb) - 1;
    var count = 0, nodes = 0, first = null;

    function snapshot() {
      var out = [];
      for (var j = 0; j < N; j++) if (dec[j] > 0) out.push([j, dec[j]]);
      return out;
    }

    function go(x, y, d, b, mask) {
      var marks = [], zeroed = [];
      for (;;) {
        nodes++;
        var nx = x + DX[d], ny = y + DY[d];
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) { if (mask === full) { count++; if (!first) first = snapshot(); } break; }
        var c = ny * n + nx, k = cells[c], si = c * 4 + d;
        if (k === BLOCK || k === LAMP || seen[si]) { if (mask === full) { count++; if (!first) first = snapshot(); } break; }
        seen[si] = 1; marks.push(si);
        x = nx; y = ny;
        if (k === LANTERN) { mask |= bit[c]; continue; }
        var v = dec[c];
        if (v === -1) {
          if (b > 0) {
            dec[c] = 1; go(x, y, SLASH[d], b - 1, mask);
            if (count < limit) { dec[c] = 2; go(x, y, BACK[d], b - 1, mask); }
            dec[c] = -1;
            if (count >= limit) break;
            dec[c] = 0; zeroed.push(c);
          }
          continue;
        }
        if (v === 1) d = SLASH[d]; else if (v === 2) d = BACK[d];
      }
      for (var a = 0; a < marks.length; a++) seen[marks[a]] = 0;
      for (var z = 0; z < zeroed.length; z++) dec[zeroed[z]] = -1;
    }

    go(lv.lamp.x, lv.lamp.y, lv.lamp.d, budget, 0);
    return { count: count, nodes: nodes, first: first };
  }

  // Smallest number of mirrors that solves the level, and how many layouts do it (capped at 2).
  function minSolve(lv, maxBudget) {
    var nodes = 0;
    for (var b = 0; b <= maxBudget; b++) {
      var r = solve(lv, b, 2);
      nodes += r.nodes;
      if (r.count > 0) return { min: b, count: r.count, solution: r.first, nodes: nodes };
    }
    return null;
  }

  function buildAttempt(level, attempt) {
    var p = params(level);
    var r = rng(hash("glowgarden:" + level + ":" + attempt));
    function ri(k) { return Math.floor(r() * k); }
    var n = p.size, N = n * n;
    var cells = new Uint8Array(N), sol = new Int8Array(N), onPath = new Uint8Array(N);
    var side = ri(4), t = 1 + ri(n - 2), lx, ly, d;
    if (side === 0) { lx = t; ly = 0; d = 2; }
    else if (side === 1) { lx = n - 1; ly = t; d = 3; }
    else if (side === 2) { lx = t; ly = n - 1; d = 0; }
    else { lx = 0; ly = t; d = 1; }
    var lamp = { x: lx, y: ly, d: d };
    cells[ly * n + lx] = LAMP; onPath[ly * n + lx] = 1;
    var segs = [], x = lx, y = ly, j;

    for (var s = 0; s <= p.mirrors; s++) {
      var run = [], cx = x, cy = y, hitEdge = false;
      for (;;) {
        cx += DX[d]; cy += DY[d];
        if (cx < 0 || cy < 0 || cx >= n || cy >= n) { hitEdge = true; break; }
        var cc = cy * n + cx;
        if (cells[cc] === LAMP || sol[cc]) break;
        run.push(cc);
      }
      if (!run.length) return null;
      var seg = [];
      if (s < p.mirrors) {
        var opts = [];
        for (var i = 0; i < run.length; i++) {
          var c = run[i];
          if (onPath[c]) continue;
          var mx = c % n, my = (c / n) | 0;
          for (var tt = 1; tt <= 3; tt += 2) {
            var d2 = (d + tt) % 4, tx = mx + DX[d2], ty = my + DY[d2];
            if (tx < 0 || ty < 0 || tx >= n || ty >= n) continue;
            var tc = ty * n + tx;
            if (cells[tc] === LAMP || sol[tc]) continue;
            opts.push([i, d2]);
          }
        }
        if (!opts.length) return null;
        var o = opts[ri(opts.length)], mc = run[o[0]];
        for (j = 0; j < o[0]; j++) { onPath[run[j]] = 1; seg.push(run[j]); }
        segs.push(seg);
        onPath[mc] = 1;
        sol[mc] = SLASH[d] === o[1] ? 1 : 2;
        x = mc % n; y = (mc / n) | 0; d = o[1];
      } else {
        var stop = run.length;
        var canBlock = [];
        for (j = 1; j < run.length; j++) if (!onPath[run[j]]) canBlock.push(j);
        if (!hitEdge || (canBlock.length && r() < 0.45)) {
          // Stop the final beam with a hedge (required if it would otherwise hit a mirror).
          if (!canBlock.length) return null;
          stop = canBlock[ri(canBlock.length)];
          cells[run[stop]] = BLOCK;
        }
        for (j = 0; j < stop; j++) { onPath[run[j]] = 1; seg.push(run[j]); }
        segs.push(seg);
      }
    }

    // Lanterns: one on the final stretch, the rest spread over other stretches.
    var last = segs[segs.length - 1].filter(function (c) { return cells[c] === EMPTY; });
    if (!last.length) return null;
    var placed = 0;
    cells[last[ri(last.length)]] = LANTERN; placed++;
    var order = [];
    for (j = 0; j < segs.length - 1; j++) order.push(j);
    for (j = order.length - 1; j > 0; j--) { var q = ri(j + 1), tmp = order[j]; order[j] = order[q]; order[q] = tmp; }
    for (j = 0; j < order.length && placed < p.lanterns; j++) {
      var free = segs[order[j]].filter(function (c) { return cells[c] === EMPTY; });
      if (free.length) { cells[free[ri(free.length)]] = LANTERN; placed++; }
    }
    if (placed < p.lanterns) {
      var any = [];
      for (j = 0; j < N; j++) if (onPath[j] && cells[j] === EMPTY && !sol[j]) any.push(j);
      while (placed < p.lanterns && any.length) { var pick = any.splice(ri(any.length), 1)[0]; cells[pick] = LANTERN; placed++; }
    }

    // Hedges off the beam's path.
    var spots = [];
    for (j = 0; j < N; j++) if (!onPath[j] && cells[j] === EMPTY) spots.push(j);
    for (var bcount = 0; bcount < p.blocks && spots.length; bcount++) cells[spots.splice(ri(spots.length), 1)[0]] = BLOCK;

    return { level: level, attempt: attempt, size: n, cells: cells, lamp: lamp, lanternCount: placed, designed: p.mirrors, designedSolution: sol };
  }

  // Build the level for a given number. Same number, same level, on every device.
  function generate(level) {
    var p = params(level), best = null, bestScore = -1, crossFallback = null;
    for (var a = 0; a < MAX_ATTEMPTS; a++) {
      var lv = buildAttempt(level, a);
      if (!lv) continue;
      var s = minSolve(lv, p.mirrors);
      if (!s) continue;
      lv.budget = s.min;
      lv.unique = s.count === 1;
      lv.solution = s.solution;
      lv.nodes = s.nodes;
      lv.crossings = crossings(lv, s.solution);
      lv.spares = p.spares;
      if (s.min === p.mirrors && lv.unique) {
        if (lv.crossings > 0 || !wantCross(level, a)) return lv;
        if (!crossFallback) crossFallback = lv;
        continue;
      }
      var score = s.min * 2 + (lv.unique ? 1 : 0);
      if (score > bestScore) { best = lv; bestScore = score; }
    }
    return crossFallback || best;
  }

  // From level 6 on, look for a solution with a crossing for the first stretch of attempts.
  function wantCross(level, attempt) {
    if (attempt >= 110) return false;
    if (level >= 6 && level <= 10) return true; // teach crossings early
    return level > 10 && hash("cross:" + level) % 100 < 55;
  }

  function solutionArray(lv) {
    var mir = new Int8Array(lv.size * lv.size);
    lv.solution.forEach(function (m) { mir[m[0]] = m[1]; });
    return mir;
  }

  return {
    EMPTY: EMPTY, BLOCK: BLOCK, LAMP: LAMP, LANTERN: LANTERN, DX: DX, DY: DY,
    params: params, generate: generate, crossings: crossings, trace: trace, solve: solve, minSolve: minSolve, solutionArray: solutionArray
  };
});
