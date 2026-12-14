import {
  SETTINGS, baseCount, builtCount, chainMax, chainName, itemNeeds, fmt, genName, itemById, rewardById, roomItems, slotFits, yesterday, ymd,
} from "./settings.js";
import {
  ensureBaskets, rollBigGiftTier,
  samePlay, playMerge, rollDrop, maybeBubble, bumpXp, expireTimed,
  layBoard, nearestEmpty } from "./boardplay.js";

const KEY = "inkandmuffin.merge.v4";
const SAVE_VERSION = 5;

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

function ok() { return { ok: true, blocked: false }; }
function fail() { return { ok: false, blocked: false }; }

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

function starterBoard() {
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
    v: SAVE_VERSION,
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
    discovered: { yarn: 0, timber: 0, bluepaint: 0, buttons: 0, fixings: 0, xmas: 0, ginger: 0, snow: 0 },
    stages: blankStages(),
    chosen: {},
    ownedStyles: {},
    styleNew: false,
    unlockedRooms: ["living"],
    furnTab: "decor",
    board: starterBoard(),
    boxes: boxIndexes(),
    boxLoot: boxLootMap(),
    storage: Array(SETTINGS.storageSlots).fill(null),
    orders: [],
    wave: [],
    daily: freshDaily(),
    seen: { dailyDay: "", paint: false, finish: false, styleTip: false, starterGift: false },
    told: {},
    level: 1,
    xp: 0,
    boardSkin: "classic",
    ownedBoards: ["classic"],
    shifted: 11,
    foundBaskets: ["yarn"],
    styleMode: false,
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
    photo: null,
    photoNext: "",
  };
}

