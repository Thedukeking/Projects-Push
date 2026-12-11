import { SETTINGS, chainMax } from "./settings.js";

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

function basketWanted(state, chain, generous) {
  if (chain === "yarn") return true;
  if (chain === "sticks") return generous || (state.level || 1) >= 2;
  if (chain === "paint") return generous || (state.level || 1) >= 4;
  return false;
}

export function ensureBaskets(state, generous) {
  const hold = [...(state.board || []), ...(state.storage || [])];
  for (const chain of ["yarn", "sticks", "paint"]) {
    if (!basketWanted(state, chain, generous)) continue;
    if (hold.some((cell) => cell && cell.kind === "basket" && cell.chain === chain)) continue;
    const piece = { kind: "basket", chain, level: 1 };
    const spot = state.board.findIndex((cell) => !cell);
    if (spot >= 0) {
      state.board[spot] = piece;
      hold.push(piece);
      continue;
    }
    const slot = state.storage.findIndex((cell) => !cell);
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
  if (a.kind === "basket" && b.kind === "basket") return a.chain === b.chain && a.level === b.level && a.level < 3;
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

export function rollDrop(state, chain, level) {
  const row = SETTINGS.drops;
  const lv = Math.max(0, Math.min(2, (level || 1) - 1));
  const roll = Math.random();
  if (roll < row.sock[lv]) return { kind: "sock", tier: 1 };
  const others = (SETTINGS.related[chain] || []).filter((id) => id === "paint" ? (state.stages.picture || 0) >= 1 : true);
  if (others.length && roll < row.sock[lv] + row.other[lv]) {
    const pick = others[Math.floor(Math.random() * others.length)];
    return { chain: pick, tier: 1 };
  }
  let tier = 1;
  const after = row.sock[lv] + row.other[lv];
  if (roll < after + row.tier3[lv]) tier = Math.min(3, chainMax(chain));
  else if (roll < after + row.tier3[lv] + row.tier2[lv]) tier = Math.min(2, chainMax(chain));
  return { chain, tier };
}

export function uncoverNear(state, index) {
  const cols = SETTINGS.board.cols;
  const gifts = [];
  const neigh = [];
  const col = index % cols;
  const row = Math.floor(index / cols);
  if (col > 0) neigh.push(index - 1);
  if (col < cols - 1) neigh.push(index + 1);
  if (row > 0) neigh.push(index - cols);
  if (row < SETTINGS.board.rows - 1) neigh.push(index + cols);
  for (const spot of neigh) {
    if (!state.board[spot] || state.board[spot].kind !== "cover") continue;
    state.board[spot] = { kind: "gift", tier: 1 };
    gifts.push(spot);
  }
  return gifts;
}

export function uncoverOne(state) {
  const spot = state.board.findIndex((cell) => cell && cell.kind === "cover");
  if (spot < 0) return -1;
  state.board[spot] = { kind: "gift", tier: 1 };
  return spot;
}

export function maybeBubble(state, made) {
  if (!made || !made.chain || made.kind) return -1;
  if (Math.random() > SETTINGS.bubble.chance) return -1;
  const spot = freeSpot(state, 2);
  if (spot < 0) return -1;
  state.board[spot] = { kind: "bubble", chain: made.chain, tier: made.tier, until: Date.now() + SETTINGS.bubble.seconds * 1000 };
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
  const chains = ["yarn", "sticks"];
  if ((state.stages.picture || 0) >= 1) chains.push("paint");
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

export function bumpXp(state, amount) {
  state.xp = (state.xp || 0) + amount;
  const notes = [];
  let guard = 0;
  while ((state.xp || 0) >= needXp(state.level || 1) && guard < 4) {
    state.xp -= needXp(state.level || 1);
    state.level = (state.level || 1) + 1;
    const reward = grantLevel(state);
    const opened = uncoverOne(state);
    ensureBaskets(state, false);
    notes.push({ level: state.level, reward, opened });
    guard += 1;
  }
  return notes;
}
