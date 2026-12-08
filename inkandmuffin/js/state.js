import {
  SETTINGS, STAGE_NAMES, baseCount, chainMax, chainName, fmt, itemById, roomItems, yesterday, ymd,
} from "./settings.js";

const KEY = "inkandmuffin.merge.v1";

const STEPS = [
  { id: "floor-tap", screen: "room", say: "Tap the Floorboards.", hl: "disc-floorboards", expect: "open:floorboards" },
  { id: "need", screen: "room", say: `You need ${fmt(SETTINGS.tutorial.firstOrderHammers)} hammers. Let's earn some!`, hl: "tutor-next", btn: "Go To Board", expect: "go:board" },
  { id: "basket1", screen: "board", say: "Tap Ink's Basket.", hl: "basket-yarn", expect: "basket:yarn" },
  { id: "basket2", screen: "board", say: "Tap again.", hl: "basket-yarn", expect: "basket:yarn" },
  { id: "merge", screen: "board", say: "Drag one onto the other to merge.", hl: "pair-yarn-1", expect: "merge:yarn" },
  { id: "deliver", screen: "board", say: "Ink wants a Yarn Ball. Drag it to Ink.", hl: "order-0", expect: "deliver:0" },
  { id: "enough", screen: "board", say: "You have enough hammers!", hl: "tutor-next", btn: "Go To Room", expect: "go:room" },
  { id: "floor2", screen: "room", say: "Tap the Floorboards.", hl: "disc-floorboards", expect: "open:floorboards" },
  { id: "repair", screen: "room", say: "Tap Repair.", hl: "repair-go", expect: "repair" },
  { id: "sticks-intro", screen: "room", say: "Muffin's Crate is full of sticks.", hl: "tutor-next", btn: "Go To Board", expect: "go:board" },
  { id: "crate1", screen: "board", say: "Tap Muffin's Crate.", hl: "basket-sticks", expect: "basket:sticks" },
  { id: "crate2", screen: "board", say: "Tap again.", hl: "basket-sticks", expect: "basket:sticks" },
  { id: "merge2", screen: "board", say: "Drag one onto the other to merge.", hl: "pair-sticks-1", expect: "merge:sticks" },
  { id: "deliver2", screen: "board", say: "Muffin wants a Stick. Drag it to Muffin.", hl: "order-1", expect: "deliver:1" },
  { id: "jar", screen: "board", say: "Paws refill over time and collect in the jar. Tap the jar.", hl: "paw-jar", expect: "pour" },
  { id: "sell", screen: "board", say: "Drag an item to Sell to get coins.", hl: "sell", expect: "sell" },
  { id: "store", screen: "board", say: "Keep an item safe here. Drag it into Storage.", hl: "storage", expect: "store" },
  { id: "free", screen: "board", say: "You are all set. Fix the Living Room however you like.", hl: "tutor-next", btn: "Let's Go", expect: "tutorial-done" },
];

const SHOP = [
  { say: "This is the Shop. Spend coins on Boosts.", hl: "tab-boosts", btn: "Next", expect: "shop-next" },
  { say: `A Paw Pack is ${fmt(SETTINGS.shop.pawPack.coins)} coins. Buy one, or skip it for now.`, hl: "boost-pawpack", btn: "Skip", expect: "shop-skip" },
  { say: "More coming soon.", hl: "tab-hats", btn: "Got It", expect: "shop-done" },
];

function ok() { return { ok: true, blocked: false }; }
function fail() { return { ok: false, blocked: false }; }
function block() { return { ok: false, blocked: true }; }

function blankStages() {
  const stages = {};
  for (const item of roomItems()) stages[item.id] = 0;
  return stages;
}

function tutorialYarnOrder() {
  return {
    id: "tut-yarn",
    who: "ink",
    items: [{ chain: "yarn", tier: 2, got: false }],
    hammers: SETTINGS.tutorial.firstOrderHammers,
    paws: 0,
    coins: 0,
    tutorial: true,
  };
}

function tutorialStickOrder() {
  const tier = 2;
  const base = baseCount(tier);
  return {
    id: "tut-stick",
    who: "muffin",
    items: [{ chain: "sticks", tier, got: false }],
    hammers: SETTINGS.hammersPerBase * base,
    paws: Math.floor(base / SETTINGS.orders.pawsBackPerBase),
    coins: 0,
    tutorial: true,
  };
}

function freshDaily(day) {
  return { day, tries: 0, won: false, pity: 0, active: false, paws: 0, board: null };
}

export function freshState() {
  return {
    v: 1,
    paws: SETTINGS.paw.cap,
    jar: 0,
    hammers: 0,
    coins: 0,
    refillAcc: 0,
    lastTs: Date.now(),
    boosts: { pawpack: 0, split: 0, wild: 0, retry: 0 },
    owned: [],
    pawPackDay: "",
    pawPackBought: 0,
    streak: { day: 0, last: "" },
    discovered: { yarn: 0, sticks: 0, paint: 0, xmas: 0 },
    stages: blankStages(),
    styles: { sofa: 0, rug: 0, petbed: 0 },
    styleNew: false,
    board: Array(SETTINGS.board.cols * SETTINGS.board.rows).fill(null),
    storage: Array(SETTINGS.storageSlots).fill(null),
    orders: [tutorialYarnOrder(), null],
    daily: freshDaily(""),
    seen: { room: false, board: false, house: false, dailyDay: "", paint: false, finish: false },
    told: {},
    tutorial: { step: 0, done: false },
    shopTut: 0,
    introDone: false,
    introStep: 0,
    finished: false,
    sound: true,
    music: true,
    screen: "intro",
    modal: null,
    queue: [],
    repairId: null,
    shopTab: "boosts",
    armed: null,
    excitedUntil: { ink: 0, muffin: 0 },
    pop: null,
    reactUntil: 0,
  };
}

