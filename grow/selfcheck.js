"use strict";

/* node grow/selfcheck.js — proves the Vine House is solvable without perks. */
const E = require("./engine.js");
const Econ = require("./economy.js");
const RAW = require("./levels.js");

let failed = 0;
function expect(cond, msg) {
  if (!cond) {
    failed++;
    console.error("FAIL", msg);
  }
}

function trapScore(level) {
  const start = E.initialPos(level);
  const kOf = (p) => p.mask + ":" + p.x + "," + p.y + ":" + p.pulse;
  const states = new Map([[kOf(start), start]]);
  const edges = new Map();
  const q = [start];
  let h = 0;
  while (h < q.length) {
    const p = q[h++];
    const k = kOf(p);
    if (edges.has(k)) continue;
    const outs = [];
    for (const dir of E.DIR_LIST) {
      const sim = E.simulate(level, p, dir);
      if (!sim.ok) {
        outs.push(null);
        continue;
      }
      const np = { mask: sim.mask, x: sim.x, y: sim.y, pulse: sim.pulse };
      const nk = kOf(np);
      outs.push(nk);
      if (!states.has(nk)) {
        states.set(nk, np);
        q.push(np);
      }
    }
    edges.set(k, outs);
  }
  const good = new Set();
  for (const [k, p] of states) if (p.mask === level.fullMask) good.add(k);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [k, outs] of edges) {
      if (good.has(k)) continue;
      if (outs.some((to) => to && good.has(to))) {
        good.add(k);
        changed = true;
      }
    }
  }
  let soft = 0;
  let minTrap = 99;
  for (const [k, p] of states) {
    const rem = level.targets.length - E.popcount(p.mask);
    const outs = edges.get(k) || [];
    let g = 0;
    let s = 0;
    let legal = 0;
    for (const to of outs) {
      if (!to) continue;
      legal++;
      if (good.has(to)) g++;
      else s++;
    }
    if (good.has(k) && g && s) soft++;
    if (!good.has(k) && rem > 0 && legal === 0 && rem < minTrap) minTrap = rem;
  }
  return { good: good.has(kOf(start)), soft: soft, minTrap: minTrap };
}

{
  const level = E.prepare({
    id: "burst",
    cadence: [1],
    rows: ["###", "S##"],
    bonuses: [{ x: 1, y: 1, kind: "burst" }],
  });
  const sim = E.simulate(level, E.initialPos(level), "E");
  expect(sim.ok && sim.cells.length === 2 && sim.burst, "burst extends");
}
{
  const level = E.prepare({
    id: "branch",
    cadence: [1],
    rows: [".#", "S#"],
    bonuses: [{ x: 1, y: 1, kind: "branch", dx: 0, dy: -1 }],
  });
  const sim = E.simulate(level, E.initialPos(level), "E");
  expect(sim.ok && sim.extras.length === 1 && E.isWin(level, sim), "branch fills");
}
{
  const level = E.prepare({ id: "stone", cadence: [2], rows: ["S#X"] });
  const sim = E.simulate(level, E.initialPos(level), "E");
  expect(!sim.ok && sim.fail === "stone", "stone blocks");
}

const levels = RAW.map((d) => E.prepare(d));
expect(levels.length === 6, "six levels");
let dewTiles = 0;
levels.forEach((level, i) => {
  const path = E.solve(level, E.initialPos(level));
  expect(!!path && path.length > 0, level.id + " solves");
  const score = trapScore(level);
  expect(score.good, level.id + " start is winning");
  expect(score.minTrap <= 2, level.id + " can end within 2 beds (" + score.minTrap + ")");
  expect(score.soft >= 1, level.id + " has a real wrong turn");
  let pos = E.initialPos(level);
  let burst = false;
  let branches = 0;
  let dew = 0;
  path.forEach((dir) => {
    const sim = E.simulate(level, pos, dir);
    expect(sim.ok, level.id + " path step " + dir);
    burst = burst || !!sim.burst;
    branches += sim.extras.length;
    dew += sim.dew.length;
    pos = { mask: sim.mask, x: sim.x, y: sim.y, pulse: sim.pulse };
  });
  expect(E.isWin(level, pos), level.id + " path blooms");
  if (level.bonuses.some((b) => b.kind === "burst")) expect(burst, level.id + " sunseed triggers");
  if (level.bonuses.some((b) => b.kind === "branch")) expect(branches > 0, level.id + " blossom fills");
  dewTiles += level.bonuses.filter((b) => b.kind === "dew").length;
  expect(level.cost <= level.reward, level.id + " reward covers a clear");
  if (i > 0) expect(level.cost >= levels[i - 1].cost, "costs do not drop");
  console.log(level.id, path.join(""), "moves", path.length, "trap", score.minTrap, "soft", score.soft);
});
expect(dewTiles >= 3, "at least 3 dew tiles");

{
  const save = Econ.defaultSave(0);
  Econ.reconcile(save, Econ.INTERVAL * 3);
  expect(save.credits === 10, "refill stops at soft cap, got " + save.credits);
  Econ.spend(save, 4, Econ.INTERVAL * 3);
  expect(save.credits === 6, "spend");
  Econ.reconcile(save, Econ.INTERVAL * 3 + Econ.INTERVAL);
  expect(save.credits === 7, "one credit returns");
  Econ.addCredits(save, 40, 0);
  expect(save.credits === Econ.HARD_MAX, "hard max");
  save.cleared["vine-1"] = true;
  const g1 = Econ.syncUnlocks(save);
  const g2 = Econ.syncUnlocks(save);
  expect(g1.indexOf("secondChance") >= 0 && save.perks.secondChance === 1, "unlock once");
  expect(g2.length === 0, "no double unlock");
}

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("selfcheck ok");
