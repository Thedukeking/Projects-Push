/* Table Tumble — Tray + 3×3 Prototype.
   Tapped tiles fill a 1×3 Loading Tray left to right. A matching trio clears in the
   tray; otherwise the trio drops into the 3×3 rack below (one tile per column).
   Horizontal rows or vertical runs of 3 identical tiles clear; tiles above tumble
   down and can chain. A tile left overflowing above a full column fails the level. */
(function (root) {
  "use strict";

  const ALL_TYPES = [
    "muffin", "teacup", "strawberry", "honeypot", "clover", "lavender",
    "croissant", "mushroom", "jamjar", "lemontart", "teapot", "daisy"
  ];
  const COLS = 3, ROWS = 3, MAXR = 4; // ROWS = rack height; row 3 is temporary overflow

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

  // Find all tiles that belong to a horizontal row of 3 (rows 0..3) or a vertical run of 3
  // ((0,1,2) or (1,2,3), so a matching tile in overflow row 3 can still save its column).
  function findMatches(r) {
    const hit = [new Set(), new Set(), new Set()];
    for (let row = 0; row < MAXR; row++) {
      const a = r[0][row], b = r[1][row], c = r[2][row];
      if (a && a === b && b === c) { hit[0].add(row); hit[1].add(row); hit[2].add(row); }
    }
    for (let c = 0; c < COLS; c++) {
      for (let s = 0; s + 2 < MAXR; s++) {
        const a = r[c][s];
        if (a && a === r[c][s + 1] && a === r[c][s + 2]) { hit[c].add(s); hit[c].add(s + 1); hit[c].add(s + 2); }
      }
    }
    return hit;
  }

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

  // Drop a full non-matching tray trio into the columns (tray[c] -> col c), then resolve.
  function dropTrayIntoRack(rack, trio) {
    const r = cloneRack(rack);
    for (let c = 0; c < COLS; c++) r[c].push(trio[c]);
    return resolveRack(r);
  }

  function isOverflow(rack) { return rack.some((c) => c.length > ROWS); }

  function levelSpec(level) {
    const L = Math.max(1, Math.min(MAX_LEVEL, level | 0));
    return Object.assign({ level: L }, LEVELS[L]);
  }

  // Pre-generated deterministic levels (same generator + rack solvability search, run offline
  // so the page never stalls). Each is proven solvable under the Loading Tray + 3x3 rack rules.
  const BAKED = {"1":{"shape":"pyramid","typeCount":5,"layerCount":3,"layersUsed":3,"salt":0,"tiles":[[4,4,2,"lavender"],[6,4,2,"mushroom"],[2,4,2,"mushroom"],[4,6,2,"mushroom"],[3,3,1,"lavender"],[5,3,1,"lemontart"],[5,5,1,"mushroom"],[3,5,1,"lemontart"],[5,7,1,"croissant"],[1,5,1,"croissant"],[1,3,1,"clover"],[3,1,1,"clover"],[4,4,0,"clover"],[2,4,0,"lavender"],[4,2,0,"lavender"],[6,4,0,"lavender"],[4,6,0,"mushroom"],[6,6,0,"mushroom"],[2,2,0,"clover"],[6,2,0,"clover"],[2,6,0,"lavender"],[8,4,0,"croissant"],[0,4,0,"lemontart"],[4,0,0,"clover"]],"solution":[0,1,2,3,5,8,6,7,9,10,11,19,16,22,21,4,13,12,14,15,18,17,20,23],"traySolved":true},"2":{"shape":"diamond","typeCount":6,"layerCount":3,"layersUsed":3,"salt":0,"tiles":[[4,4,2,"jamjar"],[6,4,2,"croissant"],[2,4,2,"strawberry"],[4,2,2,"croissant"],[4,6,2,"strawberry"],[5,3,1,"jamjar"],[3,3,1,"strawberry"],[3,5,1,"honeypot"],[5,5,1,"jamjar"],[1,5,1,"jamjar"],[5,1,1,"strawberry"],[5,7,1,"croissant"],[7,3,1,"croissant"],[7,5,1,"jamjar"],[3,1,1,"jamjar"],[4,4,0,"daisy"],[4,6,0,"teacup"],[6,4,0,"croissant"],[4,2,0,"honeypot"],[2,4,0,"daisy"],[6,2,0,"teacup"],[2,2,0,"strawberry"],[6,6,0,"strawberry"],[2,6,0,"teacup"],[0,4,0,"teacup"],[4,0,0,"honeypot"],[8,4,0,"daisy"],[4,8,0,"croissant"],[0,6,0,"teacup"],[2,8,0,"teacup"]],"solution":[0,1,2,3,12,4,5,8,9,6,11,10,7,13,14,15,19,26,16,20,23,18,17,27,24,28,29,25,21,22],"traySolved":true},"3":{"shape":"tiers","typeCount":7,"layerCount":3,"layersUsed":3,"salt":6,"tiles":[[4,4,2,"lavender"],[2,4,2,"lemontart"],[4,6,2,"lavender"],[4,2,2,"jamjar"],[6,4,2,"jamjar"],[2,6,2,"lavender"],[3,3,1,"jamjar"],[3,5,1,"jamjar"],[5,3,1,"lemontart"],[5,5,1,"jamjar"],[7,3,1,"teacup"],[1,5,1,"mushroom"],[3,7,1,"lemontart"],[1,3,1,"mushroom"],[5,7,1,"mushroom"],[7,5,1,"lemontart"],[3,1,1,"mushroom"],[5,1,1,"mushroom"],[4,4,0,"muffin"],[2,4,0,"mushroom"],[4,2,0,"daisy"],[4,6,0,"daisy"],[6,4,0,"muffin"],[6,2,0,"lemontart"],[2,6,0,"jamjar"],[6,6,0,"daisy"],[2,2,0,"lemontart"],[4,0,0,"teacup"],[4,8,0,"daisy"],[0,4,0,"teacup"],[0,6,0,"daisy"],[2,0,0,"muffin"],[2,8,0,"daisy"],[8,4,0,"muffin"],[6,8,0,"muffin"],[0,2,0,"muffin"]],"solution":[0,2,5,1,12,3,4,6,7,8,15,9,10,11,24,13,14,16,18,22,31,21,25,28,29,17,23,20,30,32,27,19,26,33,34,35],"traySolved":true},"4":{"shape":"frame","typeCount":8,"layerCount":4,"layersUsed":4,"salt":4,"tiles":[[3,3,3,"teapot"],[5,5,3,"daisy"],[5,3,3,"daisy"],[3,5,3,"daisy"],[4,4,2,"honeypot"],[6,4,2,"teapot"],[4,6,2,"clover"],[4,2,2,"honeypot"],[2,4,2,"lavender"],[2,2,2,"croissant"],[2,6,2,"clover"],[6,6,2,"teapot"],[5,5,1,"croissant"],[3,5,1,"lavender"],[3,3,1,"daisy"],[5,3,1,"daisy"],[3,1,1,"honeypot"],[1,3,1,"honeypot"],[7,3,1,"honeypot"],[7,5,1,"honeypot"],[3,7,1,"clover"],[5,7,1,"croissant"],[1,5,1,"daisy"],[5,1,1,"lemontart"],[7,1,1,"croissant"],[4,4,0,"clover"],[6,4,0,"lavender"],[4,2,0,"teacup"],[4,6,0,"lemontart"],[2,4,0,"lavender"],[6,2,0,"teacup"],[6,6,0,"croissant"],[2,2,0,"clover"],[2,6,0,"lemontart"],[0,4,0,"lemontart"],[4,8,0,"croissant"],[8,4,0,"lavender"],[0,6,0,"clover"],[4,0,0,"teacup"],[0,2,0,"lemontart"],[8,2,0,"lavender"],[2,8,0,"lemontart"]],"solution":[0,1,2,5,3,4,6,10,20,11,7,8,15,18,13,9,12,21,23,28,41,24,16,40,30,14,17,25,22,19,26,29,36,32,31,35,33,34,39,37,27,38],"traySolved":true},"5":{"shape":"cross","typeCount":8,"layerCount":4,"layersUsed":4,"salt":2,"tiles":[[5,5,3,"teacup"],[3,5,3,"mushroom"],[3,3,3,"teacup"],[5,3,3,"jamjar"],[1,3,3,"jamjar"],[1,5,3,"daisy"],[4,4,2,"daisy"],[2,4,2,"mushroom"],[6,4,2,"lavender"],[4,2,2,"mushroom"],[4,6,2,"teacup"],[6,2,2,"jamjar"],[2,2,2,"teacup"],[2,6,2,"lavender"],[6,6,2,"daisy"],[4,0,2,"teacup"],[5,5,1,"mushroom"],[3,3,1,"lavender"],[3,5,1,"daisy"],[5,3,1,"teacup"],[1,3,1,"jamjar"],[5,7,1,"mushroom"],[7,3,1,"muffin"],[3,7,1,"muffin"],[3,1,1,"jamjar"],[5,1,1,"muffin"],[1,5,1,"croissant"],[7,5,1,"mushroom"],[4,4,0,"honeypot"],[4,2,0,"lavender"],[2,4,0,"honeypot"],[4,6,0,"honeypot"],[6,4,0,"muffin"],[6,6,0,"jamjar"],[2,6,0,"lavender"],[6,2,0,"croissant"],[2,2,0,"honeypot"],[8,4,0,"daisy"],[4,8,0,"honeypot"],[2,0,0,"daisy"],[0,6,0,"muffin"],[4,0,0,"lavender"],[0,4,0,"honeypot"],[8,2,0,"muffin"],[8,6,0,"croissant"],[6,8,0,"croissant"],[6,0,0,"croissant"],[0,2,0,"croissant"]],"solution":[0,2,15,1,3,4,5,6,14,7,9,8,27,10,13,11,12,17,16,19,21,18,20,22,23,25,32,26,35,44,28,30,31,34,24,36,29,33,38,41,45,42,37,46,40,39,47,43],"traySolved":true},"6":{"shape":"twinstacks","typeCount":9,"layerCount":4,"layersUsed":4,"salt":7,"tiles":[[3,3,3,"mushroom"],[5,3,3,"daisy"],[3,5,3,"mushroom"],[5,5,3,"honeypot"],[1,3,3,"honeypot"],[5,1,3,"daisy"],[2,4,2,"jamjar"],[4,6,2,"lavender"],[6,4,2,"daisy"],[6,2,2,"lavender"],[2,6,2,"honeypot"],[6,6,2,"lavender"],[2,2,2,"mushroom"],[8,4,2,"jamjar"],[0,4,2,"lavender"],[2,0,2,"jamjar"],[5,3,1,"muffin"],[3,5,1,"lavender"],[3,3,1,"daisy"],[5,5,1,"daisy"],[1,5,1,"lemontart"],[5,1,1,"mushroom"],[1,3,1,"teapot"],[7,3,1,"mushroom"],[3,1,1,"lemontart"],[3,7,1,"lemontart"],[5,7,1,"daisy"],[7,5,1,"teapot"],[1,1,1,"lavender"],[1,7,1,"muffin"],[7,1,1,"mushroom"],[4,2,0,"honeypot"],[6,4,0,"muffin"],[2,4,0,"jamjar"],[6,2,0,"muffin"],[6,6,0,"teacup"],[2,6,0,"lemontart"],[2,2,0,"jamjar"],[4,8,0,"lemontart"],[8,4,0,"muffin"],[0,4,0,"jamjar"],[4,0,0,"honeypot"],[2,8,0,"teapot"],[8,2,0,"lemontart"],[6,8,0,"honeypot"],[6,0,0,"muffin"],[2,0,0,"teacup"],[0,2,0,"teapot"],[8,6,0,"teapot"],[0,6,0,"teacup"],[0,8,0,"teapot"]],"solution":[0,2,1,3,4,10,5,6,7,8,13,9,11,14,17,12,21,23,18,15,28,16,29,19,20,24,25,22,27,42,31,41,26,32,39,30,33,37,40,35,46,49,36,47,34,38,48,44,43,50,45],"traySolved":true},"7":{"shape":"pyramid","typeCount":9,"layerCount":5,"layersUsed":5,"salt":5,"tiles":[[4,4,4,"mushroom"],[6,4,4,"teacup"],[2,4,4,"teacup"],[4,2,4,"teacup"],[5,5,3,"daisy"],[3,5,3,"mushroom"],[3,3,3,"teapot"],[5,3,3,"mushroom"],[4,4,2,"jamjar"],[6,4,2,"lavender"],[2,4,2,"mushroom"],[4,6,2,"lavender"],[4,2,2,"daisy"],[2,2,2,"daisy"],[2,6,2,"teapot"],[6,6,2,"strawberry"],[6,2,2,"teapot"],[5,5,1,"jamjar"],[3,5,1,"jamjar"],[3,3,1,"teacup"],[5,3,1,"honeypot"],[1,3,1,"honeypot"],[5,1,1,"lavender"],[7,5,1,"jamjar"],[3,7,1,"strawberry"],[3,1,1,"honeypot"],[7,3,1,"strawberry"],[5,7,1,"daisy"],[1,5,1,"strawberry"],[1,7,1,"mushroom"],[7,1,1,"mushroom"],[4,4,0,"lemontart"],[4,6,0,"lemontart"],[2,4,0,"teapot"],[6,4,0,"lemontart"],[4,2,0,"lemontart"],[6,6,0,"teacup"],[2,2,0,"lemontart"],[6,2,0,"honeypot"],[2,6,0,"jamjar"],[4,0,0,"jamjar"],[8,4,0,"lemontart"],[4,8,0,"honeypot"],[0,4,0,"daisy"],[6,0,0,"strawberry"],[0,2,0,"lavender"],[2,0,0,"lavender"],[8,2,0,"daisy"],[2,8,0,"strawberry"],[6,8,0,"lavender"],[0,6,0,"teacup"],[8,6,0,"teapot"],[8,0,0,"teapot"],[0,8,0,"honeypot"]],"solution":[0,1,2,5,3,4,7,9,11,6,14,16,10,29,30,15,24,26,8,17,18,12,13,27,19,22,49,20,21,25,23,45,46,28,44,48,31,32,34,33,51,52,35,37,41,38,42,53,39,36,43,40,50,47],"traySolved":true},"8":{"shape":"diamond","typeCount":10,"layerCount":5,"layersUsed":5,"salt":4,"tiles":[[4,4,4,"croissant"],[4,2,4,"teapot"],[6,4,4,"jamjar"],[4,6,4,"croissant"],[2,4,4,"teapot"],[3,5,3,"jamjar"],[3,3,3,"jamjar"],[5,5,3,"teapot"],[5,3,3,"daisy"],[4,1,3,"teapot"],[7,4,3,"honeypot"],[1,4,3,"teapot"],[4,7,3,"croissant"],[4,4,2,"daisy"],[4,6,2,"mushroom"],[2,4,2,"honeypot"],[4,2,2,"daisy"],[6,4,2,"lemontart"],[6,2,2,"strawberry"],[2,2,2,"teapot"],[6,6,2,"honeypot"],[2,6,2,"mushroom"],[5,3,1,"lemontart"],[3,3,1,"jamjar"],[5,5,1,"clover"],[3,5,1,"jamjar"],[5,1,1,"lemontart"],[1,3,1,"strawberry"],[5,7,1,"jamjar"],[3,7,1,"clover"],[7,3,1,"clover"],[7,5,1,"lavender"],[3,1,1,"mushroom"],[1,5,1,"mushroom"],[7,7,1,"strawberry"],[1,1,1,"mushroom"],[1,7,1,"mushroom"],[7,1,1,"croissant"],[4,4,0,"daisy"],[4,2,0,"lavender"],[4,6,0,"croissant"],[6,4,0,"lavender"],[2,4,0,"clover"],[6,6,0,"lemontart"],[6,2,0,"strawberry"],[2,6,0,"daisy"],[2,2,0,"strawberry"],[0,4,0,"honeypot"],[4,0,0,"clover"],[4,8,0,"daisy"],[8,4,0,"lavender"],[0,2,0,"clover"],[2,0,0,"lavender"],[8,2,0,"honeypot"],[0,6,0,"strawberry"],[6,0,0,"croissant"],[2,8,0,"lavender"],[8,6,0,"lemontart"],[6,8,0,"honeypot"],[8,0,0,"lemontart"]],"solution":[0,3,12,1,4,9,2,5,6,7,11,19,8,13,16,10,15,20,14,21,32,17,18,22,23,25,28,24,29,30,26,27,31,33,35,36,34,46,54,37,40,55,38,45,49,39,41,50,42,48,51,43,44,47,57,59,53,52,56,58],"traySolved":true},"9":{"shape":"tiers","typeCount":10,"layerCount":5,"layersUsed":5,"salt":6,"tiles":[[4,4,4,"croissant"],[6,4,4,"lemontart"],[4,2,4,"mushroom"],[4,6,4,"lemontart"],[2,4,4,"lemontart"],[3,3,3,"croissant"],[5,3,3,"strawberry"],[5,5,3,"muffin"],[3,5,3,"croissant"],[3,7,3,"croissant"],[1,5,3,"croissant"],[3,1,3,"croissant"],[7,3,3,"mushroom"],[5,1,3,"mushroom"],[4,4,2,"daisy"],[6,4,2,"clover"],[4,6,2,"honeypot"],[4,2,2,"strawberry"],[2,4,2,"muffin"],[6,2,2,"strawberry"],[6,6,2,"honeypot"],[2,6,2,"honeypot"],[2,2,2,"daisy"],[0,4,2,"teapot"],[4,8,2,"muffin"],[8,4,2,"honeypot"],[4,0,2,"clover"],[3,5,1,"teapot"],[5,3,1,"daisy"],[5,5,1,"teapot"],[3,3,1,"strawberry"],[1,3,1,"teapot"],[7,5,1,"mushroom"],[1,5,1,"honeypot"],[5,7,1,"teapot"],[3,7,1,"clover"],[7,3,1,"honeypot"],[3,1,1,"clover"],[5,1,1,"daisy"],[1,7,1,"teapot"],[7,1,1,"clover"],[1,1,1,"daisy"],[7,7,1,"daisy"],[4,4,0,"jamjar"],[6,4,0,"lemontart"],[4,6,0,"mushroom"],[4,2,0,"jamjar"],[2,4,0,"strawberry"],[2,6,0,"strawberry"],[6,6,0,"lemontart"],[2,2,0,"jamjar"],[6,2,0,"muffin"],[0,4,0,"muffin"],[4,0,0,"lemontart"],[8,4,0,"mushroom"],[4,8,0,"mushroom"],[2,0,0,"clover"],[0,2,0,"jamjar"],[8,2,0,"mushroom"],[6,0,0,"mushroom"],[0,6,0,"muffin"],[8,6,0,"jamjar"],[6,8,0,"jamjar"]],"solution":[0,1,2,6,3,12,7,4,13,5,8,9,14,10,11,15,17,19,16,20,21,22,28,41,23,29,39,25,18,24,26,35,37,27,31,34,30,38,42,32,45,55,43,46,50,49,40,56,53,33,36,44,47,48,51,52,60,54,58,59,57,61,62],"traySolved":true},"10":{"shape":"frame","typeCount":11,"layerCount":5,"layersUsed":5,"salt":8,"tiles":[[4,4,4,"jamjar"],[2,2,4,"jamjar"],[2,6,4,"strawberry"],[6,6,4,"strawberry"],[6,2,4,"jamjar"],[3,3,3,"croissant"],[5,3,3,"strawberry"],[3,5,3,"lavender"],[5,5,3,"strawberry"],[4,4,2,"teacup"],[2,4,2,"croissant"],[4,2,2,"lemontart"],[4,6,2,"lemontart"],[6,4,2,"lavender"],[6,6,2,"croissant"],[2,2,2,"teacup"],[6,2,2,"lavender"],[2,6,2,"teacup"],[0,0,2,"strawberry"],[2,0,2,"lemontart"],[4,0,2,"strawberry"],[6,0,2,"teapot"],[5,5,1,"muffin"],[5,3,1,"daisy"],[3,5,1,"clover"],[3,3,1,"croissant"],[5,1,1,"teapot"],[3,1,1,"daisy"],[1,3,1,"clover"],[7,3,1,"mushroom"],[3,7,1,"teacup"],[7,5,1,"teapot"],[1,5,1,"muffin"],[5,7,1,"muffin"],[7,1,1,"clover"],[1,7,1,"lavender"],[1,1,1,"teacup"],[7,7,1,"muffin"],[4,4,0,"mushroom"],[6,4,0,"daisy"],[4,2,0,"mushroom"],[2,4,0,"daisy"],[4,6,0,"teapot"],[6,6,0,"mushroom"],[6,2,0,"lemontart"],[2,6,0,"mushroom"],[2,2,0,"mushroom"],[8,4,0,"jamjar"],[4,0,0,"clover"],[4,8,0,"muffin"],[8,6,0,"teapot"],[6,0,0,"croissant"],[0,4,0,"daisy"],[0,2,0,"lavender"],[2,0,0,"lavender"],[6,8,0,"croissant"],[8,2,0,"clover"],[0,6,0,"clover"],[2,8,0,"jamjar"],[8,0,0,"jamjar"],[0,0,0,"lemontart"],[0,8,0,"lemontart"],[8,8,0,"daisy"],[8,0,2,"teapot"],[0,2,2,"teacup"],[8,2,2,"muffin"]],"solution":[0,1,4,2,3,6,5,7,8,9,15,17,10,14,18,11,12,19,13,16,35,21,31,63,22,32,33,25,23,20,30,64,36,24,28,57,27,41,52,37,49,65,26,42,50,29,38,40,34,48,56,43,45,46,44,60,61,47,58,59,53,39,54,51,62,55],"traySolved":true}};

  function generateLevel(level) {
    const spec = levelSpec(level);
    const B = BAKED[spec.level];
    const tiles = B.tiles.map((t, i) => ({ uid: i, gx: t[0], gy: t[1], layer: t[2], type: t[3], removed: false, covered: false }));
    return { level: spec.level, shape: B.shape, typeCount: B.typeCount, layerCount: B.layerCount, layersUsed: B.layersUsed, tiles, solvable: true, solution: B.solution.slice() };
  }
  function cloneLevel(L) {
    return Object.assign({}, L, { tiles: L.tiles.map((t) => Object.assign({}, t, { removed: false, covered: false })) });
  }

  const api = { ALL_TYPES, LEVELS, MAX_LEVEL, levelSpec, generateLevel, computeCovered, resolveRack, dropTrayIntoRack, findMatches, isOverflow, COLS, ROWS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window === "undefined" || typeof document === "undefined") return;
  root.TableTumbleCore = api;

  /* ==================== BROWSER GAME RUNTIME ==================== */
  const $ = (id) => document.getElementById(id);
  const elBoard = $("boardFrame"), elStage = $("stackStage"), elTilesLeft = $("tilesLeftPill");
  const elRack = $("rack"), elRackCols = $("rackCols"), elRackTiles = $("rackTiles");
  const elTray = $("loadTray"), elTraySlots = $("traySlots"), elTrayTiles = $("trayTiles");
  const elToastTumble = $("tumbleToast"), elHint = $("rackHint"), elFx = $("fxLayer");
  const elUndo = $("btnUndo"), elRestart = $("btnRestart"), elSelect = $("levelSelect");
  const modalFail = $("modalFail"), modalWin = $("modalWin");

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const S = {
    level: 1,
    board: null,
    tray: [],             // 0..3 cells { id, type }, left to right
    rack: [[], [], []],   // each column bottom->top, cells { id, type }; length 4 = overflow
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
      thud() { tone(220, 0.12, 0.08, 0, "triangle"); tone(180, 0.12, 0.06, 0.03, "triangle"); },
      clear(k) { const base = 520 + (k || 0) * 90; tone(base, 0.14, 0.08, 0); tone(base * 1.25, 0.16, 0.07, 0.06); tone(base * 1.5, 0.2, 0.06, 0.12); },
      win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 0.08, i * 0.11)); },
      fail() { tone(300, 0.2, 0.07, 0, "triangle"); tone(230, 0.3, 0.07, 0.16, "triangle"); }
    };
  })();

  function tileImgs(el, type) {
    const base = document.createElement("img"); base.className = "t-base"; base.src = "./assets/tile-base.png"; base.alt = "";
    const ico = document.createElement("img"); ico.className = "t-icon"; ico.src = "./assets/tile-" + type + ".png"; ico.alt = type;
    el.appendChild(base); el.appendChild(ico);
  }

  /* ---------- Rack + tray DOM ---------- */
  const colEls = [], slotEls = [[], [], []], traySlotEls = [];
  function buildRackDom() {
    elRackCols.innerHTML = ""; elTraySlots.innerHTML = "";
    for (let c = 0; c < COLS; c++) {
      const ts = document.createElement("div");
      ts.className = "tray-slot"; ts.dataset.slot = String(c); ts.dataset.num = String(c + 1);
      elTraySlots.appendChild(ts); traySlotEls.push(ts);

      const col = document.createElement("div");
      col.className = "rack-col"; col.dataset.col = String(c);
      col.setAttribute("aria-label", "Column " + (c + 1));
      // Column is flex column-reverse, so DOM order is bottom-up: row 0 first => visually at the BOTTOM.
      for (let row = 0; row < ROWS; row++) {
        const slot = document.createElement("div");
        slot.className = "rack-slot"; slot.dataset.row = String(row);
        col.appendChild(slot);
        slotEls[c][row] = slot;
      }
      elRackCols.appendChild(col); colEls.push(col);
    }
  }

  function renderDanger() {
    colEls.forEach((el, c) => {
      el.classList.toggle("danger", S.rack[c].length === ROWS);
      el.classList.toggle("overflow", S.rack[c].length > ROWS);
    });
    traySlotEls.forEach((el, i) => el.classList.toggle("next", i === S.tray.length && S.tray.length < COLS));
  }

  function slotRect(c, row) { return slotEls[c][Math.min(row, ROWS - 1)].getBoundingClientRect(); }
  function traySlotRect(i) { return traySlotEls[i].getBoundingClientRect(); }

  const rackEls = new Map(); // id -> element
  const trayEls = new Map();
  function makeTileEl(cell, cls) {
    const el = document.createElement("div");
    el.className = cls; el.dataset.id = String(cell.id); el.dataset.type = cell.type;
    tileImgs(el, cell.type);
    return el;
  }
  function placeRackEl(el, c, row) {
    const rr = elRack.getBoundingClientRect();
    const sr = slotRect(c, row);
    const inset = Math.round(sr.width * 0.06);
    let top = sr.top - rr.top + inset * 0.6;
    if (row >= ROWS) {
      // Overflow row 3: sits just above the top of the rack, over the chevron band.
      // Sit in the band between the Loading Tray and the rack, resting on the rack top edge.
      const band = $("dropChevrons").getBoundingClientRect();
      const h = sr.height - inset * 1.4;
      top = band.bottom - rr.top - h + 2;
      el.style.transformOrigin = "50% 100%";
    }
    el.style.left = (sr.left - rr.left + inset) + "px";
    el.style.top = top + "px";
    el.style.width = (sr.width - inset * 2) + "px";
    el.style.height = (sr.height - inset * 1.4) + "px";
    el.dataset.col = String(c); el.dataset.row = String(row);
    el.classList.toggle("overflow-tile", row >= ROWS);
    if (row >= ROWS) {
      const band = $("dropChevrons").getBoundingClientRect();
      const scale = Math.min(1, (band.height + 2) / (sr.height - inset * 1.4));
      el.style.transform = "scale(" + scale.toFixed(3) + ")";
    } else el.style.transform = "";
  }
  function syncRackDom(opts) {
    opts = opts || {};
    const live = new Set();
    for (let c = 0; c < COLS; c++) for (let row = 0; row < S.rack[c].length; row++) {
      const cell = S.rack[c][row];
      live.add(cell.id);
      let el = rackEls.get(cell.id);
      if (!el) {
        el = makeTileEl(cell, "rack-tile");
        elRackTiles.appendChild(el);
        rackEls.set(cell.id, el);
        if (opts.dropFrom && opts.dropFrom[cell.id]) {
          // start at the tray slot position, then transition down into the rack
          const from = opts.dropFrom[cell.id], rr = elRack.getBoundingClientRect();
          const sr = slotRect(c, row), inset = Math.round(sr.width * 0.06);
          el.style.transition = "none";
          el.style.left = (from.left - rr.left + inset) + "px";
          el.style.top = (from.top - rr.top + inset * 0.6) + "px";
          el.style.width = (sr.width - inset * 2) + "px";
          el.style.height = (sr.height - inset * 1.4) + "px";
          void el.offsetWidth;
          el.style.transition = "";
        }
        placeRackEl(el, c, row);
      } else {
        placeRackEl(el, c, row);
      }
    }
    for (const [id, el] of Array.from(rackEls.entries())) {
      if (!live.has(id)) { el.remove(); rackEls.delete(id); }
    }
  }
  function placeTrayEl(el, i) {
    const sr = traySlotRect(i), tr = elTray.getBoundingClientRect();
    const inset = Math.round(sr.width * 0.06);
    el.style.left = (sr.left - tr.left + inset) + "px";
    el.style.top = (sr.top - tr.top + inset * 0.6) + "px";
    el.style.width = (sr.width - inset * 2) + "px";
    el.style.height = (sr.height - inset * 1.4) + "px";
    el.dataset.slot = String(i);
  }
  function syncTrayDom() {
    const live = new Set();
    S.tray.forEach((cell, i) => {
      live.add(cell.id);
      let el = trayEls.get(cell.id);
      if (!el) {
        el = makeTileEl(cell, "tray-tile");
        elTrayTiles.appendChild(el);
        trayEls.set(cell.id, el);
        placeTrayEl(el, i);
        el.classList.add("landing");
      } else placeTrayEl(el, i);
    });
    for (const [id, el] of Array.from(trayEls.entries())) {
      if (!live.has(id)) { el.remove(); trayEls.delete(id); }
    }
  }
  function clearAllDom() {
    elRackTiles.innerHTML = ""; rackEls.clear();
    elTrayTiles.innerHTML = ""; trayEls.clear();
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
    hintTimer = setTimeout(() => elHint.classList.remove("show"), 1700);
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
  const copyCells = (arr) => arr.map((x) => ({ id: x.id, type: x.type }));
  function snapshot() {
    return {
      removed: S.board.tiles.map((t) => t.removed),
      tray: copyCells(S.tray),
      rack: S.rack.map(copyCells),
      moves: S.moves, cascades: S.cascades
    };
  }
  function restore(snap) {
    S.board.tiles.forEach((t, i) => { t.removed = snap.removed[i]; });
    S.tray = copyCells(snap.tray);
    S.rack = snap.rack.map(copyCells);
    S.moves = snap.moves; S.cascades = snap.cascades;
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
    elHint.classList.remove("show");
    clearAllDom();
    renderBoard(); syncRackDom(); syncTrayDom(); renderDanger(); updateButtons();
  }

  /* ---------- Tap flow ---------- */
  function flyToTray(sourceEl, type, slot) {
    return new Promise((resolve) => {
      const a = sourceEl.getBoundingClientRect();
      const b = traySlotRect(slot);
      const f = document.createElement("div");
      f.className = "flying-tile";
      f.style.left = a.left + "px"; f.style.top = a.top + "px";
      f.style.width = a.width + "px"; f.style.height = a.height + "px";
      tileImgs(f, type);
      elFx.appendChild(f);
      requestAnimationFrame(() => {
        f.style.left = b.left + "px"; f.style.top = b.top + "px";
        f.style.width = b.width + "px"; f.style.height = b.height + "px";
      });
      setTimeout(() => { f.remove(); resolve(); }, 165);
    });
  }

  async function onTapBoardTile(t, btnEl) {
    if (S.phase !== "playing" || t.removed || t.covered) return;
    S.phase = "busy";
    updateButtons();
    S.undo.push(snapshot());
    S.moves++;
    t.removed = true;
    const slot = S.tray.length;
    btnEl.classList.add("leaving");
    await flyToTray(btnEl, t.type, slot);
    const cell = { id: S.nextId++, type: t.type };
    S.tray.push(cell);
    Sound.drop();
    renderBoard();
    syncTrayDom();
    renderDanger();
    await sleep(150);

    if (S.tray.length === COLS) {
      const trio = S.tray;
      if (trio[0].type === trio[1].type && trio[1].type === trio[2].type) {
        // Immediate tray match: clears right in the Loading Tray.
        Sound.clear(0);
        trio.forEach((x) => {
          const el = trayEls.get(x.id);
          if (el) { el.classList.add("clearing"); const r = el.getBoundingClientRect(); spawnSparkles(r.left + r.width / 2, r.top + r.height / 2); }
        });
        await sleep(270);
        S.tray = [];
        syncTrayDom();
        await sleep(80);
      } else {
        // Brief beat so the player sees the full row, then all 3 drop into their columns.
        await sleep(140);
        const dropFrom = {};
        trio.forEach((x) => { const el = trayEls.get(x.id); if (el) dropFrom[x.id] = el.getBoundingClientRect(); });
        for (let c = 0; c < COLS; c++) S.rack[c].push(trio[c]);
        S.tray = [];
        elTrayTiles.innerHTML = ""; trayEls.clear();
        Sound.thud();
        syncRackDom({ dropFrom });
        renderDanger();
        await sleep(230);
        await resolveCascadesAnimated();
      }
    }
    checkEndState();
    if (S.phase === "busy") S.phase = "playing";
    renderDanger();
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
      renderDanger();
      await sleep(230);
    }
  }

  function checkEndState() {
    const left = S.board.tiles.filter((t) => !t.removed).length;
    const inRack = S.rack.reduce((a, c) => a + c.length, 0);
    if (left === 0 && inRack === 0 && S.tray.length === 0) {
      S.phase = "won";
      Sound.win();
      $("winBody").textContent = "Lovely tidying! Every tile found its match.";
      $("winStats").innerHTML = "<span>" + S.moves + " moves</span><span>" + S.cascades + " cascade" + (S.cascades === 1 ? "" : "s") + "</span>";
      $("btnNextLevel").textContent = S.level >= MAX_LEVEL ? "Play Level 1 →" : "Next Level →";
      setTimeout(() => modalWin.classList.remove("hidden"), 250);
      return;
    }
    if (isOverflow(S.rack)) {
      S.phase = "failed";
      Sound.fail();
      setTimeout(() => modalFail.classList.remove("hidden"), 300);
      return;
    }
    if (left === 0 && (inRack > 0 || S.tray.length > 0)) {
      showHint("Tiles left over — Undo or Restart");
    }
  }

  /* ---------- Levels ---------- */
  function startLevel(lvl) {
    S.level = Math.max(1, Math.min(MAX_LEVEL, lvl | 0));
    S.board = generateLevel(S.level);
    S.tray = [];
    S.rack = [[], [], []];
    S.phase = "playing";
    S.undo = [];
    S.moves = 0; S.cascades = 0;
    modalFail.classList.add("hidden"); modalWin.classList.add("hidden");
    elSelect.value = String(S.level);
    clearAllDom();
    renderBoard(); syncRackDom(); syncTrayDom(); renderDanger(); updateButtons();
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
    resizeTimer = setTimeout(() => { if (S.board) { renderBoard(); syncRackDom(); syncTrayDom(); } }, 80);
  });

  const qLevel = parseInt(new URLSearchParams(location.search).get("level") || "1", 10);
  startLevel(isNaN(qLevel) ? 1 : qLevel);

  // Debug/testing hooks (used by the local E2E script only).
  root.TT = {
    state: S,
    startLevel,
    core: api,
    isIdle: () => S.phase !== "busy",
    // Directly arrange rack (columns bottom->top types) and loading tray (left->right types).
    debugSet(cols, tray) {
      clearAllDom();
      S.rack = cols.map((col) => col.map((type) => ({ id: S.nextId++, type })));
      S.tray = (tray || []).map((type) => ({ id: S.nextId++, type }));
      S.phase = "playing";
      modalFail.classList.add("hidden");
      syncRackDom(); syncTrayDom(); renderDanger();
    },
    solution: () => (S.board.solution || []).slice(),
    rackTypes: () => S.rack.map((c) => c.map((x) => x.type)),
    trayTypes: () => S.tray.map((x) => x.type)
  };
})(typeof window !== "undefined" ? window : globalThis);
