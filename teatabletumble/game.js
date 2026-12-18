/* Table Tumble — Playable v1 + Deterministic 100% Solvable Procedural Generator */
(function (root) {
  "use strict";

  const ALL_TYPES = [
    { id: "muffin",     name: "Pink Muffin" },
    { id: "teacup",     name: "Blue Teacup" },
    { id: "strawberry", name: "Strawberry" },
    { id: "honeypot",   name: "Honey Pot" },
    { id: "clover",     name: "Clover Sprig" },
    { id: "lavender",   name: "Lavender" },
    { id: "croissant",  name: "Croissant" },
    { id: "mushroom",   name: "Mushroom" },
    { id: "jamjar",     name: "Berry Jam" },
    { id: "lemontart",  name: "Lemon Tart" },
    { id: "teapot",     name: "Sage Teapot" },
    { id: "daisy",      name: "Daisy" }
  ];

  const SLOT_CENTERS_PCT = [10.95, 23.99, 37.5, 50.95, 64.05, 77.36, 90.81];
  const MAX_TRAY = 7;
  const MAX_SAUCER = 3;
  const MAX_HEARTS = 5;
  const HEART_REGEN_MS = 20 * 60 * 1000;
  const COST_UNDO = 20;
  const COST_SAUCER = 30;
  const COST_HEARTS = 40;
  const REWARD_CLEAR = 25;
  const STORAGE_KEY = "ttt_v1_save";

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

  // Coverage rule in half-grid coordinates: each tile is 2x2 units.
  // Tile b on a higher layer blocks tile a if |b.gx - a.gx| < 2 and |b.gy - a.gy| < 2.
  function computeCovered(tiles) {
    for (let i = 0; i < tiles.length; i++) {
      const a = tiles[i];
      if (a.removed) { a.covered = false; continue; }
      let blocked = false;
      for (let j = 0; j < tiles.length; j++) {
        const b = tiles[j];
        if (!b.removed && b.layer > a.layer && Math.abs(b.gx - a.gx) < 2 && Math.abs(b.gy - a.gy) < 2) {
          blocked = true;
          break;
        }
      }
      a.covered = blocked;
    }
  }

  const SHAPES = ["pyramid", "twinstacks", "diamond", "frame", "cross", "tiers"];

  function buildShapeSlots(shape, targetCount, maxLayers, rng) {
    const slots = [];
    // Strict same-layer non-overlap guard: never allow two tiles on the same layer with |dx|<2 && |dy|<2
    const add = (gx, gy, layer) => {
      if (gx < 0 || gx > 8 || gy < 0 || gy > 8 || layer < 0 || layer >= maxLayers) return;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (s.layer === layer && Math.abs(s.gx - gx) < 2 && Math.abs(s.gy - gy) < 2) return;
      }
      slots.push({ gx, gy, layer });
    };

    if (shape === "pyramid") {
      // Even-grid 5x5 base (gx/gy in 0,2,4,6,8 -> 25 slots), odd-grid 4x4 layer 1 (1,3,5,7 -> 16), etc.
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) add(c * 2, r * 2, 0);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) add(1 + c * 2, 1 + r * 2, 1);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) add(2 + c * 2, 2 + r * 2, 2);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) add(3 + c * 2, 3 + r * 2, 3);
      add(4, 4, 4); add(2, 4, 4); add(6, 4, 4); add(4, 2, 4); add(4, 6, 4);
    } else if (shape === "twinstacks") {
      for (let l = 0; l < maxLayers; l++) {
        const off = l % 2;
        for (let r = 0; r < 4; r++) {
          add(0 + off, r * 2 + off, l);
          add(2 + off, r * 2 + off, l);
          add(6 - off, r * 2 + off, l);
          add(8 - off, r * 2 + off, l);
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
      for (let l = 0; l < Math.min(maxLayers, rings.length); l++) {
        rings[l].forEach(([gx, gy]) => add(gx, gy, l));
      }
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
        for (let r = 0; r < maxI; r++) {
          for (let c = 0; c < maxI; c++) {
            const gx = c * 2 + shift;
            const gy = r * 2 + shift;
            // Prefer cross arms first
            if (Math.abs(gx - 4) <= 2 || Math.abs(gy - 4) <= 2) add(gx, gy, l);
          }
        }
      }
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) add(c * 2, r * 2, 0);
    } else {
      // "tiers" — staggered bakery shelves
      for (let l = 0; l < maxLayers; l++) {
        const off = l % 2;
        const maxC = off === 0 ? 5 : 4;
        for (let r = 0; r < maxC; r++) {
          for (let c = 0; c < maxC; c++) {
            add(c * 2 + off, r * 2 + off, l);
          }
        }
      }
    }

    // Sort by layer asc, then distance from center (4,4) with gentle deterministic jitter
    const jitter = new Map();
    slots.forEach((s) => jitter.set(s, rng() * 0.6));
    slots.sort((a, b) => {
      if (a.layer !== b.layer) return a.layer - b.layer;
      const da = Math.hypot(a.gx - 4, a.gy - 4) + jitter.get(a);
      const db = Math.hypot(b.gx - 4, b.gy - 4) + jitter.get(b);
      return da - db;
    });

    // Top up cleanly on valid non-overlapping parity grids if ever short
    for (let l = 0; l < maxLayers && slots.length < targetCount; l++) {
      const off = l % 2;
      const maxC = off === 0 ? 5 : 4;
      for (let r = 0; r < maxC && slots.length < targetCount; r++) {
        for (let c = 0; c < maxC && slots.length < targetCount; c++) {
          add(c * 2 + off, r * 2 + off, l);
        }
      }
    }

    const byLayer = [];
    for (let l = 0; l < maxLayers; l++) byLayer.push(slots.filter((s) => s.layer === l));
    const chosen = [];
    const quotas = [];
    if (maxLayers === 2) quotas.push(0.62, 0.38);
    else if (maxLayers === 3) quotas.push(0.48, 0.34, 0.18);
    else if (maxLayers === 4) quotas.push(0.38, 0.30, 0.20, 0.12);
    else quotas.push(0.32, 0.26, 0.20, 0.14, 0.08);

    const chosenSet = new Set();
    for (let l = maxLayers - 1; l >= 0; l--) {
      const want = Math.max(2, Math.round(targetCount * (quotas[l] || 0.15)));
      const pool = byLayer[l] || [];
      for (let i = 0; i < Math.min(want, pool.length) && chosen.length < targetCount; i++) {
        chosen.push(pool[i]);
        chosenSet.add(pool[i]);
      }
    }
    for (let i = 0; i < slots.length && chosen.length < targetCount; i++) {
      if (!chosenSet.has(slots[i])) {
        chosen.push(slots[i]);
        chosenSet.add(slots[i]);
      }
    }
    return chosen.slice(0, targetCount);
  }

  // ---------- Difficulty v2 spec ----------
  // Role cycle: every 5th level is a harder challenge, the level right after is an easier breather.
  function levelRole(level) {
    if (level % 5 === 0) return "challenge";
    if (level % 5 === 1 && level > 1) return "breather";
    return "normal";
  }

  function levelSpec(level) {
    let count, types, layers;
    if (level === 1) { count = 24; types = 6; layers = 2; }
    else if (level === 2) { count = 30; types = 7; layers = 3; }
    else if (level === 3) { count = 36; types = 8; layers = 3; }
    else if (level === 4) { count = 39; types = 8; layers = 3; }
    else if (level === 5) { count = 45; types = 9; layers = 4; }
    else if (level === 6) { count = 48; types = 9; layers = 4; }
    else {
      const wave = (level - 7) % 6;
      const tier = Math.min(3, Math.floor((level - 7) / 12));
      const baseCounts = [54, 60, 66, 63, 72, 75];
      count = Math.min(78, baseCounts[wave] + tier * 3);
      count = count - (count % 3);
      types = Math.min(12, 10 + (level >= 10 ? 1 : 0) + (level >= 14 ? 1 : 0));
      layers = wave >= 3 || level >= 12 ? 5 : 4;
    }
    const role = levelRole(level);
    // Difficulty ramp 0..1 across levels 1..30, then flat.
    const ramp = Math.min(1, Math.max(0, (level - 1) / 29));
    // Target peak tray occupancy for a careful player (construction witness peak).
    let target = 4 + Math.round(ramp * 1.5);          // 4 early -> 5/6 later
    // How strongly copies of a triple are spread apart / third copy buried.
    let spread = 0.35 + 0.45 * ramp;
    if (role === "challenge") { target += 1; spread += 0.15; }
    if (role === "breather") { target -= 1; spread -= 0.2; }
    if (level <= 2) { target = 4; spread = 0.3; }
    target = Math.max(3, Math.min(6, target));
    spread = Math.max(0.15, Math.min(0.9, spread));
    // Early levels use slightly fewer types so they stay gentler.
    if (level <= 2) types = Math.max(5, types - 1);
    const shape = SHAPES[(level - 1) % SHAPES.length];
    return { count, types, layers, shape, role, ramp, target, spread };
  }

  // ---------- Fast bounded beam solver (solvability + tray pressure estimate) ----------
  // Explores removal sequences, keeping the best BEAM states per depth. Node capped.
  function beamSolve(rawTiles, opts) {
    const beamWidth = (opts && opts.beam) || 14;
    const nodeCap = (opts && opts.nodes) || 3000;
    const n = rawTiles.length;
    // blockers[i] = tiles above i
    const blockers = [];
    for (let i = 0; i < n; i++) {
      const a = rawTiles[i]; const list = [];
      for (let j = 0; j < n; j++) {
        const b = rawTiles[j];
        if (i !== j && b.layer > a.layer && Math.abs(b.gx - a.gx) < 2 && Math.abs(b.gy - a.gy) < 2) list.push(j);
      }
      blockers.push(list);
    }
    let nodes = 0;
    // state: { rem: Uint8Array, tray: array of type counts map, trayLen, peak, clears, path }
    const start = { rem: new Uint8Array(n), tray: {}, trayLen: 0, peak: 0, score: 0, left: n };
    let beam = [start];
    const typeIds = {}; let tid = 0;
    rawTiles.forEach((t) => { if (!(t.type in typeIds)) typeIds[t.type] = tid++; });

    for (let depth = 0; depth < n; depth++) {
      const next = [];
      const seen = new Set();
      for (const st of beam) {
        // free tiles
        const free = [];
        for (let i = 0; i < n; i++) {
          if (st.rem[i]) continue;
          let cov = false;
          const bl = blockers[i];
          for (let k = 0; k < bl.length; k++) if (!st.rem[bl[k]]) { cov = true; break; }
          if (!cov) free.push(i);
        }
        // try each distinct type once (identical free tiles of same type are equivalent)
        const tried = new Set();
        for (const i of free) {
          const ty = rawTiles[i].type;
          if (tried.has(ty)) continue;
          tried.add(ty);
          if (++nodes > nodeCap) return { solved: false, capped: true, nodes };
          const tray = Object.assign({}, st.tray);
          tray[ty] = (tray[ty] || 0) + 1;
          const occ = st.trayLen + 1;
          let trayLen = occ;
          if (tray[ty] >= 3) { trayLen -= 3; tray[ty] = 0; }
          if (trayLen >= MAX_TRAY) continue;
          const rem = st.rem.slice(); rem[i] = 1;
          let key = "";
          for (let q = 0; q < n; q++) key += rem[q];
          const tk = Object.keys(tray).filter((k) => tray[k] > 0).sort().map((k) => k + tray[k]).join(",");
          key += "|" + tk;
          if (seen.has(key)) continue;
          seen.add(key);
          const peak = Math.max(st.peak, occ);
          // heuristic: prefer low current tray, low peak, and pairs that can complete
          let pairs = 0; for (const k in tray) if (tray[k] === 2) pairs++;
          const score = trayLen * 2 + peak * 1.5 - pairs * 0.5;
          next.push({ rem, tray, trayLen, peak, score, left: st.left - 1 });
        }
      }
      if (!next.length) return { solved: false, capped: false, nodes };
      next.sort((x, y) => x.score - y.score);
      beam = next.slice(0, beamWidth);
      if (beam[0].left === 0) {
        const best = beam.filter((s) => s.left === 0).sort((x, y) => x.peak - y.peak)[0];
        return { solved: true, peak: best.peak, nodes };
      }
    }
    return { solved: false, capped: false, nodes };
  }

  // ---------- Constructive difficulty-v2 assignment ----------
  function assignV2(slots, spec, rng) {
    const sim = slots.map((s, i) => ({ idx: i, gx: s.gx, gy: s.gy, layer: s.layer, removed: false, type: null }));
    const n = sim.length;
    const coveredNow = (s) => sim.some((b) => !b.removed && b.layer > s.layer && Math.abs(b.gx - s.gx) < 2 && Math.abs(b.gy - s.gy) < 2);
    sim.forEach((s) => { s.depth = sim.filter((b) => b.layer > s.layer && Math.abs(b.gx - s.gx) < 2 && Math.abs(b.gy - s.gy) < 2).length; });

    // types for this level
    const pool = ALL_TYPES.map((t) => t.id);
    shuffle(pool, rng);
    const active = pool.slice(0, spec.types);
    const tripleTypes = [];
    for (let i = 0; i < n / 3; i++) tripleTypes.push(active[i % active.length]);
    shuffle(tripleTypes, rng);

    // random reverse peel order
    const peel = [];
    for (let step = 0; step < n; step++) {
      const free = sim.filter((s) => !s.removed && !coveredNow(s));
      if (!free.length) return null;
      const pick = free[Math.floor(rng() * free.length)];
      pick.removed = true;
      peel.push(pick);
    }

    sim.forEach((s) => { s.removed = false; });

    const placed = {};
    const open = [];
    const unstarted = tripleTypes.slice();
    let tray = [];
    let peak = 0;
    const prog = (t) => (placed[t] || 0) % 3;
    const rnd = (arr) => arr[Math.floor(rng() * arr.length)];
    const target = spec.target;
    const spread = spec.spread;

    for (let step = 0; step < n; step++) {
      const singles = open.filter((t) => prog(t) === 1);
      const pairs = open.filter((t) => prog(t) === 2);
      const tl = tray.length;
      let choice = null;
      const maxOpen = Math.max(2, target);
      if (tl >= 5) {
        // Never let the witness tray reach 7: at 5 or 6 only a completing third copy is allowed.
        if (pairs.length) choice = rnd(pairs); else return null;
      } else if (pairs.length && spec.role === "breather" && rng() < 0.85) {
        choice = rnd(pairs); // breathers finish triples sooner, so copies stay closer together
      } else if (pairs.length && tl >= 3 && rng() < (1 - spread) * 0.6) {
        choice = rnd(pairs);
      }
      if (!choice) {
        const canStart = unstarted.some((t) => !open.includes(t));
        // Open many different types early so simultaneously uncovered tiles are mixed and matches are split apart.
        // With 4 singles already held and no pair yet, the next tile must continue one of them.
        const mustPair = tl >= 4 && !pairs.length;
        const startNew = canStart && !mustPair && (open.length < 2 || (open.length < (spec.role === "breather" ? 2 : maxOpen) && (tl < 5) && rng() < 0.45 + 0.5 * spread));
        if (startNew) { const ui = unstarted.findIndex((t) => !open.includes(t)); choice = unstarted.splice(ui, 1)[0]; open.push(choice); }
        else if (singles.length && rng() < spread) choice = rnd(singles);
        else if (pairs.length) choice = rnd(pairs);
        else if (singles.length) choice = rnd(singles);
        else if (canStart) { const ui = unstarted.findIndex((t) => !open.includes(t)); choice = unstarted.splice(ui, 1)[0]; open.push(choice); }
      }
      if (!choice) return null;
      const before = tray.filter((x) => x === choice).length;
      if (tl + 1 >= MAX_TRAY && before !== 2) return null;

      // Diversify: for a first copy, prefer a currently free slot whose neighbours... (type choice already spreads types)
      if (peel[step].removed || coveredNow(peel[step])) return null;
      peel[step].type = choice;
      peel[step].removed = true;
      placed[choice] = (placed[choice] || 0) + 1;
      if (placed[choice] % 3 === 0) { const ix = open.indexOf(choice); if (ix >= 0) open.splice(ix, 1); }
      tray.push(choice);
      peak = Math.max(peak, tray.length);
      const cc = {};
      tray.forEach((x) => { cc[x] = (cc[x] || 0) + 1; });
      for (const k in cc) if (cc[k] >= 3) tray = tray.filter((x) => x !== k);
      if (tray.length >= MAX_TRAY) return null;
    }
    if (sim.some((s) => !s.type) || tray.length) return null;
    return { sim, witnessPeak: peak, witness: peel.map((s) => s.idx) };
  }

  function diversifyScore(sim) {
    // Share of distinct types among tiles uncovered at the start (higher = more mixed opening).
    const free = sim.filter((s) => !sim.some((b) => b.layer > s.layer && Math.abs(b.gx - s.gx) < 2 && Math.abs(b.gy - s.gy) < 2));
    if (!free.length) return 0;
    return new Set(free.map((s) => s.type)).size / free.length;
  }

  // Fast match-taking playout (same policy as the v1 solvability check). Used only to pick the level 5 challenge board.
  function greedyWins(raw) {
    const tiles = raw.map((t, i) => ({ i, gx: t.gx, gy: t.gy, layer: t.layer, type: t.type, removed: false }));
    const n = tiles.length;
    const covered = (t) => tiles.some((b) => !b.removed && b.layer > t.layer && Math.abs(b.gx - t.gx) < 2 && Math.abs(b.gy - t.gy) < 2);
    let tray = [], rem = n;
    const cnt = (ty) => tray.filter((x) => x === ty).length;
    while (rem > 0) {
      const free = tiles.filter((t) => !t.removed && !covered(t));
      if (!free.length || tray.length >= MAX_TRAY) return false;
      let pick = free.find((t) => cnt(t.type) === 2);
      if (!pick && tray.length <= MAX_TRAY - 2) {
        const fc = {};
        free.forEach((t) => { fc[t.type] = (fc[t.type] || 0) + 1; });
        pick = free.find((t) => fc[t.type] >= 3);
      }
      if (!pick && tray.length <= MAX_TRAY - 2) {
        pick = free.filter((t) => cnt(t.type) === 1).sort((a, b) => b.layer - a.layer)[0];
      }
      if (!pick) pick = free.slice().sort((a, b) => b.layer - a.layer)[0];
      pick.removed = true; rem--;
      tray.push(pick.type);
      if (cnt(pick.type) >= 3) tray = tray.filter((x) => x !== pick.type);
    }
    return tray.length === 0;
  }

  function generateLevel(level) {
    const spec = levelSpec(level);
    const cands = [];
    for (let salt = 0; salt < 10; salt++) {
      const rng = mulberry32(((level * 2654435761) ^ (salt * 1597334677) ^ 0x27d4eb2f) >>> 0);
      const slots = buildShapeSlots(spec.shape, spec.count, spec.layers, rng);
      const a = assignV2(slots, spec, rng);
    if (!a) continue;
      const tiles = a.sim.map((s, i) => ({ uid: i, gx: s.gx, gy: s.gy, layer: s.layer, type: s.type, removed: false, covered: false }));
      // Construction witness proves solvability; beam solver double-checks and estimates careful tray pressure.
      // Construction witness proves solvability; witness peak = tray pressure of that solution.
      cands.push({ tiles, witness: a.witness, witnessPeak: a.witnessPeak, diversity: diversifyScore(a.sim), salt });
    }
    let chosen = null;
    if (cands.length) {
      const cost = (c) => {
        let v = Math.abs(c.witnessPeak - spec.target) * 2;
        if (c.witnessPeak < spec.target) v += 0.5;
        if (c.witnessPeak >= 7) v += 1.5;
        v -= c.diversity * 0.8; // prefer mixed openings
        return v;
      };
      // Step 1 early pacing: level 3 avoids the most mixed (hardest) opening and level 4 takes a mid-mixed opening so the ramp stays smooth;
      // level 5 (first challenge) prefers a board a match-taking player cannot clear.
      if (level === 3) {
        cands.sort((x, y) => (x.diversity - y.diversity) || (cost(x) - cost(y)));
        chosen = cands[0];
      } else if (level === 4) {
        // Level 4: mid-mixed opening, between level 3 and the level 5 challenge.
        cands.sort((x, y) => (Math.abs(x.diversity - 0.7) - Math.abs(y.diversity - 0.7)) || (cost(x) - cost(y)));
        chosen = cands[0];
      } else if (level === 5) {
        const hard = cands.filter((c) => !greedyWins(c.tiles));
        const pool = hard.length ? hard : cands;
        pool.sort((x, y) => (x.diversity - y.diversity) || (cost(x) - cost(y)));
        chosen = pool[0];
      }
      if (!chosen) {
        cands.sort((x, y) => cost(x) - cost(y));
        chosen = cands[0];
      }
    }
    if (chosen) {
      computeCovered(chosen.tiles);
      return { level, shape: spec.shape, typeCount: spec.types, layerCount: spec.layers, role: spec.role, tiles: chosen.tiles, witnessPeak: chosen.witnessPeak, witness: chosen.witness };
    }
    // Fallback: v1-style simple peel (always solvable)
    const rng = mulberry32((level * 982451653) >>> 0);
    const slots = buildShapeSlots(spec.shape, spec.count, spec.layers, rng);
    const sim = slots.map((s, i) => ({ uid: i, gx: s.gx, gy: s.gy, layer: s.layer, removed: false, covered: false, type: null }));
    const activeTypes = ALL_TYPES.slice(0, spec.types).map((t) => t.id);
    for (let t = 0; t < sim.length / 3; t++) {
      const tp = activeTypes[t % activeTypes.length];
      for (let k = 0; k < 3; k++) {
        computeCovered(sim);
        const free = sim.filter((s) => !s.removed && !s.covered);
        const pick = free[0];
        pick.type = tp;
        pick.removed = true;
      }
    }
    sim.forEach((s) => { s.removed = false; });
    computeCovered(sim);
    return { level, shape: spec.shape, typeCount: spec.types, layerCount: spec.layers, role: spec.role, tiles: sim, fallback: true };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { ALL_TYPES, SHAPES, generateLevel, computeCovered, levelSpec, levelRole, beamSolve };
  }

  if (typeof window === "undefined" || typeof document === "undefined") return;

  /* ==================== BROWSER GAME RUNTIME ==================== */

  const Sound = (() => {
    let ctx = null;
    function getCtx() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }
    function tone(freq, dur, vol, delay = 0, type = "sine") {
      if (!save.sound) return;
      const c = getCtx();
      if (!c) return;
      const now = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
    return {
      tap: () => tone(520, 0.09, 0.12, 0, "triangle"),
      match: () => {
        tone(523.25, 0.18, 0.13, 0, "sine");
        tone(659.25, 0.2, 0.13, 0.07, "sine");
        tone(783.99, 0.28, 0.14, 0.14, "sine");
      },
      undo: () => tone(390, 0.11, 0.1, 0, "triangle"),
      saucer: () => {
        tone(440, 0.12, 0.1, 0, "sine");
        tone(587.33, 0.16, 0.1, 0.06, "sine");
      },
      win: () => {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.32, 0.14, i * 0.09, "sine"));
      },
      fail: () => {
        tone(349.23, 0.2, 0.12, 0, "triangle");
        tone(293.66, 0.3, 0.12, 0.14, "triangle");
      }
    };
  })();

  function defaultSave() {
    return {
      level: 1,
      coins: 50,
      hearts: MAX_HEARTS,
      lastHeartTs: Date.now(),
      undo: 3,
      saucer: 2,
      sound: true
    };
  }

  let save = loadSave();
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultSave(), parsed);
    } catch (_) {
      return defaultSave();
    }
  }
  function persistSave() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch (_) {}
  }

  function syncHearts() {
    if (save.hearts >= MAX_HEARTS) {
      save.hearts = MAX_HEARTS;
      save.lastHeartTs = Date.now();
      return;
    }
    const now = Date.now();
    const elapsed = now - (save.lastHeartTs || now);
    if (elapsed >= HEART_REGEN_MS) {
      const gained = Math.floor(elapsed / HEART_REGEN_MS);
      save.hearts = Math.min(MAX_HEARTS, save.hearts + gained);
      save.lastHeartTs = save.hearts >= MAX_HEARTS ? now : save.lastHeartTs + gained * HEART_REGEN_MS;
      persistSave();
    }
  }

  let board = null;
  let tray = [];
  let saucer = [];
  let history = [];
  let busy = false;
  let phase = "playing";
  let toastTimer = null;
  let resetArmed = false;

  const $ = (id) => document.getElementById(id);
  const elBoardFrame = $("boardFrame");
  const elStage = $("stackStage");
  const elTrayWrap = $("trayWrap");
  const elTrayTiles = $("trayTiles");
  const elTrayCaption = $("trayCaption");
  const elSaucerBar = $("saucerBar");
  const elSaucerSlots = $("saucerSlots");
  const elTilesLeft = $("tilesLeftPill");
  const elFx = $("fxLayer");

  function showToast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 2000);
  }

  function updateHud() {
    syncHearts();
    $("hudLevel").textContent = "Level " + save.level;
    $("valHearts").textContent = String(save.hearts);
    $("valCoins").textContent = String(save.coins);

    $("badgeUndo").textContent = save.undo > 0 ? String(save.undo) : COST_UNDO + "c";
    $("badgeSaucer").textContent = save.saucer > 0 ? String(save.saucer) : COST_SAUCER + "c";
    $("btnUndo").disabled = busy || phase !== "playing" || history.length === 0;
    $("btnSaucer").disabled = busy || phase !== "playing" || tray.length === 0 || saucer.length >= MAX_SAUCER;

    const remBoard = board ? board.tiles.filter((t) => !t.removed).length : 0;
    const remTotal = remBoard + saucer.length + tray.length;
    elTilesLeft.textContent = remTotal + (remTotal === 1 ? " tile left" : " tiles left");

    const n = tray.length;
    elTrayCaption.className = "tray-caption";
    if (n >= 6) {
      elTrayCaption.textContent = n + " / 7 slots — careful, almost full!";
      elTrayCaption.classList.add("warn-6");
    } else if (n === 5) {
      elTrayCaption.textContent = "5 / 7 slots — match 3 soon!";
      elTrayCaption.classList.add("warn-5");
    } else {
      elTrayCaption.textContent = n + " / 7 slots — match 3 to clear";
    }
  }

  function computeBoardLayout() {
    const rect = elBoardFrame.getBoundingClientRect();
    const fw = rect.width || 366;
    const fh = rect.height || 440;

    let minGx = 99, maxGx = -99, minGy = 99, maxGy = -99;
    board.tiles.forEach((t) => {
      if (t.gx < minGx) minGx = t.gx;
      if (t.gx + 2 > maxGx) maxGx = t.gx + 2;
      if (t.gy < minGy) minGy = t.gy;
      if (t.gy + 2 > maxGy) maxGy = t.gy + 2;
    });

    const spanX = Math.max(2, maxGx - minGx);
    const spanY = Math.max(2, maxGy - minGy);

    const isDesktop = fw >= 640;
    const topSafe = isDesktop ? 40 : 86;
    const botSafe = isDesktop ? 24 : 20;
    const sideSafe = isDesktop ? 130 : 16;

    const availW = Math.max(160, fw - sideSafe * 2);
    const availH = Math.max(180, fh - topSafe - botSafe);

    const maxTileW = isDesktop ? 68 : 64;
    const aspect = 140 / 128;
    const stepFromW = availW / (spanX * 0.5);
    const stepFromH = availH / (spanY * 0.5 * aspect + 0.35);
    const tileW = Math.max(40, Math.min(maxTileW, Math.floor(Math.min(stepFromW, stepFromH))));
    const tileH = Math.round(tileW * aspect);
    const halfStepX = tileW / 2;
    // Vertical row step clears the 3D wood lip cleanly so rows never tuck under each other
    const halfStepY = (tileH + 3) / 2;
    const layerLift = Math.max(2, Math.round(tileW * 0.04));

    const totalW = spanX * halfStepX;
    const totalH = (spanY - 2) * halfStepY + tileH;
    const originX = Math.round((fw - totalW) / 2 - minGx * halfStepX);
    const originY = Math.round(topSafe + (availH - totalH) / 2 - minGy * halfStepY + layerLift * 2);

    return { tileW, tileH, halfStepX, halfStepY, layerLift, originX, originY };
  }

  function renderBoard() {
    computeCovered(board.tiles);
    const lay = computeBoardLayout();
    elStage.innerHTML = "";

    const ordered = board.tiles.filter((t) => !t.removed).sort((a, b) => {
      if (a.layer !== b.layer) return a.layer - b.layer;
      if (a.gy !== b.gy) return a.gy - b.gy;
      return a.gx - b.gx;
    });

    ordered.forEach((t) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile " + (t.covered ? "covered" : "uncovered") + " layer-" + t.layer;
      btn.dataset.uid = String(t.uid);
      btn.dataset.type = t.type;
      btn.disabled = t.covered;
      btn.setAttribute("aria-label", t.type + (t.covered ? " (covered)" : ""));

      const left = Math.round(lay.originX + t.gx * lay.halfStepX);
      const top = Math.round(lay.originY + t.gy * lay.halfStepY - t.layer * lay.layerLift);
      btn.style.left = left + "px";
      btn.style.top = top + "px";
      btn.style.width = lay.tileW + "px";
      btn.style.height = lay.tileH + "px";
      btn.style.zIndex = String(t.layer * 100 + t.gy * 5 + t.gx);

      const base = document.createElement("img");
      base.className = "t-base";
      base.src = t.covered ? "./assets/tile-base-covered.png" : "./assets/tile-base.png";
      base.alt = "";

      const ico = document.createElement("img");
      ico.className = "t-icon";
      ico.src = "./assets/tile-" + t.type + ".png";
      ico.alt = t.type;

      btn.appendChild(base);
      btn.appendChild(ico);

      if (!t.covered) {
        btn.addEventListener("click", () => onTapBoardTile(t, btn));
      }
      elStage.appendChild(btn);
    });
  }

  function renderSaucer() {
    if (saucer.length === 0) {
      elSaucerBar.classList.add("hidden");
      elSaucerSlots.innerHTML = "";
      return;
    }
    elSaucerBar.classList.remove("hidden");
    elSaucerSlots.innerHTML = "";
    saucer.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "saucer-tile";
      btn.dataset.uid = String(s.uid);
      btn.setAttribute("aria-label", "Return " + s.type + " to tray");

      const base = document.createElement("img");
      base.className = "t-base";
      base.src = "./assets/tile-base.png";
      base.alt = "";

      const ico = document.createElement("img");
      ico.className = "t-icon";
      ico.src = "./assets/tile-" + s.type + ".png";
      ico.alt = s.type;

      btn.appendChild(base);
      btn.appendChild(ico);
      btn.addEventListener("click", () => onTapSaucerTile(s, btn));
      elSaucerSlots.appendChild(btn);
    });
  }

  function renderTray() {
    const counts = {};
    tray.forEach((t) => { counts[t.type] = (counts[t.type] || 0) + 1; });

    elTrayTiles.innerHTML = "";
    tray.forEach((t, idx) => {
      const div = document.createElement("div");
      div.className = "tray-tile" + (counts[t.type] === 2 ? " near-match" : "");
      div.dataset.uid = String(t.uid);
      div.dataset.type = t.type;
      div.style.left = SLOT_CENTERS_PCT[idx] + "%";

      const base = document.createElement("img");
      base.className = "t-base";
      base.src = "./assets/tile-base.png";
      base.alt = "";

      const ico = document.createElement("img");
      ico.className = "t-icon";
      ico.src = "./assets/tile-" + t.type + ".png";
      ico.alt = t.type;

      div.appendChild(base);
      div.appendChild(ico);
      elTrayTiles.appendChild(div);
    });
  }

  function findInsertIndex(type) {
    let lastSame = -1;
    for (let i = 0; i < tray.length; i++) {
      if (tray[i].type === type) lastSame = i;
    }
    return lastSame >= 0 ? lastSame + 1 : tray.length;
  }

  function spawnSparkles(cx, cy) {
    for (let i = 0; i < 8; i++) {
      const sp = document.createElement("div");
      sp.className = "sparkle";
      const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const dist = 16 + Math.random() * 20;
      sp.style.left = cx + "px";
      sp.style.top = cy + "px";
      sp.style.setProperty("--dx", Math.round(Math.cos(ang) * dist) + "px");
      sp.style.setProperty("--dy", Math.round(Math.sin(ang) * dist) + "px");
      elFx.appendChild(sp);
      setTimeout(() => sp.remove(), 500);
    }
  }

  function animateFlyToSlot(sourceEl, type, targetIdx, onDone) {
    const srcRect = sourceEl.getBoundingClientRect();
    const trayRect = elTrayWrap.getBoundingClientRect();
    const targetW = trayRect.width * 0.114;
    const targetH = targetW * (140 / 128);
    const targetLeft = trayRect.left + (trayRect.width * SLOT_CENTERS_PCT[targetIdx]) / 100 - targetW / 2;
    const targetTop = trayRect.top + trayRect.height * 0.49 - targetH / 2;

    const fly = document.createElement("div");
    fly.className = "flying-tile";
    fly.style.left = srcRect.left + "px";
    fly.style.top = srcRect.top + "px";
    fly.style.width = srcRect.width + "px";
    fly.style.height = srcRect.height + "px";

    const b = document.createElement("img"); b.className = "t-base"; b.src = "./assets/tile-base.png";
    const ic = document.createElement("img"); ic.className = "t-icon"; ic.src = "./assets/tile-" + type + ".png";
    fly.appendChild(b); fly.appendChild(ic);
    elFx.appendChild(fly);

    requestAnimationFrame(() => {
      fly.style.left = targetLeft + "px";
      fly.style.top = targetTop + "px";
      fly.style.width = targetW + "px";
      fly.style.height = targetH + "px";
    });

    setTimeout(() => {
      fly.remove();
      onDone();
    }, 220);
  }

  function resolveAfterInsert() {
    renderTray();
    updateHud();

    const counts = {};
    tray.forEach((t) => { counts[t.type] = (counts[t.type] || 0) + 1; });
    const matchType = Object.keys(counts).find((k) => counts[k] >= 3);

    if (matchType) {
      Sound.match();
      const matchedEls = Array.from(elTrayTiles.querySelectorAll('.tray-tile[data-type="' + matchType + '"]')).slice(0, 3);
      matchedEls.forEach((el) => {
        el.classList.add("clearing");
        const r = el.getBoundingClientRect();
        spawnSparkles(r.left + r.width / 2, r.top + r.height / 2);
      });

      setTimeout(() => {
        let rem = 3;
        const clearedUids = new Set();
        tray = tray.filter((t) => {
          if (t.type === matchType && rem > 0) {
            rem--;
            clearedUids.add(t.uid);
            return false;
          }
          return true;
        });
        history = history.filter((h) => !clearedUids.has(h.uid));
        renderTray();
        busy = false;
        checkEndState();
        updateHud();
        muffinCleared();
      }, 210);
      return;
    }

    busy = false;
    checkEndState();
    updateHud();
    updateMuffin();
  }

  function onTapBoardTile(tile, btnEl) {
    if (busy || phase !== "playing" || tile.covered || tile.removed) return;
    if (tray.length >= MAX_TRAY) return;

    busy = true;
    Sound.tap();
    tile.removed = true;
    const insertIdx = findInsertIndex(tile.type);
    const entry = { uid: tile.uid, type: tile.type };
    tray.splice(insertIdx, 0, entry);
    history.push({ uid: tile.uid, type: tile.type, source: "board" });

    renderBoard();
    animateFlyToSlot(btnEl, tile.type, insertIdx, resolveAfterInsert);
  }

  function onTapSaucerTile(item, btnEl) {
    if (busy || phase !== "playing") return;
    if (tray.length >= MAX_TRAY) {
      showToast("Tray is full!");
      return;
    }
    busy = true;
    Sound.tap();
    saucer = saucer.filter((s) => s.uid !== item.uid);
    const insertIdx = findInsertIndex(item.type);
    tray.splice(insertIdx, 0, { uid: item.uid, type: item.type });
    history.push({ uid: item.uid, type: item.type, source: "saucer" });

    renderSaucer();
    animateFlyToSlot(btnEl, item.type, insertIdx, resolveAfterInsert);
  }

  // ---------- Muffin avatar reactions (Step 1: expressive poses only, no perks or text) ----------
  const MUFFIN_DIR = "./assets/muffin/";
  const MUFFIN_POSES = ["happy", "excited", "cheer", "thinking"];
  const MUFFIN_REACT_MS = 900;
  const MUFFIN_COMBO_MS = 4500;
  let muffinTimer = null;
  let muffinReacting = false;
  let lastClearTs = 0;
  if (typeof Image !== "undefined") {
    MUFFIN_POSES.forEach((p) => { const im = new Image(); im.src = MUFFIN_DIR + "muffin_" + p + ".webp"; });
  }

  function setMuffinPose(pose) {
    const spot = $("avatarSpot");
    const img = $("muffinImg");
    if (!spot || !img) return;
    if (spot.dataset.pose === pose) return;
    spot.dataset.pose = pose;
    img.className = "muffin-img pose-" + pose;
    img.src = MUFFIN_DIR + "muffin_" + pose + ".webp";
  }

  function setMuffinMood(mood) {
    const spot = $("avatarSpot");
    if (!spot) return;
    spot.dataset.mood = mood;
    spot.classList.toggle("mood-tight", mood === "tight");
    spot.classList.toggle("mood-fail", mood === "fail");
  }

  // Resting pose from game state (used when no celebration is playing).
  function settleMuffin() {
    muffinReacting = false;
    if (phase === "won") { setMuffinPose("cheer"); setMuffinMood("win"); return; }
    if (phase === "failed") { setMuffinPose("thinking"); setMuffinMood("fail"); return; }
    if (tray.length >= 5) { setMuffinPose("thinking"); setMuffinMood("tight"); return; }
    setMuffinPose("happy");
    setMuffinMood("calm");
  }

  function updateMuffin() {
    if (muffinReacting && phase === "playing") {
      setMuffinMood(tray.length >= 5 ? "tight" : "calm");
      return;
    }
    settleMuffin();
  }

  function muffinCleared() {
    const spot = $("avatarSpot");
    if (!spot) return;
    const now = Date.now();
    const combo = lastClearTs && now - lastClearTs < MUFFIN_COMBO_MS;
    lastClearTs = now;
    if (phase === "won") { settleMuffin(); return; } // level win always ends on cheer
    muffinReacting = true;
    setMuffinPose(combo ? "cheer" : "excited");
    setMuffinMood(tray.length >= 5 ? "tight" : "calm");
    spot.classList.remove("react-bounce", "react-excited");
    void spot.offsetWidth;
    spot.classList.add(combo ? "react-excited" : "react-bounce");
    clearTimeout(muffinTimer);
    muffinTimer = setTimeout(() => {
      spot.classList.remove("react-bounce", "react-excited");
      settleMuffin();
    }, MUFFIN_REACT_MS);
  }

  function resetMuffin() {
    clearTimeout(muffinTimer);
    muffinReacting = false;
    lastClearTs = 0;
    const spot = $("avatarSpot");
    if (spot) spot.classList.remove("react-bounce", "react-excited");
    settleMuffin();
  }

  function checkEndState() {
    const remBoard = board.tiles.filter((t) => !t.removed).length;
    if (remBoard === 0 && saucer.length === 0 && tray.length === 0) {
      phase = "won";
      save.coins += REWARD_CLEAR;
      save.level += 1;
      persistSave();
      Sound.win();
      $("winBody").textContent = "Lovely tidying! Level " + (save.level - 1) + " is completely clear.";
      $("modalWin").classList.remove("hidden");
      clearTimeout(muffinTimer);
      muffinReacting = false;
      settleMuffin();
      return;
    }

    if (tray.length >= MAX_TRAY) {
      phase = "failed";
      Sound.fail();
      clearTimeout(muffinTimer);
      muffinReacting = false;
      settleMuffin();
      openFailModal();
    }
  }

  function openFailModal() {
    const canPull = saucer.length < MAX_SAUCER;
    const btnS = $("btnFailSaucer");
    if (!canPull) {
      btnS.disabled = true;
      btnS.textContent = "Side Saucer Full";
    } else if (save.saucer > 0) {
      btnS.disabled = false;
      btnS.textContent = "Use Side Saucer (" + save.saucer + " left)";
    } else if (save.coins >= COST_SAUCER) {
      btnS.disabled = false;
      btnS.textContent = "Buy Side Saucer (" + COST_SAUCER + " coins)";
    } else {
      btnS.disabled = true;
      btnS.textContent = "Need " + COST_SAUCER + " coins for Saucer";
    }

    const btnR = $("btnFailRetry");
    if (save.hearts > 0) {
      btnR.disabled = false;
      btnR.textContent = "Retry Level (♥ −1)";
    } else if (save.coins >= COST_HEARTS) {
      btnR.disabled = false;
      btnR.textContent = "Refill 5 Hearts (" + COST_HEARTS + " coins) & Retry";
    } else {
      btnR.disabled = true;
      btnR.textContent = "No Hearts Left (regen 20m)";
    }
    $("modalFail").classList.remove("hidden");
  }

  function doUndo() {
    if (busy || phase !== "playing" || history.length === 0) return;
    if (save.undo <= 0) {
      if (save.coins < COST_UNDO) {
        showToast("Need " + COST_UNDO + " coins for Undo!");
        return;
      }
      save.coins -= COST_UNDO;
      showToast("Bought 1 Undo (−" + COST_UNDO + " coins)");
    } else {
      save.undo -= 1;
    }
    persistSave();

    const last = history.pop();
    const tIdx = tray.findIndex((t) => t.uid === last.uid);
    if (tIdx >= 0) tray.splice(tIdx, 1);

    if (last.source === "board") {
      const tile = board.tiles.find((t) => t.uid === last.uid);
      if (tile) tile.removed = false;
      renderBoard();
    } else {
      saucer.push({ uid: last.uid, type: last.type });
      renderSaucer();
    }
    Sound.undo();
    renderTray();
    updateHud();
    updateMuffin();
  }

  function doSideSaucer(fromFailModal) {
    if (busy) return;
    if (!fromFailModal && phase !== "playing") return;
    if (tray.length === 0) return;
    const room = MAX_SAUCER - saucer.length;
    if (room <= 0) {
      showToast("Side Saucer is full — tap a tile on it first!");
      return;
    }

    if (save.saucer <= 0) {
      if (save.coins < COST_SAUCER) {
        showToast("Need " + COST_SAUCER + " coins for Side Saucer!");
        return;
      }
      save.coins -= COST_SAUCER;
      showToast("Bought Side Saucer (−" + COST_SAUCER + " coins)");
    } else {
      save.saucer -= 1;
    }
    persistSave();

    const pullCount = Math.min(room, tray.length);
    const pulled = tray.splice(0, pullCount);
    const pulledUids = new Set(pulled.map((p) => p.uid));
    pulled.forEach((p) => saucer.push({ uid: p.uid, type: p.type }));
    history = history.filter((h) => !pulledUids.has(h.uid));

    if (fromFailModal) {
      $("modalFail").classList.add("hidden");
      phase = "playing";
    }
    Sound.saucer();
    renderSaucer();
    renderTray();
    updateHud();
    updateMuffin();
  }

  function startLevel(lvl) {
    syncHearts();
    board = generateLevel(lvl);
    tray = [];
    saucer = [];
    history = [];
    busy = false;
    phase = "playing";

    $("modalFail").classList.add("hidden");
    $("modalWin").classList.add("hidden");
    renderBoard();
    renderSaucer();
    renderTray();
    updateHud();
    resetMuffin();
  }

  function refreshSettingsUI() {
    syncHearts();
    $("btnToggleSound").textContent = save.sound ? "On" : "Off";
    $("settingsHeartsText").textContent = save.hearts + " / " + MAX_HEARTS;
    $("inputJumpLevel").value = String(save.level);
    if (save.hearts >= MAX_HEARTS) {
      $("heartRegenNote").textContent = "Full hearts ready to play.";
    } else {
      const remMs = Math.max(0, HEART_REGEN_MS - (Date.now() - save.lastHeartTs));
      const mins = Math.ceil(remMs / 60000);
      $("heartRegenNote").textContent = "Next heart regenerates in ~" + mins + " min.";
    }
    resetArmed = false;
    $("btnResetProgress").textContent = "Reset";
  }

  $("btnUndo").addEventListener("click", doUndo);
  $("btnSaucer").addEventListener("click", () => doSideSaucer(false));

  $("btnFailSaucer").addEventListener("click", () => doSideSaucer(true));
  $("btnFailRetry").addEventListener("click", () => {
    syncHearts();
    if (save.hearts > 0) {
      save.hearts -= 1;
      if (save.hearts === MAX_HEARTS - 1) save.lastHeartTs = Date.now();
      persistSave();
      startLevel(save.level);
    } else if (save.coins >= COST_HEARTS) {
      save.coins -= COST_HEARTS;
      save.hearts = MAX_HEARTS - 1;
      save.lastHeartTs = Date.now();
      persistSave();
      showToast("Hearts refilled!");
      startLevel(save.level);
    }
  });

  $("btnNextLevel").addEventListener("click", () => startLevel(save.level));

  $("btnSettings").addEventListener("click", () => {
    refreshSettingsUI();
    $("modalSettings").classList.remove("hidden");
  });
  $("btnCloseSettings").addEventListener("click", () => $("modalSettings").classList.add("hidden"));
  $("modalSettings").addEventListener("click", (e) => {
    if (e.target === $("modalSettings")) $("modalSettings").classList.add("hidden");
  });

  $("btnToggleSound").addEventListener("click", () => {
    save.sound = !save.sound;
    persistSave();
    refreshSettingsUI();
  });
  $("btnRefillHearts").addEventListener("click", () => {
    save.hearts = MAX_HEARTS;
    save.lastHeartTs = Date.now();
    persistSave();
    refreshSettingsUI();
    updateHud();
    showToast("Hearts refilled to 5!");
  });
  $("btnJumpLevel").addEventListener("click", () => {
    const val = Math.max(1, Math.min(999, parseInt($("inputJumpLevel").value, 10) || 1));
    save.level = val;
    persistSave();
    $("modalSettings").classList.add("hidden");
    startLevel(save.level);
  });
  $("btnResetProgress").addEventListener("click", () => {
    if (!resetArmed) {
      resetArmed = true;
      $("btnResetProgress").textContent = "Tap again";
      return;
    }
    save = defaultSave();
    persistSave();
    $("modalSettings").classList.add("hidden");
    startLevel(save.level);
    showToast("Progress reset");
  });

  window.addEventListener("resize", () => {
    if (board) renderBoard();
  });

  window.TTT = {
    get state() { return { save, board, tray, saucer, history, phase, busy }; },
    startLevel,
    doUndo,
    doSideSaucer,
    get muffin() { const spot = $("avatarSpot"); return spot ? { pose: spot.dataset.pose, mood: spot.dataset.mood, reacting: muffinReacting } : null; }
  };

  const params = new URLSearchParams(window.location.search);
  const qLvl = parseInt(params.get("level"), 10);
  if (qLvl >= 1 && qLvl <= 999) {
    save.level = qLvl;
  }

  startLevel(save.level);
})(typeof window !== "undefined" ? window : globalThis);
