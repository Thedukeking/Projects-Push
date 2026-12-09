import {
  SETTINGS, STAGE_NAMES, baseCount, chainMax, chainName, fmt, itemById, roomItems, yesterday, ymd,
} from "./settings.js";

const KEY = "inkandmuffin.merge.v2";

const STEPS = [
  { id: "floor-tap", screen: "room", say: "Tap the Floorboards.", hl: "disc-floorboards", expect: "open:floorboards" },
  { id: "need", screen: "room", say: `You need ${fmt(SETTINGS.tutorial.firstOrderHammers)} hammers. Let's earn some.`, hl: "tutor-next", btn: "Go To Board", expect: "go:board" },
  { id: "basket1", screen: "board", say: "Tap the Yarn Basket.", hl: "basket-yarn", expect: "basket:yarn" },
  { id: "basket2", screen: "board", say: "Tap again.", hl: "basket-yarn", expect: "basket:yarn" },
  { id: "merge", screen: "board", say: "Drag one onto the other to merge.", hl: "pair-yarn-1", expect: "merge:yarn" },
  { id: "deliver", screen: "board", say: "Ink wants a Yarn Ball. Drag it to Ink.", hl: "order-0", expect: "deliver:0" },
  { id: "enough", screen: "board", say: "You have enough hammers.", hl: "tutor-next", btn: "Go To Room", expect: "go:room" },
  { id: "floor2", screen: "room", say: "Tap the Floorboards.", hl: "disc-floorboards", expect: "open:floorboards" },
  { id: "fix-ask", screen: "room", say: "Tap Fix It.", hl: "repair-go", expect: "ask-repair" },
  { id: "fix-yes", screen: "room", say: "Tap Yes.", hl: "spend-yes", expect: "spend-yes" },
  { id: "aim", screen: "room", say: "The aim is to make every item in the Living Room Perfect.", hl: "tutor-next", btn: "Next", expect: "tutor-next" },
  { id: "sofa-grant", screen: "room", say: "Let's get you started. I've given you everything you need for the Sofa.", hl: "tutor-next", btn: "To The Sofa", expect: "tutor-next" },
  { id: "sofa-open", screen: "room", say: "Tap the Sofa.", hl: "disc-sofa", expect: "open:sofa" },
  { id: "sofa1-ask", screen: "room", say: "Make it Fixed.", hl: "repair-go", expect: "ask-repair" },
  { id: "sofa1-yes", screen: "room", say: "Tap Yes. Watch Ink and Muffin.", hl: "spend-yes", expect: "spend-yes" },
  { id: "sofa2-open", screen: "room", say: "Tap the Sofa again.", hl: "disc-sofa", expect: "open:sofa" },
  { id: "sofa2-ask", screen: "room", say: "Now make it Cosy.", hl: "repair-go", expect: "ask-repair" },
  { id: "sofa2-yes", screen: "room", say: "Tap Yes.", hl: "spend-yes", expect: "spend-yes" },
  { id: "sofa3-open", screen: "room", say: "Tap the Sofa once more.", hl: "disc-sofa", expect: "open:sofa" },
  { id: "sofa3-ask", screen: "room", say: "And now Perfect.", hl: "repair-go", expect: "ask-repair" },
  { id: "sofa3-yes", screen: "room", say: "Tap Yes.", hl: "spend-yes", expect: "spend-yes" },
  { id: "recycle-go", screen: "room", say: "One more thing on the board.", hl: "tutor-next", btn: "Go To Board", expect: "go:board" },
  { id: "recycle", screen: "board", say: "Drag a spare piece onto Recycle. It just clears a space.", hl: "recycle", expect: "recycle" },
  { id: "store", screen: "board", say: "Drag a piece onto Storage to keep it safe.", hl: "storage", expect: "store" },
  { id: "cobweb", screen: "board", say: "Drop a matching piece on the cobweb to clear it.", hl: "web", expect: "web" },
  { id: "go-home", screen: "board", say: "Let's go Home.", hl: "tutor-next", btn: "Home", expect: "go:home" },
  { id: "jar", screen: "home", say: "Paws gather in the Paw Jar. Tap the jar to pour them in.", hl: "paw-jar", expect: "pour" },
  { id: "free", screen: "home", say: "You are ready. The Living Room is yours to finish.", hl: "tutor-next", btn: "Let's Go", expect: "tutorial-done" },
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

function starterBoard() {
  const board = Array(SETTINGS.board.cols * SETTINGS.board.rows).fill(null);
  for (const web of SETTINGS.board.webs) {
    board[web.index] = { chain: web.chain, tier: web.tier, cobweb: true };
  }
  return board;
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
    v: 2,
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
    discovered: { yarn: 0, sticks: 0, paint: 0, xmas: 0 },
    stages: blankStages(),
    styles: { sofa: 0, rug: 0, petbed: 0 },
    styleNew: false,
    board: starterBoard(),
    boxes: SETTINGS.board.boxes.slice(),
    storage: Array(SETTINGS.storageSlots).fill(null),
    orders: [tutorialYarnOrder(), null],
    daily: freshDaily(),
    seen: { room: false, board: false, house: false, dailyDay: "", paint: false, finish: false },
    told: {},
    tutorial: { step: 0, done: false },
    shopTut: 0,
    introDone: false,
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
    shopTab: "boosts",
    armed: null,
    excitedUntil: { ink: 0, muffin: 0 },
    pop: null,
    reactUntil: 0,
  };
}

