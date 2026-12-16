// Dev check for zone stars, per-zone chains, and the temporary Zone 1 test buttons.
// Not linked from the game. Remove the Settings test buttons before release.
import { readFileSync } from "node:fs";
import { createGame, piecesLeftLine, setReached, starsFor, unlocked, waitText, zoneAtCompletedPoint, zonePiecesLeft, zoneStarCount } from "../js/state.js";
import {
  ROOM_IDS, SETTINGS, callbackWaiting, chainArrives, chainOpen, itemById, itemNeeds, roomOfItem,
} from "../js/settings.js";
import { allAvailableComplete, isRegionUnlocked, nextUnrevealed, noteRegionUnlocks, openTownVisit, openingFocus, render, settleMapCue, townLayerSrcs } from "../js/render.js";

const KEY = "inkandmuffin.merge.v4";
const rows = [];
function check(name, ok, detail = "") {
  rows.push({ name, ok: !!ok, detail });
  if (!ok) console.error("FAIL", name, detail);
}

function memory(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function withRandom(seed, run) {
  const prev = Math.random;
  Math.random = mulberry32(seed);
  try {
    return run();
  } finally {
    Math.random = prev;
  }
}

function fresh() {
  return createGame(memory());
}

// --- 1. Star table ---
const starTable = [];
for (const n of [0, 1, 2, 3, 5]) {
  const line = [];
  for (let d = 0; d <= n; d += 1) {
    const got = starsFor(n, d);
    const expect = d === n ? 3 : d >= Math.floor(n / 2) ? 2 : 1;
    line.push(got);
    check(`stars n=${n} d=${d}`, got === expect, `got ${got} expected ${expect}`);
  }
  starTable.push({ n, stars: line });
}

const hidden = fresh();
hidden.state.stages.sofa = 3;
check("stars hidden before the completed point", zoneStarCount(hidden.state, 1) === 0 && !zoneAtCompletedPoint(hidden.state, 1));

const done = fresh();
for (const id of ROOM_IDS) {
  for (const item of SETTINGS.rooms[id].items) {
    if (!item.callback) done.state.stages[item.id] = 3;
  }
}
check("zone 1 at the completed point is 1 star", zoneAtCompletedPoint(done.state, 1) && zoneStarCount(done.state, 1) === 1);
done.state.stages.kit_herb = 3;
check("one of three callbacks is 2 stars", zoneStarCount(done.state, 1) === 2);
done.state.stages.kit_jug = 3;
check("two of three callbacks is still 2 stars", zoneStarCount(done.state, 1) === 2);
done.state.stages.gar_ham = 3;
check("all three callbacks is 3 stars", zoneStarCount(done.state, 1) === 3);

// --- 2. Per-zone chain arrival, both play orders ---
const savedChains = { ...SETTINGS.chains };
SETTINGS.chains.zoneAchain = { name: "Zone A Chain", unlock: { area: 4, level: 2 }, names: ["A"] };
SETTINGS.chains.zoneBchain = { name: "Zone B Chain", unlock: { area: 5, level: 1 }, names: ["B"] };
const fromA = { id: "cbA", callback: true, needs: [{ chain: "zoneBchain", tier: 1 }] };
const fromB = { id: "cbB", callback: true, needs: [{ chain: "zoneAchain", tier: 1 }] };

setReached({ zoneReached: { 5: 1 }, roomId: "living" });
check("zone 5 first opens its own chain", chainOpen("zoneBchain") && !chainOpen("zoneAchain"));
check("callback into the opened zone is a plain order", !callbackWaiting(fromA));
check("callback back to the unplayed zone stays locked", callbackWaiting(fromB));

setReached({ zoneReached: { 4: 2 }, roomId: "living" });
check("zone 4 first opens its own chain", chainOpen("zoneAchain") && !chainOpen("zoneBchain"));
check("callback into zone 4 is a plain order", !callbackWaiting(fromB));
check("callback back to zone 5 stays locked", callbackWaiting(fromA));

setReached({ zoneReached: { 5: 9 }, roomId: "living" });
check("finishing zone 5 does not open zone 4", !chainOpen("zoneAchain"));
delete SETTINGS.chains.zoneAchain;
delete SETTINGS.chains.zoneBchain;
check("temp chains removed", !SETTINGS.chains.zoneAchain && SETTINGS.chains.yarn === savedChains.yarn);

setReached({ zoneReached: { 1: 1 }, roomId: "living" });
check("books stay shut at the start of zone 1", !chainOpen("books"));
check("plants stay shut until zone 1 level 4", !chainOpen("plants"));
setReached({ zoneReached: { 1: 4 }, roomId: "living" });
check("zone 1 level 4 opens plants and not books", chainOpen("plants") && chainOpen("flowers") && !chainOpen("books"));

// --- 3. Popup text ---
setReached({ zoneReached: { 1: 1 }, roomId: "living" });
check("same-zone popup names the room", waitText("kit_herb") === "Needs Plants, Unlocks in The Garden", waitText("kit_herb"));
check("other-zone popup names the zone", waitText("gar_ham") === "Needs Books, Unlocks in Bookshop", waitText("gar_ham"));
check("chainArrives works past zone 1", chainArrives("books", 1) === "Bookshop" && !/Zone \d/.test(waitText("gar_ham")));
check("popup does not say Unlocks In", !waitText("kit_herb").includes("Unlocks In") && !waitText("gar_ham").includes("Unlocks In"));

// --- 4. Next room stays in the zone ---
const fakeId = "zz-book";
SETTINGS.rooms[fakeId] = {
  name: "Book Nook",
  level: 2,
  zone: 2,
  items: [{ id: "zz-piece", name: "Shelf", hidden: false, needs: [{ chain: "books", tier: 1 }] }],
};
ROOM_IDS.push(fakeId);
{
  const game = fresh();
  game.perform("test-finish-zone");
  check("a zone 2 room is not opened by finishing zone 1", !game.state.unlockedRooms.includes(fakeId));
  check("zone 1 finish does not record zone 2 progress", !game.state.zoneReached[2]);
  check("books stay closed after zone 1 is finished", !chainOpen("books"));
  check("kitchen was the room after the living room", game.state.unlockedRooms.includes("kitchen") && game.state.zoneReached[1] === 4);
}
ROOM_IDS.pop();
delete SETTINGS.rooms[fakeId];

// --- 5. Region 2 ---
{
  const game = fresh();
  check("region 2 starts locked", !isRegionUnlocked(2, game.state));
  for (const id of ROOM_IDS) for (const item of SETTINGS.rooms[id].items) if (!item.callback) game.state.stages[item.id] = 3;
  check("region 2 unlocks on zone 1's first star", zoneStarCount(game.state, 1) === 1 && isRegionUnlocked(2, game.state));
  check("region 3 stays locked with no zones in region 2", !isRegionUnlocked(3, game.state));
  game.state.screen = "town";
  const html = render(game.state, null);
  check("region 2 fog stays until the reveal", html.includes("town_fog_region_2.webp"));
  check("later region fog still draws", html.includes("town_fog_region_3.webp"));
  check("zone 1 hammer is on the map", html.includes('data-zone="1"') && html.includes('data-stars="1"'));
  noteRegionUnlocks(game.state);
  const focus = openingFocus(game.state);
  check("map opens on region 2", focus.region === 2 && Math.abs(focus.x - 0.2504) < 1e-4 && Math.abs(focus.y - 0.6848) < 1e-4, JSON.stringify(focus));
  check("town layers keep fog until the reveal", townLayerSrcs(game.state).includes("map/town_fog_region_2.webp"));
  game.state.regionRevealed[2] = true;
  check("revealed region 2 drops its fog", !render(game.state, null).includes("town_fog_region_2.webp") && !townLayerSrcs(game.state).includes("map/town_fog_region_2.webp"));
}

// --- 6. Zone-wide orders ---
{
  const game = fresh();
  game.state.zoneReached = { 1: 4 };
  game.state.reached = 4;
  setReached(game.state);
  game.state.unlockedRooms = ["living", "kitchen", "bedroom", "garden"];
  game.state.stages.sofa = 3;
  game.state.stages.kit_curt = 3;
  game.state.stages.kit_table = 3;
  game.state.roomId = "living";
  game.perform("open:rug");
  const wave = game.state.wave || [];
  check("entry room piece is the first order", game.state.modal && game.state.modal.itemId === "rug");
  check("another living piece comes before other rooms' callbacks", wave.includes("wall") && wave.indexOf("wall") < wave.indexOf("kit_herb"), wave.join(","));
  check("buildable callbacks from other rooms are offered", wave.includes("kit_herb") && wave.includes("kit_jug"));
  check("a locked callback is not offered", !wave.includes("gar_ham"));
  game.perform("piece-order-go");
  const rug = game.state.orders.find((order) => order && order.piece === "rug");
  game.state.unlockedRooms = ["living", "kitchen", "bedroom", "garden"];
  game.perform("room:kitchen");
  check("the living order parks on leaving the room", !(game.state.orders || []).some((order) => order && order.piece === "rug"));
  check("the parked order is kept", (game.state.parkedOrders.living || []).some((order) => order && order.piece === "rug" && order === rug));
  game.perform("room:living");
  check("the parked order comes back", (game.state.orders || []).some((order) => order && order.piece === "rug"));
}

// --- 7. Photo goes to the piece's room ---
{
  const game = fresh();
  game.state.photoNext = "kit_jug";
  game.state.roomId = "living";
  game.state.screen = "board";
  game.perform("photo-go");
  check("photo returns to the piece's room", game.state.roomId === "kitchen" && game.state.photo && game.state.photo.id === "kit_jug", game.state.roomId);
}

// --- 8. Test finish matches a scripted play, then stars via the callback button ---
function scriptedPiece(game, item) {
  const roomId = roomOfItem(item.id);
  if (roomId && (game.state.unlockedRooms || []).includes(roomId)) game.perform(`room:${roomId}`);
  if (!callbackWaiting(item)) {
    const onBoard = (game.state.orders || []).some((order) => order && order.piece === item.id);
    if (!onBoard) {
      game.perform(`open:${item.id}`);
      game.perform("piece-order-go");
    }
    for (const need of itemNeeds(item)) {
      const spot = game.state.board.findIndex((cell) => !cell);
      const orderIndex = (game.state.orders || []).findIndex((order) => order && order.piece === item.id);
      if (spot < 0 || orderIndex < 0) break;
      game.state.board[spot] = { chain: need.chain, tier: need.tier };
      game.perform("drop", { from: { area: "cell", index: spot }, to: { area: "order", index: orderIndex } });
    }
  }
  game.state.modal = null;
  game.state.queue = [];
  game.state.photo = null;
  game.state.photoNext = "";
  game.state.wave = [];
}

function scriptedZone(game) {
  for (let guard = 0; guard < 80; guard += 1) {
    const item = nextNonCallback(game.state);
    if (!item) break;
    scriptedPiece(game, item);
  }
  game.state.modal = null;
  game.state.queue = [];
  game.state.photo = null;
  game.state.photoNext = "";
  game.state.wave = [];
}

function nextNonCallback(state) {
  const rooms = ROOM_IDS.filter((id) => (Number(SETTINGS.rooms[id].zone) || 1) === 1)
    .sort((a, b) => (Number(SETTINGS.rooms[a].level) || 1) - (Number(SETTINGS.rooms[b].level) || 1));
  for (const roomId of rooms) {
    for (const item of SETTINGS.rooms[roomId].items || []) {
      if (!item || item.hidden || item.callback) continue;
      if ((state.stages[item.id] ?? 0) >= 3) continue;
      if (!unlocked(state, item.id)) continue;
      return item;
    }
  }
  return null;
}

function snapshot(state) {
  setReached(state);
  const chains = {};
  for (const id of Object.keys(SETTINGS.chains)) chains[id] = chainOpen(id);
  const pieces = (state.board || []).map((cell) => cell && (cell.kind === "basket" || (cell.kind === "gift" && cell.gen) || cell.kind === "gift")
    ? { kind: cell.kind, chain: cell.chain || "", gen: cell.gen || "", tier: cell.tier || 0, level: cell.level || 0 }
    : cell ? "piece" : null);
  return JSON.stringify({
    board: state.board,
    storage: state.storage,
    giftQueue: state.giftQueue,
    foundBaskets: state.foundBaskets,
    genSeen: state.genSeen,
    zoneReached: state.zoneReached,
    stages: state.stages,
    level: state.level,
    xp: state.xp,
    paws: state.paws,
    coins: state.coins,
    finishedRooms: state.finishedRooms,
    unlockedRooms: state.unlockedRooms,
    discovered: state.discovered,
    chains,
    marks: pieces,
  });
}

const buttonGame = withRandom(7, () => {
  const game = fresh();
  game.perform("test-finish-zone");
  return game;
});
const scriptGame = withRandom(7, () => {
  const game = fresh();
  scriptedZone(game);
  return game;
});
const buttonSnap = snapshot(buttonGame.state);
const scriptSnap = snapshot(scriptGame.state);
check("test finish matches the scripted play", buttonSnap === scriptSnap, buttonSnap === scriptSnap ? "" : "state diff");
if (buttonSnap !== scriptSnap) {
  const a = JSON.parse(buttonSnap);
  const b = JSON.parse(scriptSnap);
  for (const key of Object.keys(a)) {
    if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) console.error(" diff", key);
  }
}
check("finish ends on 1 star", zoneStarCount(buttonGame.state, 1) === 1, String(zoneStarCount(buttonGame.state, 1)));
check("cupboard arrives in its box", (buttonGame.state.board || []).some((cell) => cell && cell.kind === "gift" && cell.gen === "kitchenware"));
check("blue paint generator is on the board", (buttonGame.state.foundBaskets || []).includes("bluepaint") && (buttonGame.state.board || []).some((cell) => cell && cell.kind === "basket" && cell.chain === "bluepaint"));
check("plants unlock for the wood crate", chainOpen("plants") && chainOpen("flowers"));
check("region 2 is open after the test finish", isRegionUnlocked(2, buttonGame.state));

