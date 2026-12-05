import { AREAS, LEVELS } from "./levels.js";
import { DIRS, boatCells, freeBoats, fullMask, solve, trace } from "./logic.js";
import { createAudio } from "./audio.js";
import {
  PALETTE_LABELS,
  PALETTES,
  boatPose,
  cellCenter,
  cellOrigin,
  drawBoard,
  drawConfetti,
  drawHero,
  fitCanvas,
  layoutFor,
} from "./draw.js";

const SAVE_KEY = "castoff-save-v1";
const params = new URLSearchParams(location.search);
const SPEED = params.has("fast") ? 8 : 1;
const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE = matchMedia("(hover: hover)").matches;

const BLURB = {
  bay: "A quiet start.",
  dock: "Rocks in the lanes.",
  ice: "Some boats are tied.",
};

const STAR_LINE = {
  3: "Clean run.",
  2: "One bump.",
  1: "A bit bumpy.",
};

const app = document.querySelector(".app");
const headerTitle = document.getElementById("header-title");
const homeLink = document.getElementById("home");
const backBtn = document.getElementById("back");
const muteBtn = document.getElementById("mute");
const muteIcon = document.getElementById("mute-icon");
const themeMeta = document.querySelector('meta[name="theme-color"]');
const playBtn = document.getElementById("play-btn");
const continueWhere = document.getElementById("continue-where");
const scoreEl = document.getElementById("score");
const mapBtn = document.getElementById("map-btn");
const restartBtn = document.getElementById("restart");
const hintBtn = document.getElementById("hint-btn");
const hintCountEl = document.getElementById("hint-count");
const cardColours = document.getElementById("card-colours");
const coloursEl = document.getElementById("colours");
const swatchesEl = document.getElementById("swatches");
const mapEl = document.getElementById("map");
const heartsEl = document.getElementById("hearts");
const stage = document.getElementById("stage");
const box = document.getElementById("box");
const board = document.getElementById("board");
const hits = document.getElementById("hits");
const hintEl = document.getElementById("hint");
const overlay = document.getElementById("overlay");
const cardKicker = document.getElementById("card-kicker");
const cardTitle = document.getElementById("card-title");
const cardStars = document.getElementById("card-stars");
const cardNote = document.getElementById("card-note");
const cardGo = document.getElementById("card-go");
const cardMap = document.getElementById("card-map");
const hero = document.getElementById("hero");
const fx = document.getElementById("fx");
const live = document.getElementById("live");

const screens = {
  title: document.getElementById("screen-title"),
  map: document.getElementById("screen-map"),
  play: document.getElementById("screen-play"),
};

const audio = createAudio();
const HEART = '<svg viewBox="0 0 24 22" aria-hidden="true"><path fill="currentColor" d="M12 19.4C7.2 16.2 3.2 13.2 2.2 9.4 1.2 5.8 3.6 3.2 6.6 3.2c1.8 0 3.2.9 4.1 2.2C11.6 4.1 13 3.2 14.8 3.2c3 0 5.4 2.6 4.4 6.2-1 3.8-5 6.8-7.2 10z"/></svg>';

let save = loadSave();
let screen = "title";
let level = null;
let layout = null;
let mask = 0;
let hearts = 3;
let views = [];
let anim = null;
let particles = [];
let confetti = [];
let overlayMode = null;
let pendingFail = false;
let hover = -1;
let blockFlash = null;
let time = 0;
let last = 0;
let running = false;

audio.setMuted(save.mute);
paintMute();

function freshSave() {
  return { stars: {}, mute: false, palette: "harbour", hints: 3 };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const data = JSON.parse(raw);
    return {
      stars: data.stars && typeof data.stars === "object" ? data.stars : {},
      mute: !!data.mute,
      palette: typeof data.palette === "string" ? data.palette : "harbour",
      hints: Number.isFinite(data.hints) ? data.hints : 3,
    };
  } catch {
    return freshSave();
  }
}

function persist() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* private mode */
  }
}

function starsOf(id) {
  return save.stars[String(id)] || 0;
}

function unlocked(id) {
  if (id <= 1) return true;
  return starsOf(id - 1) > 0;
}