function sanitize(raw) {
  const base = freshState();
  if (!raw || raw.v !== 1 || !raw.stages) return base;
  const state = { ...base, ...raw };
  state.stages = { ...base.stages, ...raw.stages };
  state.styles = { ...base.styles, ...raw.styles };
  state.boosts = { ...base.boosts, ...raw.boosts };
  state.discovered = { ...base.discovered, ...raw.discovered };
  state.seen = { ...base.seen, ...raw.seen };
  state.told = raw.told || {};
  state.streak = { ...base.streak, ...(raw.streak || {}) };
  state.excitedUntil = raw.excitedUntil || { ink: 0, muffin: 0 };
  state.owned = Array.isArray(raw.owned) ? raw.owned : [];
  state.queue = Array.isArray(raw.queue) ? raw.queue : [];
  const cells = SETTINGS.board.cols * SETTINGS.board.rows;
  state.board = Array.isArray(raw.board) && raw.board.length === cells ? raw.board : base.board;
  state.storage = Array.isArray(raw.storage) && raw.storage.length === SETTINGS.storageSlots ? raw.storage : base.storage;
  state.orders = Array.isArray(raw.orders) ? [raw.orders[0] || null, raw.orders[1] || null] : base.orders;
  state.daily = { ...freshDaily(ymd()), ...(raw.daily || {}) };
  state.tutorial = { ...base.tutorial, ...(raw.tutorial || {}) };
  if (!state.introDone) {
    state.screen = "intro";
  } else if (!state.tutorial.done) {
    const step = STEPS[state.tutorial.step] || STEPS[0];
    state.tutorial.step = Math.min(state.tutorial.step, STEPS.length - 1);
    state.screen = step.screen;
    if (step.id === "need" || step.id === "repair") {
      state.repairId = "floorboards";
      state.modal = { type: "repair" };
    }
    prepareStep(state);
  }
  rollDaily(state);
  return state;
}

export function unlocked(state, id) {
  const items = roomItems();
  const idx = items.findIndex((item) => item.id === id);
  if (idx < 0) return false;
  if (idx < SETTINGS.rooms.living.startUnlocked) return true;
  return state.stages[items[idx - 1].id] >= 1;
}

export function paintOpen(state) {
  return state.stages[SETTINGS.rooms.living.paintUnlockItem] >= SETTINGS.rooms.living.paintUnlockStage;
}

export function openRows(state) {
  let rows = SETTINGS.board.startOpenRows;
  for (const rule of SETTINGS.rooms.living.rowUnlocks) {
    if ((state.stages[rule.item] || 0) >= rule.stage) rows = Math.max(rows, rule.rows);
  }
  return Math.min(rows, SETTINGS.board.rows);
}

export function countItem(state, chain, tier) {
  let n = 0;
  for (const cell of state.board) if (cell && cell.chain === chain && cell.tier === tier) n += 1;
  for (const cell of state.storage) if (cell && cell.chain === chain && cell.tier === tier) n += 1;
  return n;
}

export function canRepair(state, id) {
  const item = itemById(id);
  if (!item || !unlocked(state, id)) return false;
  const stage = state.stages[id];
  if (stage >= 3) return false;
  const cost = item.costs[stage];
  if (state.hammers < cost.hammers) return false;
  if (cost.tier && countItem(state, item.chain, cost.tier) < 1) return false;
  return true;
}

export function discKind(state, id) {
  if ((state.stages[id] || 0) >= 3) return "none";
  if (!unlocked(state, id)) return "lock";
  return canRepair(state, id) ? "gold" : "grey";
}

export function progressCount(state) {
  return roomItems().reduce((sum, item) => sum + (state.stages[item.id] || 0), 0);
}

export function sellValue(item) {
  if (!item) return 0;
  if (item.chain === "wild") return SETTINGS.sell.wild;
  return SETTINGS.sell.byTier[item.tier] || 1;
}

export function tutorialView(state) {
  if (!state.introDone || state.tutorial.done) {
    if (state.shopTut > 0 && state.shopTut < 4 && state.screen === "shop") {
      const step = SHOP[state.shopTut - 1];
      return { say: step.say, hl: step.hl, btn: step.btn, act: step.expect === "shop-skip" ? "shop-skip" : step.expect };
    }
    return null;
  }
  const step = STEPS[state.tutorial.step];
  if (!step) return null;
  return { say: step.say, hl: step.hl, btn: step.btn || "", act: step.expect };
}

export function lockText(id) {
  const items = roomItems();
  const idx = items.findIndex((item) => item.id === id);
  if (idx <= 0) return "This one opens a little later.";
  return `The ${items[idx].name} opens when the ${items[idx - 1].name} is Fixed.`;
}

function currentExpect(state) {
  if (!state.introDone) return "intro-next";
  if (!state.tutorial.done) return STEPS[state.tutorial.step].expect;
  if (state.shopTut > 0 && state.shopTut < 4 && state.screen === "shop") return SHOP[state.shopTut - 1].expect;
  return null;
}

