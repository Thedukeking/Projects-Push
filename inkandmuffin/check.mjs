import { CAMPAIGN, DAILIES, MEADOW, POND, dailyForKey } from "./levels.mjs";
import { parse, solve, playDirs, slide, initialState, won, starsFor, DIRS } from "./solver.mjs";
import { blankWear, buyItem, equipItem, takeOff, claimDay, canClaim, avatarSrc } from "./js/catalog.mjs";
import { LAYOUT_WIDTHS, layoutProblems } from "./js/maplayout.mjs";

const DIR = Object.fromEntries(DIRS.map((d) => [d.id, d]));
let failed = 0;

function assert(cond, msg) {
  if (!cond) {
    failed++;
    console.error("FAIL", msg);
  }
}

function avg(xs) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

// Movement rules.
{
  const level = parse({
    id: "wall",
    zone: "meadow",
    par: 1,
    rows: ["C.B", "...", "I.M"],
  });
  const next = slide(level, initialState(level), DIR.U);
  assert(next.ix === 0 && next.iy === 0, "Ink should stop on the cushion");
  assert(next.mx === 2 && next.my === 0, "Muffin should stop on the basket");
  assert(won(level, next), "stopping on both homes wins");
  const side = slide(level, initialState(level), DIR.L);
  assert(!won(level, side), "a side swipe is not a win");
  assert(!side.moved || side.ix === 0, "Ink is already at the left edge");
}

{
  const level = parse({
    id: "pass",
    zone: "meadow",
    par: 1,
    rows: ["...", "IC.", "..M", ".B."],
  });
  const next = slide(level, initialState(level), DIR.R);
  assert(next.ix !== level.cushion.x || next.iy !== level.cushion.y, "sliding over the cushion does not count");
  assert(!won(level, next), "passing a home is not a win");
}

{
  const level = parse({
    id: "block",
    zone: "meadow",
    par: 1,
    rows: ["C.B", "M#.", "I.."],
  });
  const next = slide(level, initialState(level), DIR.U);
  assert(next.mx === 0 && next.my === 0, "Muffin slides up to the edge");
  assert(next.ix === 0 && next.iy === 1, "Ink stops behind Muffin");
}

{
  const level = parse({
    id: "lily",
    zone: "pond",
    par: 1,
    rows: ["C..B", "L...", "I..M"],
  });
  const next = slide(level, initialState(level), DIR.U);
  assert(next.sunk !== 0, "a lily sinks once Ink leaves it");
  assert(level.tiles[1][0] === "L", "the board itself stays a lily");
}

{
  const level = parse({
    id: "handoff",
    zone: "pond",
    par: 1,
    rows: ["C...", "L...", "I...", "M.B."],
  });
  const mid = slide(level, initialState(level), DIR.U);
  const onLily = mid.my === 1 && mid.mx === 0;
  assert(onLily, "Muffin should end on the lily Ink left");
  assert(mid.sunk === 0, "a lily stays while the other pet is standing on it");
}

function pickedBerries(level, state, dir) {
  return slide(level, state, dir).frames.flatMap((frame) => frame.berries);
}

{
  const level = parse({
    id: "berry",
    zone: "meadow",
    par: 1,
    rows: ["C.B", "*..", "I.M"],
  });
  const got = pickedBerries(level, initialState(level), DIR.U);
  assert(got.length === 1 && got[0] === level.berries[0], "Ink collects a berry she slides over");
}

{
  const level = parse({
    id: "muffin-pass",
    zone: "meadow",
    par: 1,
    rows: ["C...B", ".....", "I.*.M"],
  });
  const next = slide(level, initialState(level), DIR.L);
  const got = next.frames.flatMap((frame) => frame.berries);
  assert(next.mx !== 2, "Muffin should slide past the berry");
  assert(got.includes(level.berries[0]), "Muffin collects a berry he only passes over");
}

{
  const level = parse({
    id: "muffin-stop",
    zone: "meadow",
    par: 1,
    rows: ["CB.", "...", "M*#", "I.."],
  });
  const next = slide(level, initialState(level), DIR.R);
  const got = next.frames.flatMap((frame) => frame.berries);
  assert(next.mx === 1 && next.my === 2, "Muffin should stop on the berry");
  assert(got.includes(level.berries[0]), "stopping on a berry collects it");
}

{
  const level = parse({
    id: "one-blocked",
    zone: "meadow",
    par: 1,
    rows: ["C.B", "...", "I*M"],
  });
  const next = slide(level, initialState(level), DIR.R);
  const got = next.frames.flatMap((frame) => frame.berries);
  assert(!next.frames.some((frame, i) => i > 0 && frame.mx !== next.frames[0].mx), "Muffin is blocked and stays put");
  assert(got.includes(level.berries[0]), "Ink still collects when Muffin is blocked");
}

{
  const level = parse({
    id: "both-berries",
    zone: "meadow",
    par: 1,
    rows: ["C..B", "*..*", "I..M"],
  });
  const got = pickedBerries(level, initialState(level), DIR.U);
  assert(got.length === 2, "both pets collect the berries they cross");
}

{
  const level = parse({ id: "still", zone: "meadow", par: 1, rows: ["IM.", "C.B"] });
  const next = slide(level, initialState(level), DIR.L);
  assert(!next.moved, "a blocked swipe does nothing");
}

assert(starsFor(4, 4) === 3, "par is 3 stars");
assert(starsFor(6, 4) === 2, "par+2 is 2 stars");
assert(starsFor(7, 4) === 1, "slower is 1 star");

