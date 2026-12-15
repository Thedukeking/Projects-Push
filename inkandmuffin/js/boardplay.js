import { SETTINGS, chainMax, dropChains, findFor, genLevels, sideRate } from "./settings.js";

export function needXp(level) {
  return SETTINGS.level.base + Math.max(0, (level || 1) - 1) * SETTINGS.level.step;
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

export function samePlay(a, b) {
  if (!a || !b || a.kind === "bubble" || b.kind === "bubble") return false;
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

// findBoost: the soft pity multiplier for this generator's find (1 when it is not due).
export function rollDrop(chain, level, findBoost = 1) {
  const row = SETTINGS.drops;
  const lv = Math.max(0, Math.min(2, (level || 1) - 1));
  const pair = dropChains(chain);
  const roll = Math.random();
  if (roll < row.sock[lv]) return { kind: "sock", tier: 1 };
  // One roll splits the find, the side chain and the main chain. A side chain that is not open yet leaves its share to the main chain.
  const find = findFor(chain, level);
  const findRate = find ? Math.min(0.5, find.rate * Math.max(1, findBoost)) : 0;
  const side = pair[1] ? sideRate(level) : 0;
  const pick = Math.random();
  const picked = pick < findRate ? find.chain : pick < findRate + side ? pair[1] : pair[0];
  // Guidelines: every generator drops from Tier 1 upward and higher tiers widen the range.
  // A Tier 7 generator (level 1) drops tiers 1 and 2; each level above adds one more tier.
  let tier = 1;
  const tierRoll = Math.random();
  const top = Math.min(chainMax(picked), (level || 1) + 1);
  if (top >= 3 && tierRoll < row.tier3[lv]) tier = 3;
  else if (top >= 2 && tierRoll < row.tier3[lv] + row.tier2[lv]) tier = 2;
  // Never place a piece with no chain: it would sit on the board blank and stop the board drawing.
  return { chain: picked || chain, tier };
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

export function maybeBubble(state, made, cells, cols) {
  const board = cells || state.board;
  const width = cols || SETTINGS.board.cols;
  if (!made || !made.chain || made.kind) return -1;
  if (Math.random() > SETTINGS.bubble.chance) return -1;
  const spot = nearestEmpty(board, width, Math.floor(board.length / 2));
  if (spot < 0) return -1;
  // v43: the bonus copy lands as a normal free piece (the bubble, its coin cost and its timer are off).
  board[spot] = { chain: made.chain, tier: made.tier };
  return spot;
}

export function expireTimed(state, now) {
  let changed = false;
  for (let i = 0; i < state.board.length; i += 1) {
    const cell = state.board[i];
    // v43: bubbles no longer expire; any left on a board become a normal piece.
    if (cell && cell.kind === "bubble" && cell.chain) {
      state.board[i] = { chain: cell.chain, tier: cell.tier || 1 };
      changed = true;
    }
  }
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
  if (big && Math.random() < 0.5) order.giftTier = rollBigGiftTier();
  return order;
}

// A big order's gift is rolled when the order is made, so its card shows the right box.
export function rollBigGiftTier() {
  const roll = Math.random();
  return roll < 0.7 ? 1 : roll < 0.95 ? 2 : 3;
}

// Level-up gifts are mostly tier 1, sometimes tier 2.
export function rollLevelGiftTier() {
  return Math.random() < 0.15 ? 2 : 1;
}

export function grantLevel(state) {
  const kind = (state.level || 1) % 3;
  if (kind === 0) {
    const spot = freeSpot(state, 1);
    if (spot >= 0) state.board[spot] = { kind: "gift", tier: rollLevelGiftTier() };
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

// Dust bunnies sit only in the four corners: a small triangle of eight spots in each.
// Every corner holds four pairs, so its pieces can be merged once they are free.
const BUNNY_SPOTS = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2]];
// Each corner swaps one Yarn or Timber pair for a Tier 1 pair of an early side or find chain, so 12 Yarn and Timber pairs
// stay and Buttons, Fixings, Candles and Frames each start with one pair.
const BUNNY_PAIRS = [
  [["yarn", 1], ["buttons", 1], ["timber", 1], ["timber", 2]],
  [["timber", 1], ["yarn", 2], ["yarn", 1], ["fixings", 1]],
  [["candles", 1], ["timber", 2], ["timber", 1], ["yarn", 2]],
  [["frames", 1], ["yarn", 1], ["timber", 2], ["yarn", 2]],
];
// Spots that share a pair sit side by side: outer row, inner row, corner edge, inner tip.
const BUNNY_SLOTS = [0, 0, 2, 1, 1, 2, 3, 3];

export function layBoard() {
  const cols = SETTINGS.board.cols;
  const rows = SETTINGS.board.rows;
  const board = Array(cols * rows).fill(null);
  const corners = [{ fx: false, fy: false }, { fx: true, fy: false }, { fx: false, fy: true }, { fx: true, fy: true }];
  corners.forEach((where, cornerIndex) => {
    BUNNY_SPOTS.forEach(([col, row], index) => {
      const c = where.fx ? cols - 1 - col : col;
      const r = where.fy ? rows - 1 - row : row;
      const [chain, tier] = BUNNY_PAIRS[cornerIndex][BUNNY_SLOTS[index]];
      board[at(c, r, cols)] = { chain, tier: Math.min(tier, chainMax(chain)), cobweb: true };
    });
  });
  // The Yarn Basket and the Wood Crate start in the middle of the board, one tile apart.
  const mc = Math.floor((cols - 1) / 2);
  const mr = Math.floor((rows - 1) / 2);
  board[at(mc - 1, mr, cols)] = { kind: "basket", chain: "yarn", level: 1 };
  board[at(mc + 1, mr, cols)] = { kind: "basket", chain: "timber", level: 1 };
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