function isAllowed(state, action) {
  const exp = currentExpect(state);
  if (action === "dismiss" && state.modal && state.tutorial.done) return true;
  if (!exp) return true;
  if (action === "drop" && ["merge:yarn", "merge:sticks", "deliver:0", "deliver:1", "sell", "store"].includes(exp)) return true;
  if (exp === "shop-skip") return action === "shop-skip" || action === "buy:pawpack";
  if (exp === "shop-done") return action === "shop-done" || action === "tab:hats";
  return action === exp;
}

function addPaws(state, n, overcap) {
  if (n <= 0) return;
  if (overcap) state.paws += n;
  else state.paws = Math.max(state.paws, Math.min(SETTINGS.paw.cap, state.paws + n));
}

function rollPack(state) {
  const today = ymd();
  if (state.pawPackDay !== today) {
    state.pawPackDay = today;
    state.pawPackBought = 0;
  }
}

function rollDaily(state) {
  const today = ymd();
  if (state.daily.day !== today) state.daily = freshDaily(today);
}

function notePlay(state, effects) {
  const today = ymd();
  if (state.streak.last === today) return;
  const day = state.streak.last === yesterday() ? (state.streak.day % 7) + 1 : 1;
  state.streak.day = day;
  state.streak.last = today;
  const reward = SETTINGS.streak[day - 1];
  if (reward.paws) addPaws(state, reward.paws, true);
  if (reward.boost) state.boosts[reward.boost] += 1;
  enqueue(state, { type: "streak", day, label: reward.label });
  if (state.tutorial.done) effects.push({ sound: "reveal", toast: `Day ${day}: ${reward.label}` });
}

function noteDiscovery(state, chain, tier, effects) {
  if (!SETTINGS.chains[chain]) return;
  if (tier <= (state.discovered[chain] || 0)) return;
  state.discovered[chain] = tier;
  if (!state.tutorial.done) return;
  const name = chainName(chain, tier);
  let bonus = 0;
  if (tier >= SETTINGS.reveal.minTier) {
    bonus = SETTINGS.reveal.paws;
    addPaws(state, bonus, false);
  }
  effects.push({ reveal: { name, bonus }, sound: "reveal" });
}

function enqueue(state, modal) {
  state.queue.push(modal);
  flush(state);
}

function flush(state) {
  if (state.modal) return;
  if (!state.introDone || !state.tutorial.done) return;
  if (state.shopTut > 0 && state.shopTut < 4) return;
  if (state.queue.length) state.modal = state.queue.shift();
}

function nearest(cells, cols, openRowsCount, preferCol) {
  let best = -1;
  let score = 1e9;
  const rows = Math.floor(cells.length / cols);
  const open = Math.min(openRowsCount, rows);
  for (let r = 0; r < open; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (cells[i]) continue;
      const s = (open - 1 - r) * 10 + Math.abs(c - preferCol);
      if (s < score) {
        score = s;
        best = i;
      }
    }
  }
  return best;
}

function mainNearest(state, chain) {
  const prefer = { yarn: 1, sticks: 3, paint: 5, xmas: 2, wild: 3 }[chain] ?? 3;
  return nearest(state.board, SETTINGS.board.cols, openRows(state), prefer);
}

function cellOpen(state, index) {
  return Math.floor(index / SETTINGS.board.cols) < openRows(state);
}

function makeOrder(state, who) {
  const done = progressCount(state);
  const total = roomItems().length * 3;
  const p = total ? done / total : 0;
  const band = SETTINGS.orders.bands.find((row) => p < row.until) || SETTINGS.orders.bands[SETTINGS.orders.bands.length - 1];
  const nItems = band.items[Math.floor(Math.random() * band.items.length)];
  const chains = ["yarn", "sticks"];
  if (paintOpen(state)) chains.push("paint");
  const asks = [];
  for (let i = 0; i < nItems; i++) {
    const chain = chains[Math.floor(Math.random() * chains.length)];
    const cap = Math.min(chainMax(chain), Math.max(1, (state.discovered[chain] || 0) + 1));
    let hi = Math.min(band.tiers[1], cap);
    let lo = Math.min(band.tiers[0], hi);
    lo = Math.max(1, lo);
    const tier = lo + Math.floor(Math.random() * (hi - lo + 1));
    asks.push({ chain, tier, got: false });
  }
  const hammers = asks.reduce((sum, ask) => sum + SETTINGS.hammersPerBase * baseCount(ask.tier), 0);
  const paws = asks.reduce((sum, ask) => sum + Math.floor(baseCount(ask.tier) / SETTINGS.orders.pawsBackPerBase), 0);
  const coins = Math.random() < SETTINGS.orders.coinChance ? SETTINGS.orders.coinAmount : 0;
  return { id: `o${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`, who, items: asks, hammers, paws, coins };
}

function prepareStep(state) {
  if (state.tutorial.done) return;
  const step = STEPS[state.tutorial.step];
  if (!step) return;
  if (step.id === "crate1" || step.id === "merge2" || step.id === "deliver2") {
    if (!state.orders[1]) state.orders[1] = tutorialStickOrder();
  }
  if (step.id === "jar") {
    const cap = SETTINGS.paw.cap;
    if (state.paws > cap - 1) state.paws = cap - 8;
    if (state.jar < 1) state.jar = Math.min(8, Math.max(1, cap - state.paws));
  }
  if (step.id === "sell") ensureLoose(state, "yarn");
  if (step.id === "store") ensureLoose(state, "sticks");
}

function ensureLoose(state, chain) {
  if (state.board.some(Boolean)) return;
  const spot = mainNearest(state, chain);
  if (spot >= 0) state.board[spot] = { chain, tier: 1 };
}

