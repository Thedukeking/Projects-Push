import { applyAssetVars } from "./assets.js";
import { createAudio } from "./audio.js";
import { applyRecolour, render } from "./render.js";
import { SETTINGS, fmt } from "./settings.js";
import { createGame, tutorialView } from "./state.js";

applyAssetVars();
const layout = await fetch(new URL("../layout.json", import.meta.url)).then((res) => res.json());
const game = createGame();
const audio = createAudio(() => ({ sound: game.state.sound, music: game.state.music }));

const stage = document.getElementById("stage");
const frame = document.getElementById("frame");
const live = document.getElementById("live");
let toasts = [];
let drag = null;
let suppressClick = false;
let lastPets = null;

function fit() {
  const safe = document.getElementById("safe");
  const rect = safe.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return;
  const scale = Math.min(1, rect.width / 390, rect.height / 844);
  frame.style.width = `${390 * scale}px`;
  frame.style.height = `${844 * scale}px`;
  stage.style.transform = `scale(${scale})`;
}

function fitScene() {
  const fitBox = stage.querySelector(".scene-fit");
  const sceneFrame = stage.querySelector(".scene-frame");
  const scene = fitBox && fitBox.querySelector(".scene");
  if (!fitBox || !sceneFrame || !scene) return;
  const scale = Math.min(1, fitBox.clientWidth / 390, fitBox.clientHeight / 634);
  sceneFrame.style.width = `${390 * scale}px`;
  sceneFrame.style.height = `${634 * scale}px`;
  scene.style.transform = `scale(${scale})`;
}

function show() {
  stage.innerHTML = render(game.state, layout, toasts);
  stage.dataset.screen = game.state.introDone ? game.state.screen : "intro";
  fitScene();
  placeRing();
  applyRecolour(stage);
  movePets();
  const latest = toasts[toasts.length - 1];
  if (latest) live.textContent = latest.text;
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

function placeRing() {
  const tut = tutorialView(game.state);
  if (!tut || tut.hl === "tutor-next") return;
  const nodes = [...stage.querySelectorAll(`[data-hl="${tut.hl}"]`)];
  if (!nodes.length) return;
  const outer = stage.getBoundingClientRect();
  const scale = outer.width / 390 || 1;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const node of nodes) {
    const box = node.getBoundingClientRect();
    left = Math.min(left, box.left);
    top = Math.min(top, box.top);
    right = Math.max(right, box.right);
    bottom = Math.max(bottom, box.bottom);
  }
  const ring = document.createElement("div");
  ring.className = "ring";
  const pad = 6;
  ring.style.left = `${(left - outer.left) / scale - pad}px`;
  ring.style.top = `${(top - outer.top) / scale - pad}px`;
  ring.style.width = `${(right - left) / scale + pad * 2}px`;
  ring.style.height = `${(bottom - top) / scale + pad * 2}px`;
  stage.appendChild(ring);
  const bubble = stage.querySelector(".tutor-bubble");
  const mid = ((top + bottom) / 2 - outer.top) / scale;
  if (bubble && mid > 420) bubble.classList.add("at-top");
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

function dust(id) {
  const piece = stage.querySelector(`[data-piece="${id}"]`);
  if (!piece) return;
  const outer = stage.getBoundingClientRect();
  const box = piece.getBoundingClientRect();
  const scale = outer.width / 390 || 1;
  for (let i = 0; i < 8; i++) {
    const bit = document.createElement("i");
    bit.className = "dust";
    bit.style.left = `${(box.left + box.width / 2 - outer.left) / scale + (Math.random() * 36 - 18)}px`;
    bit.style.top = `${(box.bottom - 8 - outer.top) / scale}px`;
    stage.appendChild(bit);
    setTimeout(() => bit.remove(), 700);
  }
}

function handle(res) {
  if (!res) return;
  if (res.blocked) {
    audio.play("nope");
    stage.querySelector(".tutor-bubble")?.classList.add("shake");
    return;
  }
  let played = false;
  for (const effect of res.effects || []) {
    if (effect.sound) {
      audio.play(effect.sound);
      played = true;
    }
    if (effect.toast) pushToast(effect.toast);
    if (effect.reveal) {
      pushToast(effect.reveal.bonus ? `${effect.reveal.name}  +${effect.reveal.bonus} Paws` : effect.reveal.name);
    }
    if (effect.music) audio.syncMusic();
  }
  if (res.ok && !played) audio.play("tap");
  show();
  for (const effect of res.effects || []) {
    if (effect.repair) dust(effect.repair);
    if (effect.full) stage.querySelector(".grid, .daily-grid")?.classList.add("shake");
  }
}

function actOf(target) {
  const node = target && target.closest("[data-act]");
  if (!node || node.dataset.act === "stop") return null;
  return node;
}

stage.addEventListener("click", (event) => {
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  const node = actOf(event.target);
  if (!node) return;
  audio.unlock();
  const action = node.dataset.act;
  let arg;
  if (action === "set-style") arg = { id: node.dataset.id, index: Number(node.dataset.index) };
  handle(game.perform(action, arg));
});

function parseRef(value) {
  if (value === "sell" || value === "storage") return { area: value === "storage" ? "storage" : "sell" };
  const [area, index] = value.split(":");
  return { area: area === "store" ? "store" : area, index: Number(index) };
}

function stopDragListeners() {
  window.removeEventListener("pointermove", onMove);
  window.removeEventListener("pointerup", onUp);
  window.removeEventListener("pointercancel", onCancel);
}

function clearDragChrome(current) {
  if (current && current.ghost) current.ghost.remove();
  stage.querySelectorAll(".over").forEach((node) => node.classList.remove("over"));
  if (current && current.node) {
    try { current.node.releasePointerCapture(current.pointerId); } catch { /* already released */ }
  }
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
    src: image ? image.currentSrc || image.src : "",
    ghost: null,
    node,
    pointerId: event.pointerId,
  };
  try { node.setPointerCapture(event.pointerId); } catch { /* the pointer can already be gone */ }
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
}, { passive: false });