function areaClear(areaId) {
  return LEVELS.filter((item) => item.area === areaId).every((item) => starsOf(item.id) > 0);
}

function ownedPalettes() {
  const list = ["harbour"];
  if (areaClear("bay")) list.push("sun");
  if (areaClear("dock")) list.push("paint");
  if (areaClear("ice")) list.push("moon");
  return list;
}

function activePalette() {
  return ownedPalettes().includes(save.palette) ? save.palette : "harbour";
}

function allClear() {
  return LEVELS.every((item) => starsOf(item.id) > 0);
}

function continueId() {
  for (const item of LEVELS) {
    if (!starsOf(item.id) && unlocked(item.id)) return item.id;
  }
  return 1;
}

function levelLabel(item) {
  const area = AREAS.find((entry) => entry.id === item.area);
  const index = LEVELS.filter((entry) => entry.area === item.area).findIndex((entry) => entry.id === item.id) + 1;
  return area.name + " " + index;
}

function heartPhrase(n) {
  return n === 1 ? "1 heart left" : n + " hearts left";
}

function say(text) {
  live.textContent = text;
}

function buzz(pattern) {
  if (save.mute || REDUCE) return;
  if (navigator.vibrate) navigator.vibrate(pattern);
}

function applyChrome(area) {
  document.body.dataset.area = area;
  document.body.dataset.screen = screen;
  if (area === "ice") themeMeta.content = "#102848";
  else if (area === "dock") themeMeta.content = "#d7eadf";
  else themeMeta.content = "#d7f3ef";
}

function showScreen(name) {
  screen = name;
  for (const key of Object.keys(screens)) screens[key].hidden = key !== name;
  homeLink.hidden = name !== "title";
  backBtn.hidden = name === "title";
  if (name === "title") headerTitle.textContent = "";
  if (name === "map") headerTitle.textContent = "Levels";
  applyChrome(name === "play" && level ? level.area : "bay");
}

function paintMute() {
  const on = !save.mute;
  muteBtn.setAttribute("aria-pressed", String(!on));
  muteBtn.setAttribute("aria-label", on ? "Sound on" : "Sound off");
  muteIcon.innerHTML = on
    ? '<path fill="currentColor" d="M4 9h3l4-3v12l-4-3H4z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M15 9.5a3.5 3.5 0 0 1 0 5"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M17 7a6.5 6.5 0 0 1 0 10"/>'
    : '<path fill="currentColor" d="M4 9h3l4-3v12l-4-3H4z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M16 10l4 4M20 10l-4 4"/>';
}

function totalStars() {
  return LEVELS.reduce((sum, item) => sum + starsOf(item.id), 0);
}

function showTitle() {
  overlayMode = null;
  showScreen("title");
  const done = allClear();
  const any = LEVELS.some((item) => starsOf(item.id) > 0);
  const next = LEVELS.find((item) => item.id === continueId());
  if (!any) {
    playBtn.textContent = "Play";
    continueWhere.hidden = true;
  } else if (done) {
    playBtn.textContent = "Play again";
    continueWhere.hidden = true;
  } else {
    playBtn.textContent = "Continue";
    continueWhere.hidden = false;
    continueWhere.textContent = levelLabel(next);
  }
  const got = totalStars();
  const maxStars = LEVELS.length * 3;
  scoreEl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.4 5.2 5.6.7-4.1 3.8 1.1 5.6L12 15.8 7 18.5l1.1-5.6L4 9.1l5.6-.7z"/></svg><span>' + got + "/" + maxStars + "</span>";
  scoreEl.setAttribute("aria-label", got + " of " + maxStars + " stars");
  renderSwatches();
  layoutHero();
  wake();
}

function renderSwatches() {
  const owned = ownedPalettes();
  coloursEl.hidden = owned.length < 2;
  swatchesEl.innerHTML = "";
  const current = activePalette();
  for (const name of owned) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "swatch";
    button.setAttribute("aria-label", PALETTE_LABELS[name]);
    button.setAttribute("aria-pressed", String(name === current));
    const dot = document.createElement("span");
    const colors = PALETTES[name];
    dot.style.background = "conic-gradient(" + colors[0] + " 0 33%, " + colors[1] + " 0 66%, " + colors[2] + " 0 100%)";
    button.appendChild(dot);
    button.addEventListener("click", () => {
      save.palette = name;
      persist();
      audio.blip();
      renderSwatches();
    });
    swatchesEl.appendChild(button);
  }
}