buttonGame.perform("test-next-callback");
check("first callback button reaches 2 stars", zoneStarCount(buttonGame.state, 1) === 2 && buttonGame.state.stages.kit_herb >= 3, String(zoneStarCount(buttonGame.state, 1)));
buttonGame.perform("test-next-callback");
check("second callback stays on 2 stars", zoneStarCount(buttonGame.state, 1) === 2 && buttonGame.state.stages.kit_jug >= 3, String(zoneStarCount(buttonGame.state, 1)));
buttonGame.perform("test-next-callback");
check("third callback button reaches 3 stars", zoneStarCount(buttonGame.state, 1) === 3 && buttonGame.state.stages.gar_ham >= 3, String(zoneStarCount(buttonGame.state, 1)));

// --- 9. Old v50 save ---
{
  const seed = fresh();
  const raw = JSON.parse(seed.state && JSON.stringify(seed.state));
  raw.v = 5;
  raw.reached = 3;
  raw.finishedRooms = ["living", "kitchen"];
  raw.unlockedRooms = ["living", "kitchen"];
  delete raw.zoneReached;
  raw.zoneMile = { 1: { at: 1, during: [], open: ["kit_herb"], later: ["gar_ham"], returned: [] } };
  raw.zoneLeft = { 1: true };
  raw.zoneReturned = { 1: true };
  raw.callbackEarly = { kit_herb: true };
  const loaded = createGame(memory({ [KEY]: JSON.stringify(raw) }));
  check("old save keeps zone 1 progress", loaded.state.zoneReached[1] === 3, JSON.stringify(loaded.state.zoneReached));
  check("old save opens the bedroom and not the garden", loaded.state.unlockedRooms.includes("bedroom") && !loaded.state.unlockedRooms.includes("garden"));
  check("old save opens wallpaper and not plants", chainOpen("wallpaper") && chainOpen("kitchenware") && !chainOpen("plants"));
  check("old save drops the came-back fields", loaded.state.zoneMile == null && loaded.state.zoneReturned == null);
  check("old save still has its stages", loaded.state.stages && loaded.state.stages.sofa === null);
}

