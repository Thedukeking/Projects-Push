import { SETTINGS, chainMax, dropChains, genLevels, sideRate } from "./settings.js";

// Old tier -> new tier, by the piece you already had. Removed paint pots land on the nearest pot that stayed.
const CHAIN_SHIFT = {
  yarn: [0, 1, 2, 3, 4, 5, 7, 8, 9, 10],
  sticks: [0, 1, 2, 3, 4, 5, 6, 7, 9, 10],
  paint: [0, 1, 2, 3, 6, 6, 8, 8, 9],
  xmas: [0, 1, 2, 3, 6, 7, 8, 10],
  ginger: [0, 1, 2, 4, 5, 6, 7],
  snow: [0, 1, 2, 4, 5, 6, 7],
};

export function shiftTier(chain, tier) {
  const map = CHAIN_SHIFT[chain];
  if (!map || !tier) return tier;
  return map[tier] || tier;
}

export function migrateCell(cell) {
  if (!cell || cell.kind || !cell.chain || cell.chain === "wild" || !CHAIN_SHIFT[cell.chain]) return cell;
  return { ...cell, tier: shiftTier(cell.chain, cell.tier) };
}

export function migrateDiscovered(discovered) {
  const next = { ...discovered };
  for (const chain of Object.keys(CHAIN_SHIFT)) {
    const seen = discovered[chain] || 0;
    let top = 0;
    for (let tier = 1; tier <= seen; tier += 1) top = Math.max(top, shiftTier(chain, tier));
    next[chain] = top;
  }
  return next;
}

export function needXp(level) {
  return SETTINGS.level.base + Math.max(0, (level || 1) - 1) * SETTINGS.level.step;
}

export function seedLevel(state) {
  let seen = 0;
  for (const n of Object.values(state.discovered || {})) seen += n || 0;
  const built = Object.values(state.stages || {}).reduce((sum, n) => sum + (n || 0), 0);
  state.level = Math.max(1, Math.min(15, 1 + Math.floor(seen / 6) + Math.floor(built / 3)));
  state.xp = 0;
}

export function ensureBaskets(state) {
  const found = state.foundBaskets && state.foundBaskets.length ? state.foundBaskets.slice() : ["yarn"];
  state.foundBaskets = found;
  const hold = [...(state.board || []), ...(state.storage || [])];
  for (const chain of found) {
    if (hold.some((cell) => cell && cell.kind === "basket" && cell.chain === chain)) continue;
    const piece = { kind: "basket", chain, level: 1 };
    const spot = (state.board || []).findIndex((cell) => !cell);
    if (spot >= 0) {
      state.board[spot] = piece;
      hold.push(piece);
      continue;
    }
    const slot = (state.storage || []).findIndex((cell) => !cell);
    if (slot >= 0) {
      state.storage[slot] = piece;
      hold.push(piece);
    }
  }
}

export function coverFreshRows(board, fromIndex) {
  for (let i = fromIndex; i < board.length; i += 1) {
    if (!board[i]) board[i] = { kind: "cover" };
  }
}

export function samePlay(a, b) {
  if (!a || !b || a.kind === "cover" || b.kind === "cover" || a.kind === "bubble" || b.kind === "bubble") return false;
  if (a.kind === "basket" && b.kind === "basket") return a.chain === b.chain && (a.level || 1) === (b.level || 1) && (a.level || 1) < genLevels(a.chain);
  if (a.kind === "sock" && b.kind === "sock") return a.tier === 1 && b.tier === 1;
  if (a.kind === "gift" && b.kind === "gift") return a.tier === b.tier && a.tier < 3;
  if (a.kind || b.kind || !a.chain || !b.chain) return false;
  if (a.chain === "wild" && b.chain === "wild") return false;
  if (a.chain === "wild") return b.tier >= 1 && b.tier <= SETTINGS.wildMaxTier && b.tier < chainMax(b.chain);
  if (b.chain === "wild") return a.tier >= 1 && a.tier <= SETTINGS.wildMaxTier && a.tier < chainMax(a.chain);
  return a.chain === b.chain && a.tier === b.tier && a.tier < chainMax(a.chain);
}

export function playMerge(a, b) {
  if (a.kind === "basket") return { kind: "basket", chain: a.chain, level: a.level + 1 };
  if (a.kind === "sock") return { kind: "sock", tier: 2 };
  if (a.kind === "gift") return { kind: "gift", tier: a.tier + 1 };
  if (a.chain === "wild") return { chain: b.chain, tier: b.tier + 1 };
  if (b.chain === "wild") return { chain: a.chain, tier: a.tier + 1 };
  const def = SETTINGS.chains[a.chain];
  // Merging up to a main chain's first generator tier makes the generator itself.
  if (def && def.gen && a.tier + 1 >= def.gen) return { kind: "basket", chain: a.chain, level: 1 };
  return { chain: a.chain, tier: a.tier + 1 };
}