function showMap() {
  overlayMode = null;
  confetti = [];
  particles = [];
  showScreen("map");
  renderMap();
  const current = mapEl.querySelector(".node.current");
  const card = current ? current.closest(".area-card") : null;
  if (card) card.scrollIntoView({ block: "start" });
  fitCanvas(fx, window.innerWidth, window.innerHeight);
  sleep();
}

const AREA_ART = {
  bay: '<svg viewBox="0 0 112 44" aria-hidden="true"><rect width="112" height="44" rx="12" fill="#1f8ea3"/><path d="M14 28h22l10-6-10-6H14z" fill="#e23b32"/><path d="M52 30h28l12-8-12-8H52z" fill="#148f4e"/></svg>',
  dock: '<svg viewBox="0 0 112 44" aria-hidden="true"><rect width="112" height="44" rx="12" fill="#1f6f86"/><path d="M12 29h26l10-7-10-7H12z" fill="#f0b429"/><circle cx="78" cy="22" r="7" fill="#ff8a1d"/><rect x="71" y="19" width="14" height="5" fill="#fff"/><path d="M88 16l8 6-8 6z" fill="#e23b32"/></svg>',
  ice: '<svg viewBox="0 0 112 44" aria-hidden="true"><rect width="112" height="44" rx="12" fill="#16386e"/><path d="M12 28h24l10-6-10-6H12z" fill="#d7e6ff"/><path d="M58 30h26l12-8-12-8H58z" fill="#ef5da8"/><path d="M46 18c6 4 6 8 0 12" fill="none" stroke="#d7e6ff" stroke-width="2"/></svg>',
};

const LOCK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const PLAY_ICON = '<svg viewBox="0 0 20 20" class="play" aria-hidden="true"><path d="M7 4l9 6-9 6z"/></svg>';

function renderMap() {
  mapEl.innerHTML = "";
  const nextId = continueId();
  AREAS.forEach((area, areaIndex) => {
    const levels = LEVELS.filter((item) => item.area === area.id);
    const open = unlocked(levels[0].id);
    const section = document.createElement("section");
    section.className = "area-card " + area.id + (open ? "" : " locked");
    const head = document.createElement("div");
    head.className = "area-head";
    const art = document.createElement("div");
    art.className = "area-art";
    art.innerHTML = AREA_ART[area.id];
    head.appendChild(art);
    const copy = document.createElement("div");
    const heading = document.createElement("h2");
    heading.innerHTML = area.name + (open ? "" : LOCK_ICON);
    copy.appendChild(heading);
    const got = levels.reduce((sum, item) => sum + starsOf(item.id), 0);
    const tally = document.createElement("p");
    tally.className = open ? "blurb" : "lock-note";
    tally.textContent = open
      ? got + "/" + (levels.length * 3) + ". " + BLURB[area.id]
      : "Clear " + AREAS[areaIndex - 1].name + " first.";
    copy.appendChild(tally);
    head.appendChild(copy);
    section.appendChild(head);
    const grid = document.createElement("div");
    grid.className = "nodes";
    levels.forEach((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "node";
      const best = starsOf(item.id);
      const isOpen = unlocked(item.id);
      const current = isOpen && !best && item.id === nextId;
      if (!isOpen) button.disabled = true;
      if (best) button.classList.add("done");
      if (current) button.classList.add("current");
      const num = document.createElement("strong");
      num.textContent = String(index + 1);
      button.appendChild(num);
      const mini = document.createElement("span");
      mini.className = "mini";
      mini.innerHTML = current ? PLAY_ICON : starRow(best);
      button.appendChild(mini);
      const label = area.name + " " + (index + 1);
      button.setAttribute("aria-label", best ? label + ", " + best + " stars" : current ? label + ", play" : isOpen ? label : label + ", locked");
      button.addEventListener("click", () => {
        if (!unlocked(item.id)) return;
        audio.blip();
        startLevel(item.id);
      });
      grid.appendChild(button);
    });
    section.appendChild(grid);
    mapEl.appendChild(section);
  });
}