// --- 10. Finish sequence ---
check("one piece left line", piecesLeftLine(1) === "One piece left. Come back for more stars!");
check("a few pieces left line", piecesLeftLine(3) === "A few pieces left. Come back for more stars!");
check("no line when nothing is left", piecesLeftLine(0) === "");

{
  const game = withRandom(3, () => fresh());
  for (let guard = 0; guard < 40; guard += 1) {
    if ((game.state.finishedRooms || []).includes("living")) break;
    const item = nextNonCallback(game.state);
    if (!item || roomOfItem(item.id) !== "living") break;
    scriptedPiece(game, item);
  }
  check("room finish has no pop-up", !game.state.modal && !(game.state.queue || []).some((modal) => modal && modal.type === "celebrate"));
  check("room finish hands off to the next room", game.state.afterPhoto && game.state.afterPhoto.type === "room" && game.state.afterPhoto.roomId === "kitchen" && game.state.afterPhoto.fromStage === 1 && game.state.afterPhoto.toStage === 2, JSON.stringify(game.state.afterPhoto));
  game.state.photo = { id: "sofa", at: Date.now() };
  game.perform("photo-done");
  const floor = render(game.state, null);
  check("floorplan lifts the fog and drops the new hammer", game.state.screen === "house" && floor.includes('data-arrival="kitchen"') && floor.includes("lifting") && floor.includes("drop-in") && floor.includes("fp-ring"));
  check("floorplan sequence has no pop-up", !floor.includes("Zone complete!") && !floor.includes("is finished"));
}