function freeSpot(state, prefer) {
  const cols = SETTINGS.board.cols;
  let best = -1;
  let score = 1e9;
  state.board.forEach((cell, index) => {
    if (cell) return;
    const col = index % cols;
    const row = Math.floor(index / cols);
    const s = row * 10 + Math.abs(col - prefer);
    if (s < score) {
      score = s;
      best = index;
    }
  });
  return best;
}

export function rollDrop(chain, level) {
  const row = SETTINGS.drops;
  const lv = Math.max(0, Math.min(2, (level || 1) - 1));
  const pair = dropChains(chain);
  const roll = Math.random();
  if (roll < row.sock[lv]) return { kind: "sock", tier: 1 };
  const useMain = !pair[1] || Math.random() >= sideRate(level);
  const picked = useMain ? pair[0] : pair[1];
  // Guidelines: every generator drops from Tier 1 upward and higher tiers widen the range.
  // A Tier 7 generator (level 1) drops tiers 1 and 2; each level above adds one more tier.
  let tier = 1;
  const tierRoll = Math.random();
  const top = Math.min(chainMax(picked), (level || 1) + 1);
  if (top >= 3 && tierRoll < row.tier3[lv]) tier = 3;
  else if (top >= 2 && tierRoll < row.tier3[lv] + row.tier2[lv]) tier = 2;
  return { chain: picked, tier };
}

export function nearestEmpty(cells, cols, from) {
  const br = Math.floor(from / cols);
  const bc = from % cols;
  let best = -1;
  let score = 1e9;
  cells.forEach((cell, index) => {
    if (cell) return;
    const row = Math.floor(index / cols);
    const col = index % cols;
    const dist = (row - br) ** 2 + (col - bc) ** 2;
    const tie = (br - row) * 0.02 + (bc - col) * 0.01;
    const next = dist + tie;
    if (next < score) {
      score = next;
      best = index;
    }
  });
  return best;
}

export function uncoverNear(cells, index, cols, rows) {
  const spots = [];
  const baskets = [];
  const col = index % cols;
  const row = Math.floor(index / cols);
  const neigh = [];
  if (col > 0) neigh.push(index - 1);
  if (col < cols - 1) neigh.push(index + 1);
  if (row > 0) neigh.push(index - cols);
  if (row < rows - 1) neigh.push(index + cols);
  for (const spot of neigh) {
    const cover = cells[spot];
    if (!cover || cover.kind !== "cover") continue;
    const hidden = cover.hidden || { chain: "yarn", tier: 1 };
    cells[spot] = hidden;
    spots.push(spot);
    if (hidden.kind === "basket" && hidden.chain) baskets.push(hidden.chain);
  }
  return { spots, baskets };
}

export function uncoverOne(state) {
  const spot = state.board.findIndex((cell) => cell && cell.kind === "cover");
  if (spot < 0) return -1;
  state.board[spot] = { kind: "gift", tier: 1 };
  return spot;
}

export function maybeBubble(state, made, cells, cols) {
  const board = cells || state.board;
  const width = cols || SETTINGS.board.cols;
  if (!made || !made.chain || made.kind) return -1;
  if (Math.random() > SETTINGS.bubble.chance) return -1;
  const spot = nearestEmpty(board, width, Math.floor(board.length / 2));
  if (spot < 0) return -1;
  board[spot] = { kind: "bubble", chain: made.chain, tier: made.tier, until: Date.now() + SETTINGS.bubble.seconds * 1000 };
  return spot;
}

export function expireTimed(state, now) {
  let changed = false;
  for (let i = 0; i < state.board.length; i += 1) {
    const cell = state.board[i];
    if (cell && cell.kind === "bubble" && cell.until && cell.until <= now) {
      state.board[i] = null;
      changed = true;
    }
  }
  if (!state.tutorial.done) return changed;
  (state.orders || []).forEach((order, index) => {
    if (order && order.until && order.until <= now) {
      state.orders[index] = null;
      changed = true;
    }
  });
  return changed;
}

function askTier(state, chain, lo, hi) {
  const cap = Math.min(chainMax(chain), Math.max(1, (state.discovered[chain] || 1) + 1));
  const top = Math.min(hi, cap);
  const bottom = Math.max(1, Math.min(lo, top));
  return bottom + Math.floor(Math.random() * (top - bottom + 1));
}