function starRow(count) {
  let html = "";
  for (let i = 0; i < 3; i++) {
    html += '<svg viewBox="0 0 24 24" class="star' + (i < count ? " on" : "") + '" aria-hidden="true"><path d="M12 3.2l2.4 5.2 5.6.7-4.1 3.8 1.1 5.6L12 15.8 7 18.5l1.1-5.6L4 9.1l5.6-.7z"/></svg>';
  }
  return html;
}

function startLevel(id) {
  const next = LEVELS.find((item) => item.id === id);
  if (!next || !unlocked(id)) return;
  level = next;
  mask = fullMask(level);
  hearts = 3;
  pendingFail = false;
  overlayMode = null;
  overlay.hidden = true;
  anim = null;
  particles = [];
  confetti = [];
  hover = -1;
  blockFlash = null;
  overlay.classList.remove("unlock");
  views = level.boats.map((boat) => ({
    offset: 0,
    shake: 0,
    frost: boat.tie != null ? 1 : 0,
    frozen: boat.tie != null,
    hidden: false,
    pulse: 0,
    flash: 0,
    hint: 0,
    lastWake: 0,
  }));
  showScreen("play");
  headerTitle.textContent = levelLabel(level);
  const area = AREAS.find((item) => item.id === level.area);
  const first = LEVELS.find((item) => item.area === level.area);
  hintEl.hidden = level.id !== first.id;
  hintEl.textContent = level.id === first.id ? area.hint : "";
  renderHearts(false);
  paintHint();
  layoutBoard();
  wake();
}

function renderHearts(broke) {
  heartsEl.setAttribute("aria-label", heartPhrase(hearts));
  heartsEl.innerHTML = "";
  for (let i = 0; i < 3; i++) {
    const span = document.createElement("span");
    span.className = "heart " + (i < hearts ? "on" : "off");
    if (broke && i === hearts) span.classList.add("break");
    span.innerHTML = HEART;
    heartsEl.appendChild(span);
  }
}

function layoutBoard() {
  if (!level || screen !== "play") return;
  const hintH = hintEl.hidden ? 0 : hintEl.offsetHeight;
  const maxW = Math.max(120, stage.clientWidth);
  const maxH = Math.max(120, stage.clientHeight - hintH);
  layout = layoutFor(level, maxW, maxH);
  box.style.width = layout.width + "px";
  box.style.height = layout.height + "px";
  placeHits();
  render();
}

function placeHits() {
  hits.innerHTML = "";
  if (!level || !layout) return;
  level.boats.forEach((boat, index) => {
    if (views[index].hidden) return;
    const cells = boatCells(boat);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const cell of cells) {
      const origin = cellOrigin(layout, cell.c, cell.r);
      minX = Math.min(minX, origin.x);
      minY = Math.min(minY, origin.y);
      maxX = Math.max(maxX, origin.x + layout.cell);
      maxY = Math.max(maxY, origin.y + layout.cell);
    }
    let w = maxX - minX;
    let h = maxY - minY;
    if (w < 44) {
      minX -= (44 - w) / 2;
      w = 44;
    }
    if (h < 44) {
      minY -= (44 - h) / 2;
      h = 44;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hit";
    button.style.left = minX + "px";
    button.style.top = minY + "px";
    button.style.width = w + "px";
    button.style.height = h + "px";
    button.setAttribute("aria-label", boatLabel(boat));
    button.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      tryMove(index);
    });
    if (FINE) {
      button.addEventListener("pointerenter", () => { hover = index; });
      button.addEventListener("pointerleave", () => { if (hover === index) hover = -1; });
    }
    hits.appendChild(button);
  });
  hits.inert = !!overlayMode;
}

function boatLabel(boat) {
  const size = boat.len === 3 ? "Ferry" : boat.len === 1 ? "Dinghy" : "Tug";
  const facing = { N: "north", E: "east", S: "south", W: "west" }[boat.dir];
  const tied = boat.tie != null && (mask & (1 << boat.tie)) !== 0 ? ", tied" : "";
  return size + " facing " + facing + tied;
}

