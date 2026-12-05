// Builds harbour/levels.js. Hand pictures for the teaching levels,
// seeded search for the rest. Every level is solved before it is written.

import { writeFileSync } from "node:fs";
import { boatCells, boatsTouch, validate, drawAscii, DIRS } from "./logic.js";

const HAND = [
  {
    area: "bay",
    rows: ["....", ".aa.", "..b.", "...."],
    dir: { a: "E", b: "S" },
  },
  {
    area: "bay",
    rows: ["....", "aab.", "..c.", "...."],
    dir: { a: "E", b: "E", c: "S" },
  },
  {
    area: "bay",
    rows: [".....", "aabbc", ".....", "..d..", "....."],
    dir: { a: "E", b: "E", c: "E", d: "S" },
  },
  {
    area: "bay",
    rows: [".....", "..a..", "..a..", ".bb..", "..c.."],
    dir: { a: "S", b: "E", c: "S" },
  },
  {
    area: "bay",
    rows: ["d....", "aa..b", ".....", "...c.", "...c."],
    dir: { d: "S", a: "E", b: "E", c: "S" },
  },
  {
    area: "bay",
    rows: [".a...", ".a...", ".a...", "bbccf", ".....", "..d.."],
    dir: { a: "S", b: "E", c: "E", f: "E", d: "S" },
  },
  {
    area: "bay",
    rows: ["......", "aaa.b.", "......", "..c...", "..c...", "ddfee."],
    dir: { a: "E", b: "E", c: "S", d: "E", f: "S", e: "E" },
  },
  {
    area: "bay",
    rows: ["..a...", "bba...", "..a...", "..cc.d", "..e...", "..e..."],
    dir: { a: "S", b: "E", c: "E", d: "E", e: "S" },
  },
  {
    area: "bay",
    rows: ["a.....", "a.bb.c", "a....c", "dd....", "..e.ff", "..e..."],
    dir: { a: "S", b: "W", c: "S", d: "E", e: "N", f: "E" },
  },
  {
    area: "bay",
    rows: ["a....c", "a.bb.c", "a.....", "dd....", "...e.g", "...e.f", ".....f"],
    dir: { a: "S", b: "E", c: "N", d: "E", e: "N", f: "N", g: "W" },
  },
  {
    area: "dock",
    rows: [".....", "aab..", "...#.", "..c..", "..c.."],
    dir: { a: "E", b: "E", c: "S" },
  },
  {
    area: "dock",
    rows: ["d.o..", "aa..b", "..#..", ".c...", ".c..."],
    dir: { d: "S", a: "E", b: "E", c: "S" },
  },
  {
    area: "ice",
    rows: ["aa...", "b....", "b.ccc", ".....", "....."],
    dir: { a: "E", b: "S", c: "W" },
    tie: { b: "a" },
  },
  {
    area: "ice",
    rows: ["baac.", "..d..", "..dee", ".....", "....."],
    dir: { b: "E", a: "E", c: "E", d: "S", e: "W" },
    tie: { d: "a" },
  },
];

// Later levels are pictures with one key boat, not a random pile.
const DOCK_LATE = [
  { area: "dock", rows: ["......", "aaabbc", "..d...", "..d...", "#....."], dir: { a: "E", b: "E", c: "E", d: "N" } },
  { area: "dock", rows: ["......", "aab.c.", "..e...", "..e...", "#....o"], dir: { a: "E", b: "E", c: "E", e: "N" } },
  { area: "dock", rows: ["......", "aabbcc", "....d.", "....d.", "#....."], dir: { a: "E", b: "E", c: "E", d: "N" } },
  { area: "dock", rows: ["baa...", "c.....", "c..dd.", "......", "#..e..", "...e.."], dir: { b: "W", a: "W", c: "N", d: "W", e: "N" } },
  { area: "dock", rows: ["..o...", "aa..bc", "....d.", "....d.", "#....."], dir: { a: "E", b: "E", c: "E", d: "N" } },
  { area: "dock", rows: ["......", "aaab.c", "..d...", "..d..e", "..f..e", "#....."], dir: { a: "E", b: "E", c: "E", d: "N", e: "N", f: "N" } },
  { area: "dock", rows: ["......", "aabbc.", "..d.#.", "..d...", "o....."], dir: { a: "E", b: "E", c: "E", d: "N" } },
  { area: "dock", rows: ["......", "aaab.c", "..d...", "..d...", "..e...", "#.e..."], dir: { a: "E", b: "E", c: "E", d: "N", e: "N" } },
];

