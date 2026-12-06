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
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="30" cy="14" rx="8" ry="5" fill="#3cb85a" stroke="#3b2a20" stroke-width="3" transform="rotate(24 30 14)"/><circle cx="24" cy="28" r="13" fill="#ff4f86" stroke="#3b2a20" stroke-width="3"/><circle cx="19" cy="24" r="3" fill="#ffd0e2"/></svg>`;
}

function starSvg(on) {
  const fill = on ? "#ffd447" : "#fff";
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4 14.7 8.6 21.4 9.3 16.4 13.8 17.8 20.5 12 17.1 6.2 20.5 7.6 13.8 2.6 9.3 9.3 8.6Z" fill="${fill}" stroke="#3b2a20" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
}

function starRow(n, pop) {
  return `<span class="stars${pop ? " big" : ""}">${[0, 1, 2].map((i) => `<span class="star${pop && i < n ? " pop" : ""}">${starSvg(i < n)}</span>`).join("")}</span>`;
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

function hedgehog(color) {
  const body = color ? "#d4843c" : "#3b2a20";
  const belly = color ? "#f2c7a0" : "#3b2a20";
  const spine = color ? "#8a4b22" : "#3b2a20";
  const eye = color ? "#3b2a20" : "#3b2a20";
  return `<svg viewBox="0 0 80 80" aria-hidden="true">
    <path d="M18 42 8 28l12 6M28 30 24 14l12 12M42 26l6-14 4 16M56 34l14-8-6 14" fill="${spine}"/>
    <ellipse cx="40" cy="48" rx="22" ry="18" fill="${body}" stroke="#3b2a20" stroke-width="3"/>
    <ellipse cx="46" cy="52" rx="12" ry="10" fill="${belly}"/>
    <circle cx="34" cy="46" r="2.4" fill="${eye}"/>
    <circle cx="48" cy="46" r="2.4" fill="${eye}"/>
    <ellipse cx="42" cy="54" rx="4" ry="3" fill="${color ? "#e88b93" : "#3b2a20"}"/>
  </svg>`;
}

function birdSilhouette() {
  return `<svg viewBox="0 0 80 80" aria-hidden="true"><ellipse cx="40" cy="46" rx="16" ry="14" fill="#3b2a20"/><circle cx="52" cy="38" r="10" fill="#3b2a20"/><path d="M18 42c10-8 16-4 18 2" fill="#3b2a20"/><path d="M60 36l10-4-8 8z" fill="#3b2a20"/></svg>`;
}

function mouseSilhouette() {
  return `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="48" r="16" fill="#3b2a20"/><circle cx="28" cy="30" r="8" fill="#3b2a20"/><circle cx="52" cy="30" r="8" fill="#3b2a20"/><ellipse cx="58" cy="62" rx="14" ry="6" fill="#3b2a20"/></svg>`;
}

function hatSvg() {
  return `<svg viewBox="0 0 80 64" aria-hidden="true"><ellipse cx="40" cy="44" rx="28" ry="8" fill="#ff6b9a" stroke="#3b2a20" stroke-width="3"/><path d="M22 42c2-18 36-18 36 0" fill="#ff8aab" stroke="#3b2a20" stroke-width="3"/><circle cx="40" cy="20" r="5" fill="#ffd447" stroke="#3b2a20" stroke-width="3"/></svg>`;
}

function palsSvg() {
  return `<svg viewBox="0 0 80 64" aria-hidden="true"><circle cx="28" cy="30" r="12" fill="#3b2a20" opacity="0.35"/><circle cx="52" cy="34" r="14" fill="#3b2a20" opacity="0.35"/></svg>`;
}

function scarfSvg() {
  return `<svg viewBox="0 0 88 64" aria-hidden="true"><path d="M18 26c2-16 22-18 28-8 6-10 24-8 26 8 1 8-4 12-10 12H28c-6 0-11-4-10-12z" fill="#3b2a20" opacity="0.38"/><path d="M30 38c8 6 22 6 30 0" fill="none" stroke="#3b2a20" stroke-width="7" stroke-linecap="round" opacity="0.38"/><path d="M24 46c10 8 30 8 40 0" fill="none" stroke="#3b2a20" stroke-width="6" stroke-linecap="round" opacity="0.28"/></svg>`;
}

function friendSvg() {
  return `<svg viewBox="0 0 88 64" aria-hidden="true"><circle cx="24" cy="24" r="10" fill="#3b2a20" opacity="0.35"/><ellipse cx="24" cy="46" rx="12" ry="10" fill="#3b2a20" opacity="0.35"/><circle cx="48" cy="20" r="12" fill="#3b2a20" opacity="0.42"/><ellipse cx="48" cy="46" rx="14" ry="12" fill="#3b2a20" opacity="0.42"/><circle cx="70" cy="26" r="8" fill="#3b2a20" opacity="0.28"/><ellipse cx="70" cy="46" rx="10" ry="9" fill="#3b2a20" opacity="0.28"/></svg>`;
}

function lockSvg() {
  return `<svg viewBox="0 0 32 32" aria-hidden="true" width="28" height="28"><rect x="7" y="14" width="18" height="14" rx="3" fill="#fff" stroke="#3b2a20" stroke-width="2.4"/><path d="M11 14v-3a5 5 0 0 1 10 0v3" fill="none" stroke="#3b2a20" stroke-width="2.4"/></svg>`;
}

function prop(kind) {
  const pics = {
    hedge: `<svg viewBox="0 0 72 58"><ellipse cx="36" cy="48" rx="26" ry="6" fill="#6b3d22"/><rect x="14" y="40" width="44" height="10" rx="4" fill="#a86a3a" stroke="#3b2a20" stroke-width="2.4"/><circle cx="22" cy="32" r="15" fill="#2fa84c" stroke="#3b2a20" stroke-width="3"/><circle cx="48" cy="30" r="17" fill="#46c85e" stroke="#3b2a20" stroke-width="3"/><circle cx="34" cy="20" r="12" fill="#b6f58a" stroke="#3b2a20" stroke-width="3"/><ellipse cx="28" cy="18" rx="5" ry="3" fill="#fff" opacity=".55"/></svg>`,
    rock: `<svg viewBox="0 0 64 52"><ellipse cx="32" cy="40" rx="22" ry="7" fill="#5c6d7e"/><path d="M10 32c2-14 12-20 22-20s20 6 22 20c1 8-8 14-22 14S9 40 10 32z" fill="#9aafc2" stroke="#3b2a20" stroke-width="3"/><path d="M18 28c4-8 10-10 14-10" fill="none" stroke="#e7f1f8" stroke-width="3" stroke-linecap="round"/><path d="M24 34l6 6 8-10" fill="none" stroke="#5d7386" stroke-width="2" stroke-linecap="round"/></svg>`,
    cushion: `<svg viewBox="0 0 64 48"><ellipse cx="32" cy="38" rx="27" ry="7" fill="#d23b52"/><path d="M5 24c1-11 12-16 27-16s26 5 27 16c1 9-11 14-27 14S4 33 5 24z" fill="#ff93a4" stroke="#3b2a20" stroke-width="3"/><path d="M16 22c6 7 26 7 32 0" fill="none" stroke="#3b2a20" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="22" cy="24" rx="7" ry="4" fill="#ffd0d8"/></svg>`,
    basket: `<svg viewBox="0 0 64 58"><path d="M20 20c3-10 21-10 24 0" fill="none" stroke="#3b2a20" stroke-width="3.2" stroke-linecap="round"/><path d="M8 26h48l-7 20c-2 6-8 8-17 8s-15-2-17-8z" fill="#ffc44d" stroke="#3b2a20" stroke-width="3"/><path d="M14 28c3 9 10 13 18 13s15-4 18-13" fill="#3aa6e8" stroke="#3b2a20" stroke-width="2.4"/><path d="M22 34v14M32 32v18M42 34v14M12 40h40" stroke="#b87410" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    berry: berrySvg(),
    pad: `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="36" rx="24" ry="15" fill="#3cbe58" stroke="#3b2a20" stroke-width="3"/><path d="M32 24c10 2 18 8 18 14" fill="none" stroke="#1c7a34" stroke-width="2.2" stroke-linecap="round"/><path d="M32 36 L46 26" fill="none" stroke="#157a32" stroke-width="2.4" stroke-linecap="round"/><g stroke="#3b2a20" stroke-width="1.3"><circle cx="30" cy="30" r="3.2" fill="#ff8ab4"/><circle cx="36" cy="33" r="3.2" fill="#ff8ab4"/><circle cx="28" cy="36" r="3.2" fill="#ff8ab4"/><circle cx="34" cy="39" r="3.2" fill="#ff8ab4"/><circle cx="32" cy="35" r="2.3" fill="#ffd447"/></g></svg>`,
  };
  const cls = kind === "cushion" || kind === "basket" ? "bed" : kind === "pad" ? "pad" : kind;
  return `<div class="prop ${cls}">${pics[kind]}</div>`;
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
      <div class="sky">
        <div class="logo-lockup">
          <img class="peek ink idle" src="art/ink-sit.webp" alt="">
          <img class="peek muffin idle" src="art/muffin-sit.webp" alt="">
          <svg class="wordmark" viewBox="0 0 340 86" role="img" aria-label="Ink and Muffin">
            <text x="170" y="64" text-anchor="middle">Ink &amp; Muffin</text>
          </svg>
        </div>
        <div class="heroes">
          <img class="hero ink idle" src="art/ink-sit.webp" alt="">
          <img class="hero muffin idle" src="art/muffin-sit.webp" alt="">
        </div>
      </div>
      <div class="ground">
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
          <button class="btn ghost" id="shop">Shop</button>
          <button class="btn ghost" id="settings">Settings</button>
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

