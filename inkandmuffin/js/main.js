import { Assets, applyAssetVars } from "./assets.js";
import { createAudio } from "./audio.js";
import { applyRecolour, figures, fitVisibleIcons, render, setStripPage } from "./render.js";
import { SETTINGS, fmt } from "./settings.js";
import { countdownText, createGame, jarIndex, tutorialView } from "./state.js";

applyAssetVars();
const layout = await fetch(new URL("../layout.json", import.meta.url)).then((res) => res.json());
const mapRooms = await fetch(new URL("../map/rooms.json", import.meta.url)).then((res) => res.json()).catch(() => ({ rooms: {} }));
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
  const which = game.state.screen === "daily" || game.state.screen === "daybuild" ? game.state.screen : "main";
  const orders = which === "daily" ? (game.state.daily && game.state.daily.orders) || [] : which === "daybuild" ? (game.state.daybuild && game.state.daybuild.orders) || [] : game.state.orders || [];
  const board = which === "daily" ? game.state.daily.board || [] : which === "daybuild" ? game.state.daybuild.board || [] : game.state.board || [];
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

function nudgeOrders(info) {
  const target = info.list.find((row) => row.fillable) || info.list[0];
  if (!target) return false;
  const right = Math.floor(target.index / 2) > stripPage;
  const shift = right ? -14 : 14;
  if (info.strip.animate) {
    info.strip.animate(
      [{ transform: "translateX(0)" }, { transform: `translateX(${shift}px)`, offset: 0.4 }, { transform: "translateX(0)" }],
      { duration: 720, easing: "cubic-bezier(.3,1.35,.5,1)" },
    );
  }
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
  if (!game.state.tutorial.done || (screen !== "board" && screen !== "daily" && screen !== "daybuild")) return;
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
    if (arriving[i].until <= now) arriving.splice(i, 1);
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
  const hold = { index: effect.spawn, screen, until: Date.now() + 520, done: false };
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
  ], { duration: 250, delay: 70, fill: "both" });
  fly.onfinish = finish;
  fly.oncancel = finish;
  setTimeout(finish, 520);
}