function advanceTutorial(state, effects) {
  state.tutorial.step += 1;
  if (state.tutorial.step >= STEPS.length) {
    state.tutorial.done = true;
    state.tutorial.step = STEPS.length - 1;
    state.orders = [makeOrder(state, "ink"), makeOrder(state, "muffin")];
    enqueue(state, {
      type: "info",
      title: "The Board",
      text: "Tap a basket, then drag two matching pieces together. Fill an order to earn hammers.",
    });
    state.seen.board = true;
    return;
  }
  prepareStep(state);
  const step = STEPS[state.tutorial.step];
  state.screen = step.screen;
  if (step.id === "need" || step.id === "repair") {
    state.repairId = "floorboards";
    state.modal = { type: "repair" };
  } else if (step.screen === "board") {
    state.modal = null;
    state.repairId = null;
  }
  effects.push({ advanced: step.id });
}

function onEnter(state, screen) {
  if (!state.tutorial.done) return;
  if (screen === "room" && !state.seen.room) {
    state.seen.room = true;
    enqueue(state, {
      type: "info",
      title: "Living Room",
      text: "Tap a gold hammer when you are ready to repair. Grey means you need a little more. A lock is waiting on something else.",
    });
  }
  if (screen === "board" && !state.seen.board) {
    state.seen.board = true;
    enqueue(state, {
      type: "info",
      title: "The Board",
      text: "Tap a basket, then drag two matching pieces together. Fill an order to earn hammers.",
    });
  }
  if (screen === "house" && !state.seen.house) {
    state.seen.house = true;
    enqueue(state, {
      type: "info",
      title: "The Bungalow",
      text: "The Living Room is open. The other rooms will come later.",
    });
  }
  if (screen === "daily" && state.seen.dailyDay !== ymd()) {
    state.seen.dailyDay = ymd();
    enqueue(state, {
      type: "info",
      title: "Daily Challenge",
      text: "A small board, just for today. Make a Christmas Tree before the paws run out. The first try is free.",
    });
  }
}

function go(state, screen, effects) {
  state.modal = null;
  state.repairId = null;
  state.armed = null;
  state.screen = screen;
  if (screen === "shop" && state.shopTut === 0 && state.tutorial.done) state.shopTut = 1;
  onEnter(state, screen);
  effects.push({ sound: "tap" });
  return ok();
}

function priceOf(id) {
  if (id === "pawpack") return SETTINGS.shop.pawPack.coins;
  if (id === "split") return SETTINGS.shop.split.coins;
  if (id === "wild") return SETTINGS.shop.wild.coins;
  if (id === "retry") return SETTINGS.shop.dailyRetry.coins;
  return null;
}

function buy(state, id, effects) {
  rollPack(state);
  const price = priceOf(id);
  if (price == null) return fail();
  if (id === "pawpack" && state.pawPackBought >= SETTINGS.shop.pawPack.perDay) {
    effects.push({ toast: "The Paw Pack is once a day." });
    return fail();
  }
  if (state.coins < price) {
    effects.push({ toast: "Not enough coins yet." });
    return fail();
  }
  state.coins -= price;
  state.boosts[id] += 1;
  if (id === "pawpack") state.pawPackBought += 1;
  effects.push({ sound: "coin", toast: "Tucked into your things." });
  return ok();
}

function buyCosmetic(state, id, effects) {
  if (!SETTINGS.cosmeticsEnabled) return fail();
  let found = null;
  for (const group of Object.values(SETTINGS.cosmetics)) {
    found = group.find((row) => row.id === id) || found;
  }
  if (!found) return fail();
  if (state.owned.includes(id)) {
    effects.push({ toast: "You already have that one." });
    return fail();
  }
  if (state.coins < found.coins) {
    effects.push({ toast: "Not enough coins yet." });
    return fail();
  }
  state.coins -= found.coins;
  state.owned.push(id);
  effects.push({ sound: "coin" });
  return ok();
}

function useBoost(state, id, effects) {
  if ((state.boosts[id] || 0) < 1) {
    effects.push({ toast: "Get one in the Shop." });
    return fail();
  }
  if (id === "pawpack") {
    state.boosts.pawpack -= 1;
    addPaws(state, SETTINGS.shop.pawPack.paws, true);
    effects.push({ sound: "jar", toast: `+${SETTINGS.shop.pawPack.paws} Paws` });
    if (state.modal && state.modal.type === "outofpaws") state.modal = null;
    return ok();
  }
  if (id === "split") {
    state.armed = state.armed === "split" ? null : "split";
    effects.push({ toast: state.armed ? "Tap an item to split it." : "Split put away." });
    return ok();
  }
  if (id === "wild") {
    const spot = mainNearest(state, "wild");
    if (spot < 0) {
      effects.push({ toast: "Merge, Store Or Sell Something", full: true });
      return fail();
    }
    state.boosts.wild -= 1;
    state.board[spot] = { chain: "wild", tier: 0 };
    effects.push({ sound: "lucky" });
    return ok();
  }
  if (id === "retry") {
    effects.push({ toast: "A retry waits on the Daily Challenge." });
    return fail();
  }
  return fail();
}