{
  const game = withRandom(11, () => {
    const g = fresh();
    g.perform("test-finish-zone");
    return g;
  });
  check("test finish opens the map for the zone card", game.state.screen === "town" && game.state.mapCue && game.state.mapCue.type === "zone" && game.state.mapCue.zoneId === 1);
  const paws = SETTINGS.zoneReward && SETTINGS.zoneReward.paws;
  check("zone reward is the one settings entry", paws === 120 && Object.keys(SETTINGS.zoneReward).length === 1);
  game.perform("show-zone-card");
  const card = render(game.state, null);
  check("zone card name, stars and complete line", card.includes("Our First Home") && card.includes("Zone complete!") && card.includes('data-stars="1"') && card.includes("pending-fill"));
  check("zone card paws come from the setting", card.includes(`+${paws}`) && card.includes("Paws"));
  check("zone card says a few pieces are left", zonePiecesLeft(game.state, 1) === 3 && card.includes("A few pieces left. Come back for more stars!"));
  check("zone card does not say callback", !/callback/i.test(card));
  check("zone pill stays hidden while the card is open", !card.includes('class="zone-stars map"'));
  game.perform("dismiss");
  check("closing the card records the star", Number(game.state.starsShown[1] ?? game.state.starsShown["1"]) === 1);
  settleMapCue(game.state);
  check("region 2 reveal follows the card", game.state.mapCue && game.state.mapCue.type === "reveal" && Number(game.state.mapCue.regionId) === 2);
  const reveal = render(game.state, null);
  check("region reveal has the fog and the banner", reveal.includes("town_fog_region_2.webp") && reveal.includes("New area unlocked"));
  game.perform("reveal-done");
  check("region 2 is marked revealed", !!(game.state.regionRevealed[2] || game.state.regionRevealed["2"]));
  settleMapCue(game.state);
  check("coming soon waits for the next map open", !(game.state.modal && game.state.modal.type === "coming-soon"));
  game.perform("go:home");
  game.perform("go:town");
  openTownVisit(game.state);
  const soon = render(game.state, null);
  check("coming soon heading and lines", soon.includes("Your Next Build is Coming Soon") && soon.includes("You've finished every area in town for now. Ink and Muffin are getting the next one ready.") && soon.includes("Check Back Soon"));
  check("coming soon nudge while a star is missing", soon.includes("Meanwhile, go back for any missing stars!"));
  game.perform("dismiss");
  game.perform("test-next-callback");
  check("first callback reaches 2 stars", zoneStarCount(game.state, 1) === 2);
  game.perform("go:town");
  openTownVisit(game.state);
  check("next map view fills the 2nd star", game.state.mapCue && game.state.mapCue.type === "stars" && Number(game.state.mapCue.zoneId) === 1 && Number(game.state.starsShown[1] ?? game.state.starsShown["1"]) === 1);
  game.perform("stars-shown", { zone: 1 });
  check("2nd star is then shown", Number(game.state.starsShown[1] ?? game.state.starsShown["1"]) === 2);
  game.perform("test-next-callback");
  check("second callback stays on 2 stars", zoneStarCount(game.state, 1) === 2);
  game.perform("go:town");
  openTownVisit(game.state);
  check("no star fill when the count did not rise", !(game.state.mapCue && game.state.mapCue.type === "stars"));
  if (game.state.modal && game.state.modal.type === "coming-soon") game.perform("dismiss");
  game.perform("test-next-callback");
  check("third callback reaches 3 stars", zoneStarCount(game.state, 1) === 3);
  game.perform("go:town");
  openTownVisit(game.state);
  check("next map view fills the 3rd star", game.state.mapCue && game.state.mapCue.type === "stars");
  game.perform("stars-shown", { zone: 1 });
  const doneSoon = render(game.state, null);
  check("coming soon drops the nudge at 3 stars", doneSoon.includes("Your Next Build is Coming Soon") && !doneSoon.includes("Meanwhile, go back for any missing stars!"));
}