function sanitize(raw) {
  const base = freshState();
  if (!raw || raw.v !== 2 || !raw.stages) return base;
  const state = { ...base, ...raw };
  state.stages = { ...base.stages, ...raw.stages };
  state.styles = { ...base.styles, ...raw.styles };
  state.boosts = { ...base.boosts, ...raw.boosts };
  state.discovered = { ...base.discovered, ...raw.discovered };
  state.seen = { ...base.seen, ...raw.seen };
  state.told = raw.told || {};
  state.excitedUntil = raw.excitedUntil || { ink: 0, muffin: 0 };
  state.boxes = Array.isArray(raw.boxes) ? raw.boxes.slice() : base.boxes.slice();
  state.cast = validCast(raw.cast) ? raw.cast.map((spot) => ({ id: spot.id, mirror: !!spot.mirror })) : base.cast.map((spot) => ({ ...spot }));
  state.pending = null;
  state.owned = Array.isArray(raw.owned) ? raw.owned : [];
  state.queue = Array.isArray(raw.queue) ? raw.queue : [];
  const cells = SETTINGS.board.cols * SETTINGS.board.rows;
  state.board = Array.isArray(raw.board) && raw.board.length === cells ? raw.board : base.board;
  state.storage = Array.isArray(raw.storage) && raw.storage.length === SETTINGS.storageSlots ? raw.storage : base.storage;
  state.orders = Array.isArray(raw.orders) ? [raw.orders[0] || null, raw.orders[1] || null] : base.orders;
  state.daily = raw.daily && raw.daily.week ? { ...freshDaily(), ...raw.daily } : freshDaily();
  state.tutorial = { ...base.tutorial, ...(raw.tutorial || {}) };
  if (!state.introDone && state.screen !== "intro") {
    state.screen = "home";
  } else if (state.introDone && !state.tutorial.done) {
    const step = STEPS[state.tutorial.step] || STEPS[0];
    state.tutorial.step = Math.min(state.tutorial.step, STEPS.length - 1);
    state.screen = step.screen;
    if (step.expect === "ask-repair" || step.expect === "spend-yes") {
      const id = step.id.startsWith("sofa") ? "sofa" : "floorboards";
      state.repairId = id;
      const item = itemById(id);
      const stage = state.stages[id] || 0;
      const cost = item && item.costs[stage];
      if (step.expect === "spend-yes" && cost) {
        state.pending = { kind: "repair" };
        state.modal = { type: "spend", title: item.name, itemId: id, cost };
      } else {
        state.modal = { type: "repair" };
      }
    }
    prepareStep(state);
  }
  rollDaily(state);
  return state;
}