function tryMove(index) {
  if (screen !== "play" || anim || overlayMode || !level) return;
  if (views[index].hidden) return;
  const result = trace(level, mask, index);
  const spot = boatSpot(index);
  spawnRing(spot.x, spot.y);
  if (result.type === "tie") {
    shiver(index);
    return;
  }
  if (result.type === "clear") {
    sailOut(index, result.steps);
    return;
  }
  if (result.type === "boat" || result.type === "block") bump(index, result);
}

function sailOut(index, steps) {
  const travel = (steps + level.boats[index].len) * layout.cell + layout.rim;
  const dur = Math.min(760, Math.max(200, (travel / layout.cell) * 92)) / SPEED;
  anim = { kind: "exit", i: index, to: travel, dur: REDUCE ? 40 : dur, elapsed: 0, steps };
  audio.sail();
}

function bump(index, result) {
  const cell = layout.cell;
  const steps = result.steps;
  const to = steps === 0 ? cell * 0.28 : (steps + 0.14) * cell;
  const dur = (110 + steps * 70) / SPEED;
  anim = {
    kind: "bump",
    phase: "out",
    i: index,
    to,
    dur: REDUCE ? 30 : dur,
    elapsed: 0,
    steps,
    blocker: result.type === "boat" ? result.boat : null,
    blockAt: result.at || null,
  };
  audio.sail();
}

function boatSpot(index) {
  const boat = level.boats[index];
  const center = cellCenter(layout, boat.c, boat.r);
  const d = DIRS[boat.dir];
  const mid = ((boat.len - 1) / 2) * layout.cell;
  return { x: center.x - d.c * mid, y: center.y - d.r * mid };
}

function shiver(index) {
  anim = { kind: "shiver", i: index, dur: (REDUCE ? 40 : 260) / SPEED, elapsed: 0 };
  views[index].pulse = 1;
  audio.clink();
  buzz(8);
  say("Still tied.");
}

function finishExit(index) {
  const pose = edgePoint(index, anim.steps);
  views[index].hidden = true;
  views[index].offset = 0;
  mask &= ~(1 << index);
  spawnRing(pose.x, pose.y);
  audio.leave();
  buzz(10);
  say("Boat left.");
  anim = null;
  placeHits();
  if (mask === 0) {
    spawnRing(layout.width / 2, layout.height / 2);
    spawnRing(layout.width / 2, layout.height / 2);
    anim = { kind: "pause", dur: (REDUCE ? 40 : 160) / SPEED, elapsed: 0, then: "win" };
  }
}

function edgePoint(index, steps) {
  const boat = level.boats[index];
  const d = DIRS[boat.dir];
  const c = Math.max(0, Math.min(level.cols - 1, boat.c + d.c * steps));
  const r = Math.max(0, Math.min(level.rows - 1, boat.r + d.r * steps));
  const center = cellCenter(layout, c, r);
  return { x: center.x + d.c * layout.cell * 0.45, y: center.y + d.r * layout.cell * 0.45 };
}

function loseHeart() {
  hearts = Math.max(0, hearts - 1);
  renderHearts(true);
  if (hearts === 0) {
    pendingFail = true;
    say("Out of hearts.");
    buzz([24, 30, 24]);
    audio.fail();
  } else {
    say("Bumped. " + heartPhrase(hearts) + ".");
    buzz(16);
  }
}

const INTRO = {
  dock: "Rocks in the lanes. Dock paint is yours.",
  ice: "Some boats are tied. Moon gloss is yours.",
};

function paintCardColours(name) {
  cardColours.innerHTML = "";
  if (!name || !PALETTES[name]) {
    cardColours.hidden = true;
    return;
  }
  cardColours.hidden = false;
  for (const color of PALETTES[name].slice(0, 4)) {
    const chip = document.createElement("span");
    chip.style.background = color;
    cardColours.appendChild(chip);
  }
}

function paintHint() {
  const n = save.hints;
  hintCountEl.textContent = String(n);
  hintBtn.disabled = n <= 0;
  hintBtn.setAttribute("aria-label", n === 1 ? "Hint, 1 left" : "Hint, " + n + " left");
}

