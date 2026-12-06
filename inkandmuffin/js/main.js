import { CAMPAIGN, MEADOW, dailyForKey } from "../levels.mjs";
import { parse, slide, initialState, starsFor, DIRS } from "../solver.mjs";
import { blip, buzz, unlock, setSound } from "./audio.js";
import { openTips } from "./tips.js";

const KEY = "inkandmuffin.v2";
const app = document.querySelector("#app");
const live = document.querySelector("#live");
const reduceQ = window.matchMedia("(prefers-reduced-motion: reduce)");

const DIR = Object.fromEntries(DIRS.map((d) => [d.id, d]));

function blank() {
  return {
    best: {},
    got: {},
    cleared: {},
    berries: 0,
    streak: 0,
    lastDaily: "",
    metBram: false,
    tutorialDone: false,
    seenTips: {},
    settings: { sound: true, motion: null },
  };
}

let save = load();
let cleanup = () => {};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const data = JSON.parse(raw);
    return {
      ...blank(),
      ...data,
      best: data.best || {},
      got: data.got || {},
      cleared: data.cleared || {},
      seenTips: data.seenTips || {},
      settings: { ...blank().settings, ...(data.settings || {}) },
    };
  } catch {
    return blank();
  }
}

function write() {
  localStorage.setItem(KEY, JSON.stringify(save));
  setSound(save.settings.sound !== false);
}

function dateKey(d) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

function shiftKey(key, days) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return dateKey(dt);
}

function todayKey() {
  return dateKey(new Date());
}

function motionOn() {
  if (save.settings.motion === true) return true;
  if (save.settings.motion === false) return false;
  return !reduceQ.matches;
}

function applyMotion() {
  document.documentElement.dataset.motion = motionOn() ? "on" : "off";
}

function say(text) {
  live.textContent = text;
}

function berrySvg() {
  return `<img class="berryicon" src="art/berry.webp" alt="">`;
}

function starImg(on) {
  return `<img src="art/${on ? "star_full" : "star_empty"}.webp" alt="">`;
}

function starRow(n, pop) {
  return `<span class="stars${pop ? " big" : ""}">${[0, 1, 2].map((i) => `<span class="star${pop && i < n ? " pop" : ""}">${starImg(i < n)}</span>`).join("")}</span>`;
}

