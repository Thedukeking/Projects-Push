import { SETTINGS, chainMax, dropChains, findFor, genLevels, sideRate } from "./settings.js";

export function needXp(level) {
  return SETTINGS.level.base + Math.max(0, (level || 1) - 1) * SETTINGS.level.step;
}

export function ensureBaskets(state) {
  const found = state.foundBaskets && state.foundBaskets.length ? state.foundBaskets.slice() : ["yarn"];
  state.foundBaskets = found;
  const hold = [...(state.board || []), ...(state.storage || []), ...(state.giftQueue || [])];
  for (const chain of found) {
    // A generator still inside its gift box counts as held, so a second one is not handed over.
    if (hold.some((cell) => cell && ((cell.kind === "basket" && cell.chain === chain) || (cell.kind === "gift" && cell.gen === chain)))) continue;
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
  // v46: gift boxes never merge, small or large.
  if (a.kind === "gift" || b.kind === "gift") return false;
  if (a.kind || b.kind || !a.chain || !b.chain) return false;
  if (a.chain === "wild" && b.chain === "wild") return false;
  if (a.chain === "wild") return b.tier >= 1 && b.tier <= SETTINGS.wildMaxTier && b.tier < chainMax(b.chain);
  if (b.chain === "wild") return a.tier >= 1 && a.tier <= SETTINGS.wildMaxTier && a.tier < chainMax(a.chain);
  return a.chain === b.chain && a.tier === b.tier && a.tier < chainMax(a.chain);
}

export function playMerge(a, b) {
  if (a.kind === "basket") return { kind: "basket", chain: a.chain, level: a.level + 1 };
  if (a.kind === "sock") return { kind: "sock", tier: 2 };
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
  return order;
}

// Gift boxes (v46). A gift cell is { kind: "gift", tier }: tier 1 is the small box, tier 2 the large box.
// A gifted generator rides in a large box with gen set to its chain. Old saves' tiers are mapped by giftTierOf.
export const GIFT_SMALL = 1;
export const GIFT_LARGE = 2;

// Old saves held mergeable tiers 1, 2 and 3: tier 1 stays the small box, tiers 2 and 3 (the bigger boxes) become the large box.
export function giftTierOf(tier) {
  return Number(tier) >= 2 ? GIFT_LARGE : GIFT_SMALL;
}

// A gift box on player level 3, then every largeEvery levels (6, 9, 12, ...). Each of those is the large box at largeChance, otherwise the small box. Other levels get none.
export function rollLevelGiftTier(level) {
  const rule = SETTINGS.giftBox;
  const every = rule.largeEvery || 3;
  const n = level || 1;
  if (n < every || n % every !== 0) return 0;
  return Math.random() < rule.largeChance ? GIFT_LARGE : GIFT_SMALL;
}

// A gift box goes to the board, else storage, else waits in giftQueue until a square frees up, so it is never lost.
export function placeGiftBox(state, box) {
  const spot = freeSpot(state, 1);
  if (spot >= 0) {
    state.board[spot] = box;
    return { area: "cell", index: spot };
  }
  const slot = (state.storage || []).findIndex((cell) => !cell);
  if (slot >= 0) {
    state.storage[slot] = box;
    return { area: "store", index: slot };
  }
  (state.giftQueue || (state.giftQueue = [])).push(box);
  return { area: "queue" };
}

// Boxes that waited for room go onto the board as squares free up.
export function flushGiftQueue(state) {
  if (!Array.isArray(state.giftQueue) || !state.giftQueue.length || !Array.isArray(state.board)) return false;
  let moved = false;
  while (state.giftQueue.length) {
    const spot = freeSpot(state, 1);
    if (spot < 0) break;
    state.board[spot] = state.giftQueue.shift();
    moved = true;
  }
  return moved;
}

// Highest ordinary item tier of a chain. A main chain's generator tier is a generator, so items stop one below it.
export function itemTop(chain) {
  const def = SETTINGS.chains[chain];
  const top = chainMax(chain);
  return def && def.gen ? Math.max(1, Math.min(top, def.gen - 1)) : Math.max(1, top);
}

function lowTierOf(chain, ask) {
  return Math.max(1, Math.min(SETTINGS.giftBox.lowTier, ask || 99, itemTop(chain)));
}

function highTierOf(chain, ask) {
  const rule = SETTINGS.giftBox;
  const want = ask ? Math.max(rule.lowTier + 1, ask - 1) : rule.highTier;
  return Math.max(1, Math.min(rule.highTier, want, itemTop(chain)));
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Asks still open on the board's orders (only real chains).
export function openAsks(state) {
  const asks = [];
  for (const order of state.orders || []) {
    for (const ask of (order && order.items) || []) {
      if (ask && !ask.got && ask.chain && ask.chain !== "wild" && SETTINGS.chains[ask.chain]) asks.push(ask);
    }
  }
  return asks;
}

// Chains the generators on the board can drop (main chain of each), used when no order is open.
export function generatorChains(state) {
  const gens = (state.board || []).filter((cell) => cell && cell.kind === "basket" && SETTINGS.chains[cell.chain]);
  const pool = gens.length ? gens : (state.storage || []).filter((cell) => cell && cell.kind === "basket" && SETTINGS.chains[cell.chain]);
  const chains = [...new Set(pool.map((cell) => dropChains(cell.chain)[0] || cell.chain).filter((id) => SETTINGS.chains[id]))];
  return chains.length ? chains : ["yarn"];
}

// The pieces inside a gift box: small = one low-tier item, large = one low-tier and one higher-tier item.
// Taken from the open orders' chains; with no open order, from what the board's generators make.
export function giftItems(state, tier) {
  const large = giftTierOf(tier) === GIFT_LARGE;
  const asks = openAsks(state);
  const items = [];
  if (asks.length) {
    const low = pick(asks);
    items.push({ chain: low.chain, tier: lowTierOf(low.chain, low.tier) });
    if (large) {
      const higher = asks.filter((ask) => ask.tier > SETTINGS.giftBox.lowTier);
      const high = pick(higher.length ? higher : asks);
      items.push({ chain: high.chain, tier: highTierOf(high.chain, high.tier) });
    }
    return items;
  }
  const chains = generatorChains(state);
  const low = pick(chains);
  items.push({ chain: low, tier: lowTierOf(low) });
  if (large) {
    const high = pick(chains);
    items.push({ chain: high, tier: highTierOf(high) });
  }
  return items;
}

// The currency in a gift box, from the tuning document.
export function giftCurrency(tier) {
  const row = giftTierOf(tier) === GIFT_LARGE ? SETTINGS.giftBox.large : SETTINGS.giftBox.small;
  return { paws: row.paws || 0, coins: row.coins || 0 };
}

export function grantLevel(state) {
  const tier = rollLevelGiftTier(state.level || 1);
  if (!tier) return { text: "", gift: false };
  placeGiftBox(state, { kind: "gift", tier });
  const name = tier === GIFT_LARGE ? "Large Gift Box" : "Gift Box";
  return { text: `A ${name} is on the board.`, gift: true, giftTier: tier };
}

function at(col, row, cols) {
  return row * cols + col;
}

// Dust bunnies sit only in the four corners: a small triangle of eight spots in each.
// Spots are laid as pairs, so a corner's pieces can be merged once they are free.
const BUNNY_SPOTS = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2]];
// Each corner swaps one Yarn or Timber pair for a Tier 1 pair of an early side or find chain.
// Buttons, Fixings, Candles and Frames each keep one pair. Four edge spots then hide
// Zone 1 Kitchen Cupboard and Plant items (EDGE_DUST).
const BUNNY_PAIRS = [
  [["yarn", 1], ["buttons", 1], ["timber", 1], ["timber", 2]],
  [["timber", 1], ["yarn", 2], ["yarn", 1], ["fixings", 1]],
  [["candles", 1], ["timber", 2], ["timber", 1], ["yarn", 2]],
  [["frames", 1], ["yarn", 1], ["timber", 2], ["yarn", 2]],
];
// Spots that share a pair sit side by side: outer row, inner row, corner edge, inner tip.
const BUNNY_SLOTS = [0, 0, 2, 1, 1, 2, 3, 3];
// New boards only. A save already in progress is not rewritten.
// Two Teacups sit on the outer edge beside the open middle, so one is free to merge
// once the Kitchen Cupboard arrives. Two Herb Pots sit in the top corners, the dust
// furthest from the middle.
const EDGE_DUST = {
  2: ["kitchenware", 1], // (2,0) top edge, beside the open gap
  60: ["kitchenware", 1], // (4,8) bottom edge, beside the open gap
  0: ["plants", 2], // (0,0) top-left corner
  6: ["plants", 2], // (6,0) top-right corner
};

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
  for (const [index, item] of Object.entries(EDGE_DUST)) {
    const spot = Number(index);
    const [chain, tier] = item;
    if (!board[spot] || !board[spot].cobweb || !SETTINGS.chains[chain]) continue;
    board[spot] = { chain, tier: Math.min(tier, chainMax(chain)), cobweb: true };
  }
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