const ICE_LATE = [
  { area: "ice", rows: ["aa....", "b.....", "b.cc..", "......", "..d...", "..d..*"], dir: { a: "E", b: "S", c: "W", d: "N" }, tie: { b: "a" } },
  { area: "ice", rows: ["aac...", "b.....", "b.dd..", "......", ".e....", ".e...."], dir: { a: "E", c: "E", b: "S", d: "W", e: "N" }, tie: { b: "a" } },
  { area: "ice", rows: ["aa....", "b.....", "b..cc.", "......", "d.....", "d....."], dir: { a: "E", b: "S", c: "W", d: "S" }, tie: { b: "a" } },
  { area: "ice", rows: [".aac..", ".b....", ".b.d..", "...e..", "...e..", "*....."], dir: { a: "E", c: "E", b: "S", d: "W", e: "N" }, tie: { b: "a" } },
  { area: "ice", rows: ["aac...", "b.....", "b..dd.", "......", "..e...", "..e..."], dir: { a: "E", c: "E", b: "S", d: "W", e: "N" }, tie: { b: "a" } },
  { area: "ice", rows: ["aac...", "b.....", "b.dd..", "...e..", "...ef.", "......"], dir: { a: "E", c: "E", b: "S", d: "W", e: "N", f: "E" }, tie: { b: "a", f: "e" } },
  { area: "ice", rows: [".aac..", ".b....", ".bee..", "...d..", "...d..", "*....."], dir: { a: "E", c: "E", b: "S", e: "W", d: "N" }, tie: { b: "a" } },
  { area: "ice", rows: ["aac...", "b.....", "b.dd..", "...e..", "...ef.", "....g."], dir: { a: "E", c: "E", b: "S", d: "W", e: "N", f: "E", g: "N" }, tie: { b: "a", f: "e" } },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function compile(def) {
  const rows = def.rows;
  const height = rows.length;
  const width = rows[0].length;
  if (rows.some((row) => row.length !== width)) throw new Error("ragged row");
  const pos = {};
  const blocks = [];
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const ch = rows[r][c];
      if (ch === ".") continue;
      if (ch === "#") blocks.push({ c, r, kind: "rock" });
      else if (ch === "o") blocks.push({ c, r, kind: "buoy" });
      else if (ch === "*") blocks.push({ c, r, kind: "floe" });
      else if (/[a-z]/.test(ch)) (pos[ch] ||= []).push({ c, r });
      else throw new Error("bad char " + ch);
    }
  }
  const boats = [];
  const indexOf = {};
  for (const ch of Object.keys(pos).sort()) {
    const dir = def.dir[ch];
    if (!dir) throw new Error("missing dir " + ch);
    const cells = pos[ch].slice();
    const sameC = cells.every((p) => p.c === cells[0].c);
    const sameR = cells.every((p) => p.r === cells[0].r);
    if (!sameC && !sameR) throw new Error(ch + " is bent");
    if ((dir === "E" || dir === "W") && !sameR) throw new Error(ch + " faces off its row");
    if ((dir === "N" || dir === "S") && !sameC) throw new Error(ch + " faces off its column");
    cells.sort((a, b) => (dir === "E" || dir === "W" ? a.c - b.c : a.r - b.r));
    for (let i = 1; i < cells.length; i++) {
      const dist = Math.abs(cells[i].c - cells[i - 1].c) + Math.abs(cells[i].r - cells[i - 1].r);
      if (dist !== 1) throw new Error(ch + " has a gap");
    }
    const bow = dir === "E" || dir === "S" ? cells[cells.length - 1] : cells[0];
    indexOf[ch] = boats.length;
    boats.push({ c: bow.c, r: bow.r, len: cells.length, dir, hue: 0 });
  }
  if (def.tie) {
    for (const [ch, partner] of Object.entries(def.tie)) {
      boats[indexOf[ch]].tie = indexOf[partner];
    }
  }
  const level = { area: def.area, cols: width, rows: height, boats, blocks };
  paintHues(level);
  return level;
}

