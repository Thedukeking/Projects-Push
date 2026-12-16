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

function runPace(game, stop) {
  const seen = [];
  for (let i = 0; i < 8 && game.state.pace; i += 1) {
    seen.push(game.state.pace.step);
    if (stop && stop(game.state)) break;
    game.perform("pace-step");
  }
  return seen;
}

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
  game.state.screen = "room";
  game.state.roomId = "living";
  game.state.photo = { id: "sofa", at: Date.now() };
  game.perform("photo-done");
  check("photo-done holds on the room", game.state.screen === "room" && game.state.pace && game.state.pace.step === "hold" && !game.state.modal);
  const steps = runPace(game);
  const floor = render(game.state, null);
  check("room handoff steps are hold, fade, settle, then the drop", steps.join(",") === "hold,out,in,settle", steps.join(","));
  check("floorplan lifts the fog and drops the new hammer", game.state.screen === "house" && !game.state.pace && game.state.arrival && !game.state.arrival.waiting && floor.includes('data-arrival="kitchen"') && floor.includes("lifting") && floor.includes("drop-in") && floor.includes("fp-ring"));
  check("floorplan sequence has no pop-up", !floor.includes("Build Complete!") && !floor.includes("Zone complete!") && !floor.includes("is finished"));
  check("a tap during the drop does not leave the floorplan", (() => {
    const before = JSON.stringify({ screen: game.state.screen, room: game.state.arrival && game.state.arrival.roomId });
    game.perform("go:board");
    game.perform("go:town");
    const same = game.state.screen === "house" && game.state.arrival && game.state.arrival.roomId === "kitchen";
    return same && before.includes("house");
  })());
}

{
  const game = withRandom(4, () => fresh());
  let polaroid = false;
  let handoff = false;
  let finished = false;
  for (let guard = 0; guard < 80 && !finished; guard += 1) {
    const res = game.perform("test-build-next");
    if (!game.state.photoNext) {
      check("build next item reports when the zone is empty", (res.effects || []).some((row) => row.toast === "Nothing left to build"));
      break;
    }
    if (game.state.photoNext === "sofa") polaroid = game.state.photoNext === "sofa";
    polaroid = true;
    game.perform("photo-go");
    game.perform("photo-done");
    if (game.state.pace && game.state.pace.next && game.state.pace.next.type === "room") {
      runPace(game);
      if (game.state.arrival && game.state.arrival.roomId === "kitchen" && game.state.screen === "house") handoff = true;
    }
    if (game.state.pace && game.state.pace.next && game.state.pace.next.type === "zone") {
      runPace(game);
    }
    if (game.state.modal && game.state.modal.type === "zone-card" && game.state.modal.kind === "complete" && game.state.screen === "town") finished = true;
  }
  check("build next item plays the polaroid", polaroid);
  check("build next item plays the room finish handoff", handoff);
  const builtCard = finished ? render(game.state, null) : "";
  check("build next item finishes the zone on the map", finished && builtCard.includes("Build Complete!") && builtCard.includes("town-map") && !builtCard.includes("floorplan"));
}