function topup(state, effects) {
  rollPack(state);
  if (state.boosts.pawpack > 0) return useBoost(state, "pawpack", effects);
  if (state.pawPackBought >= SETTINGS.shop.pawPack.perDay) {
    effects.push({ toast: "The Paw Pack is once a day." });
    return fail();
  }
  if (state.coins < SETTINGS.shop.pawPack.coins) {
    effects.push({ toast: "Not enough coins yet." });
    return fail();
  }
  state.coins -= SETTINGS.shop.pawPack.coins;
  state.pawPackBought += 1;
  addPaws(state, SETTINGS.shop.pawPack.paws, true);
  effects.push({ sound: "jar", toast: `+${SETTINGS.shop.pawPack.paws} Paws` });
  if (state.modal && state.modal.type === "outofpaws") state.modal = null;
  return ok();
}

function splitAt(state, index, effects) {
  if (state.armed !== "split") return fail();
  const which = state.screen === "dailyplay" ? "daily" : "main";
  const cells = which === "daily" ? state.daily.board : state.board;
  const item = cells[index];
  if (!item || item.chain === "wild" || item.tier < 2) {
    effects.push({ toast: "Too small to split." });
    return fail();
  }
  if ((state.boosts.split || 0) < 1) return fail();
  const cols = which === "daily" ? SETTINGS.daily.cols : SETTINGS.board.cols;
  const open = which === "daily" ? SETTINGS.daily.rows : openRows(state);
  const spot = nearest(cells, cols, open, index % cols);
  if (spot < 0) {
    effects.push({ toast: "Merge, Store Or Sell Something", full: true });
    return fail();
  }
  state.boosts.split -= 1;
  state.armed = null;
  const lower = { chain: item.chain, tier: item.tier - 1 };
  cells[index] = { ...lower };
  cells[spot] = { ...lower };
  effects.push({ sound: "merge" });
  return ok();
}

function tapBasket(state, chain, effects) {
  if (chain === "xmas" || state.screen === "dailyplay") return dailyBasket(state, effects);
  if (chain === "paint" && !paintOpen(state)) {
    effects.push({ toast: "The Paint Tin opens when the Picture is Fixed." });
    return fail();
  }
  if (state.paws < 1) {
    state.modal = { type: "outofpaws" };
    effects.push({ sound: "nope" });
    return fail();
  }
  const spot = mainNearest(state, chain);
  if (spot < 0) {
    effects.push({ toast: "Merge, Store Or Sell Something", full: true, sound: "nope" });
    return fail();
  }
  state.paws -= 1;
  notePlay(state, effects);
  let tier = 1;
  let lucky = false;
  if (state.tutorial.done && Math.random() < SETTINGS.paw.luckyDropChance) {
    tier = 2;
    lucky = true;
  }
  state.board[spot] = { chain, tier };
  noteDiscovery(state, chain, tier, effects);
  state.pop = { which: "main", index: spot, until: Date.now() + 400 };
  effects.push({ sound: lucky ? "lucky" : "pop", spawn: spot });
  return ok();
}

function dailyBasket(state, effects) {
  rollDaily(state);
  if (!state.daily.active) return fail();
  if (state.daily.paws < 1) {
    state.modal = { type: "dailyout" };
    effects.push({ sound: "nope" });
    return fail();
  }
  const cells = state.daily.board;
  const spot = nearest(cells, SETTINGS.daily.cols, SETTINGS.daily.rows, 2);
  if (spot < 0) {
    effects.push({ toast: "Merge something to make room.", full: true, sound: "nope" });
    return fail();
  }
  state.daily.paws -= 1;
  notePlay(state, effects);
  let tier = 1;
  let lucky = false;
  if (Math.random() < SETTINGS.paw.luckyDropChance) {
    tier = 2;
    lucky = true;
  }
  cells[spot] = { chain: "xmas", tier };
  noteDiscovery(state, "xmas", tier, effects);
  state.pop = { which: "daily", index: spot, until: Date.now() + 400 };
  effects.push({ sound: lucky ? "lucky" : "pop" });
  return ok();
}

function canMerge(a, b) {
  if (!a || !b) return false;
  if (a.chain === "wild" && b.chain === "wild") return false;
  if (a.chain === "wild") return b.chain !== "wild" && b.tier >= 1 && b.tier <= SETTINGS.wildMaxTier && b.tier < chainMax(b.chain);
  if (b.chain === "wild") return a.chain !== "wild" && a.tier >= 1 && a.tier <= SETTINGS.wildMaxTier && a.tier < chainMax(a.chain);
  return a.chain === b.chain && a.tier === b.tier && a.tier < chainMax(a.chain);
}

function mergeResult(a, b) {
  if (a.chain === "wild") return { chain: b.chain, tier: b.tier + 1 };
  if (b.chain === "wild") return { chain: a.chain, tier: a.tier + 1 };
  return { chain: a.chain, tier: a.tier + 1 };
}

function maybeCoin(state, effects) {
  if (Math.random() < SETTINGS.coins.mergeChance) {
    state.coins += SETTINGS.coins.mergeAmount;
    effects.push({ toast: `+${SETTINGS.coins.mergeAmount} Coins`, sound: "coin" });
  }
}