function paintHues(level) {
  for (let i = 0; i < level.boats.length; i++) {
    let hue = i % 6;
    for (let guard = 0; guard < 6; guard++) {
      let clash = false;
      for (let j = 0; j < i; j++) {
        if (level.boats[j].hue === hue && boatsTouch(level.boats[i], level.boats[j])) clash = true;
      }
      if (!clash) break;
      hue = (hue + 1) % 6;
    }
    level.boats[i].hue = hue;
  }
}

function key(c, r) {
  return r * 16 + c;
}

function cellsOf(c, r, len, dir) {
  const d = DIRS[dir];
  const cells = [];
  for (let i = 0; i < len; i++) cells.push({ c: c - d.c * i, r: r - d.r * i });
  return cells;
}

function rayOf(c, r, dir, cols, rows) {
  const d = DIRS[dir];
  const cells = [];
  let cc = c + d.c;
  let rr = r + d.r;
  while (cc >= 0 && rr >= 0 && cc < cols && rr < rows) {
    cells.push({ c: cc, r: rr });
    cc += d.c;
    rr += d.r;
  }
  return cells;
}

function pickWeighted(pool, rng) {
  let total = 0;
  for (const item of pool) total += Math.max(1, item.score);
  let roll = rng() * total;
  for (const item of pool) {
    roll -= Math.max(1, item.score);
    if (roll <= 0) return item;
  }
  return pool[pool.length - 1];
}