{
  const seed = fresh();
  for (const id of ROOM_IDS) for (const item of SETTINGS.rooms[id].items) if (!item.callback) seed.state.stages[item.id] = 3;
  const raw = JSON.parse(JSON.stringify(seed.state));
  raw.v = 5;
  raw.regionRevealed = { 1: true };
  raw.starsShown = { 1: 1 };
  raw.screen = "home";
  const loaded = createGame(memory({ [KEY]: JSON.stringify(raw) }));
  check("save with a starred zone and a hidden region 2 loads", zoneStarCount(loaded.state, 1) === 1 && !loaded.state.regionRevealed[2] && nextUnrevealed(loaded.state) === 2);
  loaded.state.screen = "town";
  loaded.state.townVisit = 8;
  openTownVisit(loaded.state);
  check("that save plays the reveal instead of Coming Soon", loaded.state.mapCue && loaded.state.mapCue.type === "reveal" && Number(loaded.state.mapCue.regionId) === 2 && !(loaded.state.modal && loaded.state.modal.type === "coming-soon"));
}

{
  const seed = fresh();
  for (const id of ROOM_IDS) for (const item of SETTINGS.rooms[id].items) if (!item.callback) seed.state.stages[item.id] = 3;
  const raw = JSON.parse(JSON.stringify(seed.state));
  raw.v = 5;
  delete raw.regionRevealed;
  delete raw.starsShown;
  delete raw.mapCue;
  delete raw.afterPhoto;
  const loaded = createGame(memory({ [KEY]: JSON.stringify(raw) }));
  check("old v51 save loads", loaded.state.v === 5 && loaded.state.stages && loaded.state.stages.sofa === 3 && zoneStarCount(loaded.state, 1) === 1);
  noteRegionUnlocks(loaded.state);
  check("old v51 save treats the open region as revealed", !!(loaded.state.regionRevealed[2] || loaded.state.regionRevealed["2"]) && nextUnrevealed(loaded.state) === 0);
  check("old v51 save does not replay stars already earned", Number(loaded.state.starsShown[1] ?? loaded.state.starsShown["1"]) === 1);
}