function useHint() {
  if (screen !== "play" || anim || overlayMode || !level) return;
  if (save.hints <= 0) {
    say("No hints left.");
    return;
  }
  const free = freeBoats(level, mask).filter((index) => !views[index].hidden);
  if (!free.length) {
    say("Nothing can leave yet.");
    return;
  }
  save.hints -= 1;
  persist();
  paintHint();
  views.forEach((view) => { view.hint = 0; });
  views[free[0]].hint = 1;
  audio.blip();
  say("That one can go.");
}

function showWin() {
  const id = String(level.id);
  const before = areaClear(level.area);
  const earned = hearts;
  const prev = save.stars[id] || 0;
  save.stars[id] = Math.max(prev, earned);
  const just = prev === 0 && !before && areaClear(level.area);
  if (just) save.hints += 1;
  persist();
  paintHint();
  const area = AREAS.find((item) => item.id === level.area);
  const nextArea = AREAS[AREAS.findIndex((item) => item.id === level.area) + 1];
  overlay.classList.remove("unlock");
  paintCardColours(null);
  hits.inert = true;
  cardStars.innerHTML = starRow(earned);
  cardStars.setAttribute("aria-label", earned + (earned === 1 ? " star" : " stars"));
  if (just && nextArea) {
    overlayMode = "unlock";
    overlay.classList.add("unlock");
    cardKicker.textContent = area.name + " is done.";
    cardTitle.textContent = nextArea.name;
    cardNote.textContent = INTRO[nextArea.id];
    paintCardColours(nextArea.perk);
    cardGo.textContent = "Let's go";
    cardMap.hidden = true;
  } else {
    overlayMode = "win";
    cardKicker.textContent = levelLabel(level);
    cardTitle.textContent = "All clear.";
    cardNote.textContent = just ? area.done : STAR_LINE[earned];
    cardGo.textContent = level.id === LEVELS.length ? "Levels" : "Next";
    cardMap.hidden = level.id === LEVELS.length;
  }
  hintEl.hidden = true;
  overlay.hidden = false;
  cardGo.focus();
  if (!REDUCE) {
    box.classList.add("bounce");
    setTimeout(() => box.classList.remove("bounce"), 450);
  }
  spawnConfetti();
  audio.win();
  buzz([12, 36, 16]);
  say("All clear.");
}

function showFail() {
  pendingFail = false;
  overlayMode = "fail";
  overlay.classList.remove("unlock");
  paintCardColours(null);
  hits.inert = true;
  cardKicker.textContent = levelLabel(level);
  cardTitle.textContent = "Out of hearts.";
  cardStars.innerHTML = "";
  cardStars.removeAttribute("aria-label");
  cardNote.textContent = "";
  cardGo.textContent = "Try again";
  cardMap.hidden = true;
  hintEl.hidden = true;
  overlay.hidden = false;
  cardGo.focus();
}

function spawnWake(index) {
  const pose = boatPose(layout, level.boats[index], views[index].offset, 0);
  particles.push({
    kind: "wake",
    x: pose.sternX,
    y: pose.sternY,
    life: 0,
    max: 260,
    size: layout.cell * 0.16,
  });
}

function spawnRing(x, y) {
  particles.push({ kind: "ring", x, y, life: 0, max: 520, size: layout.cell * 0.2 });
  particles.push({ kind: "ring", x, y, life: 0, max: 700, size: layout.cell * 0.12 });
}

function spawnImpact(index) {
  const pose = boatPose(layout, level.boats[index], views[index].offset, 0);
  for (let n = 0; n < 6; n++) {
    const angle = (n / 6) * Math.PI * 2;
    particles.push({
      kind: "spark",
      x: pose.x,
      y: pose.y,
      vx: Math.cos(angle) * 0.11,
      vy: Math.sin(angle) * 0.11,
      life: 0,
      max: 240,
      size: 3.5,
    });
  }
}

function shatter(index) {
  const pose = boatPose(layout, level.boats[index], views[index].offset || 0, 0);
  audio.thaw();
  for (let n = 0; n < 8; n++) {
    const angle = (n / 8) * Math.PI * 2;
    particles.push({
      kind: "ice",
      x: pose.x,
      y: pose.y,
      vx: Math.cos(angle) * 0.08,
      vy: Math.sin(angle) * 0.08 - 0.02,
      g: 0.00035,
      spin: angle,
      life: 0,
      max: 460,
      size: 7,
    });
  }
}

