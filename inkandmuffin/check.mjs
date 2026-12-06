// Verifies the next 60 puzzle days. Run: node inkandmuffin/check.mjs

import { LAUNCH, addDays, londonDate } from "./js/date.js";
import { assess, boardKey, dailyCastOff, fullMask, trace } from "./js/castoff.js";
import { chainStars, dailyChain, isWord, oneApart } from "./js/chain.js";
import { dailyLedger, ledgerKey, ledgerStars, legalDigits, solveLedger } from "./js/ledger.js";
import {
  advanceStreak,
  fullSetCrumbs,
  grantFreeze,
  retryAvailable,
  solveCrumbs,
  streakMultiplier,
} from "./js/economy.js";
import { sanitize } from "./js/storage.js";

const days = 60;
const start = londonDate() > LAUNCH ? londonDate() : LAUNCH;
let failed = 0;

function fail(message) {
  failed++;
  console.error("FAIL " + message);
}

const castKeys = new Set();
const chainKeys = new Set();
const ledgerKeys = new Set();
const lengths = { 4: 0, 5: 0 };
const chains = [];
const pars = [];
const empties = [];

for (let i = 0; i < days; i++) {
  const date = addDays(start, i);

  let level;
  try {
    level = dailyCastOff(date);
  } catch (error) {
    fail(date + " cast off " + error.message);
    continue;
  }
  const again = dailyCastOff(date);
  if (boardKey(again) !== boardKey(level)) fail(date + " cast off not stable");
  const report = assess(level);
  if (!report.ok) fail(date + " cast off unsolvable");
  if (level.cols !== 6 || level.rows !== 6) fail(date + " cast off grid");
  if (level.boats.length < 6 || level.boats.length > 7) fail(date + " cast off boat count");
  if (report.chain < 3 || report.chain > 5) fail(date + " cast off chain " + report.chain);
  if (report.free < 1 || report.free > 2) fail(date + " cast off free " + report.free);
  if (report.dirs < 3) fail(date + " cast off directions");
  if (report.longs < 1) fail(date + " cast off needs a long boat");
  let mask = fullMask(level);
  for (const index of report.solution) {
    if (trace(level, mask, index).type !== "clear") fail(date + " cast off step blocked");
    mask &= ~(1 << index);
  }
  if (mask !== 0) fail(date + " cast off did not clear");
  const key = boardKey(level);
  if (castKeys.has(key)) fail(date + " cast off repeats an earlier board");
  castKeys.add(key);
  chains.push(report.chain);

  let chain;
  try {
    chain = dailyChain(date);
  } catch (error) {
    fail(date + " chain " + error.message);
    continue;
  }
  if (dailyChain(date).path.join() !== chain.path.join()) fail(date + " chain not stable");
  if (chain.length !== 4 && chain.length !== 5) fail(date + " chain length");
  if (chain.start.length !== chain.length || chain.end.length !== chain.length) fail(date + " chain word size");
  if (!isWord(chain.start) || !isWord(chain.end)) fail(date + " chain word missing");
  if (chain.par < 4 || chain.par > 6) fail(date + " chain par " + chain.par);
  if (chain.path.length !== chain.par + 1) fail(date + " chain path length");
  if (chain.path[0] !== chain.start || chain.path[chain.path.length - 1] !== chain.end) fail(date + " chain ends");
  const seen = new Set();
  for (let s = 0; s < chain.path.length; s++) {
    const word = chain.path[s];
    if (!isWord(word)) fail(date + " chain step not a word " + word);
    if (seen.has(word)) fail(date + " chain repeats " + word);
    seen.add(word);
    if (s > 0 && !oneApart(chain.path[s - 1], word)) fail(date + " chain jump");
  }
  const pair = chain.start + ">" + chain.end;
  if (chainKeys.has(pair)) fail(date + " chain repeats a pair");
  chainKeys.add(pair);
  lengths[chain.length]++;
  pars.push(chain.par);
  if (chainStars(chain.par, chain.par) !== 3) fail("chain stars at par");
  if (chainStars(chain.par + 2, chain.par) !== 2) fail("chain stars over par");

  let ledger;
  try {
    ledger = dailyLedger(date);
  } catch (error) {
    fail(date + " ledger " + error.message);
    continue;
  }
  if (ledgerKey(dailyLedger(date)) !== ledgerKey(ledger)) fail(date + " ledger not stable");
  if (ledger.size !== 4) fail(date + " ledger size");
  let empty = 0;
  for (let r = 0; r < 4; r++) {
    const rowDigits = new Set();
    const colDigits = new Set();
    let rowSum = 0;
    let colSum = 0;
    let rowGiven = 0;
    let rowEmpty = 0;
    let colGiven = 0;
    let colEmpty = 0;
    for (let c = 0; c < 4; c++) {
      const given = ledger.givens[r][c];
      const solved = ledger.solution[r][c];
      const down = ledger.solution[c][r];
      if (given && given !== solved) fail(date + " ledger given disagrees");
      if (!given) {
        empty++;
        rowEmpty++;
      } else rowGiven++;
      if (solved < 1 || solved > 9) fail(date + " ledger digit");
      if (rowDigits.has(solved)) fail(date + " ledger row repeat");
      rowDigits.add(solved);
      rowSum += solved;
      if (colDigits.has(down)) fail(date + " ledger column repeat");
      colDigits.add(down);
      colSum += down;
      if (ledger.givens[c][r]) colGiven++;
      else colEmpty++;
    }
    if (rowSum !== ledger.rowSums[r]) fail(date + " ledger row sum");
    if (colSum !== ledger.colSums[r]) fail(date + " ledger col sum");
    if (!rowGiven || !rowEmpty || !colGiven || !colEmpty) fail(date + " ledger line balance");
  }
  if (empty < 8 || empty > 10) fail(date + " ledger empties " + empty);
  const solved = solveLedger(ledger, 2);
  if (solved.count !== 1) fail(date + " ledger solutions " + solved.count);
  const flatA = solved.solution.flat().join();
  const flatB = ledger.solution.flat().join();
  if (flatA !== flatB) fail(date + " ledger solution mismatch");
  const lkey = ledgerKey(ledger);
  if (ledgerKeys.has(lkey)) fail(date + " ledger repeats");
  ledgerKeys.add(lkey);
  empties.push(empty);
  if (ledgerStars(0, 0) !== 3 || ledgerStars(1, 1) !== 2 || ledgerStars(3, 0) !== 1) {
    fail("ledger stars");
  }
  const grid = ledger.givens.map((row) => row.slice());
  const holes = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) if (!grid[r][c]) holes.push([r, c]);
  }
  while (holes.length) {
    const index = holes.findIndex(([r, c]) => legalDigits(ledger, grid, r, c).includes(ledger.solution[r][c]));
    if (index < 0) {
      fail(date + " ledger solution cannot be entered");
      break;
    }
    const [r, c] = holes.splice(index, 1)[0];
    grid[r][c] = ledger.solution[r][c];
  }
}