function treeSvg() {
  return `<svg viewBox="0 0 64 80" aria-hidden="true"><rect x="27" y="48" width="10" height="24" rx="3" fill="#8a4e2a" stroke="#3b2a20" stroke-width="2.4"/><circle cx="32" cy="36" r="20" fill="#3cbe58" stroke="#3b2a20" stroke-width="2.6"/><circle cx="18" cy="44" r="12" fill="#62d86e" stroke="#3b2a20" stroke-width="2.4"/><circle cx="46" cy="44" r="13" fill="#49c85e" stroke="#3b2a20" stroke-width="2.4"/></svg>`;
}

function flowerAt(x, y, color) {
  return `<g transform="translate(${x} ${y})" stroke="#3b2a20" stroke-width="1.4"><circle cx="0" cy="-6" r="5" fill="${color}"/><circle cx="6" cy="0" r="5" fill="${color}"/><circle cx="0" cy="6" r="5" fill="${color}"/><circle cx="-6" cy="0" r="5" fill="${color}"/><circle cx="0" cy="0" r="3.2" fill="#ffd447"/></g>`;
}

function flowersSvg() {
  return `<svg viewBox="0 0 92 44" aria-hidden="true">${flowerAt(22, 22, "#ff6b9a")}${flowerAt(50, 16, "#ff8a73")}${flowerAt(74, 26, "#ff6b57")}</svg>`;
}