function show() {
  setStripPage(stripPage);
  stage.innerHTML = render(game.state, layout, toasts, mapRooms);
  stage.dataset.screen = game.state.screen;
  fitScene();
  fitBoard();
  wireStrip();
  placeRing();
  requestAnimationFrame(() => {
    if (stage.dataset.screen === game.state.screen) placeRing();
  });
  placeHint();
  applyRecolour(stage);
  fitVisibleIcons(stage);
  settlePops();
  holdArrivals();
  paintOutlines();
  movePets();
  armIdle();
  checkFillable();
  armPieceOrder();
  const latest = toasts[toasts.length - 1];
  if (latest) live.textContent = latest.text;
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

function placeHint() {
  const hand = stage.querySelector(".hint-hand");
  const cell = stage.querySelector(".cell.hint");
  if (!hand || !cell) return;
  const stageBox = stage.getBoundingClientRect();
  const box = cell.getBoundingClientRect();
  const store = stage.querySelector("[data-hl='storage']");
  const storeBox = store ? store.getBoundingClientRect() : null;
  const scale = stageBox.width / (stage.clientWidth || 390) || 1;
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const tx = storeBox ? storeBox.left + storeBox.width / 2 : cx;
  const ty = storeBox ? storeBox.top + storeBox.height / 2 : cy + 80;
  const angle = Math.atan2(ty - cy, tx - cx) * 180 / Math.PI;
  hand.style.left = `${(cx - stageBox.left) / scale + 8}px`;
  hand.style.top = `${(cy - stageBox.top) / scale - 8}px`;
  hand.style.transform = `rotate(${angle}deg)`;
}

function pushToast(text) {
  const id = `${Date.now()}-${Math.random()}`;
  toasts.push({ id, text });
  live.textContent = text;
  setTimeout(() => {
    toasts = toasts.filter((toast) => toast.id !== id);
    if (!drag) show();
  }, 1600);
}

function spotlightNodes(tut) {
  if (tut.lit) {
    const card = stage.querySelector(".scrim .card");
    return card ? [card] : [];
  }
  const keys = tut.hls || [];
  return keys.flatMap((hl) => [...stage.querySelectorAll(`[data-hl="${hl}"]`)]);
}

function placeRing() {
  stage.querySelectorAll(".ring, .tutor-mask, .tutor-dim").forEach((node) => node.remove());
  const tut = tutorialView(game.state);
  const bubble = stage.querySelector(".tutor-bubble");
  if (!tut || game.state.screen === "settings") return;
  if (tut.id === "admire1b" || tut.id === "admire2b") return;
  if (tut.id === "sofa-self" && bubble) {
    bubble.classList.add("sit");
    bubble.style.top = "auto";
    bubble.style.bottom = "120px";
    bubble.style.transform = "none";
    return;
  }
  const card = stage.querySelector(".scrim .card");
  if (card) card.style.transform = "none";
  if (bubble && card) {
    const outerNow = stage.getBoundingClientRect();
    const scaleNow = outerNow.width / (stage.offsetWidth || 390) || 1;
    const bubbleH = bubble.offsetHeight || 120;
    const dockTop = 844 - 112;
    const box = card.getBoundingClientRect();
    const cardBottom = (box.bottom - outerNow.top) / scaleNow;
    const overflow = cardBottom + 10 + bubbleH - dockTop;
    if (overflow > 0) card.style.transform = `translateY(${-overflow}px)`;
  }
  const nodes = spotlightNodes(tut);
  const outer = stage.getBoundingClientRect();
  const scale = outer.width / (stage.offsetWidth || 390) || 1;
  const holes = nodes.map((node) => {
    const box = node.getBoundingClientRect();
    const pad = node.classList.contains("cell") ? -5 : 6;
    return {
      x: (box.left - outer.left) / scale - pad,
      y: (box.top - outer.top) / scale - pad,
      w: box.width / scale + pad * 2,
      h: box.height / scale + pad * 2,
    };
  }).map((hole) => ({ ...hole, bottom: hole.y + hole.h }));
  if (holes.length) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "tutor-mask");
    const viewW = stage.offsetWidth || 390;
    const viewH = stage.offsetHeight || 844;
    svg.setAttribute("viewBox", `0 0 ${viewW} ${viewH}`);
    const mask = document.createElementNS("http://www.w3.org/2000/svg", "mask");
    mask.setAttribute("id", "tutor-holes");
    mask.setAttribute("maskUnits", "userSpaceOnUse");
    mask.setAttribute("maskContentUnits", "userSpaceOnUse");
    mask.setAttribute("x", "0");
    mask.setAttribute("y", "0");
    mask.setAttribute("width", String(viewW));
    mask.setAttribute("height", String(viewH));
    const base = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    base.setAttribute("width", "100%");
    base.setAttribute("height", "100%");
    base.setAttribute("fill", "white");
    mask.appendChild(base);
    for (const hole of holes) {
      const cut = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      cut.setAttribute("x", hole.x);
      cut.setAttribute("y", hole.y);
      cut.setAttribute("width", hole.w);
      cut.setAttribute("height", hole.h);
      cut.setAttribute("rx", "16");
      cut.setAttribute("fill", "black");
      mask.appendChild(cut);
      const ring = document.createElement("div");
      ring.className = "ring";
      ring.style.left = `${hole.x}px`;
      ring.style.top = `${hole.y}px`;
      ring.style.width = `${hole.w}px`;
      ring.style.height = `${hole.h}px`;
      stage.appendChild(ring);
    }
    const shade = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    shade.setAttribute("width", "100%");
    shade.setAttribute("height", "100%");
    shade.setAttribute("fill", "rgba(43, 33, 24, 0.48)");
    shade.setAttribute("mask", "url(#tutor-holes)");
    svg.appendChild(mask);
    svg.appendChild(shade);
    stage.appendChild(svg);
  } else {
    const dim = document.createElement("div");
    dim.className = "tutor-dim";
    stage.appendChild(dim);
  }
  if (!bubble) return;
  bubble.classList.remove("in-card");
  const bubbleH = bubble.offsetHeight || 120;
  const dockTop = 844 - 112;
  if (tut.low && !card) {
    bubble.style.top = `${Math.max(56, dockTop - bubbleH - 8)}px`;
    bubble.style.transform = "none";
    return;
  }
  if (card) {
    const box = card.getBoundingClientRect();
    const cardBottom = (box.bottom - outer.top) / scale;
    const below = cardBottom + 10;
    const top = Math.min(Math.max(56, below), Math.max(56, dockTop - bubbleH));
    bubble.style.top = `${top}px`;
    bubble.style.transform = "none";
    return;
  }
  const hits = (top) => holes.some((hole) => top < hole.bottom + 8 && top + bubbleH > hole.y - 8);
  const candidates = [150, 210, 280, 360, dockTop - bubbleH - 8];
  const spot = candidates.find((top) => top >= 56 && top + bubbleH <= dockTop && !hits(top));
  bubble.style.top = `${spot != null ? spot : Math.max(56, dockTop - bubbleH)}px`;
  bubble.style.transform = "none";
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
  const src = reveal.chain ? Assets.chain(reveal.chain, reveal.tier) : Assets.paw;
  card.innerHTML = `<div class="find-art"><span class="burst"></span><img src="${src}" alt=""></div><b>New! ${reveal.name}</b>`;
  stage.appendChild(card);
  setTimeout(() => card.remove(), 2200);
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
  if (!key || tutorialView(game.state)) return;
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
  ghost.querySelectorAll("[data-act],[data-hl]").forEach((node) => {
    node.removeAttribute("data-act");
    node.removeAttribute("data-hl");
  });
  ghost.style.left = `${from.left}px`;
  ghost.style.top = `${from.top}px`;
  ghost.style.width = `${from.logicalW}px`;
  ghost.style.transform = `scale(${from.scale})`;
  document.body.appendChild(ghost);
  setTimeout(() => {
    const live = stage.querySelector(`.ostrip [data-hl="order-${slot}"]`) || target;
    const to = live.getBoundingClientRect();
    const sx = to.width / from.logicalW;
    const sy = to.height / (from.height / from.scale);
    const anim = ghost.animate([
      { transform: `translate(0px, 0px) scale(${from.scale})`, opacity: 1 },
      { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${sx}, ${sy})`, opacity: 0.2 },
    ], { duration: 700, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
    anim.onfinish = () => {
      ghost.remove();
      const node = stage.querySelector(`.ostrip [data-hl="order-${slot}"]`);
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
  if (!res) return;
  if (res.blocked) {
    audio.play("nope");
    stage.querySelector(".tutor-bubble")?.classList.add("shake");
    return;
  }
  const flights = [];
  const wipes = [];
  const opened = [];
  let played = false;
  for (const effect of res.effects || []) {
    if (effect.blocker && effect.index != null) {
      const grid = stage.querySelector(".grid");
      const cell = grid && grid.children[effect.index];
      if (cell) wipes.push({ kind: effect.blocker, which: effect.which, at: cell.getBoundingClientRect() });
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
    if (effect.toast) pushToast(effect.toast);
    if (effect.music) audio.syncMusic();
    if (effect.vibrate) buzz(effect.vibrate);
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
  if (landing) landOrder(landing.landOrder, fromBox, ghost);
  for (const wipe of wipes) spawnWipe(wipe);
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
    if (effect.full) stage.querySelector(".grid, .daily-grid")?.classList.add("shake");
  }
}

function actOf(target) {
  const node = target && target.closest("[data-act]");
  if (!node || node.dataset.act === "stop") return null;
  return node;
}

let pressSeq = 0;
let pendingPress = null;

const SETTINGS_ACTS = new Set(["go:settings", "go:home", "toggle:sound", "toggle:music", "mute", "ask-reset", "confirm-reset", "dismiss"]);

function admireGate(action) {
  if (!game.state.admire) return "run";
  if (SETTINGS_ACTS.has(action) || action === "admire-close") return "run";
  const tut = tutorialView(game.state);
  const guided = tut && (tut.id === "admire1b" || tut.id === "admire2b");
  if (guided) return "ignore";
  if (action === "admire") return "run";
  return "exit";
}

function runNode(node) {
  if (!node || !node.isConnected || suppressClick) return;
  const action = node.dataset.act;
  const gate = admireGate(action);
  if (gate === "ignore") return;
  if (gate === "exit") {
    handle(game.perform("admire"));
    return;
  }
  audio.unlock();
  let arg;
  if (action === "set-style") arg = { id: node.dataset.id, index: Number(node.dataset.index) };
  handle(game.perform(action, arg));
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
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  const node = actOf(event.target);
  if (node && node.dataset.act === "admire-close") {
    runNode(node);
    return;
  }
  if (game.state.admire && !node) {
    const tut = tutorialView(game.state);
    if (tut && (tut.id === "admire1b" || tut.id === "admire2b")) return;
    handle(game.perform("admire"));
    return;
  }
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
  if (drop) drop.classList.add("over");
  nudgeStrip(event.clientX, event.clientY);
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
  const which = game.state.screen === "daily" || game.state.screen === "daybuild" ? game.state.screen : "main";
  const res = game.perform("drop", { which, from: current.from, to: parseRef(drop.dataset.drop) });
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
  const state = game.state;
  const paws = stage.querySelector("[data-bind='paws']");
  if (paws) setFigures(paws, fmt(state.paws));
  const hammers = stage.querySelector("[data-bind='hammers']");
  if (hammers) hammers.textContent = fmt(state.hammers);
  const coins = stage.querySelector("[data-bind='coins']");
  if (coins) setFigures(coins, fmt(state.coins));
  const jarCount = stage.querySelector("[data-bind='jarcount']");
  if (jarCount) jarCount.textContent = fmt(state.jar);
  const stand = stage.querySelector(".jar-stand");
  if (stand) stand.classList.toggle("ready", state.jar > 0);
  const jarImg = stage.querySelector("[data-bind='jarimg']");
  if (jarImg) {
    const src = Assets.jar(jarIndex(state.jar));
    if (!jarImg.getAttribute("src").endsWith(src)) jarImg.src = src;
  }
  const reset = stage.querySelector("[data-bind='reset']");
  if (reset) reset.textContent = countdownText(now);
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
}

window.addEventListener("resize", () => { fit(); fitScene(); fitBoard(); });
window.addEventListener("pointerdown", () => { audio.unlock(); armIdle(); }, { once: false });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    game.tick(Date.now());
    game.persist();
  }
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && game.state.modal && game.state.tutorial.done) handle(game.perform("dismiss"));
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

const params = new URLSearchParams(location.search);
if (SETTINGS.dailyEnabled && (params.has("xmas") || params.has("dailyitem"))) {
  const state = game.state;
  state.introDone = true;
  state.tutorial.done = true;
  state.rewards = Array.isArray(state.rewards) ? state.rewards : [];
  for (const id of ["wreath", "festive-rug", "xmas-bed"]) {
    if (!state.rewards.includes(id)) state.rewards.push(id);
  }
  state.screen = "room";
  game.persist();
}
if (SETTINGS.dailyEnabled && params.has("tree")) {
  const state = game.state;
  state.introDone = true;
  state.tutorial.done = true;
  state.tutorial.step = 99;
  state.weeklyTut = 9;
  state.seen.weeklyIntro = true;
  state.seen.starterGift = true;
  state.rewards = Array.isArray(state.rewards) ? state.rewards : [];
  if (!state.rewards.includes("tree")) state.rewards.push("tree");
  state.stages.bookshelf = 3;
  state.chosen.bookshelf = "reward:tree";
  state.ownedStyles.bookshelf = ["cosy", "modern", "rustic"];
  state.screen = "room";
  state.modal = null;
  game.persist();
}

fit();
show();
warmArt();
setInterval(tick, 1000);
window.__ink = game;
window.__ink.refresh = show;