if (lengths[4] < 8 || lengths[5] < 8) fail("both word lengths should show up, got " + JSON.stringify(lengths));

if (solveCrumbs(3, false, 0) !== 5) fail("crumbs for a clean solve");
if (solveCrumbs(3, true, 10) !== 2) fail("archive crumbs ignore streak");
if (solveCrumbs(0, false, 4) !== 0) fail("a miss earns nothing");
if (streakMultiplier(10) !== 0.5) fail("streak cap");
if (streakMultiplier(9) !== 0.4) fail("streak step");
if (fullSetCrumbs(true, 4) !== 0) fail("archive full set");
if (fullSetCrumbs(false, 0) !== 4) fail("full set bonus");

const streak = { streak: 0, bestStreak: 0, freeze: 1, freezeWeek: "x", lastStreakDate: null };
grantFreeze(streak, start);
advanceStreak(streak, start);
if (streak.streak !== 1) fail("first streak");
advanceStreak(streak, addDays(start, 2));
if (streak.streak !== 2 || streak.freeze !== 0) fail("freeze should cover one missed day");
advanceStreak(streak, addDays(start, 5));
if (streak.streak !== 1) fail("a longer gap resets");
if (streak.bestStreak < 2) fail("best streak");
if (retryAvailable({ retryTokens: 0 }) !== false) fail("retry hook should stay closed");
if (retryAvailable({ retryTokens: 1 }) !== true) fail("retry hook should notice a token");

const migrated = sanitize({
  crumbs: "nope",
  mute: 1,
  owned: ["helper-owl", 4],
  days: { bad: {}, "2026-12-06": { castoff: { status: "solved", stars: 9, awarded: 4 } } },
});
if (migrated.v !== 1 || migrated.crumbs !== 0) fail("migration crumbs");
if (!migrated.owned.includes("helper-ink") || !migrated.owned.includes("helper-owl")) fail("migration owned");
if (!migrated.mute) fail("migration mute");
if (!migrated.days["2026-12-06"] || migrated.days["2026-12-06"].castoff.stars !== 3) fail("migration day");
if (migrated.days.bad) fail("migration dropped a bad date");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}

function span(list) {
  return Math.min(...list) + "-" + Math.max(...list);
}

console.log("60 days from " + start + " are fair");
console.log("cast off chain depth " + span(chains));
console.log("chain lengths 4:" + lengths[4] + " 5:" + lengths[5] + " par " + span(pars));
console.log("ledger empties " + span(empties));