function onMove(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8) {
    drag.moved = true;
    const ghost = document.createElement("img");
    ghost.className = "ghost";
    ghost.src = drag.src;
    ghost.alt = "";
    document.body.appendChild(ghost);
    drag.ghost = ghost;
  }
  if (!drag.moved || !drag.ghost) return;
  drag.ghost.style.left = `${event.clientX}px`;
  drag.ghost.style.top = `${event.clientY}px`;
  stage.querySelectorAll(".over").forEach((node) => node.classList.remove("over"));
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  const drop = hit && hit.closest("[data-drop]");
  if (drop) drop.classList.add("over");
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
  clearDragChrome(current);
  if (!current.moved) {
    if (game.state.armed === "split" && current.from.area === "cell") {
      audio.unlock();
      handle(game.perform("split-at", current.from.index));
    }
    return;
  }
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 40);
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  const drop = hit && hit.closest("[data-drop]");
  if (!drop) return;
  audio.unlock();
  const which = game.state.screen === "dailyplay" ? "daily" : "main";
  handle(game.perform("drop", { which, from: current.from, to: parseRef(drop.dataset.drop) }));
}

function tick() {
  const now = Date.now();
  game.tick(now);
  const state = game.state;
  const paws = stage.querySelector("[data-bind='paws']");
  if (paws) paws.textContent = `${fmt(state.paws)}/${fmt(SETTINGS.paw.cap)}`;
  const hammers = stage.querySelector("[data-bind='hammers']");
  if (hammers) hammers.textContent = fmt(state.hammers);
  const coins = stage.querySelector("[data-bind='coins']");
  if (coins) coins.textContent = fmt(state.coins);
  const jar = stage.querySelector("[data-bind='jar']");
  if (jar) {
    jar.hidden = state.jar <= 0;
    if (state.jar > 0) jar.textContent = `+${fmt(state.jar)}`;
  }
  let dirty = false;
  for (const who of ["ink", "muffin"]) {
    if (state.excitedUntil[who] && state.excitedUntil[who] < now) {
      state.excitedUntil[who] = 0;
      dirty = true;
    }
  }
  if (dirty && !drag) show();
}

window.addEventListener("resize", () => { fit(); fitScene(); });
window.addEventListener("pointerdown", () => audio.unlock(), { once: false });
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

fit();
show();
setInterval(tick, 1000);
window.__ink = game;