function spawnConfetti() {
  const rect = app.getBoundingClientRect();
  const colors = PALETTES[activePalette()];
  for (let n = 0; n < 36; n++) {
    confetti.push({
      x: rect.left + 16 + Math.random() * (rect.width - 32),
      y: rect.top + 30 + Math.random() * 20,
      vx: (Math.random() - 0.5) * 0.16,
      vy: 0.05 + Math.random() * 0.16,
      g: 0.00032,
      life: 0,
      max: 900 + Math.random() * 400,
      size: 7 + Math.random() * 5,
      color: colors[n % colors.length],
      spin: Math.random() * 4,
    });
  }
}

function update(dt) {
  time += dt;
  if (anim) {
    anim.elapsed += dt;
    const t = Math.min(1, anim.elapsed / anim.dur);
    const view = views[anim.i];
    if (anim.kind === "exit" && view) {
      view.offset = anim.to * easeOut(t);
      if (time - view.lastWake > 34) {
        view.lastWake = time;
        spawnWake(anim.i);
      }
      if (t >= 1) finishExit(anim.i);
    } else if (anim.kind === "bump" && view) {
      if (anim.phase === "out") {
        view.offset = anim.to * easeOut(t);
        if (time - view.lastWake > 34) {
          view.lastWake = time;
          spawnWake(anim.i);
        }
        if (t >= 1) {
          anim.phase = "shake";
          anim.elapsed = 0;
          anim.dur = (REDUCE ? 30 : 140) / SPEED;
          view.offset = anim.to;
          audio.bump();
          spawnImpact(anim.i);
          if (anim.blocker != null && views[anim.blocker]) views[anim.blocker].flash = 1;
          if (anim.blockAt) blockFlash = { c: anim.blockAt.c, r: anim.blockAt.r, t: 1 };
          if (!REDUCE) box.classList.add("shake");
          loseHeart();
        }
      } else if (anim.phase === "shake") {
        view.shake = Math.sin(t * Math.PI * 6) * (1 - t) * layout.cell * 0.09;
        if (t >= 1) {
          box.classList.remove("shake");
          view.shake = 0;
          anim.phase = "back";
          anim.elapsed = 0;
          anim.dur = (REDUCE ? 30 : 150 + anim.steps * 50) / SPEED;
          anim.from = view.offset;
        }
      } else if (anim.phase === "back") {
        view.offset = anim.from * (1 - easeIn(t));
        if (t >= 1) {
          view.offset = 0;
          anim = null;
          if (pendingFail) showFail();
        }
      }
    } else if (anim.kind === "shiver" && view) {
      view.shake = Math.sin(t * Math.PI * 7) * (1 - t) * layout.cell * 0.07;
      view.pulse = 1 - t;
      if (t >= 1) {
        view.shake = 0;
        view.pulse = 0;
        anim = null;
      }
    } else if (anim.kind === "pause") {
      if (t >= 1) {
        const next = anim.then;
        anim = null;
        if (next === "win") showWin();
      }
    }
  }

  if (level && screen === "play") {
    level.boats.forEach((boat, index) => {
      const frozen = boat.tie != null && (mask & (1 << boat.tie)) !== 0 && !views[index].hidden;
      if (views[index].frozen && !frozen) shatter(index);
      views[index].frozen = frozen;
      const target = frozen ? 1 : 0;
      views[index].frost += (target - views[index].frost) * Math.min(1, dt / (REDUCE ? 16 : 160));
      if (views[index].flash > 0) views[index].flash = Math.max(0, views[index].flash - dt / (REDUCE ? 90 : 480));
      if (views[index].hint > 0) views[index].hint = Math.max(0, views[index].hint - dt / (REDUCE ? 220 : 1700));
    });
  }
  if (blockFlash) {
    blockFlash.t -= dt / (REDUCE ? 90 : 480);
    if (blockFlash.t <= 0) blockFlash = null;
  }

  for (const particle of particles) {
    particle.life += dt;
    particle.x += (particle.vx || 0) * dt;
    particle.y += (particle.vy || 0) * dt;
    if (particle.g) particle.vy += particle.g * dt;
  }
  particles = particles.filter((particle) => particle.life < particle.max);
  for (const piece of confetti) {
    piece.life += dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += piece.g * dt;
  }
  confetti = confetti.filter((piece) => piece.life < piece.max);
}