export function makeTimedOrder(state, slot) {
  const who = (state.cast && state.cast[slot] && state.cast[slot].id) || (slot === 0 ? "ink" : "muffin");
  const chains = ["yarn", "timber"];
  if ((state.stages.wall || 0) >= 3) chains.push("bluepaint");
  const big = Math.random() < SETTINGS.orders.bigChance;
  const chain = chains[Math.floor(Math.random() * chains.length)];
  const items = [];
  if (big) {
    const tier = askTier(state, chain, 6, chainMax(chain));
    items.push({ chain, tier, got: false });
  } else {
    const count = slot === 0 ? 2 : 1;
    for (let i = 0; i < count; i += 1) {
      const pick = chains[Math.floor(Math.random() * chains.length)];
      items.push({ chain: pick, tier: askTier(state, pick, 3, 6), got: false });
    }
  }
  const hammers = items.reduce((sum, ask) => sum + SETTINGS.hammersPerBase * (2 ** (ask.tier - 1)), 0);
  const coins = big ? SETTINGS.orders.bigCoins : (Math.random() < SETTINGS.orders.coinChance ? SETTINGS.orders.coinAmount : 0);
  const order = {
    id: `o${Date.now().toString(36)}${slot}`,
    who,
    items,
    hammers,
    paws: big ? 0 : 4,
    coins,
    big,
  };
  if (!big && Math.random() < SETTINGS.orders.timerChance) order.until = Date.now() + SETTINGS.orders.timerSeconds * 1000;
  if (!big && Math.random() < SETTINGS.orders.basketChance) order.basketUp = true;
  if (big && Math.random() < 0.5) order.giftTier = 3;
  return order;
}

export function grantLevel(state) {
  const kind = (state.level || 1) % 3;
  if (kind === 0) {
    const spot = freeSpot(state, 1);
    if (spot >= 0) state.board[spot] = { kind: "gift", tier: state.level >= 6 ? 2 : 1 };
    return { text: "A Gift Box is on the board.", gift: true };
  }
  if (kind === 1) {
    state.paws += SETTINGS.level.paws;
    return { text: `${SETTINGS.level.paws} Paws`, paws: SETTINGS.level.paws };
  }
  state.coins += SETTINGS.level.coins;
  return { text: `${SETTINGS.level.coins} Coins`, coins: SETTINGS.level.coins };
}

function at(col, row, cols) {
  return row * cols + col;
}

// Dust bunnies only ever sit on pieces from the baskets you can already use.
function bunnyChains(daily) {
  const ids = daily ? ["xmas"] : ["yarn"];
  const chains = [];
  for (const id of ids) {
    for (const chain of SETTINGS.basketChains[id] || [id]) {
      if (!chains.includes(chain)) chains.push(chain);
    }
  }
  return chains.length ? chains : ["yarn"];
}

export function layBoard(mode) {
  const daily = mode === "daily";
  const cols = daily ? SETTINGS.daily.cols : SETTINGS.board.cols;
  const rows = daily ? SETTINGS.daily.rows : SETTINGS.board.rows;
  const board = Array(cols * rows).fill(null);
  const covers = [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0], [1, 1]];
  const guards = [[1, 2], [2, 1]];
  const bunnies = bunnyChains(daily);
  const corners = daily
    ? [
      { fx: false, fy: false, chains: ["xmas", "ginger"], basket: null },
      { fx: true, fy: false, chains: ["xmas"], basket: null },
      { fx: false, fy: true, chains: ["snow"], basket: null },
      { fx: true, fy: true, chains: ["ginger", "snow"], basket: null },
    ]
    : [
      { fx: false, fy: false, chains: ["timber", "fixings"], basket: "timber" },
      { fx: true, fy: false, chains: ["yarn", "buttons"], basket: null },
      { fx: false, fy: true, chains: ["yarn", "buttons"], basket: null },
      { fx: true, fy: true, chains: ["bluepaint"], basket: "bluepaint" },
    ];
  corners.forEach((corner, cornerIndex) => {
    covers.forEach(([col, row], index) => {
      const c = corner.fx ? cols - 1 - col : col;
      const r = corner.fy ? rows - 1 - row : row;
      let hidden;
      if (corner.basket && col === 1 && row === 1) hidden = { kind: "basket", chain: corner.basket, level: 1 };
      else if (index % 5 === 4) hidden = { kind: "gift", tier: 1 + (index % 2) };
      else {
        const chain = corner.chains[index % corner.chains.length];
        hidden = { chain, tier: Math.min(1 + (index % 4), chainMax(chain)) };
      }
      board[at(c, r, cols)] = { kind: "cover", hidden };
    });
    guards.forEach(([col, row], index) => {
      const c = corner.fx ? cols - 1 - col : col;
      const r = corner.fy ? rows - 1 - row : row;
      const chain = bunnies[(cornerIndex + index) % bunnies.length];
      board[at(c, r, cols)] = { chain, tier: Math.min(1 + index, chainMax(chain)), cobweb: true };
    });
  });
  const scatter = [[3, 3], [4, 4], [2, 4], [5, 5]];
  scatter.forEach(([col, row], index) => {
    const spot = at(col, row, cols);
    if (board[spot]) return;
    const chain = bunnies[index % bunnies.length];
    board[spot] = { chain, tier: 1, cobweb: true };
  });
  if (daily) {
    board[at(2, 5, cols)] = { kind: "basket", chain: "xmas", level: 1 };
    board[at(3, 5, cols)] = { kind: "basket", chain: "ginger", level: 1 };
    board[at(4, 5, cols)] = { kind: "basket", chain: "snow", level: 1 };
    board[at(3, 4, cols)] = { chain: "xmas", tier: 1 };
    board[at(3, 6, cols)] = { chain: "ginger", tier: 1 };
  } else {
    board[at(3, 7, cols)] = { kind: "basket", chain: "yarn", level: 1 };
    board[at(2, 6, cols)] = { chain: "yarn", tier: 1 };
    board[at(3, 6, cols)] = { chain: "yarn", tier: 1 };
    board[at(4, 6, cols)] = { chain: "yarn", tier: 2 };
    board[at(3, 5, cols)] = { chain: "yarn", tier: 1 };
  }
  return board;
}

