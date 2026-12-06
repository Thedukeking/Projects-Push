// Ledger. A 4 by 4 of digits. Each row and column has a sum,
// and a digit is not repeated along a line.

import { hashString, mulberry32 } from "./rng.js";

function shuffle(list, rng) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function canSum(count, need, blocked) {
  if (count === 0) return need === 0;
  if (need <= 0) return false;
  const avail = [];
  for (let digit = 1; digit <= 9; digit++) if (!blocked.has(digit)) avail.push(digit);
  if (avail.length < count) return false;
  let min = 0;
  let max = 0;
  for (let i = 0; i < count; i++) {
    min += avail[i];
    max += avail[avail.length - 1 - i];
  }
  return need >= min && need <= max;
}

export function solveLedger(puzzle, limit = 2) {
  const size = puzzle.size;
  const grid = puzzle.givens.map((row) => row.slice());
  const rowUsed = grid.map((row) => new Set(row.filter(Boolean)));
  const colUsed = Array.from({ length: size }, () => new Set());
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) if (grid[r][c]) colUsed[c].add(grid[r][c]);
  }
  const empties = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) if (!grid[r][c]) empties.push([r, c]);
  }
  let found = 0;
  let solution = null;

  function remain(line, across) {
    let count = 0;
    let sum = 0;
    for (let i = 0; i < size; i++) {
      const value = across ? grid[line][i] : grid[i][line];
      if (value) sum += value;
      else count++;
    }
    const target = across ? puzzle.rowSums[line] : puzzle.colSums[line];
    return { count, need: target - sum };
  }

  function options(r, c) {
    const row = remain(r, true);
    const col = remain(c, false);
    const out = [];
    for (let digit = 1; digit <= 9; digit++) {
      if (rowUsed[r].has(digit) || colUsed[c].has(digit)) continue;
      if (digit > row.need || digit > col.need) continue;
      const rowBlock = new Set(rowUsed[r]);
      rowBlock.add(digit);
      const colBlock = new Set(colUsed[c]);
      colBlock.add(digit);
      if (!canSum(row.count - 1, row.need - digit, rowBlock)) continue;
      if (!canSum(col.count - 1, col.need - digit, colBlock)) continue;
      out.push(digit);
    }
    return out;
  }

  function search(k) {
    if (found >= limit) return;
    if (k === empties.length) {
      found++;
      if (!solution) solution = grid.map((row) => row.slice());
      return;
    }
    let best = k;
    let bestOpts = null;
    for (let i = k; i < empties.length; i++) {
      const opts = options(empties[i][0], empties[i][1]);
      if (!opts.length) return;
      if (!bestOpts || opts.length < bestOpts.length) {
        best = i;
        bestOpts = opts;
        if (opts.length === 1) break;
      }
    }
    const swapped = empties[k];
    empties[k] = empties[best];
    empties[best] = swapped;
    const [r, c] = empties[k];
    for (const digit of bestOpts) {
      grid[r][c] = digit;
      rowUsed[r].add(digit);
      colUsed[c].add(digit);
      search(k + 1);
      rowUsed[r].delete(digit);
      colUsed[c].delete(digit);
      grid[r][c] = 0;
      if (found >= limit) break;
    }
    empties[best] = empties[k];
    empties[k] = swapped;
  }

  search(0);
  return { count: found, solution };
}

function fill(rng) {
  const size = 4;
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  const colUsed = Array.from({ length: size }, () => new Set());
  function place(pos) {
    if (pos === size * size) return true;
    const r = (pos / size) | 0;
    const c = pos % size;
    for (const digit of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng)) {
      if (grid[r].includes(digit) || colUsed[c].has(digit)) continue;
      grid[r][c] = digit;
      colUsed[c].add(digit);
      if (place(pos + 1)) return true;
      colUsed[c].delete(digit);
      grid[r][c] = 0;
    }
    return false;
  }
  return place(0) ? grid : null;
}

function hide(grid, rng) {
  const size = 4;
  const rowSums = grid.map((row) => row.reduce((sum, value) => sum + value, 0));
  const colSums = [0, 0, 0, 0];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) colSums[c] += grid[r][c];
  }
  const givens = grid.map((row) => row.slice());
  const cells = shuffle(Array.from({ length: 16 }, (_, i) => [(i / 4) | 0, i % 4]), rng);
  const target = 8 + ((rng() * 3) | 0);
  let hidden = 0;
  for (const [r, c] of cells) {
    if (hidden >= target) break;
    const prev = givens[r][c];
    givens[r][c] = 0;
    const result = solveLedger({ size, givens, rowSums, colSums }, 2);
    if (result.count === 1) hidden++;
    else givens[r][c] = prev;
  }
  if (hidden < 8 || hidden > 10) return null;
  for (let i = 0; i < size; i++) {
    let rowGiven = 0;
    let rowEmpty = 0;
    let colGiven = 0;
    let colEmpty = 0;
    for (let j = 0; j < size; j++) {
      if (givens[i][j]) rowGiven++;
      else rowEmpty++;
      if (givens[j][i]) colGiven++;
      else colEmpty++;
    }
    if (!rowGiven || !rowEmpty || !colGiven || !colEmpty) return null;
  }
  return {
    size,
    givens: givens.map((row) => row.slice()),
    rowSums,
    colSums,
    solution: grid.map((row) => row.slice()),
  };
}

const cache = new Map();

export function dailyLedger(dateStr) {
  if (cache.has(dateStr)) return cache.get(dateStr);
  const rng = mulberry32(hashString("ledger|" + dateStr));
  for (let attempt = 0; attempt < 40; attempt++) {
    const grid = fill(rng);
    if (!grid) continue;
    const puzzle = hide(grid, rng);
    if (!puzzle) continue;
    cache.set(dateStr, puzzle);
    return puzzle;
  }
  throw new Error("No ledger for " + dateStr);
}

export function ledgerKey(puzzle) {
  return puzzle.givens.flat().join("") + ":" + puzzle.rowSums.join(",") + ":" + puzzle.colSums.join(",");
}

export function ledgerStars(mistakes, hints) {
  const toll = (mistakes || 0) + (hints || 0);
  if (toll <= 0) return 3;
  if (toll <= 2) return 2;
  return 1;
}

export function legalDigits(puzzle, grid, r, c) {
  const size = puzzle.size;
  const rowUsed = new Set();
  const colUsed = new Set();
  let rowSum = 0;
  let colSum = 0;
  let rowEmpty = 0;
  let colEmpty = 0;
  for (let i = 0; i < size; i++) {
    if (i !== c && grid[r][i]) {
      rowUsed.add(grid[r][i]);
      rowSum += grid[r][i];
    } else if (i !== c) rowEmpty++;
    if (i !== r && grid[i][c]) {
      colUsed.add(grid[i][c]);
      colSum += grid[i][c];
    } else if (i !== r) colEmpty++;
  }
  const rowNeed = puzzle.rowSums[r] - rowSum;
  const colNeed = puzzle.colSums[c] - colSum;
  const out = [];
  for (let digit = 1; digit <= 9; digit++) {
    if (rowUsed.has(digit) || colUsed.has(digit)) continue;
    if (digit > rowNeed || digit > colNeed) continue;
    const rowBlock = new Set(rowUsed);
    rowBlock.add(digit);
    const colBlock = new Set(colUsed);
    colBlock.add(digit);
    if (!canSum(rowEmpty, rowNeed - digit, rowBlock)) continue;
    if (!canSum(colEmpty, colNeed - digit, colBlock)) continue;
    out.push(digit);
  }
  return out;
}
