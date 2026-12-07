import { CAMPAIGN, MEADOW, POND, dailyForKey } from "../levels.mjs";
import { parse, slide, initialState, starsFor, DIRS } from "../solver.mjs";
import { blip, buzz, unlock, setSound, setHaptics } from "./audio.js";
import { openTips } from "./tips.js";
import {
  ITEMS, SLOTS, STREAKS, blankWear, avatarSrc, bustSrc,
  buyItem, equipItem, takeOff, canClaim, claimDay, itemById,
} from "./catalog.mjs";

const KEY = "inkandmuffin.v2";
const app = document.querySelector("#app");
const live = document.querySelector("#live");
const reduceQ = window.matchMedia("(prefers-reduced-motion: reduce)");
const DIR = Object.fromEntries(DIRS.map((d) => [d.id, d]));

const POSE = {
  ink: {
    sit: "art/ink-sit.webp",
    sleep: "art/ink-sleep.webp",
    cheer: "art/ink-cheer.webp",
    "run-left": "art/poses/ink_run_left.webp",
    "run-up": "art/poses/ink_run_up.webp",
    "run-down": "art/poses/ink_run_down.webp",
  },
  muffin: {
    sit: "art/muffin-sit.webp",
    sleep: "art/muffin-sleep.webp",
    cheer: "art/muffin-cheer.webp",
    "run-left": "art/poses/muffin_run_left.webp",
    "run-up": "art/poses/muffin_run_up.webp",
    "run-down": "art/poses/muffin_run_down.webp",
  },
};

function blank() {
  const wear = blankWear();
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
    settings: { sound: true, haptics: true, motion: null },
    owned: wear.owned,
    equip: wear.equip,
    claims: {},
    welcomed: {},
    freshStreak: false,
  };
}

let save = load();
let cleanup = () => {};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    return normalize(JSON.parse(raw));
  } catch {
    return blank();
  }
}

function normalize(data) {
  const base = blank();
  const equipIn = data.equip || {};
  return {
    ...base,
    ...data,
    best: data.best || {},
    got: data.got || {},
    cleared: data.cleared || {},
    seenTips: data.seenTips || {},
    settings: { ...base.settings, ...(data.settings || {}) },
    owned: { ...base.owned, ...(data.owned || {}), scarf: true, collar: true },
    equip: {
      ink: { ...base.equip.ink, ...(equipIn.ink || {}) },
      muffin: { ...base.equip.muffin, ...(equipIn.muffin || {}) },
    },
    claims: data.claims || {},
    welcomed: data.welcomed || {},
  };
}