function reedsSvg() {
  return `<svg viewBox="0 0 70 64" aria-hidden="true"><path d="M16 60c2-24 4-36 0-52M34 60c0-28-6-40-2-54M52 60c-2-22 4-38 8-52" fill="none" stroke="#1f8a3c" stroke-width="3" stroke-linecap="round"/><ellipse cx="16" cy="10" rx="4" ry="6" fill="#8a5a32" stroke="#3b2a20" stroke-width="1.5"/><ellipse cx="32" cy="8" rx="4" ry="6" fill="#c47a3a" stroke="#3b2a20" stroke-width="1.5"/><ellipse cx="60" cy="10" rx="4" ry="6" fill="#8a5a32" stroke="#3b2a20" stroke-width="1.5"/></svg>`;
}

function showMap() {
  const cur = currentIndex();
  const items = [];
  let y = 28;
  items.push({ type: "frostbanner", y });
  y += 92;
  items.push({ type: "pals", y });
  y += 110;
  for (let i = CAMPAIGN.length - 1; i > MEADOW.length; i--) {
    items.push({ type: "level", index: i, y });
    y += 116;
  }
  items.push({ type: "pondbanner", y });
  y += 108;
  items.push({ type: "level", index: MEADOW.length, y });
  y += 116;
  items.push({ type: "bram", y });
  y += 108;
  for (let i = MEADOW.length - 1; i > 0; i--) {
    items.push({ type: "level", index: i, y });
    y += 116;
  }
  items.push({ type: "meadowbanner", y });
  y += 108;
  items.push({ type: "level", index: 0, y });
  y += 120;
  const bram = items.find((item) => item.type === "bram");
  const pondBanner = items.find((item) => item.type === "pondbanner");
  const meadowBanner = items.find((item) => item.type === "meadowbanner");
  const pondTop = Math.min(...items.filter((item) => item.type === "level" && item.index >= MEADOW.length).map((item) => item.y)) - 70;
  const wobble = [0, 36, 54, 18, -20, -48, -24, 14];

  const bands = `
    <div class="band frost" style="top:0;height:${pondTop}px"></div>
    <div class="band pond" style="top:${pondTop}px;height:${bram.y - pondTop + 10}px"></div>
    <div class="band meadow" style="top:${bram.y - 16}px;height:${y - bram.y + 30}px"></div>
    <svg class="pondwash" style="top:${pondTop - 10}px" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 28 C 40 8 80 48 130 30 S 220 6 270 32 360 52 400 24 V 90 H 0 Z" fill="#4eb3ea"/><path d="M0 48 C 60 30 100 66 160 50 S 260 28 320 54 380 70 400 48 V 90 H 0 Z" fill="#2f98d4" opacity="0.85"/></svg>`;

  const nodes = items.map((item) => {
    if (item.type === "frostbanner") {
      return `<div class="zonebanner frost" style="top:${item.y}px"><b>Frost</b><small>Coming next week</small></div>`;
    }
    if (item.type === "pondbanner") {
      return `<div class="zonebanner pond" style="top:${item.y}px">Pond</div>`;
    }
    if (item.type === "meadowbanner") {
      return `<div class="zonebanner meadow" style="top:${item.y}px">Meadow</div>`;
    }
    if (item.type === "pals") {
      return `<div class="pal dim" style="top:${item.y}px;left:calc(50% - 70px)">${birdSilhouette()}</div>
        <div class="pal dim" style="top:${item.y + 16}px;left:calc(50% + 70px)">${mouseSilhouette()}</div>`;
    }
    if (item.type === "bram") {
      const met = meadowDone();
      return `<div class="pal pin${met ? "" : " dim"}" style="top:${item.y}px;left:calc(50% + ${wobble[4]}px)">
        ${hedgehog(met)}${met ? "<b>Bram</b>" : ""}</div>`;
    }
    const def = CAMPAIGN[item.index];
    const ox = wobble[item.index % wobble.length];
    const num = item.index + 1;
    const state = item.index < cur ? "done" : item.index === cur ? "now" : "lock";
    const stars = state === "done" ? starRow(bestStars(def), false) : "";
    const chip = state === "now" ? `<span class="playchip bounce">Play</span>` : "";
    const lock = state === "lock" ? `<span class="badge" aria-hidden="true">${lockSvg()}</span>` : "";
    const tag = state === "lock" ? "div" : "button";
    const extra = state === "lock" ? "" : ` data-id="${def.id}"`;
    return `<${tag} class="node ${state} pin" style="top:${item.y}px;left:calc(50% + ${ox}px)"${extra} aria-label="Level ${num}"><span class="num">${num}</span>${stars}${chip}${lock}</${tag}>`;
  }).join("");

  const scenery = `
    <div class="deco tree" style="top:${meadowBanner.y - 210}px;left:4%">${treeSvg()}</div>
    <div class="deco flowers" style="top:${meadowBanner.y - 40}px;left:74%">${flowersSvg()}</div>
    <div class="deco tree" style="top:${meadowBanner.y - 520}px;left:76%">${treeSvg()}</div>
    <div class="deco flowers" style="top:${meadowBanner.y - 700}px;left:6%">${flowersSvg()}</div>
    <div class="deco tree small" style="top:${meadowBanner.y - 980}px;left:5%">${treeSvg()}</div>
    <div class="deco reeds" style="top:${pondBanner.y - 30}px;left:4%">${reedsSvg()}</div>
    <div class="deco reeds" style="top:${pondBanner.y - 250}px;left:78%">${reedsSvg()}</div>
    <div class="deco reeds" style="top:${pondBanner.y - 520}px;left:6%">${reedsSvg()}</div>`;

  app.innerHTML = `
    <div class="view">
      <header class="topbar mapbar">
        <button class="iconbtn" id="back" aria-label="Home">${iconArrow("left")}</button>
        <span class="berrycount">${berrySvg()} ${save.berries}</span>
        <span style="width:48px"></span>
      </header>
      <div class="mapscroll" id="scroller">
        <div class="world" id="world" style="height:${y}px">
          ${bands}
          ${scenery}
          <svg class="trail" id="trail" aria-hidden="true">
            <path class="under" id="under"></path>
            <path class="dots" id="dots"></path>
          </svg>
          ${nodes}
        </div>
      </div>
    </div>`;

  app.querySelector("#back").onclick = () => { location.hash = "#/"; };
  app.querySelectorAll(".node[data-id]").forEach((btn) => {
    btn.onclick = () => { location.hash = `#/play/${btn.dataset.id}`; };
  });

  const world = app.querySelector("#world");
  const drawPath = () => {
    const pins = [...world.querySelectorAll(".pin")];
    const wr = world.getBoundingClientRect();
    const pts = pins.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2 - wr.left, y: r.top + r.height / 2 - wr.top };
    }).sort((a, b) => b.y - a.y);
    const svg = app.querySelector("#trail");
    svg.setAttribute("viewBox", `0 0 ${world.clientWidth} ${world.clientHeight}`);
    const d = curve(pts);
    app.querySelector("#under").setAttribute("d", d);
    app.querySelector("#dots").setAttribute("d", d);
  };
  requestAnimationFrame(() => {
    drawPath();
    const scroller = app.querySelector("#scroller");
    const focus = app.querySelector(".node.now") || app.querySelector(".banner");
    if (focus && scroller) {
      scroller.scrollTop = Math.max(0, focus.offsetTop - scroller.clientHeight * 0.45);
    }
  });

  if (meadowDone() && !save.metBram) {
    const meet = document.createElement("div");
    meet.className = "meet";
    meet.innerHTML = `<div class="meetcard">${hedgehog(true)}<h2>Bram</h2><button class="btn coral" id="hi">Hi</button></div>`;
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

function curve(pts) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    d += ` Q ${a.x.toFixed(1)} ${a.y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

function showShop() {
  app.innerHTML = `
    <div class="view">
      <header class="topbar">
        <button class="iconbtn" id="back" aria-label="Home">${iconArrow("left")}</button>
        <h1>Shop</h1>
        <span style="width:48px"></span>
      </header>
      <div class="page shoppage">
        <h1>Coming soon</h1>
        <div class="teases">
          <div class="tease">${hatSvg()}Cosy hats</div>
          <div class="tease">${palsSvg()}New friends</div>
        </div>
        <div class="sooncol">
          <article class="soon">
            <div class="art">${scarfSvg()}</div>
            <div><h2>Hats and scarves</h2><p>Coming soon</p></div>
          </article>
          <article class="soon">
            <div class="art">${friendSvg()}</div>
            <div><h2>Friends</h2><p>Coming soon</p></div>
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
          <button class="btn ghost howto" id="howto">How to play</button>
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
          <button class="btn ghost" id="no">No</button>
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
        <div class="moves"><b id="count">0</b><small class="goal">Par ${level.par}</small></div>
        ${side}
      </header>
      <div class="stage ${level.zone}" id="stage">
        <div class="board ${level.zone}" id="board"></div>
      </div>
    </div>`;

  const board = app.querySelector("#board");
  const stage = app.querySelector("#stage");

  function buildBoard() {
    board.innerHTML = "";
    board.style.gridTemplateColumns = `repeat(${level.w}, var(--tile))`;
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        const id = y * level.w + x;
        const cell = document.createElement("div");
        cell.className = `tile ${tileKind(level, x, y)}`;
        cell.dataset.cell = String(id);
        cell.style.zIndex = String(y);
        cell.innerHTML = `<i class="face"></i>`;
        const t = level.tiles[y][x];
        if (t === "#") cell.insertAdjacentHTML("beforeend", prop("hedge"));
        if (t === "R") cell.insertAdjacentHTML("beforeend", prop("rock"));
        if (t === "L" && (state.sunk & (1 << level.lilyIndex.get(id))) === 0) {
          cell.insertAdjacentHTML("beforeend", prop("pad"));
        }
        if (level.cushion.x === x && level.cushion.y === y) cell.insertAdjacentHTML("beforeend", prop("cushion"));
        if (level.basket.x === x && level.basket.y === y) cell.insertAdjacentHTML("beforeend", prop("basket"));
        if (level.berries.includes(id) && !picked.has(id)) cell.insertAdjacentHTML("beforeend", prop("berry"));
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
    const gap = 4;
    const pad = 8;
    const border = 3;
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
    cell?.querySelector(".prop.pad")?.remove();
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
          <button class="btn ghost" id="tomap">Map</button>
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