export function unlocked(state, id) {
  const item = itemById(id);
  if (!item) return false;
  if (!item.unlockAfter) return true;
  return (state.stages[item.unlockAfter] || 0) >= 1;
}

export function paintOpen(state) {
  return state.stages[SETTINGS.rooms.living.paintUnlockItem] >= SETTINGS.rooms.living.paintUnlockStage;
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

export function recycleGain(item) {
  if (!item) return { paws: 0, coins: 0 };
  if (item.chain === "wild") return { paws: SETTINGS.recycle.wildPaws, coins: 0 };
  if (item.tier <= 2) return { paws: 0, coins: 0 };
  return {
    paws: Math.floor(baseCount(item.tier) / SETTINGS.recycle.pawsPer),
    coins: item.tier >= SETTINGS.recycle.coinFromTier ? SETTINGS.recycle.coin : 0,
  };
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
  const item = itemById(id);
  const prev = item && itemById(item.unlockAfter);
  if (!item || !prev) return "This one opens a little later.";
  return `The ${item.name} opens when the ${prev.name} is Fixed.`;
}

function currentExpect(state) {
  if (!state.introDone) return "intro-next";
  if (!state.tutorial.done) return STEPS[state.tutorial.step].expect;
  if (state.shopTut > 0 && state.shopTut < 4 && state.screen === "shop") return SHOP[state.shopTut - 1].expect;
  return null;
}

function isAllowed(state, action) {
  const exp = currentExpect(state);
  if (!state.introDone) {
    return ["play", "intro-next", "go:settings", "go:home", "toggle:sound", "toggle:music", "mute", "dismiss", "ask-reset", "confirm-reset"].includes(action);
  }
  if (action === "dismiss" || action === "go:settings" || action === "play") return true;
  if (state.screen === "settings" && ["go:home", "toggle:sound", "toggle:music", "mute", "ask-reset", "confirm-reset"].includes(action)) return true;
  if (!exp) return true;
  if (action === "drop" && ["merge:yarn", "merge:sticks", "deliver:0", "deliver:1", "recycle", "store", "web"].includes(exp)) return true;
  if (exp === "spend-yes" && action === "ask-repair") return true;
  if (exp === "shop-skip") return action === "shop-skip" || action === "ask-buy:pawpack" || action === "spend-yes";
  if (exp === "shop-done") return action === "shop-done" || action === "tab:hats";
  return action === exp;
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

function settleWeek(state) {
  const daily = state.daily;
  if (!daily || daily.weekClaimed) return;
  const days = (daily.doneDays || []).length;
  if (days <= 0 || days >= 7) return;
  const gift = SETTINGS.daily.weekReward;
  const paws = Math.round(gift.paws * days / 7);
  const coins = Math.round(gift.coins * days / 7);
  addPaws(state, paws);
  state.coins += coins;
  daily.weekClaimed = true;
  enqueue(state, {
    type: "gift",
    title: "Week's Share",
    paws,
    coins,
    boost: `${days} of 7 days`,
  });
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
  const parts = londonParts(now);
  const tree = state.daily.treeDays.includes(WEEKDAYS.indexOf(parts.weekday));
  const mid = () => SETTINGS.daily.midTier[0] + Math.floor(Math.random() * (SETTINGS.daily.midTier[1] - SETTINGS.daily.midTier[0] + 1));
  const high = () => SETTINGS.daily.highTier[0] + Math.floor(Math.random() * (SETTINGS.daily.highTier[1] - SETTINGS.daily.highTier[0] + 1));
  const ask = (tier) => ({ chain: "xmas", tier, got: false });
  const reward = { ...SETTINGS.daily.orderReward, hammers: 0 };
  const pools = [
    tree ? [ask(mid()), ask(mid())] : [ask(high()), ask(mid())],
    tree ? [ask(SETTINGS.daily.treeTier)] : [ask(mid())],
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

function makeOrder(state, slot) {
  const who = castAt(state, slot).id;
  const done = progressCount(state);
  const total = roomItems().length * 3;
  const p = total ? done / total : 0;
  const band = SETTINGS.orders.bands.find((row) => p < row.until) || SETTINGS.orders.bands[SETTINGS.orders.bands.length - 1];
  const nItems = SETTINGS.orderSpots[slot].items;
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
  if (step.id === "sofa-grant" && !state.tutorial.grantedSofa) {
    const sofa = itemById("sofa");
    state.hammers += sofa.costs.reduce((sum, cost) => sum + cost.hammers, 0);
    for (let n = 0; n < 2; n++) {
      const spot = mainNearest(state, "yarn");
      if (spot >= 0) state.board[spot] = { chain: "yarn", tier: 5 };
    }
    state.tutorial.grantedSofa = true;
  }
  if (step.id === "recycle") ensureLoose(state, "yarn");
  if (step.id === "store") ensureLoose(state, "sticks");
  if (step.id === "cobweb") {
    ensureWeb(state, "yarn", 1);
    ensureMatch(state, "yarn", 1);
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

function finishTutorial(state) {
  state.tutorial.done = true;
  state.skipTreat = true;
  state.discovered.yarn = Math.max(state.discovered.yarn || 0, 3);
  state.discovered.sticks = Math.max(state.discovered.sticks || 0, 3);
}

function advanceTutorial(state, effects) {
  state.tutorial.step += 1;
  if (state.tutorial.step >= STEPS.length) {
    finishTutorial(state);
    state.tutorial.step = STEPS.length - 1;
    state.orders = [makeOrder(state, 0), makeOrder(state, 1)];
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
  if (step.expect === "ask-repair" || step.expect === "spend-yes") {
    /* the repair card or the confirm stays open */
  } else if (step.screen === "board" || step.screen === "home") {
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
  if (screen === "home") offerTreat(state);
  if (screen === "daily") {
    rollDaily(state);
    if (state.seen.dailyDay !== dayKey()) {
      state.seen.dailyDay = dayKey();
      enqueue(state, {
        type: "info",
        title: "Daily Build",
        text: "Ink and Muffin have a little job each day. The board stays with you until Monday.",
      });
    }
  }
}

function offerTreat(state) {
  if (!state.tutorial.done || state.skipTreat) return;
  if (state.treatDay === ymd()) return;
  if (state.modal && state.modal.type === "treat") return;
  if ((state.queue || []).some((modal) => modal.type === "treat")) return;
  enqueue(state, { type: "treat" });
}

function go(state, screen, effects) {
  if (state.screen === "home" && screen !== "home") state.skipTreat = false;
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
  if (id === "retry") {
    effects.push({ toast: "That one is not used any more." });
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
  const which = state.screen === "daily" ? "daily" : "main";
  const cells = which === "daily" ? state.daily.board : state.board;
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
  if (chain === "xmas" || state.screen === "daily") return dailyBasket(state, effects);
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
  if (state.paws < 1) {
    state.modal = { type: "outofpaws" };
    effects.push({ sound: "nope" });
    return fail();
  }
  const cells = state.daily.board;
  const spot = nearestOpen(cells, SETTINGS.daily.cols, [], 2);
  if (spot < 0) {
    effects.push({ toast: "Merge something to make room.", full: true, sound: "nope" });
    return fail();
  }
  state.paws -= 1;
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

function maybeCoin(state, effects, index, which) {
  if (Math.random() < SETTINGS.coins.mergeChance) {
    state.coins += SETTINGS.coins.mergeAmount;
    effects.push({
      sound: "coin",
      fly: { kind: "coin", amount: SETTINGS.coins.mergeAmount, index, which },
    });
  }
}

function drop(state, arg, effects) {
  const which = arg.which === "daily" ? "daily" : "main";
  const cells = which === "daily" ? state.daily.board : state.board;
  const fromItem = readFrom(state, which, arg.from);
  if (!fromItem || fromItem.cobweb) return fail();

  if ((arg.to.area === "recycle" || arg.to.area === "sell") && which === "main") {
    writeFrom(state, which, arg.from, null);
    const gain = recycleGain(fromItem);
    if (gain.paws) addPaws(state, gain.paws, true);
    state.coins += gain.coins;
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
    if (other.cobweb) effects.push({ web: true });
    writeFrom(state, which, arg.from, null);
    cells[arg.to.index] = result;
    noteDiscovery(state, result.chain, result.tier, effects);
    maybeCoin(state, effects, arg.to.index, which);
    effects.push({ vibrate: 10 });
    if (which === "main") openBoxesNear(state, arg.to.index);
    state.pop = { which, index: arg.to.index, until: Date.now() + 400 };
    effects.push({ sound: "merge", mergeChain: result.chain });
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

function ordersOf(state, which) {
  return which === "daily" ? state.daily.orders : state.orders;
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
  if (which === "daily") {
    addPaws(state, order.paws || 0);
    state.coins += order.coins || 0;
    state.excitedUntil[order.who] = Date.now() + 1700;
    state.daily.orders[orderIndex] = null;
    effects.push({
      sound: "order",
      toast: "Order filled.",
      vibrate: 12,
      flies: rewardFlies(order, orderIndex, which),
    });
    const finished = state.daily.orders.every((row) => !row || row.items.every((ask) => ask.got));
    if (finished && !state.daily.doneDays.includes(state.daily.day)) {
      state.daily.doneDays.push(state.daily.day);
      if (state.daily.doneDays.length >= 7 && !state.daily.weekClaimed) {
        state.daily.weekClaimed = true;
        const gift = SETTINGS.daily.weekReward;
        addPaws(state, gift.paws);
        state.coins += gift.coins;
        const names = gift.boosts.map((boost) => {
          state.boosts[boost] += 1;
          return boost === "pawpack" ? "Paw Pack" : "Split";
        });
        state.modal = { type: "gift", title: "Week Complete", paws: gift.paws, coins: gift.coins, boost: names.join(" and ") };
        effects.push({ sound: "win" });
      } else {
        effects.push({ toast: "Today's build is done.", sound: "order" });
      }
    }
    return ok();
  }
  state.hammers += order.hammers;
  addPaws(state, order.paws);
  if (order.coins) state.coins += order.coins;
  state.excitedUntil[order.who] = Date.now() + 1700;
  effects.push({
    sound: "order",
    vibrate: 12,
    flies: rewardFlies(order, orderIndex, which),
  });
  if (order.tutorial || !state.tutorial.done) ordersOf(state, which)[orderIndex] = null;
  else ordersOf(state, which)[orderIndex] = makeOrder(state, orderIndex);
  return ok();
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
    const chains = ["yarn", "sticks"];
    if (paintOpen(state)) chains.push("paint");
    state.board[spot] = {
      chain: chains[Math.floor(Math.random() * chains.length)],
      tier: Math.random() < 0.5 ? 1 : 2,
      cobweb: true,
    };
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
  if (order.hammers) flies.push({ kind: "hammer", amount: order.hammers, order: orderIndex, which });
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
    coins += gain.coins;
    paws += gain.paws;
  }
  state.board = state.board.map(() => null);
  state.storage = state.storage.map(() => null);
  state.coins += coins;
  addPaws(state, paws);
  return { paws, coins };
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
  effects.push({
    sound: stage + 1 === 3 ? "perfect" : "repair",
    repair: id,
    cheer: true,
    vibrate: stage + 1 === 3 ? [10, 40, 16] : 16,
  });

  if (stage + 1 === 3) {
    addPaws(state, SETTINGS.rewards.perfectPaws);
    state.coins += SETTINGS.rewards.perfectCoins;
    if (item.perfect) {
      state.styles[id] = 1;
      state.styleNew = true;
    }
  }

  for (const next of roomItems()) {
    if (next.unlockAfter === id && stage + 1 === 1 && !state.told[next.id]) {
      state.told[next.id] = true;
      enqueue(state, { type: "info", title: next.name, text: `The ${next.name} is ready to fix.` });
    }
  }
  if (id === "picture" && stage + 1 >= 1 && !state.seen.paint) {
    state.seen.paint = true;
    enqueue(state, {
      type: "info",
      title: "Paint Tin",
      text: "The Paint Tin is open. The Picture and the Back Wall need paint from it.",
    });
  }

  const done = roomItems().every((row) => state.stages[row.id] >= 3);
  if (done && !state.finished) {
    state.finished = true;
    const loot = cashIn(state);
    const bits = [];
    if (loot.paws) bits.push(`${fmt(loot.paws)} ${loot.paws === 1 ? "paw" : "paws"}`);
    if (loot.coins) bits.push(`${fmt(loot.coins)} ${loot.coins === 1 ? "coin" : "coins"}`);
    const gained = bits.length ? bits.join(" and ") : "a clear board";
    state.queue = state.queue.filter((modal) => modal.type !== "info");
    enqueue(state, {
      type: "celebrate",
      coins: loot.coins,
      paws: loot.paws,
      title: "Living Room",
      text: `The Living Room is finished. Ink and Muffin can finally rest. Leftover pieces became ${gained}.`,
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
  if (state.modal && state.modal.type === "outofpaws") state.modal = null;
  effects.push({ sound: "jar", fly: { kind: "paw", amount: move, from: "jar" } });
  return ok();
}

function startDaily(state, effects) {
  return go(state, "daily", effects);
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
    if (exp === action || (action === "drop" && dropTag(arg, effects) === exp)) advanceTutorial(state, effects);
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

  if (action === "ask-repair") {
    const item = itemById(state.repairId);
    const stage = item ? state.stages[item.id] || 0 : 0;
    const cost = item && item.costs[stage];
    if (!item || !cost) return fail();
    state.pending = { kind: "repair" };
    state.modal = { type: "spend", title: item.name, itemId: item.id, cost };
    return after(state, action, arg, effects, ok());
  }

  if (action.startsWith("ask-buy:")) {
    const id = action.slice(8);
    const price = priceOf(id);
    const names = { pawpack: "Paw Pack", split: "Split", wild: "Wild Item", retry: "Daily Retry" };
    if (price == null) return fail();
    state.pending = { kind: "buy", id };
    state.modal = { type: "spend", title: names[id] || "Boost", buyId: id, price };
    return ok();
  }

  if (action === "go:home" && state.screen === "settings" && !state.tutorial.done) {
    const step = STEPS[state.tutorial.step] || STEPS[0];
    state.screen = step.screen;
    state.modal = null;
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
    if (pending.kind === "repair") return after(state, action, arg, effects, repair(state, effects));
    if (pending.kind === "buy") {
      const bought = buy(state, pending.id, effects);
      if (bought.ok && pending.id === "pawpack" && state.shopTut === 2) state.shopTut = 3;
      return bought;
    }
    if (pending.kind === "topup") return topup(state, effects);
    return fail();
  }

  if (action === "claim-treat") {
    if (!state.tutorial.done || state.treatDay === ymd()) return fail();
    state.treatDay = ymd();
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
    state.orders = [makeOrder(state, 0), makeOrder(state, 1)];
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
  else if (action === "tutor-next") result = ok();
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
  else if (action.startsWith("order:")) {
    const index = Number(action.slice(6));
    const order = (state.screen === "daily" ? state.daily.orders : state.orders)[index];
    if (!order) return fail();
    state.modal = { type: "order", index, which: state.screen === "daily" ? "daily" : "main" };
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