function write() {
  localStorage.setItem(KEY, JSON.stringify(save));
  setSound(save.settings.sound !== false);
  setHaptics(save.settings.haptics !== false);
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

function berryImg() {
  return `<img class="berryicon" src="art/berry.webp" alt="">`;
}

function starImgs(n, dropAt) {
  return [0, 1, 2].map((i) => {
    const on = i < n;
    const cls = dropAt === i ? "drop" : "";
    return `<img class="${cls}" src="art/${on ? "star_full" : "star_empty"}.webp" alt="">`;
  }).join("");
}

function btn(kind, label, id) {
  return `<button class="btn ${kind}" ${id ? `id="${id}"` : ""}><span>${label}</span></button>`;
}

function streakAlive() {
  const today = todayKey();
  return save.lastDaily === today || save.lastDaily === shiftKey(today, -1);
}

function streakCount() {
  return streakAlive() ? save.streak : 0;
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

function zoneStars(list) {
  const got = list.reduce((sum, level) => sum + bestStars(level), 0);
  return `${got}/${list.length * 3}`;
}

function hasProgress() {
  return Object.keys(save.best).length > 0 || save.berries > 0 || save.streak > 0 || !!save.lastDaily;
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

function pathX(t) {
  // Each zone starts and ends on the centre line so the bridge joins stay smooth,
  // and each third wiggles on its own shape.
  if (t < 1 / 3) {
    const u = t * 3;
    return 50 - Math.sin(u * Math.PI) * 16 + Math.sin(u * Math.PI * 2) * 10;
  }
  if (t < 2 / 3) {
    const u = (t - 1 / 3) * 3;
    return 50 + Math.sin(u * Math.PI * 2) * 18;
  }
  const u = (t - 2 / 3) * 3;
  return 50 + Math.sin(u * Math.PI) * 14 + Math.sin(u * Math.PI * 3) * 12;
}

function spotFor(zone, indexInZone, count) {
  const local = 0.88 - (indexInZone / Math.max(1, count - 1)) * 0.74;
  const origin = zone === "meadow" ? 2 : zone === "pond" ? 1 : 0;
  const globalT = (origin + local) / 3;
  const worldTop = (origin * 100) / 3 + local * (100 / 3);
  return { top: worldTop, left: pathX(globalT), local };
}

function pathD() {
  let d = "";
  for (let i = 0; i <= 90; i++) {
    const t = i / 90;
    d += `${i ? "L" : "M"}${pathX(t).toFixed(2)} ${(t * 300).toFixed(2)} `;
  }
  return d;
}

const TUTORIAL_LEVEL = {
  id: "tutorial",
  zone: "meadow",
  par: 2,
  rows: ["C.B", ".#.", "...", ".M.", ".I."],
};

const TUTORIAL_STEPS = [
  { text: "This is Ink and Muffin.", speaker: "both", target: ".piece" },
  { text: "This is Ink's cat bed.", speaker: "muffin", target: ".prop.cushion" },
  { text: "This is Muffin's basket.", speaker: "ink", target: ".prop.basket" },
  { text: "Help them get back.", speaker: "both", target: ".prop.bed" },
  { text: "Swipe to move.", speaker: "ink", swipe: "any" },
  { text: "Ink and Muffin always move together.", speaker: "muffin", swipe: "side" },
  { text: "Ink and Muffin bump into each other.", speaker: "ink", target: ".piece" },
  { text: "And into obstacles.", speaker: "muffin", target: ".prop.hedge, .prop.rock" },
  { text: "Berries buy new things.", speaker: "ink", target: ".berrypill" },
  { text: "Fewer moves means more stars.", speaker: "muffin" },
  { text: "Try to beat the goal.", speaker: "ink", target: ".goal" },
  { text: "Good luck!", speaker: "both" },
];

function mount(fn) {
  cleanup();
  cleanup = fn() || (() => {});
}

function render() {
  applyMotion();
  setSound(save.settings.sound !== false);
  setHaptics(save.settings.haptics !== false);
  const hash = location.hash || "#/";
  if (hash === "#/" || hash === "#") mount(showHome);
  else if (hash === "#/map") mount(showMap);
  else if (hash === "#/wardrobe" || hash === "#/shop") mount(showWardrobe);
  else if (hash === "#/streak") mount(showStreak);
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
  } else location.hash = "#/";
}

function showHome() {
  const today = todayKey();
  const done = save.lastDaily === today;
  const ink = avatarSrc("ink", save.equip.ink);
  const muffin = avatarSrc("muffin", save.equip.muffin);
  app.innerHTML = `
    <div class="view home">
      <img class="logo" src="art/ui/logo.webp" alt="Ink and Muffin">
      <section class="panel homebox">
        <div class="pair">
          <img src="${ink}" alt="Ink">
          <img src="${muffin}" alt="Muffin">
        </div>
        <div class="dailycard">
          <button class="streakbtn" id="streak" type="button">
            <img src="art/ui/streak.webp" alt="">
            <b>${streakCount()}</b>
          </button>
          <div class="dailycopy">
            <strong>Daily Challenge</strong>
            <p>${done ? `Next one in ${untilTomorrow()}` : "One puzzle for today"}</p>
          </div>
          ${btn(done ? "quiet" : "green", "Play", "dailypay")}
        </div>
        ${btn("coral big", "Play", "play")}
      </section>
      <div class="navrow">
        ${btn("green", "Wardrobe", "wardrobe")}
        ${btn("coral", "Settings", "settings")}
      </div>
    </div>`;
  const dailyBtn = app.querySelector("#dailypay");
  if (done) dailyBtn.disabled = true;
  else dailyBtn.onclick = () => { location.hash = "#/daily"; };
  app.querySelector("#streak").onclick = () => { location.hash = "#/streak"; };
  app.querySelector("#play").onclick = () => {
    location.hash = needsTutorial() ? "#/tutorial" : "#/map";
  };
  app.querySelector("#wardrobe").onclick = () => { location.hash = "#/wardrobe"; };
  app.querySelector("#settings").onclick = () => { location.hash = "#/settings"; };
  say("Home");
}

function showMap() {
  const cur = currentIndex();
  const pondOpen = meadowDone();
  const d = pathD();
  const meadowNodes = MEADOW.map((level, i) => mapNode(level, i, "meadow", cur)).join("");
  const pondNodes = POND.map((level, i) => mapNode(level, i, "pond", cur, !pondOpen)).join("");
  const bridge = (t) => {
    const x = pathX(t);
    return `<img class="bridge" alt="" style="top:${t * 100}%;left:${x}%" src="art/ui/bridge.webp">`;
  };
  app.innerHTML = `
    <div class="view mapview">
      <header class="topbar">
        ${btn("coral", "← Home", "back")}
        <button class="btn green berrybtn" id="wardrobe" type="button"><span>Wardrobe ${berryImg()} ${save.berries}</span></button>
      </header>
      <div class="mapscroll" id="scroller">
        <div class="world">
          <section class="zone frost locked">
            <img class="zonebg" alt="" decoding="async" loading="lazy" src="art/map/frost.webp">
            <div class="dim"></div>
            <div class="sign frostsign"><img src="art/ui/sign2.webp" alt=""><b>Frost</b><small>Coming next week</small></div>
            <img class="biglock" src="art/padlock.webp" alt="">
          </section>
          <section class="zone pond${pondOpen ? "" : " locked"}">
            <img class="zonebg" alt="" decoding="async" loading="lazy" src="art/map/pond.webp">
            ${pondOpen ? "" : `<div class="dim"></div>`}
            <div class="sign" style="left:72%;top:16%"><img src="art/ui/sign2.webp" alt=""><b>Pond</b><small>${zoneStars(POND)}</small></div>
            <img class="critter duck" src="art/ui/duck.webp" alt="">
            ${pondOpen ? "" : `<img class="biglock" src="art/padlock.webp" alt="">`}
            <p class="tease">A new friend is on the way. Coming soon.</p>
          </section>
          <section class="zone meadow">
            <img class="zonebg" alt="" decoding="async" loading="lazy" src="art/map/meadow.webp">
            <div class="sign" style="left:16%;top:48%"><img src="art/ui/sign2.webp" alt=""><b>Meadow</b><small>${zoneStars(MEADOW)}</small></div>
            <img class="critter lady" src="art/ui/ladybird.webp" alt="">
          </section>
          <svg class="mappath" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">
            <path class="edge" d="${d}"></path>
            <path class="dirt" d="${d}"></path>
            <path class="dash" d="${d}"></path>
          </svg>
          ${bridge(2 / 3)}
          ${bridge(1 / 3)}
          ${meadowNodes}
          ${pondNodes}
          ${mapPets()}
        </div>
      </div>
    </div>`;
  app.querySelector("#back").onclick = () => { location.hash = "#/"; };
  app.querySelector("#wardrobe").onclick = () => { location.hash = "#/wardrobe"; };
  app.querySelectorAll(".node[data-id]").forEach((node) => {
    node.onclick = () => { location.hash = `#/play/${node.dataset.id}`; };
  });
  requestAnimationFrame(() => {
    const focus = app.querySelector(".node.now");
    if (focus) focus.scrollIntoView({ block: "center" });
  });
  if (pondOpen && !save.welcomed.pond) showWelcome("pond");
  say("Map");
}

function mapNode(level, indexInZone, zone, cur, forceLock) {
  const count = zone === "meadow" ? MEADOW.length : POND.length;
  const index = CAMPAIGN.findIndex((item) => item.id === level.id);
  const spot = spotFor(zone, indexInZone, count);
  const state = forceLock || index > cur ? "lock" : index === cur ? "now" : "done";
  const art = state === "now" ? "node-gold" : state === "lock" ? "node-grey" : "node-green";
  const num = index + 1;
  const stars = state === "done" ? `<span class="nodestars">${starImgs(bestStars(level), -1)}</span>` : "";
  const lock = state === "lock" ? `<img class="lock" src="art/padlock.webp" alt="">` : "";
  const tag = state === "lock" ? "div" : "button";
  const extra = state === "lock" ? "" : ` data-id="${level.id}"`;
  return `<${tag} class="node ${state}" style="left:${spot.left}%;top:${spot.top}%"${extra} aria-label="Level ${num}">
    <img class="disc" src="art/ui/${art}.webp" alt="">
    <span class="num">${num}</span>${lock}${stars}
  </${tag}>`;
}

function mapPets() {
  const cur = Math.min(currentIndex(), CAMPAIGN.length - 1);
  const level = CAMPAIGN[cur];
  if (!level) return "";
  const zone = level.zone;
  const indexInZone = (zone === "meadow" ? MEADOW : POND).findIndex((item) => item.id === level.id);
  const spot = spotFor(zone, Math.max(0, indexInZone), zone === "meadow" ? MEADOW.length : POND.length);
  const ink = bustSrc("ink", save.equip.ink);
  const muffin = bustSrc("muffin", save.equip.muffin);
  return `<div class="mappets" style="left:${Math.min(82, spot.left + 14)}%;top:${spot.top}%">
    <img class="hop" src="${ink}" alt="">
    <img class="hop" src="${muffin}" alt="">
  </div>`;
}

function showWelcome(zone) {
  const file = zone === "frost" ? "welcome-frost" : "welcome-pond";
  const name = zone === "frost" ? "Frost" : "Pond";
  const line = zone === "frost"
    ? "Snow is on the way."
    : "The water is calm. Mind the lilies.";
  const card = document.createElement("div");
  card.className = "welcome";
  card.innerHTML = `
    <div class="welcomecard">
      <img alt="" src="art/map/${file}.webp">
      <h2>${name}</h2>
      <p>${line}</p>
      ${btn("coral", "On we go", "go")}
    </div>`;
  app.querySelector(".view").appendChild(card);
  card.querySelector("#go").onclick = () => {
    save.welcomed = { ...save.welcomed, [zone]: true };
    write();
    card.remove();
  };
}

function showWardrobe() {
  let pet = "ink";
  let mode = "outfits";
  let slot = "head";
  let extra = "Beds";
  let preview = null;
  const extras = ["Beds", "Trails", "Boards", "Wins"];

  const draw = () => {
    const wear = {
      ink: { ...save.equip.ink },
      muffin: { ...save.equip.muffin },
    };
    if (preview && preview.pet) wear[preview.pet] = { ...wear[preview.pet], [preview.slot]: preview.key };
    const items = ITEMS.filter((item) => item.slot === slot);
    app.innerHTML = `
      <div class="view wardrobe">
        <header class="topbar">
          ${btn("coral", "← Home", "back")}
          <span class="btn green berrybtn"><span>${berryImg()} ${save.berries}</span></span>
        </header>
        <div class="seg">
          <button type="button" class="${mode === "outfits" ? "on" : ""}" id="outfits">Outfits</button>
          <button type="button" class="${mode === "extras" ? "on" : ""}" id="extras">Extras</button>
        </div>
        ${mode === "outfits" ? outfitBody(wear, items) : extraBody()}
      </div>`;
    app.querySelector("#back").onclick = () => { location.hash = "#/"; };
    app.querySelector("#outfits").onclick = () => { mode = "outfits"; draw(); };
    app.querySelector("#extras").onclick = () => { mode = "extras"; draw(); };
    if (mode === "extras") {
      app.querySelectorAll("[data-extra]").forEach((tab) => {
        tab.onclick = () => { extra = tab.dataset.extra; draw(); };
      });
      return;
    }
    app.querySelectorAll(".petpick").forEach((el) => {
      el.onclick = () => { pet = el.dataset.pet; preview = null; draw(); };
    });
    app.querySelector("#friends").onclick = () => openFriends(pet);
    app.querySelectorAll("[data-slot]").forEach((tab) => {
      tab.onclick = () => { slot = tab.dataset.slot; draw(); };
    });
    app.querySelectorAll("[data-item]").forEach((tile) => {
      tile.onclick = () => {
        const item = itemById(tile.dataset.item);
        if (!item || item.streak && !save.owned[item.id]) return;
        preview = { pet, slot: item.slot, key: item.key };
        draw();
      };
    });
    const action = app.querySelector("#action");
    if (action) action.onclick = () => onAction();
  };

  function wearingKey() {
    const base = save.equip[pet][slot];
    if (preview && preview.pet === pet && preview.slot === slot) return preview.key;
    return base;
  }

  function outfitBody(wear, items) {
    const shown = wearingKey();
    const item = ITEMS.find((row) => row.slot === slot && row.key === shown);
    let label = "Choose one";
    let quiet = !item;
    if (item && save.equip[pet][item.slot] === item.key && save.owned[item.id] && (!preview || preview.key === item.key)) {
      label = "Equipped";
    } else if (item && save.owned[item.id]) label = "Equip";
    else if (item?.streak) { label = `Day ${item.streak}`; quiet = true; }
    else if (item) label = `Buy for ${item.price} ${item.price === 1 ? "berry" : "berries"}`;
    const friendLabel = pet === "ink" ? "Swap to Ink's Friends" : "Swap to Muffin's Friends";
    return `
      <div class="stagepets">
        <button type="button" class="petpick${pet === "ink" ? " on" : ""}" data-pet="ink"><img src="${avatarSrc("ink", wear.ink)}" alt="Ink"></button>
        <button type="button" class="petpick${pet === "muffin" ? " on" : ""}" data-pet="muffin"><img src="${avatarSrc("muffin", wear.muffin)}" alt="Muffin"></button>
      </div>
      <button class="btn quiet wide" id="friends" type="button"><span>${friendLabel}</span></button>
      ${btn(quiet ? "quiet wide" : "green wide", label, "action")}
      <div class="tabs">
        ${SLOTS.map((name) => `<button type="button" data-slot="${name}" class="${slot === name ? "on" : ""}">${name[0].toUpperCase()}${name.slice(1)}</button>`).join("")}
      </div>
      <div class="grid">
        ${items.map((row) => tileHtml(row, shown)).join("")}
      </div>`;
  }

  function tileHtml(row, shown) {
    const locked = row.streak && !save.owned[row.id];
    const on = shown === row.key;
    return `<button type="button" class="tilebtn${on ? " on" : ""}${locked ? " locked" : ""}" data-item="${row.id}">
      <img src="art/icons/${row.icon}.webp" alt="">
      <b>${row.name}</b>
      ${locked ? `<small><img src="art/padlock.webp" alt=""> Day ${row.streak}</small>` : `<small>${row.free ? "Free" : save.owned[row.id] ? "Owned" : `${row.price} berries`}</small>`}
    </button>`;
  }

  function extraBody() {
    return `
      <div class="tabs">
        ${extras.map((name) => `<button type="button" data-extra="${name}" class="${extra === name ? "on" : ""}">${name}</button>`).join("")}
      </div>
      <div class="grid">
        <div class="tilebtn locked"><img src="art/ui/gift.webp" alt=""><b>${extra}</b><small>Coming soon</small></div>
        <div class="tilebtn locked"><img src="art/ui/chest.webp" alt=""><b>More</b><small>Coming soon</small></div>
      </div>`;
  }

  function onAction() {
    const key = wearingKey();
    const item = ITEMS.find((row) => row.slot === slot && row.key === key);
    if (!item) return;
    if (save.equip[pet][item.slot] === item.key && save.owned[item.id]) {
      save = { ...save, ...takeOff(save, pet, item.slot) };
      preview = null;
      write();
      draw();
      return;
    }
    if (!save.owned[item.id]) {
      if (item.streak) return;
      const bought = buyItem(save, item.id);
      if (!bought.ok) return;
      save = { ...save, ...bought.state };
    }
    const fitted = equipItem(save, pet, item.id);
    if (fitted.ok) save = { ...save, ...fitted.state };
    preview = null;
    write();
    draw();
  }

  draw();
  say("Wardrobe");
}

function openFriends(pet) {
  const name = pet === "ink" ? "Ink" : "Muffin";
  const sheet = document.createElement("div");
  sheet.className = "sheet";
  sheet.innerHTML = `
    <div class="sheetcard">
      <h2>${name}'s Friends</h2>
      <div class="friendrow">
        <img src="${avatarSrc(pet, save.equip[pet])}" alt="${name}">
        <div><b>${name}</b><small>Classic look</small></div>
      </div>
      <div class="friendrow locked"><img src="art/padlock.webp" alt=""><div><b>${name}'s Friend</b><small>Coming soon</small></div></div>
      <div class="friendrow locked"><img src="art/padlock.webp" alt=""><div><b>${name}'s Friend</b><small>Coming soon</small></div></div>
      ${btn("coral", "Close", "close")}
    </div>`;
  app.querySelector(".view").appendChild(sheet);
  sheet.querySelector("#close").onclick = () => sheet.remove();
}

function showStreak() {
  save.freshStreak = false;
  write();
  const n = streakCount();
  app.innerHTML = `
    <div class="view streakpage">
      <header class="topbar">
        ${btn("coral", "← Home", "back")}
        <h1>Streak</h1>
        <span class="berrypill">${berryImg()} ${save.berries}</span>
      </header>
      <div class="page">
        <p class="lead">Finish daily challenges to unlock streak rewards.</p>
        <div class="track"><i style="width:${Math.min(100, n / 10 * 100)}%"></i></div>
        <div class="rewards">
          ${STREAKS.map((row) => rewardCard(row, n)).join("")}
        </div>
      </div>
    </div>`;
  app.querySelector("#back").onclick = () => { location.hash = "#/"; };
  app.querySelectorAll("[data-claim]").forEach((button) => {
    button.onclick = () => {
      const result = claimDay(save, Number(button.dataset.claim));
      if (!result.ok) return;
      save = { ...save, ...result.state };
      write();
      blip("berry");
      showStreak();
    };
  });
  say("Streak");
}

function rewardCard(row, n) {
  const claimed = !!save.claims[row.day];
  const ready = canClaim({ ...save, streak: n }, row.day);
  const title = row.kind === "berries" ? `${row.amount} berries` : itemById(row.item).name;
  const art = row.kind === "item" ? `art/icons/${itemById(row.item).icon}.webp` : "art/ui/chest.webp";
  return `<article class="reward${claimed ? " claimed" : ""}">
    <img src="${art}" alt="">
    <div><b>${row.label}</b><p>${title}</p></div>
    ${claimed ? `<span class="claimed">Claimed</span>` : ready ? btn("green", "Claim", "") .replace("<button ", `<button data-claim="${row.day}" `) : `<span class="wait">${n}/${row.day}</span>`}
  </article>`;
}

function showSettings() {
  const draw = () => {
    const sound = save.settings.sound !== false;
    const haptics = save.settings.haptics !== false;
    const motion = motionOn();
    app.innerHTML = `
      <div class="view">
        <header class="topbar">
          ${btn("coral", "← Home", "back")}
          <h1>Settings</h1>
          <span></span>
        </header>
        <div class="page">
          ${switchRow("sound", "Sound", sound)}
          ${switchRow("haptics", "Haptics", haptics)}
          ${switchRow("motion", "Motion", motion)}
          <div class="resetbox"><button class="btn coral" id="reset" type="button"><span>Reset</span></button></div>
        </div>
      </div>`;
    app.querySelector("#back").onclick = () => { location.hash = "#/"; };
    app.querySelector("#sound").onclick = () => { save.settings.sound = !sound; write(); draw(); };
    app.querySelector("#haptics").onclick = () => { save.settings.haptics = !haptics; write(); draw(); };
    app.querySelector("#motion").onclick = () => {
      save.settings.motion = !motionOn();
      write();
      applyMotion();
      draw();
    };
    app.querySelector("#reset").onclick = () => {
      if (!app.querySelector("#yes")) {
        app.querySelector(".resetbox").innerHTML = `<p class="lead">Reset progress?</p><div class="navrow">${btn("coral", "Yes", "yes")}${btn("green", "No", "no")}</div>`;
        app.querySelector("#yes").onclick = () => { save = blank(); write(); location.hash = "#/"; };
        app.querySelector("#no").onclick = () => draw();
      }
    };
  };
  draw();
  say("Settings");
}

function switchRow(id, label, on) {
  return `<button class="setting" id="${id}" type="button" role="switch" aria-checked="${on}">
    ${label}<span class="switch${on ? " on" : ""}"><i></i></span>
  </button>`;
}

function showDaily() {
  const today = todayKey();
  const done = save.lastDaily === today;
  const when = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
  app.innerHTML = `
    <div class="view">
      <header class="topbar">
        ${btn("coral", "← Home", "back")}
        <h1>Daily Challenge</h1>
        <span class="berrypill">${berryImg()} ${save.berries}</span>
      </header>
      <div class="page dailyhero">
        <div class="panel dailypanel">
          <div class="pair small">
            <img src="${avatarSrc("ink", save.equip.ink)}" alt="">
            <img src="${avatarSrc("muffin", save.equip.muffin)}" alt="">
          </div>
          <p class="when">${when}</p>
          <p class="lead">${done ? "Done for today" : "One puzzle today. Same for everyone."}</p>
          <button class="streakbtn" id="streak" type="button"><img src="art/ui/streak.webp" alt=""><b>${streakCount()}</b></button>
          ${done ? `<p class="lead">Next one in ${untilTomorrow()}</p>` : btn("green big", "Play", "go")}
        </div>
      </div>
    </div>`;
  app.querySelector("#back").onclick = () => { location.hash = "#/"; };
  app.querySelector("#streak").onclick = () => { location.hash = "#/streak"; };
  const go = app.querySelector("#go");
  if (go) go.onclick = () => { location.hash = "#/daily/play"; };
  say("Daily Challenge");
}

function playLevel(def, daily, opts) {
  mount(() => showLevel(def, daily, opts));
}

const HEDGES = ["obstacle_bush", "obstacle_log", "obstacle_crate"];

function prop(kind, src) {
  const cls = kind === "cushion" || kind === "basket" ? `bed ${kind}` : kind;
  return `<div class="prop ${cls}"><img src="${src}" alt=""></div>`;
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
  let lineTimer = 0;
  const campaignIndex = CAMPAIGN.findIndex((item) => item.id === level.id);
  const levelNo = campaignIndex >= 0 ? campaignIndex + 1 : 0;
  const peekPet = levelNo % 2 === 0 ? "ink" : "muffin";
  const backHash = tutorial ? "#/map" : daily ? "#/" : "#/map";
  const backLabel = daily && !tutorial ? "← Home" : "← Map";
  const title = daily ? "Daily Challenge" : `Level ${tutorial ? 1 : levelNo}`;

  app.innerHTML = `
    <div class="view play${levelNo % 2 === 0 ? " even" : " odd"}">
      <div class="playbar">
        ${btn("coral", backLabel, "back")}
        ${btn("green", "↻ Restart", "restart")}
      </div>
      <h1 class="leveltitle">${title}</h1>
      <div class="hudcard">
        <b id="count">0</b>
        <span>Goal ${level.par}</span>
        <span class="berrypill">${berryImg()} ${save.berries}</span>
      </div>
      <div class="livestars goal" id="goal"></div>
      <div class="stage ${level.zone}" id="stage"><div class="board ${level.zone}" id="board"></div></div>
      <div class="peekslot ${peekPet}"><img alt="" src="${avatarSrc(peekPet, save.equip[peekPet])}"></div>
      <p class="speech" id="line"></p>
    </div>`;

  const board = app.querySelector("#board");
  const stage = app.querySelector("#stage");
  const play = app.querySelector(".play");
  const zoneUrl = `url("art/map/${level.zone === "pond" ? "pond" : "meadow"}.webp")`;
  play.style.setProperty("--zone-bg", zoneUrl);
  stage.style.setProperty("--zone-bg", zoneUrl);

  function paintGoal(dropAt) {
    const n = starsFor(moves, level.par);
    const goal = app.querySelector("#goal");
    goal.innerHTML = starImgs(n, dropAt);
    goal.setAttribute("aria-label", `Goal ${level.par}`);
  }

  function showLine(text) {
    const el = app.querySelector("#line");
    if (!el) return;
    el.textContent = text;
    el.classList.add("on");
    clearTimeout(lineTimer);
    lineTimer = setTimeout(() => el.classList.remove("on"), 2000);
  }

  function buildBoard() {
    board.innerHTML = "";
    board.style.gridTemplateColumns = `repeat(${level.w}, var(--tile))`;
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        const id = y * level.w + x;
        const cell = document.createElement("div");
        const kind = level.tiles[y][x] === "W" || level.tiles[y][x] === "L" ? "water" : "grass";
        cell.className = `tile ${kind}${(x + y) % 2 ? " shade" : ""}`;
        cell.dataset.cell = String(id);
        const t = level.tiles[y][x];
        if (t === "#") cell.insertAdjacentHTML("beforeend", prop("hedge", `art/${HEDGES[(x * 2 + y) % 3]}.webp`));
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
    board.append(piece("ink"), piece("muffin"));
    layout();
    poseAt(pet("ink"), state.ix, state.iy, homeOf("ink") ? "sleep" : "sit");
    poseAt(pet("muffin"), state.mx, state.my, homeOf("muffin") ? "sleep" : "sit");
  }

  function piece(who) {
    const el = document.createElement("div");
    el.className = "piece";
    el.dataset.who = who;
    el.dataset.face = "left";
    el.innerHTML = `<img alt="" src="${POSE[who].sit}">`;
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
    const peek = app.querySelector(".peekslot");
    if (peek) peek.hidden = window.innerHeight < 700;
    const cs = getComputedStyle(stage);
    const availW = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const availH = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const gap = 5;
    const pad = 8;
    const border = 8;
    const tile = Math.floor(Math.min(
      (availW - pad * 2 - border * 2 - gap * (level.w - 1)) / level.w,
      (availH - pad * 2 - border * 2 - gap * (level.h - 1)) / level.h
    ));
    board.style.setProperty("--tile", `${Math.max(52, tile)}px`);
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
    return { left: pad + x * (tile + gap), top: pad + y * (tile + gap), w: tile, h: tile };
  }

  function runPose(dirId) {
    if (dirId === "U") return "run-up";
    if (dirId === "D") return "run-down";
    return "run-left";
  }

  function poseAt(el, x, y, pose) {
    el.dataset.x = String(x);
    el.dataset.y = String(y);
    el.dataset.pose = pose;
    const img = el.querySelector("img");
    img.src = POSE[el.dataset.who][pose] || POSE[el.dataset.who].sit;
    const o = origin(x, y);
    el.style.width = `${o.w}px`;
    el.style.height = `${o.h}px`;
    el.style.left = `${o.left}px`;
    el.style.top = `${o.top}px`;
    el.style.zIndex = String(20 + y);
    el.style.transform = "";
    const flip = pose === "run-left" && el.dataset.face === "right" ? -1 : pose === "run-left" ? 1 : (el.dataset.face === "right" ? -1 : 1);
    img.style.transform = `scaleX(${flip})`;
    el.classList.toggle("idle", pose === "sit" && motionOn());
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
      } else requestAnimationFrame(frame);
    });
  }

  function sinkPad(id) {
    const img = board.querySelector(`[data-cell="${id}"] .prop.pad img`);
    if (!img) return;
    img.src = "art/lily_sinking.webp";
    setTimeout(() => img.closest(".prop")?.remove(), motionOn() ? 280 : 0);
  }

  function takeBerry(id) {
    if (picked.has(id)) return;
    picked.add(id);
    board.querySelector(`[data-cell="${id}"] .prop.berry`)?.remove();
    blip("berry");
  }

  function setBusy(value) {
    busy = value;
    board.dataset.busy = value ? "1" : "0";
  }

  let tipCtl = null;

  async function act(dirId) {
    if (!alive || solved) return;
    if (tipCtl && !tipCtl.isSwipe()) return;
    if (busy) { pending = dirId; return; }
    const next = slide(level, state, DIR[dirId]);
    if (!next.moved) {
      blip("bump");
      buzz("bump");
      return;
    }
    setBusy(true);
    const before = starsFor(moves, level.par);
    moves += 1;
    app.querySelector("#count").textContent = String(moves);
    const after = starsFor(moves, level.par);
    paintGoal(after < before ? after : -1);
    if (after < before) {
      blip("star");
      showLine("Nearly...");
    }
    say(`${moves} ${moves === 1 ? "move" : "moves"}`);
    blip("move");
    const ink = pet("ink");
    const muffin = pet("muffin");
    ink.classList.remove("idle");
    muffin.classList.remove("idle");
    if (dirId === "L" || dirId === "R") {
      ink.dataset.face = dirId === "R" ? "right" : "left";
      muffin.dataset.face = ink.dataset.face;
    }
    const pose = runPose(dirId);
    poseAt(ink, state.ix, state.iy, pose);
    poseAt(muffin, state.mx, state.my, pose);
    const ms = motionOn() ? 92 : 0;
    for (let i = 1; i < next.frames.length; i++) {
      const a = next.frames[i - 1];
      const b = next.frames[i];
      await Promise.all([
        glide(ink, a.ix, a.iy, b.ix, b.iy, ms),
        glide(muffin, a.mx, a.my, b.mx, b.my, ms),
      ]);
      if (!alive) return;
      b.sink.forEach(sinkPad);
      b.berries.forEach(takeBerry);
    }
    state = { ix: next.ix, iy: next.iy, mx: next.mx, my: next.my, sunk: next.sunk };
    const inkHome = homeOf("ink");
    const muffinHome = homeOf("muffin");
    poseAt(ink, state.ix, state.iy, inkHome ? "sleep" : "sit");
    poseAt(muffin, state.mx, state.my, muffinHome ? "sleep" : "sit");
    if (tutorial) {
      setBusy(false);
      tipCtl?.notifySwipe(dirId);
      return;
    }
    if (!(inkHome && muffinHome)) {
      setBusy(false);
      if (pending) { const nextDir = pending; pending = null; act(nextDir); }
      return;
    }
    solved = true;
    showLine("Nice!");
    blip("win");
    const gained = bank(level, picked, moves, daily);
    const stars = starsFor(moves, level.par);
    if (motionOn()) await wait(240);
    if (!alive) return;
    showSheet(stars, gained);
    setBusy(false);
  }

  function showSheet(stars, gained) {
    const giftName = zoneGiftName(level.id);
    const text = shareLines(stars, moves);
    const berry = app.querySelector(".hudcard .berrypill");
    if (berry) berry.innerHTML = `${berryImg()} ${save.berries}`;
    const sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.innerHTML = `
      <div class="fireworks" aria-hidden="true">${"<i></i>".repeat(10)}</div>
      <div class="sheetcard">
        <div class="cheers">
          <img class="hop" src="${avatarSrc("ink", save.equip.ink)}" alt="">
          <img class="hop" src="${avatarSrc("muffin", save.equip.muffin)}" alt="">
        </div>
        <div class="livestars big">${starImgs(stars, -1)}</div>
        ${gained ? `<p class="gain" id="gain">+${gained} ${berryImg()}</p>` : ""}
        ${giftName ? `<div class="giftbox"><img src="art/ui/gift.webp" alt=""><p>A gift for the wardrobe. ${giftName}.</p></div>` : ""}
        ${daily ? `<pre class="share">${text}</pre><div class="navrow">${btn("green", "Copy", "copy")}${btn("coral", "Share", "share")}</div>` : ""}
        ${btn("coral", "Next", "next")}
        <div class="navrow">${btn("green", "Replay", "again")}${btn("coral", "Map", "tomap")}</div>
      </div>`;
    app.querySelector(".view").appendChild(sheet);
    say(`Cleared, ${stars} ${stars === 1 ? "star" : "stars"}`);
    sheet.querySelector("#next").onclick = () => {
      if (save.freshStreak) location.hash = "#/streak";
      else if (daily || campaignIndex < 0 || campaignIndex + 1 >= CAMPAIGN.length) location.hash = daily ? "#/" : "#/map";
      else location.hash = `#/play/${CAMPAIGN[campaignIndex + 1].id}`;
    };
    sheet.querySelector("#again").onclick = () => playLevel(def, daily);
    sheet.querySelector("#tomap").onclick = () => { location.hash = daily ? "#/" : "#/map"; };
    const copy = sheet.querySelector("#copy");
    if (copy) copy.onclick = () => navigator.clipboard?.writeText(text);
    const share = sheet.querySelector("#share");
    if (share) share.onclick = async () => {
      if (navigator.share) {
        try { await navigator.share({ text }); } catch { /* dismissed */ }
      } else navigator.clipboard?.writeText(text);
    };
  }

  function onKey(e) {
    const map = { ArrowUp: "U", ArrowDown: "D", ArrowLeft: "L", ArrowRight: "R", w: "U", a: "L", s: "D", d: "R" };
    const dir = map[e.key];
    if (!dir) return;
    e.preventDefault();
    unlock();
    act(dir);
  }

  let pointer = null;
  function onDown(e) {
    if (e.button != null && e.button !== 0) return;
    if (e.target.closest("button, a")) return;
    pointer = { x: e.clientX, y: e.clientY };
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
  paintGoal(-1);
  board.dataset.busy = "0";
  board.dataset.level = level.id;
  if (opts.line) showLine(opts.line);
  app.querySelector("#back").onclick = () => { location.hash = backHash; };
  app.querySelector("#restart").onclick = () => {
    if (busy) return;
    playLevel(def, daily, { tutorial, line: moves > 0 ? "Almost had it..." : "" });
  };
  window.addEventListener("keydown", onKey);
  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointerup", onUp);
  const onResize = () => { if (alive && !busy) { layout(); poseAt(pet("ink"), state.ix, state.iy, pet("ink").dataset.pose || "sit"); poseAt(pet("muffin"), state.mx, state.my, pet("muffin").dataset.pose || "sit"); } };
  window.addEventListener("resize", onResize);

  if (tutorial) {
    tipCtl = openTips(app.querySelector(".view"), TUTORIAL_STEPS, {
      onDone() {
        save.tutorialDone = true;
        write();
        location.hash = "#/play/m1";
      },
    });
  } else if (level.zone === "pond" && level.lilies.length && !save.seenTips.pond && !Object.keys(save.best).some((id) => id.startsWith("p"))) {
    tipCtl = openTips(app.querySelector(".view"), [{
      text: "Lily pads sink once stepped off. Then the pad is water.",
      speaker: "ink",
      target: ".prop.pad",
    }], {
      onDone() {
        save.seenTips = { ...save.seenTips, pond: true };
        write();
        tipCtl = null;
      },
    });
  }

  say(title);
  return () => {
    alive = false;
    tipCtl?.close();
    clearInterval(dustTimer);
    clearTimeout(lineTimer);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
  };
}