function render() {
  if (screen === "title") {
    const wrap = hero.parentElement;
    const ctx = fitCanvas(hero, wrap.clientWidth, wrap.clientHeight);
    drawHero(ctx, wrap.clientWidth, wrap.clientHeight, time, activePalette());
  }
  if (screen === "play" && level && layout) {
    const ctx = fitCanvas(board, layout.width, layout.height);
    drawBoard(ctx, layout, level, {
      area: level.area,
      palette: activePalette(),
      time,
      boats: views,
      particles,
      hover,
      reduce: REDUCE,
      blockFlash,
    });
  }
  const fxCtx = fitCanvas(fx, window.innerWidth, window.innerHeight);
  drawConfetti(fxCtx, confetti);
}

function layoutHero() {
  const wrap = hero.parentElement;
  fitCanvas(hero, wrap.clientWidth || 320, wrap.clientHeight || 148);
}

function wake() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

function sleep() {
  running = false;
}

function frame(now) {
  if (!running) return;
  const dt = Math.min(34, now - last);
  last = now;
  update(dt);
  render();
  if (screen === "map" && confetti.length === 0 && particles.length === 0) {
    running = false;
    return;
  }
  requestAnimationFrame(frame);
}

function easeOut(t) { return 1 - (1 - t) ** 3; }
function easeIn(t) { return t * t; }

playBtn.addEventListener("click", () => {
  audio.blip();
  if (allClear()) startLevel(1);
  else startLevel(continueId());
});

mapBtn.addEventListener("click", () => {
  audio.blip();
  showMap();
});

backBtn.addEventListener("click", () => {
  audio.blip();
  if (screen === "play") showMap();
  else showTitle();
});

restartBtn.addEventListener("click", () => {
  if (!level || screen !== "play") return;
  audio.blip();
  startLevel(level.id);
});

hintBtn.addEventListener("click", () => useHint());

muteBtn.addEventListener("click", () => {
  save.mute = !save.mute;
  audio.setMuted(save.mute);
  persist();
  paintMute();
  if (!save.mute) audio.blip();
});

cardGo.addEventListener("click", () => {
  audio.blip();
  if (overlayMode === "fail") {
    startLevel(level.id);
    return;
  }
  if (level.id === 30) showMap();
  else startLevel(level.id + 1);
});

cardMap.addEventListener("click", () => {
  audio.blip();
  showMap();
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && screen !== "title") {
    if (screen === "play") showMap();
    else showTitle();
  }
});

stage.addEventListener("pointerdown", (event) => {
  if (event.target !== stage && event.target !== box) return;
  if (!layout || overlayMode) return;
  const rect = board.getBoundingClientRect();
  spawnRing(event.clientX - rect.left, event.clientY - rect.top);
});

box.addEventListener("contextmenu", (event) => event.preventDefault());

window.addEventListener("resize", () => {
  if (screen === "play") layoutBoard();
  if (screen === "title") layoutHero();
});

paintHint();
showTitle();

if (params.has("debug")) {
  window.__CASTOFF = {
    state() {
      const rect = board.getBoundingClientRect();
      return {
        screen,
        levelId: level ? level.id : null,
        hearts,
        hints: save.hints,
        busy: !!anim,
        overlay: overlayMode,
        stars: { ...save.stars },
        palette: activePalette(),
        boats: level ? level.boats.map((boat, index) => {
          const center = cellCenter(layout, boat.c, boat.r);
          const d = DIRS[boat.dir];
          const mid = ((boat.len - 1) / 2) * layout.cell;
          return {
            i: index,
            dir: boat.dir,
            len: boat.len,
            tie: boat.tie ?? null,
            hidden: views[index].hidden,
            can: trace(level, mask, index).type,
            x: rect.left + center.x - d.c * mid,
            y: rect.top + center.y - d.r * mid,
          };
        }) : [],
      };
    },
    solve() {
      return level ? solve(level) : null;
    },
    start(id) { startLevel(id); },
  };
}