function drop(state, arg, effects) {
  const which = arg.which === "daily" ? "daily" : "main";
  const cells = which === "daily" ? state.daily.board : state.board;
  if (which === "daily" && !state.daily.active) return fail();
  const fromItem = readFrom(state, which, arg.from);
  if (!fromItem) return fail();

  if (arg.to.area === "sell" && which === "main") {
    writeFrom(state, which, arg.from, null);
    const coins = sellValue(fromItem);
    state.coins += coins;
    effects.push({ sound: "coin", toast: `+${fmt(coins)} Coins` });
    return ok();
  }

  if (arg.to.area === "order" && which === "main") {
    return deliver(state, arg.to.index, arg.from, fromItem, effects);
  }

  if ((arg.to.area === "storage" || arg.to.area === "store") && which === "main") {
    if (arg.from.area !== "cell") return fail();
    let slot = arg.to.area === "store" ? arg.to.index : state.storage.findIndex((cell) => !cell);
    if (state.storage[slot]) slot = state.storage.findIndex((cell) => !cell);
    if (slot < 0 || state.storage[slot]) {
      effects.push({ toast: "Storage is full." });
      return fail();
    }
    state.storage[slot] = fromItem;
    state.board[arg.from.index] = null;
    effects.push({ sound: "pop" });
    return ok();
  }

  if (arg.to.area === "cell") {
    if (which === "main" && !cellOpen(state, arg.to.index)) return fail();
    const other = cells[arg.to.index];
    if (!other) {
      writeFrom(state, which, arg.from, null);
      cells[arg.to.index] = fromItem;
      return ok();
    }
    if (arg.from.area === "cell" && arg.from.index === arg.to.index) return fail();
    if (!canMerge(fromItem, other)) {
      effects.push({ sound: "nope" });
      return fail();
    }
    const result = mergeResult(fromItem, other);
    writeFrom(state, which, arg.from, null);
    cells[arg.to.index] = result;
    noteDiscovery(state, result.chain, result.tier, effects);
    maybeCoin(state, effects);
    state.pop = { which, index: arg.to.index, until: Date.now() + 400 };
    effects.push({ sound: "merge", mergeChain: result.chain });
    if (which === "daily" && result.tier >= SETTINGS.daily.goalTier) winDaily(state, effects);
    return ok();
  }
  return fail();
}

function readFrom(state, which, from) {
  if (from.area === "cell") {
    const cells = which === "daily" ? state.daily.board : state.board;
    return cells[from.index] || null;
  }
  if (from.area === "store" && which === "main") return state.storage[from.index] || null;
  return null;
}

function writeFrom(state, which, from, value) {
  if (from.area === "cell") {
    const cells = which === "daily" ? state.daily.board : state.board;
    cells[from.index] = value;
  } else if (from.area === "store") {
    state.storage[from.index] = value;
  }
}

function deliver(state, orderIndex, from, item, effects) {
  const order = state.orders[orderIndex];
  if (!order || item.chain === "wild") {
    effects.push({ sound: "nope" });
    return fail();
  }
  const askIndex = order.items.findIndex((ask) => !ask.got && ask.chain === item.chain && ask.tier === item.tier);
  if (askIndex < 0) {
    effects.push({ sound: "nope" });
    return fail();
  }
  writeFrom(state, "main", from, null);
  order.items[askIndex].got = true;
  if (!order.items.every((ask) => ask.got)) {
    effects.push({ sound: "pop" });
    return ok();
  }
  state.hammers += order.hammers;
  addPaws(state, order.paws, false);
  if (order.coins) state.coins += order.coins;
  state.excitedUntil[order.who] = Date.now() + 1700;
  const bits = [`+${fmt(order.hammers)} Hammers`];
  if (order.paws) bits.push(`+${order.paws} Paws`);
  if (order.coins) bits.push(`+${order.coins} Coins`);
  effects.push({ sound: "order", toast: bits.join("  ") });
  if (order.tutorial || !state.tutorial.done) state.orders[orderIndex] = null;
  else state.orders[orderIndex] = makeOrder(state, order.who);
  return ok();
}

function takeCraft(state, chain, tier) {
  let index = state.board.findIndex((cell) => cell && cell.chain === chain && cell.tier === tier);
  if (index >= 0) {
    state.board[index] = null;
    return true;
  }
  index = state.storage.findIndex((cell) => cell && cell.chain === chain && cell.tier === tier);
  if (index >= 0) {
    state.storage[index] = null;
    return true;
  }
  return false;
}

function cashIn(state) {
  let coins = 0;
  for (const cell of state.board) coins += sellValue(cell);
  for (const cell of state.storage) coins += sellValue(cell);
  state.board = state.board.map(() => null);
  state.storage = state.storage.map(() => null);
  state.coins += coins;
  return coins;
}

function repair(state, effects) {
  const id = state.repairId;
  const item = itemById(id);
  if (!item) return fail();
  const stage = state.stages[id] || 0;
  if (!canRepair(state, id)) {
    effects.push({ toast: "Not ready just yet." });
    return fail();
  }
  const cost = item.costs[stage];
  if (cost.tier) takeCraft(state, item.chain, cost.tier);
  state.hammers -= cost.hammers;
  state.stages[id] = stage + 1;
  state.reactUntil = Date.now() + 900;
  effects.push({ sound: stage + 1 === 3 ? "perfect" : "repair", repair: id });

  if (stage + 1 === 3) {
    addPaws(state, SETTINGS.rewards.perfectPaws, false);
    state.coins += SETTINGS.rewards.perfectCoins;
    if (item.perfect) {
      state.styles[id] = 1;
      state.styleNew = true;
    }
  }

  const items = roomItems();
  const idx = items.findIndex((row) => row.id === id);
  if (stage + 1 === 1 && idx + 1 >= SETTINGS.rooms.living.startUnlocked && items[idx + 1] && !state.told[items[idx + 1].id]) {
    const next = items[idx + 1];
    state.told[next.id] = true;
    enqueue(state, { type: "info", title: next.name, text: `The ${next.name} is ready to fix.` });
  }
  if (id === "picture" && stage + 1 >= 1 && !state.seen.paint) {
    state.seen.paint = true;
    enqueue(state, {
      type: "info",
      title: "Paint Tin",
      text: "The Paint Tin is open. The Picture and the Back Wall need paint from it.",
    });
  }

  const done = items.every((row) => state.stages[row.id] >= 3);
  if (done && !state.finished) {
    state.finished = true;
    const coins = cashIn(state);
    state.queue = state.queue.filter((modal) => modal.type !== "info");
    enqueue(state, {
      type: "celebrate",
      coins,
      title: "Living Room",
      text: `The Living Room is finished. Ink and Muffin can finally rest. Leftover pieces became ${fmt(coins)} coins.`,
    });
    effects.push({ sound: "win" });
  }

  state.modal = null;
  state.repairId = null;
  flush(state);
  return ok();
}

