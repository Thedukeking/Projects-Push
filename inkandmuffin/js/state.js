import {
  SETTINGS, baseCount, builtCount, chainMax, chainOpen, chainName, itemNeeds, fmt, genName, genTier, genKey, itemById, roomItems, yesterday, ymd,
  REACHED, ROOM, ROOM_IDS, allItems, callbackWaiting, chainArrives, roomById, roomOfItem, waitingChains, findFor, openableOf,
} from "./settings.js";
import {
  ensureBaskets, giftTierOf, GIFT_LARGE, placeGiftBox, flushGiftQueue, giftItems, giftCurrency,
  samePlay, playMerge, rollDrop, maybeBubble, bumpXp, expireTimed,
  layBoard, nearestEmpty } from "./boardplay.js";

const KEY = "inkandmuffin.merge.v4";
const SAVE_VERSION = 5;

// The Polaroid after a build, on one clock: the room as it was for 1.5s, an instant flash that fades over 1.6s,
// the photo rises when the flash is about two thirds gone, settles, then slides off while the counters tick.
export const PHOTO_MS = 6400;
export const PHOTO_SLIDE_MS = 5270;
export const PHOTO_COUNT_MS = PHOTO_SLIDE_MS;

function money(n) {
  const value = Math.floor(Number(n));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function scrub(state) {
  state.coins = money(state.coins);
  state.paws = money(state.paws);
  state.hammers = money(state.hammers);
  state.jar = money(state.jar);
  // A photo that has outlived its own clock is cleared, so it can never stay over the room.
  if (state.photo && Date.now() - Number(state.photo.at || 0) > PHOTO_MS + 1500) state.photo = null;
  // A piece with no chain can't be drawn or used. Drop it so its tile is free again.
  const bad = (cell) => cell && !cell.kind && (!cell.chain || !SETTINGS.chains[cell.chain]);
  if (Array.isArray(state.board) && state.board.some(bad)) state.board = state.board.map((cell) => (bad(cell) ? null : cell));
  if (Array.isArray(state.storage) && state.storage.some(bad)) state.storage = state.storage.map((cell) => (bad(cell) ? null : cell));
  // v43: bubbles are gone. A bubble left in an old save becomes the normal piece inside it.
  const unbubble = (cell) => (cell && cell.kind === "bubble" ? (cell.chain ? { chain: cell.chain, tier: cell.tier || 1 } : null) : cell);
  if (Array.isArray(state.board) && state.board.some((cell) => cell && cell.kind === "bubble")) state.board = state.board.map(unbubble);
  if (Array.isArray(state.storage) && state.storage.some((cell) => cell && cell.kind === "bubble")) state.storage = state.storage.map(unbubble);
  // v46: gift boxes are small (tier 1) or large (tier 2). Old tier 3 boxes become large; a box for a chain that is gone is dropped.
  const regift = (cell) => {
    if (!cell || cell.kind !== "gift") return cell;
    if (cell.gen && !SETTINGS.chains[cell.gen]) return null;
    const tier = cell.gen ? GIFT_LARGE : giftTierOf(cell.tier);
    return tier === cell.tier ? cell : { ...cell, tier };
  };
  if (Array.isArray(state.board) && state.board.some((cell) => cell && cell.kind === "gift")) state.board = state.board.map(regift);
  if (Array.isArray(state.storage) && state.storage.some((cell) => cell && cell.kind === "gift")) state.storage = state.storage.map(regift);
  state.giftQueue = Array.isArray(state.giftQueue) ? state.giftQueue.map(regift).filter(Boolean) : [];
  // The big-order gift is retired: orders no longer carry a gift box.
  for (const order of state.orders || []) if (order && order.giftTier) delete order.giftTier;
  if (Array.isArray(state.board)) flushGiftQueue(state);
  if (state.openPick != null) {
    const pick = Array.isArray(state.board) ? state.board[state.openPick] : null;
    if (!opensOnTap(pick)) state.openPick = null;
  }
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
function quiet() { return { ok: false, blocked: true, quiet: true }; }

// True while a finish sequence is on screen. Taps then do nothing, so they cannot skip a fade or a glide.
export function inputLocked(state) {
  if (!state) return false;
  if (state.pace) return true;
  if (state.arrival) return true;
  const cue = state.mapCue && state.mapCue.type;
  if (cue === "zone" || cue === "pill" || cue === "reveal" || cue === "reveal-check") return true;
  if (state.modal && state.modal.type === "zone-card") return true;
  return false;
}

const PACED = new Set([
  "pace-step", "pace-finish", "show-zone-card", "arrival-done", "reveal-done",
  "pill-done", "stars-shown", "flush-queue", "photo-done", "photo-go", "photo-skip",
  "test-finish-zone", "test-build-next", "test-next-callback",
]);

function lockedOut(state, action) {
  if (!inputLocked(state)) return false;
  if (PACED.has(action)) return false;
  if (action === "dismiss" && state.modal && state.modal.type === "zone-card" && !state.pace && !state.arrival) return false;
  return true;
}

function clearCinematic(state) {
  state.pace = null;
  state.arrival = null;
  state.mapCue = null;
  state.photo = null;
  state.photoNext = "";
  state.afterPhoto = null;
  state.pillAt = null;
}

// A side step (orders, generators, treats) must never stop a screen change or a pop-up. Log it and carry on.
function safely(label, step) {
  try {
    return step();
  } catch (error) {
    console.error("[ink] " + label, error);
    return undefined;
  }
}

function blankStages() {
  const stages = {};
  for (const item of allItems()) stages[item.id] = null;
  return stages;
}

function packBoard(old, slots, storage) {
  const board = Array(slots).fill(null);
  const extra = [];
  if (Array.isArray(old)) {
    old.forEach((cell, index) => {
      // Boost Wild pieces and Odd Socks are no longer in the game, so old saves drop them.
      if (!cell || cell.present || cell.chain === "wild" || cell.kind === "sock") return;
      // Pieces from chains that are no longer in the game (the old Christmas chains) are dropped too.
      if (cell.chain && !SETTINGS.chains[cell.chain]) return;
      // A piece saved with no chain (from an older drop fault) is dropped so the board can draw again.
      if (!cell.kind && (!cell.chain || !SETTINGS.chains[cell.chain])) return;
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
    // Kitchen Cupboard and Plant pieces hidden under opening dust are not found yet.
    // A reload must not skip their New! card or raise order tiers before a real drop.
    if (cell.cobweb && (cell.chain === "kitchenware" || cell.chain === "plants")) return;
    state.discovered[cell.chain] = Math.max(state.discovered[cell.chain] || 0, cell.tier || 0);
  };
  (state.board || []).forEach(look);
  (state.storage || []).forEach(look);
}

// Generators already held (or already handed over) count as met: recorded without a card. Used on load, so a save from before
// generators were recorded keeps its generators in the Recipe Book and gets no cards for them.
function seedGens(state) {
  const seen = state.genSeen && typeof state.genSeen === "object" ? state.genSeen : {};
  const mark = (chain, level) => {
    if (SETTINGS.chains[chain] && genTier(chain, level)) seen[genKey(chain, level)] = true;
  };
  for (const cell of [...(state.board || []), ...(state.storage || [])]) {
    if (!cell || cell.kind !== "basket") continue;
    for (let level = 1; level <= (cell.level || 1); level += 1) mark(cell.chain, level);
  }
  // A gifted generator still inside its gift box has not been met yet: its card shows when the box is opened.
  const boxed = new Set([...(state.board || []), ...(state.storage || []), ...(state.giftQueue || [])].filter((cell) => cell && cell.kind === "gift" && cell.gen).map((cell) => cell.gen));
  for (const id of Array.isArray(state.foundBaskets) ? state.foundBaskets : []) if (!boxed.has(id)) mark(id, 1);
  for (const key of Object.keys(seen)) {
    const [chain, level] = key.split(":");
    if (!SETTINGS.chains[chain] || !genTier(chain, Number(level))) delete seen[key];
  }
  state.genSeen = seen;
}

// First sight of a generator: the "New!" card, the first-find XP and the same paw bonus as an ordinary item of that tier.
// Generators are never quiet, whatever quietBelow says for their chain.
function noteGen(state, chain, level, effects) {
  if (!SETTINGS.chains[chain] || !genTier(chain, level)) return false;
  const key = genKey(chain, level);
  if (!state.genSeen) state.genSeen = {};
  if (state.genSeen[key]) return false;
  state.genSeen[key] = true;
  noteLevels(state, bumpXp(state, SETTINGS.level.first));
  const tier = genTier(chain, level);
  let bonus = 0;
  if (tier >= SETTINGS.reveal.minTier) {
    bonus = SETTINGS.reveal.paws;
    addPaws(state, bonus, false);
  }
  effects.push({ reveal: { name: genName(chain, level), bonus, chain, tier, gen: level }, sound: "reveal" });
  return true;
}

// Any generator on the board or in storage that has not been met yet gets its card. This catches every way one can arrive
// (a merge, a moving box, an order that grants one, a level opening) without each path having to remember.
function sweepGens(state, effects) {
  let found = false;
  for (const cell of [...(state.board || []), ...(state.storage || [])]) {
    if (cell && cell.kind === "basket" && noteGen(state, cell.chain, cell.level || 1, effects)) found = true;
  }
  return found;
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

export function freshState() {
  REACHED.area = 1;
  REACHED.level = 1;
  REACHED.zones = { 1: 1 };
  ROOM.id = "living";
  return {
    v: SAVE_VERSION,
    paws: SETTINGS.paw.cap,
    jar: 0,
    hammers: 0,
    coins: 0,
    refillAcc: 0,
    lastTs: Date.now(),
    boosts: { pawpack: 0, split: 0, wild: 0 },
    owned: [],
    pawPackDay: "",
    pawPackBought: 0,
    discovered: { yarn: 0, timber: 0, bluepaint: 0, buttons: 0, fixings: 0, frames: 0, candles: 0 },
    // Generators the player has met, keyed "chain:level". The two the starter board hands over are already known.
    genSeen: { "yarn:1": true, "timber:1": true },
    // Generator taps since each find chain last dropped, for the soft pity.
    findTaps: {},
    stages: blankStages(),
    chosen: {},
    ownedStyles: {},
    styleNew: false,
    unlockedRooms: ["living"],
    // Zone 1's reached level, kept so an older save can be read. Chains use zoneReached.
    reached: 1,
    // Highest level reached in each zone. A chain opens only from its own zone's level.
    zoneReached: { 1: 1 },
    finishedRooms: [],
    roomId: "living",
    furnTab: "decor",
    board: starterBoard(),
    boxes: boxIndexes(),
    boxLoot: boxLootMap(),
    storage: Array(SETTINGS.storageSlots).fill(null),
    giftQueue: [],
    orders: [],
    wave: [],
    seen: { paint: false, finish: false, styleTip: false, starterGift: false },
    told: {},
    level: 1,
    xp: 0,
    boardSkin: "classic",
    ownedBoards: ["classic"],
    shifted: 11,
    foundBaskets: ["yarn", "timber"],
    zone: 1,
    // The zone whose floorplan was opened last. Its map hammer wears the gold ring.
    viewedZone: 1,
    // When each region first unlocked. Region 1 is the original, so it stays the oldest.
    regionUnlockedAt: { 1: 0 },
    // Regions whose reveal has already played. Region 1 starts revealed. Null means an old save still to migrate.
    regionRevealed: { 1: true },
    // Last star count drawn on each zone's map pill. A missing key means "already showing the current count".
    starsShown: {},
    // Bumps each time the map is opened, so a visit can show its reveal or Coming Soon card once.
    townVisit: 0,
    townFrom: "board",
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

const SCREENS = ["home", "room", "board", "shop", "house", "town", "settings"];
const GONE_MODALS = ["rewards", "day-rewards", "pick-reward", "pick-confirm", "today", "item"];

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
  // Pieces that are no longer in any room (the old Teapot and Vase) drop out of the save.
  for (const key of Object.keys(state.stages)) if (!(key in base.stages)) delete state.stages[key];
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
  state.genSeen = raw.genSeen && typeof raw.genSeen === "object" ? { ...raw.genSeen } : {};
  state.findTaps = raw.findTaps && typeof raw.findTaps === "object" ? { ...raw.findTaps } : {};
  state.seen = { ...base.seen, ...raw.seen };
  state.told = raw.told || {};
  state.excitedUntil = raw.excitedUntil || { ink: 0, muffin: 0 };
  state.boxes = SETTINGS.board.boxesEnabled && Array.isArray(raw.boxes) ? raw.boxes.slice() : [];
  state.cast = validCast(raw.cast) ? raw.cast.map((spot) => ({ id: spot.id, mirror: !!spot.mirror })) : base.cast.map((spot) => ({ ...spot }));
  state.pending = null;
  state.owned = Array.isArray(raw.owned) ? raw.owned : [];
  state.queue = Array.isArray(raw.queue) ? raw.queue.filter((modal) => modal && modal.type !== "recycle") : [];
  const cells = SETTINGS.board.cols * SETTINGS.board.rows;
  state.storage = Array.isArray(raw.storage) && raw.storage.length === SETTINGS.storageSlots ? raw.storage.map((cell) => (cell && (cell.chain === "wild" || cell.kind === "sock" || (cell.chain && !SETTINGS.chains[cell.chain])) ? null : cell)) : base.storage;
  state.board = packBoard(raw.board, cells, state.storage);
  // Orders sit one after another; empty slots are only drawn, not stored.
  state.orders = Array.isArray(raw.orders) ? raw.orders.filter(Boolean) : base.orders;
  // An order that was added behind its pop-up is taken back off the board so the pop-up can send it.
  // Orders already on the board stay as they are.
  if (state.modal && state.modal.type === "piece-order") {
    state.orders = state.orders.filter((order) => !(order.piece === state.modal.itemId && !order.items.some((ask) => ask.got)));
  }
  state.orders.forEach((order) => { if (order) order.hammers = 0; });
  // Rooms finished, and how far each zone has reached. An older save's single reached level is Zone 1.
  state.finishedRooms = Array.isArray(raw.finishedRooms) ? raw.finishedRooms.filter((id) => ROOM_IDS.includes(id)) : (raw.finished ? ["living"] : []);
  state.finished = state.finishedRooms.includes("living");
  state.zoneReached = cleanZoneReached(raw, state.finishedRooms);
  state.reached = state.zoneReached[1] || 1;
  state.unlockedRooms = state.unlockedRooms.filter((id) => ROOM_IDS.includes(id));
  for (const id of ROOM_IDS) {
    const room = roomById(id);
    const zone = Number(room.zone) || 1;
    if ((Number(room.level) || 1) <= (state.zoneReached[zone] || 0) && !state.unlockedRooms.includes(id)) state.unlockedRooms.push(id);
  }
  if (!state.unlockedRooms.includes("living")) state.unlockedRooms.unshift("living");
  setReached(state);
  state.roomId = typeof raw.roomId === "string" && state.unlockedRooms.includes(raw.roomId) ? raw.roomId : "living";
  ROOM.id = state.roomId;
  state.parkedOrders = raw.parkedOrders && typeof raw.parkedOrders === "object" ? raw.parkedOrders : {};
  for (const list of Object.values(state.parkedOrders)) for (const order of Array.isArray(list) ? list : []) if (order && order.giftTier) delete order.giftTier;
  state.revealedRooms = Array.isArray(raw.revealedRooms) ? raw.revealedRooms.slice() : ["living"];
  freshenOrders(state);
  // Daily Build and the Weekly board are gone. Their save fields are dropped and the rest of the save carries on.
  for (const key of ["daily", "daybuild", "dailyItems", "rewards"]) delete state[key];
  for (const key of Object.keys(state.discovered)) if (!SETTINGS.chains[key]) delete state.discovered[key];
  delete state.seen.dailyDay;
  delete state.seen.todayReward;
  for (const key of Object.keys(state.chosen)) if (String(state.chosen[key]).startsWith("reward:")) delete state.chosen[key];
  if (!SCREENS.includes(state.screen)) state.screen = "home";
  if (state.modal && GONE_MODALS.includes(state.modal.type)) state.modal = null;
  if (state.pending && state.pending.kind === "pick") state.pending = null;
  state.queue = state.queue.filter((modal) => !GONE_MODALS.includes(modal.type));
  state.ownedBoards = Array.isArray(raw.ownedBoards) && raw.ownedBoards.length ? raw.ownedBoards.slice() : ["classic"];
  if (!state.ownedBoards.includes("classic")) state.ownedBoards.unshift("classic");
  state.boardSkin = state.ownedBoards.includes(state.boardSkin) ? state.boardSkin : "classic";
  state.level = state.level || 1;
  state.xp = state.xp || 0;
  state.zone = SETTINGS.zones[raw.zone] ? Number(raw.zone) : 1;
  state.viewedZone = SETTINGS.zones[raw.viewedZone] ? Number(raw.viewedZone) : state.zone;
  state.regionUnlockedAt = cleanStamps(raw.regionUnlockedAt);
  if (state.regionUnlockedAt[1] == null) state.regionUnlockedAt[1] = 0;
  state.regionRevealed = cleanRevealed(raw.regionRevealed);
  state.starsShown = cleanStarsShown(raw, state);
  state.townVisit = Math.max(0, Math.floor(Number(raw.townVisit)) || 0);
  // A half-played reveal, photo handoff or floorplan drop does not resume. The map open plays anything still owed.
  // v53 saved a map-button glow. It is gone; an old save just drops the flag.
  state.mapCue = null;
  state.arrival = null;
  state.afterPhoto = null;
  state.afterStars = "";
  state.pillAt = null;
  state.pace = null;
  delete state.mapGlow;
  state.freshRoom = ROOM_IDS.includes(raw.freshRoom) ? raw.freshRoom : "";
  // Older saves kept a "came back" star record. Stars no longer use it. Drop it so the save still loads.
  delete state.zoneLeft;
  delete state.zoneReturned;
  delete state.callbackEarly;
  delete state.zoneMile;
  if (state.modal && (state.modal.type === "zone-card" || state.modal.type === "coming-soon" || state.modal.type === "celebrate")) state.modal = null;
  state.townFrom = SCREENS.includes(raw.townFrom) && raw.townFrom !== "town" ? raw.townFrom : "board";
  scrub(state);
  seedSeen(state);
  dropEarlyGenerators(state);
  seedGens(state);
  syncRoomOrders(state);
  return state;
}

// Copy each zone's reached level into the chain table. One zone's progress never opens another's chains.
export function setReached(state) {
  const zones = {};
  const src = state && state.zoneReached;
  if (src && typeof src === "object") {
    for (const key of Object.keys(src)) {
      const id = Number(key);
      const level = Math.floor(Number(src[key]));
      if (id >= 1 && level >= 1) zones[id] = level;
    }
  }
  if (!zones[1]) zones[1] = Math.max(1, Math.floor(Number(state && state.reached)) || 1);
  REACHED.zones = zones;
  REACHED.level = zones[1];
  REACHED.area = 1;
  if (state) state.reached = zones[1];
  ROOM.id = (state && state.roomId) || "living";
}

function maxZoneLevel(zoneId) {
  let max = 1;
  for (const id of ROOM_IDS) {
    const room = SETTINGS.rooms[id];
    if (!room || (Number(room.zone) || 1) !== Number(zoneId)) continue;
    max = Math.max(max, Number(room.level) || 1);
  }
  return max;
}

// Per-zone reached levels. A save from before this stored one level, and that level is Zone 1.
function cleanZoneReached(raw, finishedRooms) {
  const out = {};
  const saved = raw && raw.zoneReached;
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    for (const key of Object.keys(saved)) {
      const id = Number(key);
      const level = Math.floor(Number(saved[key]));
      if (id >= 1 && id < 100 && level >= 1 && level < 100) out[id] = level;
    }
  }
  if (out[1] == null) {
    const legacy = Math.floor(Number(raw && raw.reached));
    out[1] = legacy >= 1 ? Math.min(99, legacy) : 1;
  }
  for (const id of finishedRooms || []) {
    const room = SETTINGS.rooms[id];
    if (!room) continue;
    const zone = Number(room.zone) || 1;
    const next = Math.min(maxZoneLevel(zone), (Number(room.level) || 1) + 1);
    out[zone] = Math.max(out[zone] || 1, next);
  }
  for (const key of Object.keys(out)) {
    const zone = Number(key);
    if (!roomsInZone(zone).length) continue;
    out[zone] = Math.min(maxZoneLevel(zone), out[zone]);
  }
  if (!out[1]) out[1] = 1;
  return out;
}

function cleanRevealed(raw) {
  // Missing means the save is from before reveals. noteRegionUnlocks marks what was already on screen.
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = { 1: true };
  for (const [key, value] of Object.entries(raw)) if (value) out[key] = true;
  return out;
}

function cleanStarsShown(raw, state) {
  const zones = Object.keys(SETTINGS.zones);
  // An old save has no book. Treat every current star as already shown so it does not sparkle again.
  if (!raw.starsShown || typeof raw.starsShown !== "object" || Array.isArray(raw.starsShown)) {
    const shown = {};
    for (const id of zones) shown[id] = zoneStarCount(state, Number(id));
    return shown;
  }
  const shown = {};
  for (const id of zones) {
    const key = Object.prototype.hasOwnProperty.call(raw.starsShown, id) ? id : String(Number(id));
    const n = Math.floor(Number(raw.starsShown[key]));
    shown[id] = Number.isFinite(n) && n >= 0 && n <= 3 ? n : zoneStarCount(state, Number(id));
  }
  return shown;
}

function cleanStamps(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const key of Object.keys(raw)) {
    const id = Number(key);
    const value = Number(raw[key]);
    if (id >= 1 && id < 100 && Number.isFinite(value) && value >= 0) out[id] = value;
  }
  return out;
}

function roomsInZone(zoneId) {
  const zone = Number(zoneId) || 1;
  return ROOM_IDS.filter((id) => (SETTINGS.rooms[id].zone || 1) === zone);
}

function zonePieces(zoneId) {
  return roomsInZone(zoneId).flatMap((id) => (SETTINGS.rooms[id].items || []).filter((item) => item && !item.hidden));
}

function zoneCallbacks(zoneId) {
  return zonePieces(zoneId).filter((item) => item.callback);
}

function zoneOfItem(item) {
  const roomId = item && roomOfItem(item.id);
  const room = roomId && SETTINGS.rooms[roomId];
  return Number(room && room.zone) || 1;
}

// The zone's completed point: every piece that is not a callback is built. Only callbacks may remain.
export function zoneAtCompletedPoint(state, zoneId) {
  const required = zonePieces(zoneId).filter((item) => !item.callback);
  return required.length > 0 && required.every((item) => (state.stages[item.id] ?? 0) >= 3);
}

// Stars from how many of the zone's callback pieces are built.
// 3 when every callback is built (including a zone with none). 2 once at least half are built. Otherwise 1.
// Hidden (0) until the completed point. A callback counts whether or not its chain was open early.
export function starsFor(total, built) {
  const n = Math.max(0, Math.floor(Number(total)) || 0);
  const d = Math.max(0, Math.min(n, Math.floor(Number(built)) || 0));
  if (d === n) return 3;
  if (d >= Math.floor(n / 2)) return 2;
  return 1;
}

export function zoneStarCount(state, zoneId) {
  const zone = Number(zoneId) || 1;
  if (!zoneAtCompletedPoint(state, zone)) return 0;
  const callbacks = zoneCallbacks(zone);
  const built = callbacks.filter((item) => (state.stages[item.id] ?? 0) >= 3).length;
  return starsFor(callbacks.length, built);
}

// Callback pieces not built yet, whether or not their chain has arrived.
export function zonePiecesLeft(state, zoneId) {
  return zoneCallbacks(zoneId).filter((item) => (state.stages[item.id] ?? 0) < 3).length;
}

export function piecesLeftLine(count) {
  const n = Math.floor(Number(count)) || 0;
  if (n === 1) return "One piece left. Come back for more stars!";
  if (n > 1) return "A few pieces left. Come back for more stars!";
  return "";
}

// Known reward kinds. A new kind in SETTINGS.zoneReward is stored and still shown on the card.
const REWARD_GRANT = {
  paws: (state, n) => addPaws(state, n),
  coins: (state, n) => addCoins(state, n),
  energy: (state, n) => { state.energy = money(state.energy) + n; },
  gift: (state, n) => { state.gifts = money(state.gifts) + n; },
  giftBox: (state, n) => { state.gifts = money(state.gifts) + n; },
};

export function grantReward(state, reward) {
  const given = [];
  for (const [kind, raw] of Object.entries(reward || {})) {
    const n = Math.floor(Number(raw));
    if (!Number.isFinite(n) || n <= 0) continue;
    const grant = REWARD_GRANT[kind];
    if (grant) grant(state, n);
    else {
      if (!state.bonus || typeof state.bonus !== "object") state.bonus = {};
      state.bonus[kind] = money(state.bonus[kind]) + n;
    }
    given.push({ kind, n });
  }
  return given;
}

function starBook(state) {
  if (!state.starsShown || typeof state.starsShown !== "object" || Array.isArray(state.starsShown)) state.starsShown = {};
  return state.starsShown;
}

export function starsShownFor(state, zoneId) {
  const book = state && state.starsShown;
  if (!book || typeof book !== "object") return null;
  const key = String(Number(zoneId) || 1);
  if (Object.prototype.hasOwnProperty.call(book, key)) return Number(book[key]);
  if (Object.prototype.hasOwnProperty.call(book, Number(key))) return Number(book[Number(key)]);
  return null;
}

function floorplanScreen(zoneId) {
  const zone = SETTINGS.zones[Number(zoneId)] || SETTINGS.zones[1];
  return (zone && zone.floorplan) || "house";
}

// The later-star card sits on the zone's floorplan. The zone-finish card is separate and stays on the map.
// kind "upgrade" fills only the new stars and pays nothing (the zone reward was the first card's).
function presentStarCard(state, zoneId, kind, from, effects) {
  const id = Number(zoneId) || Number(state.zone) || 1;
  const screen = floorplanScreen(id);
  state.zone = id;
  state.viewedZone = id;
  state.arrival = null;
  state.freshRoom = "";
  state.pace = null;
  const stars = zoneStarCount(state, id);
  const upgrade = kind === "upgrade";
  const prior = upgrade ? Math.max(0, Math.min(stars, Math.floor(Number(from)) || 0)) : 0;
  if (state.screen !== screen) go(state, screen, effects || []);
  state.modal = {
    type: "zone-card",
    zoneId: id,
    at: Date.now(),
    stars,
    from: prior,
    kind: upgrade ? "upgrade" : "complete",
    ease: true,
  };
  // Celebrated here, so the map pill shows the count and does not fill the star again.
  if (upgrade) starBook(state)[String(id)] = stars;
}

// The zone-finish card, on the map. The star pill waits until it closes.
function openZoneCard(state, zoneId) {
  const id = Number(zoneId) || Number(state.zone) || 1;
  state.zone = id;
  state.viewedZone = id;
  state.mapCue = null;
  state.pace = null;
  state.arrival = null;
  state.modal = {
    type: "zone-card",
    zoneId: id,
    at: Date.now(),
    stars: zoneStarCount(state, id),
    from: 0,
    kind: "complete",
    ease: true,
  };
}

// The page change after the room hold. The new page is up, but its motion waits out the fade and the settle.
function beginHandoff(state, next, effects) {
  if (!next) return;
  if (next.type === "room") {
    state.zone = Number(next.zoneId) || state.zone || 1;
    state.arrival = {
      roomId: next.roomId,
      prevRoomId: next.prevRoomId,
      zoneId: state.zone,
      fromStage: next.fromStage,
      toStage: next.toStage,
      at: Date.now(),
      waiting: true,
    };
    state.freshRoom = next.roomId;
    go(state, floorplanScreen(state.zone), effects);
    return;
  }
  if (next.type === "zone") {
    const zoneId = Number(next.zoneId) || state.zone || 1;
    state.zone = zoneId;
    state.viewedZone = zoneId;
    state.mapCue = { type: "zone", zoneId };
    go(state, "town", effects);
    return;
  }
  if (next.type === "stars") {
    const zoneId = Number(next.zoneId) || state.zone || 1;
    state.zone = zoneId;
    state.viewedZone = zoneId;
    state.arrival = null;
    state.mapCue = null;
    go(state, floorplanScreen(zoneId), effects);
  }
}

function stepPace(state, effects) {
  const pace = state.pace;
  if (!pace || !pace.next) return fail();
  const next = pace.next;
  if (pace.step === "hold") {
    state.pace = { step: "out", at: Date.now(), next };
    return ok();
  }
  if (pace.step === "out") {
    beginHandoff(state, next, effects);
    state.pace = { step: "in", at: Date.now(), next };
    return ok();
  }
  if (pace.step === "in") {
    state.pace = { step: "settle", at: Date.now(), next };
    return ok();
  }
  if (pace.step === "settle") {
    if (next.type === "room") {
      if (state.arrival) {
        state.arrival.waiting = false;
        state.arrival.at = Date.now();
      }
      state.pace = null;
      return ok();
    }
    if (next.type === "zone") {
      state.pace = { step: "glide", at: Date.now(), next };
      return ok();
    }
    if (next.type === "stars") {
      presentStarCard(state, next.zoneId, "upgrade", next.from, effects);
      return ok();
    }
  }
  if (pace.step === "glide") {
    const zoneId = Number(next.zoneId) || state.zone || 1;
    openZoneCard(state, zoneId);
    return ok();
  }
  return fail();
}

// Reduced motion lands on the end of the sequence: the card, or the new room already in place.
function finishPace(state, effects) {
  const pace = state.pace;
  if (!pace || !pace.next) return fail();
  const next = pace.next;
  state.pace = null;
  if (next.type === "room") {
    const zoneId = Number(next.zoneId) || state.zone || 1;
    state.zone = zoneId;
    state.freshRoom = next.roomId;
    state.arrival = null;
    if ((state.unlockedRooms || []).includes(next.roomId)) {
      state.roomId = next.roomId;
      ROOM.id = next.roomId;
    }
    go(state, floorplanScreen(zoneId), effects);
    return ok();
  }
  if (next.type === "zone") {
    const zoneId = Number(next.zoneId) || state.zone || 1;
    state.zone = zoneId;
    state.viewedZone = zoneId;
    if (state.screen !== "town") go(state, "town", effects);
    openZoneCard(state, zoneId);
    return ok();
  }
  if (next.type === "stars") {
    presentStarCard(state, next.zoneId, "upgrade", next.from, effects);
    return ok();
  }
  return fail();
}

function rememberFloorplan(state, screen) {
  const id = Number(state.zone) || 1;
  if (SETTINGS.zones[id] && floorplanScreen(id) === screen) {
    state.viewedZone = id;
    return;
  }
  const owners = Object.entries(SETTINGS.zones).filter(([, row]) => (row.floorplan || "house") === screen);
  if (owners.length === 1) {
    state.zone = Number(owners[0][0]);
    state.viewedZone = state.zone;
  }
}

// An order from an older build whose piece now asks for different things is rebuilt, if nothing has gone in yet.
// Orders for pieces that are gone, or whose chain has not arrived, come off the board.
function freshenOrders(state) {
  const fix = (list) => (Array.isArray(list) ? list : []).filter((order) => {
    if (!order || !order.piece) return !!order;
    const item = itemById(order.piece);
    if (!item || callbackWaiting(item)) return false;
    const want = itemNeeds(item).map((need) => `${need.chain}:${need.tier}`).join(",");
    const have = (order.items || []).map((ask) => `${ask.chain}:${ask.tier}`).join(",");
    if (want !== have && !(order.items || []).some((ask) => ask.got)) {
      order.items = itemNeeds(item).map((need) => ({ chain: need.chain, tier: need.tier, got: false }));
      order.paws = order.items.reduce((sum, ask) => sum + Math.floor(baseCount(ask.tier) / SETTINGS.orders.pawsBackPerBase), 0);
    }
    order.home = roomOfItem(order.piece) || order.home;
    return true;
  });
  state.orders = fix(state.orders);
  for (const key of Object.keys(state.parkedOrders || {})) {
    state.parkedOrders[key] = fix(state.parkedOrders[key]);
    if (!state.parkedOrders[key].length || !ROOM_IDS.includes(key)) delete state.parkedOrders[key];
  }
}

// The locked hammer line: what the piece still needs, and where that arrives.
export function waitText(id) {
  const item = itemById(id);
  const chains = waitingChains(item);
  if (!chains.length) return "";
  const names = chains.map((chain) => SETTINGS.chains[chain].name).join(" And ");
  return `Needs ${names}, Unlocks in ${chainArrives(chains[0], zoneOfItem(item))}`;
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
  // A callback whose chain has not arrived shows a grey hammer with a padlock. Every other open piece shows the gold hammer,
  // even when its order is already on the board.
  if (callbackWaiting(item)) return "locked";
  return "gold";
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

function mainNearest(state, chain) {
  const prefer = { yarn: 1, timber: 3, bluepaint: 5, wild: 3 }[chain] ?? 3;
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

// A piece can take an order: it is open, its chains are here, and it is not built yet.
function orderable(state, item) {
  return !!(item && !item.hidden && !callbackWaiting(item) && (state.stages[item.id] ?? -1) < 3 && unlocked(state, item.id));
}

// Orders for the zone the board was opened from. The room the player came in through fills the slots first.
// Buildable callbacks from the zone's other rooms fill in after those. The slot count is unchanged.
function zoneBoardPieces(state) {
  const here = state.roomId || "living";
  const zone = Number((SETTINGS.rooms[here] || {}).zone) || 1;
  const hereItems = ((SETTINGS.rooms[here] || {}).items || []).filter((item) => orderable(state, item));
  const rest = [];
  for (const id of roomsInZone(zone)) {
    if (id === here) continue;
    for (const item of (SETTINGS.rooms[id].items || [])) {
      if (item && item.callback && orderable(state, item)) rest.push(item);
    }
  }
  return [...hereItems, ...rest];
}

function openOrderPieces(state) {
  return zoneBoardPieces(state);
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
    home: roomOfItem(item.id) || state.roomId || "living",
  };
}

function basketFor(chain) {
  return Object.keys(SETTINGS.basketChains).find((id) => (SETTINGS.basketChains[id] || []).includes(chain));
}

// Only a generator that comes with its order (Blue Paint, with Wall Paint) is handed over here. Later chains' generators
// follow their own level, so an order that asks for them just waits.
function grantBaskets(state, item) {
  const found = Array.isArray(state.foundBaskets) && state.foundBaskets.length ? state.foundBaskets : ["yarn"];
  let grew = false;
  for (const need of itemNeeds(item)) {
    const id = basketFor(need.chain);
    if (!id || found.includes(id) || SETTINGS.movingBoxes[id] !== "order" || !chainOpen(id)) continue;
    found.push(id);
    grew = true;
  }
  state.foundBaskets = found;
  if (grew) ensureBaskets(state);
  return grew;
}

// A generator that its level gifts (the Kitchen Cupboard) arrives inside a large gift box once that level has opened.
// Opening the box reveals the generator and its New! card.
function deliverLevelBoxes(state) {
  const found = Array.isArray(state.foundBaskets) && state.foundBaskets.length ? state.foundBaskets : ["yarn"];
  let grew = false;
  for (const id of Object.keys(SETTINGS.movingBoxes)) {
    if (SETTINGS.movingBoxes[id] !== "level" || found.includes(id) || !chainOpen(id)) continue;
    found.push(id);
    placeGiftBox(state, { kind: "gift", tier: GIFT_LARGE, gen: id });
    grew = true;
  }
  state.foundBaskets = found;
  if (grew) ensureBaskets(state);
  return grew;
}

// Saves from before this rule may hold a generator whose level has not opened. Take it back out; keep any the player rightly has.
function dropEarlyGenerators(state) {
  const early = (id) => SETTINGS.chains[id] && !chainOpen(id);
  if (Array.isArray(state.foundBaskets)) state.foundBaskets = state.foundBaskets.filter((id) => !early(id));
  const gone = (cell) => cell && ((cell.kind === "basket" && early(cell.chain)) || (cell.kind === "gift" && cell.gen && early(cell.gen)));
  const clear = (cells) => (Array.isArray(cells) ? cells.map((cell) => (gone(cell) ? null : cell)) : cells);
  state.board = clear(state.board);
  state.storage = clear(state.storage);
  if (Array.isArray(state.giftQueue)) state.giftQueue = state.giftQueue.filter((cell) => !gone(cell));
}

function pendingPieces(state) {
  const have = new Set((state.orders || []).filter(Boolean).map((order) => order.piece));
  return openOrderPieces(state).filter((item) => !have.has(item.id));
}

// Puts one piece's order on the board, in the first slot after the others.
function addPieceOrder(state, id) {
  const item = itemById(id);
  const at = (state.orders || []).findIndex((order) => order && order.piece === id);
  if (!item || at >= 0 || callbackWaiting(item)) return at;
  state.orders.push(roomOrder(state, item, state.orders.length));
  grantBaskets(state, item);
  return state.orders.length - 1;
}

// Orders reach the board only from a room hammer tap. This parks orders that do not belong on this zone's board
// and brings back the ones that do, entry room first, then the zone's other buildable callbacks.
function syncRoomOrders(state) {
  const here = state.roomId || "living";
  const wanted = zoneBoardPieces(state);
  const wantedIds = new Set(wanted.map((item) => item.id));
  const parked = state.parkedOrders && typeof state.parkedOrders === "object" ? state.parkedOrders : {};
  const pool = [];
  for (const order of Array.isArray(state.orders) ? state.orders : []) if (order) pool.push(order);
  for (const list of Object.values(parked)) {
    for (const order of Array.isArray(list) ? list : []) if (order) pool.push(order);
  }
  const byPiece = new Map();
  for (const order of pool) {
    if (!order.piece || byPiece.has(order.piece)) continue;
    byPiece.set(order.piece, order);
  }
  const next = [];
  for (const item of wanted) {
    const order = byPiece.get(item.id);
    if (order) next.push(order);
  }
  const newParked = {};
  for (const [piece, order] of byPiece) {
    if (wantedIds.has(piece)) continue;
    const item = itemById(piece);
    if (!item || !orderable(state, item)) continue;
    const home = order.home || roomOfItem(piece) || here;
    if (!ROOM_IDS.includes(home)) continue;
    (newParked[home] = newParked[home] || []).push(order);
  }
  state.parkedOrders = newParked;
  let grew = false;
  for (const order of next) {
    const item = itemById(order.piece);
    if (item && grantBaskets(state, item)) grew = true;
  }
  const current = Array.isArray(state.orders) ? state.orders : [];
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
  if (!big && Math.random() < SETTINGS.orders.timerChance) order.until = Date.now() + SETTINGS.orders.timerSeconds * 1000;
  if (!big && Math.random() < SETTINGS.orders.basketChance) order.basketUp = true;
  return order;
}

function onEnter(state, screen) {
  if (screen === "board") {
    safely("syncRoomOrders", () => syncRoomOrders(state));
    safely("deliverLevelBoxes", () => deliverLevelBoxes(state));
    safely("ensureBaskets", () => ensureBaskets(state));
    safely("offerTreat", () => offerTreat(state));
  }
}

function offerTreat(state) {
  if (state.skipTreat) return;
  if (state.treatDay === dayKey()) return;
  if (state.modal && state.modal.type === "treat") return;
  if ((state.queue || []).some((modal) => modal.type === "treat")) return;
  enqueue(state, { type: "treat" });
}

// The zone the player is in now. Its floorplan page and display name come from settings.
export function currentZone(state) {
  return SETTINGS.zones[state.zone] || SETTINGS.zones[1];
}

// The screen the player came from, for the Back buttons. Session only, never saved.
let navPrev = "";
export function backTarget(state) {
  if (navPrev && navPrev !== state.screen && SCREENS.includes(navPrev) && navPrev !== "settings") return navPrev;
  return state.screen === "board" ? "room" : currentZone(state).floorplan || "house";
}

function go(state, screen, effects, back = false) {
  if (!SCREENS.includes(screen)) return fail();
  const from = state.screen;
  // Going back forgets the trail, so Back never bounces between two screens. Settings is not a place to go back to.
  if (back || screen === "settings" || state.screen === "settings") navPrev = "";
  else if (screen !== state.screen) navPrev = state.screen;
  if (state.screen === "home" && screen !== "home") state.skipTreat = false;
  // The town map's Back button returns to the screen it was opened from.
  if (screen === "town" && from !== "town") {
    state.townFrom = from;
    state.townVisit = (Number(state.townVisit) || 0) + 1;
  }
  // Leaving the map drops a reveal that has not finished. A card stays with the screen it was on.
  if (from === "town" && screen !== "town" && state.mapCue && state.mapCue.type === "reveal") state.mapCue = null;
  if (screen !== floorplanScreen(state.zone)) state.arrival = null;
  state.modal = null;
  state.photo = null;
  state.wave = [];
  state.repairId = null;
  state.armed = null;
  state.screen = screen;
  rememberFloorplan(state, screen);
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
  const cells = state.board;
  const item = cells[index];
  if (!item || item.cobweb || item.chain === "wild" || item.tier < 2) {
    effects.push({ toast: "Too small to split." });
    return fail();
  }
  if ((state.boosts.split || 0) < 1) return fail();
  const cols = SETTINGS.board.cols;
  const spot = nearestOpen(cells, cols, state.boxes, index % cols);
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
  if (!SETTINGS.chains[chain]) return fail();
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

// There is one board, so every board action works on the main board.
function cellsOf(state) {
  return state.board;
}

function drop(state, arg, effects) {
  const which = "main";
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
    if (result.kind === "basket") noteGen(state, result.chain, result.level || 1, effects);
    else if (result.chain && !result.kind) noteDiscovery(state, result.chain, result.tier, effects);
    const bonus = maybeBubble(state, result, cells, SETTINGS.board.cols);
    if (bonus >= 0) {
      const copy = cells[bonus];
      if (copy && copy.chain) noteDiscovery(state, copy.chain, copy.tier, effects);
      // The bonus copy pops out of the merge with a fly-in and the lucky chime.
      effects.push({ spawn: bonus, spawnFrom: arg.to.index, sound: "lucky" });
    }
    noteLevels(state, bumpXp(state, SETTINGS.level.merge));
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
  if (item.kind === "gift") return giftTierOf(item.tier) === GIFT_LARGE ? "Large Gift Box" : "Gift Box";
  if (item.chain === "wild") return "Wild Item";
  return chainName(item.chain, item.tier);
}

// The last generator of a chain, counting the board and storage, cannot be recycled unless its chain is unlocked in settings.
function lastGenerator(state, item, which = "main") {
  // A gifted generator's box cannot be recycled: it holds the level's generator.
  if (item.kind === "gift" && item.gen) return true;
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

function ordersOf(state) {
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
  // The counters hold these figures and tick up as the photo slides away, so nothing flies to them.
  effects.push({ tally: { paws: money(state.paws), coins: money(state.coins), level: state.level || 1, xp: state.xp || 0 } });
  addPaws(state, order.paws);
  addCoins(state, order.coins);
  if (order.basketUp) raiseBasket(state);
  if (which === "main") noteLevels(state, bumpXp(state, SETTINGS.level.order));
  state.excitedUntil[order.who] = Date.now() + 1700;
  effects.push({
    sound: "order",
    vibrate: 12,
    fanfare: order.who,
    line: cheerLine(),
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
  return state.board;
}

function playSize() {
  return { cols: SETTINGS.board.cols, rows: SETTINGS.board.rows };
}

// A Toolbox, Sewing Tin or present waits for a second tap before it opens.
function opensOnTap(cell) {
  return !!cell && !cell.cobweb && (cell.kind === "gift" || !!openableOf(cell));
}

function tapCell(state, index, effects) {
  const cells = playCells(state);
  const cell = cells && cells[index];
  // A tap on any other square clears the Tap To Open tag.
  if (state.openPick != null && state.openPick !== index && !opensOnTap(cell)) state.openPick = null;
  if (!cell) return fail();
  if (cell.kind === "basket") return dropFromBasket(state, index, effects);
  if (cell.kind === "sock" && cell.tier >= 2) {
    addCoins(state, SETTINGS.sockCoins);
    cells[index] = null;
    effects.push({ sound: "coin", toast: `+${SETTINGS.sockCoins} Coins` });
    return ok();
  }
  // v43: old bubble cells are normal pieces from load; if one slips through, free it on the spot.
  if (cell.kind === "bubble") {
    cells[index] = cell.chain ? { chain: cell.chain, tier: cell.tier || 1 } : null;
    return ok();
  }
  if (opensOnTap(cell)) {
    // First tap selects it (the Tap To Open tag); a second tap on the same square opens it.
    if (state.openPick !== index) {
      state.openPick = index;
      effects.push({ sound: "tap", selectOpen: index });
      return ok();
    }
    state.openPick = null;
  }
  if (cell.kind === "gift") return openGiftCell(state, index, effects);
  if (openableOf(cell)) return openSpill(state, index, effects);
  return fail();
}

// A Toolbox or Sewing Tin opens and spills its pieces into the free squares nearest to it. Its own square is left empty.
function openSpill(state, index, effects) {
  const cells = playCells(state);
  const row = openableOf(cells[index]);
  if (!row) return fail();
  const cols = playSize(state).cols;
  const look = cells.slice();
  look[index] = { kind: "hold" };
  for (const box of state.boxes || []) look[box] = look[box] || { kind: "hold" };
  const spots = [];
  for (let i = 0; i < row.spill.length; i += 1) {
    const spot = nearestEmpty(look, cols, index);
    if (spot < 0) break;
    spots.push(spot);
    look[spot] = { kind: "hold" };
  }
  if (spots.length < row.spill.length) {
    effects.push({ toast: `Make Room: It Needs ${row.spill.length} Free Squares`, full: true, sound: "nope" });
    return fail();
  }
  effects.push({ openBurst: { index, chain: cells[index].chain, tier: cells[index].tier } });
  cells[index] = null;
  row.spill.forEach(([chain, tier], n) => {
    const spot = spots[n];
    const piece = { chain, tier: Math.min(tier, chainMax(chain)) };
    cells[spot] = piece;
    noteDiscovery(state, piece.chain, piece.tier, effects);
    effects.push({ spawn: spot, spawnFrom: index, spawnDelay: 90 + n * 70 });
  });
  effects.push({ sound: "win", vibrate: 12 });
  return ok();
}

// Find chains that an open order on the board still needs.
function neededFinds(state) {
  const need = new Set();
  for (const order of state.orders || []) {
    for (const ask of (order && order.items) || []) if (!ask.got && SETTINGS.chains[ask.chain] && SETTINGS.chains[ask.chain].kind === "find") need.add(ask.chain);
  }
  return need;
}

// From Zone 1 Level 4 the Wood Crate sometimes drops a Potted Tomato, until the player has a Seed Tray.
function seedDrop(state, chain) {
  const rule = SETTINGS.seedDrop;
  if (!rule || chain !== rule.from || !chainOpen(rule.chain)) return null;
  const hold = [...(state.board || []), ...(state.storage || [])];
  if (hold.some((cell) => cell && cell.kind === "basket" && cell.chain === rule.chain)) return null;
  return Math.random() < rule.chance ? { chain: rule.chain, tier: rule.tier } : null;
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
  // Soft pity: a find an open order needs, unseen for a while, gets better odds from this generator.
  const find = findFor(basket.chain, basket.level);
  const taps = state.findTaps || (state.findTaps = {});
  const due = find && neededFinds(state).has(find.chain) && (taps[find.chain] || 0) >= SETTINGS.drops.pity.taps;
  cells[spot] = seedDrop(state, basket.chain) || rollDrop(basket.chain, basket.level, due ? SETTINGS.drops.pity.boost : 1);
  const made = cells[spot];
  if (find) taps[find.chain] = made.chain === find.chain ? 0 : (taps[find.chain] || 0) + 1;
  if (made.chain) noteDiscovery(state, made.chain, made.tier, effects);
  state.pop = { which: "main", index: spot, until: Date.now() + 400, tier: made.tier || 1 };
  effects.push({ sound: "pop", spawn: spot, spawnFrom: index });
  return ok();
}

// A gift box opens on its square. A gifted generator's box leaves the generator there (its New! card comes from the
// generator record). Any other box pays its currency and spills its pieces: the first takes the box's own square,
// the rest the nearest free squares. Like a Toolbox, a box that has no room for its pieces stays shut and asks for room.
function openGiftCell(state, index, effects) {
  const cells = playCells(state);
  const box = cells[index];
  if (!box || box.kind !== "gift") return fail();
  if (box.gen && SETTINGS.chains[box.gen]) {
    cells[index] = { kind: "basket", chain: box.gen, level: 1 };
    state.pop = { which: "main", index, until: Date.now() + 450, tier: 1 };
    effects.push({ sound: "win", present: true, index, which: "main" });
    noteGen(state, box.gen, 1, effects);
    return ok();
  }
  const tier = giftTierOf(box.tier);
  const items = giftItems(state, tier);
  const cols = playSize(state).cols;
  const look = cells.slice();
  look[index] = null;
  for (const spot of state.boxes || []) look[spot] = look[spot] || { kind: "hold" };
  const spots = [];
  for (let i = 0; i < items.length; i += 1) {
    const spot = i === 0 ? index : nearestEmpty(look, cols, index);
    if (spot < 0) break;
    spots.push(spot);
    look[spot] = { kind: "hold" };
  }
  if (spots.length < items.length) {
    effects.push({ toast: `Make Room: It Needs ${items.length} Free Squares`, full: true, sound: "nope" });
    return fail();
  }
  const prize = giftCurrency(tier);
  cells[index] = null;
  if (prize.paws) addPaws(state, prize.paws);
  if (prize.coins) addCoins(state, prize.coins);
  const toast = [prize.paws ? `+${prize.paws} Paws` : "", prize.coins ? `+${prize.coins} Coins` : ""].filter(Boolean).join("  ");
  effects.push({ sound: "win", toast, present: true, index, which: "main" });
  items.forEach((item, n) => {
    const spot = spots[n];
    cells[spot] = { chain: item.chain, tier: item.tier };
    // The New! card shows only for a piece the player has not found yet; currency alone never shows one.
    noteDiscovery(state, item.chain, item.tier, effects);
    if (spot === index) state.pop = { which: "main", index, until: Date.now() + 450, tier: item.tier };
    else effects.push({ spawn: spot, spawnFrom: index, spawnDelay: 120 + n * 70 });
  });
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
  const zoneId = zoneOfItem(item);
  const starsBefore = zoneStarCount(state, zoneId);
  state.stages[id] = 3;
  state.repairId = id;
  state.reactUntil = Date.now() + 900;
  effects.push({ sound: "perfect", built: id, vibrate: [10, 40, 16] });

  // This build replaces any handoff still waiting from an earlier piece.
  state.afterPhoto = null;
  finishRoom(state, roomOfItem(id));
  const starsAfter = zoneStarCount(state, zoneId);
  // A piece that raises the star count (after the zone is already complete) celebrates on the floorplan.
  // The zone-finish card owns the first star, so it is not replaced here.
  if (item.callback && starsAfter > starsBefore && !(state.afterPhoto && state.afterPhoto.type === "zone")) {
    state.afterPhoto = { type: "stars", zoneId, from: starsBefore, stars: starsAfter };
  }

  // No pop-up: the game heads back to the room for the photo. Anything already showing waits its turn.
  if (state.modal && state.modal.type !== "piece-order") state.queue.unshift(state.modal);
  state.modal = null;
  state.photoNext = id;
  effects.push({ built: id });
}

// The next room in this zone only. A later zone's room with the next level number stays locked.
function nextRoomInZone(room) {
  const zone = Number(room.zone) || 1;
  const level = (Number(room.level) || 1) + 1;
  const id = ROOM_IDS.find((key) => {
    const row = SETTINGS.rooms[key];
    return row && (Number(row.zone) || 1) === zone && Number(row.level) === level;
  });
  return id ? { id, room: SETTINGS.rooms[id] } : null;
}

// Fog stages follow the room order. One stage per room open, stopping at the first room still locked.
function fogStageNow(state) {
  const order = ["living", "kitchen", "bedroom", "garden"];
  let stage = 0;
  for (const id of order) {
    if (id !== "living" && !(state.unlockedRooms || []).includes(id)) break;
    stage += 1;
  }
  return Math.max(1, Math.min(order.length, stage || 1));
}

// A room is finished once its required pieces are built. That opens the next room in the same zone.
// The room-clear gift is added here and counted up with the photo. There is no pop-up.
// The zone's last room also grants SETTINGS.zoneReward once and hands off to the map star card.
function finishRoom(state, roomId) {
  const room = SETTINGS.rooms[roomId];
  if (!room || (state.finishedRooms || []).includes(roomId)) return null;
  // Every piece that can be built with what the game has opened so far must be built first.
  // Only callbacks still waiting on a chain from a later level or zone may be left.
  if (roomItems(roomId).some((item) => !item.hidden && !callbackWaiting(item) && (state.stages[item.id] ?? 0) < 3)) return null;
  state.finishedRooms = [...(state.finishedRooms || []), roomId];
  if (roomId === "living") state.finished = true;
  const gift = SETTINGS.roomClear;
  addPaws(state, gift.paws);
  addCoins(state, gift.coins);
  const zoneId = Number(room.zone) || 1;
  const next = nextRoomInZone(room);
  if (next) {
    const fromStage = fogStageNow(state);
    if (!state.zoneReached || typeof state.zoneReached !== "object") state.zoneReached = {};
    state.zoneReached[zoneId] = Math.max(Number(state.zoneReached[zoneId]) || 1, Number(next.room.level) || 1);
    if (!state.unlockedRooms.includes(next.id)) state.unlockedRooms.push(next.id);
    setReached(state);
    state.afterPhoto = {
      type: "room",
      zoneId,
      roomId: next.id,
      prevRoomId: roomId,
      fromStage,
      toStage: Math.min(4, fromStage + 1),
    };
    return null;
  }
  grantReward(state, SETTINGS.zoneReward);
  const book = starBook(state);
  const key = String(zoneId);
  if (!Object.prototype.hasOwnProperty.call(book, key)) book[key] = 0;
  state.afterPhoto = { type: "zone", zoneId };
  return null;
}

// Moving to another open room from the Floorplan. Its own orders come back to the board; the others wait.
function enterRoom(state, id, effects) {
  if (!ROOM_IDS.includes(id) || !(state.unlockedRooms || []).includes(id)) return fail();
  if (state.freshRoom === id) state.freshRoom = "";
  state.arrival = null;
  state.roomId = id;
  ROOM.id = id;
  const room = SETTINGS.rooms[id];
  if (room) state.zone = Number(room.zone) || 1;
  syncRoomOrders(state);
  return go(state, "room", effects);
}

function openPiece(state, id, effects) {
  const item = itemById(id);
  if (!item || !unlocked(state, id) || (state.stages[id] ?? 0) >= 3) return fail();
  // A callback whose chain has not arrived: show what it needs, and send no order.
  if (callbackWaiting(item)) {
    state.modal = { type: "piece-locked", itemId: id };
    effects.push({ sound: "tap" });
    return ok();
  }
  // This piece's order is already on the board: go to the board and point that order out.
  const onBoard = (state.orders || []).findIndex((order) => order && order.piece === id);
  if (onBoard >= 0) {
    go(state, "board", effects);
    syncRoomOrders(state);
    const slot = (state.orders || []).findIndex((order) => order && order.piece === id);
    effects.push({ sound: "tap", highlightOrder: slot >= 0 ? slot : onBoard });
    return ok();
  }
  return boardWithNewOrders(state, id, effects);
}

// Off to the board, sending every newly opened piece's order in turn (the tapped piece first, if there is one).
// A hammer tap and the room's Back To Board button both come this way, so they add the same orders.
function boardWithNewOrders(state, first, effects) {
  go(state, "board", effects);
  syncRoomOrders(state);
  const pending = pendingPieces(state).map((row) => row.id);
  if (!pending.length) return ok();
  const line = pending.includes(first) ? [first, ...pending.filter((other) => other !== first)] : pending;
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

// TEMPORARY test tools. Remove before release.
function skipTestPopups(state) {
  state.modal = null;
  state.queue = [];
  state.photo = null;
  state.photoNext = "";
  state.wave = [];
}

function nextZoneTarget(state, zoneId, wantCallback, waiting) {
  const rooms = roomsInZone(zoneId).slice().sort((a, b) => (Number(SETTINGS.rooms[a].level) || 1) - (Number(SETTINGS.rooms[b].level) || 1));
  for (const roomId of rooms) {
    for (const item of SETTINGS.rooms[roomId].items || []) {
      if (!item || item.hidden) continue;
      if (!!item.callback !== !!wantCallback) continue;
      if ((state.stages[item.id] ?? 0) >= 3) continue;
      if (!unlocked(state, item.id)) continue;
      if (wantCallback && !!callbackWaiting(item) !== !!waiting) continue;
      return item;
    }
  }
  return null;
}

// Builds one piece the way play does: open its room, place the order, hand the pieces in, then the real build and room finish.
// Generators, chain levels, room gifts, XP and level-ups still run.
// keepPhoto leaves the Polaroid and the room or zone handoff in place. Otherwise photos and pop-ups are cleared.
function playPieceForTest(state, item, keepPhoto = false, effects = null) {
  const bag = effects || [];
  const roomId = roomOfItem(item.id);
  if (roomId && (state.unlockedRooms || []).includes(roomId)) apply(state, `room:${roomId}`, null, bag);
  sweepGens(state, bag);
  if (!callbackWaiting(item)) {
    const onBoard = (state.orders || []).some((order) => order && order.piece === item.id);
    if (!onBoard) {
      apply(state, `open:${item.id}`, null, bag);
      sweepGens(state, bag);
      apply(state, "piece-order-go", null, bag);
      sweepGens(state, bag);
    }
    for (const need of itemNeeds(item)) {
      const spot = state.board.findIndex((cell) => !cell);
      const orderIndex = (state.orders || []).findIndex((order) => order && order.piece === item.id);
      if (spot < 0 || orderIndex < 0) break;
      state.board[spot] = { chain: need.chain, tier: need.tier };
      apply(state, "drop", { from: { area: "cell", index: spot }, to: { area: "order", index: orderIndex } }, bag);
      sweepGens(state, bag);
    }
  } else {
    buildPiece(state, item.id, bag);
    sweepGens(state, bag);
  }
  if (!keepPhoto) {
    skipTestPopups(state);
    return;
  }
  const photoNext = state.photoNext;
  const afterPhoto = state.afterPhoto;
  const queue = Array.isArray(state.queue) ? state.queue.slice() : [];
  skipTestPopups(state);
  state.photoNext = photoNext || "";
  state.afterPhoto = afterPhoto || null;
  state.queue = queue;
}

function testFinishZone(state, effects) {
  clearCinematic(state);
  for (let guard = 0; guard < 80; guard += 1) {
    const item = nextZoneTarget(state, 1, false, false);
    if (!item) break;
    playPieceForTest(state, item);
  }
  skipTestPopups(state);
  const next = state.afterPhoto;
  state.afterPhoto = null;
  const roomId = ROOM_IDS.includes(state.roomId) ? state.roomId : "living";
  state.roomId = roomId;
  ROOM.id = roomId;
  state.screen = "room";
  state.modal = null;
  state.queue = [];
  if (next && next.type === "zone") {
    state.pace = { step: "hold", at: Date.now(), next: { type: "zone", zoneId: Number(next.zoneId) || 1 } };
  }
  if (effects) effects.push({ sound: "none" });
}

function testNextCallback(state, effects) {
  clearCinematic(state);
  const open = nextZoneTarget(state, 1, true, false);
  if (open) {
    playPieceForTest(state, open, true, effects);
    return;
  }
  // The Reading Hammock waits on Zone 2. Build it with the real build so the third star can be checked.
  const waiting = nextZoneTarget(state, 1, true, true);
  if (!waiting) return;
  playPieceForTest(state, waiting, true, effects);
}

// Next unbuilt piece in the last-viewed floorplan's zone. Ordinary pieces first, then the rest, in room order.
function nextBuildTarget(state, zoneId) {
  return nextZoneTarget(state, zoneId, false, false)
    || nextZoneTarget(state, zoneId, true, false)
    || nextZoneTarget(state, zoneId, true, true);
}

function testBuildNext(state, effects) {
  clearCinematic(state);
  const zoneId = SETTINGS.zones[state.viewedZone] ? Number(state.viewedZone) : (Number(state.zone) || 1);
  const item = nextBuildTarget(state, zoneId);
  if (!item) {
    effects.push({ toast: "Nothing left to build" });
    return;
  }
  playPieceForTest(state, item, true, effects);
}

function apply(state, action, arg, effects) {
  if (lockedOut(state, action)) return quiet();
  // Any other action (another tap, a drop, a screen change) clears the Tap To Open tag.
  if (state.openPick != null && !action.startsWith("cell-tap:")) state.openPick = null;
  // Starting a drag, or a tap outside the board, clears the Tap To Open tag.
  if (action === "clear-open") {
    if (state.openPick == null) return fail();
    state.openPick = null;
    return ok();
  }
  if (action === "play") return go(state, "room", effects);

  if (action === "piece-order-go") {
    const modal = state.modal;
    if (!modal || modal.type !== "piece-order") return fail();
    state.modal = null;
    if (callbackWaiting(itemById(modal.itemId))) return fail();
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
    const roomId = roomOfItem(id);
    if (roomId) {
      state.roomId = roomId;
      ROOM.id = roomId;
      const room = SETTINGS.rooms[roomId];
      if (room) state.zone = Number(room.zone) || 1;
    }
    go(state, "room", effects);
    const side = Math.random() < 0.5 ? -1 : 1;
    state.photo = { id, at: Date.now(), tilt: Number((side * (2 + Math.random() * 4)).toFixed(1)) };
    effects.push({ sound: "photo" });
    return ok();
  }

  if (action === "photo-skip") {
    // A tap jumps straight to the photo sliding off.
    if (!state.photo) return fail();
    const gone = Date.now() - state.photo.at;
    if (gone < PHOTO_SLIDE_MS) state.photo = { ...state.photo, at: Date.now() - PHOTO_SLIDE_MS, skipAt: Date.now(), skipFrom: gone };
    return ok();
  }

  if (action === "photo-done") {
    if (!state.photo) return fail();
    state.photo = null;
    const next = state.afterPhoto;
    state.afterPhoto = null;
    effects.push({ sound: "none" });
    if (next && (next.type === "room" || next.type === "zone" || next.type === "stars")) {
      // Stay on the room. The hold, fade and settle run from here.
      state.pace = { step: "hold", at: Date.now(), next };
      return ok();
    }
    flush(state);
    return ok();
  }

  if (action === "pace-step") return stepPace(state, effects);
  if (action === "pace-finish") return finishPace(state, effects);

  if (action === "show-zone-card") {
    const cue = state.mapCue;
    if (!cue || cue.type !== "zone") return fail();
    const zoneId = Number(cue.zoneId) || Number(state.zone) || 1;
    if (state.screen !== "town") go(state, "town", effects);
    openZoneCard(state, zoneId);
    return ok();
  }

  if (action === "pill-done") {
    const cue = state.mapCue;
    if (!cue || cue.type !== "pill") return fail();
    state.mapCue = { type: "reveal-check", afterCard: true };
    return ok();
  }

  if (action === "arrival-done") {
    const arrival = state.arrival;
    if (!arrival) return fail();
    if ((state.unlockedRooms || []).includes(arrival.roomId)) {
      state.roomId = arrival.roomId;
      ROOM.id = arrival.roomId;
      state.zone = Number(arrival.zoneId) || state.zone || 1;
    }
    state.arrival = null;
    if (!state.modal) flush(state);
    return ok();
  }

  if (action === "stars-shown") {
    const zoneId = Number(arg && arg.zone) || 0;
    if (!SETTINGS.zones[zoneId]) return fail();
    starBook(state)[String(zoneId)] = zoneStarCount(state, zoneId);
    if (state.mapCue && state.mapCue.type === "stars" && Number(state.mapCue.zoneId) === zoneId) state.mapCue = null;
    if (state.afterStars === "soon") {
      state.afterStars = "";
      state.modal = { type: "coming-soon" };
    }
    return ok();
  }

  if (action === "reveal-done") {
    const cue = state.mapCue;
    if (!cue || cue.type !== "reveal") return fail();
    const id = Number(cue.regionId);
    if (!state.regionRevealed || typeof state.regionRevealed !== "object" || Array.isArray(state.regionRevealed)) {
      state.regionRevealed = { 1: true };
    }
    state.regionRevealed[id] = true;
    state.regionRevealed[1] = true;
    state.mapCue = { type: "reveal-check" };
    return ok();
  }

  if (action === "flush-queue") {
    if (state.modal || state.mapCue) return fail();
    flush(state);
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
  } else if (action === "floorplan") {
    if (!SETTINGS.zones[state.zone]) state.zone = 1;
    state.viewedZone = Number(state.zone) || 1;
    result = go(state, currentZone(state).floorplan || "house", effects);
  } else if (action.startsWith("zone:")) {
    const id = Number(action.slice(5));
    if (!SETTINGS.zones[id]) result = fail();
    else {
      state.zone = id;
      state.viewedZone = id;
      result = go(state, SETTINGS.zones[id].floorplan || "house", effects);
    }
  }
  else if (action === "town-back") result = go(state, state.townFrom && state.townFrom !== "town" ? state.townFrom : "board", effects, true);
  else if (action === "nav-back") result = go(state, backTarget(state), effects, true);
  else if (action === "go:board" && state.screen === "room") result = boardWithNewOrders(state, "", effects);
  else if (action.startsWith("go:")) result = go(state, action.slice(3), effects);
  else if (action.startsWith("open:")) result = openPiece(state, action.slice(5), effects);
  else if (action.startsWith("locked:")) {
    state.modal = { type: "info", title: "Locked", text: lockText(action.slice(7)) };
    result = ok();
  } else if (action.startsWith("room:")) result = enterRoom(state, action.slice(5), effects);
  else if (action.startsWith("soon:")) {
    const order = ROOM_IDS.map((id) => SETTINGS.rooms[id].name);
    const name = action.slice(5);
    const prev = order[Math.max(0, order.indexOf(name) - 1)] || "Living Room";
    state.modal = { type: "info", title: name, label: "Close", text: `The ${name} Unlocks When The ${prev} Is Finished` };
    result = ok();
  } else if (action.startsWith("basket:")) result = tapBasket(state, action.slice(7), effects);
  else if (action.startsWith("apply-style:")) {
    const bits = action.split(":");
    result = applyOwnedStyle(state, bits[1], bits.slice(2).join(":"), effects);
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
    const order = (state.orders || [])[index];
    if (!order) return fail();
    state.modal = { type: "order", index, which: "main" };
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
    if (state.modal && state.modal.type === "zone-card") {
      const zoneId = Number(state.modal.zoneId) || 1;
      const kind = state.modal.kind;
      starBook(state)[String(zoneId)] = zoneStarCount(state, zoneId);
      state.modal = null;
      // The zone-finish card closes onto the map: the star pill, then the region reveal if one is owed.
      // A later star stays on the floorplan and does not open the map.
      if (kind !== "upgrade" && state.screen === "town") {
        state.pillAt = { zoneId, at: Date.now() };
        state.mapCue = { type: "pill", zoneId, at: Date.now() };
      } else flush(state);
      result = ok();
    } else {
    const ask = state.modal && state.modal.type === "recycle" ? state.modal : null;
    // Cancelling a recycle puts the item back where it came from.
    if (ask && ask.from.area === "cell") {
      const held = state.board[ask.from.index];
      if (held && !held.kind) state.pop = { which: "main", index: ask.from.index, until: Date.now() + 450, tier: held.tier };
    }
    state.modal = null;
    flush(state);
    result = ok();
    }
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
  }
  else if (action === "toggle:sound") {
    state.sound = !state.sound;
    result = ok();
  } else if (action === "toggle:music") {
    state.music = !state.music;
    effects.push({ music: true });
    result = ok();
  } else if (action === "test-finish-zone") {
    // TEMPORARY. Remove before release.
    testFinishZone(state, effects);
    result = ok();
  } else if (action === "test-build-next") {
    // TEMPORARY. Remove before release.
    testBuildNext(state, effects);
    result = ok();
  } else if (action === "test-next-callback") {
    // TEMPORARY. Remove before release.
    testNextCallback(state, effects);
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

// If an action throws part-way, the screen change or pop-up it was for still happens.
function recover(state, action, effects) {
  state.photo = null;
  if (action.startsWith("go:") && SCREENS.includes(action.slice(3))) {
    state.modal = null;
    state.screen = action.slice(3);
    effects.push({ sound: "tap" });
    return ok();
  }
  if (action.startsWith("open:") && itemById(action.slice(5)) && !callbackWaiting(itemById(action.slice(5)))) {
    state.screen = "board";
    state.modal = { type: "piece-order", itemId: action.slice(5) };
    return ok();
  }
  return fail();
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
    let res;
    try {
      res = apply(state, action, arg, effects);
    } catch (error) {
      console.error("[ink] " + action, error);
      res = recover(state, action, effects);
    }
    if (res.reset) {
      state = freshState();
      persist();
      return { ok: true, blocked: false, effects, reset: true };
    }
    scrub(state);
    const met = sweepGens(state, effects);
    if (res.ok || state.modal || met) persist();
    return { ...res, effects };
  }

  // Cards for generators that arrive between actions (the tick can hand one over); main.js shows them.
  let late = [];
  function takeEffects() {
    const out = late;
    late = [];
    return out;
  }

  function tick(now = Date.now()) {
    const caught = catchUp(state, now, state.screen === "board");
    let changed = expireTimed(state, now);
    if (state.photo && now - Number(state.photo.at || 0) > PHOTO_MS + 1500) {
      state.photo = null;
      flush(state);
      changed = true;
    }
    if (state.screen === "board") {
      if (syncRoomOrders(state)) changed = true;
      if (sweepGens(state, late)) changed = true;
    }
    if (changed || caught) persist();
    return changed || caught;
  }

  function debugBuildAll() {
    state.screen = "room";
    state.modal = null;
    state.queue = [];
    for (const item of roomItems()) {
      if (!callbackWaiting(item)) buildPiece(state, item.id, []);
    }
    state.modal = null;
    syncRoomOrders(state);
    persist();
  }

  return {
    perform,
    tick,
    takeEffects,
    persist,
    debugBuildAll,
    get state() { return state; },
  };
}

export { chainName, fmt };