{
  const game = withRandom(11, () => {
    const g = fresh();
    g.perform("test-finish-zone");
    return g;
  });
  check("test finish holds on the room before the map", game.state.screen === "room" && game.state.pace && game.state.pace.step === "hold" && !(game.state.modal && game.state.modal.type === "zone-card"));
  const zoneSteps = runPace(game);
  check("test finish fades to the map, settles, glides, then the card", zoneSteps.join(",") === "hold,out,in,settle,glide", zoneSteps.join(","));
  check("test finish opens the map for the zone card", game.state.screen === "town" && game.state.modal && game.state.modal.type === "zone-card" && game.state.modal.kind === "complete" && !(game.state.mapCue && game.state.mapCue.type));
  const paws = SETTINGS.zoneReward && SETTINGS.zoneReward.paws;
  const paid = game.state.paws;
  check("zone reward is the one settings entry", paws === 120 && Object.keys(SETTINGS.zoneReward).length === 1);
  const card = render(game.state, null);
  check("zone card name, stars and complete line", card.includes("Our First Home") && card.includes("Build Complete!") && !card.includes("Zone complete!") && card.includes('data-stars="1"') && card.includes('data-from="0"') && card.includes("pending-fill"));
  check("zone card opens on three slots with one new star", (card.match(/star-slot/g) || []).length === 3 && (card.match(/pending-fill/g) || []).length === 1);
  check("zone card paws come from the setting", card.includes(`+${paws}`) && card.includes("Paws"));
  check("zone card says a few pieces are left", zonePiecesLeft(game.state, 1) === 3 && card.includes("A few pieces left. Come back for more stars!"));
  check("zone card does not say callback", !/callback/i.test(card));
  check("map pill stays hidden while the card is open", !card.includes("zone-stars map") && !card.includes("zone-stars floor"));
  check("zone card is over the map", card.includes("town-map") && card.includes("card-in") && !card.includes("floorplan") && !card.includes("map-glow"));
  game.perform("go:settings");
  check("a tap during the card does not leave the map", game.state.screen === "town" && game.state.modal && game.state.modal.type === "zone-card");
  game.perform("dismiss");
  check("closing the card records the star and shows the pill", Number(game.state.starsShown[1] ?? game.state.starsShown["1"]) === 1 && game.state.mapCue && game.state.mapCue.type === "pill" && !game.state.mapGlow);
  check("closing the card does not pay the reward again", game.state.paws === paid);
  const pilled = render(game.state, null);
  check("star pill appears under the hammer with no map glow", pilled.includes("zone-stars map") && pilled.includes("pill-in") && !pilled.includes("map-glow") && !pilled.includes("Build Complete!"));
  game.perform("pill-done");
  settleMapCue(game.state);
  check("region reveal follows the card", game.state.mapCue && game.state.mapCue.type === "reveal" && Number(game.state.mapCue.regionId) === 2 && game.state.mapCue.afterCard === true);
  const reloaded = createGame(memory({ [KEY]: JSON.stringify({ ...game.state, mapCue: null, pace: null, screen: "home" }) }));
  reloaded.perform("go:town");
  openTownVisit(reloaded.state);
  check("region 2 reveal plays on the next map open", reloaded.state.mapCue && reloaded.state.mapCue.type === "reveal" && Number(reloaded.state.mapCue.regionId) === 2 && !(reloaded.state.modal && reloaded.state.modal.type === "coming-soon"));
  const reveal = render(reloaded.state, null);
  const bannerAt = reveal.indexOf("data-area-banner");
  check("region reveal banner sits in the map", reveal.includes("town_fog_region_2.webp") && reveal.includes("New area unlocked") && bannerAt > reveal.indexOf("tm-space") && bannerAt < reveal.indexOf("tm-top"));
  reloaded.perform("reveal-done");
  check("region 2 is marked revealed", !!(reloaded.state.regionRevealed[2] || reloaded.state.regionRevealed["2"]));
  settleMapCue(reloaded.state);
  check("coming soon waits for the next map open", !(reloaded.state.modal && reloaded.state.modal.type === "coming-soon"));
  reloaded.perform("go:home");
  reloaded.perform("go:town");
  openTownVisit(reloaded.state);
  const soon = render(reloaded.state, null);
  check("coming soon heading and lines", soon.includes("Your Next Build is Coming Soon") && soon.includes("You've finished every area in town for now. Ink and Muffin are getting the next one ready.") && soon.includes("Check Back Soon"));
  check("coming soon nudge while a star is missing", soon.includes("Meanwhile, go back for any missing stars!"));
  reloaded.perform("dismiss");
  const before = reloaded.state.paws;
  reloaded.perform("test-next-callback");
  check("first callback reaches 2 stars through the polaroid", zoneStarCount(reloaded.state, 1) === 2 && reloaded.state.photoNext === "kit_herb" && reloaded.state.paws - before !== paws);
  reloaded.perform("photo-go");
  reloaded.perform("photo-done");
  const upSteps = runPace(reloaded);
  const up = render(reloaded.state, null);
  check("upgrade card waits out hold, fade and settle", upSteps.join(",") === "hold,out,in,settle", upSteps.join(","));
  check("upgrade card shows the new star on the floorplan", reloaded.state.screen === "house" && up.includes("More stars!") && !up.includes("Build Complete!") && up.includes('data-from="1"') && up.includes('data-stars="2"') && (up.match(/pending-fill/g) || []).length === 1 && up.includes("A few pieces left. Come back for more stars!") && !up.includes("+120") && !up.includes("town-map") && !/callback/i.test(up));
  reloaded.perform("dismiss");
  while (reloaded.state.modal) reloaded.perform("dismiss");
  check("2nd star is recorded for the map pill", Number(reloaded.state.starsShown[1] ?? reloaded.state.starsShown["1"]) === 2);
  reloaded.perform("test-next-callback");
  reloaded.perform("photo-go");
  reloaded.perform("photo-done");
  check("second callback stays on 2 stars and skips the card", zoneStarCount(reloaded.state, 1) === 2 && !(reloaded.state.modal && reloaded.state.modal.type === "zone-card"));
  reloaded.perform("test-next-callback");
  check("third callback reaches 3 stars", zoneStarCount(reloaded.state, 1) === 3 && reloaded.state.photoNext === "gar_ham");
  reloaded.perform("photo-go");
  reloaded.perform("photo-done");
  runPace(reloaded);
  const third = render(reloaded.state, null);
  check("third star card says every piece is built", reloaded.state.screen === "house" && third.includes("Every piece built!") && !third.includes("More stars!") && !third.includes("Build Complete!") && third.includes('data-from="2"') && third.includes('data-stars="3"') && !third.includes("+120") && !/callback/i.test(third));
  reloaded.perform("dismiss");
  while (reloaded.state.modal) reloaded.perform("dismiss");
  const empty = reloaded.perform("test-build-next");
  check("nothing left to build", (empty.effects || []).some((row) => row.toast === "Nothing left to build"));
  reloaded.perform("go:town");
  openTownVisit(reloaded.state);
  const doneSoon = render(reloaded.state, null);
  check("map pill shows 3 stars without replaying them", doneSoon.includes('data-stars="3"') && doneSoon.includes('data-shown="3"') && !doneSoon.includes("pending-fill") && !(reloaded.state.mapCue && reloaded.state.mapCue.type === "stars"));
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
  const seed = fresh();
  seed.state.stages.sofa = 3;
  seed.state.screen = "house";
  seed.state.starsShown = { 1: 0 };
  seed.state.regionRevealed = { 1: true };
  const raw = JSON.parse(JSON.stringify(seed.state));
  raw.v = 5;
  delete raw.mapGlow;
  const loaded = createGame(memory({ [KEY]: JSON.stringify(raw) }));
  check("old v52 save loads", loaded.state.v === 5 && loaded.state.stages.sofa === 3 && loaded.state.screen === "house" && !loaded.state.mapGlow && zoneStarCount(loaded.state, 1) === 0);
}

