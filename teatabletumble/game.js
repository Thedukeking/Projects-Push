/* Ink & Muffin: Tile Tidy — Playable v1 + Deterministic 100% Solvable Procedural Generator */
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

  const SLOT_CENTERS_PCT = [9.5, 23.0, 36.5, 50.0, 63.5, 77.0, 90.5];
  const MAX_TRAY = 7;
  const MAX_SAUCER = 3;
  const MAX_HEARTS = 5;
  const HEART_REGEN_MS = 20 * 60 * 1000;
  const COST_UNDO = 20;
  const COST_SAUCER = 30;
  const COST_HEARTS = 40;
  const REWARD_CLEAR = 25;
  const STORAGE_KEY = "ttt_v1_save";
  const REWARD_BOOKCASE_COMPLETE = 100;
  const SHOP = {
    companions: [
      { id: "muffin", name: "Muffin", price: 0, desc: "Warm, bouncy, and always rooting for you." },
      { id: "ink", name: "Ink", price: 150, desc: "Quietly impressed. Mostly here for the cosy naps." }
    ],
    backdrops: [
      { id: "quilt", name: "Pastel Quilt", price: 0, file: "bg-quilt.webp", desc: "Soft stitched patchwork in cream, peach, buttercup and sage." },
      { id: "meadow", name: "Meadow", price: 120, file: "bg-meadow.webp", desc: "A crisp, sunlit meadow of daisies and clover." },
      { id: "storybook", name: "Storybook Paper", price: 150, file: "bg-storybook.webp", desc: "Soft sunlit paper with faint corner flourishes." }
    ],
    frames: [
      { id: "cream", name: "Classic Cream", price: 0, desc: "The warm honey-biscuit rim." },
      { id: "gold", name: "Stitched Gold", price: 60, desc: "A warm golden stitched double rim." },
      { id: "wildflower", name: "Wildflower Rim", price: 90, desc: "Soft sage and cream with tiny pastel dots." },
      { id: "starlight", name: "Starlight Rim", price: 120, desc: "Honey-gold with little starry flecks." }
    ]
  };

  // Tile Sets: purely cosmetic. Internal tile type keys never change, so levels, saves and verify-levels stay identical;
  // only the icon drawn for each key depends on the equipped set.
  // Bookshop art is mapped so the types that show up in Levels 1-2 get the strongest, most colour-distinct icons:
  // Level 1 uses clover, lavender, croissant, lemontart, daisy; Level 2 adds teapot, teacup, muffin, honeypot, mushroom.
  const TILE_SETS = [
    { id: "bookshop", name: "Cosy Bookshop", price: 0, dir: "./assets/tiles-bookshop/",
      desc: "Inkwells, books, globes and cosy study treasures.",
      // Files are named by internal type key. Art per key: lavender=books, clover=globe, croissant=inkwell, lemontart=lamp,
      // daisy=letter, teapot=typewriter, muffin=candle, teacup=watch, strawberry=glasses, honeypot=magnifier,
      // mushroom=hourglass, jamjar=key.
      preview: ["lavender", "clover", "croissant", "daisy"] },
    { id: "teabakery", name: "Tea & Bakery", price: 150, dir: "./assets/tile-",
      desc: "The original tea-time treats: muffins, teacups, berries and bakes.",
      preview: ["muffin", "teacup", "strawberry", "honeypot"] }
  ];
  function tileSetById(id) { return TILE_SETS.find((t) => t.id === id) || TILE_SETS[0]; }
  function tileSetIconSrc(setId, type) {
    const set = tileSetById(setId);
    return set.dir + type + ".png";
  }
  function tileIconSrc(type) { return tileSetIconSrc(save.tileSet, type); }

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
  function computeCovered(tiles, flipMoveCount) {
    for (let i = 0; i < tiles.length; i++) {
      const a = tiles[i];
      if (a.removed) {
        a.covered = false;
        a.physCovered = false;
        if (a.mystery) a.faceDown = false;
        if (a.flip) a.flipClosed = false;
        continue;
      }
      if (a.side) {
        // Side Stack: strict top-down order; covered while any tile above it in the same stack remains.
        const blk = tiles.some((b) => !b.removed && b.side === a.side && b.stackPos > a.stackPos);
        a.physCovered = blk;
        a.covered = blk;
        continue;
      }
      let blocked = false;
      for (let j = 0; j < tiles.length; j++) {
        const b = tiles[j];
        if (!b.removed && !b.side && b.layer > a.layer && Math.abs(b.gx - a.gx) < 2 && Math.abs(b.gy - a.gy) < 2) {
          blocked = true;
          break;
        }
      }
      a.physCovered = blocked;
      a.covered = blocked;
      // Face-Down Mystery Tile: stays face-down while covered, flips face-up the moment it becomes free.
      if (a.mystery) a.faceDown = blocked;
    }
    // Step 3: Ribbon-Tied Pairs stay locked/dimmed together if either partner is physically covered.
    for (let i = 0; i < tiles.length; i++) {
      const a = tiles[i];
      if (a.removed || !a.ribbonId || a.ribbonSide !== "L") continue;
      const p = tiles.find((x) => x.uid === a.ribbonPartner);
      if (p && !p.removed) {
        const locked = Boolean(a.physCovered || p.physCovered);
        a.covered = locked;
        p.covered = locked;
      }
    }
    // Step 3: Flip Tiles alternate open/closed on every valid board move.
    if (typeof flipMoveCount === "number") {
      for (let i = 0; i < tiles.length; i++) {
        const a = tiles[i];
        if (!a.removed && a.flip) {
          a.flipClosed = ((flipMoveCount + (a.flipPhase || 0)) % 2) === 1;
        }
      }
    }
  }

  function applyFlipAntiSoftlock(tiles, flipMoveCount) {
    let rem = 0, tappable = 0;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t.removed) continue;
      rem++;
      if (!t.covered && !(t.flip && t.flipClosed)) tappable++;
    }
    if (rem > 0 && tappable === 0) {
      const nextCount = flipMoveCount + 1;
      for (let i = 0; i < tiles.length; i++) {
        const t = tiles[i];
        if (!t.removed && t.flip) t.flipClosed = ((nextCount + (t.flipPhase || 0)) % 2) === 1;
      }
      return nextCount;
    }
    return flipMoveCount;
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
    const sim = slots.map((s, i) => ({ idx: i, gx: s.gx, gy: s.gy, layer: s.layer, removed: false, type: null, side: s.side || null, stackPos: s.side ? s.stackPos : 0 }));
    const n = sim.length;
    const coveredNow = (s) => s.side
      ? sim.some((b) => !b.removed && b.side === s.side && b.stackPos > s.stackPos)
      : sim.some((b) => !b.side && !b.removed && b.layer > s.layer && Math.abs(b.gx - s.gx) < 2 && Math.abs(b.gy - s.gy) < 2);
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

  // ---------- Constructive difficulty-v2/Step 3 assignment (Ribbon-Tied Pairs + Flip Tiles) ----------
  function assignV3(slots, spec, rng, toyCfg) {
    const sim = slots.map((s, i) => ({
      idx: i, gx: s.gx, gy: s.gy, layer: s.layer, removed: false, type: null,
      side: s.side || null, stackPos: s.side ? s.stackPos : 0,
      ribbonId: null, ribbonPartner: null, ribbonSide: null,
      flip: false, flipPhase: 0
    }));
    const n = sim.length;
    const physCov = (s) => s.side
      ? sim.some((b) => !b.removed && b.side === s.side && b.stackPos > s.stackPos)
      : sim.some((b) => !b.side && !b.removed && b.layer > s.layer && Math.abs(b.gx - s.gx) < 2 && Math.abs(b.gy - s.gy) < 2);

    // 1. Place Ribbon-Tied Pairs on horizontally adjacent same-layer main-pile slots
    if (toyCfg && toyCfg.ribbon) {
      const pairCands = [];
      for (let i = 0; i < n; i++) {
        const a = sim[i];
        if (a.side) continue;
        for (let j = 0; j < n; j++) {
          const b = sim[j];
          if (b.side || b.layer !== a.layer || b.gy !== a.gy || b.gx !== a.gx + 2) continue;
          pairCands.push([i, j]);
        }
      }
      shuffle(pairCands, rng);
      const wantPairs = toyCfg.ribbonPairs || 3;
      const used = new Set();
      let pid = 1;
      // Prefer at least 1 pair initially uncovered so ribbons are immediately visible & playable
      const sortedCands = pairCands.slice().sort((p1, p2) => {
        const u1 = (!physCov(sim[p1[0]]) && !physCov(sim[p1[1]])) ? 0 : 1;
        const u2 = (!physCov(sim[p2[0]]) && !physCov(sim[p2[1]])) ? 0 : 1;
        return u1 - u2;
      });
      for (const [i, j] of sortedCands) {
        if (pid > wantPairs) break;
        if (used.has(i) || used.has(j)) continue;
        used.add(i); used.add(j);
        sim[i].ribbonId = pid; sim[i].ribbonPartner = j; sim[i].ribbonSide = "L";
        sim[j].ribbonId = pid; sim[j].ribbonPartner = i; sim[j].ribbonSide = "R";
        pid++;
      }
    }

    // 2. Place Flip Tiles on non-side, non-ribbon main-pile slots (staggered phases 0 & 1)
    if (toyCfg && toyCfg.flip) {
      const elig = sim.filter((s) => !s.side && !s.ribbonId);
      const topElig = elig.filter((s) => !physCov(s));
      const covElig = elig.filter((s) => physCov(s));
      shuffle(topElig, rng);
      shuffle(covElig, rng);
      // Leave enough covered non-flip slots if mystery is also active
      const maxCovFlip = toyCfg.mystery ? Math.max(2, Math.floor(covElig.length * 0.45)) : covElig.length;
      const poolFlip = [];
      // Put at least 2-4 initially uncovered tiles as flip tiles so open & closed are both visible on move 0
      const topWant = Math.min(topElig.length, Math.max(2, Math.min(4, Math.floor((toyCfg.flipCount || 8) / 2))));
      for (let i = 0; i < topWant; i++) poolFlip.push(topElig[i]);
      const remWant = Math.max(0, (toyCfg.flipCount || 8) - poolFlip.length);
      for (let i = 0; i < Math.min(remWant, maxCovFlip); i++) poolFlip.push(covElig[i]);
      // If still short, take more from topElig
      for (let i = topWant; i < topElig.length && poolFlip.length < (toyCfg.flipCount || 8); i++) poolFlip.push(topElig[i]);
      poolFlip.forEach((s, idx) => {
        s.flip = true;
        s.flipPhase = idx % 2; // staggered: half open on even moves, half open on odd moves
      });
    }

    // Types for this level
    const pool = ALL_TYPES.map((t) => t.id);
    shuffle(pool, rng);
    const active = pool.slice(0, spec.types);
    const tripleTypes = [];
    for (let i = 0; i < n / 3; i++) tripleTypes.push(active[i % active.length]);
    shuffle(tripleTypes, rng);

    // 3. Random legal reverse peel respecting Stacked Columns, Ribbon-Tied Pairs, and Flip Tile parity + anti-softlock
    const moves = [];
    let flipMoveCount = 0;
    let peeled = 0;
    while (peeled < n) {
      const getLegal = (mc) => {
        const list = [];
        for (let i = 0; i < n; i++) {
          const s = sim[i];
          if (s.removed) continue;
          if (s.ribbonId) {
            if (s.ribbonSide !== "L") continue;
            const p = sim[s.ribbonPartner];
            if (!p || p.removed) continue;
            if (!physCov(s) && !physCov(p)) list.push([s, p]);
          } else {
            if (physCov(s)) continue;
            if (s.flip && ((mc + s.flipPhase) % 2 === 1)) continue;
            list.push([s]);
          }
        }
        return list;
      };
      let legal = getLegal(flipMoveCount);
      if (!legal.length) {
        // Anti-softlock safeguard: every uncovered tile is a closed Flip Tile -> flip them open
        flipMoveCount += 1;
        legal = getLegal(flipMoveCount);
        if (!legal.length) return null;
      }
      const mv = legal[Math.floor(rng() * legal.length)];
      for (const s of mv) { s.removed = true; peeled++; }
      moves.push(mv);
      flipMoveCount += 1;
    }

    sim.forEach((s) => { s.removed = false; });

    // 4. Assign types along the guaranteed-legal move sequence
    const placed = {};
    const open = [];
    const unstarted = tripleTypes.slice();
    let tray = [];
    let peak = 0;
    const prog = (t) => (placed[t] || 0) % 3;
    const rnd = (arr) => arr[Math.floor(rng() * arr.length)];
    const target = spec.target;
    const spread = spec.spread;

    function pickType(mustReduce) {
      const singles = open.filter((t) => prog(t) === 1);
      const pairs = open.filter((t) => prog(t) === 2);
      const tl = tray.length;
      let choice = null;
      const maxOpen = Math.max(2, target);
      const peakCap = spec.maxPeak || 6;
      if (tl >= peakCap - 1) {
        if (pairs.length) choice = rnd(pairs);
        else return null;
      } else if (mustReduce && tl >= peakCap - 2 && pairs.length) {
        choice = rnd(pairs);
      } else if (pairs.length && spec.role === "breather" && rng() < 0.85) {
        choice = rnd(pairs);
      } else if (pairs.length && tl >= 3 && rng() < (1 - spread) * 0.6) {
        choice = rnd(pairs);
      }
      if (!choice) {
        const canStart = unstarted.some((t) => !open.includes(t));
        const mustPair = tl >= peakCap - 2 && !pairs.length;
        const startNew = canStart && !mustPair && (open.length < 2 || (open.length < (spec.role === "breather" ? 2 : maxOpen) && (tl < peakCap - 1) && rng() < 0.45 + 0.5 * spread));
        if (startNew) { const ui = unstarted.findIndex((t) => !open.includes(t)); choice = unstarted.splice(ui, 1)[0]; open.push(choice); }
        else if (singles.length && (mustPair || rng() < spread)) choice = rnd(singles);
        else if (pairs.length) choice = rnd(pairs);
        else if (singles.length) choice = rnd(singles);
        else if (canStart) { const ui = unstarted.findIndex((t) => !open.includes(t)); choice = unstarted.splice(ui, 1)[0]; open.push(choice); }
      }
      if (!choice) return null;
      const before = tray.filter((x) => x === choice).length;
      if (tl + 1 >= MAX_TRAY && before !== 2) return null;
      if (tl + 1 > peakCap) return null;
      return choice;
    }

    function commitTile(s, choice) {
      s.type = choice;
      s.removed = true;
      placed[choice] = (placed[choice] || 0) + 1;
      if (placed[choice] % 3 === 0) { const ix = open.indexOf(choice); if (ix >= 0) open.splice(ix, 1); }
      tray.push(choice);
      peak = Math.max(peak, tray.length);
      const cc = {};
      tray.forEach((x) => { cc[x] = (cc[x] || 0) + 1; });
      for (const k in cc) if (cc[k] >= 3) tray = tray.filter((x) => x !== k);
      return tray.length < MAX_TRAY;
    }

    for (let mIdx = 0; mIdx < moves.length; mIdx++) {
      const mv = moves[mIdx];
      const nextIsRibbon = mIdx + 1 < moves.length && moves[mIdx + 1].length === 2;
      if (mv.length === 1) {
        const choice = pickType(nextIsRibbon);
        if (!choice) return null;
        if (!commitTile(mv[0], choice)) return null;
      } else {
        // Atomic 2-tile Ribbon Pair move: both tiles enter tray in sequence
        const c1 = pickType(true);
        if (!c1) return null;
        if (!commitTile(mv[0], c1)) return null;
        const c2 = pickType(nextIsRibbon);
        if (!c2) return null;
        if (!commitTile(mv[1], c2)) return null;
      }
    }

    if (sim.some((s) => !s.type) || tray.length) return null;
    const witness = moves.map((mv) => mv.length === 2 ? [mv[0].idx, mv[1].idx] : mv[0].idx);
    return { sim, witnessPeak: peak, witness };
  }

  function diversifyScore(sim) {
    // Share of distinct types among tiles uncovered at the start (higher = more mixed opening).
    const free = sim.filter((s) => !sim.some((b) => b.layer > s.layer && Math.abs(b.gx - s.gx) < 2 && Math.abs(b.gy - s.gy) < 2));
    if (!free.length) return 0;
    return new Set(free.map((s) => s.type)).size / free.length;
  }

  // Fast match-taking playout (same policy as the v1 solvability check). Used only to pick the level 5 challenge board.
  function greedyWins(raw) {
    const tiles = raw.map((t, i) => ({ i, gx: t.gx, gy: t.gy, layer: t.layer, type: t.type, removed: false, side: t.side || null, stackPos: t.stackPos || 0 }));
    const n = tiles.length;
    const covered = (t) => t.side
      ? tiles.some((b) => !b.removed && b.side === t.side && b.stackPos > t.stackPos)
      : tiles.some((b) => !b.side && !b.removed && b.layer > t.layer && Math.abs(b.gx - t.gx) < 2 && Math.abs(b.gy - t.gy) < 2);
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

  // ---------- Step 2 + Step 3 board toys (max 2 toys per board) ----------
  // Toy combination recipe table. Each entry says which toys a level uses.
  const TOY_COMBOS = {
    classic:        { id: "classic",        stacks: 0, mystery: false, ribbon: false, flip: false },
    stack1:         { id: "stack1",         stacks: 1, mystery: false, ribbon: false, flip: false },
    stack2:         { id: "stack2",         stacks: 2, mystery: false, ribbon: false, flip: false },
    mystery:        { id: "mystery",        stacks: 0, mystery: true,  ribbon: false, flip: false },
    ribbon:         { id: "ribbon",         stacks: 0, mystery: false, ribbon: true,  flip: false },
    flip:           { id: "flip",           stacks: 0, mystery: false, ribbon: false, flip: true  },
    stack1_mystery: { id: "stack1_mystery", stacks: 1, mystery: true,  ribbon: false, flip: false },
    stack2_mystery: { id: "stack2_mystery", stacks: 2, mystery: true,  ribbon: false, flip: false },
    stack1_ribbon:  { id: "stack1_ribbon",  stacks: 1, mystery: false, ribbon: true,  flip: false },
    stack2_ribbon:  { id: "stack2_ribbon",  stacks: 2, mystery: false, ribbon: true,  flip: false },
    stack1_flip:    { id: "stack1_flip",    stacks: 1, mystery: false, ribbon: false, flip: true  },
    stack2_flip:    { id: "stack2_flip",    stacks: 2, mystery: false, ribbon: false, flip: true  },
    mystery_ribbon: { id: "mystery_ribbon", stacks: 0, mystery: true,  ribbon: true,  flip: false },
    mystery_flip:   { id: "mystery_flip",   stacks: 0, mystery: true,  ribbon: false, flip: true  },
    ribbon_flip:    { id: "ribbon_flip",    stacks: 0, mystery: false, ribbon: true,  flip: true  }
  };
  // Step 2 rotations (kept untouched for Levels 13-17 parity).
  const NORMAL_ROTATION = ["stack1", "mystery", "stack1_mystery", "classic", "stack2", "stack1_mystery", "mystery", "stack2_mystery"];
  const BREATHER_ROTATION = ["classic", "mystery", "stack1", "classic", "stack1_mystery", "mystery"];

  // Step 3 rotations (Levels 25-200): classic, single-toy, and 2-toy combos across all 4 toys (never >2 toys).
  const NORMAL_ROTATION_S3 = [
    "stack1_flip", "mystery_ribbon", "stack1_flip", "ribbon_flip",
    "mystery_ribbon", "stack2_flip", "classic", "stack2_ribbon",
    "mystery_flip", "ribbon", "stack1_ribbon", "flip",
    "stack1_mystery", "ribbon_flip", "mystery", "stack2_mystery"
  ];
  const CHALLENGE_ROTATION_S3 = [
    "stack2_flip", "mystery_flip", "ribbon_flip", "stack2_ribbon",
    "stack2_mystery", "stack1_flip", "mystery_ribbon", "stack1_ribbon"
  ];
  const BREATHER_ROTATION_S3 = [
    "classic", "ribbon", "flip", "mystery", "stack1", "classic", "ribbon", "flip"
  ];

  function toyCombo(level) {
    if (level <= 6) return TOY_COMBOS.classic;
    if (level === 7 || level === 8) return TOY_COMBOS.stack1;      // Side Stack intro (Level 7) + practice
    if (level >= 9 && level <= 11) return TOY_COMBOS.stack2;       // 2 Side Stacks intro (Level 9)
    if (level === 12) return TOY_COMBOS.mystery;                   // Mystery Tile intro, no stacks
    if (level <= 17) {
      const role = levelRole(level);
      if (role === "challenge") return TOY_COMBOS.stack2_mystery;
      if (role === "breather") return TOY_COMBOS[BREATHER_ROTATION[Math.floor(level / 5) % BREATHER_ROTATION.length]];
      return TOY_COMBOS[NORMAL_ROTATION[(level - 13) % NORMAL_ROTATION.length]];
    }
    if (level === 18) return TOY_COMBOS.ribbon;                    // Step 3: Ribbon-Tied Pairs intro
    if (level <= 23) {
      const seq19_23 = ["stack1_ribbon", "mystery_ribbon", "classic", "ribbon", "stack2_ribbon"];
      return TOY_COMBOS[seq19_23[level - 19]];
    }
    if (level === 24) return TOY_COMBOS.flip;                      // Step 3: Flip Tiles intro
    const role = levelRole(level);
    if (role === "challenge") return TOY_COMBOS[CHALLENGE_ROTATION_S3[Math.floor((level - 25) / 5) % CHALLENGE_ROTATION_S3.length]];
    if (role === "breather") return TOY_COMBOS[BREATHER_ROTATION_S3[Math.floor((level - 26) / 5) % BREATHER_ROTATION_S3.length]];
    return TOY_COMBOS[NORMAL_ROTATION_S3[(level - 25) % NORMAL_ROTATION_S3.length]];
  }

  function ribbonPairTarget(level) {
    if (level === 18) return 3;
    const role = levelRole(level);
    if (role === "breather") return 3;
    if (role === "challenge") return level >= 40 ? 6 : 5;
    return level >= 35 ? 5 : 4;
  }

  function flipTileTarget(level, mainCount) {
    if (level === 24) return 8;
    const role = levelRole(level);
    let frac = role === "challenge" ? 0.24 : (role === "breather" ? 0.16 : 0.20);
    return Math.max(6, Math.min(16, Math.round(mainCount * frac)));
  }

  function stackSize(level) {
    if (level === 7) return 4;
    if (level === 8) return 5;
    let size = 4 + Math.min(3, Math.floor((level - 9) / 30));
    if (levelRole(level) === "breather" && size > 4) size -= 1;
    return size;
  }

  // Column footprint in nominal mobile pixels (tile 64x70, half steps 32 / 36.5, layer lift 3).
  const COL_STEP = 6;
  function columnHitsSlot(st, sl) {
    const cgx = st.side === "L" ? 0 : 8;
    const cl = cgx * 32, cr = cl + 64;
    const cTop = 8 * 36.5 - (st.size - 1) * COL_STEP, cBot = 8 * 36.5 + 70;
    const l = sl.gx * 32, t = sl.gy * 36.5 - sl.layer * 3;
    const m = 3;
    return l < cr - m && cl < l + 64 - m && t < cBot - m && cTop < t + 70 - m;
  }

  function sideStackPlan(level) {
    const combo = toyCombo(level);
    if (!combo.stacks) return [];
    const size = stackSize(level);
    if (combo.stacks === 1) return [{ side: "L", size }];
    return [{ side: "L", size }, { side: "R", size }];
  }

  function mysteryTarget(level, coveredCount) {
    if (level < 12 || !toyCombo(level).mystery) return 0;
    if (level === 12) return Math.min(5, coveredCount);
    const role = levelRole(level);
    let frac = 0.15 + 0.1 * Math.min(1, (level - 13) / 60);
    if (role === "challenge") frac += 0.05;
    if (role === "breather") frac -= 0.04;
    frac = Math.max(0.12, Math.min(0.3, frac));
    let want = Math.round(coveredCount * frac);
    if (level <= 14) want = Math.max(want, 5);
    return Math.min(want, coveredCount);
  }

  function markMystery(tiles, level) {
    tiles.forEach((t) => { t.mystery = false; t.faceDown = false; });
    if (level < 12) return 0;
    // Only covered tiles in the main pile (never free top-layer tiles, never Side Stack, Ribbon, or Flip tiles).
    const pool = tiles.filter((t) => !t.side && !t.ribbonId && !t.flip && t.covered);
    const want = mysteryTarget(level, pool.length);
    const rng = mulberry32(((level * 2246822519) ^ 0x5bd1e995) >>> 0);
    shuffle(pool, rng);
    pool.slice(0, want).forEach((t) => { t.mystery = true; t.faceDown = true; });
    return want;
  }

  function generateLevel(level) {
    const spec = levelSpec(level);
    const stacks = sideStackPlan(level);
    const combo = toyCombo(level);
    const sideTotal = stacks.reduce((a, s) => a + s.size, 0);
    const mainCount = spec.count - sideTotal;
    const isStep3Toy = Boolean(combo.ribbon || combo.flip);
    const effSpec = (level === 18 || level === 24)
      ? Object.assign({}, spec, { target: 4, maxPeak: 4, spread: 0.35 })
      : spec;
    const toyCfg = isStep3Toy ? {
      ribbon: combo.ribbon,
      flip: combo.flip,
      mystery: combo.mystery,
      ribbonPairs: combo.ribbon ? ribbonPairTarget(level) : 0,
      flipCount: combo.flip ? flipTileTarget(level, mainCount) : 0
    } : null;
    const maxSalts = isStep3Toy ? 24 : 10;
    const cands = [];
    for (let salt = 0; salt < maxSalts; salt++) {
      const rng = mulberry32(((level * 2654435761) ^ (salt * 1597334677) ^ 0x27d4eb2f) >>> 0);
      let slots = buildShapeSlots(effSpec.shape, mainCount, effSpec.layers, rng);
      if (stacks.length) {
        // Step 2 v3: stacked columns sit inside the pile at its bottom-left / bottom-right grid corners and fan upward.
        // Keep main-pile slots that would touch a column out, and refill from the shape's other slots.
        const hits = (sl) => stacks.some((st) => columnHitsSlot(st, sl));
        if (slots.some(hits)) {
          const all = buildShapeSlots(effSpec.shape, 200, effSpec.layers, mulberry32(((level * 2654435761) ^ (salt * 1597334677) ^ 0x27d4eb2f) >>> 0));
          const kept = slots.filter((sl) => !hits(sl));
          for (const sl of all) {
            if (kept.length >= mainCount) break;
            if (hits(sl) || kept.some((k) => k.gx === sl.gx && k.gy === sl.gy && k.layer === sl.layer)) continue;
            if (kept.some((k) => k.layer === sl.layer && Math.abs(k.gx - sl.gx) < 2 && Math.abs(k.gy - sl.gy) < 2)) continue;
            kept.push(sl);
          }
          slots = kept;
        }
      }
      stacks.forEach((st) => {
        for (let p = 0; p < st.size; p++) slots.push({ gx: st.side === "L" ? 0 : 8, gy: 8, layer: p, side: st.side, stackPos: p });
      });
      const a = isStep3Toy ? assignV3(slots, effSpec, rng, toyCfg) : assignV2(slots, effSpec, rng);
      if (!a) continue;
      const tiles = a.sim.map((s, i) => {
        const t = { uid: i, gx: s.gx, gy: s.gy, layer: s.layer, type: s.type, removed: false, covered: false };
        if (s.side) { t.side = s.side; t.stackPos = s.stackPos; }
        if (s.ribbonId) { t.ribbonId = s.ribbonId; t.ribbonPartner = s.ribbonPartner; t.ribbonSide = s.ribbonSide; }
        if (s.flip) { t.flip = true; t.flipPhase = s.flipPhase; t.flipClosed = s.flipPhase === 1; }
        return t;
      });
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
      } else if (level === 7) {
        // Step 2: Level 7 introduces Side Stacks; pick a less mixed opening that a match-taking player can clear,
        // so the intro stays approachable (careful peak ~4).
        const easy = cands.filter((c) => Math.abs(c.diversity - 0.6) < 0.01 && greedyWins(c.tiles));
        const pool = easy.length ? easy : cands;
        pool.sort((x, y) => (Math.abs(x.diversity - 0.6) - Math.abs(y.diversity - 0.6)) || (cost(x) - cost(y)) || (y.salt - x.salt));
        chosen = pool[0];
      } else if (level === 12) {
        // Step 2 v2: Level 12 introduces Mystery Tiles on a mystery-only board; pick a mid-mixed opening so the intro stays gentle (careful peak ~4).
        cands.sort((x, y) => (Math.abs(x.diversity - 0.67) - Math.abs(y.diversity - 0.67)) || (cost(x) - cost(y)) || (y.salt - x.salt));
        chosen = cands[0];
      } else if (level === 18 || level === 24) {
        // Step 3 gentle intros: prefer careful peak <= 4 and a balanced opening.
        const gentle = cands.filter((c) => c.witnessPeak <= 4);
        const pool = gentle.length ? gentle : cands;
        pool.sort((x, y) => (x.witnessPeak - y.witnessPeak) || (Math.abs(x.diversity - 0.65) - Math.abs(y.diversity - 0.65)) || (x.salt - y.salt));
        chosen = pool[0];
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
      let flipMoveCount = 0;
      computeCovered(chosen.tiles, flipMoveCount);
      if (combo.flip) flipMoveCount = applyFlipAntiSoftlock(chosen.tiles, flipMoveCount);
      markMystery(chosen.tiles, level);
      const out = { level, shape: spec.shape, combo: combo.id, sideStacks: stacks, typeCount: spec.types, layerCount: spec.layers, role: spec.role, tiles: chosen.tiles, witnessPeak: chosen.witnessPeak, witness: chosen.witness };
      if (combo.flip) out.flipMoveCount = flipMoveCount;
      return out;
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
    module.exports = { toyCombo, TOY_COMBOS, ALL_TYPES, SHAPES, generateLevel, computeCovered, applyFlipAntiSoftlock, levelSpec, levelRole, beamSolve };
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

  const BOOKSHELF_SLOTS = [
  {
    "shelf": 1,
    "kind": "book",
    "sprite": "spine-1",
    "cost": 1,
    "l": 8.75,
    "t": 9.052,
    "w": 6.469,
    "h": 25.46,
    "title": "Pride & Pastries",
    "author": "Jane Scone",
    "blurb": "A truth universally acknowledged: a fresh scone is best with jam first."
  },
  {
    "shelf": 1,
    "kind": "book",
    "sprite": "spine-2",
    "cost": 1,
    "l": 15.844,
    "t": 10.325,
    "w": 5.63,
    "h": 24.187,
    "title": "The Wind in the Willows",
    "author": "Kenneth Grahame",
    "blurb": "Messing about in boats, with a picnic basket and a warm scarf."
  },
  {
    "shelf": 1,
    "kind": "book",
    "sprite": "spine-3",
    "cost": 2,
    "l": 22.098,
    "t": 11.598,
    "w": 5.316,
    "h": 22.914,
    "title": "The Hound of the Biscuitvilles",
    "author": "Pawthur Conan Doyle",
    "blurb": "A mysterious midnight crunch leads two sleuths to the biscuit tin."
  },
  {
    "shelf": 1,
    "kind": "book",
    "sprite": "spine-5",
    "cost": 2,
    "l": 28.039,
    "t": 9.816,
    "w": 5.474,
    "h": 24.696,
    "title": "The Secret Garden",
    "author": "Frances Hodgson Burnett",
    "blurb": "A hidden garden wakes up, one rosebud at a time."
  },
  {
    "shelf": 1,
    "kind": "book",
    "sprite": "spine-6",
    "cost": 3,
    "l": 34.139,
    "t": 12.107,
    "w": 4.967,
    "h": 22.405,
    "title": "A Tale of Two Teacups",
    "author": "Charles Whiskers",
    "blurb": "It was the best of teas, it was the cosiest of teas."
  },
  {
    "shelf": 1,
    "kind": "book",
    "sprite": "spine-4",
    "cost": 3,
    "l": 39.73,
    "t": 9.562,
    "w": 5.696,
    "h": 24.95,
    "title": "Little Women",
    "author": "Louisa May Alcott",
    "blurb": "Four sisters, a crackling fire, and a plate of gingerbread."
  },
  {
    "shelf": 1,
    "kind": "lean",
    "sprite": "lean-1",
    "cost": 4,
    "l": 41.739,
    "t": 11.19,
    "w": 10.812,
    "h": 23.322,
    "title": "20,000 Naps Under the Sofa",
    "author": "Jules Purrne",
    "blurb": "A daring expedition into the dust-bunny depths beneath the settee."
  },
  {
    "shelf": 1,
    "kind": "trinket",
    "sprite": "trinket-fern",
    "cost": 5,
    "l": 70.062,
    "t": 16.407,
    "w": 19.0,
    "h": 18.105,
    "title": "Potted Fern",
    "author": "Muffin's Garden",
    "blurb": "A little fern that loves a sunny shelf and a drop of water."
  },
  {
    "shelf": 2,
    "kind": "book",
    "sprite": "spine-8",
    "cost": 2,
    "l": 58.542,
    "t": 43.281,
    "w": 5.231,
    "h": 22.914,
    "title": "Anne of Green Gables",
    "author": "L. M. Montgomery",
    "blurb": "A red-haired dreamer finds a home among the blossoms."
  },
  {
    "shelf": 2,
    "kind": "book",
    "sprite": "spine-4",
    "cost": 3,
    "l": 64.398,
    "t": 40.99,
    "w": 5.754,
    "h": 25.205,
    "title": "Sense & Shortbread",
    "author": "Jane Scone",
    "blurb": "Good sense, good manners, and very good shortbread."
  },
  {
    "shelf": 2,
    "kind": "book",
    "sprite": "spine-2",
    "cost": 4,
    "l": 70.778,
    "t": 42.008,
    "w": 5.63,
    "h": 24.187,
    "title": "Alice's Adventures in Wonderland",
    "author": "Lewis Carroll",
    "blurb": "Down the rabbit hole to a very peculiar tea party."
  },
  {
    "shelf": 2,
    "kind": "book",
    "sprite": "spine-1",
    "cost": 5,
    "l": 77.033,
    "t": 40.736,
    "w": 6.469,
    "h": 25.46,
    "title": "Treasure Island",
    "author": "Robert Louis Stevenson",
    "blurb": "Yo-ho-ho, and a bottle of ginger beer."
  },
  {
    "shelf": 2,
    "kind": "book",
    "sprite": "spine-5",
    "cost": 5,
    "l": 84.126,
    "t": 42.518,
    "w": 5.249,
    "h": 23.678,
    "title": "The Great Catsby",
    "author": "F. Scott Fitzfurrald",
    "blurb": "Glittering parties, fairy lights, and one very mysterious cat."
  },
  {
    "shelf": 2,
    "kind": "stack",
    "sprite": "stack-flat",
    "cost": 5,
    "l": 9.062,
    "t": 52.587,
    "w": 27.5,
    "h": 13.609,
    "title": "A Stack of Stories",
    "author": "The Bookshop Shelf",
    "blurb": "Three favourite tales resting flat, waiting for a quiet afternoon."
  },
  {
    "shelf": 2,
    "kind": "trinket",
    "sprite": "trinket-candle",
    "cost": 7,
    "l": 18.135,
    "t": 40.281,
    "w": 11.23,
    "h": 13.013,
    "title": "Beeswax Candle",
    "author": "The Bookshop Shelf",
    "blurb": "A soft golden glow for reading long after sunset."
  },
  {
    "shelf": 3,
    "kind": "book",
    "sprite": "spine-3",
    "cost": 3,
    "l": 8.75,
    "t": 70.636,
    "w": 5.434,
    "h": 23.423,
    "title": "Jane Eyre",
    "author": "Charlotte Brontë",
    "blurb": "A quiet governess with a brave and honest heart."
  },
  {
    "shelf": 3,
    "kind": "book",
    "sprite": "spine-6",
    "cost": 4,
    "l": 14.809,
    "t": 71.4,
    "w": 5.023,
    "h": 22.659,
    "title": "Muffin's Guide to Afternoon Naps",
    "author": "M. Golden",
    "blurb": "Chapter one: find a sunbeam. Chapter two: curl up."
  },
  {
    "shelf": 3,
    "kind": "book",
    "sprite": "spine-8",
    "cost": 5,
    "l": 20.457,
    "t": 72.164,
    "w": 4.999,
    "h": 21.895,
    "title": "Wuthering Teapots",
    "author": "Emily Crumb",
    "blurb": "Wild winds, lonely moors, and a kettle that never stops whistling."
  },
  {
    "shelf": 3,
    "kind": "book",
    "sprite": "spine-1",
    "cost": 5,
    "l": 26.08,
    "t": 68.6,
    "w": 6.469,
    "h": 25.46,
    "title": "The Adventures of Sherlock Paws",
    "author": "Pawthur Conan Doyle",
    "blurb": "Elementary, my dear Muffin — the missing muffin crumbs!"
  },
  {
    "shelf": 3,
    "kind": "book",
    "sprite": "spine-4",
    "cost": 5,
    "l": 33.174,
    "t": 69.364,
    "w": 5.638,
    "h": 24.696,
    "title": "Around the Shop in 80 Naps",
    "author": "Jules Purrne",
    "blurb": "A whiskered wanderer circles the bookshop, snoozing all the way."
  },
  {
    "shelf": 3,
    "kind": "lean",
    "sprite": "lean-3",
    "cost": 5,
    "l": 35.225,
    "t": 70.486,
    "w": 11.382,
    "h": 23.573,
    "title": "Ink's Midnight Almanac",
    "author": "I. Blackcat",
    "blurb": "Star charts, moon phases, and notes on the best midnight windowsills."
  },
  {
    "shelf": 3,
    "kind": "trinket",
    "sprite": "trinket-snowglobe",
    "cost": 7,
    "l": 76.469,
    "t": 79.349,
    "w": 12.594,
    "h": 14.71,
    "title": "Sleepy Cat Snowglobe",
    "author": "I. Blackcat",
    "blurb": "Give it a gentle shake and snow drifts over a dreaming kitten."
  }
];

  function defaultSave() {
    return {
      level: 1,
      coins: 50,
      hearts: MAX_HEARTS,
      lastHeartTs: Date.now(),
      undo: 3,
      saucer: 2,
      sound: true,
      // Step 4: purely cosmetic shop + shared companion gift meter
      ownedCompanions: ["muffin"],
      ownedBackdrops: ["quilt"],
      ownedFrames: ["cream"],
      equippedCompanion: "muffin",
      equippedBackdrop: "quilt",
      equippedFrame: "cream",
      tileSet: "bookshop",
      unlockedTileSets: ["bookshop"],
      stars: 0,
      shelfPlaced: 0,
      shelfTipSeen: false,
      introSeen: false
    };
  }

  function normalizeSave(sv, rawParsed) {
    const fix = (key, ownedKey, catalog, fallback) => {
      if (!Array.isArray(sv[ownedKey])) sv[ownedKey] = [];
      sv[ownedKey] = sv[ownedKey].filter((id) => catalog.some((c) => c.id === id));
      if (!sv[ownedKey].includes(fallback)) sv[ownedKey].unshift(fallback);
      if (!sv[ownedKey].includes(sv[key])) sv[key] = fallback;
    };
    fix("equippedCompanion", "ownedCompanions", SHOP.companions, "muffin");
    fix("equippedBackdrop", "ownedBackdrops", SHOP.backdrops, "quilt");
    fix("equippedFrame", "ownedFrames", SHOP.frames, "cream");
    // Legacy saves (before Tile Sets) get the free Cosy Bookshop set unlocked and equipped.
    fix("tileSet", "unlockedTileSets", TILE_SETS, "bookshop");
    // Legacy migration: saves from before the Bookshelf update get 1 Star per level already cleared.
    if (rawParsed && rawParsed.stars === undefined && sv.level > 1) {
      sv.stars = Math.max(0, Math.floor(sv.level - 1));
    } else {
      sv.stars = Math.max(0, parseInt(sv.stars, 10) || 0);
    }
    sv.shelfPlaced = Math.max(0, Math.min(BOOKSHELF_SLOTS.length, parseInt(sv.shelfPlaced, 10) || 0));
    sv.shelfTipSeen = sv.shelfTipSeen === true;
    // Bookshop intro: returning/legacy players who already made progress never get the intro on load
    // (they can still watch it via Settings → Replay Intro).
    if (rawParsed && rawParsed.introSeen === undefined && ((parseInt(sv.level, 10) || 1) > 1 || sv.shelfPlaced > 0 || sv.stars > 0)) {
      sv.introSeen = true;
    } else {
      sv.introSeen = sv.introSeen === true;
    }
    return sv;
  }

  let save = null;
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      return normalizeSave(Object.assign(defaultSave(), parsed), parsed);
    } catch (_) {
      return defaultSave();
    }
  }
  save = loadSave();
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
  const elSaucerBar = null;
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
    if ($("homeValHearts")) $("homeValHearts").textContent = String(save.hearts);
    if ($("homeValCoins")) $("homeValCoins").textContent = String(save.coins);
    if ($("homeValStars")) $("homeValStars").textContent = String(save.stars);
    if ($("btnPlay")) $("btnPlay").textContent = "Play Level " + save.level;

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

    // Portrait-only layout: one phone-style frame everywhere, so the mobile metrics apply on every screen.
    const isDesktop = false;
    const hasSidesEarly = board.tiles.some((t) => t.side);
    const topSafe = hasSidesEarly ? 80 : 86;
    const hasSides = board.tiles.some((t) => t.side);
    // Step 2 v2: Side Stacks sit in the bottom corners, so reserve a bottom band only when stacks exist.
    // Step 2 v3: stacked columns live inside the pile, so no bottom band is reserved.
    const botSafe = 20;
    const sideSafe = 16;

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
    let originY = Math.round(topSafe + (availH - totalH) / 2 - minGy * halfStepY + layerLift * 2);
    if (hasSides) {
      // Keep the pile's top clear of the Muffin medallion, and never let it run into the bottom stack band.
      const pileTop = originY + minGy * halfStepY - 4 * layerLift;
      if (pileTop < 88) originY += Math.ceil(88 - pileTop);
    }

    return { tileW, tileH, halfStepX, halfStepY, layerLift, originX, originY, fw, fh, isDesktop, hasSides };
  }

  let shownFaceDown = new Set();
  let prevFlipStates = new Map();

  function renderBoard() {
    const fmc = typeof board.flipMoveCount === "number" ? board.flipMoveCount : 0;
    computeCovered(board.tiles, fmc);
    if (board.tiles.some((t) => t.flip)) {
      board.flipMoveCount = applyFlipAntiSoftlock(board.tiles, fmc);
    }
    // Bottom-corner Side Stacks get extra board height (into the gap above the tray) so the main pile keeps full tile size.
    elBoardFrame.classList.toggle("has-side-stacks", board.tiles.some((t) => t.side));
    const wasDown = shownFaceDown;
    shownFaceDown = new Set();
    const oldFlip = prevFlipStates;
    prevFlipStates = new Map();
    const lay = computeBoardLayout();
    elStage.innerHTML = "";

    renderSideStacks(lay, wasDown);

    const ordered = board.tiles.filter((t) => !t.removed && !t.side).sort((a, b) => {
      if (a.layer !== b.layer) return a.layer - b.layer;
      if (a.gy !== b.gy) return a.gy - b.gy;
      return a.gx - b.gx;
    });

    const posByUid = new Map();

    ordered.forEach((t) => {
      const isFlipClosed = Boolean(t.flip && t.flipClosed);
      const isBlocked = Boolean(t.covered || isFlipClosed);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile " + (isBlocked ? "covered" : "uncovered") + " layer-" + t.layer;
      btn.dataset.uid = String(t.uid);
      btn.dataset.type = t.type;
      if (t.ribbonId) {
        btn.dataset.ribbonId = String(t.ribbonId);
        btn.dataset.ribbonSide = t.ribbonSide;
        btn.classList.add("ribbon-tile", "ribbon-" + t.ribbonSide.toLowerCase());
      }
      btn.disabled = isBlocked;
      btn.setAttribute("aria-label", t.type + (isFlipClosed ? " (flip tile closed)" : t.covered ? " (covered)" : ""));

      const left = Math.round(lay.originX + t.gx * lay.halfStepX);
      const top = Math.round(lay.originY + t.gy * lay.halfStepY - t.layer * lay.layerLift);
      const z = t.layer * 100 + t.gy * 5 + t.gx;
      btn.style.left = left + "px";
      btn.style.top = top + "px";
      btn.style.width = lay.tileW + "px";
      btn.style.height = lay.tileH + "px";
      btn.style.zIndex = String(z);
      posByUid.set(t.uid, { left, top, z, btn });

      if (t.mystery && t.faceDown) {
        shownFaceDown.add(t.uid);
        btn.classList.add("mystery", "mystery-down");
        const back = document.createElement("img");
        back.className = "t-base";
        back.src = "./assets/tile-mystery.png";
        back.alt = "";
        btn.appendChild(back);
        btn.setAttribute("aria-label", "Mystery tile (face-down)");
        btn.dataset.mystery = "down";
      } else if (isFlipClosed) {
        prevFlipStates.set(t.uid, true);
        btn.classList.add("flip-tile", "flip-closed");
        btn.dataset.flip = "closed";
        const back = document.createElement("img");
        back.className = "t-base";
        back.src = "./assets/tile-flip.png";
        back.alt = "";
        btn.appendChild(back);
        btn.setAttribute("aria-label", "Flip tile (closed)");
        if (oldFlip.has(t.uid) && oldFlip.get(t.uid) === false) btn.classList.add("flip-anim");
      } else {
        const base = document.createElement("img");
        base.className = "t-base";
        base.src = t.covered ? "./assets/tile-base-covered.png" : "./assets/tile-base.png";
        base.alt = "";

        const ico = document.createElement("img");
        ico.className = "t-icon";
        ico.src = tileIconSrc(t.type);
        ico.alt = t.type;

        btn.appendChild(base);
        btn.appendChild(ico);
        if (t.mystery) {
          btn.dataset.mystery = "up";
          if (wasDown.has(t.uid)) btn.classList.add("mystery-flip");
        }
        if (t.flip) {
          prevFlipStates.set(t.uid, false);
          btn.classList.add("flip-tile", "flip-open");
          btn.dataset.flip = "open";
          const mark = document.createElement("span");
          mark.className = "flip-corner-mark";
          mark.setAttribute("aria-hidden", "true");
          mark.textContent = "↻";
          btn.appendChild(mark);
          if (oldFlip.has(t.uid) && oldFlip.get(t.uid) === true) btn.classList.add("flip-anim");
        }
      }

      if (!isBlocked) {
        btn.addEventListener("click", () => onTapBoardTile(t, btn));
        if (t.ribbonId) {
          btn.addEventListener("mouseenter", () => setRibbonHover(t.ribbonId, true));
          btn.addEventListener("mouseleave", () => setRibbonHover(t.ribbonId, false));
        }
      }
      elStage.appendChild(btn);
    });

    // Render TWO silvery painted chain links per Linked Tiles pair (top & bottom of seam)
    ordered.forEach((a) => {
      if (!a.ribbonId || a.ribbonSide !== "L") return;
      const b = board.tiles.find((x) => x.uid === a.ribbonPartner && !x.removed);
      if (!b) return;
      const pA = posByUid.get(a.uid);
      const pB = posByUid.get(b.uid);
      if (!pA || !pB) return;
      const linkW = Math.round(lay.tileW * 0.56);
      const linkH = Math.max(10, Math.round(linkW * (42 / 120)));
      const seamX = pA.left + lay.tileW;
      const zIdx = String(Math.max(pA.z, pB.z) + 2);
      [
        { pos: "top", yFrac: 0.16 },
        { pos: "bottom", yFrac: 0.72 }
      ].forEach(({ pos, yFrac }) => {
        const link = document.createElement("img");
        link.className = "chain-link" + (a.covered ? " chain-locked" : "");
        link.src = "./assets/chain-link.png";
        link.alt = "";
        link.draggable = false;
        link.dataset.ribbonId = String(a.ribbonId);
        link.dataset.linkPos = pos;
        link.style.width = linkW + "px";
        link.style.height = linkH + "px";
        link.style.left = Math.round(seamX - linkW / 2) + "px";
        link.style.top = Math.round(pA.top + lay.tileH * yFrac - linkH / 2) + "px";
        link.style.zIndex = zIdx;
        elStage.appendChild(link);
      });
    });
  }

  function setRibbonHover(ribbonId, on) {
    elStage.querySelectorAll('[data-ribbon-id="' + ribbonId + '"]').forEach((el) => {
      el.classList.toggle("ribbon-hover", on);
    });
  }

  // Step 2 v3: stacked columns are full-size tiles inside the main pile, anchored at the pile's
  // bottom-left / bottom-right grid corners. The bright top tile is the front (lowest) one; each
  // tile beneath it steps upward by COL_STEP px so the covered wooden edges stair-step behind it.
  function renderSideStacks(lay, wasDown) {
    if (!lay.hasSides) return;
    const step = Math.max(5, Math.round(lay.tileW * COL_STEP / 64));
    ["L", "R"].forEach((sd) => {
      const stack = board.tiles.filter((t) => t.side === sd && !t.removed).sort((a, b) => a.stackPos - b.stackPos);
      if (!stack.length) return;
      const n = stack.length;
      const cgx = sd === "L" ? 0 : 8;
      const left = Math.round(lay.originX + cgx * lay.halfStepX);
      const anchorTop = Math.round(lay.originY + 8 * lay.halfStepY);
      stack.forEach((t, idx) => {
        const depth = (n - 1) - idx; // 0 = top tile
        const isTop = depth === 0;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tile column-tile side-" + sd + " " + (isTop ? "uncovered column-top" : "covered column-under");
        btn.dataset.uid = String(t.uid);
        btn.dataset.type = t.type;
        btn.dataset.side = sd;
        btn.dataset.depth = String(depth);
        if (isTop) btn.dataset.stackLeft = String(n);
        btn.disabled = !isTop;
        btn.setAttribute("aria-label", isTop ? t.type + " (stacked column, " + n + " left)" : t.type + " (under the stack)");
        btn.style.left = left + "px";
        btn.style.top = (anchorTop - depth * step) + "px";
        btn.style.width = lay.tileW + "px";
        btn.style.height = lay.tileH + "px";
        btn.style.zIndex = String(2000 + idx);
        const base = document.createElement("img");
        base.className = "t-base";
        base.src = isTop ? "./assets/tile-base.png" : "./assets/tile-base-covered.png";
        base.alt = "";
        const ico = document.createElement("img");
        ico.className = "t-icon";
        ico.src = tileIconSrc(t.type);
        ico.alt = t.type;
        btn.appendChild(base);
        btn.appendChild(ico);
        if (isTop) btn.addEventListener("click", () => onTapBoardTile(t, btn));
        elStage.appendChild(btn);
      });
    });
  }

  function renderSaucer() {
    const btnS = $("btnSaucer");
    const slot = $("saucerSlot");
    if (saucer.length === 0) {
      elSaucerSlots.classList.add("hidden");
      elSaucerSlots.innerHTML = "";
      btnS.classList.remove("hidden");
      if (slot) slot.classList.remove("saucer-active");
      return;
    }
    // In-place swap: the Side Board button slot becomes the live 3-tile saucer (same size, no layout shift).
    btnS.classList.add("hidden");
    if (slot) slot.classList.add("saucer-active");
    elSaucerSlots.classList.remove("hidden");
    elSaucerSlots.innerHTML = "";
    saucer.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "saucer-tile";
      btn.dataset.uid = String(s.uid);
      btn.dataset.type = s.type;
      btn.setAttribute("aria-label", "Return " + s.type + " to tray");

      const base = document.createElement("img");
      base.className = "t-base";
      base.src = "./assets/tile-base.png";
      base.alt = "";

      const ico = document.createElement("img");
      ico.className = "t-icon";
      ico.src = tileIconSrc(s.type);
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
      ico.src = tileIconSrc(t.type);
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
    const ic = document.createElement("img"); ic.className = "t-icon"; ic.src = tileIconSrc(type);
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
        history = history.filter((h) => h.uids ? !h.uids.some((u) => clearedUids.has(u)) : !clearedUids.has(h.uid));
        renderTray();
        // If a Ribbon Pair cleared one triple and also formed a second triple, resolve that too.
        const counts2 = {};
        tray.forEach((t) => { counts2[t.type] = (counts2[t.type] || 0) + 1; });
        if (Object.keys(counts2).some((k) => counts2[k] >= 3)) {
          resolveAfterInsert();
          return;
        }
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

  let activeIntroLevel = null;

  function hideIntroHint() {
    activeIntroLevel = null;
    const h = $("introHint");
    if (!h || h.classList.contains("hidden")) return;
    h.classList.add("fading");
    setTimeout(() => {
      if (activeIntroLevel === null) {
        h.classList.add("hidden");
        h.classList.remove("fading");
      }
    }, 280);
  }

  function pickTooltipTarget(lvl) {
    if (lvl === 7) {
      const el = elStage.querySelector(".column-tile.side-L.column-top") || elStage.querySelector(".column-tile.column-top");
      return el ? { el, aimRightEdge: false, preferAbove: true } : null;
    }
    if (lvl === 12) {
      const list = Array.from(elStage.querySelectorAll(".tile.mystery-down"));
      if (!list.length) return null;
      const fRect = elBoardFrame.getBoundingClientRect();
      // Prefer a Mystery Tile away from top-right Muffin, closest to horizontal center
      list.sort((a, b) => {
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        const da = Math.abs((ra.left + ra.width / 2) - (fRect.left + fRect.width * 0.45)) + (ra.top - fRect.top < 110 ? 120 : 0);
        const db = Math.abs((rb.left + rb.width / 2) - (fRect.left + fRect.width * 0.45)) + (rb.top - fRect.top < 110 ? 120 : 0);
        return da - db;
      });
      return { el: list[0], aimRightEdge: false, preferAbove: true };
    }
    if (lvl === 18) {
      const el = elStage.querySelector(".tile.ribbon-tile.uncovered.ribbon-l") || elStage.querySelector(".tile.ribbon-tile.ribbon-l");
      return el ? { el, aimRightEdge: true, preferAbove: true } : null;
    }
    if (lvl === 24) {
      const list = Array.from(elStage.querySelectorAll(".tile.flip-tile"));
      if (!list.length) return null;
      const fRect = elBoardFrame.getBoundingClientRect();
      list.sort((a, b) => {
        const aClosed = a.classList.contains("flip-closed") ? 0 : 1;
        const bClosed = b.classList.contains("flip-closed") ? 0 : 1;
        if (aClosed !== bClosed) return aClosed - bClosed;
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        const da = Math.abs((ra.left + ra.width / 2) - (fRect.left + fRect.width * 0.45));
        const db = Math.abs((rb.left + rb.width / 2) - (fRect.left + fRect.width * 0.45));
        return da - db;
      });
      return { el: list[0], aimRightEdge: false, preferAbove: true };
    }
    return null;
  }

  function positionIntroTooltip(lvl) {
    const h = $("introHint");
    if (!h || h.classList.contains("hidden")) return;
    const fRect = elBoardFrame.getBoundingClientRect();
    if (!fRect.width || !fRect.height) return;
    const mSpot = $("avatarSpot");
    const mRect = mSpot ? mSpot.getBoundingClientRect() : null;
    const muffLeft = mRect ? (mRect.left - fRect.left) : (fRect.width - 80);
    const muffBottom = mRect ? (mRect.bottom - fRect.top) : 82;

    const tipW = h.offsetWidth || 210;
    const tipH = h.offsetHeight || 48;
    const pad = 10;
    const gap = 10;

    const pick = pickTooltipTarget(lvl);
    let anchorX = fRect.width / 2;
    let targetTop = fRect.height * 0.42;
    let targetBot = targetTop + 64;
    let preferAbove = true;

    if (pick && pick.el) {
      const r = pick.el.getBoundingClientRect();
      anchorX = pick.aimRightEdge ? (r.right - fRect.left) : (r.left - fRect.left + r.width / 2);
      targetTop = r.top - fRect.top;
      targetBot = r.bottom - fRect.top;
      preferAbove = pick.preferAbove;
    }

    const overlapsMuffin = (lx, ty) => {
      if (!mRect) return false;
      const rx = lx + tipW, by = ty + tipH;
      return rx > muffLeft - 8 && ty < muffBottom + 8;
    };

    const placeForSide = (above) => {
      const ty = above ? (targetTop - tipH - gap) : (targetBot + gap);
      let lx = Math.round(anchorX - tipW / 2);
      lx = Math.max(pad, Math.min(fRect.width - tipW - pad, lx));
      if (overlapsMuffin(lx, ty)) {
        const shifted = Math.max(pad, Math.floor(muffLeft - tipW - 10));
        if (!overlapsMuffin(shifted, ty)) lx = shifted;
      }
      const fitsVert = ty >= 44 && (ty + tipH) <= (fRect.height - pad);
      const clearMuffin = !overlapsMuffin(lx, ty);
      return { lx, ty, above, ok: fitsVert && clearMuffin };
    };

    const first = placeForSide(preferAbove);
    const second = placeForSide(!preferAbove);
    let chosen = first.ok ? first : (second.ok ? second : first);
    if (!chosen.ok) {
      chosen.ty = Math.max(muffBottom + 10, Math.min(fRect.height - tipH - pad, chosen.ty));
      if (overlapsMuffin(chosen.lx, chosen.ty)) {
        chosen.lx = Math.max(pad, Math.floor(muffLeft - tipW - 10));
      }
    }

    h.style.left = Math.round(chosen.lx) + "px";
    h.style.top = Math.round(chosen.ty) + "px";
    h.classList.toggle("pos-above", chosen.above);
    h.classList.toggle("pos-below", !chosen.above);

    const arrowX = Math.max(18, Math.min(tipW - 18, Math.round(anchorX - chosen.lx)));
    h.style.setProperty("--arrow-x", arrowX + "px");
  }

  function showIntroHint(lvl) {
    const h = $("introHint");
    const txt = $("introHintText");
    if (!h || !txt) return;
    h.classList.add("hidden");
    h.classList.remove("fading", "pos-above", "pos-below");
    let msg = "";
    if (lvl === 7) msg = "Stacked Columns — clear from the top tile down.";
    else if (lvl === 12) msg = "Mystery Tiles — uncover them to see what's underneath.";
    else if (lvl === 18) msg = "Linked Tiles — tap either tile to pick up both together.";
    else if (lvl === 24) msg = "Flip Tiles — they flip open and closed after every move.";
    else { activeIntroLevel = null; return; }
    activeIntroLevel = lvl;
    txt.textContent = msg;
    h.classList.remove("hidden");
    positionIntroTooltip(lvl);
  }

  function onTapBoardTile(tile, btnEl) {
    hideIntroHint();
    if (busy || phase !== "playing" || tile.covered || tile.removed || (tile.flip && tile.flipClosed)) return;
    if (tray.length >= MAX_TRAY) return;

    const prevFlipMoveCount = typeof board.flipMoveCount === "number" ? board.flipMoveCount : 0;

    // Step 3: Ribbon-Tied Pair atomic pickup (moves both tiles into the tray in one move)
    if (tile.ribbonId) {
      const partner = board.tiles.find((x) => x.uid === tile.ribbonPartner && !x.removed);
      if (partner) {
        if (partner.covered) return;
        const cA = tray.filter((x) => x.type === tile.type).length;
        const cB = tray.filter((x) => x.type === partner.type).length;
        // With only 1 free slot (tray.length === 6), allow pickup only if one of the pair completes a match-3 on entry
        if (tray.length >= MAX_TRAY - 1 && cA < 2 && cB < 2) {
          showToast("Need 2 free slots for Linked Tiles!");
          return;
        }
        const first = (tray.length >= MAX_TRAY - 1 && cA < 2 && cB === 2) ? partner : tile;
        const second = first === tile ? partner : tile;
        const firstEl = elStage.querySelector('.tile[data-uid="' + first.uid + '"]') || btnEl;
        const secondEl = elStage.querySelector('.tile[data-uid="' + second.uid + '"]') || btnEl;

        busy = true;
        Sound.tap();
        first.removed = true;
        second.removed = true;
        if (typeof board.flipMoveCount === "number") board.flipMoveCount += 1;

        const idx1 = findInsertIndex(first.type);
        tray.splice(idx1, 0, { uid: first.uid, type: first.type });
        const idx2 = findInsertIndex(second.type);
        tray.splice(idx2, 0, { uid: second.uid, type: second.type });

        history.push({
          kind: "ribbon",
          uids: [first.uid, second.uid],
          types: [first.type, second.type],
          source: "board",
          prevFlipMoveCount
        });

        renderBoard();
        let done = 0;
        const onLand = () => { if (++done === 2) resolveAfterInsert(); };
        animateFlyToSlot(firstEl, first.type, Math.min(idx1, MAX_TRAY - 1), onLand);
        setTimeout(() => animateFlyToSlot(secondEl, second.type, Math.min(idx2, MAX_TRAY - 1), onLand), 45);
        return;
      }
    }

    busy = true;
    Sound.tap();
    tile.removed = true;
    if (typeof board.flipMoveCount === "number") board.flipMoveCount += 1;
    const insertIdx = findInsertIndex(tile.type);
    const entry = { uid: tile.uid, type: tile.type };
    tray.splice(insertIdx, 0, entry);
    history.push({ kind: "single", uid: tile.uid, type: tile.type, source: "board", prevFlipMoveCount });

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
    const prevFlipMoveCount = typeof board.flipMoveCount === "number" ? board.flipMoveCount : 0;
    history.push({ kind: "single", uid: item.uid, type: item.type, source: "saucer", prevFlipMoveCount });

    renderSaucer();
    animateFlyToSlot(btnEl, item.type, insertIdx, resolveAfterInsert);
  }

  // ---------- Muffin avatar reactions (Step 1: expressive poses only, no perks or text) ----------
  const MUFFIN_DIR = "./assets/muffin/";
  const MUFFIN_POSES = ["happy", "excited", "thinking"];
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
    img.src = companionSrc(pose);
    img.alt = companionName();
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
    if (phase === "won") { setMuffinPose("excited"); setMuffinMood("win"); return; }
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
    if (phase === "won") { settleMuffin(); return; } // level win always ends on excited
    muffinReacting = true;
    setMuffinPose("excited"); // clean face swap only (single clear, combo clear)
    setMuffinMood(tray.length >= 5 ? "tight" : "calm");
    clearTimeout(muffinTimer);
    muffinTimer = setTimeout(() => {
      settleMuffin();
    }, MUFFIN_REACT_MS);
  }

  function resetMuffin() {
    clearTimeout(muffinTimer);
    muffinReacting = false;
    lastClearTs = 0;
    const spot = $("avatarSpot");
    settleMuffin();
  }

  function checkEndState() {
    const remBoard = board.tiles.filter((t) => !t.removed).length;
    if (remBoard === 0 && saucer.length === 0 && tray.length === 0) {
      phase = "won";
      save.coins += REWARD_CLEAR;
      save.stars += 1;
      save.level += 1;
      persistSave();
      Sound.win();
      $("winBody").textContent = "Lovely tidying! Level " + (save.level - 1) + " is completely clear.";
      onLevelClearedCosmetics();
      updateWinActions(save.level - 1);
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
      btnS.textContent = "Side Board Full";
    } else if (save.saucer > 0) {
      btnS.disabled = false;
      btnS.textContent = "Use Side Board (" + save.saucer + " left)";
    } else if (save.coins >= COST_SAUCER) {
      btnS.disabled = false;
      btnS.textContent = "Buy Side Board (" + COST_SAUCER + " coins)";
    } else {
      btnS.disabled = true;
      btnS.textContent = "Need " + COST_SAUCER + " coins for Side Board";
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
    if (typeof last.prevFlipMoveCount === "number" && typeof board.flipMoveCount === "number") {
      board.flipMoveCount = last.prevFlipMoveCount;
    }
    if (last.kind === "ribbon" && Array.isArray(last.uids)) {
      last.uids.forEach((uid) => {
        const tIdx = tray.findIndex((t) => t.uid === uid);
        if (tIdx >= 0) tray.splice(tIdx, 1);
        const tile = board.tiles.find((t) => t.uid === uid);
        if (tile) tile.removed = false;
      });
      renderBoard();
    } else {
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
      showToast("Side Board is full — tap a tile on it first!");
      return;
    }

    if (save.saucer <= 0) {
      if (save.coins < COST_SAUCER) {
        showToast("Need " + COST_SAUCER + " coins for Side Board!");
        return;
      }
      save.coins -= COST_SAUCER;
      showToast("Bought Side Board (−" + COST_SAUCER + " coins)");
    } else {
      save.saucer -= 1;
    }
    persistSave();

    const pullCount = Math.min(room, tray.length);
    const pulled = tray.splice(0, pullCount);
    const pulledUids = new Set(pulled.map((p) => p.uid));
    pulled.forEach((p) => saucer.push({ uid: p.uid, type: p.type }));
    history = history.filter((h) => h.uids ? !h.uids.some((u) => pulledUids.has(u)) : !pulledUids.has(h.uid));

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
    shownFaceDown = new Set();
    prevFlipStates = new Map();
    renderBoard();
    renderSaucer();
    renderTray();
    updateHud();
    resetMuffin();
    hideBoardQuip();
    applyCosmetics();
    showIntroHint(lvl);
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

  // Level 1 first win (no books placed yet): one clear primary CTA that leads to the Home bookshelf.
  function isFirstBookWin(wonLevel) {
    return wonLevel === 1 && (save.shelfPlaced || 0) === 0;
  }
  function updateWinActions(wonLevel) {
    const btn = $("btnNextLevel");
    const first = isFirstBookWin(wonLevel);
    btn.textContent = first ? "Place Your First Book" : "Next Level →";
    btn.dataset.action = first ? "home" : "next";
  }
  $("btnNextLevel").addEventListener("click", () => {
    if ($("btnNextLevel").dataset.action === "home") showHome();
    else startLevel(save.level);
  });

  function openSettings() {
    refreshSettingsUI();
    $("modalSettings").classList.remove("hidden");
  }

  function showHome() {
    $("modalFail").classList.add("hidden");
    $("modalWin").classList.add("hidden");
    closeBookCard();
    $("gameView").classList.add("hidden");
    $("homeView").classList.remove("hidden");
    updateHud();
    applyCosmetics();
    renderBookshelf();
  }

  function showGame(lvl) {
    $("homeView").classList.add("hidden");
    $("gameView").classList.remove("hidden");
    startLevel(typeof lvl === "number" ? lvl : save.level);
  }

  $("btnPlay").addEventListener("click", () => showGame(save.level));
  $("btnHome").addEventListener("click", () => showHome());
  $("btnHomeSettings").addEventListener("click", openSettings);
  $("btnSettings").addEventListener("click", openSettings);
  $("introHint").addEventListener("click", () => hideIntroHint());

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
    showGame(save.level);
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
    if ($("gameView").classList.contains("hidden")) {
      updateHud();
      renderBookshelf();
    } else {
      startLevel(save.level);
    }
    showToast("Progress reset");
  });

  window.addEventListener("resize", () => {
    if (board && !$("gameView").classList.contains("hidden")) {
      renderBoard();
      if (activeIntroLevel !== null) positionIntroTooltip(activeIntroLevel);
    }
  });

  // ---------- Step 4: Purely cosmetic coin shop, companion personality & shared gift meter ----------
  // No companion has any gameplay perk: every companion follows identical rules and gives identical gifts.
  const QUIP_MS = 2400;
  const COMPANIONS = {
    muffin: {
      name: "Muffin", dir: "./assets/muffin/", prefix: "muffin_",
      home: [
        "Ready for a lovely tidy-up?",
        "Ooh, I found us a cosy spot!",
        "You're going to do brilliantly today!",
        "Shall we make the board all sparkly?",
        "I saved you the comfiest cushion.",
        "Let's match some lovely tiles together!"
      ],
      tap: [
        "Hi hi! So happy you're here!",
        "Boop! That tickles!",
        "You're my favourite tidier!",
        "Ooh, let's play another one!",
        "Every tile is a little friend!",
        "Best friends tidy together!"
      ],
      win: [
        "You did it! I'm so proud of you!",
        "Every tile tucked away. Wonderful!",
        "Hooray! That was lovely tidying!",
        "Brilliant! Can we do another?",
        "The board looks so happy now!"
      ]
    },
    ink: {
      name: "Ink", dir: "./assets/ink/", prefix: "ink_",
      home: [
        "Oh. You're back. Acceptable.",
        "I was napping. I suppose we can play.",
        "The board is a mess. Naturally.",
        "Don't mind me. I'll supervise.",
        "Hm. A tidy board would be... pleasant.",
        "Try not to disturb the cushions."
      ],
      tap: [
        "Mm. Yes, hello.",
        "I noticed that.",
        "Purr... don't tell anyone.",
        "You're tolerable. That's a compliment.",
        "Five more minutes of napping. Then tiles.",
        "Fine. I'm impressed. Slightly."
      ],
      win: [
        "Hm. Not bad at all.",
        "Acceptable tidying. Quietly impressive.",
        "I suppose that was rather good.",
        "Cleared. I'll allow a small nod.",
        "Well done. Don't let it go to your head."
      ]
    }
  };
  function companion() { return COMPANIONS[save.equippedCompanion] || COMPANIONS.muffin; }
  function companionName() { return companion().name; }
  function companionSrc(pose) { const c = companion(); return c.dir + c.prefix + pose + ".webp"; }
  function pickQuip(list, avoid) {
    if (list.length < 2) return list[0];
    let q = list[Math.floor(Math.random() * list.length)];
    let guard = 0;
    while (q === avoid && guard++ < 8) q = list[Math.floor(Math.random() * list.length)];
    return q;
  }

  function applyCosmetics() {
    const bd = SHOP.backdrops.find((b) => b.id === save.equippedBackdrop) || SHOP.backdrops[0];
    document.documentElement.style.setProperty("--board-bg", 'url("./assets/' + bd.file + '")');
    const frameCls = ["frame-gold", "frame-wildflower", "frame-starlight"];
    const spot = $("avatarSpot");
    if (spot) {
      frameCls.forEach((c) => spot.classList.remove(c));
      if (save.equippedFrame !== "cream") spot.classList.add("frame-" + save.equippedFrame);
      spot.dataset.frame = save.equippedFrame;
      spot.dataset.companion = save.equippedCompanion;
      spot.setAttribute("aria-label", companionName() + " — tap to say hello");
    }
    const img = $("muffinImg");
    if (spot && img) {
      img.src = companionSrc(spot.dataset.pose || "happy");
      img.alt = companionName();
    }
    if ($("shopValCoins")) $("shopValCoins").textContent = String(save.coins);
  }

  // Board tap quip bubble (Home quips & 5-level gift meter removed in favour of Bay 1 Bookshelf)
  let boardQuipTimer = null;
  function hideBoardQuip() {
    clearTimeout(boardQuipTimer);
    const q = $("boardQuip");
    if (q) q.classList.add("hidden");
  }
  function showBoardQuip() {
    const q = $("boardQuip");
    const spot = $("avatarSpot");
    const frame = $("boardFrame");
    if (!q || !spot || !frame) return;
    q.textContent = pickQuip(companion().tap, q.textContent);
    q.dataset.companion = save.equippedCompanion;
    q.classList.remove("hidden");
    const fr = frame.getBoundingClientRect();
    const sr = spot.getBoundingClientRect();
    const qw = q.offsetWidth, qh = q.offsetHeight;
    // Sit in the calm top band just left of the portrait, which stays clear of tiles on every level.
    let left = (sr.left - fr.left) - qw - 10;
    let top = (sr.top - fr.top) + (sr.height - qh) / 2;
    left = Math.max(8, Math.min(left, fr.width - qw - 8));
    top = Math.max(8, Math.min(top, fr.height - qh - 8));
    q.style.left = Math.round(left) + "px";
    q.style.top = Math.round(top) + "px";
    clearTimeout(muffinTimer);
    muffinReacting = true;
    setMuffinPose("excited");
    clearTimeout(boardQuipTimer);
    boardQuipTimer = setTimeout(() => { q.classList.add("hidden"); }, QUIP_MS);
    muffinTimer = setTimeout(() => { settleMuffin(); }, 1400);
  }
  $("avatarSpot").addEventListener("click", (e) => { e.stopPropagation(); showBoardQuip(); });
  $("avatarSpot").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); showBoardQuip(); } });

  function onLevelClearedCosmetics() {
    persistSave();
    updateHud();
  }

  // ---------- Bay 1 Bookshelf Meta-Loop ----------
  let shelfToastTimer = null;
  let shelfHintTimer = null;
  let bayBannerTimer = null;
  let lastJustPlacedIdx = -1;

  function showShelfToast(msg, long) {
    const el = $("shelfToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("is-long", !!long);
    el.classList.remove("hidden");
    clearTimeout(shelfToastTimer);
    shelfToastTimer = setTimeout(() => el.classList.add("hidden"), long ? 4200 : 2300);
  }

  function showShelfHint(msg) {
    const el = $("shelfHint");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(shelfHintTimer);
    shelfHintTimer = setTimeout(() => { el.classList.remove("is-visible"); }, 2600);
  }

  function openBookCard(idx) {
    const s = BOOKSHELF_SLOTS[idx];
    if (!s) return;
    $("bookCardKicker").textContent = s.kind === "trinket" ? "Bookshop Trinket" : "From your bookshelf";
    $("bookCardImg").src = "./assets/bookshelf/" + s.sprite + ".webp";
    $("bookCardImg").alt = s.title;
    $("bookCardImg").className = s.kind === "stack" ? "is-stack" : (s.kind === "trinket" ? "is-trinket" : "is-spine");
    $("bookCardTitle").textContent = s.title;
    $("bookCardAuthor").textContent = s.kind === "trinket" ? s.author : "by " + s.author;
    $("bookCardBlurb").textContent = "“" + s.blurb + "”";
    $("bookCard").dataset.slot = String(idx);
    $("bookCard").classList.remove("hidden");
  }

  function closeBookCard() {
    const el = $("bookCard");
    if (el) el.classList.add("hidden");
  }

  function renderBookshelf() {
    const container = $("shelfSlots");
    if (!container) return;
    const placed = Math.max(0, Math.min(BOOKSHELF_SLOTS.length, save.shelfPlaced || 0));
    container.innerHTML = "";
    container.dataset.placed = String(placed);

    for (let i = 0; i < placed; i++) {
      const s = BOOKSHELF_SLOTS[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shelf-item kind-" + s.kind + (i === lastJustPlacedIdx ? " is-just-placed" : "");
      btn.dataset.slot = String(i);
      btn.style.left = s.l + "%";
      btn.style.top = s.t + "%";
      btn.style.width = s.w + "%";
      btn.style.height = s.h + "%";
      btn.setAttribute("aria-label", s.title + " by " + s.author);
      btn.title = s.title;
      const im = document.createElement("img");
      im.src = "./assets/bookshelf/" + s.sprite + ".webp";
      im.alt = s.title;
      im.draggable = false;
      btn.appendChild(im);
      btn.addEventListener("click", () => { Sound.tap(); openBookCard(i); });
      container.appendChild(btn);
    }

    const btnPlace = $("btnPlaceNext");
    const completeBadge = $("bayCompleteBadge");
    if (placed < BOOKSHELF_SLOTS.length) {
      const nxt = BOOKSHELF_SLOTS[placed];
      const canAfford = save.stars >= nxt.cost;
      const ghost = document.createElement("button");
      ghost.type = "button";
      ghost.className = "shelf-next-slot kind-" + nxt.kind + (canAfford ? " is-ready" : " is-locked");
      ghost.id = "shelfNextSlot";
      ghost.dataset.slot = String(placed);
      ghost.dataset.cost = String(nxt.cost);
      // Slightly widen narrow upright slots so the star badge fits cleanly inside the glow box
      let gl = nxt.l, gw = nxt.w, gt = nxt.t, gh = nxt.h;
      if (nxt.kind === "book" || nxt.kind === "lean") {
        const minW = 9.5;
        if (gw < minW) { gl = Math.max(8, gl - (minW - gw) / 2); gw = minW; }
      }
      ghost.style.left = gl + "%";
      ghost.style.top = gt + "%";
      ghost.style.width = gw + "%";
      ghost.style.height = gh + "%";
      const noun = nxt.kind === "trinket" ? "Trinket" : (nxt.kind === "stack" ? "Book Stack" : "Book");
      ghost.setAttribute("aria-label", "Place next " + noun.toLowerCase() + " for " + nxt.cost + " stars");
      ghost.innerHTML = '<span class="slot-star-badge"><img src="./assets/bookshelf/star-badge.webp" alt="" draggable="false" /><span class="slot-star-cost">' + nxt.cost + '★</span></span>';
      ghost.addEventListener("click", placeNextShelfItem);
      container.appendChild(ghost);

      if (btnPlace) {
        btnPlace.classList.remove("hidden");
        btnPlace.textContent = "Place Next " + noun + " (" + nxt.cost + "★)";
        btnPlace.classList.toggle("is-ready", canAfford);
        btnPlace.classList.toggle("is-locked", !canAfford);
        btnPlace.dataset.cost = String(nxt.cost);
      }
      if (completeBadge) completeBadge.classList.add("hidden");
    } else {
      if (btnPlace) btnPlace.classList.add("hidden");
      if (completeBadge) completeBadge.classList.remove("hidden");
    }
    lastJustPlacedIdx = -1;
    updateShelfTip();
  }

  // One-time first-Star tooltip: only on Home, with at least 1 Star, before any book is placed, and not yet dismissed.
  function shelfTipEligible() {
    return !$("homeView").classList.contains("hidden") && (save.stars || 0) >= 1 && (save.shelfPlaced || 0) === 0 && save.shelfTipSeen !== true;
  }

  function updateShelfTip() {
    const tip = $("shelfTip");
    if (!tip) return;
    if (!shelfTipEligible()) { tip.classList.add("hidden"); return; }
    tip.classList.remove("hidden");
    positionShelfTip();
  }

  // Sit the bubble just to the right of the glowing slot 0, vertically centred on it, with its tail pointing at the slot.
  function positionShelfTip() {
    const tip = $("shelfTip"), slot = $("shelfNextSlot"), bc = $("bookcase");
    if (!tip || !slot || !bc) return;
    const b = bc.getBoundingClientRect(), r = slot.getBoundingClientRect();
    if (!b.width) return;
    const gap = Math.max(9, b.width * 0.03);
    let left = r.right - b.left + gap;
    const maxLeft = b.width * 0.93 - tip.offsetWidth;
    if (left > maxLeft) left = maxLeft;
    let top = (r.top + r.bottom) / 2 - b.top - tip.offsetHeight / 2;
    top = Math.max(b.height * 0.06, Math.min(top, b.height * 0.34 - tip.offsetHeight));
    tip.style.left = left + "px";
    tip.style.top = top + "px";
    const tailY = (r.top + r.bottom) / 2 - b.top - top;
    tip.style.setProperty("--tail-y", Math.max(12, Math.min(tip.offsetHeight - 12, tailY)) + "px");
  }

  function dismissShelfTip() {
    const tip = $("shelfTip");
    if (!tip || tip.classList.contains("hidden")) return;
    save.shelfTipSeen = true;
    persistSave();
    tip.classList.add("hidden");
  }
  document.addEventListener("pointerdown", () => dismissShelfTip(), true);
  window.addEventListener("resize", () => { const tip = $("shelfTip"); if (tip && !tip.classList.contains("hidden")) positionShelfTip(); });

  // Gentle nudge: a soft pulse on the Play button so a brand-new player looks straight at it.
  function pulsePlayButton() {
    const btn = $("btnPlay");
    if (!btn) return;
    btn.classList.remove("is-nudged");
    void btn.offsetWidth;
    btn.classList.add("is-nudged");
    clearTimeout(pulsePlayButton.timer);
    pulsePlayButton.timer = setTimeout(() => btn.classList.remove("is-nudged"), 1900);
  }

  function placeNextShelfItem() {
    const idx = save.shelfPlaced || 0;
    if (idx >= BOOKSHELF_SLOTS.length) return false;
    const item = BOOKSHELF_SLOTS[idx];
    if (save.stars < item.cost) {
      const need = item.cost - save.stars;
      Sound.undo();
      const nudgeToPlay = idx === 0 && (save.stars || 0) === 0 && save.level === 1;
      showShelfHint(nudgeToPlay ? "Play Level 1 to earn your first ★!" : "Need " + need + " more ★ — clear levels to earn Stars");
      if (nudgeToPlay) pulsePlayButton();
      const pill = $("btnPlaceNext");
      if (pill) {
        pill.classList.remove("is-shake");
        void pill.offsetWidth;
        pill.classList.add("is-shake");
      }
      return false;
    }
    save.stars -= item.cost;
    save.shelfPlaced = idx + 1;
    lastJustPlacedIdx = idx;
    const finishedBay = save.shelfPlaced >= BOOKSHELF_SLOTS.length;
    if (finishedBay) {
      save.coins += REWARD_BOOKCASE_COMPLETE;
      Sound.win();
      const banner = $("bayBanner");
      if (banner) {
        banner.classList.remove("hidden");
        clearTimeout(bayBannerTimer);
        bayBannerTimer = setTimeout(() => banner.classList.add("hidden"), 3800);
      }
    } else {
      Sound.match();
    }
    if (idx === 0) save.shelfTipSeen = true;
    persistSave();
    updateHud();
    renderBookshelf();
    const verb = item.kind === "trinket" ? "Placed" : "Shelved";
    if (idx === 0) {
      showShelfToast("Placed " + item.title + "! Tap any book to read its card.", true);
    } else {
      showShelfToast(verb + ' "' + item.title + '"!');
    }
    return true;
  }

  if ($("btnPlaceNext")) $("btnPlaceNext").addEventListener("click", placeNextShelfItem);
  if ($("btnCloseBookCard")) $("btnCloseBookCard").addEventListener("click", closeBookCard);
  if ($("bookCard")) $("bookCard").addEventListener("click", (e) => { if (e.target === $("bookCard")) closeBookCard(); });

  // Shop
  let shopTab = "companions";
  const SHOP_KEYS = {
    companions: { owned: "ownedCompanions", equipped: "equippedCompanion" },
    backdrops: { owned: "ownedBackdrops", equipped: "equippedBackdrop" },
    frames: { owned: "ownedFrames", equipped: "equippedFrame" },
    tilesets: { owned: "unlockedTileSets", equipped: "tileSet" }
  };
  SHOP.tilesets = TILE_SETS;
  const SHOP_NOTES = {
    companions: "Every companion plays exactly the same — pick whoever you like best.",
    backdrops: "Change the look of your board. Your tiles always stay easy to read.",
    frames: "Cosy rims for the portrait bubble. They suit any companion.",
    tilesets: "Pick the tile art you like best. Every set plays exactly the same."
  };
  function shopThumb(tab, item) {
    if (tab === "companions") {
      const c = COMPANIONS[item.id];
      return '<div class="shop-thumb"><span class="muffin-disc-mini"><img class="muffin-img pose-happy" src="' + c.dir + c.prefix + 'happy.webp" alt="' + item.name + '" draggable="false" /></span></div>';
    }
    if (tab === "tilesets") {
      const tiles = item.preview.map((type) =>
        '<span class="ts-mini"><img class="ts-base" src="./assets/tile-base.png" alt="" draggable="false" /><img class="ts-icon" src="' + tileSetIconSrc(item.id, type) + '" alt="" draggable="false" /></span>').join("");
      return '<div class="shop-thumb shop-thumb-tiles">' + tiles + '</div>';
    }
    if (tab === "backdrops") {
      return '<div class="shop-thumb shop-thumb-bg" style="background-image:url(./assets/' + item.file + ')"></div>';
    }
    const cls = item.id === "cream" ? "" : " frame-" + item.id;
    const c = companion();
    return '<div class="shop-thumb shop-thumb-frame' + cls + '"><span class="muffin-disc-mini"><img class="muffin-img pose-happy" src="' + c.dir + c.prefix + 'happy.webp" alt="" draggable="false" /></span></div>';
  }
  function renderShop() {
    const keys = SHOP_KEYS[shopTab];
    document.querySelectorAll(".shop-tab").forEach((t) => {
      const on = t.dataset.tab === shopTab;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
    });
    $("shopNote").textContent = SHOP_NOTES[shopTab];
    $("shopValCoins").textContent = String(save.coins);
    const list = $("shopList");
    list.innerHTML = "";
    list.dataset.tab = shopTab;
    SHOP[shopTab].forEach((item) => {
      const owned = save[keys.owned].includes(item.id);
      const equipped = save[keys.equipped] === item.id;
      const row = document.createElement("div");
      row.className = "shop-item" + (equipped ? " is-equipped" : "");
      row.dataset.item = item.id;
      row.dataset.kind = shopTab;
      let label, cls = "", disabled = false, state;
      if (equipped) { label = "Equipped"; cls = " is-equipped"; disabled = true; state = "equipped"; }
      else if (owned) { label = "Equip"; cls = " is-equip"; state = "equip"; }
      else if (save.coins >= item.price) { label = "Buy " + item.price + '<span class="coin-ico"></span>'; state = "buy"; }
      else { label = "Buy " + item.price + '<span class="coin-ico"></span>'; disabled = true; state = "need"; }
      row.innerHTML = shopThumb(shopTab, item) +
        '<div class="shop-info"><div class="shop-name">' + item.name + '</div><div class="shop-desc">' + item.desc + (state === "need" ? ' <strong>Need ' + (item.price - save.coins) + ' more coins.</strong>' : "") + '</div></div>' +
        '<button class="shop-action' + cls + '" type="button" data-action="' + state + '" data-item="' + item.id + '"' + (disabled ? " disabled" : "") + ">" + label + "</button>";
      list.appendChild(row);
    });
  }
  function shopAct(id) {
    const keys = SHOP_KEYS[shopTab];
    const item = SHOP[shopTab].find((x) => x.id === id);
    if (!item) return;
    if (!save[keys.owned].includes(id)) {
      if (save.coins < item.price) { showToast("Need " + (item.price - save.coins) + " more coins"); return; }
      save.coins -= item.price;
      save[keys.owned].push(id);
      save[keys.equipped] = id;
      showToast(item.name + " unlocked!");
    } else {
      save[keys.equipped] = id;
    }
    persistSave();
    applyCosmetics();
    if (shopTab === "tilesets") refreshTileIcons();
    updateHud();
    renderShop();
  }
  // Swap every tile icon already on screen (board, stacked columns, Side Board, tray, flying tiles) to the equipped set.
  function refreshTileIcons() {
    document.querySelectorAll("img.t-icon").forEach((ic) => {
      const host = ic.closest("[data-type]");
      const type = host ? host.dataset.type : ic.alt;
      if (type) ic.src = tileIconSrc(type);
    });
  }
  function openShop(tab) {
    if (typeof tab === "string") shopTab = tab;
    renderShop();
    $("modalShop").classList.remove("hidden");
  }
  function closeShop() { $("modalShop").classList.add("hidden"); }
  $("btnShop").addEventListener("click", () => openShop());
  $("homeCoins").addEventListener("click", () => openShop());
  $("btnCloseShop").addEventListener("click", closeShop);
  $("modalShop").addEventListener("click", (e) => { if (e.target === $("modalShop")) closeShop(); });
  document.querySelectorAll(".shop-tab").forEach((t) => t.addEventListener("click", () => { shopTab = t.dataset.tab; renderShop(); }));
  $("shopList").addEventListener("click", (e) => {
    const btn = e.target.closest(".shop-action");
    if (!btn || btn.disabled) return;
    shopAct(btn.dataset.item);
  });

  if (typeof Image !== "undefined") {
    ["happy", "excited", "thinking"].forEach((p) => { const im = new Image(); im.src = "./assets/ink/ink_" + p + ".webp"; });
    SHOP.backdrops.forEach((b) => { const im = new Image(); im.src = "./assets/" + b.file; });
    ["star-badge","home-parchment","lean-1","lean-3","logo-tile-tidy","bookcase-bay1","spine-1","spine-2","spine-3","spine-4","spine-5","spine-6","spine-7","spine-8","stack-flat","trinket-fern","trinket-candle","trinket-snowglobe"].forEach((n) => { const im = new Image(); im.src = "./assets/bookshelf/" + n + ".webp"; });
  }

  window.TTT = {
    get state() { return { save, board, tray, saucer, history, phase, busy }; },
    startLevel,
    showHome,
    showGame,
    doUndo,
    doSideSaucer,
    openShop,
    renderBookshelf,
    placeNextShelfItem,
    openIntro,
    get intro() { return { mode: introMode, slide: introSlide + 1, open: !$("introOverlay").classList.contains("hidden") }; },
    BOOKSHELF_SLOTS,
    get muffin() { const spot = $("avatarSpot"); return spot ? { pose: spot.dataset.pose, mood: spot.dataset.mood, reacting: muffinReacting } : null; }
  };

  // ---------- Bookshop intro (2 stills) ----------
  const INTRO_SLIDES = [
    { img: "./assets/bookshelf/intro-still-1.webp", alt: "Ink and Muffin outside their bookshop with the keys", caption: "Ink & Muffin just got the keys to their bookshop!" },
    { img: "./assets/bookshelf/intro-still-2.webp", alt: "Ink and Muffin inside beside the bare bookshelves", caption: "The shelves are a little bare at the moment - let's tidy tiles, earn stars and help them stock their new shop!" }
  ];
  let introMode = null; // "first" | "replay" | null
  let introSlide = 0;

  function renderIntroSlide() {
    const s = INTRO_SLIDES[introSlide];
    const ov = $("introOverlay");
    ov.dataset.slide = String(introSlide + 1);
    ov.dataset.mode = introMode || "";
    $("introImg").src = s.img;
    $("introImg").alt = s.alt;
    $("introCaption").textContent = s.caption;
    Array.from($("introDots").children).forEach((d, i) => d.classList.toggle("is-active", i === introSlide));
    $("btnIntroNext").textContent = introSlide === 0 ? "Next" : (introMode === "replay" ? "Done" : "Play Level 1");
  }

  function openIntro(mode) {
    introMode = mode;
    introSlide = 0;
    renderIntroSlide();
    $("introOverlay").classList.remove("hidden");
  }

  function closeIntro() {
    $("introOverlay").classList.add("hidden");
    introMode = null;
  }

  function finishFirstIntro() {
    save.introSeen = true;
    persistSave();
    closeIntro();
    showGame(1);
  }

  $("btnIntroNext").addEventListener("click", () => {
    if (introSlide === 0) { introSlide = 1; renderIntroSlide(); return; }
    if (introMode === "replay") closeIntro();
    else finishFirstIntro();
  });
  $("btnIntroSkip").addEventListener("click", () => {
    if (introMode === "replay") closeIntro();
    else finishFirstIntro();
  });

  $("btnReplayIntro").addEventListener("click", () => {
    $("modalSettings").classList.add("hidden");
    openIntro("replay");
  });

  const params = new URLSearchParams(window.location.search);
  const qLvl = parseInt(params.get("level"), 10);
  if (qLvl >= 1 && qLvl <= 999) {
    save.level = qLvl;
    showGame(save.level);
  } else {
    showHome();
  }
  applyCosmetics();
  if (!(qLvl >= 1 && qLvl <= 999) && save.level === 1 && (save.stars || 0) === 0 && (save.shelfPlaced || 0) === 0 && save.introSeen !== true) {
    openIntro("first");
  }
})(typeof window !== "undefined" ? window : globalThis);