function attempt(spec, rng) {
  const { cols, rows, boats: boatCount } = spec;
  const occ = new Set();
  const boats = [];
  const raySets = [];

  for (let i = 0; i < boatCount; i++) {
    const options = [];
    const last = i === boatCount - 1;
    for (let len = spec.minLen; len <= spec.maxLen; len++) {
      for (const dir of ["N", "E", "S", "W"]) {
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cells = cellsOf(c, r, len, dir);
            if (cells.some((cell) => cell.c < 0 || cell.r < 0 || cell.c >= cols || cell.r >= rows)) continue;
            if (cells.some((cell) => occ.has(key(cell.c, cell.r)))) continue;
            const ray = rayOf(c, r, dir, cols, rows);
            if (ray.some((cell) => occ.has(key(cell.c, cell.r)))) continue;
            if (!last && ray.length === 0) continue;
            let blocks = 0;
            let gapBlock = false;
            for (let j = 0; j < boats.length; j++) {
              let hitAt = -1;
              for (let s = 0; s < raySets[j].length; s++) {
                if (cells.some((cell) => cell.c === raySets[j][s].c && cell.r === raySets[j][s].r)) {
                  hitAt = s;
                  break;
                }
              }
              if (hitAt >= 0) {
                blocks++;
                if (hitAt > 0) gapBlock = true;
              }
            }
            let score = 2;
            if (!last && blocks === 0) score -= 3;
            if (blocks === 1) score += 6;
            if (blocks >= 2) score += 4;
            if (gapBlock) score += 3;
            if (len === 3) score += 2;
            const used = boats.filter((boat) => boat.dir === dir).length;
            if (used === 0) score += 2;
            options.push({ score, c, r, len, dir, cells, ray, blocks });
          }
        }
      }
    }
    if (!options.length) return null;
    const max = Math.max(...options.map((item) => item.score));
    let pool = options.filter((item) => item.score >= max - 1 && item.score > 0);
    if (!pool.length) pool = options.filter((item) => item.score === max);
    const choice = pickWeighted(pool, rng);
    for (const cell of choice.cells) occ.add(key(cell.c, cell.r));
    boats.push({ c: choice.c, r: choice.r, len: choice.len, dir: choice.dir, hue: 0 });
    raySets.push(choice.ray);
  }

  const level = { area: spec.area, cols, rows, boats, blocks: [] };
  const banned = new Set(occ);
  for (const boat of boats) {
    for (const cell of rayOf(boat.c, boat.r, boat.dir, cols, rows)) banned.add(key(cell.c, cell.r));
  }
  const candidates = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (banned.has(key(c, r))) continue;
      let near = 0;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        if (occ.has(key(nc, nr)) || banned.has(key(nc, nr))) near++;
      }
      candidates.push({ c, r, score: near + rng() });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const kinds = spec.area === "ice"
    ? ["floe", "floe", "floe", "floe"]
    : ["rock", "buoy", "rock", "buoy"];
  for (let i = 0; i < (spec.blocks || 0) && i < candidates.length; i++) {
    level.blocks.push({ c: candidates[i].c, r: candidates[i].r, kind: kinds[i % kinds.length] });
  }
  if (level.blocks.length !== (spec.blocks || 0)) return null;

  if (spec.ice) {
    const pairs = [];
    for (let i = 0; i < boats.length; i++) {
      for (let j = i + 1; j < boats.length; j++) {
        if (!boatsTouch(boats[i], boats[j])) continue;
        // j was placed later, so j exits earlier and can be the partner.
        pairs.push({ iced: i, partner: j });
      }
    }
    // Prefer icing a boat that currently looks free, so the rope changes the read.
    const report = validate(level);
    if (!report.ok) return null;
    const free = new Set();
    const mask = (1 << boats.length) - 1;
    for (let i = 0; i < boats.length; i++) {
      // local import avoided; use validate's free count only as a gate later.
      void mask;
    }
    pairs.sort((a, b) => {
      const af = rayClearOfLater(level, a.iced, a.partner) ? 1 : 0;
      const bf = rayClearOfLater(level, b.iced, b.partner) ? 1 : 0;
      return bf - af;
    });
    const usedI = new Set();
    const usedP = new Set();
    let tied = 0;
    for (const pair of pairs) {
      if (tied >= spec.ice) break;
      if (usedI.has(pair.iced) || usedP.has(pair.partner) || usedI.has(pair.partner)) continue;
      boats[pair.iced].tie = pair.partner;
      const trial = validate(level);
      if (!trial.ok || trial.free < spec.free[0] || trial.free > spec.free[1]) {
        delete boats[pair.iced].tie;
        continue;
      }
      usedI.add(pair.iced);
      usedP.add(pair.partner);
      tied++;
    }
    if (tied !== spec.ice) return null;
  }

  paintHues(level);
  const report = validate(level);
  if (!report.ok) return null;
  if (report.free < spec.free[0] || report.free > spec.free[1]) return null;
  if (report.chain < spec.chain) return null;
  if (report.dirs < spec.dirs) return null;
  if (report.longs < spec.longs) return null;
  if (spec.gap && report.gaps < 1) return null;
  if (report.ties !== (spec.ice || 0)) return null;
  return level;
}

function rayClearOfLater(level, iced, partner) {
  const boat = level.boats[iced];
  const ray = [];
  const d = DIRS[boat.dir];
  let c = boat.c + d.c;
  let r = boat.r + d.r;
  while (c >= 0 && r >= 0 && c < level.cols && r < level.rows) {
    ray.push({ c, r });
    c += d.c;
    r += d.r;
  }
  for (const cell of ray) {
    for (let k = 0; k < level.boats.length; k++) {
      if (k === iced || k === partner) continue;
      if (k < iced) continue;
      for (const part of boatCells(level.boats[k])) {
        if (part.c === cell.c && part.r === cell.r) return false;
      }
    }
  }
  return true;
}