function shareLines(stars, moves) {
  const starsRow = [0, 1, 2].map((i) => (i < stars ? "⭐" : "☆")).join("");
  const grid = [0, 1, 2].map((i) => (i < stars ? "🟩" : "⬜")).join("");
  return `Ink & Muffin\nDaily Challenge\n${starsRow}\n${grid}\n${moves} moves`;
}

function zoneGiftName(id) {
  if (save.cleared[id]) return "";
  if (id === "m12") return save.owned.beanie ? "3 berries" : "Beanie";
  if (id === "p9") return save.owned.plant ? "3 berries" : "Plant";
  return "";
}

function bank(level, picked, moves, daily) {
  const gift = zoneGiftName(level.id);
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
    if (gift === "Beanie") save.owned = { ...save.owned, beanie: true };
    else if (gift === "Plant") save.owned = { ...save.owned, plant: true };
    else if (gift === "3 berries") { save.berries += 3; gained += 3; }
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
      save.freshStreak = true;
    }
  }
  write();
  return gained;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

window.addEventListener("hashchange", render);
window.addEventListener("pointerdown", () => unlock());
reduceQ.addEventListener?.("change", () => applyMotion());
applyMotion();
setSound(save.settings.sound !== false);
setHaptics(save.settings.haptics !== false);
if (!location.hash) location.hash = "#/";
else render();
