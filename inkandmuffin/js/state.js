import {
  SETTINGS, STAGE_NAMES, baseCount, builtCount, chainMax, chainName, costItems, fmt, itemById, rewardById, roomItems, slotFits, yesterday, ymd,
} from "./settings.js";
import {
  migrateCell, migrateDiscovered, shiftTier, ensureBaskets, coverFreshRows,
  samePlay, playMerge, rollDrop, uncoverNear, maybeBubble, bumpXp, seedLevel, expireTimed,
  layBoard, nearestEmpty,
} from "./boardplay.js";

const KEY = "inkandmuffin.merge.v4";

function money(n) {
  const value = Math.floor(Number(n));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function scrub(state) {
  state.coins = money(state.coins);
  state.paws = money(state.paws);
  state.hammers = money(state.hammers);
  state.jar = money(state.jar);
}

function addCoins(state, n) {
  const add = Math.floor(Number(n));
  state.coins = money(money(state.coins) + (Number.isFinite(add) && add > 0 ? add : 0));
}

function takeCoins(state, price) {
  const cost = Math.floor(Number(price));
  const have = money(state.coins);
  if (!Number.isFinite(cost) || cost < 0 || have < cost) return false;
  state.coins = have - cost;
  return true;
}

const STEPS = [
  { id: "intro", screen: "room", say: "This is your Living Room. It's a little plain right now, so let's brighten it up!", hl: "tutor-next", btn: "Next", expect: "tutor-next" },
  { id: "sofa-tap", item: "sofa", screen: "room", say: "Let's start with a sofa! Tap the hammer on the Sofa.", hl: "disc-sofa", expect: "open:sofa" },
  { id: "sofa-style", item: "sofa", screen: "room", say: "Here's the sofa we'll build. Tap Build.", hl: "", expect: "choose-style", lit: true },
  { id: "sofa-plan", item: "sofa", screen: "room", say: "This is your Build Plan. Each step needs pieces from the board.", hl: "plan-top", btn: "Next", expect: "tutor-next", planTop: true },
  { id: "sofa-play", screen: "room", say: "You can earn those pieces on the board. Let's head there.", hl: "go-board", expect: "go:board" },
  { id: "board-intro", screen: "board", say: "This is the play board.", hl: "tutor-next", btn: "Next", expect: "tutor-next" },
  { id: "basket1", screen: "board", say: "Tap the Yarn Basket. One paw drops a piece.", hl: "basket-yarn", expect: "basket:yarn" },
  { id: "paws", screen: "board", say: "Paws pay for pieces.", hl: "paw-pill", btn: "Next", expect: "tutor-next" },
  { id: "basket2", screen: "board", say: "Tap the Yarn Basket again.", hl: "basket-yarn", expect: "basket:yarn" },
  { id: "merge", screen: "board", say: "Drag one piece onto the other.", hls: ["pair-yarn-1"], expect: "merge:yarn" },
  { id: "deliver", screen: "board", say: "Ink wants that Yarn Ball. Drag it over to fill the order!", hls: ["order-0", "yarn-ball"], expect: "deliver:0" },
  { id: "basket3", screen: "board", say: "Tap the Yarn Basket once more.", hl: "basket-yarn", expect: "basket:yarn" },
  { id: "deliver2", screen: "board", say: "Muffin wants a Yarn Tuft. Drag it over to fill the order!", hls: ["order-1", "yarn-tuft"], expect: "deliver:1" },
  { id: "free-web", screen: "board", say: "Drag this Yarn Tuft onto the Dust Bunny. That removes the Dust Bunny!", hls: ["tuft-web", "tuft-loose"], expect: "web" },
  { id: "store", screen: "board", say: "This is your Storage! Drag a piece into it to save for later.", hls: ["storage", "store-piece"], expect: "store" },
  { id: "recycle", screen: "board", say: "Recycle clears a spare. Drag a piece onto it.", hls: ["recycle", "recycle-piece"], expect: "recycle" },
  { id: "back", screen: "board", say: "You've got the hang of the board! Let's go Back To Build!", hls: ["back-room"], expect: "go:room" },
  { id: "sofa-gift", item: "sofa", screen: "room", say: "Here's a gift with everything the sofa needs!", hl: "gift-go", expect: "claim-gift", lit: true, gift: true },
  { id: "sg1", item: "sofa", screen: "room", say: "Tap Build to start!", hl: "build-go", expect: "ask-build-step", lit: true },
  { id: "sg1y", item: "sofa", screen: "room", say: "Tap Yes.", hl: "spend-yes", expect: "spend-yes", lit: true },
  { id: "sofa-self", item: "sofa", screen: "room", say: "Now finish the sofa off yourself!", hl: "", expect: "sofa-done" },
  { id: "sofa-done", screen: "room", say: "Lovely sofa! Next, let's give the walls a fresh coat of paint.", hl: "room-space", btn: "Next", expect: "tutor-next", low: true },
  { id: "wall-tap", item: "wall", screen: "room", say: "Tap the hammer on the Wall Paint.", hl: "disc-wall", expect: "open:wall" },
  { id: "wall-style", item: "wall", screen: "room", say: "Here's the paint for the walls. Tap Build.", hl: "", expect: "choose-style", lit: true },
  { id: "wall-plan", item: "wall", screen: "room", say: "This is your Build Plan. Tap Build to start painting.", hl: "plan-top", planTop: true, expect: "ask-build-step", lit: true },
  { id: "wg1y", item: "wall", screen: "room", say: "Tap Yes.", hl: "spend-yes", expect: "spend-yes", lit: true },
  { id: "wall-cheer", screen: "room", say: "Well done! The walls are looking better already.", hl: "room-space", btn: "Next", expect: "tutor-next", low: true },
  { id: "wall-gift", item: "wall", screen: "room", say: "Let's finish the walls! Here's a gift with everything you need.", hl: "gift-go", expect: "claim-gift", lit: true, gift: true },
  { id: "wg2", item: "wall", screen: "room", say: "Tap Build to keep going!", hl: "build-go", expect: "ask-build-step", lit: true },
  { id: "wg2y", item: "wall", screen: "room", say: "Tap Yes.", hl: "spend-yes", expect: "spend-yes", lit: true },
  { id: "wg3", item: "wall", screen: "room", say: "One more step to finish! Tap Build.", hl: "build-go", expect: "ask-build-step", lit: true },
  { id: "wg3y", item: "wall", screen: "room", say: "Tap Yes.", hl: "spend-yes", expect: "spend-yes", lit: true },
  { id: "walls-done", screen: "room", say: "The walls are painted! The Rug and the Lamp are ready to build too.", hl: "room-space", btn: "Next", expect: "tutor-next", low: true },
  { id: "free", screen: "room", say: "The house is now yours! Build it up as you like.", hl: "tutor-next", btn: "Let's Go", expect: "tutorial-done" },
];

const SHOP = [
  { say: "This is the Shop. Spend coins on Boosts.", hl: "tab-boosts", btn: "Next", expect: "shop-next" },
  { say: `A Paw Pack is ${fmt(SETTINGS.shop.pawPack.coins)} coins. Buy one, or skip it for now.`, hl: "boost-pawpack", btn: "Skip", expect: "shop-skip" },
  { say: "Furniture and Walls hold the styles. They are a small treat.", hl: "tab-furniture", btn: "Got It", expect: "shop-done" },
];

const DAYSTEPS = [
  { id: "day-intro", say: "This is the Daily Build. Three chains today, and a reward when both orders are done.", hl: "", btn: "Next", expect: "day-next" },
  { id: "day-orders", say: "Each pet wants three pieces. Finish both orders to pick your reward.", hl: "", btn: "Next", expect: "day-next" },
  { id: "day-open", say: "Tap Rewards to browse the prizes.", hl: "day-rewards", expect: "open-day-rewards" },
  { id: "day-timer", say: "Come back tomorrow for new orders.", hl: "day-timer", btn: "Next", expect: "day-next" },
];

const WEEKLY = [
  { id: "week-intro", say: "This is the Weekly Challenge. Earn rare and exclusive rewards here.", hl: "", btn: "Next", expect: "weekly-next" },
  { id: "week-orders", say: "Orders reset each day. Complete them to build your Weekly Streak.", hl: "", btn: "Next", expect: "weekly-next" },
  { id: "week-rewards", say: "Tap Rewards to see your progress.", hl: "rewards", expect: "open-rewards" },
  { id: "week-timer", say: "This is the Weekly Timer. Reach the prize before it runs out.", hl: "week-timer", btn: "Next", expect: "weekly-next" },
];

function ok() { return { ok: true, blocked: false }; }
function fail() { return { ok: false, blocked: false }; }
function block() { return { ok: false, blocked: true }; }

function blankStages() {
  const stages = {};
  for (const item of roomItems()) stages[item.id] = null;
  return stages;
}

function packBoard(old, slots, storage) {
  const board = Array(slots).fill(null);
  const extra = [];
  if (Array.isArray(old)) {
    old.forEach((cell, index) => {
      // Boost Wild pieces and Odd Socks are no longer in the game, so old saves drop them.
      if (!cell || cell.present || cell.chain === "wild" || cell.kind === "sock") return;
      if (cell.need) {
        cell = { ...cell };
        delete cell.need;
      }
      if (index < slots && !board[index]) board[index] = cell;
      else extra.push(cell);
    });
  }
  for (const cell of extra) {
    const spot = board.findIndex((entry) => !entry);
    if (spot >= 0) board[spot] = cell;
    else if (storage) {
      const slot = storage.findIndex((entry) => !entry);
      if (slot >= 0) storage[slot] = cell;
    }
  }
  return board;
}

function seedSeen(state) {
  const look = (cell) => {
    if (!cell || !cell.chain || cell.chain === "wild") return;
    state.discovered[cell.chain] = Math.max(state.discovered[cell.chain] || 0, cell.tier || 0);
  };
  (state.board || []).forEach(look);
  (state.storage || []).forEach(look);
  if (state.daily && state.daily.board) state.daily.board.forEach(look);
  if (state.daybuild && state.daybuild.board) state.daybuild.board.forEach(look);
}

function boxIndexes() {
  if (!SETTINGS.board.boxesEnabled) return [];
  return SETTINGS.board.boxes.map((box) => box.index);
}

function boxLootMap() {
  const loot = {};
  for (const box of SETTINGS.board.boxes) loot[box.index] = { chain: box.chain, tier: box.tier };
  return loot;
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

function starterBoard() {
  if (SETTINGS.tutorial.enabled) {
    const board = Array(SETTINGS.board.cols * SETTINGS.board.rows).fill(null);
    for (const web of SETTINGS.board.webs) {
      if (web.index < board.length) board[web.index] = { chain: web.chain, tier: web.tier, cobweb: true };
    }
    return board;
  }
  return layBoard("main");
}

function freshDaily(now = Date.now()) {
  const week = mondayKey(now);
  return {
    week,
    day: "",
    board: Array(SETTINGS.daily.cols * SETTINGS.daily.rows).fill(null),
    orders: [null, null],
    doneDays: [],
    treeDays: treeDayList(week),
    weekClaimed: false,
  };
}

export function freshState() {
  return {
    v: 4,
    roomV: 2,
    paws: SETTINGS.paw.cap,
    jar: 0,
    hammers: 0,
    coins: 0,
    refillAcc: 0,
    lastTs: Date.now(),
    boosts: { pawpack: 0, split: 0, wild: 0 },
    rewards: [],
    owned: [],
    pawPackDay: "",
    pawPackBought: 0,
    discovered: { yarn: 0, sticks: 0, paint: 0, xmas: 0, ginger: 0, snow: 0 },
    stages: blankStages(),
    chosen: {},
    ownedStyles: {},
    styleNew: false,
    admire: false,
    hintIndex: null,
    unlockedRooms: ["living"],
    furnTab: "decor",
    board: starterBoard(),
    boxes: boxIndexes(),
    boxLoot: boxLootMap(),
    storage: Array(SETTINGS.storageSlots).fill(null),
    orders: SETTINGS.tutorial.enabled ? [tutorialYarnOrder(), null] : [null, null],
    daily: freshDaily(),
    seen: { room: !SETTINGS.tutorial.enabled, board: !SETTINGS.tutorial.enabled, house: !SETTINGS.tutorial.enabled, dailyDay: "", paint: false, finish: false, styleTip: false, starterGift: false, weeklyIntro: false },
    told: {},
    tutorial: { step: 0, done: !SETTINGS.tutorial.enabled, script: 9 },
    level: 1,
    xp: 0,
    boardSkin: "classic",
    ownedBoards: ["classic"],
    shifted: 11,
    foundBaskets: ["yarn"],
    styleMode: false,
    tutorDrag: null,
    shopTut: 0,
    weeklyTut: 0,
    starterArmed: false,
    introDone: !SETTINGS.tutorial.enabled,
    introStep: 0,
    finished: false,
    sound: true,
    music: true,
    screen: "home",
    cast: SETTINGS.defaultCast.map((spot) => ({ ...spot })),
    treatDay: "",
    skipTreat: false,
    pending: null,
    modal: null,
    queue: [],
    repairId: null,
    shopTab: "furniture",
    armed: null,
    excitedUntil: { ink: 0, muffin: 0 },
    pop: null,
    reactUntil: 0,
  };
}

function sanitize(raw) {
  const base = freshState();
  if (!raw || raw.v !== 4 || !raw.stages) return base;
  const state = { ...base, ...raw };
  state.stages = { ...base.stages, ...raw.stages };
  // The Living Room was rebuilt with new pieces. Older saves start the room again.
  if (raw.roomV !== 2) {
    state.stages = blankStages();
    state.chosen = {};
    state.roomV = 2;
  }
  state.chosen = { ...base.chosen, ...(raw.chosen || {}) };
  state.ownedStyles = { ...base.ownedStyles, ...(raw.ownedStyles || {}) };
  state.boxLoot = { ...base.boxLoot, ...(raw.boxLoot || {}) };
  state.unlockedRooms = Array.isArray(raw.unlockedRooms) ? raw.unlockedRooms.slice() : base.unlockedRooms.slice();
  state.boosts = { pawpack: 0, split: 0, wild: 0 };
  state.armed = null;
  state.hammers = 0;
  if (state.shopTab === "boosts") state.shopTab = "furniture";
  state.discovered = { ...base.discovered, ...raw.discovered };
  state.seen = { ...base.seen, ...raw.seen };
  state.told = raw.told || {};
  state.excitedUntil = raw.excitedUntil || { ink: 0, muffin: 0 };
  state.boxes = SETTINGS.board.boxesEnabled && Array.isArray(raw.boxes) ? raw.boxes.slice() : [];
  state.admire = false;
  state.cast = validCast(raw.cast) ? raw.cast.map((spot) => ({ id: spot.id, mirror: !!spot.mirror })) : base.cast.map((spot) => ({ ...spot }));
  state.pending = null;
  state.owned = Array.isArray(raw.owned) ? raw.owned : [];
  state.queue = Array.isArray(raw.queue) ? raw.queue : [];
  const cells = SETTINGS.board.cols * SETTINGS.board.rows;
  state.storage = Array.isArray(raw.storage) && raw.storage.length === SETTINGS.storageSlots ? raw.storage.map((cell) => (cell && (cell.chain === "wild" || cell.kind === "sock") ? null : cell)) : base.storage;
  state.board = packBoard(raw.board, cells, state.storage);
  state.orders = Array.isArray(raw.orders) && raw.orders.length >= 2 ? raw.orders.map((order) => order || null) : base.orders;
  state.orders.forEach((order) => { if (order) order.hammers = 0; });
  state.daily = raw.daily && raw.daily.week ? { ...freshDaily(), ...raw.daily } : freshDaily();
  const slots = SETTINGS.daily.cols * SETTINGS.daily.rows;
  state.daily.board = packBoard(state.daily.board, slots);
  state.daybuild = raw.daybuild && raw.daybuild.day ? raw.daybuild : null;
  if (state.daybuild && state.daybuild.reward && state.daybuild.reward.kind === "item") state.daybuild.reward.kind = "xmas";
  if (state.daybuild && state.daybuild.reward && state.daybuild.reward.kind === "boost") state.daybuild.reward = { kind: "paws", paws: 50 };
  if (state.daybuild) {
    state.daybuild.board = packBoard(state.daybuild.board, slots);
    if (state.daybuild.pickWaiting == null) {
      const finished = Array.isArray(state.daybuild.orders) && state.daybuild.orders.length > 0 && state.daybuild.orders.every((row) => !row);
      state.daybuild.pickWaiting = !state.daybuild.claimed && finished;
    }
    if (state.daybuild.claimed && !state.daybuild.earned) state.daybuild.earned = state.daybuild.day;
  }
  if (!SETTINGS.weeklyEnabled && state.screen === "daily") state.screen = "home";
  state.pawJarStep = Number(raw.pawJarStep) || 0;
  state.pawJarReturn = raw.pawJarReturn || "board";
  state.revealedRooms = Array.isArray(raw.revealedRooms) ? raw.revealedRooms.slice() : ["living"];
  state.tutorial = { ...base.tutorial, ...(raw.tutorial || {}) };
  state.rewards = Array.isArray(raw.rewards) ? raw.rewards.slice() : [];
  if (Array.isArray(raw.dailyItems)) {
    for (const id of raw.dailyItems) if (!state.rewards.includes(id)) state.rewards.push(id);
  }
  state.ownedBoards = Array.isArray(raw.ownedBoards) && raw.ownedBoards.length ? raw.ownedBoards.slice() : ["classic"];
  if (!state.ownedBoards.includes("classic")) state.ownedBoards.unshift("classic");
  state.boardSkin = state.ownedBoards.includes(state.boardSkin) ? state.boardSkin : "classic";
  if ((raw.shifted || 0) < 11) {
    const oldLen = Array.isArray(raw.board) ? raw.board.length : 0;
    const fixAsk = (ask) => (ask && ask.chain ? { ...ask, tier: shiftTier(ask.chain, ask.tier) } : ask);
    const fixOrder = (order) => (order && order.items ? { ...order, items: order.items.map(fixAsk) } : order);
    state.board = state.board.map(migrateCell);
    state.storage = state.storage.map(migrateCell);
    state.daily.board = (state.daily.board || []).map(migrateCell);
    if (state.daybuild && state.daybuild.board) state.daybuild.board = state.daybuild.board.map(migrateCell);
    state.orders = state.orders.map(fixOrder);
    if (state.daily.orders) state.daily.orders = state.daily.orders.map(fixOrder);
    if (state.daybuild && state.daybuild.orders) state.daybuild.orders = state.daybuild.orders.map(fixOrder);
    state.discovered = migrateDiscovered(state.discovered);
    if (oldLen && oldLen < state.board.length) coverFreshRows(state.board, oldLen);
    ensureBaskets(state);
    if (!raw.level) seedLevel(state);
  }
  state.shifted = 11;
  state.level = state.level || 1;
  state.xp = state.xp || 0;
  if (!SETTINGS.tutorial.enabled) {
    state.tutorial.done = true;
    state.introDone = true;
    state.seen.board = true;
    state.seen.room = true;
    state.seen.house = true;
  }
  scrub(state);
  seedSeen(state);
  if (!state.introDone && state.screen !== "intro") {
    state.screen = "home";
  } else if (state.introDone && !state.tutorial.done) {
    const script = state.tutorial.script || 0;
    if (script < 5) {
      state.tutorial.step = 0;
      state.tutorial.script = 6;
      state.screen = "room";
      state.modal = null;
      state.repairId = null;
      if ((state.stages.wall ?? 0) < 3) state.stages.wall = null;
      if ((state.stages.sofa ?? 0) < 3) state.stages.sofa = null;
    } else if (script === 5) {
      let at = state.tutorial.step || 0;
      if (at === 25 || at === 26) at = 25;
      else if (at === 34 || at === 35) at = 32;
      else if (at > 35) at = at - 1;
      else if (at > 26) at = at - 2;
      state.tutorial.step = at;
      state.tutorial.script = 6;
    }
    if ((state.tutorial.script || 0) === 6) {
      const at = state.tutorial.step || 0;
      let next = at;
      if (at <= 24) next = at;
      else if (at <= 26) next = 25;
      else if (at === 27) next = 27;
      else if (at === 28) next = 28;
      else if (at === 29) next = 30;
      else if (at === 30) next = 31;
      else if (at === 31) next = 32;
      else if (at === 32 || at === 33) next = 33;
      else if (at === 34) next = 35;
      else next = 37;
      state.tutorial.step = next;
      state.tutorial.script = 7;
    }
    state.tutorial.step = Math.min(state.tutorial.step || 0, STEPS.length - 1);
    const step = STEPS[state.tutorial.step] || STEPS[0];
    state.screen = step.screen;
    const resumed = STEPS[state.tutorial.step] || STEPS[0];
    if (resumed.expect === "ask-build-step" || resumed.expect === "spend-yes" || resumed.expect === "ask-build" || resumed.expect === "choose-style") {
      const id = resumed.item || "sofa";
      state.repairId = id;
      const item = itemById(id);
      const stage = state.stages[id];
      const cost = item && stage != null ? item.costs[stage] : null;
      if (resumed.expect === "spend-yes" && cost) {
        state.pending = { kind: "build" };
        state.modal = { type: "spend", title: item.name, itemId: id, cost };
      } else if (resumed.expect === "ask-build") {
        state.modal = { type: "build-ask", itemId: id };
      } else if (resumed.expect === "choose-style") {
        state.modal = { type: "build-styles", itemId: id };
      } else if (stage != null && stage < 3) {
        state.modal = { type: "build", itemId: id };
      }
    }
    prepareStep(state);
  }
  // New sofa-first tutorial. An unfinished older tutorial starts again from the top.
  if (state.tutorial && !state.tutorial.done && (state.tutorial.script || 0) < 9) {
    state.tutorial.step = 0;
    state.tutorial.script = 9;
    state.screen = "room";
    state.modal = null;
    state.repairId = null;
    state.stages.wall = null;
    state.stages.sofa = null;
  }
  // The style lesson steps were taken out. Move older saves past them.
  if (state.tutorial && !state.tutorial.done && (state.tutorial.script || 0) === 7) {
    const at = state.tutorial.step || 0;
    if (at >= 33) state.tutorial.step = at <= 36 ? 33 : at - 4;
    state.tutorial.script = 8;
  }
  if (!SETTINGS.dailyEnabled && state.screen === "daybuild") state.screen = "home";
  rollDaily(state);
  syncRoomOrders(state);
  return state;
}

export function unlocked(state, id) {
  const item = itemById(id);
  if (!item) return false;
  if (!item.unlockAfter) return true;
  return (state.stages[item.unlockAfter] || 0) >= 3 || (state.stages[id] ?? null) != null;
}

export function paintOpen() {
  return true;
}

export function openRows() {
  return SETTINGS.board.rows;
}

export function countItem(state, chain, tier) {
  let n = 0;
  for (const cell of state.board) if (cell && !cell.cobweb && cell.chain === chain && cell.tier === tier) n += 1;
  for (const cell of state.storage) if (cell && cell.chain === chain && cell.tier === tier) n += 1;
  return n;
}

export function canRepair(state, id) {
  const item = itemById(id);
  if (!item || !unlocked(state, id)) return false;
  const stage = state.stages[id];
  if (item.callback || stage == null || stage >= 3) return false;
  const cost = item.costs[stage];
  if (!cost) return false;
  const want = {};
  for (const need of costItems(item, cost)) {
    const key = need.chain + ":" + need.tier;
    want[key] = (want[key] || 0) + 1;
    if (countItem(state, need.chain, need.tier) < want[key]) return false;
  }
  return true;
}

export function discKind(state, id) {
  const stage = state.stages[id];
  if (state.styleMode) return stage >= 3 ? "style" : "none";
  if (stage >= 3) return "none";
  if (!unlocked(state, id)) return "none";
  if (itemById(id)?.callback) return "grey";
  if (stage == null) return "gold";
  return canRepair(state, id) ? "gold" : "grey";
}

export function progressCount(state) {
  return roomItems().reduce((sum, item) => sum + (state.stages[item.id] || 0), 0);
}

export function recycleGain(item) {
  if (!item) return { paws: 0, coins: 0 };
  if (item.chain === "wild") return { paws: SETTINGS.recycle.wildPaws, coins: 0 };
  if (item.tier <= 2) return { paws: 0, coins: 0 };
  return {
    paws: Math.floor(baseCount(item.tier) / SETTINGS.recycle.pawsPer),
    coins: item.tier >= SETTINGS.recycle.coinFromTier ? SETTINGS.recycle.coin : 0,
  };
}

function pawJarView(state) {
  if (state.pawJarStep === 2 && state.screen === "home") {
    return { say: "This is the Paw Jar. Tap it to collect the paws!", hl: "paw-jar", hls: ["paw-jar"], btn: "", act: "pour", lit: false, planTop: false, id: "paw-jar", gift: false };
  }
  if (state.pawJarStep === 3 && state.screen === "home") {
    return { say: "Your Paw Jar will slowly refill even when you're not in the game! It can only hold so many Paws though, so be sure to play regularly and empty it!", hl: "", hls: [], btn: "Next", act: "pawjar-done", lit: false, planTop: false, id: "paw-jar-next", gift: false };
  }
  return null;
}

function weeklyView(state) {
  if (!state.weeklyTut || state.weeklyTut < 1 || state.weeklyTut > WEEKLY.length || state.screen !== "daily") return null;
  const step = WEEKLY[state.weeklyTut - 1];
  const hls = step.hl && step.hl !== "tutor-next" ? [step.hl] : [];
  return { say: step.say, hl: step.hl || "", hls, btn: step.btn || "", act: step.expect, lit: false, planTop: false, id: step.id, gift: false };
}

export function tutorialView(state) {
  const jar = pawJarView(state);
  if (jar) return jar;
  const day = dayView(state);
  if (day) return day;
  const weekly = weeklyView(state);
  if (weekly) return weekly;
  if (!state.introDone || state.tutorial.done) {
    if (state.shopTut > 0 && state.shopTut < 4 && state.screen === "shop") {
      const step = SHOP[state.shopTut - 1];
      return { say: step.say, hl: step.hl, hls: step.hl ? [step.hl] : [], btn: step.btn, act: step.expect === "shop-skip" ? "shop-skip" : step.expect, lit: false, planTop: false, id: "", gift: false };
    }
    return null;
  }
  const step = STEPS[state.tutorial.step];
  if (!step) return null;
  const hls = step.hls || (step.hl && step.hl !== "tutor-next" ? [step.hl] : []);
  return { say: step.say, hl: step.hl || "", hls, btn: step.btn || "", act: step.expect, lit: !!step.lit, planTop: !!step.planTop, low: !!step.low, id: step.id, gift: !!step.gift };
}

export function lockText(id) {
  const item = itemById(id);
  const prev = item && itemById(item.unlockAfter);
  if (!item || !prev) return "This one opens a little later.";
  return `The ${item.name} opens when the ${prev.name} is Fixed.`;
}

function dayView(state) {
  if (!state.daybuild || state.screen !== "daybuild") return null;
  const stepNo = state.daybuild.tut;
  if (stepNo < 1 || stepNo > DAYSTEPS.length) return null;
  const step = DAYSTEPS[stepNo - 1];
  const hls = step.hl ? [step.hl] : [];
  return { say: step.say, hl: step.hl || "", hls, btn: step.btn || "", act: step.expect, lit: false, planTop: false, id: step.id, gift: false };
}

function currentExpect(state) {
  if (!state.introDone) return "intro-next";
  if (state.daybuild && state.daybuild.tut >= 1 && state.daybuild.tut <= DAYSTEPS.length && state.screen === "daybuild") {
    return DAYSTEPS[state.daybuild.tut - 1].expect;
  }
  if (state.weeklyTut >= 1 && state.weeklyTut <= WEEKLY.length && state.screen === "daily") return WEEKLY[state.weeklyTut - 1].expect;
  if (!state.tutorial.done) return STEPS[state.tutorial.step].expect;
  if (state.shopTut > 0 && state.shopTut < 4 && state.screen === "shop") return SHOP[state.shopTut - 1].expect;
  return null;
}

function isAllowed(state, action) {
  if (state.pawJarStep === 1) return ["pawjar-go", "go:settings", "dismiss"].includes(action);
  if (state.pawJarStep === 2) return action === "pour" || action === "go:settings";
  if (state.pawJarStep === 3) return action === "pawjar-done" || action === "go:settings";
  const exp = currentExpect(state);
  if (!state.introDone) {
    return ["play", "intro-next", "go:settings", "go:home", "toggle:sound", "toggle:music", "mute", "dismiss", "ask-reset", "confirm-reset"].includes(action);
  }
  if (action === "go:settings" || action === "play") return true;
  if (["ask-reset", "confirm-reset", "toggle:sound", "toggle:music", "mute"].includes(action)) return true;
  if (action === "dismiss") {
    if (state.weeklyTut === 4 && state.screen === "daily") return false;
    if (state.screen === "settings" || (state.modal && state.modal.type === "confirm")) return true;
    if (!exp || state.tutorial.done) return true;
    if (exp === "sofa-done") return false;
    if (exp === "style-close") return true;
    if (["choose-style", "ask-build-step", "spend-yes", "claim-gift"].includes(exp)) return false;
    return true;
  }
  if (state.screen === "settings" && action === "go:home") return true;
  if (!exp) return true;
  if (action === "drop" && ["merge:yarn", "merge:sticks", "deliver:0", "deliver:1", "recycle", "store", "web"].includes(exp)) return true;
  if (exp === "spend-yes" && (action === "ask-build-step" || action === "ask-repair")) return true;
  if (exp === "choose-style" && (action === "choose-style" || action.startsWith("pick:"))) return true;
  if (exp === "sofa-done" && (action === "ask-build-step" || action === "spend-yes")) return true;
  if (exp === "style-close" && (action === "dismiss" || action.startsWith("apply-style:"))) return true;
  if (exp === "apply-style" && action.startsWith("apply-style:")) return true;
  if (exp === "shop-skip") return action === "shop-skip" || action === "ask-buy:pawpack" || action === "spend-yes";
  if (exp === "shop-done") return action === "shop-done" || action === "tab:furniture";
  if (exp === "weekly-next") return action === "weekly-next";
  if (exp === "open-rewards") return action === "open-rewards";
  if (exp === "open-day-rewards") return action === "open-day-rewards";
  if (exp === "day-next") return action === "day-next";
  return action === exp;
}

function matchesExpect(exp, action, arg, effects) {
  if (!exp) return false;
  if (exp === action) return true;
  if (action === "drop" && dropTag(arg, effects) === exp) return true;
  if (exp === "apply-style" && action.startsWith("apply-style:")) return true;
  if (exp === "choose-style" && action === "choose-style") return true;
  if (exp === "style-close" && action === "dismiss") return true;
  return false;
}

function addPaws(state, n) {
  if (n > 0) state.paws += n;
}

function rollPack(state) {
  const today = ymd();
  if (state.pawPackDay !== today) {
    state.pawPackDay = today;
    state.pawPackBought = 0;
  }
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function londonParts(now = Date.now()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(new Date(now));
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

export function dayKey(now = Date.now()) {
  const parts = londonParts(now);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function mondayKey(now = Date.now()) {
  const parts = londonParts(now);
  const offset = WEEKDAYS.indexOf(parts.weekday);
  const utc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
  const monday = new Date(utc - Math.max(0, offset) * 86400000);
  const month = String(monday.getUTCMonth() + 1).padStart(2, "0");
  const day = String(monday.getUTCDate()).padStart(2, "0");
  return `${monday.getUTCFullYear()}-${month}-${day}`;
}

export function countdownText(now = Date.now()) {
  const parts = londonParts(now);
  const left = ((23 - Number(parts.hour)) * 3600) + ((59 - Number(parts.minute)) * 60) + (60 - Number(parts.second));
  const hours = Math.floor(left / 3600);
  const mins = Math.floor((left % 3600) / 60);
  return `${hours}h ${mins}m`;
}

function treeDayList(week) {
  let hash = 2166136261;
  for (const char of week) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  const first = (hash >>> 0) % 7;
  let second = ((hash >>> 8) >>> 0) % 7;
  if (second === first) second = (second + 3) % 7;
  return [first, second];
}

function ownsReward(state, id) {
  return (state.rewards || []).includes(id);
}

function grantReward(state, id) {
  state.rewards = state.rewards || [];
  if (!state.rewards.includes(id)) state.rewards.push(id);
}

function settleWeek(state) {
  const daily = state.daily;
  if (!daily || daily.weekClaimed) return;
  if ((daily.doneDays || []).length >= SETTINGS.daily.streakDays) grantReward(state, SETTINGS.daily.reward);
  daily.weekClaimed = true;
}

export function weekCountdown(now = Date.now()) {
  const parts = londonParts(now);
  const idx = WEEKDAYS.indexOf(parts.weekday);
  const elapsed = (Number(parts.hour) * 3600) + (Number(parts.minute) * 60) + Number(parts.second);
  let left = ((7 - idx) % 7) * 86400 - elapsed;
  if (left <= 0) left += 7 * 86400;
  const days = Math.floor(left / 86400);
  const hours = Math.floor((left % 86400) / 3600);
  const mins = Math.floor((left % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  return `${hours}h ${mins}m`;
}

function rollDaily(state, now = Date.now()) {
  const week = mondayKey(now);
  const day = dayKey(now);
  if (!state.daily || state.daily.week !== week) {
    settleWeek(state);
    state.daily = freshDaily(now);
  }
  if (state.daily.day !== day) {
    state.daily.day = day;
    state.daily.orders = makeDailyOrders(state, now);
  }
}

function makeDailyOrders(state, now = Date.now()) {
  const chains = SETTINGS.daily.chains;
  const span = (lo, hi) => {
    const chain = chains[Math.floor(Math.random() * chains.length)];
    const cap = Math.min(chainMax(chain), hi);
    const floor = Math.min(lo, cap);
    const tier = floor + Math.floor(Math.random() * (Math.max(floor, cap) - floor + 1));
    return { chain, tier, got: false };
  };
  const reward = { ...SETTINGS.daily.orderReward, hammers: 0 };
  const pools = [
    [span(2, 3), span(3, 4)],
    [span(3, 5)],
  ];
  return SETTINGS.orderSpots.map((spot, index) => {
    const full = index === 0;
    return {
      id: `d${index}${dayKey(now)}`,
      who: castAt(state, index).id,
      items: pools[index].slice(0, spot.items),
      ...(full ? reward : { paws: Math.max(1, reward.paws - 2), coins: 0, hammers: 0 }),
      tutorial: false,
    };
  });
}

export function jarIndex(jar) {
  if (jar <= 0) return 0;
  const ratio = jar / SETTINGS.paw.cap;
  if (ratio >= SETTINGS.paw.jarSteps[3]) return 3;
  if (ratio >= SETTINGS.paw.jarSteps[2]) return 2;
  return 1;
}

function cheerLine() {
  const lines = ["Thank You!", "Perfect!", "Lovely!", "Yes!", "Wonderful!"];
  return lines[Math.floor(Math.random() * lines.length)];
}

function noteDiscovery(state, chain, tier, effects) {
  if (!SETTINGS.chains[chain]) return;
  if (tier <= (state.discovered[chain] || 0)) return;
  state.discovered[chain] = tier;
  if (!state.tutorial.done) return;
  noteLevels(state, bumpXp(state, SETTINGS.level.first));
  const name = chainName(chain, tier);
  let bonus = 0;
  if (tier >= SETTINGS.reveal.minTier) {
    bonus = SETTINGS.reveal.paws;
    addPaws(state, bonus, false);
  }
  effects.push({ reveal: { name, bonus, chain, tier }, sound: "reveal" });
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
  return nearestOpen(state.board, SETTINGS.board.cols, state.boxes, prefer);
}

function nearestOpen(cells, cols, boxes, preferCol) {
  const blocked = new Set(boxes || []);
  let best = -1;
  let score = 1e9;
  const rows = Math.floor(cells.length / cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (cells[i] || blocked.has(i)) continue;
      const s = (rows - 1 - r) * 10 + Math.abs(c - preferCol);
      if (s < score) {
        score = s;
        best = i;
      }
    }
  }
  return best;
}

function cellOpen(state, index) {
  return !state.boxes.includes(index);
}

function validCast(cast) {
  if (!Array.isArray(cast) || cast.length !== SETTINGS.orderSpots.length) return false;
  const ids = cast.map((spot) => spot && spot.id);
  if (ids.some((id) => !id || !SETTINGS.characters[id])) return false;
  return new Set(ids).size === ids.length;
}

function castAt(state, slot) {
  const cast = validCast(state.cast) ? state.cast : SETTINGS.defaultCast;
  return cast[slot] || SETTINGS.defaultCast[slot];
}

function ownedChains(state) {
  const found = state.foundBaskets && state.foundBaskets.length ? state.foundBaskets : ["yarn"];
  const chains = [];
  for (const id of found) {
    for (const chain of SETTINGS.basketChains[id] || []) chains.push(chain);
  }
  return chains.length ? chains : ["yarn", "buttons"];
}

// The third order onwards has no pet spot of its own, so it borrows a pet in turn.
function orderWho(state, slot) {
  const cast = validCast(state.cast) ? state.cast : SETTINGS.defaultCast;
  const spot = cast[slot] || SETTINGS.defaultCast[slot] || cast[slot % cast.length] || SETTINGS.defaultCast[0];
  return spot.id;
}

// Main board orders follow the room: one order for each kept piece that is open and not yet Perfect.
// Pieces marked hidden in settings stay in the room but give no orders.
function openOrderPieces(state) {
  return roomItems().filter((item) => !item.hidden && !item.callback && (state.stages[item.id] ?? -1) < 3 && unlocked(state, item.id));
}

function pieceOrder(state, slot, piece) {
  const order = makeOrder(state, slot);
  if (piece) order.piece = piece;
  else delete order.piece;
  return order;
}

// Line the main board orders up with the open pieces, keeping each order with its own piece.
// Orders from older saves have no piece yet, so they are handed to the open pieces in turn.
// With no open pieces left, one plain random order stays so the board never empties.
function syncRoomOrders(state) {
  if (!state.tutorial.done) return false;
  const current = Array.isArray(state.orders) ? state.orders : [];
  const open = openOrderPieces(state);
  let next;
  if (!open.length) {
    const keep = current.find((order) => order && !order.piece) || current.find(Boolean) || null;
    const order = keep ? { ...keep } : pieceOrder(state, 0, null);
    delete order.piece;
    next = [order];
  } else {
    const ids = new Set(open.map((item) => item.id));
    const byPiece = new Map();
    const spare = [];
    for (const order of current) {
      if (!order) continue;
      if (order.piece && ids.has(order.piece) && !byPiece.has(order.piece)) byPiece.set(order.piece, order);
      else if (!order.piece) spare.push(order);
    }
    next = open.map((item, slot) => {
      if (byPiece.has(item.id)) return byPiece.get(item.id);
      const reused = spare.shift();
      return reused ? { ...reused, piece: item.id } : pieceOrder(state, slot, item.id);
    });
  }
  const same = next.length === current.length && next.every((order, index) => order === current[index]);
  state.orders = next;
  return !same;
}

function makeOrder(state, slot) {
  const who = orderWho(state, slot);
  const done = progressCount(state);
  const total = roomItems().length * 3;
  const p = total ? done / total : 0;
  const band = SETTINGS.orders.bands.find((row) => p < row.until) || SETTINGS.orders.bands[SETTINGS.orders.bands.length - 1];
  const nItems = (SETTINGS.orderSpots[slot] || SETTINGS.orderSpots[SETTINGS.orderSpots.length - 1]).items;
  const chains = ownedChains(state);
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
  const big = state.tutorial.done && Math.random() < SETTINGS.orders.bigChance;
  if (big) {
    const chain = chains[Math.floor(Math.random() * chains.length)];
    const seen = Math.max(1, state.discovered[chain] || 1);
    const tier = Math.min(chainMax(chain), Math.max(4, seen));
    asks.length = 0;
    asks.push({ chain, tier, got: false });
  }
  const hammers = 0;
  const paws = big ? 0 : asks.reduce((sum, ask) => sum + Math.floor(baseCount(ask.tier) / SETTINGS.orders.pawsBackPerBase), 0);
  const coins = big ? SETTINGS.orders.bigCoins : (Math.random() < SETTINGS.orders.coinChance ? SETTINGS.orders.coinAmount : 0);
  const order = { id: `o${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`, who, items: asks, hammers, paws, coins, big };
  if (big && Math.random() < 0.5) order.giftTier = 3;
  if (!big && state.tutorial.done && Math.random() < SETTINGS.orders.timerChance) order.until = Date.now() + SETTINGS.orders.timerSeconds * 1000;
  if (!big && state.tutorial.done && Math.random() < SETTINGS.orders.basketChance) order.basketUp = true;
  return order;
}

function grantBuild(state, id) {
  const item = itemById(id);
  if (!item) return;
  grantCosts(state, item, 0);
}

function grantFrom(state, id) {
  const item = itemById(id);
  const stage = item ? state.stages[id] : null;
  if (!item || stage == null) return;
  grantCosts(state, item, stage);
}

function grantCosts(state, item, fromStage) {
  let need = 0;
  let maxTier = 0;
  const top = {};
  for (let i = fromStage; i < item.costs.length; i++) {
    for (const need of costItems(item, item.costs[i])) {
      if (SETTINGS.rooms.living.layered) ensureCopy(state, need.chain, need.tier);
      else ensureMatch(state, need.chain, need.tier);
      top[need.chain] = Math.max(top[need.chain] || 0, need.tier);
    }
  }
  for (const chain of Object.keys(top)) state.discovered[chain] = Math.max(state.discovered[chain] || 0, top[chain]);
  void need; void maxTier;
}

function earnOrder(who, chain, tier, hammers, paws) {
  return {
    id: `tut-${who}-${tier}`,
    who,
    items: [{ chain, tier, got: false }],
    hammers,
    paws,
    coins: 0,
    tutorial: true,
  };
}

function readyWebLesson(state) {
  ensureWeb(state, "yarn", 1);
  const cols = SETTINGS.board.cols;
  const boxes = new Set(state.boxes || []);
  const web = state.board.findIndex((cell) => cell && cell.cobweb && cell.chain === "yarn" && cell.tier === 1);
  if (web < 0) return;
  const row = Math.floor(web / cols);
  const col = web % cols;
  const neighbors = [];
  if (col > 0) neighbors.push(web - 1);
  if (col < cols - 1) neighbors.push(web + 1);
  if (row > 0) neighbors.push(web - cols);
  if (row < SETTINGS.board.rows - 1) neighbors.push(web + cols);
  let spot = neighbors.find((index) => !state.board[index] && !boxes.has(index));
  if (spot == null) spot = state.board.findIndex((cell, index) => !cell && !boxes.has(index));
  if (spot < 0) {
    spot = state.board.findIndex((cell, index) => index !== web && !boxes.has(index) && !(cell && cell.cobweb));
  }
  if (spot < 0) return;
  state.board[spot] = { chain: "yarn", tier: 1 };
  state.tutorDrag = spot;
  state.webIndex = web;
  state.glow = [{ index: web, hl: "tuft-web" }, { index: spot, hl: "tuft-loose" }];
  state.discovered.yarn = Math.max(state.discovered.yarn || 0, 1);
}

function prepareStep(state) {
  if (state.tutorial.done) return;
  const step = STEPS[state.tutorial.step];
  if (!step) return;
  state.hintIndex = null;
  state.tutorDrag = null;
  state.glow = null;
  state.webIndex = null;
  if (step.id === "board-intro") state.orders = [null, null];
  if (step.id === "deliver") {
    state.orders[0] = earnOrder("ink", "yarn", 2, 14, 6);
    state.discovered.yarn = Math.max(state.discovered.yarn || 0, 2);
    let index = state.board.findIndex((cell) => cell && !cell.cobweb && cell.chain === "yarn" && cell.tier === 2);
    if (index < 0) {
      ensureMatch(state, "yarn", 2);
      index = state.board.findIndex((cell) => cell && !cell.cobweb && cell.chain === "yarn" && cell.tier === 2);
    }
    if (index >= 0) state.glow = [{ index, hl: "yarn-ball" }];
  }
  if (step.id === "basket3" || step.id === "deliver2") {
    state.orders[1] = earnOrder("muffin", "yarn", 1, 12, 4);
    state.discovered.yarn = Math.max(state.discovered.yarn || 0, 1);
  }
  if (step.id === "deliver2") {
    let index = state.board.findIndex((cell) => cell && !cell.cobweb && cell.chain === "yarn" && cell.tier === 1);
    if (index < 0) {
      ensureMatch(state, "yarn", 1);
      index = state.board.findIndex((cell) => cell && !cell.cobweb && cell.chain === "yarn" && cell.tier === 1);
    }
    if (index >= 0) state.glow = [{ index, hl: "yarn-tuft" }];
  }
  if (step.id === "free-web") readyWebLesson(state);
  if (step.id === "recycle") {
    if (!state.board.some((cell) => cell && !cell.cobweb)) ensureLoose(state, "yarn");
    const index = state.board.findIndex((cell) => cell && !cell.cobweb);
    if (index >= 0) state.glow = [{ index, hl: "recycle-piece" }];
  }
  if (step.id === "wall-plan" || step.id === "sofa-plan" || (step.expect === "ask-build-step" && step.item)) {
    state.repairId = step.item;
    state.modal = { type: "build", itemId: step.item };
  }
  if (step.expect === "choose-style" && step.item) {
    state.repairId = step.item;
    state.pendingStyle = null;
    state.modal = { type: "build-styles", itemId: step.item };
  }
  if (step.expect === "spend-yes" && step.item) {
    const item = itemById(step.item);
    const stage = state.stages[step.item];
    const cost = item && stage != null ? item.costs[stage] : null;
    if (item && cost) {
      state.repairId = step.item;
      state.pending = { kind: "build" };
      state.modal = { type: "spend", title: item.name, itemId: step.item, cost };
    }
  }
  if (step.id === "sofa-self") {
    state.repairId = "sofa";
    if ((state.stages.sofa ?? 0) < 3) state.modal = { type: "build", itemId: "sofa" };
  }
  if (step.gift) state.modal = { type: "gift-basket", itemId: step.item, text: step.say };
  if (step.id === "style-brush" || step.id === "style-swap" || step.id === "style-back") state.styleMode = true;
  if (step.id === "style-go" || step.id === "walls-done") state.styleMode = false;
  if (step.id === "style-back") state.modal = null;
  if (step.id === "style-swap") {
    if (!state.tutorial.sofaBuilt) state.tutorial.sofaBuilt = state.chosen.sofa;
    const sofa = itemById("sofa");
    for (const style of SETTINGS.styles) ownStyle(state, "sofa", styleKeyFor(sofa, style.id));
    state.repairId = "sofa";
    state.modal = { type: "style", itemId: "sofa" };
  }
  if (step.id === "store") {
    let index = state.board.findIndex((cell) => cell && !cell.cobweb && cell.chain === "yarn");
    if (index < 0) {
      ensureLoose(state, "yarn");
      index = state.board.findIndex((cell) => cell && !cell.cobweb && cell.chain === "yarn");
    }
    state.hintIndex = index;
    if (index >= 0) state.glow = [{ index, hl: "store-piece" }];
    state.discovered.yarn = Math.max(state.discovered.yarn || 0, 2);
  }
  if (step.expect === "ask-build-step") {
    const id = step.item || "sofa";
    state.repairId = id;
    state.modal = { type: "build", itemId: id };
  }
}

function ensureLoose(state, chain) {
  if (state.board.some((cell) => cell && !cell.cobweb)) return;
  const spot = mainNearest(state, chain);
  if (spot >= 0) state.board[spot] = { chain, tier: 1 };
}

function ensureWeb(state, chain, tier) {
  if (state.board.some((cell) => cell && cell.cobweb && cell.chain === chain && cell.tier === tier)) return;
  const spot = mainNearest(state, chain);
  if (spot >= 0) state.board[spot] = { chain, tier, cobweb: true };
}

function ensureMatch(state, chain, tier) {
  if (state.board.some((cell) => cell && !cell.cobweb && cell.chain === chain && cell.tier === tier)) return;
  const spot = mainNearest(state, chain);
  if (spot >= 0) state.board[spot] = { chain, tier };
}

// Tutorial gifts: add one copy for each piece the build needs, even if one is already there.
function ensureCopy(state, chain, tier) {
  const spot = mainNearest(state, chain);
  if (spot >= 0) {
    state.board[spot] = { chain, tier };
    return;
  }
  const slot = state.storage.findIndex((cell) => !cell);
  if (slot >= 0) state.storage[slot] = { chain, tier };
}

function finishTutorial(state) {
  state.tutorial.done = true;
  state.skipTreat = true;
  state.discovered.yarn = Math.max(state.discovered.yarn || 0, 3);
  state.discovered.sticks = Math.max(state.discovered.sticks || 0, 3);
  state.seen.board = true;
  state.seen.room = true;
  state.seen.styleTip = true;
}

function advanceTutorial(state, effects) {
  state.tutorial.step += 1;
  if (state.tutorial.step >= STEPS.length) {
    finishTutorial(state);
    state.tutorial.step = STEPS.length - 1;
    syncRoomOrders(state);
    return;
  }
  prepareStep(state);
  const step = STEPS[state.tutorial.step];
  state.screen = step.screen;
  const keep = ["wall-plan", "sofa-plan"].includes(step.id)
    || ["choose-style", "ask-build-step", "spend-yes", "claim-gift", "sofa-done", "style-close"].includes(step.expect);
  if (!keep) state.modal = null;
  effects.push({ advanced: step.id });
}

function onEnter(state, screen) {
  if (!state.tutorial.done) return;
  if (screen === "room" && !state.seen.room) {
    state.seen.room = true;
    enqueue(state, {
      type: "info",
      title: "Living Room",
      text: "Tap a hammer to start building. A gold one means the next step is ready.",
    });
  }
  if (screen === "board" && state.tutorial.done) {
    syncRoomOrders(state);
    ensureBaskets(state);
  }
  if (screen === "board" && !state.seen.board) {
    state.seen.board = true;
    enqueue(state, {
      type: "info",
      title: "The Board",
      text: "Tap a basket, then drag two matching pieces together. Fill an order to earn XP.",
    });
  }
  if (screen === "house" && !state.seen.house) {
    state.seen.house = true;
    enqueue(state, {
      type: "info",
      title: "Map",
      text: state.finished
        ? "The Kitchen is unlocked. Its furniture is still being painted."
        : "The Living Room is open. Finish it and the next room unlocks.",
    });
  }
  if (screen === "home") offerToday(state);
  if (screen === "board") offerTreat(state);
  if (screen === "daily") {
    rollDaily(state);
    ensurePresents(state.daily.board);
    if (state.tutorial.done && !state.seen.weeklyIntro) {
      state.seen.weeklyIntro = true;
      state.weeklyTut = 1;
      state.modal = null;
    }
  }
  if (screen === "daybuild") {
    rollDaybuild(state);
    ensurePresents(state.daybuild.board);
    const tutoring = state.daybuild.tut >= 1 && state.daybuild.tut <= DAYSTEPS.length;
    if (state.tutorial.done && !state.seen.daybuildIntro) {
      state.seen.daybuildIntro = true;
      state.daybuild.tut = 1;
      state.modal = null;
    } else if (state.daybuild.pickWaiting && !tutoring) {
      state.modal = { type: "pick-reward" };
    }
  }
}

function notePawSpend(state) {
  if (!state.tutorial.done || state.seen.pawJarTut) return;
  if (money(state.paws) > 150) return;
  state.seen.pawJarTut = true;
  state.pawJarStep = 1;
  state.pawJarReturn = state.screen === "daily" || state.screen === "daybuild" ? state.screen : "board";
  state.modal = { type: "pawjar" };
}

function offerToday(state) {
  if (!SETTINGS.dailyEnabled) return;
  if (!state.introDone || !state.tutorial.done) return;
  const day = dayKey();
  if (state.seen.todayReward === day) return;
  state.seen.todayReward = day;
  rollDaybuild(state);
  state.modal = { type: "today" };
}

function offerTreat(state) {
  if (!state.tutorial.done || state.skipTreat) return;
  if (state.treatDay === dayKey()) return;
  if (state.modal && state.modal.type === "treat") return;
  if ((state.queue || []).some((modal) => modal.type === "treat")) return;
  enqueue(state, { type: "treat" });
}

function go(state, screen, effects) {
  if (screen === "daily" && !SETTINGS.weeklyEnabled) return fail();
  if (screen === "daybuild" && !SETTINGS.dailyEnabled) return fail();
  if (state.screen === "home" && screen !== "home") state.skipTreat = false;
  state.modal = null;
  state.repairId = null;
  state.armed = null;
  state.screen = screen;
  if (screen === "shop" && state.shopTut === 0 && state.tutorial.done) state.shopTut = 1;
  if (SETTINGS.boostsEnabled && screen === "board" && state.tutorial.done && !state.seen.starterGift && (!SETTINGS.tutorial.enabled || state.starterArmed)) {
    state.starterArmed = false;
    state.seen.starterGift = true;
    state.boosts.split = (state.boosts.split || 0) + 1;
    state.boosts.wild = (state.boosts.wild || 0) + 1;
    state.boosts.pawpack = (state.boosts.pawpack || 0) + 1;
    state.modal = { type: "starter" };
  }
  onEnter(state, screen);
  effects.push({ sound: "tap" });
  return ok();
}

function priceOf(id) {
  if (id === "pawpack") return SETTINGS.shop.pawPack.coins;
  if (id === "split") return SETTINGS.shop.split.coins;
  if (id === "wild") return SETTINGS.shop.wild.coins;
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
  if (!takeCoins(state, price)) {
    effects.push({ toast: "Not enough coins yet." });
    return fail();
  }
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
  if (!takeCoins(state, found.coins)) {
    effects.push({ toast: "Not enough coins yet." });
    return fail();
  }
  state.owned.push(id);
  effects.push({ sound: "coin" });
  return ok();
}

function useBoost(state, id, effects) {
  if ((state.boosts[id] || 0) < 1) {
    const names = { pawpack: "Paw Pack", split: "Split", wild: "Wild Item" };
    state.modal = { type: "need-boost", id, name: names[id] || "Boost", price: priceOf(id) };
    return ok();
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
  return fail();
}

function topup(state, effects) {
  rollPack(state);
  if (state.boosts.pawpack > 0) return useBoost(state, "pawpack", effects);
  if (state.pawPackBought >= SETTINGS.shop.pawPack.perDay) {
    effects.push({ toast: "The Paw Pack is once a day." });
    return fail();
  }
  if (!takeCoins(state, SETTINGS.shop.pawPack.coins)) {
    effects.push({ toast: "Not enough coins yet." });
    return fail();
  }
  state.pawPackBought += 1;
  addPaws(state, SETTINGS.shop.pawPack.paws, true);
  effects.push({ sound: "jar", toast: `+${SETTINGS.shop.pawPack.paws} Paws` });
  if (state.modal && state.modal.type === "outofpaws") state.modal = null;
  return ok();
}

function splitAt(state, index, effects) {
  if (state.armed !== "split") return fail();
  const which = whichFrom(state.screen);
  const cells = cellsOf(state, which);
  const item = cells[index];
  if (!item || item.cobweb || item.chain === "wild" || item.tier < 2) {
    effects.push({ toast: "Too small to split." });
    return fail();
  }
  if ((state.boosts.split || 0) < 1) return fail();
  const cols = which === "daily" ? SETTINGS.daily.cols : SETTINGS.board.cols;
  const open = which === "daily" ? SETTINGS.daily.rows : openRows(state);
  const spot = which === "daily"
    ? nearest(cells, cols, open, index % cols)
    : nearestOpen(cells, cols, state.boxes, index % cols);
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
  if (state.screen === "daily" || state.screen === "daybuild") {
    const allowed = SETTINGS.daily.chains;
    const dropChain = allowed.includes(chain) ? chain : allowed[0];
    return dailyBasket(state, effects, dropChain, whichFrom(state.screen));
  }
  if (chain === "paint" && !paintOpen(state)) {
    effects.push({ toast: "The Paint Tin opens once the Picture is Getting There." });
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
  state.paws = Math.max(0, money(state.paws) - 1);
  notePawSpend(state);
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

function dailyBasket(state, effects, chain = "xmas", which = "daily") {
  if (which === "daybuild") rollDaybuild(state);
  else rollDaily(state);
  if (state.paws < 1) {
    state.modal = { type: "outofpaws" };
    effects.push({ sound: "nope" });
    return fail();
  }
  const cells = cellsOf(state, which);
  const spot = nearestOpen(cells, SETTINGS.daily.cols, [], 2);
  if (spot < 0) {
    effects.push({ toast: "Merge something to make room.", full: true, sound: "nope" });
    return fail();
  }
  state.paws = Math.max(0, money(state.paws) - 1);
  notePawSpend(state);
  let tier = 1;
  let lucky = false;
  if (Math.random() < SETTINGS.paw.luckyDropChance) {
    tier = 2;
    lucky = true;
  }
  cells[spot] = { chain, tier };
  noteDiscovery(state, chain, tier, effects);
  state.pop = { which: "daily", index: spot, until: Date.now() + 400 };
  effects.push({ sound: lucky ? "lucky" : "pop" });
  return ok();
}

function canMerge(a, b) {
  if (!a || !b || a.present || b.present || a.cobweb) return false;
  return samePlay(a, b);
}

function mergeResult(a, b) {
  return playMerge(a, b);
}

function maybeCoin(state, effects, index, which) {
  if (Math.random() < SETTINGS.coins.mergeChance) {
    addCoins(state, SETTINGS.coins.mergeAmount);
    effects.push({
      sound: "coin",
      fly: { kind: "coin", amount: SETTINGS.coins.mergeAmount, index, which },
    });
  }
}

function hashText(text) {
  let hash = 2166136261;
  for (const char of String(text)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function seedPresents(board, count) {
  const empty = [];
  board.forEach((cell, index) => { if (!cell) empty.push(index); });
  for (let n = 0; n < count && empty.length; n += 1) {
    const pick = empty.splice(Math.floor(Math.random() * empty.length), 1)[0];
    board[pick] = { present: true };
  }
}

function ensurePresents() {}

const XMAS_ITEMS = ["wreath", "festive-rug", "xmas-bed"];

function todayRewardId(now = Date.now()) {
  const n = Math.floor(Date.parse(`${dayKey(now)}T00:00:00Z`) / 86400000);
  const slot = ((n % 4) + 4) % 4;
  if (slot === 0 || slot === 1) return { kind: "paws", paws: 50 };
  if (slot === 2) return { kind: "paws", paws: 100 };
  return { kind: "xmas", id: XMAS_ITEMS[Math.floor(n / 4) % XMAS_ITEMS.length] };
}

function playOrder(who, chain, tier, paws, coins) {
  return { id: `db-${who}-${chain}-${tier}`, who, items: [{ chain, tier, got: false }], paws, coins, hammers: 0 };
}

function dayAsk(rand, chains) {
  const chain = chains[Math.floor(rand() * chains.length)];
  const top = chainMax(chain);
  const lo = Math.max(1, top - 2);
  const tier = lo + Math.floor(rand() * (top - lo + 1));
  return { chain, tier, got: false };
}

function makeDayOrders(state, now) {
  let seed = hashText(`${dayKey(now)}orders`);
  const rand = () => {
    seed = Math.imul(seed ^ (seed >>> 16), 2246822519) >>> 0;
    return seed / 4294967296;
  };
  const chains = SETTINGS.daily.chains;
  return [0, 1].map((index) => ({
    id: `db${index}${dayKey(now)}`,
    who: castAt(state, index).id,
    items: [dayAsk(rand, chains), dayAsk(rand, chains), dayAsk(rand, chains)],
    paws: 14 + index * 4,
    coins: 2 + index,
    hammers: 0,
  }));
}

function dayFinished(build) {
  return !!(build && Array.isArray(build.orders) && build.orders.length && build.orders.every((row) => !row));
}

function rollDaybuild(state, now = Date.now()) {
  const day = dayKey(now);
  const prev = state.daybuild;
  const prevTut = prev && prev.tut;
  if (prev && prev.day === day && Array.isArray(prev.orders)) {
    if (prev.pickWaiting == null) prev.pickWaiting = false;
    return;
  }
  const waiting = !!(prev && !prev.claimed && (prev.pickWaiting || dayFinished(prev)));
  const board = layBoard("daily");
  state.daybuild = {
    day,
    chain: SETTINGS.daily.chains[0],
    orders: makeDayOrders(state, now),
    claimed: false,
    pickWaiting: waiting,
    earned: "",
    board,
    tut: prevTut || 0,
  };
}

export function previewRewardId(now = Date.now()) {
  const items = SETTINGS.pickList.filter((row) => row.kind === "item");
  if (!items.length) return "";
  return items[hashText(dayKey(now)) % items.length].id;
}

function grantDayReward(state) {
  const reward = state.daybuild && state.daybuild.reward;
  if (!reward) return;
  if (reward.kind === "xmas" || reward.kind === "item") grantReward(state, reward.id);
  else if (reward.kind === "paws") addPaws(state, reward.paws || 0, true);
}

function openPresents(state, cells, index, effects, which) {
  const cols = SETTINGS.daily.cols;
  const rows = SETTINGS.daily.rows;
  const col = index % cols;
  const row = Math.floor(index / cols);
  const neigh = [];
  if (col > 0) neigh.push(index - 1);
  if (col < cols - 1) neigh.push(index + 1);
  if (row > 0) neigh.push(index - cols);
  if (row < rows - 1) neigh.push(index + cols);
  for (const spot of neigh) {
    if (!cells[spot] || !cells[spot].present) continue;
    cells[spot] = null;
    addPaws(state, 5);
    effects.push({
      sound: "coin",
      present: true,
      index: spot,
      which,
      fly: { kind: "paw", amount: 5, index: spot, which },
    });
  }
}

function cellsOf(state, which) {
  if (which === "daily") return state.daily.board;
  if (which === "daybuild") return state.daybuild && state.daybuild.board;
  return state.board;
}

function whichFrom(screen) {
  if (screen === "daily" || screen === "daybuild") return screen;
  return "main";
}

function drop(state, arg, effects) {
  const which = arg.which === "daily" || arg.which === "daybuild" ? arg.which : "main";
  const cells = cellsOf(state, which);
  if (!cells) return fail();
  const fromItem = readFrom(state, which, arg.from);
  if (!fromItem || fromItem.cobweb) return fail();

  if (arg.to.area === "recycle" || arg.to.area === "sell") {
    writeFrom(state, which, arg.from, null);
    const gain = recycleGain(fromItem);
    if (gain.paws) addPaws(state, gain.paws, true);
    addCoins(state, gain.coins);
    const bits = [];
    if (gain.paws) bits.push(`+${gain.paws} ${gain.paws === 1 ? "Paw" : "Paws"}`);
    if (gain.coins) bits.push(`+${gain.coins} ${gain.coins === 1 ? "Coin" : "Coins"}`);
    effects.push(bits.length ? { sound: "coin", toast: bits.join("  ") } : { sound: "pop" });
    return ok();
  }

  if (arg.to.area === "order") {
    return deliver(state, arg.to.index, arg.from, fromItem, effects, which);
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
    if (other.cobweb) effects.push({ web: true, blocker: "dust", index: arg.to.index, which });
    writeFrom(state, which, arg.from, null);
    cells[arg.to.index] = result;
    if (result.chain && !result.kind) noteDiscovery(state, result.chain, result.tier, effects);
    revealCovers(state, which, arg.to.index, effects);
    if (which === "main" || which === "daybuild" || which === "daily") {
      const width = which === "main" ? SETTINGS.board.cols : SETTINGS.daily.cols;
      maybeBubble(state, result, cells, width);
      noteLevels(state, bumpXp(state, SETTINGS.level.merge));
    }
    maybeCoin(state, effects, arg.to.index, which);
    effects.push({ vibrate: 10 });
    if (which === "main") openBoxesNear(state, arg.to.index);
    state.pop = { which, index: arg.to.index, until: Date.now() + 450, tier: result.tier };
    if (result.tier >= 5) effects.push({ pets: true });
    effects.push({ sound: "merge", mergeChain: result.chain });
    return ok();
  }
  return fail();
}

function readFrom(state, which, from) {
  if (from.area === "cell") {
    const cells = cellsOf(state, which);
    return (cells && cells[from.index]) || null;
  }
  if (from.area === "store" && which === "main") return state.storage[from.index] || null;
  return null;
}

function writeFrom(state, which, from, value) {
  if (from.area === "cell") {
    const cells = cellsOf(state, which);
    if (cells) cells[from.index] = value;
  } else if (from.area === "store") {
    state.storage[from.index] = value;
  }
}

function ordersOf(state, which) {
  if (which === "daily") return state.daily.orders;
  if (which === "daybuild") return state.daybuild && state.daybuild.orders;
  return state.orders;
}

function deliver(state, orderIndex, from, item, effects, which = "main") {
  const order = ordersOf(state, which)[orderIndex];
  if (!order || item.chain === "wild") {
    effects.push({ sound: "nope" });
    return fail();
  }
  const askIndex = order.items.findIndex((ask) => !ask.got && ask.chain === item.chain && ask.tier === item.tier);
  if (askIndex < 0) {
    effects.push({ sound: "nope" });
    return fail();
  }
  writeFrom(state, which, from, null);
  order.items[askIndex].got = true;
  if (!order.items.every((ask) => ask.got)) {
    effects.push({ sound: "pop" });
    return ok();
  }
  if (which === "daily" || which === "daybuild") {
    addPaws(state, order.paws || 0);
    addCoins(state, order.coins);
    state.excitedUntil[order.who] = Date.now() + 1700;
    if (which === "daybuild") state.daybuild.orders[orderIndex] = null;
    else state.daily.orders[orderIndex] = null;
    effects.push({
      sound: "order",
      toast: "Order filled.",
      vibrate: 12,
      fanfare: state.tutorial.done ? order.who : "",
      line: state.tutorial.done ? cheerLine() : "",
      flies: rewardFlies(order, orderIndex, which),
    });
    const bag = which === "daybuild" ? state.daybuild.orders : state.daily.orders;
    const finished = bag.every((row) => !row || row.items.every((ask) => ask.got));
    if (which === "daybuild") {
      if (finished && !state.daybuild.pickWaiting && state.daybuild.earned !== state.daybuild.day) {
        state.daybuild.pickWaiting = true;
        state.daybuild.earned = state.daybuild.day;
        effects.push({ sound: "win" });
      }
      if (finished && state.daybuild.pickWaiting) state.modal = { type: "pick-reward" };
      return ok();
    }
    if (finished && !state.daily.doneDays.includes(state.daily.day)) {
      state.daily.doneDays.push(state.daily.day);
      state.daily.pulse = state.daily.doneDays.length;
      if (state.daily.doneDays.length >= SETTINGS.daily.streakDays && !state.daily.weekClaimed) {
        state.daily.weekClaimed = true;
        grantReward(state, SETTINGS.daily.reward);
      }
      state.modal = { type: "rewards", animate: true };
      effects.push({ sound: "win" });
    }
    return ok();
  }
  addPaws(state, order.paws);
  addCoins(state, order.coins);
  if (order.basketUp) raiseBasket(state);
  if (order.giftTier) placeGift(state, order.giftTier);
  if (which === "main") noteLevels(state, bumpXp(state, SETTINGS.level.order));
  state.excitedUntil[order.who] = Date.now() + 1700;
  effects.push({
    sound: "order",
    vibrate: 12,
    fanfare: state.tutorial.done ? order.who : "",
    line: state.tutorial.done ? cheerLine() : "",
    flies: rewardFlies(order, orderIndex, which),
  });
  if (order.tutorial || !state.tutorial.done) ordersOf(state, which)[orderIndex] = null;
  else if (which === "main" && order.piece) ordersOf(state, which)[orderIndex] = pieceOrder(state, orderIndex, order.piece);
  else if (which === "main") syncRoomOrders(state);
  else ordersOf(state, which)[orderIndex] = makeOrder(state, orderIndex);
  return ok();
}

function noteLevels(state, notes) {
  for (const note of notes || []) enqueue(state, { type: "level", level: note.level, text: note.reward.text });
}

function playCells(state) {
  if (state.screen === "daily") return state.daily.board;
  if (state.screen === "daybuild") return state.daybuild && state.daybuild.board;
  return state.board;
}

function playSize(state) {
  if (state.screen === "board") return { cols: SETTINGS.board.cols, rows: SETTINGS.board.rows };
  return { cols: SETTINGS.daily.cols, rows: SETTINGS.daily.rows };
}

function revealCovers(state, which, index, effects) {
  const cells = cellsOf(state, which);
  if (!cells) return;
  const size = which === "main" ? { cols: SETTINGS.board.cols, rows: SETTINGS.board.rows } : { cols: SETTINGS.daily.cols, rows: SETTINGS.daily.rows };
  const opened = uncoverNear(cells, index, size.cols, size.rows);
  for (const spot of opened.spots) effects.push({ web: true, blocker: "blanket", index: spot, which });
  if (opened.baskets.length) {
    state.foundBaskets = state.foundBaskets || ["yarn"];
    for (const chain of opened.baskets) {
      if (!state.foundBaskets.includes(chain)) state.foundBaskets.push(chain);
    }
  }
}

function tapCell(state, index, effects) {
  const cells = playCells(state);
  const cell = cells && cells[index];
  if (!cell) return fail();
  if (cell.kind === "basket") return dropFromBasket(state, index, effects);
  if (cell.kind === "gift") return openGiftCell(state, index, effects);
  if (cell.kind === "sock" && cell.tier >= 2) {
    addCoins(state, SETTINGS.sockCoins);
    cells[index] = null;
    effects.push({ sound: "coin", toast: `+${SETTINGS.sockCoins} Coins` });
    return ok();
  }
  if (cell.kind === "bubble") return claimBubble(state, index, effects);
  return fail();
}

function dropFromBasket(state, index, effects) {
  const cells = playCells(state);
  const basket = cells && cells[index];
  if (!basket || basket.kind !== "basket") return fail();
  if (state.paws < 1) {
    state.modal = { type: "outofpaws" };
    effects.push({ sound: "nope" });
    return fail();
  }
  const size = playSize(state);
  const spot = nearestEmpty(cells, size.cols, index);
  if (spot < 0) {
    effects.push({ toast: "Merge, Store Or Sell Something", full: true, sound: "nope" });
    return fail();
  }
  state.paws = Math.max(0, money(state.paws) - 1);
  notePawSpend(state);
  cells[spot] = rollDrop(basket.chain, basket.level);
  const made = cells[spot];
  if (made.chain) noteDiscovery(state, made.chain, made.tier, effects);
  const which = state.screen === "board" ? "main" : state.screen;
  state.pop = { which, index: spot, until: Date.now() + 400, tier: made.tier || 1 };
  effects.push({ sound: "pop", spawn: spot });
  return ok();
}

function openGiftCell(state, index, effects) {
  const cells = playCells(state);
  const tier = (cells[index] && cells[index].tier) || 1;
  const prize = SETTINGS.gifts[tier] || SETTINGS.gifts[1];
  cells[index] = null;
  if (prize.paws) addPaws(state, prize.paws);
  if (prize.coins) addCoins(state, prize.coins);
  const toast = [prize.paws ? `+${prize.paws} Paws` : "", prize.coins ? `+${prize.coins} Coins` : ""].filter(Boolean).join("  ");
  effects.push({ sound: "win", toast, present: true, index, which: "main" });
  return ok();
}

function claimBubble(state, index, effects) {
  const cells = playCells(state);
  const cell = cells[index];
  if ((state.coins || 0) < SETTINGS.bubble.coins) {
    effects.push({ toast: "A few coins will keep it.", sound: "nope" });
    return fail();
  }
  state.coins -= SETTINGS.bubble.coins;
  cells[index] = { chain: cell.chain, tier: cell.tier };
  noteDiscovery(state, cell.chain, cell.tier, effects);
  effects.push({ sound: "buy" });
  return ok();
}

function raiseBasket(state) {
  const owned = [...state.board, ...state.storage].filter((cell) => cell && cell.kind === "basket" && cell.level < 3);
  if (!owned.length) return;
  const pick = owned[Math.floor(Math.random() * owned.length)];
  const from = state.board.findIndex((cell) => cell && cell.kind === "basket" && cell.chain === pick.chain && cell.level === pick.level);
  const spot = from >= 0 ? nearestEmpty(state.board, SETTINGS.board.cols, from) : state.board.findIndex((cell) => !cell);
  const copy = { kind: "basket", chain: pick.chain, level: pick.level };
  if (spot >= 0) state.board[spot] = copy;
  else {
    const slot = state.storage.findIndex((cell) => !cell);
    if (slot >= 0) state.storage[slot] = copy;
  }
}

function placeGift(state, tier) {
  const spot = state.board.findIndex((cell) => !cell);
  if (spot >= 0) state.board[spot] = { kind: "gift", tier };
}

function openBoxesNear(state, index) {
  const cols = SETTINGS.board.cols;
  const row = Math.floor(index / cols);
  const col = index % cols;
  const near = [];
  if (col > 0) near.push(index - 1);
  if (col < cols - 1) near.push(index + 1);
  if (row > 0) near.push(index - cols);
  if (row < SETTINGS.board.rows - 1) near.push(index + cols);
  for (const spot of near) {
    const at = state.boxes.indexOf(spot);
    if (at < 0 || state.board[spot]) continue;
    state.boxes.splice(at, 1);
    const loot = (state.boxLoot && state.boxLoot[spot]) || { chain: "yarn", tier: 1 };
    state.board[spot] = { chain: loot.chain, tier: loot.tier, cobweb: true };
    if (state.boxLoot) delete state.boxLoot[spot];
  }
}

function takeCraft(state, chain, tier) {
  let index = state.board.findIndex((cell) => cell && !cell.cobweb && cell.chain === chain && cell.tier === tier);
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

function rewardFlies(order, orderIndex, which) {
  const flies = [];
  if (order.hammers && false) flies.push({ kind: "hammer", amount: order.hammers, order: orderIndex, which });
  if (order.paws) flies.push({ kind: "paw", amount: order.paws, order: orderIndex, which });
  if (order.coins) flies.push({ kind: "coin", amount: order.coins, order: orderIndex, which });
  return flies;
}

function cashIn(state) {
  let coins = 0;
  let paws = 0;
  for (const cell of [...state.board, ...state.storage]) {
    if (!cell) continue;
    const gain = recycleGain(cell);
    coins += money(gain.coins);
    paws += gain.paws;
  }
  state.board = state.board.map(() => null);
  state.storage = state.storage.map(() => null);
  addCoins(state, coins);
  addPaws(state, paws);
  return { paws, coins };
}

function ownStyle(state, id, style) {
  if (!state.ownedStyles[id]) state.ownedStyles[id] = [];
  if (!state.ownedStyles[id].includes(style)) state.ownedStyles[id].push(style);
}

function styleKeyFor(item, styleId) {
  if (item.id === "wall") return `${SETTINGS.rooms.living.wallFinish}:${styleId}`;
  return styleId;
}

function buildStep(state, effects) {
  const id = state.repairId;
  const item = itemById(id);
  if (!item) return fail();
  const stage = state.stages[id];
  if (stage == null || stage >= 3 || !canRepair(state, id)) {
    effects.push({ toast: "Not ready just yet." });
    return fail();
  }
  const cost = item.costs[stage];
  for (const part of costItems(item, cost)) takeCraft(state, part.chain, part.tier);
  state.stages[id] = stage + 1;
  syncRoomOrders(state);
  state.reactUntil = Date.now() + 900;
  effects.push({
    sound: stage + 1 === 3 ? "perfect" : "repair",
    repair: id,
    cheer: true,
    vibrate: stage + 1 === 3 ? [10, 40, 16] : 16,
  });

  if (state.stages[id] === 3) {
    addPaws(state, SETTINGS.rewards.perfectPaws);
    addCoins(state, SETTINGS.rewards.perfectCoins);
    const owned = state.ownedStyles[id] || [];
    if (owned.length > 1 && !state.seen.styleTip && state.tutorial.done) {
      state.seen.styleTip = true;
      enqueue(state, {
        type: "info",
        title: item.name,
        text: "Styles you own can be used on this, in any room, once it is built. Tap the paintbrush.",
      });
    }
  }

  if (id === "wall" && state.stages[id] >= 1 && !state.seen.paint && state.tutorial.done) {
    state.seen.paint = true;
    enqueue(state, {
      type: "info",
      title: "Paint Tin",
      text: "Blue Paint is on the board now. The Painting and the Lamp need it.",
    });
  }

  const target = SETTINGS.rooms.living.buildTarget || roomItems().length;
  const done = builtCount(state.stages) >= target;
  let cheerModal = null;
  if (done && !state.finished) {
    state.finished = true;
    const gift = SETTINGS.roomClear;
    addPaws(state, gift.paws);
    addCoins(state, gift.coins);
    if (!state.unlockedRooms.includes("kitchen")) state.unlockedRooms.push("kitchen");
    state.queue = state.queue.filter((modal) => modal.type !== "info");
    cheerModal = {
      type: "celebrate",
      coins: gift.coins,
      paws: gift.paws,
      title: "Living Room",
      text: `The Living Room is finished. The Kitchen is unlocked on the Map. Here are ${fmt(gift.paws)} paws and ${fmt(gift.coins)} coins.`,
    };
    enqueue(state, cheerModal);
    effects.push({ sound: "win" });
  }

  state.modal = state.stages[id] >= 3 ? null : { type: "build", itemId: id };
  if (cheerModal && !state.modal) {
    state.queue = state.queue.filter((modal) => modal !== cheerModal);
    state.modal = cheerModal;
  }
  if (id === "sofa" && state.stages.sofa >= 3 && !state.tutorial.done) {
    const step = STEPS[state.tutorial.step];
    if (step && step.expect === "sofa-done") advanceTutorial(state, effects);
  }
  flush(state);
  return ok();
}

function openBuild(state, id, effects) {
  const item = itemById(id);
  if (!item || !unlocked(state, id)) return fail();
  if (item.callback) {
    state.modal = { type: "info", title: item.name, text: item.callback };
    effects.push({ sound: "tap" });
    return ok();
  }
  state.repairId = id;
  const stage = state.stages[id];
  if (stage == null) {
    state.pendingStyle = null;
    state.modal = { type: "build-styles", itemId: id };
  } else if (stage >= 3) state.modal = { type: "style", itemId: id };
  else state.modal = { type: "build", itemId: id };
  effects.push({ sound: "tap" });
  return ok();
}

function pour(state, effects) {
  const jar = money(state.jar);
  const room = Math.max(0, SETTINGS.paw.cap - money(state.paws));
  const move = Math.min(room, jar);
  if (move > 0) {
    state.paws = money(state.paws) + move;
    state.jar = jar - move;
    effects.push({ sound: "jar", fly: { kind: "paw", amount: move, from: "jar" } });
  } else if (state.pawJarStep !== 2) return fail();
  if (state.modal && state.modal.type === "outofpaws") state.modal = null;
  if (state.pawJarStep === 2) state.pawJarStep = 3;
  return ok();
}

function startDaily(state, effects) {
  return go(state, "daily", effects);
}

function applyOwnedStyle(state, id, style, effects) {
  const item = itemById(id);
  if (!item || (state.stages[id] ?? 0) < 3) return fail();
  const owned = state.ownedStyles[id] || [];
  if (!owned.includes(style)) return fail();
  state.chosen[id] = style;
  effects.push({ sound: "tap" });
  return ok();
}

function priceOfStyle(style) {
  const name = String(style).split(":").pop();
  return SETTINGS.stylePrices[name] ?? 40;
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
  state.jar += add;
  return true;
}

function restore(state, snap) {
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, snap);
}

function after(state, action, arg, effects, result) {
  if (result && result.ok && state.introDone && !state.tutorial.done) {
    const exp = STEPS[state.tutorial.step] && STEPS[state.tutorial.step].expect;
    if (matchesExpect(exp, action, arg, effects)) advanceTutorial(state, effects);
  }
  return result;
}

function apply(state, action, arg, effects) {
  if (!isAllowed(state, action)) return block();

  if (!state.introDone) {
    if (action === "play") {
      state.screen = "intro";
      return ok();
    }
    if (action === "go:settings") return go(state, "settings", effects);
    if (action === "go:home") return go(state, "home", effects);
    if (action === "toggle:sound") { state.sound = !state.sound; return ok(); }
    if (action === "toggle:music") { state.music = !state.music; effects.push({ music: true }); return ok(); }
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

  if (action === "play") {
    if (!state.tutorial.done) {
      const step = STEPS[state.tutorial.step] || STEPS[0];
      state.screen = step.screen;
      prepareStep(state);
      return ok();
    }
    return go(state, "room", effects);
  }

  if (action === "dismiss" && currentExpect(state) === "style-close") {
    if (state.chosen.sofa === state.tutorial.sofaBuilt) {
      effects.push({ toast: "Pick another style first." });
      return fail();
    }
    state.modal = null;
    return after(state, action, arg, effects, ok());
  }

  if (action.startsWith("pick:")) {
    state.pendingStyle = action.slice(5);
    return ok();
  }

  if (action === "choose-style") {
    const item = itemById(state.repairId);
    if (!item || state.stages[item.id] != null) return fail();
    if (!state.pendingStyle) {
      effects.push({ toast: "Pick a style first." });
      return fail();
    }
    const key = styleKeyFor(item, state.pendingStyle);
    ownStyle(state, item.id, key);
    state.chosen[item.id] = key;
    state.stages[item.id] = 0;
    state.pendingStyle = null;
    state.modal = SETTINGS.rooms.living.layered && state.tutorial.done ? { type: "build", itemId: item.id } : null;
    if (state.tutorial.done) state.starterArmed = true;
    return after(state, action, arg, effects, ok());
  }

  if (action === "ask-build-step") {
    const item = itemById(state.repairId);
    const stage = item ? state.stages[item.id] : null;
    const cost = item && stage != null ? item.costs[stage] : null;
    if (!item || !cost) return fail();
    if (!canRepair(state, item.id)) {
      state.modal = { type: "need", title: item.name, itemId: item.id, cost };
      return fail();
    }
    state.pending = { kind: "build" };
    state.modal = { type: "spend", title: item.name, itemId: item.id, cost };
    return after(state, action, arg, effects, ok());
  }

  if (action === "claim-gift") {
    const step = STEPS[state.tutorial.step];
    if (step && step.item) grantBuild(state, step.item);
    state.modal = null;
    state.admire = false;
    return after(state, action, arg, effects, ok());
  }

  if (action === "claim-styles") {
    for (const style of SETTINGS.styles) ownStyle(state, "sofa", styleKeyFor(itemById("sofa"), style.id));
    return after(state, action, arg, effects, ok());
  }

  if (action === "style-mode") {
    state.styleMode = true;
    state.modal = null;
    return after(state, action, arg, effects, ok());
  }

  if (action === "build-mode") {
    state.styleMode = false;
    state.modal = null;
    return after(state, action, arg, effects, ok());
  }

  if (action === "open-style") {
    const step = !state.tutorial.done ? STEPS[state.tutorial.step] : null;
    const preferred = step && step.item;
    const ready = preferred && (state.stages[preferred] ?? 0) >= 3 ? preferred : "";
    const id = ready || (roomItems().find((item) => (state.stages[item.id] ?? 0) >= 3) || {}).id;
    if (!id) {
      state.modal = { type: "info", title: "Style", label: "Close", text: "Finish a piece to Perfect, then you can change its style." };
      return ok();
    }
    state.repairId = id;
    state.modal = { type: "style", itemId: id };
    return after(state, action, arg, effects, ok());
  }

  if (action === "admire") {
    state.admire = false;
    return after(state, action, arg, effects, ok());
  }

  if (action === "admire-close") {
    state.admire = false;
    return after(state, action, arg, effects, ok());
  }

  if (action === "weekly-next") {
    if (state.weeklyTut >= 1 && state.weeklyTut <= WEEKLY.length) state.weeklyTut += 1;
    return ok();
  }

  if (action === "open-rewards") {
    state.modal = { type: "rewards", animate: false };
    if (state.weeklyTut === 3) state.weeklyTut = 4;
    return ok();
  }

  if (action === "open-day-rewards") {
    rollDaybuild(state);
    state.modal = { type: "day-rewards" };
    if (state.daybuild && state.daybuild.tut === 3) state.daybuild.tut = 4;
    return ok();
  }

  if (action.startsWith("pick-ask:")) {
    if (!state.daybuild || !state.daybuild.pickWaiting) return fail();
    const id = action.slice(9);
    const row = SETTINGS.pickList.find((item) => item.id === id);
    if (!row) return fail();
    if (row.kind === "item" && ownsReward(state, row.id)) return fail();
    if (row.kind === "board" && (state.ownedBoards || []).includes(row.id)) return fail();
    const prize = row.kind === "item" ? rewardById(row.id) : null;
    const skin = row.kind === "board" ? (SETTINGS.backdrops || []).find((item) => item.id === row.id) : null;
    const name = row.kind === "boost" ? row.name : (prize && prize.name) || (skin && skin.name) || "Reward";
    state.pending = { kind: "pick", id: row.id, pickKind: row.kind };
    state.modal = { type: "pick-confirm", title: `Take the ${name}?` };
    return ok();
  }

  if (action === "pick-back") {
    state.pending = null;
    state.modal = state.daybuild && state.daybuild.pickWaiting ? { type: "pick-reward" } : null;
    return ok();
  }

  if (action === "pick-yes") {
    const pending = state.pending;
    if (!pending || pending.kind !== "pick" || !state.daybuild || !state.daybuild.pickWaiting) return fail();
    if (pending.pickKind === "item") {
      if (ownsReward(state, pending.id)) return fail();
      grantReward(state, pending.id);
    } else if (pending.pickKind === "board") {
      state.ownedBoards = state.ownedBoards || ["classic"];
      if (!state.ownedBoards.includes(pending.id)) state.ownedBoards.push(pending.id);
    } else {
      state.boosts[pending.id] = (state.boosts[pending.id] || 0) + 1;
    }
    state.daybuild.pickWaiting = false;
    state.daybuild.claimed = true;
    state.pending = null;
    state.modal = null;
    effects.push({ sound: "win" });
    return ok();
  }

  if (action === "day-next") {
    if (state.daybuild && state.daybuild.tut >= 1 && state.daybuild.tut <= 4) state.daybuild.tut += 1;
    return ok();
  }

  if (action === "pawjar-go") {
    state.pawJarStep = 2;
    state.modal = null;
    state.screen = "home";
    return ok();
  }

  if (action === "pawjar-done") {
    const back = state.pawJarReturn || "board";
    state.pawJarStep = 0;
    state.modal = null;
    state.screen = back;
    return ok();
  }

  if (action.startsWith("item:")) {
    state.modal = { type: "item", id: action.slice(5) };
    return ok();
  }

  if (action.startsWith("ask-buy:")) {
    const id = action.slice(8);
    const price = priceOf(id);
    const names = { pawpack: "Paw Pack", split: "Split", wild: "Wild Item" };
    if (price == null) return fail();
    state.pending = { kind: "buy", id };
    state.modal = { type: "spend", title: names[id] || "Boost", buyId: id, price };
    return ok();
  }

  if (action === "go:home" && state.screen === "settings" && !state.tutorial.done) {
    const step = STEPS[state.tutorial.step] || STEPS[0];
    state.screen = step.screen;
    state.modal = null;
    state.repairId = null;
    prepareStep(state);
    return ok();
  }

  if (action === "mute") {
    const muted = !state.sound && !state.music;
    state.sound = muted;
    state.music = muted;
    effects.push({ music: true });
    return ok();
  }

  if (action === "ask-topup") {
    state.pending = { kind: "topup" };
    state.modal = { type: "spend", title: "Paw Pack", buyId: "pawpack", price: SETTINGS.shop.pawPack.coins };
    return ok();
  }

  if (action === "spend-yes") {
    const pending = state.pending;
    state.pending = null;
    state.modal = null;
    if (!pending) return fail();
    if (pending.kind === "build" || pending.kind === "repair") return after(state, action, arg, effects, buildStep(state, effects));
    if (pending.kind === "style") {
      if (!takeCoins(state, pending.price)) {
        effects.push({ toast: "Not enough coins." });
        return fail();
      }
      ownStyle(state, pending.id, pending.style);
      if ((state.stages[pending.id] ?? 0) >= 3) state.chosen[pending.id] = pending.style;
      effects.push({ sound: "buy" });
      state.modal = (state.stages[pending.id] ?? 0) >= 3 ? { type: "style", itemId: pending.id } : null;
      return ok();
    }
    if (pending.kind === "buy") {
      const bought = buy(state, pending.id, effects);
      if (bought.ok && pending.id === "pawpack" && state.shopTut === 2) state.shopTut = 3;
      return bought;
    }
    if (pending.kind === "topup") return topup(state, effects);
    return fail();
  }

  if (action === "claim-treat") {
    if (!state.tutorial.done || state.treatDay === dayKey()) return fail();
    state.treatDay = dayKey();
    state.skipTreat = false;
    addPaws(state, SETTINGS.dailyTreat.paws);
    state.modal = null;
    effects.push({
      sound: "jar",
      vibrate: 12,
      fly: { kind: "paw", amount: SETTINGS.dailyTreat.paws, from: "treat" },
    });
    return ok();
  }

  if (action === "tutorial-done") {
    finishTutorial(state);
    syncRoomOrders(state);
    state.modal = null;
    return ok();
  }

  if (action === "shop-next" || action === "shop-skip" || action === "shop-done" || (action === "tab:hats" && state.shopTut === 3)) {
    state.shopTut = Math.min(4, state.shopTut + 1);
    return ok();
  }

  let result = fail();
  if (action.startsWith("cell-tap:")) result = tapCell(state, Number(action.slice(9)), effects);
  else if (action === "open-boards") {
    state.modal = { type: "boards" };
    result = ok();
  } else if (action.startsWith("use-board:")) {
    const id = action.slice(10);
    if (!(state.ownedBoards || []).includes(id)) result = fail();
    else {
      state.boardSkin = id;
      state.modal = null;
      effects.push({ sound: "tap" });
      result = ok();
    }
  } else if (action.startsWith("buy-board:")) {
    const id = action.slice(10);
    const row = (SETTINGS.backdrops || []).find((item) => item.id === id);
    if (!row) result = fail();
    else if ((state.ownedBoards || []).includes(id)) {
      state.boardSkin = id;
      state.modal = null;
      result = ok();
    } else if (!takeCoins(state, row.coins || 0)) {
      effects.push({ toast: "Not enough coins yet.", sound: "nope" });
      result = fail();
    } else {
      state.ownedBoards = state.ownedBoards || ["classic"];
      state.ownedBoards.push(id);
      state.boardSkin = id;
      state.modal = null;
      effects.push({ sound: "buy" });
      result = ok();
    }
  } else if (action.startsWith("go:")) result = go(state, action.slice(3), effects);
  else if (action.startsWith("open:")) result = openBuild(state, action.slice(5), effects);
  else if (action.startsWith("locked:")) {
    state.modal = { type: "info", title: "Locked", text: lockText(action.slice(7)) };
    result = ok();
  } else if (action.startsWith("soon:")) {
    const order = ["Living Room", "Kitchen", "Bedroom", "Bathroom", "Garden"];
    const name = action.slice(5);
    const prev = order[Math.max(0, order.indexOf(name) - 1)] || "Living Room";
    state.modal = { type: "info", title: name, label: "Close", text: `The ${name} Unlocks When The ${prev} Is Finished` };
    result = ok();
  } else if (action.startsWith("room-wait:")) {
    state.modal = { type: "info", title: action.slice(10), text: "This room is unlocked. The furniture is still being painted, so there is nothing to build in here yet." };
    result = ok();
  } else if (action.startsWith("basket:")) result = tapBasket(state, action.slice(7), effects);
  else if (action === "tutor-next") result = ok();
  else if (action.startsWith("apply-style:")) {
    const bits = action.split(":");
    if (bits[2] === "reward") {
      const item = itemById(bits[1]);
      const reward = SETTINGS.rewards.find((row) => row.id === bits[3]);
      if (!item || !reward || !ownsReward(state, reward.id) || !slotFits(item, reward) || (state.stages[item.id] ?? 0) < 3) result = fail();
      else {
        state.chosen[item.id] = `reward:${reward.id}`;
        effects.push({ sound: "tap" });
        result = ok();
      }
    } else result = applyOwnedStyle(state, bits[1], bits.slice(2).join(":"), effects);
  } else if (action.startsWith("buy-style:")) {
    const bits = action.split(":");
    const id = bits[1];
    const style = bits.slice(2).join(":");
    const price = priceOfStyle(style);
    const item = itemById(id);
    const pretty = style.split(":").pop();
    state.pending = { kind: "style", id, style, price };
    state.modal = { type: "spend", title: `${pretty.charAt(0).toUpperCase()}${pretty.slice(1)} ${item ? item.name : "style"}`, price };
    result = ok();
  } else if (action.startsWith("furn:")) {
    state.furnTab = action.slice(5) === "pieces" ? "pieces" : "decor";
    result = ok();
  } else if (action === "repair") result = buildStep(state, effects);
  else if (action === "pour") result = pour(state, effects);
  else if (action === "drop") {
    if (!state.tutorial.done) {
      const snap = JSON.parse(JSON.stringify(state));
      result = drop(state, arg || {}, effects);
      const tag = dropTag(arg, effects);
      const exp = STEPS[state.tutorial.step].expect;
      const wrongStore = exp === "store" && snap.hintIndex != null && (!arg.from || arg.from.index !== snap.hintIndex);
      const wrongWeb = exp === "web" && (snap.tutorDrag == null || !arg.from || arg.from.index !== snap.tutorDrag || snap.webIndex == null || !arg.to || arg.to.index !== snap.webIndex);
      const wrongPiece = wrongStore || wrongWeb;
      if (!result.ok || tag !== exp || wrongPiece) {
        restore(state, snap);
        effects.length = 0;
        return result.ok ? block() : result;
      }
    } else {
      result = drop(state, arg || {}, effects);
    }
  }
  else if (action.startsWith("order:")) {
    const index = Number(action.slice(6));
    const which = state.screen === "daily" ? "daily" : state.screen === "daybuild" ? "daybuild" : "main";
    const order = (ordersOf(state, which) || [])[index];
    if (!order) return fail();
    state.modal = { type: "order", index, which };
    result = ok();
  } else if (action === "storage-open") {
    state.modal = { type: "storage" };
    result = ok();
  } else if (action.startsWith("unstash:")) {
    const slot = Number(action.slice(8));
    const item = state.storage[slot];
    const spot = item && mainNearest(state, item.chain);
    if (!item || spot < 0) {
      effects.push({ toast: spot < 0 ? "The board is full." : "That slot is empty." });
      result = fail();
    } else {
      state.board[spot] = item;
      state.storage[slot] = null;
      result = ok();
    }
  } else if (action.startsWith("buy:")) result = buy(state, action.slice(4), effects);
  else if (action.startsWith("cosmetic:")) result = buyCosmetic(state, action.slice(9), effects);
  else if (action.startsWith("use:") && SETTINGS.boostsEnabled) result = useBoost(state, action.slice(4), effects);
  else if (action === "topup") result = topup(state, effects);
  else if (action === "split-at" && SETTINGS.boostsEnabled) result = splitAt(state, arg, effects);
  else if (action === "dismiss") {
    state.modal = null;
    flush(state);
    result = ok();
  } else if (action === "chain") {
    state.modal = { type: "chain" };
    result = ok();
  } else if (action === "styles") result = ok();
  else if (action === "set-style") result = fail();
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
    state.shopTab = "furniture";
    result = go(state, "shop", effects);
  }

  if (result.ok && !state.tutorial.done) {
    const exp = STEPS[state.tutorial.step] && STEPS[state.tutorial.step].expect;
    if (matchesExpect(exp, action, arg, effects)) advanceTutorial(state, effects);
  }
  if (result.ok && action === "buy:pawpack" && state.shopTut === 2) state.shopTut = 3;
  return result;
}

function dropTag(arg, effects) {
  if (!arg || !arg.to) return "";
  if (arg.to.area === "sell" || arg.to.area === "recycle") return "recycle";
  if (effects.some((row) => row.web)) return "web";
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
    scrub(state);
    const effects = [];
    const res = apply(state, action, arg, effects);
    if (res.reset) {
      state = freshState();
      persist();
      return { ok: true, blocked: false, effects, reset: true };
    }
    scrub(state);
    if (res.ok || state.modal) persist();
    return { ...res, effects };
  }

  function tick(now = Date.now()) {
    const caught = catchUp(state, now, state.screen === "board");
    let changed = expireTimed(state, now);
    if (state.tutorial.done && state.screen === "board") {
      if (syncRoomOrders(state)) changed = true;
    }
    if (changed || caught) persist();
    return changed || caught;
  }

  function debugBuildAll() {
    state.introDone = true;
    state.tutorial.done = true;
    state.screen = "room";
    state.modal = null;
    state.queue = [];
    for (const item of roomItems()) {
      if (state.stages[item.id] == null) {
        const key = styleKeyFor(item, "cosy");
        ownStyle(state, item.id, key);
        state.chosen[item.id] = key;
        state.stages[item.id] = 0;
      }
      let guard = 0;
      while ((state.stages[item.id] ?? 0) < 3 && guard < 4) {
        guard += 1;
        const cost = item.costs[state.stages[item.id]];
        state.hammers += (cost ? cost.hammers : 0) + 5;
        if (cost && cost.tier && countItem(state, item.chain, cost.tier) < 1) {
          const spot = mainNearest(state, item.chain);
          if (spot >= 0) state.board[spot] = { chain: item.chain, tier: cost.tier };
          state.discovered[item.chain] = Math.max(state.discovered[item.chain] || 0, cost.tier);
        }
        const before = state.stages[item.id];
        state.repairId = item.id;
        buildStep(state, []);
        if (state.stages[item.id] === before) state.stages[item.id] = before + 1;
      }
    }
    if (!state.finished && roomItems().every((row) => (state.stages[row.id] ?? 0) >= 3)) {
      state.finished = true;
      const gift = SETTINGS.roomClear;
      addPaws(state, gift.paws);
      addCoins(state, gift.coins);
      if (!state.unlockedRooms.includes("kitchen")) state.unlockedRooms.push("kitchen");
      enqueue(state, {
        type: "celebrate",
        coins: gift.coins,
        paws: gift.paws,
        title: "Living Room",
        text: `The Living Room is finished. The Kitchen is unlocked on the Map. Here are ${fmt(gift.paws)} paws and ${fmt(gift.coins)} coins.`,
      });
    }
    persist();
  }

  return {
    perform,
    tick,
    persist,
    debugBuildAll,
    get state() { return state; },
  };
}

export { STEPS, SHOP, STAGE_NAMES, chainName, fmt };