function openRepair(state, id, effects) {
  if (!itemById(id) || !unlocked(state, id) || state.stages[id] >= 3) return fail();
  state.repairId = id;
  state.modal = { type: "repair" };
  effects.push({ sound: "tap" });
  return ok();
}

function pour(state, effects) {
  if (state.jar <= 0) return fail();
  const room = Math.max(0, SETTINGS.paw.cap - state.paws);
  const move = Math.min(room, state.jar);
  if (move <= 0) return fail();
  state.paws += move;
  state.jar -= move;
  effects.push({ sound: "jar", toast: `+${move} Paws` });
  return ok();
}

function startDaily(state, effects) {
  rollDaily(state);
  if (state.daily.active) {
    state.screen = "dailyplay";
    return ok();
  }
  if (state.daily.won || state.daily.tries >= SETTINGS.daily.maxTries) {
    effects.push({ toast: "That's all for today." });
    return fail();
  }
  let cost = 0;
  if (state.daily.tries > 0) {
    if (state.boosts.retry > 0) state.boosts.retry -= 1;
    else cost = SETTINGS.daily.retryCoins;
  }
  if (state.coins < cost) {
    effects.push({ toast: "Not enough coins yet." });
    return fail();
  }
  state.coins -= cost;
  state.daily.tries += 1;
  state.daily.paws = SETTINGS.daily.budget + state.daily.pity;
  state.daily.board = Array(SETTINGS.daily.cols * SETTINGS.daily.rows).fill(null);
  state.daily.active = true;
  state.screen = "dailyplay";
  state.modal = null;
  effects.push({ sound: "tap" });
  return ok();
}

function endDaily(state, won, effects) {
  if (!state.daily.active) return fail();
  state.daily.active = false;
  if (won) return ok();
  state.daily.pity += SETTINGS.daily.pityPerFail;
  state.screen = "daily";
  state.modal = {
    type: "info",
    title: "So Close",
    text: `Those paws are spent. The next try has ${SETTINGS.daily.budget + state.daily.pity} paws.`,
  };
  return ok();
}

function winDaily(state, effects) {
  state.daily.active = false;
  state.daily.won = true;
  state.daily.pity = 0;
  const reward = SETTINGS.daily.reward;
  addPaws(state, reward.paws, true);
  state.coins += reward.coins;
  const boost = reward.boosts[Math.floor(Math.random() * reward.boosts.length)];
  state.boosts[boost] += 1;
  const boostName = boost === "pawpack" ? "Paw Pack" : "Split";
  state.screen = "daily";
  state.modal = {
    type: "gift",
    title: "Today's Gift",
    paws: reward.paws,
    coins: reward.coins,
    boost: boostName,
  };
  effects.push({ sound: "win" });
}

function openStyles(state, effects) {
  const any = roomItems().some((item) => item.perfect && state.stages[item.id] >= 3);
  if (!any) {
    state.modal = {
      type: "info",
      title: "Styles",
      text: "Finish A Perfect Piece To Unlock Styles.",
    };
    return ok();
  }
  state.styleNew = false;
  state.modal = { type: "styles" };
  effects.push({ sound: "tap" });
  return ok();
}

function setStyle(state, arg, effects) {
  const item = itemById(arg.id);
  if (!item || !item.perfect || state.stages[arg.id] < 3) return fail();
  if (arg.index < 1 || arg.index > SETTINGS.styles.length) return fail();
  state.styles[arg.id] = arg.index;
  effects.push({ sound: "tap" });
  return ok();
}

function catchUp(state, now, onBoard) {
  rollDaily(state);
  rollPack(state);
  const elapsed = Math.max(0, Math.min(now - state.lastTs, 1000 * 60 * 60 * 48));
  state.lastTs = now;
  if (!elapsed) return false;
  state.refillAcc += elapsed;
  const per = SETTINGS.paw.refillSeconds * 1000;
  const gained = Math.floor(state.refillAcc / per);
  if (gained <= 0) return false;
  state.refillAcc -= gained * per;
  const space = Math.max(0, SETTINGS.paw.cap - state.paws - state.jar);
  const add = Math.min(space, gained);
  if (add <= 0) return true;
  if (onBoard && state.screen === "board") state.paws += add;
  else state.jar += add;
  return true;
}

function restore(state, snap) {
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, snap);
}