function iconArrow(dir) {
  const d = dir === "left"
    ? "M15 5 7 12l8 7"
    : "M8 7v4H4M8 11l8-6M8 11l8 6M8 11h12";
  if (dir === "restart") {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2-5" fill="none" stroke="#3b2a20" stroke-width="2.6" stroke-linecap="round"/><path d="M19 4v5h-5" fill="none" stroke="#3b2a20" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="#3b2a20" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

const HEDGE_ART = ["obstacle_bush", "obstacle_log", "obstacle_crate"];

function prop(kind, src) {
  const cls = kind === "cushion" || kind === "basket" ? "bed" : kind;
  return `<div class="prop ${cls}"><img src="${src}" alt=""></div>`;
}

function streakText() {
  const today = todayKey();
  const alive = save.lastDaily === today || save.lastDaily === shiftKey(today, -1);
  const n = alive ? save.streak : 0;
  return n === 1 ? "1 day streak" : `${n} day streak`;
}

function bestStars(def) {
  const n = save.best[def.id];
  if (n == null) return 0;
  return starsFor(n, def.par);
}

function currentIndex() {
  const i = CAMPAIGN.findIndex((level) => save.best[level.id] == null);
  return i === -1 ? CAMPAIGN.length : i;
}

function meadowDone() {
  return MEADOW.every((level) => save.best[level.id] != null);
}

function hasProgress() {
  return Object.keys(save.best).length > 0
    || save.berries > 0
    || save.streak > 0
    || !!save.lastDaily
    || save.metBram
    || Object.keys(save.cleared).length > 0;
}

function needsTutorial() {
  if (save.tutorialDone) return false;
  if (hasProgress()) {
    save.tutorialDone = true;
    write();
    return false;
  }
  return true;
}

function untilTomorrow() {
  const now = new Date();
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const mins = Math.max(1, Math.round((next - now) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

const TUTORIAL_LEVEL = {
  id: "tutorial",
  zone: "meadow",
  par: 2,
  rows: ["C.B", ".#.", "...", ".M.", ".I."],
};

const TUTORIAL_STEPS = [
  { text: "This is Ink and Muffin.", target: ".piece" },
  { text: "Help them get home.", target: ".prop.bed" },
  { text: "Swipe to move them.", swipe: true },
  { text: "They always move together.", target: ".piece" },
  { text: "They bump into each other...", target: ".piece" },
  { text: "...and into obstacles.", target: ".prop.hedge, .prop.rock" },
  { text: "Use berries to buy new things for the duo.", target: ".berrycount" },
  { text: "Finish a level to earn berries. Fewer moves means more stars and bigger rewards." },
  { text: "Try to beat the goal.", target: ".goal" },
  { text: "Good luck!" },
];

const ZONE_TIPS = [
  {
    id: "pond",
    text: "Lily pads sink when you step off. After that, they're water.",
    target: ".prop.pad",
    show(level) {
      return level.zone === "pond" && level.lilies.length > 0 && !Object.keys(save.best).some((id) => id.startsWith("p"));
    },
  },
];

function mount(fn) {
  cleanup();
  cleanup = fn() || (() => {});
}

function render() {
  applyMotion();
  setSound(save.settings.sound !== false);
  const hash = location.hash || "#/";
  if (hash === "#/" || hash === "#") mount(showHome);
  else if (hash === "#/map") mount(showMap);
  else if (hash === "#/shop") mount(showShop);
  else if (hash === "#/settings") mount(showSettings);
  else if (hash === "#/daily") mount(showDaily);
  else if (hash === "#/daily/play") playLevel(dailyForKey(todayKey()), true);
  else if (hash === "#/tutorial") mount(() => showLevel(TUTORIAL_LEVEL, false, { tutorial: true }));
  else if (hash.startsWith("#/play/")) {
    const id = hash.slice("#/play/".length);
    const index = CAMPAIGN.findIndex((level) => level.id === id);
    if (index < 0 || index > currentIndex()) {
      location.hash = "#/map";
      return;
    }
    playLevel(CAMPAIGN[index], false);
  } else {
    location.hash = "#/";
  }
}

function showHome() {
  const today = todayKey();
  const done = save.lastDaily === today;
  app.innerHTML = `
    <div class="view home">
      <div class="brand">
        <img class="logo" src="art/logo-text.webp" alt="Ink and Muffin">
        <div class="heroes">
          <img class="hero ink idle" src="art/ink-sit.webp" alt="">
          <img class="hero muffin idle" src="art/muffin-sit.webp" alt="">
        </div>
      </div>
      <div class="homeplate">
        <div class="pills">
          <span class="pill">${streakText()}</span>
          <span class="pill">${berrySvg()} ${save.berries}</span>
        </div>
        <section class="card daily">
          <div>
            <strong>Daily walk</strong>
            <p class="sub">${done ? `Next walk in ${untilTomorrow()}` : "A new path each day"}</p>
          </div>
          <button class="btn yellow" id="walk" ${done ? "disabled" : ""}>${done ? "Done" : "Walk"}</button>
        </section>
        <button class="btn coral big" id="play">Play</button>
        <div class="row">
          <button class="btn cream" id="shop">Shop</button>
          <button class="btn cream" id="settings">Settings</button>
        </div>
        <p class="fine">inkandmuffin.com</p>
      </div>
    </div>`;
  app.querySelector("#play").onclick = () => {
    location.hash = needsTutorial() ? "#/tutorial" : "#/map";
  };
  app.querySelector("#shop").onclick = () => { location.hash = "#/shop"; };
  app.querySelector("#settings").onclick = () => { location.hash = "#/settings"; };
  const walk = app.querySelector("#walk");
  if (!done) walk.onclick = () => { location.hash = "#/daily"; };
  say("Home");
}

// Path spots are percentages of each painted section, bottom level first.
// They follow the sandy path in bg_map_meadow and bg_map_pond.
const MEADOW_SPOTS = [
  [90, 60],
  [82.5, 51.4],
  [75, 40.5],
  [67.5, 57.4],
  [60, 50.3],
  [52.5, 39.8],
  [45, 58],
  [37.5, 46.6],
  [30, 41.7],
  [22.5, 60.5],
  [15, 43],
  [7.5, 48],
];
const POND_SPOTS = [
  [91, 38],
  [81, 48],
  [71, 73],
  [62, 68],
  [50, 30],
  [40, 36],
  [30, 73],
  [18, 42],
  [7, 40],
];

function signPost(label, note, left, top) {
  const noteHtml = note ? `<small>${note}</small>` : "";
  return `<div class="signpost${note ? " stack" : ""}" style="left:${left}%;top:${top}%">
    <img src="art/sign.webp" alt="">
    <b>${label}</b>${noteHtml}
  </div>`;
}

function mapNode(index, cur) {
  const def = CAMPAIGN[index];
  const pond = index >= MEADOW.length;
  const [top, left] = (pond ? POND_SPOTS : MEADOW_SPOTS)[pond ? index - MEADOW.length : index];
  const state = index < cur ? "done" : index === cur ? "now" : "lock";
  const art = state === "now" ? "node_gold" : state === "lock" ? "node_grey" : "node_green";
  const num = index + 1;
  const stars = state === "done" ? starRow(bestStars(def), false) : "";
  const lock = state === "lock" ? `<img class="lock" src="art/padlock.webp" alt="">` : "";
  const marker = state === "now" ? `<i class="marker" aria-hidden="true"></i>` : "";
  const tag = state === "lock" ? "div" : "button";
  const extra = state === "lock" ? "" : ` data-id="${def.id}"`;
  return `<${tag} class="node ${state}" style="left:${left}%;top:${top}%"${extra} aria-label="Level ${num}">
    <img class="disc" src="art/${art}.webp" alt="">
    ${marker}<span class="num">${num}</span>${lock}${stars}
  </${tag}>`;
}

function showMap() {
  const cur = currentIndex();
  const meadowNodes = MEADOW.map((_, i) => mapNode(i, cur)).join("");
  const pondNodes = CAMPAIGN.slice(MEADOW.length).map((_, i) => mapNode(MEADOW.length + i, cur)).join("");
  app.innerHTML = `
    <div class="view">
      <header class="topbar mapbar">
        <button class="iconbtn" id="back" aria-label="Home">${iconArrow("left")}</button>
        <span class="berrycount">${berrySvg()} ${save.berries}</span>
        <span style="width:48px"></span>
      </header>
      <div class="mapscroll" id="scroller">
        <div class="world" id="world">
          <section class="zone frost">
            <div class="snow" aria-hidden="true"></div>
            <div class="fog"></div>
            ${signPost("Frost", "Coming next week", 50, 42)}
            <img class="biglock" src="art/padlock.webp" alt="">
          </section>
          <section class="zone pond">
            <img class="zonebg" alt="" decoding="async" loading="lazy" src="art/bg_map_pond.webp">
            ${signPost("Pond", "", 72, 14)}
            ${pondNodes}
          </section>
          <section class="zone meadow">
            <img class="zonebg" alt="" decoding="async" loading="lazy" src="art/bg_map_meadow.webp">
            ${signPost("Meadow", "", 18, 84)}
            ${meadowNodes}
          </section>
        </div>
      </div>
    </div>`;

  app.querySelector("#back").onclick = () => { location.hash = "#/"; };
  app.querySelectorAll(".node[data-id]").forEach((btn) => {
    btn.onclick = () => { location.hash = `#/play/${btn.dataset.id}`; };
  });

  requestAnimationFrame(() => {
    const focus = app.querySelector(".node.now");
    if (focus) focus.scrollIntoView({ block: "center" });
  });

  if (meadowDone() && !save.metBram) {
    const meet = document.createElement("div");
    meet.className = "meet";
    meet.innerHTML = `<div class="meetcard">
      <div class="cheers"><img src="art/ink-sit.webp" alt=""><img src="art/muffin-sit.webp" alt=""></div>
      <h2>Bram</h2>
      <p>A new friend on the path.</p>
      <button class="btn coral" id="hi">Hi</button>
    </div>`;
    app.querySelector(".view").appendChild(meet);
    meet.querySelector("#hi").onclick = () => {
      save.metBram = true;
      write();
      meet.remove();
    };
  }
  say("Map");
  return () => {};
}

function showShop() {
  app.innerHTML = `
    <div class="view">
      <header class="topbar">
        <button class="iconbtn" id="back" aria-label="Home">${iconArrow("left")}</button>
        <h1>Shop</h1>
        <span class="berrycount">${berrySvg()} ${save.berries}</span>
      </header>
      <div class="page shoppage">
        <div class="sooncol">
          <article class="soon">
            <img src="art/item_hat.webp" alt="">
            <h2>Cosy hats</h2>
            <p>Coming soon</p>
          </article>
          <article class="soon">
            <img src="art/item_scarf.webp" alt="">
            <h2>Warm scarves</h2>
            <p>Coming soon</p>
          </article>
          <article class="soon">
            <img src="art/gift.webp" alt="">
            <h2>Gifts</h2>
            <p>Coming soon</p>
          </article>
        </div>
      </div>
    </div>`;
  app.querySelector("#back").onclick = () => { location.hash = "#/"; };
  say("Shop");
}

function showSettings() {
  let confirmReset = false;
  const draw = () => {
    const sound = save.settings.sound !== false;
    const motion = motionOn();
    app.innerHTML = `
      <div class="view">
        <header class="topbar">
          <button class="iconbtn" id="back" aria-label="Home">${iconArrow("left")}</button>
          <h1>Settings</h1>
          <span style="width:48px"></span>
        </header>
        <div class="page">
          <button class="btn cream howto" id="howto">How to play</button>
          <button class="setting" id="sound" role="switch" aria-checked="${sound}">
            Sound <span class="switch${sound ? " on" : ""}"><i></i></span>
          </button>
          <button class="setting" id="motion" role="switch" aria-checked="${motion}">
            Motion <span class="switch${motion ? " on" : ""}"><i></i></span>
          </button>
          <div class="resetbox" id="resetbox"></div>
        </div>
      </div>`;
    app.querySelector("#back").onclick = () => { location.hash = "#/"; };
    app.querySelector("#howto").onclick = () => { location.hash = "#/tutorial"; };
    app.querySelector("#sound").onclick = () => {
      save.settings.sound = !(save.settings.sound !== false);
      write();
      draw();
    };
    app.querySelector("#motion").onclick = () => {
      save.settings.motion = !motionOn();
      write();
      applyMotion();
      draw();
    };
    const box = app.querySelector("#resetbox");
    if (!confirmReset) {
      box.innerHTML = `<button class="btn coral" id="reset">Reset</button>`;
      box.querySelector("#reset").onclick = () => { confirmReset = true; draw(); };
    } else {
      box.innerHTML = `<p style="text-align:center;font-weight:800;margin:0 0 4px">Reset?</p>
        <div class="row">
          <button class="btn coral" id="yes">Yes</button>
          <button class="btn cream" id="no">No</button>
        </div>`;
      box.querySelector("#yes").onclick = () => {
        save = blank();
        write();
        confirmReset = false;
        location.hash = "#/";
      };
      box.querySelector("#no").onclick = () => { confirmReset = false; draw(); };
    }
  };
  draw();
  say("Settings");
}

function tileKind(level, x, y) {
  const t = level.tiles[y][x];
  const id = y * level.w + x;
  if (t === "W" || t === "L") return "water";
  return "grass";
}

function showDaily() {
  const today = todayKey();
  const done = save.lastDaily === today;
  const when = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
  app.innerHTML = `
    <div class="view">
      <header class="topbar">
        <button class="iconbtn" id="back" aria-label="Home">${iconArrow("left")}</button>
        <h1>Daily walk</h1>
        <span class="berrycount">${berrySvg()} ${save.berries}</span>
      </header>
      <div class="page dailypage">
        <div class="dailycard">
          <div class="dailyfaces">
            <img src="art/ink-sit.webp" alt="">
            <img src="art/muffin-sit.webp" alt="">
          </div>
          <p class="dateline">${when}</p>
          <div class="dailyhero">${done ? "Done for today" : "One path today. Same for everyone."}</div>
          ${done
            ? `<p class="countdown">Next walk in ${untilTomorrow()}</p>`
            : `<button class="btn coral big" id="go">Walk</button>`}
        </div>
      </div>
    </div>`;
  app.querySelector("#back").onclick = () => { location.hash = "#/"; };
  const go = app.querySelector("#go");
  if (go) go.onclick = () => { location.hash = "#/daily/play"; };
  say("Daily walk");
}

function playLevel(def, daily) {
  mount(() => showLevel(def, daily));
}

function showLevel(def, daily, opts = {}) {
  const tutorial = !!opts.tutorial;
  const level = parse(def);
  let state = initialState(level);
  let moves = 0;
  let busy = false;
  let pending = null;
  let solved = false;
  let alive = true;
  const picked = new Set();
  let dustTimer = 0;

  const backHash = daily || tutorial ? "#/" : "#/map";
  const backLabel = daily || tutorial ? "Home" : "Map";
  const side = tutorial
    ? `<span class="berrycount">${berrySvg()} ${save.berries}</span>`
    : `<button class="iconbtn" id="restart" aria-label="Restart">${iconArrow("restart")}</button>`;

  app.innerHTML = `
    <div class="view">
      <header class="topbar levelbar">
        <button class="iconbtn" id="back" aria-label="${backLabel}">${iconArrow("left")}</button>
        <div class="moves"><b id="count">0</b><span class="goal" id="goal"></span></div>
        ${side}
      </header>
      <div class="stage ${level.zone}" id="stage">
        <div class="board ${level.zone}" id="board"></div>
      </div>
    </div>`;

  const board = app.querySelector("#board");
  const stage = app.querySelector("#stage");
  const zoneBg = level.zone === "pond" ? "bg_map_pond" : "bg_map_meadow";
  stage.style.setProperty("--zone-bg", `url("art/${zoneBg}.webp")`);

  function paintGoal() {
    const n = starsFor(moves, level.par);
    const goal = app.querySelector("#goal");
    const stars = [0, 1, 2].map((i) => starImg(i < n)).join("");
    goal.innerHTML = `<span class="goalstars">${stars}</span><small>Goal ${level.par}</small>`;
    const starWord = n === 1 ? "star" : "stars";
    goal.setAttribute("aria-label", `Goal ${level.par}, ${n} ${starWord}`);
  }

  function buildBoard() {
    board.innerHTML = "";
    board.style.gridTemplateColumns = `repeat(${level.w}, var(--tile))`;
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        const id = y * level.w + x;
        const cell = document.createElement("div");
        const shade = (x + y) % 2 === 0 ? " shade" : "";
        cell.className = `tile ${tileKind(level, x, y)}${shade}`;
        cell.dataset.cell = String(id);
        cell.style.zIndex = String(y);
        const t = level.tiles[y][x];
        if (t === "#") {
          const art = HEDGE_ART[(x * 2 + y) % HEDGE_ART.length];
          cell.insertAdjacentHTML("beforeend", prop("hedge", `art/${art}.webp`));
        }
        if (t === "R") cell.insertAdjacentHTML("beforeend", prop("rock", "art/obstacle_rock.webp"));
        if (t === "W" && (x + y) % 2 === 0) cell.insertAdjacentHTML("beforeend", prop("lily", "art/lily.webp"));
        if (t === "L" && (state.sunk & (1 << level.lilyIndex.get(id))) === 0) {
          cell.insertAdjacentHTML("beforeend", prop("pad", "art/lily_flower.webp"));
        }
        if (level.cushion.x === x && level.cushion.y === y) cell.insertAdjacentHTML("beforeend", prop("cushion", "art/home_cushion.webp"));
        if (level.basket.x === x && level.basket.y === y) cell.insertAdjacentHTML("beforeend", prop("basket", "art/home_basket.webp"));
        if (level.berries.includes(id) && !picked.has(id)) cell.insertAdjacentHTML("beforeend", prop("berry", "art/berry.webp"));
        board.appendChild(cell);
      }
    }
    const ink = piece("ink");
    const muffin = piece("muffin");
    board.append(ink, muffin);
    layout();
    poseAt(ink, state.ix, state.iy, homeOf("ink") ? "sleep" : "sit");
    poseAt(muffin, state.mx, state.my, homeOf("muffin") ? "sleep" : "sit");
  }

  function piece(who) {
    const el = document.createElement("div");
    el.className = "piece";
    el.dataset.who = who;
    el.dataset.face = "left";
    el.innerHTML = `<img alt="" src="art/${who}-sit.webp">`;
    return el;
  }

  function pet(who) {
    return board.querySelector(`.piece[data-who="${who}"]`);
  }

  function homeOf(who) {
    if (who === "ink") return state.ix === level.cushion.x && state.iy === level.cushion.y;
    return state.mx === level.basket.x && state.my === level.basket.y;
  }

  function layout() {
    const cs = getComputedStyle(stage);
    const availW = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const availH = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const gap = 5;
    const pad = 10;
    const border = 9;
    const innerW = availW - pad * 2 - border * 2;
    const innerH = availH - pad * 2 - border * 2;
    const tile = Math.floor(Math.min(
      (innerW - gap * (level.w - 1)) / level.w,
      (innerH - gap * (level.h - 1)) / level.h
    ));
    board.style.setProperty("--tile", `${Math.max(48, tile)}px`);
    board.style.setProperty("--gap", `${gap}px`);
    board.style.setProperty("--pad", `${pad}px`);
  }

  function metrics() {
    const cs = getComputedStyle(board);
    return {
      tile: parseFloat(cs.getPropertyValue("--tile")),
      gap: parseFloat(cs.getPropertyValue("--gap")),
      pad: parseFloat(cs.getPropertyValue("--pad")),
    };
  }

  function origin(x, y) {
    const { tile, gap, pad } = metrics();
    return {
      left: pad + x * (tile + gap),
      top: pad + y * (tile + gap),
      w: tile,
      h: tile,
    };
  }

  function poseAt(el, x, y, pose) {
    el.dataset.x = String(x);
    el.dataset.y = String(y);
    el.dataset.pose = pose;
    const img = el.querySelector("img");
    img.src = `art/${el.dataset.who}-${pose}.webp`;
    const o = origin(x, y);
    el.style.width = `${o.w}px`;
    el.style.height = `${o.h}px`;
    el.style.left = `${o.left}px`;
    el.style.top = `${o.top}px`;
    el.style.zIndex = String(20 + y);
    el.style.transform = "";
    const flip = (el.dataset.face || "left") === "right" ? -1 : 1;
    img.style.transform = `scaleX(${flip})`;
    el.classList.toggle("idle", pose === "sit" && motionOn());
  }

  function faceToward(el, x0, x1) {
    if (x1 < x0) el.dataset.face = "left";
    else if (x1 > x0) el.dataset.face = "right";
    const flip = el.dataset.face === "right" ? -1 : 1;
    el.querySelector("img").style.transform = `scaleX(${flip})`;
    if (x1 !== x0) {
      el.style.transform = `rotate(${el.dataset.face === "right" ? 8 : -8}deg)`;
    }
  }

  function glide(el, x0, y0, x1, y1, ms) {
    const from = origin(x0, y0);
    const to = origin(x1, y1);
    el.style.width = `${from.w}px`;
    el.style.height = `${from.h}px`;
    return new Promise((resolve) => {
      const t0 = performance.now();
      function frame(now) {
        if (!alive) return resolve();
        const t = Math.min(1, (now - t0) / ms);
        el.style.left = `${from.left + (to.left - from.left) * t}px`;
        el.style.top = `${from.top + (to.top - from.top) * t}px`;
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      }
      if (ms <= 0) {
        el.style.left = `${to.left}px`;
        el.style.top = `${to.top}px`;
        resolve();
        return;
      }
      requestAnimationFrame(frame);
    });
  }

  function sinkPad(id) {
    const cell = board.querySelector(`[data-cell="${id}"]`);
    const img = cell?.querySelector(".prop.pad img");
    if (!img) return;
    img.src = "art/lily_sinking.webp";
    img.classList.add("sinking");
    setTimeout(() => img.closest(".prop")?.remove(), motionOn() ? 280 : 0);
  }

  function takeBerry(id) {
    if (picked.has(id)) return;
    picked.add(id);
    const cell = board.querySelector(`[data-cell="${id}"]`);
    cell?.querySelector(".prop.berry")?.remove();
    if (cell && motionOn()) {
      for (let i = 0; i < 5; i++) {
        const spark = document.createElement("i");
        spark.className = "spark";
        spark.style.left = `${28 + (i * 11) % 48}%`;
        spark.style.top = `${22 + (i * 17) % 46}%`;
        cell.appendChild(spark);
        setTimeout(() => spark.remove(), 520);
      }
    }
    blip("berry");
    buzz("berry");
  }

  function puff(el) {
    const dot = document.createElement("i");
    dot.className = "puff";
    dot.style.left = `${el.offsetLeft + el.offsetWidth / 2}px`;
    dot.style.top = `${el.offsetTop + el.offsetHeight - 4}px`;
    board.appendChild(dot);
    setTimeout(() => dot.remove(), 420);
  }

  function setBusy(value) {
    busy = value;
    if (board.isConnected) board.dataset.busy = value ? "1" : "0";
  }

  let tipCtl = null;

  async function act(dirId) {
    if (!alive || solved) return;
    if (tipCtl && !tipCtl.isSwipe()) return;
    if (busy) {
      pending = dirId;
      return;
    }
    const dir = DIR[dirId];
    const next = slide(level, state, dir);
    if (!next.moved) {
      blip("bump");
      buzz("bump");
      return;
    }
    setBusy(true);
    moves += 1;
    app.querySelector("#count").textContent = String(moves);
    paintGoal();
    say(`${moves} ${moves === 1 ? "move" : "moves"}`);
    blip("move");
    buzz("move");
    const frames = next.frames;
    const ink = pet("ink");
    const muffin = pet("muffin");
    ink.classList.remove("idle");
    muffin.classList.remove("idle");
    poseAt(ink, state.ix, state.iy, "run");
    poseAt(muffin, state.mx, state.my, "run");
    const ms = motionOn() ? 92 : 0;
    if (motionOn()) {
      dustTimer = setInterval(() => {
        if (alive) { puff(ink); puff(muffin); }
      }, 90);
    }
    for (let i = 1; i < frames.length; i++) {
      const a = frames[i - 1];
      const b = frames[i];
      faceToward(ink, a.ix, b.ix);
      faceToward(muffin, a.mx, b.mx);
      await Promise.all([
        glide(ink, a.ix, a.iy, b.ix, b.iy, ms),
        glide(muffin, a.mx, a.my, b.mx, b.my, ms),
      ]);
      if (!alive) return;
      b.sink.forEach(sinkPad);
      b.berries.forEach(takeBerry);
    }
    clearInterval(dustTimer);
    state = { ix: next.ix, iy: next.iy, mx: next.mx, my: next.my, sunk: next.sunk };
    const inkHome = state.ix === level.cushion.x && state.iy === level.cushion.y;
    const muffinHome = state.mx === level.basket.x && state.my === level.basket.y;
    if (motionOn()) {
      ink.style.transform = "scale(1.12, 0.82)";
      muffin.style.transform = "scale(1.12, 0.82)";
      await wait(90);
      if (!alive) return;
      if (inkHome) ink.style.transform = "translateY(-14px)";
      else ink.style.transform = "";
      if (muffinHome) muffin.style.transform = "translateY(-14px)";
      else muffin.style.transform = "";
      await wait(140);
      if (!alive) return;
    }
    poseAt(ink, state.ix, state.iy, inkHome ? "sleep" : "sit");
    poseAt(muffin, state.mx, state.my, muffinHome ? "sleep" : "sit");
    if (tutorial) {
      setBusy(false);
      tipCtl?.notifySwipe();
      return;
    }
    if (!(inkHome && muffinHome)) {
      setBusy(false);
      if (pending) {
        const nextDir = pending;
        pending = null;
        act(nextDir);
      }
      return;
    }
    solved = true;
    blip("win");
    buzz("win");
    const gained = bank(level, picked, moves, daily);
    const stars = starsFor(moves, level.par);
    if (motionOn()) await wait(220);
    if (!alive) return;
    showSheet(stars, gained);
    setBusy(false);
  }

  function showSheet(stars, gained) {
    const index = CAMPAIGN.findIndex((item) => item.id === level.id);
    const sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.innerHTML = `
      <div class="sheetcard">
        <div class="cheers">
          <img class="${motionOn() ? "idle" : ""}" src="art/ink-cheer.webp" alt="">
          <img class="${motionOn() ? "idle" : ""}" src="art/muffin-cheer.webp" alt="">
        </div>
        ${starRow(stars, true)}
        ${gained > 0 ? `<p class="gain">+${gained} ${berrySvg()}</p>` : ""}
        <button class="btn coral" id="next">Next</button>
        <div class="row">
          <button class="btn yellow" id="again">Replay</button>
          <button class="btn cream" id="tomap">Map</button>
        </div>
      </div>`;
    app.querySelector(".view").appendChild(sheet);
    say(`Cleared, ${stars} ${stars === 1 ? "star" : "stars"}`);
    sheet.querySelector("#next").onclick = () => {
      if (daily || index < 0 || index + 1 >= CAMPAIGN.length) {
        location.hash = daily ? "#/" : "#/map";
      } else location.hash = `#/play/${CAMPAIGN[index + 1].id}`;
    };
    sheet.querySelector("#again").onclick = () => { playLevel(def, daily); };
    sheet.querySelector("#tomap").onclick = () => { location.hash = daily ? "#/" : "#/map"; };
  }

  function onKey(e) {
    const map = { ArrowUp: "U", ArrowDown: "D", ArrowLeft: "L", ArrowRight: "R", w: "U", a: "L", s: "D", d: "R", W: "U", A: "L", S: "D", D: "R" };
    const dir = map[e.key];
    if (!dir) return;
    e.preventDefault();
    unlock();
    act(dir);
  }

  let pointer = null;
  function onDown(e) {
    if (e.button != null && e.button !== 0) return;
    if (e.target.closest("button")) return;
    pointer = { x: e.clientX, y: e.clientY };
    stage.setPointerCapture?.(e.pointerId);
  }
  function onUp(e) {
    if (!pointer) return;
    const dx = e.clientX - pointer.x;
    const dy = e.clientY - pointer.y;
    pointer = null;
    if (Math.hypot(dx, dy) < 24) return;
    unlock();
    act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "R" : "L") : (dy > 0 ? "D" : "U"));
  }

  buildBoard();
  paintGoal();
  board.dataset.busy = "0";
  board.dataset.level = level.id;
  app.querySelector("#back").onclick = () => { location.hash = backHash; };
  const restart = app.querySelector("#restart");
  if (restart) restart.onclick = () => { if (!busy) playLevel(def, daily); };
  window.addEventListener("keydown", onKey);
  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointerup", onUp);
  const onResize = () => { if (alive && !busy) layoutPieces(); };
  window.addEventListener("resize", onResize);

  function layoutPieces() {
    layout();
    poseAt(pet("ink"), state.ix, state.iy, pet("ink").dataset.pose || "sit");
    poseAt(pet("muffin"), state.mx, state.my, pet("muffin").dataset.pose || "sit");
  }

  if (tutorial) {
    tipCtl = openTips(app.querySelector(".view"), TUTORIAL_STEPS, {
      onDone() {
        save.tutorialDone = true;
        write();
        location.hash = "#/play/m1";
      },
    });
  } else {
    const zoneTip = ZONE_TIPS.find((tip) => tip.show(level) && !save.seenTips[tip.id]);
    if (zoneTip) {
      tipCtl = openTips(app.querySelector(".view"), [{ text: zoneTip.text, target: zoneTip.target }], {
        onDone() {
          save.seenTips = { ...save.seenTips, [zoneTip.id]: true };
          write();
          tipCtl = null;
        },
      });
    }
  }

  say(tutorial ? "How to play" : daily ? "Daily walk" : `Level ${CAMPAIGN.findIndex((item) => item.id === level.id) + 1}`);

  return () => {
    alive = false;
    tipCtl?.close();
    clearInterval(dustTimer);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
  };
}

function bank(level, picked, moves, daily) {
  let gained = 0;
  for (const id of picked) {
    const token = `${level.id}:${id}`;
    if (!save.got[token]) {
      save.got[token] = true;
      save.berries += 1;
      gained += 1;
    }
  }
  if (!save.cleared[level.id]) {
    save.cleared[level.id] = true;
    save.berries += 1;
    gained += 1;
  }
  const prev = save.best[level.id];
  if (prev == null || moves < prev) save.best[level.id] = moves;
  if (daily) {
    const today = todayKey();
    if (save.lastDaily !== today) {
      save.streak = save.lastDaily === shiftKey(today, -1) ? save.streak + 1 : 1;
      save.lastDaily = today;
      save.berries += 2;
      gained += 2;
    }
  }
  write();
  return gained;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

window.addEventListener("hashchange", render);
window.addEventListener("pointerdown", () => unlock(), { once: false });
reduceQ.addEventListener?.("change", () => { applyMotion(); });
applyMotion();
setSound(save.settings.sound !== false);
if (!location.hash) location.hash = "#/";
else render();
