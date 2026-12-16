import { Assets, applyAssetVars } from "./assets.js";
import { createAudio } from "./audio.js";
import { PHOTO_COUNT_MS, PHOTO_MS, TOWN_MAP, applyRecolour, figures, fitVisibleIcons, noteRegionUnlocks, openTownVisit, openingFocus, regionMapPoint, render, revealBannerAnchor, revealStartPoint, setStripPage, settleMapCue, townLayerSrcs, zoneMapPoint } from "./render.js";
import { SETTINGS, fmt } from "./settings.js";
import { createGame, inputLocked, jarIndex } from "./state.js";

applyAssetVars();
applyTransitionVars();

function applyTransitionVars() {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(SETTINGS.transitions)) {
    if (typeof value === "number") root.style.setProperty(`--t-${key}`, `${value}ms`);
  }
}
const layout = await fetch(new URL("../layout.json", import.meta.url)).then((res) => res.json());
// The old floorplan positions (map/rooms.json) are archived; the floorplan page has its own disc positions.
const mapRooms = null;
const game = createGame();
const audio = createAudio(() => ({ sound: game.state.sound, music: game.state.music }));

const stage = document.getElementById("stage");
const frame = document.getElementById("frame");
const live = document.getElementById("live");
let toasts = [];
let drag = null;
let suppressClick = false;
let lastPets = null;
let stripGesture = null;

function fit() {
  const safe = document.getElementById("safe");
  const rect = safe.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return;
  // Height stays 844. Width follows the phone, clamped, and the scale fills the height.
  let logicalW = 844 * (rect.width / rect.height);
  logicalW = Math.max(360, Math.min(450, logicalW));
  let scale = rect.height / 844;
  if (logicalW * scale > rect.width) scale = rect.width / logicalW;
  stage.style.width = `${logicalW}px`;
  frame.style.width = `${logicalW * scale}px`;
  frame.style.height = `${844 * scale}px`;
  stage.style.transform = `scale(${scale})`;
}

function fitScene() {
  const fitBox = stage.querySelector(".scene-fit");
  const sceneFrame = stage.querySelector(".scene-frame");
  const scene = fitBox && fitBox.querySelector(".scene");
  if (!fitBox || !sceneFrame || !scene) return;
  const scale = Math.min(fitBox.clientWidth / 390, fitBox.clientHeight / 634);
  sceneFrame.style.width = `${390 * scale}px`;
  sceneFrame.style.height = `${634 * scale}px`;
  scene.style.transform = `scale(${scale})`;
}

function fitBoard() {
  const grid = stage.querySelector(".grid");
  const wrap = stage.querySelector(".boardwrap");
  if (!grid || !wrap) return;
  const box = getComputedStyle(wrap);
  const padX = parseFloat(box.paddingLeft) + parseFloat(box.paddingRight);
  const padY = parseFloat(box.paddingTop) + parseFloat(box.paddingBottom);
  const availW = Math.max(120, wrap.clientWidth - padX);
  const availH = Math.max(120, wrap.clientHeight - padY);
  const count = grid.querySelectorAll(":scope > .cell").length || 42;
  const cols = count % 7 === 0 ? 7 : 6;
  const rows = Math.max(1, Math.round(count / cols));
  const cell = Math.max(28, Math.floor(Math.min(availW / cols, availH / rows)));
  stage.style.setProperty("--gridw", `${cell * cols}px`);
  grid.style.width = `${cell * cols}px`;
  grid.style.height = `${cell * rows}px`;
  grid.style.transform = "none";
  grid.style.gridTemplateColumns = `repeat(${cols}, ${cell}px)`;
  grid.style.gridTemplateRows = `repeat(${rows}, ${cell}px)`;
  grid.querySelectorAll(":scope > .cell").forEach((node) => {
    node.style.width = `${cell}px`;
    node.style.height = `${cell}px`;
  });
}

let idleTimer = 0;

// Idle prompts take turns: a merge wobble, then (when orders sit off screen) a nudge of the order strip.
let idleTurn = 0;
let stripSwiped = false;
let fillableHidden = new Set();

function hiddenOrders() {
  const strip = stage.querySelector(".ostrip");
  if (!strip) return null;
  const pages = Number(strip.dataset.pages) || 1;
  if (pages < 2) return null;
  const orders = game.state.orders || [];
  const board = game.state.board || [];
  const list = [];
  orders.forEach((order, index) => {
    if (!order || Math.floor(index / 2) === stripPage) return;
    const want = order.items.filter((ask) => !ask.got);
    const used = new Set();
    const fillable = want.length > 0 && want.every((ask) => {
      const at = board.findIndex((cell, spot) => !used.has(spot) && cell && !cell.kind && !cell.cobweb && cell.chain === ask.chain && cell.tier === ask.tier);
      if (at < 0) return false;
      used.add(at);
      return true;
    });
    list.push({ index, fillable, key: `${order.piece || order.id || index}:${want.map((ask) => ask.chain + ask.tier).join(",")}` });
  });
  return { strip, list };
}

// The strip glides far enough to show a good part of the next order, rests, then eases home.
let nudging = null;