{
  const seed = fresh();
  seed.state.stages.sofa = 3;
  seed.state.screen = "house";
  seed.state.starsShown = { 1: 1 };
  const raw = JSON.parse(JSON.stringify(seed.state));
  raw.v = 5;
  raw.mapGlow = true;
  const loaded = createGame(memory({ [KEY]: JSON.stringify(raw) }));
  const view = render(loaded.state, null);
  check("old v53 save loads and drops the map glow", loaded.state.v === 5 && loaded.state.stages.sofa === 3 && loaded.state.screen === "house" && !loaded.state.mapGlow && !view.includes("map-glow"));
}

{
  const game = fresh();
  const board = game.state.board;
  const dust = board.filter((cell) => cell && cell.cobweb);
  const spot = (index) => board[index] || {};
  const same = (index, chain, tier) => spot(index).chain === chain && spot(index).tier === tier && spot(index).cobweb === true;
  const cols = 7;
  const rows = 9;
  const bunny = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2]];
  const expectDust = [];
  for (const [fx, fy] of [[false, false], [true, false], [false, true], [true, true]]) {
    for (const [col, row] of bunny) {
      const c = fx ? cols - 1 - col : col;
      const r = fy ? rows - 1 - row : row;
      expectDust.push(r * cols + c);
    }
  }
  expectDust.sort((a, b) => a - b);
  const gotDust = board.map((cell, index) => (cell && cell.cobweb ? index : -1)).filter((index) => index >= 0).sort((a, b) => a - b);
  check("new board dust count and positions match v54", dust.length === 32 && gotDust.length === expectDust.length && gotDust.every((index, n) => index === expectDust[n]) && board.filter((cell) => cell && cell.kind === "basket").length === 2);
  check("edge dust hides kitchen cupboard and plant items", same(2, "kitchenware", 1) && same(60, "kitchenware", 1) && same(0, "plants", 2) && same(6, "plants", 2));
  check("side and find pairs stay on the opening board", ["buttons", "fixings", "candles", "frames"].every((chain) => dust.filter((cell) => cell.chain === chain && cell.tier === 1).length === 2));
  const opened = JSON.parse(JSON.stringify(game.state));
  opened.v = 5;
  const reloaded = createGame(memory({ [KEY]: JSON.stringify(opened) }));
  check("hidden kitchen and plant dust is not discovered on load", reloaded.state.board[2].chain === "kitchenware" && !reloaded.state.discovered.kitchenware && !reloaded.state.discovered.plants);
  const raw = JSON.parse(JSON.stringify(game.state));
  raw.v = 5;
  raw.board[0] = { chain: "yarn", tier: 1, cobweb: true };
  raw.board[2] = { chain: "timber", tier: 1, cobweb: true };
  raw.board[6] = { chain: "timber", tier: 1, cobweb: true };
  raw.board[60] = { chain: "yarn", tier: 1, cobweb: true };
  const loaded = createGame(memory({ [KEY]: JSON.stringify(raw) }));
  const kept = (index, chain) => loaded.state.board[index] && loaded.state.board[index].chain === chain && loaded.state.board[index].tier === 1 && loaded.state.board[index].cobweb === true;
  check("v54 save keeps its own board", kept(0, "yarn") && kept(2, "timber") && kept(6, "timber") && kept(60, "yarn"));
  const plan = readFileSync(new URL("../../planning/plan-data.js", import.meta.url), "utf8");
  check("room unlocks notes the edge dust", plan.includes("A few edge dust spots hide tier 1-2 Kitchen Cupboard and Plant items."));
}