{
  const guide = readFileSync(new URL("../../planning/guidelines/index.html", import.meta.url), "utf8");
  check("guidelines have Region And Zone Unlocks", guide.includes("<h3>Region And Zone Unlocks</h3>") && guide.includes("New area unlocked") && guide.includes("A few pieces left. Come back for more stars!"));
  check("guidelines coming soon matches", guide.includes("Your Next Build is Coming Soon") && guide.includes("Check Back Soon") && guide.includes("Meanwhile, go back for any missing stars!") && !guide.includes("date to check back"));
  check("a region with no zones is complete once revealed", (() => {
    const game = fresh();
    for (const id of ROOM_IDS) for (const item of SETTINGS.rooms[id].items) if (!item.callback) game.state.stages[item.id] = 3;
    game.state.regionRevealed = { 1: true };
    const before = allAvailableComplete(game.state);
    game.state.regionRevealed[2] = true;
    return before === false && allAvailableComplete(game.state) === true;
  })());
}

// --- 11. Gear, no planning links, service worker ---
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const renderSrc = readFileSync(new URL("../js/render.js", import.meta.url), "utf8");
check("service worker is v52", sw.includes("ink-muffin-merge-v52") && !sw.includes("ink-muffin-merge-v51"));
check("game pages do not link to planning", !html.includes("/planning/") && !renderSrc.includes("/planning/"));
check("settings gear stays in the top right", renderSrc.includes('class="top-right"') && renderSrc.includes('iconBtn(Assets.iconCog, "Settings", "go:settings")'));
const settingsHtml = render(fresh().state.screen === "home" ? (() => { const g = fresh(); g.state.screen = "settings"; return g.state; })() : fresh().state, null);
const settings = (() => { const g = fresh(); g.state.screen = "settings"; return render(g.state, null); })();
check("test buttons are labelled and grouped", settings.includes(">Test<") && settings.includes("Test: finish Zone 1") && settings.includes("Test: build next callback"));
check("remove before release is marked in the settings screen", settings.includes("Remove before release"));

const failed = rows.filter((row) => !row.ok);
console.log("\nStar table (d = 0..n)");
for (const line of starTable) console.log(`n=${line.n}: ${line.stars.join(" ")}`);
console.log(`\n${rows.length - failed.length}/${rows.length} checks passed`);
if (failed.length) {
  console.log("Failed:");
  for (const row of failed) console.log("-", row.name, row.detail);
  process.exit(1);
}