function sanitize(raw) {
  const base = freshState();
  // This is a test build. A save from an older build is not carried over; the game starts fresh.
  if (!raw || raw.v !== SAVE_VERSION || !raw.stages) return base;
  const state = { ...base, ...raw };
  // A recycle question never survives a reload, and neither does a photo.
  if (state.modal && state.modal.type === "recycle") state.modal = null;
  if (state.modal && state.modal.type === "built") state.modal = null;
  state.photo = null;
  state.photoNext = "";
  state.stages = { ...base.stages, ...raw.stages };
  // Orders only reach the board from a hammer tap.
  state.wave = [];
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
  state.cast = validCast(raw.cast) ? raw.cast.map((spot) => ({ id: spot.id, mirror: !!spot.mirror })) : base.cast.map((spot) => ({ ...spot }));
  state.pending = null;
  state.owned = Array.isArray(raw.owned) ? raw.owned : [];
  state.queue = Array.isArray(raw.queue) ? raw.queue.filter((modal) => modal && modal.type !== "recycle") : [];
  const cells = SETTINGS.board.cols * SETTINGS.board.rows;
  state.storage = Array.isArray(raw.storage) && raw.storage.length === SETTINGS.storageSlots ? raw.storage.map((cell) => (cell && (cell.chain === "wild" || cell.kind === "sock") ? null : cell)) : base.storage;
  state.board = packBoard(raw.board, cells, state.storage);
  // Orders sit one after another; empty slots are only drawn, not stored.
  state.orders = Array.isArray(raw.orders) ? raw.orders.filter(Boolean) : base.orders;
  // An order that was added behind its pop-up is taken back off the board so the pop-up can send it.
  // Orders already on the board stay as they are.
  if (state.modal && state.modal.type === "piece-order") {
    state.orders = state.orders.filter((order) => !(order.piece === state.modal.itemId && !order.items.some((ask) => ask.got)));
  }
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
  state.roomId = typeof raw.roomId === "string" ? raw.roomId : "living";
  state.parkedOrders = raw.parkedOrders && typeof raw.parkedOrders === "object" ? raw.parkedOrders : {};
  state.revealedRooms = Array.isArray(raw.revealedRooms) ? raw.revealedRooms.slice() : ["living"];
  state.rewards = Array.isArray(raw.rewards) ? raw.rewards.slice() : [];
  if (Array.isArray(raw.dailyItems)) {
    for (const id of raw.dailyItems) if (!state.rewards.includes(id)) state.rewards.push(id);
  }
  state.ownedBoards = Array.isArray(raw.ownedBoards) && raw.ownedBoards.length ? raw.ownedBoards.slice() : ["classic"];
  if (!state.ownedBoards.includes("classic")) state.ownedBoards.unshift("classic");
  state.boardSkin = state.ownedBoards.includes(state.boardSkin) ? state.boardSkin : "classic";
  state.level = state.level || 1;
  state.xp = state.xp || 0;
  scrub(state);
  seedSeen(state);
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

export function discKind(state, id) {
  const item = itemById(id);
  if (!item || (state.stages[id] ?? 0) >= 3 || !unlocked(state, id)) return "none";
  // Pieces with a callback have no hammer. A piece whose order is already on the board shows a grey hammer.
  if (item.callback) return "none";
  return (state.orders || []).some((order) => order && order.piece === id) ? "grey" : "gold";
}

export function progressCount(state) {
  return builtCount(state.stages);
}

export function recycleGain(item) {
  if (!item) return { paws: 0, coins: 0 };
  if (item.chain === "wild") return { paws: SETTINGS.recycle.wildPaws, coins: 0 };
  // Every generator pays the same extra Coins, whatever its chain or tier.
  if (item.kind === "basket") return { paws: 0, coins: SETTINGS.recycle.genCoin };
  if (item.tier <= 2) return { paws: 0, coins: 0 };
  return {
    paws: Math.floor(baseCount(item.tier) / SETTINGS.recycle.pawsPer),
    coins: item.tier >= SETTINGS.recycle.coinFromTier ? SETTINGS.recycle.coin : 0,
  };
}

export function lockText(id) {
  const item = itemById(id);
  const prev = item && itemById(item.unlockAfter);
  if (!item || !prev) return "This one opens a little later.";
  return `The ${item.name} opens when the ${prev.name} is Fixed.`;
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
  noteLevels(state, bumpXp(state, SETTINGS.level.first));
  const name = chainName(chain, tier);
  // Early tiers of the main chains and the rare wood and yarn chains are recorded without a pop-up.
  const quiet = SETTINGS.reveal.quietBelow[chain];
  if (quiet && tier < quiet) return;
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
  if (state.modal || state.photo || state.photoNext) return;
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
  const prefer = { yarn: 1, timber: 3, bluepaint: 5, xmas: 2, wild: 3 }[chain] ?? 3;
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

function roomOrder(state, item, slot) {
  const items = itemNeeds(item).map((need) => ({ chain: need.chain, tier: need.tier, got: false }));
  const paws = items.reduce((sum, ask) => sum + Math.floor(baseCount(ask.tier) / SETTINGS.orders.pawsBackPerBase), 0);
  return {
    id: `${Date.now().toString(36)}-${item.id}`,
    who: orderWho(state, slot),
    items,
    hammers: 0,
    paws,
    coins: SETTINGS.orders.pieceCoins,
    piece: item.id,
    room: true,
    home: state.roomId || "living",
  };
}

function basketFor(chain) {
  return Object.keys(SETTINGS.basketChains).find((id) => !SETTINGS.daily.chains.includes(id) && (SETTINGS.basketChains[id] || []).includes(chain));
}

// Any basket a piece's order needs is handed over with the order, so every order can be filled.
function grantBaskets(state, item) {
  const found = Array.isArray(state.foundBaskets) && state.foundBaskets.length ? state.foundBaskets : ["yarn"];
  let grew = false;
  for (const need of itemNeeds(item)) {
    const id = basketFor(need.chain);
    if (!id || found.includes(id)) continue;
    found.push(id);
    grew = true;
  }
  state.foundBaskets = found;
  if (grew) ensureBaskets(state);
  return grew;
}

function pendingPieces(state) {
  const have = new Set((state.orders || []).filter(Boolean).map((order) => order.piece));
  return openOrderPieces(state).filter((item) => !have.has(item.id));
}

// Puts one piece's order on the board, in the first slot after the others.
function addPieceOrder(state, id) {
  const item = itemById(id);
  const at = (state.orders || []).findIndex((order) => order && order.piece === id);
  if (!item || at >= 0) return at;
  state.orders.push(roomOrder(state, item, state.orders.length));
  grantBaskets(state, item);
  return state.orders.length - 1;
}

// Orders reach the board only from a room hammer tap. This just drops orders that no longer apply.
function syncRoomOrders(state) {
  // Unfinished orders belong to their room. Orders from another room wait in parkedOrders until the player returns.
  const here = state.roomId || "living";
  const parked = state.parkedOrders || (state.parkedOrders = {});
  const keep = [];
  for (const order of Array.isArray(state.orders) ? state.orders : []) {
    if (!order) continue;
    const home = order.home || here;
    if (home === here) keep.push(order);
    else (parked[home] = parked[home] || []).push(order);
  }
  if (parked[here] && parked[here].length) {
    keep.push(...parked[here]);
    delete parked[here];
  }
  state.orders = keep;
  const current = state.orders;
  const ids = new Set(openOrderPieces(state).map((item) => item.id));
  const next = current.filter((order) => order && order.room && ids.has(order.piece));
  let grew = false;
  for (const order of next) {
    const item = itemById(order.piece);
    if (item && grantBaskets(state, item)) grew = true;
  }
  const same = next.length === current.length && next.every((order, index) => order === current[index]);
  state.orders = next;
  return !same || grew;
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
  const big = Math.random() < SETTINGS.orders.bigChance;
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
  if (big && Math.random() < 0.5) order.giftTier = rollBigGiftTier();
  if (!big && Math.random() < SETTINGS.orders.timerChance) order.until = Date.now() + SETTINGS.orders.timerSeconds * 1000;
  if (!big && Math.random() < SETTINGS.orders.basketChance) order.basketUp = true;
  return order;
}

function onEnter(state, screen) {
  if (screen === "board") {
    syncRoomOrders(state);
    ensureBaskets(state);
  }
  if (screen === "home") offerToday(state);
  if (screen === "board") offerTreat(state);
  if (screen === "daily") {
    rollDaily(state);
    ensurePresents(state.daily.board);
  }
  if (screen === "daybuild") {
    rollDaybuild(state);
    ensurePresents(state.daybuild.board);
    if (state.daybuild.pickWaiting) state.modal = { type: "pick-reward" };
  }
}

function offerToday(state) {
  if (!SETTINGS.dailyEnabled) return;
  const day = dayKey();
  if (state.seen.todayReward === day) return;
  state.seen.todayReward = day;
  rollDaybuild(state);
  state.modal = { type: "today" };
}

function offerTreat(state) {
  if (state.skipTreat) return;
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
  state.photo = null;
  state.wave = [];
  state.repairId = null;
  state.armed = null;
  state.screen = screen;
  if (SETTINGS.boostsEnabled && screen === "board" && !state.seen.starterGift) {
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
  if (chain === "bluepaint" && !paintOpen(state)) {
    effects.push({ toast: "The Blue Paint Bucket opens once the Picture is Getting There." });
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
  let tier = 1;
  let lucky = false;
  if (Math.random() < SETTINGS.paw.luckyDropChance) {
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
    // The player is asked first on every board. The item stays where it is until they say yes.
    return askRecycle(state, which, arg.from, fromItem, effects);
  }

  if (arg.to.area === "order") {
    return deliver(state, arg.to.index, arg.from, fromItem, effects, which);
  }

  if ((arg.to.area === "storage" || arg.to.area === "store") && which === "main") {
    if (arg.from.area !== "cell") return fail();
    // Anywhere on the box will do: the piece goes in the first empty slot.
    const slot = state.storage.findIndex((cell) => !cell);
    if (slot < 0) {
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

function recycleName(item) {
  if (item.kind === "basket") return genName(item.chain, item.level || 1);
  if (item.kind === "gift") return "Gift Box";
  if (item.chain === "wild") return "Wild Item";
  return chainName(item.chain, item.tier);
}

// The last generator of a chain, counting the board and storage, cannot be recycled unless its chain is unlocked in settings.
function lastGenerator(state, item, which = "main") {
  if (item.kind !== "basket" || SETTINGS.recycle.unlockedChains.includes(item.chain)) return false;
  const cells = cellsOf(state, which) || [];
  const held = [...cells, ...(which === "main" ? state.storage : [])].filter((cell) => cell && cell.kind === "basket" && cell.chain === item.chain);
  return held.length <= 1;
}

function askRecycle(state, which, from, item, effects) {
  const locked = lastGenerator(state, item, which);
  state.modal = {
    type: "recycle",
    which,
    from: { area: from.area, index: from.index },
    name: recycleName(item),
    gain: locked ? { paws: 0, coins: 0 } : recycleGain(item),
    locked,
    at: Date.now(),
  };
  effects.push({ sound: locked ? "nope" : "tap" });
  return ok();
}

function recycleNow(state, which, from, item, effects) {
  writeFrom(state, which, from, null);
  const gain = recycleGain(item);
  if (gain.paws) addPaws(state, gain.paws, true);
  addCoins(state, gain.coins);
  const bits = [];
  if (gain.paws) bits.push(`+${gain.paws} ${gain.paws === 1 ? "Paw" : "Paws"}`);
  if (gain.coins) bits.push(`+${gain.coins} ${gain.coins === 1 ? "Coin" : "Coins"}`);
  effects.push(bits.length ? { sound: "coin", toast: bits.join("  ") } : { sound: "pop" });
  return ok();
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
      fanfare: order.who,
      line: cheerLine(),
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
    fanfare: order.who,
    line: cheerLine(),
    flies: rewardFlies(order, orderIndex, which),
  });
  if (which === "main" && order.piece) {
    state.orders.splice(orderIndex, 1);
    buildPiece(state, order.piece, effects);
    syncRoomOrders(state);
  } else if (which === "main") syncRoomOrders(state);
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
  cells[spot] = rollDrop(basket.chain, basket.level);
  const made = cells[spot];
  if (made.chain) noteDiscovery(state, made.chain, made.tier, effects);
  const which = state.screen === "board" ? "main" : state.screen;
  state.pop = { which, index: spot, until: Date.now() + 400, tier: made.tier || 1 };
  effects.push({ sound: "pop", spawn: spot, spawnFrom: index });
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

// A filled room order builds its piece straight away.
function buildPiece(state, id, effects) {
  const item = itemById(id);
  if (!item || (state.stages[id] ?? 0) >= 3) return;
  state.stages[id] = 3;
  state.repairId = id;
  state.reactUntil = Date.now() + 900;
  addPaws(state, SETTINGS.rewards.perfectPaws);
  addCoins(state, SETTINGS.rewards.perfectCoins);
  effects.push({ sound: "perfect", built: id, vibrate: [10, 40, 16] });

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
    state.queue.push(cheerModal);
    effects.push({ sound: "win" });
  }

  // No pop-up: the game heads back to the room for the photo. Anything already showing waits its turn.
  if (state.modal && state.modal.type !== "piece-order") state.queue.unshift(state.modal);
  state.modal = null;
  state.photoNext = id;
  effects.push({ built: id });
}

function openPiece(state, id, effects) {
  const item = itemById(id);
  if (!item || item.callback || !unlocked(state, id) || (state.stages[id] ?? 0) >= 3) return fail();
  // A grey hammer: this order is already on the board. Say so and stay in the room.
  if ((state.orders || []).some((order) => order && order.piece === id)) {
    effects.push({ sound: "tap", hammerTip: { id, text: "Order On The Board" } });
    return ok();
  }
  go(state, "board", effects);
  syncRoomOrders(state);
  const pending = pendingPieces(state).map((row) => row.id);
  if (!pending.length) return ok();
  // Every newly opened piece is sent, the tapped one first.
  const line = pending.includes(id) ? [id, ...pending.filter((other) => other !== id)] : pending;
  state.wave = line.slice(1);
  state.modal = { type: "piece-order", itemId: line[0] };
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
  } else return fail();
  if (state.modal && state.modal.type === "outofpaws") state.modal = null;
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

function apply(state, action, arg, effects) {
  if (action === "play") return go(state, "room", effects);

  if (action === "piece-order-go") {
    const modal = state.modal;
    if (!modal || modal.type !== "piece-order") return fail();
    state.modal = null;
    let slot = state.orders.findIndex((order) => order && order.piece === modal.itemId);
    if (slot < 0) slot = addPieceOrder(state, modal.itemId);
    effects.push({ landOrder: slot, sound: "tap" });
    return ok();
  }

  if (action === "piece-order-next") {
    if (state.modal) return fail();
    const open = new Set(pendingPieces(state).map((row) => row.id));
    while (state.wave.length && !open.has(state.wave[0])) state.wave.shift();
    if (!state.wave.length) return fail();
    state.modal = { type: "piece-order", itemId: state.wave.shift(), fast: true };
    return ok();
  }

  if (action === "recycle-yes") {
    const modal = state.modal;
    if (!modal || modal.type !== "recycle" || modal.locked) return fail();
    const which = modal.which || "main";
    const item = readFrom(state, which, modal.from);
    state.modal = null;
    if (!item || item.cobweb || lastGenerator(state, item, which)) return fail();
    recycleNow(state, which, modal.from, item, effects);
    effects.push({ binWiggle: true });
    flush(state);
    return ok();
  }

  if (action === "photo-go") {
    const id = state.photoNext;
    if (!id) return fail();
    state.photoNext = "";
    go(state, "room", effects);
    const side = Math.random() < 0.5 ? -1 : 1;
    state.photo = { id, at: Date.now(), tilt: Number((side * (2 + Math.random() * 4)).toFixed(1)) };
    effects.push({ sound: "photo" });
    return ok();
  }

  if (action === "photo-skip" || action === "photo-done") {
    if (!state.photo) return fail();
    state.photo = null;
    if (action === "photo-done") effects.push({ sound: "none" });
    flush(state);
    return ok();
  }

  if (action === "open-rewards") {
    state.modal = { type: "rewards", animate: false };
    return ok();
  }

  if (action === "open-day-rewards") {
    rollDaybuild(state);
    state.modal = { type: "day-rewards" };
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
    if (pending.kind === "style") {
      if (!takeCoins(state, pending.price)) {
        effects.push({ toast: "Not enough coins." });
        return fail();
      }
      ownStyle(state, pending.id, pending.style);
      if ((state.stages[pending.id] ?? 0) >= 3) state.chosen[pending.id] = pending.style;
      effects.push({ sound: "buy" });
      state.modal = null;
      return ok();
    }
    if (pending.kind === "buy") {
      return buy(state, pending.id, effects);
    }
    if (pending.kind === "topup") return topup(state, effects);
    return fail();
  }

  if (action === "claim-treat") {
    if (state.treatDay === dayKey()) return fail();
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
  else if (action.startsWith("open:")) result = openPiece(state, action.slice(5), effects);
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
  } else if (action === "pour") result = pour(state, effects);
  else if (action === "drop") result = drop(state, arg || {}, effects);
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
    const spot = item ? state.board.findIndex((cell, at) => !cell && cellOpen(state, at)) : -1;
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
    const ask = state.modal && state.modal.type === "recycle" ? state.modal : null;
    // Cancelling a recycle puts the item back where it came from.
    if (ask && ask.from.area === "cell") {
      const held = state.board[ask.from.index];
      if (held && !held.kind) state.pop = { which: "main", index: ask.from.index, until: Date.now() + 450, tier: held.tier };
    }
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

  return result;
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
    if (state.screen === "board") {
      if (syncRoomOrders(state)) changed = true;
    }
    if (changed || caught) persist();
    return changed || caught;
  }

  function debugBuildAll() {
    state.screen = "room";
    state.modal = null;
    state.queue = [];
    for (const item of roomItems()) {
      if (!item.callback) buildPiece(state, item.id, []);
    }
    state.modal = null;
    syncRoomOrders(state);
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

export { chainName, fmt };