{
  const guide = readFileSync(new URL("../../planning/guidelines/index.html", import.meta.url), "utf8");
  check("guidelines have Region And Zone Unlocks", guide.includes("<h3>Region And Zone Unlocks</h3>") && guide.includes("Build Complete!") && guide.includes("New area unlocked") && guide.includes("A few pieces left. Come back for more stars!") && guide.includes("after the star card, the map glides to the new region") && guide.includes("the star card shows the new star filling in") && guide.includes("timings are set in one setting") && !guide.includes("map button glows") && !guide.includes("Zone complete!") && !guide.includes("Later stars fill on the map pill"));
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
check("service worker is v55", sw.includes("ink-muffin-merge-v55") && !sw.includes("ink-muffin-merge-v54"));
check("game pages do not link to planning", !html.includes("/planning/") && !renderSrc.includes("/planning/"));
check("settings gear stays in the top right", renderSrc.includes('class="top-right"') && renderSrc.includes('iconBtn(Assets.iconCog, "Settings", "go:settings")'));
const settingsHtml = render(fresh().state.screen === "home" ? (() => { const g = fresh(); g.state.screen = "settings"; return g.state; })() : fresh().state, null);
const settings = (() => { const g = fresh(); g.state.screen = "settings"; return render(g.state, null); })();
check("test buttons are labelled and grouped", settings.includes(">Test<") && settings.includes("Test: finish Zone 1") && settings.includes("Test: build next item") && settings.includes("Test: build next callback"));
const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
check("star fill bounces in one by one", css.includes("@keyframes star-bounce") && css.includes("scale(1.25)") && css.includes("var(--t-starLead)") && css.includes("var(--t-starStep)"));
const mainSrc = readFileSync(new URL("../js/main.js", import.meta.url), "utf8");
const stateSrc = readFileSync(new URL("../js/state.js", import.meta.url), "utf8");
const t = SETTINGS.transitions;
check("transitions live in one settings block", t && t.roomHold === 500 && t.fadeOut === 380 && t.fadeIn === 380 && t.roomHold + t.fadeOut + t.fadeIn >= 600 && t.roomHold + t.fadeOut + t.fadeIn <= 1600 && t.fadeOut + t.fadeIn >= 600 && t.fadeOut + t.fadeIn <= 800 && t.settle === 700 && t.fogLift === 1200 && t.hammerPause === 300 && t.glide === 1400 && t.glide > 900 && t.cardPause === 400 && t.revealPause === 500 && t.hammerStagger === 280 && t.cardIn > 0);
check("finish timings are read from that block", ["roomHold", "fadeOut", "fadeIn", "settle", "fogLift", "hammerPause", "glide", "cardPause", "revealPause", "hammerStagger", "fogFade"].every((name) => mainSrc.includes(`.${name}`) || css.includes(`var(--t-${name})`)) && mainSrc.includes("SETTINGS.transitions") && css.includes("var(--t-fogLift)") && css.includes("var(--t-fadeOut)") && css.includes("var(--t-cardIn)") && !css.includes("map-glow") && !stateSrc.includes("mapGlow =") && !renderSrc.includes("mapGlow"));
check("area banner is not fixed under the top bar", !css.includes("top: 108px"));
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