function nudgeOrders(info) {
  const target = info.list.find((row) => row.fillable) || info.list[0];
  if (!target) return false;
  if (nudging && nudging.strip.isConnected) return true;
  const strip = info.strip;
  const card = strip.querySelector(".order");
  if (!card) return false;
  const right = Math.floor(target.index / 2) > stripPage;
  const gap = parseFloat(getComputedStyle(strip).columnGap) || 0;
  const shift = (right ? 1 : -1) * Math.round(card.offsetWidth * 0.62 + gap);
  const base = stripPage * stripStep(strip);
  const OUT = 520;
  const HOLD = 700;
  const BACK = 640;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const run = { strip, stopped: false };
  const stop = () => {
    if (run.stopped) return;
    run.stopped = true;
    strip.removeEventListener("pointerdown", stop);
    strip.style.scrollSnapType = "";
    if (nudging === run) nudging = null;
  };
  nudging = run;
  strip.style.scrollSnapType = "none";
  strip.addEventListener("pointerdown", stop);
  const start = performance.now();
  const frame = (now) => {
    if (run.stopped || !strip.isConnected) {
      stop();
      return;
    }
    const t = now - start;
    let off = 0;
    if (t < OUT) off = shift * easeOut(t / OUT);
    else if (t < OUT + HOLD) off = shift;
    else if (t < OUT + HOLD + BACK) off = shift * (1 - easeInOut((t - OUT - HOLD) / BACK));
    else {
      strip.scrollLeft = base;
      stop();
      return;
    }
    strip.scrollLeft = base + off;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  const dots = info.strip.parentElement && info.strip.parentElement.querySelector(".odots");
  if (dots) {
    dots.classList.remove("pulse");
    void dots.offsetWidth;
    dots.classList.add("pulse");
    setTimeout(() => dots.classList.remove("pulse"), 950);
  }
  return true;
}

// Called on each redraw: an off-screen order that has just become fillable gets a nudge straight away.
function checkFillable() {
  const info = hiddenOrders();
  const now = new Set(info ? info.list.filter((row) => row.fillable).map((row) => row.key) : []);
  const fresh = [...now].some((key) => !fillableHidden.has(key));
  fillableHidden = now;
  if (fresh && info && !game.state.modal) setTimeout(() => {
    const again = hiddenOrders();
    if (again && again.list.some((row) => row.fillable)) nudgeOrders(again);
  }, 350);
}

function wobblePair() {
  const groups = new Map();
  stage.querySelectorAll(".grid .cell[data-drag]").forEach((cell) => {
    const key = cell.dataset.hl || "";
    if (!key.startsWith("pair-")) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(cell);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    list[0].classList.add("wiggle");
    list[1].classList.add("wiggle");
    return true;
  }
  return false;
}

function armIdle() {
  clearTimeout(idleTimer);
  stage.querySelectorAll(".cell.wiggle").forEach((node) => node.classList.remove("wiggle"));
  const screen = game.state.screen;
  if (screen !== "board") return;
  const step = () => {
    if (game.state.modal || drag) {
      idleTimer = setTimeout(step, 5000);
      return;
    }
    stage.querySelectorAll(".cell.wiggle").forEach((node) => node.classList.remove("wiggle"));
    const info = hiddenOrders();
    const canNudge = info && info.list.length && (!stripSwiped || info.list.some((row) => row.fillable));
    const nudgeTurn = idleTurn % 2 === 1;
    idleTurn += 1;
    if (canNudge && (nudgeTurn || !wobblePair())) nudgeOrders(info);
    else if (!nudgeTurn || !canNudge) wobblePair();
    idleTimer = setTimeout(step, 5000);
  };
  idleTimer = setTimeout(step, 5000);
}

function playFanfare(who, line) {
  const wrap = stage.querySelector(`.avatar-wrap[data-who="${who}"]`);
  if (!wrap) return;
  const photo = wrap.querySelector("img");
  if (photo) {
    photo.src = Assets.cheer(who);
    photo.onerror = () => { photo.onerror = null; photo.src = Assets.avatar(who, "happy"); };
  }
  wrap.classList.add("fanfare");
  const say = document.createElement("div");
  say.className = "cheer-bubble";
  say.textContent = line || "Thank You!";
  stage.appendChild(say);
  const orders = stage.querySelector(".orders");
  const bar = stage.querySelector(".top");
  if (orders) {
    const stageBox = stage.getBoundingClientRect();
    const ob = orders.getBoundingClientRect();
    const scale = stageBox.width / (stage.offsetWidth || 390) || 1;
    const barBottom = bar ? (bar.getBoundingClientRect().bottom - stageBox.top) / scale : 48;
    const mid = (ob.left - stageBox.left + ob.width / 2) / scale;
    say.style.left = `${mid}px`;
    say.style.top = `${barBottom + 6}px`;
  }
  for (let i = 0; i < 4; i += 1) {
    const heart = document.createElement("i");
    heart.className = "heart";
    heart.style.setProperty("--i", String(i));
    wrap.appendChild(heart);
  }
  setTimeout(() => {
    wrap.classList.remove("fanfare");
    say.remove();
    wrap.querySelectorAll(".heart").forEach((node) => node.remove());
    if (photo) photo.src = Assets.avatar(who, "happy");
  }, 1900);
}

function playPetCheer() {
  stage.querySelectorAll(".edge-pet").forEach((img) => {
    const who = img.classList.contains("muffin") ? "muffin" : "ink";
    const back = img.src;
    img.classList.add("excited");
    img.src = Assets.avatar(who, "excited");
    setTimeout(() => {
      img.classList.remove("excited");
      img.src = back;
    }, 1200);
  });
}

// The order strip shows two cards at a time. With more orders it pages sideways, and the page survives re-renders.
let stripPage = 0;
let stripScreen = "";
let stripNudge = 0;

function stripStep(strip) {
  const gap = parseFloat(getComputedStyle(strip).columnGap) || 0;
  return strip.clientWidth + gap;
}

function markDots(strip) {
  const dots = strip.parentElement && strip.parentElement.querySelectorAll(".odots i");
  if (!dots || !dots.length) return;
  dots.forEach((dot, index) => dot.classList.toggle("on", index === stripPage));
}

function wireStrip() {
  const strip = stage.querySelector(".ostrip");
  if (stripScreen !== game.state.screen) {
    stripScreen = game.state.screen;
    stripPage = 0;
  }
  if (!strip) return;
  const pages = Number(strip.dataset.pages) || 1;
  stripPage = Math.min(stripPage, pages - 1);
  strip.scrollLeft = stripPage * stripStep(strip);
  markDots(strip);
  const swiped = () => { stripSwiped = true; };
  strip.addEventListener("touchstart", swiped, { passive: true });
  strip.addEventListener("wheel", swiped, { passive: true });
  strip.addEventListener("pointerdown", swiped, { passive: true });
  strip.addEventListener("scroll", () => {
    const page = Math.max(0, Math.min(pages - 1, Math.round(strip.scrollLeft / stripStep(strip))));
    if (page !== stripPage) {
      stripPage = page;
      markDots(strip);
    }
  }, { passive: true });
}

function nudgeStrip(x, y) {
  const strip = stage.querySelector(".ostrip");
  if (!strip || (Number(strip.dataset.pages) || 1) < 2) return;
  const box = strip.getBoundingClientRect();
  if (y < box.top || y > box.bottom) return;
  const edge = Math.min(36, box.width * 0.18);
  let dir = 0;
  if (x < box.left + edge) dir = -1;
  else if (x > box.right - edge) dir = 1;
  if (!dir) return;
  const now = Date.now();
  if (now - stripNudge < 650) return;
  const pages = Number(strip.dataset.pages) || 1;
  const next = Math.max(0, Math.min(pages - 1, stripPage + dir));
  if (next === stripPage) return;
  stripNudge = now;
  stripPage = next;
  strip.scrollTo({ left: next * stripStep(strip), behavior: "smooth" });
  markDots(strip);
}

// A fresh piece plays a pop on its image. If that image was still decoding when the pop started,
// some browsers keep the finished frame blank until the next repaint. Clearing the pop class once
// it has run forces that repaint, and a timer covers a pop whose end event never arrives.
function settlePops() {
  stage.querySelectorAll(".cell.pop").forEach((cell) => {
    const done = () => {
      if (!cell.isConnected) return;
      cell.classList.remove("pop", "pop-hi");
      const image = cell.querySelector(".icon-fit img");
      if (image) image.style.animation = "none";
    };
    const image = cell.querySelector(".icon-fit img");
    if (image) image.addEventListener("animationend", done, { once: true });
    setTimeout(done, 650);
  });
}

// Every piece and generator image is fetched and decoded up front, so a new drop never waits on its art.
function warmArt() {
  const seen = new Set();
  for (const id of Object.keys(SETTINGS.chains)) {
    const def = SETTINGS.chains[id];
    for (let tier = 1; tier <= def.names.length; tier++) {
      const src = Assets.chain(id, tier);
      if (src.startsWith("data:") || seen.has(src)) continue;
      seen.add(src);
      const image = new Image();
      image.src = src;
      if (image.decode) image.decode().catch(() => {});
    }
  }
}

// ---- Generator produce: a small squash, then the new piece pops out and arcs to its square, landing with a bounce.
// The piece is real from the moment it is made. Only its picture is held back while the copy flies, and every
// path ends by clearing that hold, so a piece never stays invisible.
const arriving = [];

function reducedMotion() {
  return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

function arrivalNode(index) {
  const grid = stage.querySelector(".grid");
  const cell = grid && grid.children[index];
  return cell ? cell.querySelector(".icon-fit") || cell.querySelector("img") : null;
}

function holdArrivals() {
  const now = Date.now();
  for (let i = arriving.length - 1; i >= 0; i -= 1) {
    if (arriving[i].until <= now) {
      // An expired hold is over: make sure its piece is shown, even if its landing never ran.
      const over = arriving[i];
      const stillHeld = arriving.some((other) => other !== over && other.index === over.index && other.until > now);
      const node = stillHeld ? null : arrivalNode(over.index);
      if (node) node.style.visibility = "";
      arriving.splice(i, 1);
    }
  }
  for (const hold of arriving) {
    if (stage.dataset.screen !== hold.screen) continue;
    const node = arrivalNode(hold.index);
    if (node) node.style.visibility = "hidden";
  }
}

function launchSpawn(effect, screen) {
  if (effect.spawnFrom == null || effect.spawn == null || reducedMotion()) return;
  const grid = stage.querySelector(".grid");
  const from = grid && grid.children[effect.spawnFrom];
  const to = grid && grid.children[effect.spawn];
  const art = to && (to.querySelector(".icon-fit") || to.querySelector("img"));
  if (!from || !to || !art || !art.animate) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const dx = b.left - a.left;
  const dy = b.top - a.top;
  const lift = Math.min(46, 18 + Math.hypot(dx, dy) * 0.16);
  // A spill (Toolbox, Sewing Tin) staggers its pieces with spawnDelay.
  const wait = Math.max(0, effect.spawnDelay || 0);
  const hold = { index: effect.spawn, screen, until: Date.now() + 520 + wait, done: false };
  arriving.push(hold);
  art.style.visibility = "hidden";
  const generator = from.querySelector(":scope > img");
  if (generator) {
    generator.animate([
      { transform: "scale(1, 1)" },
      { transform: "scale(1.12, 0.86)", offset: 0.45 },
      { transform: "scale(1, 1)" },
    ], { duration: 110, easing: "ease-out" });
  }
  const copy = art.cloneNode(true);
  copy.style.visibility = "visible";
  const ghost = document.createElement("div");
  ghost.className = "spawn-fly";
  ghost.style.left = a.left + "px";
  ghost.style.top = a.top + "px";
  ghost.style.width = a.width + "px";
  ghost.style.height = a.height + "px";
  ghost.appendChild(copy);
  document.body.appendChild(ghost);
  const finish = () => {
    if (hold.done) return;
    hold.done = true;
    ghost.remove();
    const at = arriving.indexOf(hold);
    if (at >= 0) arriving.splice(at, 1);
    const node = arrivalNode(hold.index);
    if (!node) return;
    node.style.visibility = "";
    if (stage.dataset.screen === hold.screen && node.classList.contains("icon-fit") && node.animate) {
      node.animate([
        { transform: "scale(1)" },
        { transform: "scale(1.14)", offset: 0.4 },
        { transform: "scale(0.96)", offset: 0.7 },
        { transform: "scale(1)" },
      ], { duration: 110, easing: "ease-out" });
    }
  };
  const fly = ghost.animate([
    { transform: "translate(0px, 0px) scale(0.5)", easing: "ease-out" },
    { transform: "translate(" + dx * 0.5 + "px, " + (dy * 0.5 - lift) + "px) scale(1.12)", offset: 0.45, easing: "ease-in" },
    { transform: "translate(" + dx + "px, " + dy + "px) scale(1)" },
  ], { duration: 250, delay: 70 + wait, fill: "both" });
  fly.onfinish = finish;
  fly.oncancel = finish;
  setTimeout(finish, 520 + wait);
}

// Map and floorplan sequences. A redraw must not restart a glide that is already running.
let cueToken = "";
let cueTimers = [];
let arrivalToken = "";
let arrivalTimers = [];
let chimeKey = "";
let bootedTown = false;
let scriptedGlide = false;
let paceKey = "";
let paceTimer = 0;

function clearTimers(list) {
  for (const id of list) clearTimeout(id);
  list.length = 0;
}

function after(list, ms, fn) {
  const id = setTimeout(fn, ms);
  list.push(id);
  return id;
}

function glideMapTo(fx, fy, ms, done) {
  const box = mapBox();
  const finish = () => {
    scriptedGlide = false;
    if (done) done();
  };
  if (!box || !(mapScale > 0)) {
    finish();
    return;
  }
  const s = mapScale;
  const x0 = mapPan.x;
  const y0 = mapPan.y;
  const wantX = box.vw / 2 - fx * TOWN_MAP.w * s;
  const wantY = box.vh / 2 - fy * TOWN_MAP.h * s;
  placeMap(box, wantX, wantY, s);
  const destX = mapPan.x;
  const destY = mapPan.y;
  placeMap(box, x0, y0, s);
  if (reducedMotion() || Math.hypot(destX - x0, destY - y0) < 2) {
    placeMap(box, destX, destY, s);
    finish();
    return;
  }
  scriptedGlide = true;
  const t0 = performance.now();
  const step = (now) => {
    const live = mapBox();
    if (!live || game.state.screen !== "town") {
      scriptedGlide = false;
      return;
    }
    const t = Math.min(1, (now - t0) / Math.max(1, ms));
    // Gentler than the old smoothstep: slow to leave and slow to arrive.
    const e = t < 0.5 ? 16 * t * t * t * t * t : 1 - ((-2 * t + 2) ** 5) / 2;
    placeMap(live, x0 + (destX - x0) * e, y0 + (destY - y0) * e, s);
    if (t < 1) mapGlide = requestAnimationFrame(step);
    else finish();
  };
  cancelAnimationFrame(mapGlide);
  mapGlide = requestAnimationFrame(step);
}

function prepareTownPresentation() {
  if (!bootedTown) {
    bootedTown = true;
    if (game.state.screen === "town") game.state.townVisit = (Number(game.state.townVisit) || 0) + 1;
  }
  if (game.state.screen !== "town") return;
  openTownVisit(game.state);
  settleMapCue(game.state);
  if (!game.state.mapCue && !game.state.modal && (game.state.queue || []).length) game.perform("flush-queue");
}

// Puts the area banner over the revealed region, in map coordinates, then pulls it back on screen.
function placeAreaBanner() {
  const banner = stage.querySelector("[data-area-banner]");
  const box = mapBox();
  const cue = game.state.mapCue;
  if (!banner || !box || !mapPan || !cue || cue.type !== "reveal" || (!cue.clearing && !cue.banner)) return;
  const anchor = revealBannerAnchor(cue.regionId);
  const mw = box.space.clientWidth || TOWN_MAP.w * (mapScale || 1);
  const mh = box.space.clientHeight || TOWN_MAP.h * (mapScale || 1);
  const cx = anchor.x * mw;
  banner.style.left = cx + "px";
  banner.style.top = "0px";
  const bw = banner.offsetWidth || 220;
  const bh = banner.offsetHeight || 40;
  const gap = 10;
  const hammerTop = anchor.y * mh - 22;
  let top = anchor.above ? hammerTop - gap - bh : anchor.y * mh - bh / 2;
  let left = cx;
  const margin = 8;
  const topLimit = 56;
  const bottomLimit = box.vh - 88;
  const minLeft = margin + bw / 2 - mapPan.x;
  const maxLeft = box.vw - margin - bw / 2 - mapPan.x;
  const minTop = topLimit - mapPan.y;
  const maxTop = bottomLimit - bh - mapPan.y;
  if (minLeft <= maxLeft) left = Math.min(maxLeft, Math.max(minLeft, left));
  else left = minLeft;
  if (minTop <= maxTop) top = Math.min(maxTop, Math.max(minTop, top));
  else top = minTop;
  banner.style.left = left + "px";
  banner.style.top = top + "px";
}

function armZoneGlide() {
  const cue = game.state.mapCue;
  const target = zoneMapPoint(cue.zoneId);
  glideMapTo(target.x, target.y, SETTINGS.transitions.glide, () => {});
}

function armReveal() {
  const cue = game.state.mapCue;
  const target = regionMapPoint(cue.regionId);
  // A reveal that follows the zone card already paused for the pill. A map-open reveal settles first.
  const lead = cue.afterCard || reducedMotion() ? 0 : SETTINGS.transitions.settle;
  after(cueTimers, lead, () => {
    if (game.state.screen !== "town" || !game.state.mapCue || game.state.mapCue.type !== "reveal") return;
    glideMapTo(target.x, target.y, SETTINGS.transitions.glide, () => playReveal(cue));
  });
}

function playReveal(cue) {
  if (game.state.screen !== "town" || !game.state.mapCue || game.state.mapCue.type !== "reveal") return;
  const t = SETTINGS.transitions;
  const reduce = reducedMotion();
  game.state.mapCue.clearing = true;
  const fog = stage.querySelector(`.tm-region[data-region="${cue.regionId}"]`);
  if (fog) fog.classList.add("clearing");
  audio.play("reveal");
  placeAreaBanner();
  const hammers = [...stage.querySelectorAll(".tm-disc.reveal-hammer")];
  const dropAt = reduce ? 0 : t.fogFade;
  hammers.forEach((disc, i) => {
    after(cueTimers, reduce ? 0 : dropAt + i * t.hammerStagger, () => {
      if (!game.state.mapCue || game.state.mapCue.type !== "reveal") return;
      game.state.mapCue.dropped = i + 1;
      disc.classList.remove("hold-out");
      disc.classList.add("drop-in");
      const box = mapBox();
      if (box && mapPan) placeMap(box, mapPan.x, mapPan.y, mapScale);
      audio.play("pop");
      after(cueTimers, reduce ? 0 : Math.round(t.hammerBounce * 0.45), () => audio.play("lucky"));
    });
  });
  const lastLand = hammers.length ? dropAt + (hammers.length - 1) * t.hammerStagger + t.hammerBounce : dropAt;
  const bannerAt = reduce ? 0 : lastLand;
  after(cueTimers, bannerAt, () => {
    if (!game.state.mapCue || game.state.mapCue.type !== "reveal") return;
    game.state.mapCue.banner = true;
    const banner = stage.querySelector("[data-area-banner]");
    if (banner) banner.classList.add("show");
    placeAreaBanner();
  });
  after(cueTimers, reduce ? 0 : bannerAt + t.banner, () => {
    if (!game.state.mapCue || game.state.mapCue.type !== "reveal") return;
    handle(game.perform("reveal-done"));
  });
}

function armMapCue() {
  if (game.state.screen !== "town") {
    if (cueToken) {
      clearTimers(cueTimers);
      if (!scriptedGlide) cancelAnimationFrame(mapGlide);
      cueToken = "";
    }
    return;
  }
  const cue = game.state.mapCue;
  if (!cue || cue.type === "reveal-check") {
    if (cueToken) {
      clearTimers(cueTimers);
      cueToken = "";
    }
    return;
  }
  // The zone glide waits until the map has faded in and settled. The card follows on its own timer.
  if (cue.type === "zone" && game.state.pace && game.state.pace.step !== "glide") return;
  const token = `${cue.type}:${cue.zoneId || ""}:${cue.regionId || ""}:${game.state.townVisit || 0}`;
  if (token === cueToken) return;
  clearTimers(cueTimers);
  if (!scriptedGlide) cancelAnimationFrame(mapGlide);
  cueToken = token;
  if (cue.type === "zone") armZoneGlide();
  else if (cue.type === "reveal") armReveal();
  else if (cue.type === "pill") {
    after(cueTimers, reducedMotion() ? 0 : SETTINGS.transitions.revealPause, () => {
      if (!game.state.mapCue || game.state.mapCue.type !== "pill") return;
      handle(game.perform("pill-done"));
    });
  }
}

function armFloorplan() {
  const arrival = game.state.arrival;
  if (game.state.screen !== "house" || !arrival || arrival.waiting) {
    if (!arrival) arrivalToken = "";
    return;
  }
  const key = String(arrival.at);
  if (key === arrivalToken) return;
  clearTimers(arrivalTimers);
  arrivalToken = key;
  const t = SETTINGS.transitions;
  const dropAt = t.fogLift + t.hammerPause;
  const sparkAt = dropAt + Math.round(t.hammerDrop * 0.55);
  const doneAt = dropAt + t.hammerDrop + t.ringMove;
  after(arrivalTimers, reducedMotion() ? 0 : dropAt, () => audio.play("pop"));
  after(arrivalTimers, reducedMotion() ? 0 : sparkAt, () => audio.play("lucky"));
  after(arrivalTimers, reducedMotion() ? 0 : doneAt, () => {
    if (game.state.arrival && String(game.state.arrival.at) === key) handle(game.perform("arrival-done"));
  });
}

function paceWait(step) {
  const t = SETTINGS.transitions;
  if (step === "hold") return t.roomHold;
  if (step === "out") return t.fadeOut;
  if (step === "in") return t.fadeIn;
  if (step === "settle") return t.settle;
  if (step === "glide") return t.glide + t.cardPause;
  return 0;
}

function armPace() {
  const pace = game.state.pace;
  if (!pace) {
    paceKey = "";
    clearTimeout(paceTimer);
    return;
  }
  const key = `${pace.step}:${pace.at}`;
  if (key === paceKey) return;
  paceKey = key;
  clearTimeout(paceTimer);
  const reduce = reducedMotion();
  paceTimer = setTimeout(() => {
    if (!game.state.pace || `${game.state.pace.step}:${game.state.pace.at}` !== key) return;
    handle(game.perform(reduce ? "pace-finish" : "pace-step"));
  }, reduce ? 0 : paceWait(pace.step));
}

function armZoneChime() {
  const modal = game.state.modal;
  if (!modal || modal.type !== "zone-card") return;
  const key = String(modal.at);
  if (key === chimeKey) return;
  chimeKey = key;
  const stars = Math.max(0, Math.min(3, Number(modal.stars) || 0));
  const from = Math.max(0, Math.min(stars, Number(modal.from) || 0));
  const extra = stars - from;
  const lead = SETTINGS.transitions.starLead;
  const gap = SETTINGS.transitions.starStep;
  for (let i = 0; i < extra; i += 1) {
    setTimeout(() => {
      if (game.state.modal && game.state.modal.type === "zone-card" && String(game.state.modal.at) === key) audio.play("reveal");
    }, reducedMotion() ? 0 : lead + i * gap);
  }
}

// Each step after a redraw is on its own, so one that throws cannot leave the screen half drawn or stop the rest.
function show() {
  const step = (label, run) => {
    try {
      run();
    } catch (error) {
      console.error("[ink] " + label, error);
    }
  };
  step("present", prepareTownPresentation);
  step("render", () => {
    setStripPage(stripPage);
    stage.innerHTML = render(game.state, layout, toasts, mapRooms);
    stage.dataset.screen = game.state.screen;
  });
  step("fitScene", fitScene);
  step("fitBoard", fitBoard);
  step("wireStrip", wireStrip);
  step("applyRecolour", () => applyRecolour(stage));
  step("fitVisibleIcons", () => fitVisibleIcons(stage));
  step("settlePops", settlePops);
  step("holdArrivals", holdArrivals);
  step("paintOutlines", paintOutlines);
  step("movePets", movePets);
  step("armIdle", armIdle);
  step("checkFillable", checkFillable);
  step("armPieceOrder", armPieceOrder);
  step("drawHammerTip", drawHammerTip);
  step("armPhoto", armPhoto);
  step("wireMap", wireMap);
  step("townLayers", armTownLayers);
  step("cues", () => {
    armPace();
    armMapCue();
    armFloorplan();
    armZoneChime();
    placeAreaBanner();
  });
  step("paintHeld", paintHeld);
  step("live", () => {
    const latest = toasts[toasts.length - 1];
    if (latest) live.textContent = latest.text;
  });
}

const outlineCache = new Map();

function paintOutlines() {
  stage.querySelectorAll("[data-outline]").forEach((node) => {
    const key = node.dataset.outline;
    if (!key) return;
    const cached = outlineCache.get(key);
    if (cached) {
      node.src = cached;
      return;
    }
    const image = new Image();
    image.onload = () => {
      const url = dotOutline(image);
      if (!url) return;
      outlineCache.set(key, url);
      if (node.isConnected) node.src = url;
    };
    image.onerror = () => {
      if (node.dataset.fallback && image.dataset.tried !== "1") {
        image.dataset.tried = "1";
        image.src = node.dataset.fallback;
      }
    };
    image.src = key;
  });
}

function dotOutline(image) {
  const w = image.naturalWidth;
  const h = image.naturalHeight;
  if (!w || !h) return "";
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const src = ctx.getImageData(0, 0, w, h);
  const out = ctx.createImageData(w, h);
  const step = Math.max(3, Math.round(Math.min(w, h) / 70));
  for (let y = step; y < h - step; y += step) {
    for (let x = step; x < w - step; x += step) {
      const alpha = src.data[(y * w + x) * 4 + 3];
      if (alpha < 48) continue;
      const left = src.data[(y * w + (x - step)) * 4 + 3] < 40;
      const right = src.data[(y * w + (x + step)) * 4 + 3] < 40;
      const up = src.data[((y - step) * w + x) * 4 + 3] < 40;
      const down = src.data[((y + step) * w + x) * 4 + 3] < 40;
      if (!left && !right && !up && !down) continue;
      const r = Math.max(1, Math.round(step * 0.42));
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const px = x + dx;
          const py = y + dy;
          if (px < 0 || py < 0 || px >= w || py >= h) continue;
          const o = (py * w + px) * 4;
          out.data[o] = 43;
          out.data[o + 1] = 33;
          out.data[o + 2] = 24;
          out.data[o + 3] = 220;
        }
      }
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas.toDataURL("image/png");
}

function pushToast(text, mid = false) {
  const id = `${Date.now()}-${Math.random()}`;
  toasts.push({ id, text, mid });
  live.textContent = text;
  setTimeout(() => {
    toasts = toasts.filter((toast) => toast.id !== id);
    if (!drag) show();
  }, 1600);
}

function movePets() {
  const nodes = [...stage.querySelectorAll("[data-pet]")];
  if (!nodes.length) {
    lastPets = null;
    return;
  }
  const next = {};
  for (const node of nodes) {
    const prev = lastPets && lastPets[node.dataset.pet];
    const x = node.style.left;
    const y = node.style.top;
    next[node.dataset.pet] = { x, y };
    if (prev && (prev.x !== x || prev.y !== y)) {
      node.style.transition = "none";
      node.style.left = prev.x;
      node.style.top = prev.y;
      requestAnimationFrame(() => {
        node.style.transition = "left .9s ease, top .9s ease";
        node.style.left = x;
        node.style.top = y;
      });
    }
  }
  lastPets = next;
}

function buzz(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* this browser has no vibration */ }
}

function flyFrom(fly) {
  let el = null;
  if (fly.from === "treat") el = stage.querySelector(".treat-art");
  else if (fly.from === "jar") el = stage.querySelector(".jar");
  else if (fly.order != null) el = stage.querySelector(`[data-drop="order:${fly.order}"]`);
  else if (fly.index != null) {
    const grid = stage.querySelector(".grid");
    el = grid && grid.children[fly.index];
  }
  if (!el) return null;
  const box = el.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

function launchFlights(flights) {
  flights.forEach((fly, index) => {
    if (!fly.at) return;
    const img = document.createElement("img");
    img.className = "flyer";
    img.alt = "";
    img.src = fly.kind === "coin" ? Assets.coin : fly.kind === "hammer" ? Assets.hammer : Assets.paw;
    img.style.left = `${fly.at.x}px`;
    img.style.top = `${fly.at.y}px`;
    document.body.appendChild(img);
    const bind = fly.kind === "coin" ? "coins" : fly.kind === "hammer" ? "hammers" : "paws";
    const counter = stage.querySelector(`[data-bind='${bind}']`);
    const pill = counter && counter.closest(".pill");
    setTimeout(() => {
      const dest = (pill || counter) && (pill || counter).getBoundingClientRect();
      img.classList.add("go");
      if (dest) {
        img.style.left = `${dest.left + dest.width / 2}px`;
        img.style.top = `${dest.top + dest.height / 2}px`;
        img.style.transform = "translate(-50%, -50%) scale(0.4)";
      }
    }, 780 + index * 80);
    setTimeout(() => {
      img.remove();
      const node = pill || counter;
      if (!node) return;
      node.classList.remove("tick");
      void node.offsetWidth;
      node.classList.add("tick");
    }, 1360 + index * 80);
  });
}

function spawnGift(at) {
  const img = document.createElement("img");
  img.className = "wipe present-open";
  img.alt = "";
  img.src = Assets.giftOpen;
  img.style.left = `${at.left}px`;
  img.style.top = `${at.top}px`;
  img.style.width = `${at.width}px`;
  img.style.height = `${at.height}px`;
  document.body.appendChild(img);
  setTimeout(() => img.remove(), 560);
}

// A Toolbox or Sewing Tin swells and pops open on its square as its pieces fly out.
function spawnBurst(burst) {
  if (reducedMotion()) return;
  const box = document.createElement("div");
  box.className = "open-burst";
  box.style.left = `${burst.at.left}px`;
  box.style.top = `${burst.at.top}px`;
  box.style.width = `${burst.at.width}px`;
  box.style.height = `${burst.at.height}px`;
  const art = burst.art ? burst.art.cloneNode(true) : null;
  if (art) box.appendChild(art);
  document.body.appendChild(box);
  const run = box.animate ? box.animate([
    { transform: "scale(1) rotate(0deg)", opacity: 1 },
    { transform: "scale(1.18, 0.9) rotate(-6deg)", opacity: 1, offset: 0.3 },
    { transform: "scale(1.22) rotate(5deg)", opacity: 1, offset: 0.55 },
    { transform: "scale(0.4) rotate(0deg)", opacity: 0 },
  ], { duration: 320, easing: "ease-out", fill: "forwards" }) : null;
  const done = () => box.remove();
  if (run) run.onfinish = done;
  setTimeout(done, 600);
}

function spawnWipe(wipe) {
  const img = document.createElement("img");
  img.className = `wipe ${wipe.kind}`;
  img.alt = "";
  img.src = wipe.kind === "dust" ? Assets.dustBunny : Assets.frozen;
  if (wipe.kind === "dust") img.onerror = () => { img.onerror = null; img.src = "img/ui/paint_splat.webp"; };
  img.style.left = `${wipe.at.left}px`;
  img.style.top = `${wipe.at.top}px`;
  img.style.width = `${wipe.at.width}px`;
  img.style.height = `${wipe.at.height}px`;
  document.body.appendChild(img);
  setTimeout(() => img.remove(), 500);
}

function showFind(reveal) {
  const card = document.createElement("div");
  card.className = "find";
  // A generator shows its own art (the same file the board uses), not the item at that tier.
  const src = reveal.gen ? Assets.basket(reveal.chain, reveal.gen) : reveal.chain ? Assets.chain(reveal.chain, reveal.tier) : Assets.paw;
  card.innerHTML = `<div class="find-art"><span class="burst"></span><img src="${src}" alt=""></div><b>New! ${reveal.name}</b>`;
  stage.appendChild(card);
  // Tapping anywhere on the pop-up closes it.
  card.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
    card.remove();
  });
  setTimeout(() => card.remove(), 2200);
}

// ---- Counters after an order. They keep the old figures through the photo and count up as it slides away.
let held = null;
let countTimer = 0;

function shownFigure(kind, value) {
  return held && held.shown && held.shown[kind] != null ? held.shown[kind] : value;
}

function xpPct(level, xp) {
  const need = SETTINGS.level.base + Math.max(0, (level || 1) - 1) * SETTINGS.level.step;
  return Math.max(0, Math.min(100, ((xp || 0) / need) * 100));
}

function paintHeld() {
  if (!held) return;
  for (const kind of ["paws", "coins"]) {
    const node = stage.querySelector(`[data-bind='${kind}']`);
    if (node) setFigures(node, fmt(held.shown[kind]));
  }
  const badge = stage.querySelector(".top .level-badge");
  const bar = stage.querySelector(".top .level-hold .xpbar > i");
  if (!held.counting) {
    if (badge) setBadge(badge, held.from.level);
    if (bar) bar.style.width = `${xpPct(held.from.level, held.from.xp).toFixed(0)}%`;
  }
}

function setBadge(badge, level) {
  const text = String(level);
  const b = badge.querySelector("b");
  if (b && b.textContent !== text) b.textContent = text;
  badge.className = badge.className.replace(/digits-\d/, `digits-${Math.min(4, text.length)}`);
}

function holdCounters(from) {
  if (held && held.counting) finishCount();
  if (held) return;
  held = { from, shown: { paws: from.paws, coins: from.coins }, counting: false };
}

function finishCount() {
  if (!held) return;
  held = null;
  const state = game.state;
  for (const kind of ["paws", "coins"]) {
    const node = stage.querySelector(`[data-bind='${kind}']`);
    if (node) setFigures(node, fmt(state[kind]));
  }
  const badge = stage.querySelector(".top .level-badge");
  if (badge) setBadge(badge, state.level || 1);
  const bar = stage.querySelector(".top .level-hold .xpbar > i");
  if (bar) bar.style.width = `${xpPct(state.level, state.xp).toFixed(0)}%`;
}

function startCount() {
  if (!held || held.counting) return;
  held.counting = true;
  const from = held.from;
  const state = game.state;
  const to = { paws: money(state.paws), coins: money(state.coins) };
  const ms = reducedMotion() ? 0 : 750;
  const start = performance.now();
  const bar = stage.querySelector(".top .level-hold .xpbar > i");
  if (bar && ms) {
    bar.style.transition = `width ${ms}ms ease-out`;
    bar.style.width = (state.level || 1) > from.level ? "100%" : `${xpPct(state.level, state.xp).toFixed(0)}%`;
  }
  for (const kind of ["paws", "coins"]) {
    if (to[kind] === from[kind]) continue;
    const node = stage.querySelector(`[data-bind='${kind}']`);
    const pill = node && node.closest(".pill");
    if (pill) {
      pill.classList.remove("tick");
      void pill.offsetWidth;
      pill.classList.add("tick");
    }
  }
  const step = (now) => {
    if (!held || !held.counting) return;
    const t = ms ? Math.min(1, (now - start) / ms) : 1;
    const e = 1 - (1 - t) ** 3;
    for (const kind of ["paws", "coins"]) {
      held.shown[kind] = Math.round(from[kind] + (to[kind] - from[kind]) * e);
      const node = stage.querySelector(`[data-bind='${kind}']`);
      if (node) setFigures(node, fmt(held.shown[kind]));
    }
    if (t < 1) requestAnimationFrame(step);
    else {
      if (bar) bar.style.transition = "";
      finishCount();
    }
  };
  requestAnimationFrame(step);
}

function money(n) {
  const value = Math.floor(Number(n));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

// ---- The town map: one finger drags, a pinch zooms about the midpoint between the fingers.
// Furthest out, the painting plus its outer fog covers the stage (no cream past the fog). The nearest pinch shows TOWN_MAP.close source pixels of the painting across the stage.
// Zone hammers stay off that overview and fade in over this slice of the zoom, so they are tappable well before the closest view.
const DISC_FADE_START = 0.08;
const DISC_FADE_FULL = 0.42;
let mapPan = null;
let mapScale = 0;
let mapAnchor = null;
let mapPoints = new Map();
let mapDrag = null;
let mapPinch = null;
let mapIgnoreTap = false;
let mapTapTimer = 0;
let mapGlide = 0;

function mapLimits(vw, vh) {
  const cover = Math.max(vw / TOWN_MAP.w, vh / TOWN_MAP.h);
  const close = vw / TOWN_MAP.close;
  return { min: cover, max: Math.max(cover, close) };
}

function discFade(scale, limits) {
  const span = limits.max - limits.min;
  if (span < 1e-4) return 1;
  const start = limits.min + span * DISC_FADE_START;
  const full = limits.min + span * DISC_FADE_FULL;
  if (scale <= start) return 0;
  if (scale >= full) return 1;
  const t = (scale - start) / (full - start);
  return t * t * (3 - 2 * t);
}

function mapBox() {
  const view = stage.querySelector(".tm-view");
  const space = view && view.querySelector(".tm-space");
  if (!view || !space) return null;
  const vw = view.clientWidth || 390;
  const vh = view.clientHeight || 844;
  const limits = mapLimits(vw, vh);
  const s = mapScale > 0 ? Math.min(limits.max, Math.max(limits.min, mapScale)) : limits.min;
  return { view, space, vw, vh, s, limits };
}

function placeMap(box, x, y, scale) {
  const s = Math.min(box.limits.max, Math.max(box.limits.min, scale));
  let mw = TOWN_MAP.w * s;
  let mh = TOWN_MAP.h * s;
  // At the cover scale, snap the axis that fills the stage so rounding cannot leave a gap.
  if (Math.abs(s - box.limits.min) < 1e-4) {
    if (box.vh / TOWN_MAP.h >= box.vw / TOWN_MAP.w) {
      mh = box.vh;
      mw = box.vh * (TOWN_MAP.w / TOWN_MAP.h);
    } else {
      mw = box.vw;
      mh = box.vw * (TOWN_MAP.h / TOWN_MAP.w);
    }
  }
  const cx = Math.min(0, Math.max(box.vw - mw, x));
  const cy = Math.min(0, Math.max(box.vh - mh, y));
  mapScale = s;
  mapPan = { x: cx, y: cy };
  mapAnchor = { mx: (box.vw / 2 - cx) / s, my: (box.vh / 2 - cy) / s };
  box.space.style.width = mw.toFixed(2) + "px";
  box.space.style.height = mh.toFixed(2) + "px";
  box.space.style.transform = "translate3d(" + cx.toFixed(2) + "px," + cy.toFixed(2) + "px,0)";
  const fade = discFade(s, box.limits);
  box.space.querySelectorAll(".tm-disc").forEach((disc) => {
    // A hammer waiting to drop stays hidden until the reveal lets it go.
    if (disc.classList.contains("hold-out")) {
      disc.style.opacity = "0";
      disc.style.pointerEvents = "none";
      disc.setAttribute("disabled", "");
      disc.setAttribute("aria-hidden", "true");
      return;
    }
    disc.style.opacity = fade.toFixed(3);
    // A hidden hammer is not a button. It fades back in with the zoom.
    if (fade <= 0) {
      disc.style.pointerEvents = "none";
      disc.setAttribute("disabled", "");
      disc.setAttribute("aria-hidden", "true");
    } else {
      disc.style.pointerEvents = "auto";
      disc.removeAttribute("disabled");
      disc.removeAttribute("aria-hidden");
    }
  });
}

function settleMap() {
  if (game.state.screen !== "town" || !mapAnchor || !(mapScale > 0)) return;
  const box = mapBox();
  if (!box) return;
  const s = Math.min(box.limits.max, Math.max(box.limits.min, mapScale));
  placeMap(box, box.vw / 2 - mapAnchor.mx * s, box.vh / 2 - mapAnchor.my * s, s);
}

function endMapPointers() {
  window.removeEventListener("pointermove", mapMove);
  window.removeEventListener("pointerup", mapUp, true);
  window.removeEventListener("pointercancel", mapUp, true);
}

// Keep the base and the fog overlays hidden together until each one has decoded, so the map never flashes clear.
function armTownLayers() {
  if (game.state.screen !== "town") return;
  const space = stage.querySelector(".tm-space");
  if (!space) return;
  const imgs = [...space.querySelectorAll(".tm-layer, .tm-fog")];
  const mark = () => {
    if (space.isConnected) space.dataset.ready = "1";
  };
  const pending = imgs.filter((img) => !(img.complete && img.naturalWidth > 0));
  if (!pending.length) {
    mark();
    return;
  }
  let left = pending.length;
  const done = () => {
    left -= 1;
    if (left <= 0) mark();
  };
  for (const img of pending) {
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
  }
}

function warmTownMap() {
  for (const src of townLayerSrcs(game.state)) {
    const image = new Image();
    image.src = src;
    if (image.decode) image.decode().catch(() => {});
  }
}

// Just past the hammer fade-in, so the disc is fully visible, still short of the closest pinch.
function openingMapScale(limits) {
  const span = limits.max - limits.min;
  if (!(span > 1e-4)) return limits.max;
  const full = limits.min + span * DISC_FADE_FULL;
  return Math.min(limits.max, full + span * 0.01);
}

function wireMap() {
  endMapPointers();
  mapPoints.clear();
  mapDrag = null;
  mapPinch = null;
  if (!scriptedGlide) cancelAnimationFrame(mapGlide);
  if (game.state.screen !== "town") {
    scriptedGlide = false;
    mapPan = null;
    mapScale = 0;
    mapAnchor = null;
    return;
  }
  const box = mapBox();
  if (!box) return;
  if (!mapPan) {
    // Hammer-visible zoom, aimed at the middle of the latest unlocked region's hammers.
    // placeMap pulls an edge region back in so the painting never leaves a gap.
    // A zone card or a new star starts a little aside, so the glide onto the hammer can be seen.
    if (noteRegionUnlocks(game.state)) game.persist();
    const cue = game.state.mapCue;
    let focus = openingFocus(game.state);
    if (cue && (cue.type === "zone" || cue.type === "stars")) {
      const at = zoneMapPoint(cue.zoneId);
      focus = { x: Math.min(0.92, at.x + 0.1), y: Math.max(0.08, at.y - 0.08) };
    } else if (cue && cue.type === "reveal") {
      focus = revealStartPoint(cue.regionId);
    }
    const s = openingMapScale(box.limits);
    placeMap(box, box.vw / 2 - focus.x * TOWN_MAP.w * s, box.vh / 2 - focus.y * TOWN_MAP.h * s, s);
  } else {
    placeMap(box, mapPan.x, mapPan.y, mapScale || box.s);
  }
  box.view.addEventListener("pointerdown", mapDown);
}

function stageScale() {
  const rect = stage.getBoundingClientRect();
  return rect.width / (stage.offsetWidth || 390) || 1;
}

function viewPoint(event, view) {
  const rect = view.getBoundingClientRect();
  const scale = rect.width / (view.clientWidth || 390) || 1;
  return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale, cx: event.clientX, cy: event.clientY, t: performance.now() };
}

// A pinch, or a drag, must not become a tap on the hammer when the fingers lift.
function holdMapTap() {
  mapIgnoreTap = true;
  suppressClick = true;
  if (pendingPress) {
    clearTimeout(pendingPress.timer);
    pendingPress = null;
  }
}

function releaseMapTapSoon() {
  clearTimeout(mapTapTimer);
  mapTapTimer = setTimeout(() => {
    mapIgnoreTap = false;
    suppressClick = false;
  }, 400);
}

function pinchInfo() {
  const pts = Array.from(mapPoints.values());
  if (pts.length < 2) return null;
  const a = pts[0];
  const b = pts[1];
  return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
}

function startPinch() {
  const info = pinchInfo();
  if (!info || !mapPan || !(mapScale > 0)) return;
  mapDrag = null;
  mapPinch = {
    dist: Math.max(1, info.dist),
    mapX: (info.mid.x - mapPan.x) / mapScale,
    mapY: (info.mid.y - mapPan.y) / mapScale,
    s0: mapScale,
  };
}

function applyPinch(box) {
  const info = pinchInfo();
  if (!info || !mapPinch) return;
  // Clamp before panning. An overshoot past the limit must keep the same map point under the fingers.
  let s = mapPinch.s0 * (Math.max(1, info.dist) / mapPinch.dist);
  s = Math.min(box.limits.max, Math.max(box.limits.min, s));
  placeMap(box, info.mid.x - mapPinch.mapX * s, info.mid.y - mapPinch.mapY * s, s);
}

function armDrag(id, swallow) {
  const pt = mapPoints.get(id);
  if (!pt || !mapPan) {
    mapDrag = null;
    return;
  }
  mapPinch = null;
  mapDrag = {
    id,
    sx: pt.cx,
    sy: pt.cy,
    x0: mapPan.x,
    y0: mapPan.y,
    scale: stageScale(),
    moved: false,
    swallow: !!swallow,
    samples: [{ x: pt.cx, y: pt.cy, t: pt.t }],
  };
}

function mapDown(event) {
  if (event.button > 0 || !mapPan || inputLocked(game.state)) return;
  const box = mapBox();
  if (!box) return;
  cancelAnimationFrame(mapGlide);
  mapPoints.set(event.pointerId, viewPoint(event, box.view));
  if (mapPoints.size >= 2) {
    holdMapTap();
    startPinch();
    box.view.classList.add("held");
  } else {
    armDrag(event.pointerId, false);
  }
  window.addEventListener("pointermove", mapMove);
  window.addEventListener("pointerup", mapUp, true);
  window.addEventListener("pointercancel", mapUp, true);
}

function mapMove(event) {
  const box = mapBox();
  if (!box || !mapPoints.has(event.pointerId)) return;
  mapPoints.set(event.pointerId, viewPoint(event, box.view));
  if (mapPinch && mapPoints.size >= 2) {
    box.view.classList.add("held");
    applyPinch(box);
    return;
  }
  const g = mapDrag;
  if (!g || event.pointerId !== g.id) return;
  const dx = (event.clientX - g.sx) / g.scale;
  const dy = (event.clientY - g.sy) / g.scale;
  if (!g.moved && Math.hypot(dx, dy) < 6) return;
  if (!g.moved) {
    g.moved = true;
    box.view.classList.add("held");
  }
  placeMap(box, g.x0 + dx, g.y0 + dy, mapScale);
  g.samples.push({ x: event.clientX, y: event.clientY, t: performance.now() });
  if (g.samples.length > 6) g.samples.shift();
}

function mapUp(event) {
  if (!mapPoints.has(event.pointerId)) return;
  const box = mapBox();
  const pinched = mapIgnoreTap || mapPinch != null;
  mapPoints.delete(event.pointerId);
  if (mapPoints.size >= 2 && box) {
    holdMapTap();
    startPinch();
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (mapPoints.size === 1 && box) {
    if (pinched) holdMapTap();
    armDrag(mapPoints.keys().next().value, pinched);
    if (pinched) {
      event.preventDefault();
      event.stopPropagation();
    }
    return;
  }
  endMapPointers();
  if (box) box.view.classList.remove("held");
  const drag = mapDrag;
  mapDrag = null;
  mapPinch = null;
  // A drag or a pinch is not a tap: a finger that lifts on the hammer must not open the floor plan.
  if (!pinched && !(drag && (drag.moved || drag.swallow))) return;
  event.preventDefault();
  event.stopPropagation();
  holdMapTap();
  releaseMapTapSoon();
  if (drag && drag.moved) startGlide(drag);
}

function startGlide(g) {
  const first = g.samples[0];
  const last = g.samples[g.samples.length - 1];
  const dt = Math.max(1, last.t - first.t);
  const box = mapBox();
  if (!box || reducedMotion() || performance.now() - last.t > 80) return;
  let vx = (last.x - first.x) / dt / g.scale * 16;
  let vy = (last.y - first.y) / dt / g.scale * 16;
  const glide = () => {
    const now = mapBox();
    if (!now || !mapPan || Math.hypot(vx, vy) < 0.3) return;
    placeMap(now, mapPan.x + vx, mapPan.y + vy, mapScale);
    vx *= 0.92;
    vy *= 0.92;
    mapGlide = requestAnimationFrame(glide);
  };
  mapGlide = requestAnimationFrame(glide);
}

// ---- The Polaroid after a build. The game steps straight back to the room once the order is in.
let photoKey = "";
let photoTimer = 0;
let photoNextTimer = 0;

function armPhoto() {
  const state = game.state;
  if (state.photoNext && !photoNextTimer) {
    const wait = () => {
      if (drag) {
        photoNextTimer = setTimeout(wait, 300);
        return;
      }
      photoNextTimer = 0;
      if (game.state.photoNext) handle(game.perform("photo-go"));
    };
    photoNextTimer = setTimeout(wait, 250);
  }
  const key = state.photo ? String(state.photo.at) : "";
  if (key === photoKey) return;
  photoKey = key;
  clearTimeout(photoTimer);
  clearTimeout(countTimer);
  if (!key) {
    if (held && !held.counting && !state.photoNext) startCount();
    return;
  }
  // The photo is decoded before it rises, so it shows the whole way up.
  stage.querySelectorAll(".photo-scene img").forEach((image) => {
    if (image.decode) image.decode().catch(() => {});
  });
  const gone = Date.now() - state.photo.at;
  countTimer = setTimeout(startCount, reducedMotion() ? 0 : Math.max(0, PHOTO_COUNT_MS - gone));
  const left = reducedMotion() ? 0 : Math.max(0, PHOTO_MS - gone);
  photoTimer = setTimeout(() => {
    if (game.state.photo && String(game.state.photo.at) === key) handle(game.perform("photo-done"));
  }, left);
}

// Room art, the photo frame and the caption font are loaded early so the photo never waits on them.
function warmRoom() {
  const room = SETTINGS.rooms[game.state.roomId] || SETTINGS.rooms.living;
  const backs = room.scene.backs.map((row) => row[1]);
  for (const name of [...Object.keys(room.layers || {}), ...backs]) {
    const image = new Image();
    image.src = `img/room/${room.folder}/${name}.webp`;
  }
  const frameArt = new Image();
  frameArt.src = Assets.polaroid;
  if (document.fonts && document.fonts.load) document.fonts.load('40px "Caveat"').catch(() => {});
}

// ---- The grey hammer's note sits just above the hammer that was tapped, kept on screen near the edges.
// An order to point out on the board after a hammer tap for a piece whose order is already there.
let highlightOrder = null;
function showOrderHighlight() {
  if (highlightOrder == null) return;
  const slot = highlightOrder;
  highlightOrder = null;
  if (game.state.screen !== "board") return;
  const strip = stage.querySelector(".ostrip");
  const card = strip && strip.querySelector(`.order[data-slot="${slot}"]`);
  if (!strip || !card) return;
  const page = Math.floor(slot / 2);
  setStripPage(page);
  strip.scrollTo({ left: page * stripStep(strip), behavior: "smooth" });
  card.classList.remove("order-highlight");
  void card.offsetWidth;
  card.classList.add("order-highlight");
  setTimeout(() => card.classList.remove("order-highlight"), 1600);
}

let hammerTip = null;
let hammerTipTimer = 0;

function drawHammerTip() {
  stage.querySelectorAll(".hammer-tip").forEach((node) => node.remove());
  if (!hammerTip || Date.now() > hammerTip.until || game.state.screen !== "room") {
    hammerTip = null;
    return;
  }
  const disc = stage.querySelector(`.disc[data-act="open:${hammerTip.id}"]`);
  if (!disc) return;
  const stageBox = stage.getBoundingClientRect();
  const scale = stageBox.width / (stage.offsetWidth || 390) || 1;
  const box = disc.getBoundingClientRect();
  const cx = (box.left + box.width / 2 - stageBox.left) / scale;
  const top = (box.top - stageBox.top) / scale;
  const bottom = (box.bottom - stageBox.top) / scale;
  const tip = document.createElement("div");
  tip.className = hammerTip.fresh ? "hammer-tip fresh" : "hammer-tip";
  tip.textContent = hammerTip.text;
  hammerTip.fresh = false;
  stage.appendChild(tip);
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  const width = stage.offsetWidth || 390;
  const bar = stage.querySelector(".top");
  const barBottom = bar ? (bar.getBoundingClientRect().bottom - stageBox.top) / scale : 48;
  const left = Math.max(8, Math.min(width - w - 8, cx - w / 2));
  let y = top - h - 9;
  if (y < barBottom + 4) {
    y = bottom + 9;
    tip.classList.add("below");
  }
  tip.style.left = `${left}px`;
  tip.style.top = `${y}px`;
  tip.style.setProperty("--arrow", `${Math.max(14, Math.min(w - 14, cx - left))}px`);
}

function showHammerTip(tip) {
  hammerTip = { ...tip, fresh: true, until: Date.now() + 1700 };
  clearTimeout(hammerTipTimer);
  hammerTipTimer = setTimeout(() => {
    const node = stage.querySelector(".hammer-tip");
    if (node) node.classList.add("going");
    setTimeout(() => {
      hammerTip = null;
      stage.querySelectorAll(".hammer-tip").forEach((item) => item.remove());
    }, 220);
  }, 1500);
}

// The hammer pop-up turns itself into an order after a short look, unless the player taps first.
let pieceTimer = 0;
let pieceShown = "";

function armPieceOrder() {
  const modal = game.state.modal;
  const key = modal && modal.type === "piece-order" ? modal.itemId : "";
  if (key === pieceShown) return;
  pieceShown = key;
  clearTimeout(pieceTimer);
  if (!key) return;
  const wait = modal.fast ? 1500 : 2600;
  pieceTimer = setTimeout(() => {
    const now = game.state.modal;
    if (now && now.type === "piece-order" && now.itemId === key) handle(game.perform("piece-order-go"));
  }, wait);
}

// After a landing, the next order in the wave gets its pop-up.
function nextInWave() {
  setTimeout(() => {
    const now = game.state;
    if (now.screen === "board" && !now.modal && now.wave && now.wave.length) handle(game.perform("piece-order-next"));
  }, 420);
}

// Slides the pop-up card into its order slot, scrolling the order bar first if the slot is off screen.
function landOrder(slot, from, ghost) {
  const strip = stage.querySelector(".ostrip");
  const target = strip && strip.children[slot];
  if (!target) return;
  const pages = Number(strip.dataset.pages) || 1;
  const page = Math.min(pages - 1, Math.floor(slot / 2));
  const moving = page !== stripPage || Math.abs(strip.scrollLeft - page * stripStep(strip)) > 2;
  stripPage = page;
  markDots(strip);
  if (moving) strip.scrollTo({ left: page * stripStep(strip), behavior: "smooth" });
  if (!from || !ghost) {
    target.classList.add("landed");
    setTimeout(() => target.classList.remove("landed"), 900);
    nextInWave();
    return;
  }
  target.classList.add("landing");
  ghost.classList.add("order-ghost");
  ghost.removeAttribute("data-act");
  ghost.querySelectorAll("[data-act]").forEach((node) => node.removeAttribute("data-act"));
  ghost.style.left = `${from.left}px`;
  ghost.style.top = `${from.top}px`;
  ghost.style.width = `${from.logicalW}px`;
  ghost.style.transform = `scale(${from.scale})`;
  document.body.appendChild(ghost);
  setTimeout(() => {
    const live = stage.querySelector(`.ostrip [data-slot="${slot}"]`) || target;
    const to = live.getBoundingClientRect();
    const sx = to.width / from.logicalW;
    const sy = to.height / (from.height / from.scale);
    const anim = ghost.animate([
      { transform: `translate(0px, 0px) scale(${from.scale})`, opacity: 1 },
      { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${sx}, ${sy})`, opacity: 0.2 },
    ], { duration: 700, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
    anim.onfinish = () => {
      ghost.remove();
      const node = stage.querySelector(`.ostrip [data-slot="${slot}"]`);
      if (!node) {
        nextInWave();
        return;
      }
      node.classList.remove("landing");
      node.classList.add("landed");
      setTimeout(() => node.classList.remove("landed"), 900);
      nextInWave();
    };
  }, moving ? 560 : 80);
}

function handle(res) {
  if (!res || res.quiet) return;
  const flights = [];
  const wipes = [];
  const opened = [];
  const bursts = [];
  let played = false;
  for (const effect of res.effects || []) {
    if (effect.blocker && effect.index != null) {
      const grid = stage.querySelector(".grid");
      const cell = grid && grid.children[effect.index];
      if (cell) wipes.push({ kind: effect.blocker, which: effect.which, at: cell.getBoundingClientRect() });
    }
    if (effect.openBurst && effect.openBurst.index != null) {
      const grid = stage.querySelector(".grid");
      const cell = grid && grid.children[effect.openBurst.index];
      if (cell) bursts.push({ at: cell.getBoundingClientRect(), art: cell.querySelector(".icon-fit") });
    }
    if (effect.present && effect.index != null) {
      const grid = stage.querySelector(".grid");
      const cell = grid && grid.children[effect.index];
      if (cell) opened.push(cell.getBoundingClientRect());
    }
    if (effect.sound) {
      audio.play(effect.sound);
      played = true;
    }
    if (effect.toast) pushToast(effect.toast, !!effect.mid);
    if (effect.hammerTip) showHammerTip(effect.hammerTip);
    if (effect.highlightOrder != null) highlightOrder = effect.highlightOrder;
    if (effect.music) audio.syncMusic();
    if (effect.vibrate) buzz(effect.vibrate);
    if (effect.tally) holdCounters(effect.tally);
    const list = effect.flies || (effect.fly ? [effect.fly] : []);
    for (const fly of list) flights.push({ ...fly, at: flyFrom(fly) });
  }
  if (res.ok && !played) audio.play("tap");
  const landing = (res.effects || []).find((effect) => effect.landOrder != null && effect.landOrder >= 0);
  let fromBox = null;
  let ghost = null;
  if (landing) {
    const card = stage.querySelector(".card.piece-order");
    if (card) {
      const box = card.getBoundingClientRect();
      const scale = box.width / (card.offsetWidth || box.width);
      fromBox = { left: box.left, top: box.top, height: box.height, logicalW: card.offsetWidth || box.width, scale };
      ghost = card.cloneNode(true);
    }
  }
  // The piece flies in, so the pop it would play on its square is skipped.
  const spawned = (res.effects || []).filter((effect) => effect.spawnFrom != null && effect.spawn != null);
  if (spawned.length && !reducedMotion() && game.state.pop) game.state.pop = null;
  show();
  for (const effect of spawned) launchSpawn(effect, game.state.screen);
  showOrderHighlight();
  if (landing) landOrder(landing.landOrder, fromBox, ghost);
  for (const wipe of wipes) spawnWipe(wipe);
  for (const burst of bursts) spawnBurst(burst);
  for (const at of opened) spawnGift(at);
  launchFlights(flights);
  for (const effect of res.effects || []) {
    if (effect.reveal) showFind(effect.reveal);
    if (effect.fanfare) playFanfare(effect.fanfare, effect.line);
    if (effect.pets) playPetCheer();
    if (effect.cheer) {
      stage.classList.add("cheer");
      setTimeout(() => stage.classList.remove("cheer"), 700);
    }
    if (effect.full) stage.querySelector(".grid")?.classList.add("shake");
    if (effect.binWiggle) {
      const bin = stage.querySelector(".recyclebox");
      if (bin && !reducedMotion()) {
        bin.classList.add("wiggle");
        setTimeout(() => bin.classList.remove("wiggle"), 600);
      }
    }
  }
}

function actOf(target) {
  const node = target && target.closest("[data-act]");
  if (!node || node.dataset.act === "stop") return null;
  return node;
}

let pressSeq = 0;
let pendingPress = null;

function runNode(node) {
  if (!node || !node.isConnected || suppressClick || mapIgnoreTap) return;
  const action = node.dataset.act;
  audio.unlock();
  let arg;
  if (action === "set-style") arg = { id: node.dataset.id, index: Number(node.dataset.index) };
  try {
    handle(game.perform(action, arg));
  } catch (error) {
    // A tap must never be lost to a side step. Log it and redraw what the game state says.
    console.error("[ink] " + action, error);
    show();
  }
}

stage.addEventListener("pointerdown", (event) => {
  const strip = event.target.closest && event.target.closest(".ostrip");
  stripGesture = strip ? { strip, left: strip.scrollLeft, x: event.clientX } : null;
}, true);

function stripWasDragged(event) {
  if (!stripGesture || !stripGesture.strip.isConnected) return false;
  const scrolled = Math.abs(stripGesture.strip.scrollLeft - stripGesture.left) > 4;
  const moved = Math.abs(event.clientX - stripGesture.x) > 12;
  return scrolled || moved;
}

window.addEventListener("pointerup", (event) => {
  if (drag) return;
  if (stripWasDragged(event)) {
    stripGesture = null;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 120);
    return;
  }
  stripGesture = null;
  const node = event.target && event.target.closest && event.target.closest("[data-act]");
  if (!node || node.dataset.act === "stop") return;
  const id = ++pressSeq;
  node.dataset.press = String(id);
  if (pendingPress) window.clearTimeout(pendingPress.timer);
  pendingPress = {
    id,
    node,
    timer: window.setTimeout(() => {
      if (!pendingPress || pendingPress.id !== id) return;
      pendingPress = null;
      if (node.dataset.spent === String(id)) return;
      node.dataset.spent = String(id);
      runNode(node);
    }, 90),
  };
});

window.addEventListener("click", (event) => {
  const node = event.target && event.target.closest && event.target.closest("[data-act]");
  if (!node || node.dataset.act === "stop") return;
  const id = node.dataset.press || "";
  if (id && node.dataset.spent === id) {
    event.stopPropagation();
    event.preventDefault();
    return;
  }
  if (pendingPress && String(pendingPress.id) === id) {
    window.clearTimeout(pendingPress.timer);
    pendingPress = null;
  }
  if (id) node.dataset.spent = id;
}, true);

stage.addEventListener("click", (event) => {
  if (mapIgnoreTap || suppressClick) {
    if (!mapIgnoreTap) suppressClick = false;
    return;
  }
  const node = actOf(event.target);
  if (!node) return;
  if (node.dataset.press && node.dataset.spent === node.dataset.press && event.defaultPrevented) return;
  runNode(node);
});

function parseRef(value) {
  if (value === "sell" || value === "recycle" || value === "storage") {
    return { area: value === "sell" ? "recycle" : value };
  }
  const [area, index] = value.split(":");
  return { area: area === "store" ? "store" : area, index: Number(index) };
}

function stopDragListeners() {
  window.removeEventListener("pointermove", onMove);
  window.removeEventListener("pointerup", onUp);
  window.removeEventListener("pointercancel", onCancel);
}

function clearDragChrome(current) {
  if (current && current.hold) clearTimeout(current.hold);
  if (current && current.ghost) current.ghost.remove();
  if (current && current.node) current.node.classList.remove("lifted");
  stage.querySelectorAll(".over").forEach((node) => node.classList.remove("over"));
  if (current && current.node) {
    try { current.node.releasePointerCapture(current.pointerId); } catch { /* already released */ }
  }
}

function beginLift(current, x, y) {
  if (!current.ghost) {
    const ghost = document.createElement("img");
    ghost.className = current.node.classList.contains("basket-cell") ? "ghost basket-ghost" : "ghost";
    ghost.src = current.src;
    ghost.alt = "";
    document.body.appendChild(ghost);
    current.ghost = ghost;
  }
  current.node.classList.add("lifted");
  current.lifted = true;
  current.ghost.style.left = `${x}px`;
  current.ghost.style.top = `${y}px`;
}

function snapBack(current, done) {
  const ghost = current.ghost;
  const box = current.node.getBoundingClientRect();
  if (!ghost) {
    current.node.classList.remove("lifted");
    if (done) done();
    return;
  }
  ghost.style.transition = "left .18s ease, top .18s ease";
  ghost.style.left = `${box.left + box.width / 2}px`;
  ghost.style.top = `${box.top + box.height / 2}px`;
  setTimeout(() => {
    ghost.remove();
    if (current.node.isConnected) current.node.classList.remove("lifted");
    if (done) done();
  }, 190);
}

// A Tap To Open tag goes when a drag starts, or when the tap lands anywhere but the selected square.
// The tag is cleared in place, without a redraw, so the press underneath still lands.
function dropOpenTag() {
  if (game.state.openPick == null) return;
  game.state.openPick = null;
  stage.querySelectorAll(".cell.open-pick").forEach((node) => {
    node.classList.remove("open-pick");
    node.querySelectorAll(".open-tag").forEach((tag) => tag.remove());
  });
}

stage.addEventListener("pointerdown", (event) => {
  if (game.state.openPick == null) return;
  const grid = stage.querySelector(".grid");
  const cell = event.target.closest && event.target.closest(".cell");
  const index = grid && cell && cell.parentElement === grid ? [...grid.children].indexOf(cell) : -1;
  if (index !== game.state.openPick) {
    dropOpenTag();
    return;
  }
  // Pressing the selected square: only a drag away clears it; a plain tap opens it.
  const id = event.pointerId;
  const x = event.clientX;
  const y = event.clientY;
  const off = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", off);
    window.removeEventListener("pointercancel", off);
  };
  const move = (e) => {
    if (e.pointerId !== id || Math.hypot(e.clientX - x, e.clientY - y) <= 8) return;
    off();
    dropOpenTag();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", off);
  window.addEventListener("pointercancel", off);
}, true);

stage.addEventListener("pointerdown", (event) => {
  const node = event.target.closest("[data-drag]");
  if (!node || event.button > 0 || drag) return;
  event.preventDefault();
  const image = node.querySelector("img");
  drag = {
    from: parseRef(node.dataset.drag),
    x: event.clientX,
    y: event.clientY,
    moved: false,
    lifted: false,
    src: image ? image.currentSrc || image.src : "",
    ghost: null,
    node,
    pointerId: event.pointerId,
    hold: null,
  };
  drag.hold = setTimeout(() => {
    if (drag && drag.pointerId === event.pointerId) beginLift(drag, drag.x, drag.y);
  }, 160);
  try { node.setPointerCapture(event.pointerId); } catch { /* the pointer can already be gone */ }
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
}, { passive: false });

function onMove(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8) {
    drag.moved = true;
    beginLift(drag, event.clientX, event.clientY);
  }
  if (!drag.ghost) return;
  drag.ghost.style.left = `${event.clientX}px`;
  drag.ghost.style.top = `${event.clientY}px`;
  stage.querySelectorAll(".over").forEach((node) => node.classList.remove("over"));
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  const drop = hit && hit.closest("[data-drop]");
  if (drop && !(drop.classList.contains("storebox") && !storeTakes(drag))) drop.classList.add("over");
  nudgeStrip(event.clientX, event.clientY);
}

// The storage box glows only when it can take the piece: a board piece, the main board, and a free slot.
function storeTakes(current) {
  return game.state.screen === "board" && current.from.area === "cell" && game.state.storage.some((cell) => !cell);
}

function onCancel(event) {
  if (!drag || (event && event.pointerId !== drag.pointerId)) return;
  const current = drag;
  drag = null;
  stopDragListeners();
  clearDragChrome(current);
}

function onUp(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const current = drag;
  drag = null;
  stopDragListeners();
  if (current.hold) clearTimeout(current.hold);
  stage.querySelectorAll(".over").forEach((node) => node.classList.remove("over"));
  try { current.node.releasePointerCapture(current.pointerId); } catch { /* already released */ }
  if (!current.moved && !current.lifted) {
    if (game.state.armed === "split" && current.from.area === "cell") {
      audio.unlock();
      handle(game.perform("split-at", current.from.index));
      return;
    }
    const act = current.node.closest("[data-act]");
    if (act) {
      audio.unlock();
      handle(game.perform(act.dataset.act));
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 40);
    }
    return;
  }
  if (!current.moved) {
    snapBack(current);
    return;
  }
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 40);
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  const drop = hit && hit.closest("[data-drop]");
  if (!drop || drop === current.node) {
    audio.play("nope");
    snapBack(current);
    return;
  }
  audio.unlock();
  const res = game.perform("drop", { which: "main", from: current.from, to: parseRef(drop.dataset.drop) });
  if (!res || !res.ok) {
    snapBack(current, () => handle(res));
    return;
  }
  if (current.ghost) current.ghost.remove();
  current.node.classList.remove("lifted");
  handle(res);
}

// Only touches the page when the number changes.
function setFigures(node, text) {
  if (node.dataset.text === text) return;
  node.dataset.text = text;
  node.innerHTML = figures(text);
}

function tick() {
  const now = Date.now();
  const moved = game.tick(now);
  const late = game.takeEffects();
  const state = game.state;
  const paws = stage.querySelector("[data-bind='paws']");
  if (paws) setFigures(paws, fmt(shownFigure("paws", state.paws)));
  const hammers = stage.querySelector("[data-bind='hammers']");
  if (hammers) hammers.textContent = fmt(state.hammers);
  const coins = stage.querySelector("[data-bind='coins']");
  if (coins) setFigures(coins, fmt(shownFigure("coins", state.coins)));
  if (held && !held.counting && !state.photo && !state.photoNext) startCount();
  const jarCount = stage.querySelector("[data-bind='jarcount']");
  if (jarCount) jarCount.textContent = fmt(state.jar);
  const stand = stage.querySelector(".jar-stand");
  if (stand) stand.classList.toggle("ready", state.jar > 0);
  const jarImg = stage.querySelector("[data-bind='jarimg']");
  if (jarImg) {
    const src = Assets.jar(jarIndex(state.jar));
    if (!jarImg.getAttribute("src").endsWith(src)) jarImg.src = src;
  }
  let dirty = false;
  for (const who of ["ink", "muffin"]) {
    if (state.excitedUntil[who] && state.excitedUntil[who] < now) {
      state.excitedUntil[who] = 0;
      dirty = true;
    }
  }
  stage.querySelectorAll(".order-timer").forEach((node) => {
    const until = Number(node.dataset.until) || 0;
    const left = Math.max(0, Math.ceil((until - now) / 1000));
    node.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    node.classList.toggle("soon", left < 60);
  });
  if ((dirty || moved) && !drag) show();
  // Cards for generators that turned up between actions come after the redraw, so the redraw does not wipe them.
  for (const effect of late) {
    if (effect.reveal) showFind(effect.reveal);
    if (effect.sound) audio.play(effect.sound);
  }
}

window.addEventListener("resize", () => { fit(); fitScene(); fitBoard(); settleMap(); });
window.addEventListener("pointerdown", () => { audio.unlock(); armIdle(); }, { once: false });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    game.tick(Date.now());
    game.persist();
  }
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && game.state.modal) handle(game.perform("dismiss"));
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

fit();
warmTownMap();
show();
warmArt();
warmRoom();
setInterval(tick, 1000);
window.__ink = game;
window.__ink.refresh = show;
