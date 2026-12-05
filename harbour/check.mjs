// Re-solves every shipped level. Run with: node check.mjs

import { AREAS, LEVELS } from "./levels.js";
import { boatsTouch, fullMask, solve, trace, validate } from "./logic.js";

let failed = 0;

function fail(msg) {
  failed++;
  console.error("FAIL " + msg);
}

if (AREAS.length !== 3) fail("expected 3 areas");
if (LEVELS.length !== 30) fail("expected 30 levels, got " + LEVELS.length);

for (const area of AREAS) {
  const count = LEVELS.filter((level) => level.area === area.id).length;
  if (count !== 10) fail(area.id + " has " + count + " levels");
}

const stuck = {
  cols: 4,
  rows: 1,
  blocks: [],
  boats: [
    { c: 1, r: 0, len: 2, dir: "E", hue: 0 },
    { c: 2, r: 0, len: 2, dir: "W", hue: 1 },
  ],
};
if (solve(stuck) !== null) fail("facing pair should be unsolvable");

for (const level of LEVELS) {
  const report = validate(level);
  const tag = "L" + level.id;
  if (level.id < 1 || level.id > 30) fail(tag + " bad id");
  if (!report.ok) fail(tag + " " + report.errors.join("; "));
  if (!report.solution || report.solution.length !== level.boats.length) {
    fail(tag + " solution length");
  }
  for (let i = 0; i < level.boats.length; i++) {
    const boat = level.boats[i];
    if (boat.tie == null) continue;
    if (!boatsTouch(boat, level.boats[boat.tie])) fail(tag + " tie is not beside its boat");
  }
  let mask = fullMask(level);
  for (const index of report.solution || []) {
    if (trace(level, mask, index).type !== "clear") fail(tag + " step " + index + " is not clear");
    mask &= ~(1 << index);
  }
  if (mask !== 0) fail(tag + " did not clear");
}

function tied(level) {
  return level.boats.map((boat, index) => ({ boat, index })).filter((item) => item.boat.tie != null);
}

const l1 = LEVELS[0];
if (validate(l1).free !== l1.boats.length) fail("L1 should be all clear taps");

const l2 = LEVELS[1];
if (validate(l2).free >= l2.boats.length) fail("L2 should include a blocked boat");

const l11 = LEVELS[10];
if (!l11.blocks.some((block) => block.kind === "rock")) fail("L11 needs a rock");

const l12 = LEVELS[11];
if (!l12.blocks.some((block) => block.kind === "rock")) fail("L12 needs a rock");
if (!l12.blocks.some((block) => block.kind === "buoy")) fail("L12 needs a buoy");

const l21 = LEVELS[20];
const ties21 = tied(l21);
if (ties21.length !== 1) fail("L21 should teach one tie");
{
  const item = ties21[0];
  const mask = fullMask(l21);
  if (trace(l21, mask, item.index).type !== "tie") fail("L21 tied boat should wait");
  if (trace(l21, mask, item.boat.tie).type !== "clear") fail("L21 partner should be free");
  const gone = mask & ~(1 << item.boat.tie);
  if (trace(l21, gone, item.index).type !== "clear") fail("L21 tied boat should leave once the partner does");
}

const l22 = LEVELS[21];
const ties22 = tied(l22);
if (ties22.length !== 1) fail("L22 should have one tie");
{
  const item = ties22[0];
  const mask = fullMask(l22);
  if (trace(l22, mask, item.boat.tie).type === "clear") fail("L22 partner should not be free yet");
  const gone = mask & ~(1 << item.boat.tie);
  if (trace(l22, gone, item.index).type !== "clear") fail("L22 tied boat should have a clear lane");
}

const l30 = LEVELS[29];
if (l30.area !== "ice") fail("L30 should be night ice");
if (tied(l30).length < 2) fail("L30 should use more than one tie");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}

console.log("30 levels solvable");
for (const area of AREAS) {
  const levels = LEVELS.filter((level) => level.area === area.id);
  const chains = levels.map((level) => validate(level).chain);
  console.log(area.name + " chain " + Math.min(...chains) + "-" + Math.max(...chains));
}