function apply(state, action, arg, effects) {
  if (!isAllowed(state, action)) return block();

  if (!state.introDone) {
    if (action !== "intro-next") return block();
    state.introStep += 1;
    if (state.introStep >= 5) {
      state.introDone = true;
      state.screen = "room";
      state.introStep = 4;
      prepareStep(state);
    }
    return ok();
  }

  if (action === "tutorial-done") {
    state.tutorial.done = true;
    state.orders = [makeOrder(state, "ink"), makeOrder(state, "muffin")];
    state.modal = null;
    enqueue(state, {
      type: "info",
      title: "The Board",
      text: "Tap a basket, then drag two matching pieces together. Fill an order to earn hammers.",
    });
    state.seen.board = true;
    return ok();
  }

  if (action === "shop-next" || action === "shop-skip" || action === "shop-done" || (action === "tab:hats" && state.shopTut === 3)) {
    state.shopTut = Math.min(4, state.shopTut + 1);
    return ok();
  }

  let result = fail();
  if (action.startsWith("go:")) result = go(state, action.slice(3), effects);
  else if (action.startsWith("open:")) result = openRepair(state, action.slice(5), effects);
  else if (action.startsWith("locked:")) {
    state.modal = { type: "info", title: "Locked", text: lockText(action.slice(7)) };
    result = ok();
  } else if (action.startsWith("soon:")) {
    state.modal = { type: "info", title: "Coming Soon", text: "This room is still quiet. It will open later." };
    result = ok();
  } else if (action.startsWith("basket:")) result = tapBasket(state, action.slice(7), effects);
  else if (action === "repair") result = repair(state, effects);
  else if (action === "pour") result = pour(state, effects);
  else if (action === "drop") {
    if (!state.tutorial.done) {
      const snap = JSON.parse(JSON.stringify(state));
      result = drop(state, arg || {}, effects);
      const tag = dropTag(arg, effects);
      const exp = STEPS[state.tutorial.step].expect;
      if (!result.ok || tag !== exp) {
        restore(state, snap);
        effects.length = 0;
        return result.ok ? block() : result;
      }
    } else {
      result = drop(state, arg || {}, effects);
    }
  }
  else if (action.startsWith("buy:")) result = buy(state, action.slice(4), effects);
  else if (action.startsWith("cosmetic:")) result = buyCosmetic(state, action.slice(9), effects);
  else if (action.startsWith("use:")) result = useBoost(state, action.slice(4), effects);
  else if (action === "topup") result = topup(state, effects);
  else if (action === "split-at") result = splitAt(state, arg, effects);
  else if (action === "dismiss") {
    state.modal = null;
    flush(state);
    result = ok();
  } else if (action === "chain") {
    state.modal = { type: "chain" };
    result = ok();
  } else if (action === "styles") result = openStyles(state, effects);
  else if (action === "set-style") result = setStyle(state, arg, effects);
  else if (action.startsWith("tab:")) {
    const tab = SETTINGS.shopTabs.find((row) => row.id === action.slice(4));
    if (!tab) return fail();
    const live = tab.live || (SETTINGS.cosmeticsEnabled && tab.group);
    if (!live) {
      state.modal = { type: "info", title: "Coming Soon", text: "These are not in the Shop yet." };
      return ok();
    }
    state.shopTab = tab.id;
    result = ok();
  } else if (action === "start-daily") result = startDaily(state, effects);
  else if (action === "end-daily") result = endDaily(state, false, effects);
  else if (action === "toggle:sound") {
    state.sound = !state.sound;
    result = ok();
  } else if (action === "toggle:music") {
    state.music = !state.music;
    effects.push({ music: true });
    result = ok();
  } else if (action === "ask-reset") {
    state.modal = {
      type: "confirm",
      title: "Start Again",
      text: "This clears the Living Room on this device.",
    };
    result = ok();
  } else if (action === "confirm-reset") {
    return { ok: true, blocked: false, reset: true };
  } else if (action === "shop-link") {
    state.shopTab = "styles";
    result = go(state, "shop", effects);
  }

  if (result.ok && !state.tutorial.done) {
    const exp = STEPS[state.tutorial.step] && STEPS[state.tutorial.step].expect;
    if (exp === action || (action === "drop" && dropTag(arg, effects) === exp)) advanceTutorial(state, effects);
  }
  if (result.ok && action === "buy:pawpack" && state.shopTut === 2) state.shopTut = 3;
  return result;
}

function dropTag(arg, effects) {
  if (!arg || !arg.to) return "";
  if (arg.to.area === "sell") return "sell";
  if (arg.to.area === "order") return `deliver:${arg.to.index}`;
  if (arg.to.area === "storage" || arg.to.area === "store") return "store";
  const merged = effects.find((row) => row.mergeChain);
  if (arg.to.area === "cell" && merged) return `merge:${merged.mergeChain}`;
  return "move";
}

export function createGame(storage = globalThis.localStorage) {
  let state = freshState();
  try {
    const raw = storage.getItem(KEY);
    if (raw) state = sanitize(JSON.parse(raw));
  } catch {
    state = freshState();
  }

  function persist() {
    storage.setItem(KEY, JSON.stringify(state));
  }
  persist();

  function perform(action, arg) {
    const effects = [];
    const res = apply(state, action, arg, effects);
    if (res.reset) {
      state = freshState();
      persist();
      return { ok: true, blocked: false, effects, reset: true };
    }
    if (res.ok) persist();
    return { ...res, effects };
  }

  function tick(now = Date.now()) {
    const changed = catchUp(state, now, state.screen === "board");
    if (changed) persist();
    return changed;
  }

  return {
    perform,
    tick,
    persist,
    get state() { return state; },
  };
}

export { STEPS, SHOP, STAGE_NAMES, chainName, fmt };