const all = [...CAMPAIGN, ...DAILIES];
const rows = [];

for (const def of all) {
  const level = parse(def);
  assert(level.lilies.length <= 12, `${def.id} has too many lilies`);
  assert(level.ink.x !== level.muffin.x || level.ink.y !== level.muffin.y, `${def.id} pets overlap`);
  const sol = solve(level);
  assert(sol, `${def.id} is unsolvable`);
  if (!sol) continue;
  assert(sol.par === def.par, `${def.id} par is ${sol.par}, file says ${def.par} (${sol.dirs.join("")})`);
  const played = playDirs(level, sol.dirs);
  assert(played.won, `${def.id} solution does not win`);
  assert(sol.par >= 1 && sol.par <= 12, `${def.id} par ${sol.par} is out of range`);
  if (level.lilies.length) {
    const flat = parse({ ...def, rows: def.rows.map((r) => r.replaceAll("L", ".")) });
    const alt = solve(flat);
    rows.push({ id: def.id, par: sol.par, dirs: sol.dirs.join(""), alt: alt ? alt.par : null, zone: def.zone });
  } else {
    rows.push({ id: def.id, par: sol.par, dirs: sol.dirs.join(""), alt: null, zone: def.zone });
  }
}

const meadow = rows.filter((r) => r.id.startsWith("m"));
const pond = rows.filter((r) => r.id.startsWith("p"));
assert(meadow.length >= 10 && meadow.length <= 12, "meadow size");
assert(pond.length >= 8 && pond.length <= 10, "pond size");
assert(meadow[0].par <= 2, "first level is a short swipe");
assert(avg(meadow.slice(0, 4).map((r) => r.par)) < avg(meadow.slice(-4).map((r) => r.par)), "meadow ramps");
assert(avg(pond.slice(0, 3).map((r) => r.par)) < avg(pond.slice(-3).map((r) => r.par)), "pond ramps");
const pars = CAMPAIGN.map((l) => l.par);
const third = Math.floor(pars.length / 3);
assert(avg(pars.slice(0, third)) < avg(pars.slice(-third)), "campaign ramps");
assert(meadow.at(-1).par > meadow[0].par, "meadow finale is harder than the start");
assert(pond.at(-1).par > pond[0].par, "pond finale is harder than the start");

const sinkMatters = pond.filter((r) => r.alt === null || r.alt !== r.par);
assert(sinkMatters.length >= 3, "several pond levels change if lilies never sink");

const seen = new Set();
for (let n = 0; n < 40; n++) {
  const key = `2026-01-${String((n % 28) + 1).padStart(2, "0")}`;
  seen.add(dailyForKey(key).id);
}
assert(seen.size >= 4, "dailies vary by date");

{
  const start = { ...blankWear(), berries: 5, streak: 0, claims: {} };
  const poor = buyItem({ ...start, berries: 0 }, "beanie");
  assert(!poor.ok && poor.reason === "berries", "beanie needs berries");
  const bought = buyItem(start, "beanie");
  assert(bought.ok && bought.state.berries === 3 && bought.state.owned.beanie, "beanie costs 2");
  const again = buyItem(bought.state, "beanie");
  assert(!again.ok && again.reason === "owned", "beanie is bought once");
  const streakLock = buyItem(start, "flower");
  assert(!streakLock.ok && streakLock.reason === "streak", "flower crown is not for sale");
  const worn = equipItem(bought.state, "ink", "beanie");
  assert(worn.ok && worn.state.equip.ink.head === "beanie", "beanie equips on the head");
  assert(avatarSrc("ink", worn.state.equip.ink) === "art/avatars/ink/ink_beanie_scarf_none.webp", "avatar name follows the outfit");
  const bare = takeOff(worn.state, "ink", "neck");
  assert(bare.equip.ink.neck === "none", "a slot can come off");
  assert(!canClaim(start, 1), "day 1 waits for a streak");
  const day1 = claimDay({ ...start, streak: 1 }, 1);
  assert(day1.ok && day1.state.berries === 7 && day1.state.claims[1], "day 1 pays 2 berries");
  assert(!claimDay(day1.state, 1).ok, "day 1 is claimed once");
  assert(!canClaim({ ...start, streak: 1 }, 3), "day 3 stays locked on day 1");
  const day3 = claimDay({ ...start, streak: 3 }, 3);
  assert(day3.ok && day3.state.owned.flower, "day 3 gives the flower crown");
  const day10 = claimDay({ ...start, streak: 10, owned: { ...start.owned } }, 10);
  assert(day10.ok && day10.state.owned.crown, "day 10 gives the gold crown");
}

for (const width of LAYOUT_WIDTHS) {
  const problems = layoutProblems(width);
  assert(problems.length === 0, problems[0] || `map signs clear nodes at ${width}`);
}

console.log("id   par  solution");
for (const r of rows) {
  const extra = r.alt === null ? "" : r.alt === r.par ? "  lily cosmetic" : `  lily matters (open ${r.alt ?? "no"})`;
  console.log(`${r.id.padEnd(4)} ${String(r.par).padStart(3)}  ${r.dirs}${extra}`);
}
console.log(
  `\nmeadow ${meadow.length} avg ${avg(meadow.map((r) => r.par)).toFixed(1)}  pond ${pond.length} avg ${avg(pond.map((r) => r.par)).toFixed(1)}`
);

if (failed) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall checks passed");