export function bumpXp(state, amount) {
  state.xp = (state.xp || 0) + amount;
  const notes = [];
  let guard = 0;
  while ((state.xp || 0) >= needXp(state.level || 1) && guard < 4) {
    state.xp -= needXp(state.level || 1);
    state.level = (state.level || 1) + 1;
    const reward = grantLevel(state);
    notes.push({ level: state.level, reward });
    guard += 1;
  }
  return notes;
}

// Save migration to the planned chains. Old ids are renamed; tiers that no longer exist land on the nearest one.
const RENAME = { sticks: "timber", paint: "bluepaint", greenpaint: "bluepaint" };

function remapPiece(cell) {
  if (!cell || typeof cell !== "object") return cell;
  if (cell.kind === "cover") return cell.hidden ? { ...cell, hidden: remapPiece(cell.hidden) } : cell;
  if (cell.kind === "basket") {
    const chain = cell.chain === "sticks" ? "timber" : cell.chain === "paint" ? "bluepaint" : cell.chain;
    const most = Math.max(1, genLevels(chain));
    return { ...cell, chain, level: Math.min(cell.level || 1, most) };
  }
  if (cell.kind || !cell.chain || cell.chain === "wild") return cell;
  const old = cell.chain;
  const chain = RENAME[old] || old;
  const def = SETTINGS.chains[chain];
  if (!def) return null;
  // An old Wooden Crate or Workbench becomes a Wood Crate generator.
  if (old === "sticks" && cell.tier >= 7 && !cell.cobweb) return { kind: "basket", chain: "timber", level: Math.min(cell.tier - 6, Math.max(1, genLevels("timber"))) };
  const top = def.gen ? def.gen - 1 : chainMax(chain);
  return { ...cell, chain, tier: Math.max(1, Math.min(cell.tier || 1, top)) };
}

function remapOrder(order) {
  if (!order || !Array.isArray(order.items)) return order;
  return { ...order, items: order.items.map((ask) => {
    const chain = RENAME[ask.chain] || ask.chain;
    const def = SETTINGS.chains[chain];
    const top = def ? (def.gen ? def.gen - 1 : chainMax(chain)) : ask.tier;
    return { ...ask, chain, tier: Math.max(1, Math.min(ask.tier, top)) };
  }) };
}

export function migrateChains(state) {
  const cells = (list) => (Array.isArray(list) ? list.map(remapPiece) : list);
  state.board = cells(state.board);
  state.storage = cells(state.storage);
  if (state.daily) state.daily.board = cells(state.daily.board);
  if (state.daybuild) state.daybuild.board = cells(state.daybuild.board);
  state.orders = (state.orders || []).map(remapOrder);
  if (state.daily && state.daily.orders) state.daily.orders = state.daily.orders.map(remapOrder);
  for (const room of Object.keys(state.parkedOrders || {})) state.parkedOrders[room] = state.parkedOrders[room].map(remapOrder);
  const seen = { ...(state.discovered || {}) };
  const timber = seen.sticks || 0;
  const paint = Math.max(seen.paint || 0, seen.greenpaint || 0);
  delete seen.sticks;
  delete seen.paint;
  delete seen.greenpaint;
  seen.yarn = Math.min(seen.yarn || 0, 6);
  seen.timber = Math.max(seen.timber || 0, Math.min(timber, 6 + genLevels("timber")));
  seen.bluepaint = Math.max(seen.bluepaint || 0, Math.min(paint, 6));
  state.discovered = seen;
  state.foundBaskets = (state.foundBaskets || ["yarn"]).map((id) => (id === "sticks" ? "timber" : id === "paint" ? "bluepaint" : id)).filter((id, i, all) => all.indexOf(id) === i);
}