function generate(spec) {
  const rng = mulberry32(spec.seed);
  for (let i = 0; i < 400; i++) {
    const level = attempt(spec, rng);
    if (level) return level;
  }
  // A fresh stream from a bumped seed still stays fixed for this spec.
  const rng2 = mulberry32(spec.seed ^ 0x9e3779b9);
  for (let i = 0; i < 800; i++) {
    const level = attempt(spec, rng2);
    if (level) return level;
  }
  throw new Error("could not build " + spec.area + " boats=" + spec.boats + " seed=" + spec.seed);
}

function emit(levels) {
  const body = levels.map((level) => {
    const boats = level.boats.map((boat) => {
      const tie = boat.tie != null ? `, tie: ${boat.tie}` : "";
      return `{ c: ${boat.c}, r: ${boat.r}, len: ${boat.len}, dir: "${boat.dir}", hue: ${boat.hue}${tie} }`;
    });
    const blocks = (level.blocks || []).map((block) => `{ c: ${block.c}, r: ${block.r}, kind: "${block.kind}" }`);
    return `  {
    id: ${level.id},
    area: "${level.area}",
    cols: ${level.cols},
    rows: ${level.rows},
    boats: [
      ${boats.join(",\n      ")}
    ],
    blocks: [${blocks.join(", ")}]
  }`;
  }).join(",\n");

  return `// Built by make-levels.mjs. Levels are fixed; do not edit by hand.

export const AREAS = [
  {
    id: "bay",
    name: "Calm Bay",
    perk: "sun",
    perkName: "Sun bleach",
    hint: "Tap a boat and it sails straight ahead.",
    done: "Calm Bay is done. Sun bleach is yours."
  },
  {
    id: "dock",
    name: "Busy Dock",
    perk: "paint",
    perkName: "Dock paint",
    hint: "Rocks and buoys stay where they are.",
    done: "Busy Dock is done. Dock paint is yours."
  },
  {
    id: "ice",
    name: "Night Ice",
    perk: "moon",
    perkName: "Moon gloss",
    hint: "Tied boats wait until the other one leaves.",
    done: "That's the whole harbour. Moon gloss is yours."
  }
];

export const LEVELS = [
${body}
];
`;
}

const handLevels = HAND.map((def, index) => {
  try {
    return compile(def);
  } catch (error) {
    throw new Error("hand " + (index + 1) + ": " + error.message);
  }
});

const dockLate = DOCK_LATE.map((def, index) => {
  try {
    return compile(def);
  } catch (error) {
    throw new Error("dock late " + (index + 1) + ": " + error.message);
  }
});
const iceLate = ICE_LATE.map((def, index) => {
  try {
    return compile(def);
  } catch (error) {
    throw new Error("ice late " + (index + 1) + ": " + error.message);
  }
});

const ordered = [
  ...handLevels.slice(0, 12),
  ...dockLate,
  ...handLevels.slice(12),
  ...iceLate,
];

if (ordered.length !== 30) throw new Error("expected 30 levels, got " + ordered.length);

ordered.forEach((level, index) => {
  level.id = index + 1;
  const report = validate(level);
  const head = "L" + String(level.id).padStart(2, "0") + " " + level.area
    + " " + level.cols + "x" + level.rows
    + " boats=" + level.boats.length
    + " free=" + report.free
    + " chain=" + report.chain
    + " ties=" + report.ties
    + " blocks=" + report.blocks
    + " gaps=" + report.gaps;
  console.log(head);
  console.log(drawAscii(level));
  if (!report.ok) {
    console.log("FAIL", report.errors.join("; "));
    process.exitCode = 1;
  } else {
    console.log("solve " + report.solution.join(" "));
  }
  console.log("");
});

if (process.exitCode) {
  console.error("refusing to write levels.js");
  process.exit(1);
}

writeFileSync(new URL("./levels.js", import.meta.url), emit(ordered));
console.log("wrote levels.js");
