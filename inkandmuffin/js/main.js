import { Assets, applyAssetVars } from "./assets.js";
import { createAudio } from "./audio.js";
import { applyRecolour, render } from "./render.js";
import { SETTINGS, fmt } from "./settings.js";
import { countdownText, createGame, jarIndex, tutorialView } from "./state.js";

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
  const scale = Math.min(1, (stage.offsetWidth - 8) / 378);
  grid.style.transform = `scale(${scale})`;
  grid.style.transformOrigin = "top center";
  wrap.style.height = `${432 * scale}px`;
}

function show() {
  stage.innerHTML = render(game.state, layout, toasts);
  stage.dataset.screen = game.state.screen;
  fitScene();
  fitBoard();
  placeRing();
  placeHint();
  applyRecolour(stage);
  paintOutlines();
  movePets();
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

function placeRing() {
  const tut = tutorialView(game.state);
  const bubble = stage.querySelector(".tutor-bubble");
  if (!tut) return;
  const nodes = !tut.hl || tut.hl === "tutor-next" ? [] : [...stage.querySelectorAll(`[data-hl="${tut.hl}"]`)];
  const outer = stage.getBoundingClientRect();
  const scale = outer.width / (stage.offsetWidth || 390) || 1;
  let ringTop = null;
  let ringBottom = null;
  if (nodes.length) {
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
    ringTop = (top - outer.top) / scale;
    ringBottom = (bottom - outer.top) / scale;
  } else {
    const dim = document.createElement("div");
    dim.className = "tutor-dim";
    stage.appendChild(dim);
  }
  if (!bubble) return;
  bubble.classList.remove("in-card");
  const bubbleH = bubble.offsetHeight || 120;
  const card = stage.querySelector(".scrim .card");
  if (card) {
    const box = card.getBoundingClientRect();
    const cardTop = (box.top - outer.top) / scale;
    const cardBottom = (box.bottom - outer.top) / scale;
    const gap = 10;
    const candidates = [cardBottom + gap, cardTop - bubbleH - gap];
    const fits = (top) => top >= 8 && top + bubbleH <= 836;
    const hitsHighlight = (top) => ringTop != null && top < ringBottom + 8 && top + bubbleH > ringTop - 8;
    const spot = candidates.find((top) => fits(top) && !hitsHighlight(top));
    if (spot != null) {
      bubble.style.top = `${spot}px`;
      bubble.style.transform = "none";
      return;
    }
    bubble.classList.add("in-card");
    bubble.style.top = "";
    bubble.style.transform = "";
    const heading = card.querySelector("h2, .card-top");
    if (heading) heading.insertAdjacentElement("afterend", bubble);
    else card.insertBefore(bubble, card.firstChild);
    return;
  }
  let top = (844 - bubbleH) / 2;
  if (ringTop != null) {
    const overlaps = top < ringBottom + 12 && top + bubbleH > ringTop - 12;
    if (overlaps) {
      const above = ringTop - bubbleH - 16;
      const below = ringBottom + 16;
      if (above >= 12) top = above;
      else if (below + bubbleH <= 832) top = below;
      else top = Math.max(12, Math.min(above, 844 - bubbleH - 12));
    }
  }
  bubble.style.top = `${top}px`;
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

function dust(id, big) {
  const piece = stage.querySelector(`[data-piece="${id}"]`);
  if (!piece) return;
  const outer = stage.getBoundingClientRect();
  const box = piece.getBoundingClientRect();
  const scale = outer.width / (stage.offsetWidth || 390) || 1;
  const count = big ? 16 : 8;
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("i");
    bit.className = "dust";
    bit.style.left = `${(box.left + box.width / 2 - outer.left) / scale + (Math.random() * 36 - 18)}px`;
    bit.style.top = `${(box.bottom - 8 - outer.top) / scale}px`;
    stage.appendChild(bit);
    setTimeout(() => bit.remove(), 700);
  }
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
    const grid = stage.querySelector(fly.which === "daily" ? ".daily-grid" : ".grid");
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
    }, 280 + index * 80);
    setTimeout(() => {
      img.remove();
      const node = pill || counter;
      if (!node) return;
      node.classList.remove("tick");
      void node.offsetWidth;
      node.classList.add("tick");
    }, 860 + index * 80);
  });
}

function showFind(reveal) {
  const card = document.createElement("div");
  card.className = "find";
  const src = reveal.chain ? Assets.chain(reveal.chain, reveal.tier) : Assets.paw;
  card.innerHTML = `<div class="find-art"><span class="burst"></span><img src="${src}" alt=""></div><b>New Find!</b><span>${reveal.name}</span>`;
  stage.appendChild(card);
  setTimeout(() => card.remove(), 2200);
}

function handle(res) {
  if (!res) return;
  if (res.blocked) {
    audio.play("nope");
    stage.querySelector(".tutor-bubble")?.classList.add("shake");
    return;
  }
  const flights = [];
  let played = false;
  for (const effect of res.effects || []) {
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
  show();
  launchFlights(flights);
  for (const effect of res.effects || []) {
    if (effect.reveal) showFind(effect.reveal);
    if (effect.repair) dust(effect.repair, effect.cheer);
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

function runNode(node) {
  if (!node || !node.isConnected || suppressClick) return;
  if (game.state.admire && node.dataset.act !== "admire") {
    handle(game.perform("admire"));
    return;
  }
  audio.unlock();
  const action = node.dataset.act;
  let arg;
  if (action === "set-style") arg = { id: node.dataset.id, index: Number(node.dataset.index) };
  handle(game.perform(action, arg));
}

window.addEventListener("pointerup", (event) => {
  if (drag) return;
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
  if (game.state.admire && !node) {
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
    ghost.className = "ghost";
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

let gesture = null;

function canSwipe(event) {
  if (event.button > 0 || drag || gesture) return false;
  const state = game.state;
  if (state.modal) return false;
  if (state.screen !== "room" && state.screen !== "board") return false;
  const box = stage.getBoundingClientRect();
  const localX = event.clientX - box.left;
  const edge = 28 * (box.width / (stage.clientWidth || 390));
  if (localX < edge || localX > box.width - edge) return false;
  if (state.screen === "room") return true;
  if (event.target.closest("[data-drag]")) return false;
  const grid = stage.querySelector(".grid");
  if (!grid) return false;
  return event.clientY >= grid.getBoundingClientRect().bottom - 1;
}

function swipeShift(dx) {
  const width = stage.clientWidth || 390;
  const base = gesture.origin === "board" ? -width : 0;
  return Math.max(-width, Math.min(0, base + dx));
}

function onSwipeMove(event) {
  if (!gesture || event.pointerId !== gesture.id) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) event.preventDefault();
  if (!gesture.armed) {
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
    if (Math.abs(dx) < 16 || Math.abs(dx) < Math.abs(dy)) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 16) endSwipe();
      return;
    }
    gesture.armed = true;
    if (pendingPress) {
      window.clearTimeout(pendingPress.timer);
      pendingPress = null;
    }
    const pager = stage.querySelector(".pager");
    if (pager) pager.classList.add("dragging");
  }
  event.preventDefault();
  const pager = stage.querySelector(".pager");
  if (pager) pager.style.transform = `translateX(${swipeShift(dx)}px)`;
}

function endSwipe() {
  window.removeEventListener("pointermove", onSwipeMove);
  window.removeEventListener("pointerup", onSwipeUp);
  window.removeEventListener("pointercancel", onSwipeUp);
  gesture = null;
}

function onSwipeUp(event) {
  if (!gesture || (event && event.pointerId !== gesture.id)) return;
  const dx = event.clientX - gesture.x;
  const armed = gesture.armed;
  const origin = gesture.origin;
  endSwipe();
  if (!armed) return;
  if (pendingPress) {
    window.clearTimeout(pendingPress.timer);
    pendingPress = null;
  }
  suppressClick = true;
  window.setTimeout(() => { suppressClick = false; }, 280);
  const visual = stage.getBoundingClientRect().width || stage.clientWidth || 390;
  const pass = Math.abs(dx) > visual * 0.18;
  let action = "";
  if (origin === "room" && dx < 0 && pass) action = "swipe:board";
  else if (origin === "board" && dx > 0 && pass) action = "swipe:room";
  if (!action) {
    show();
    return;
  }
  const res = game.perform(action);
  if (!res || !res.ok) {
    show();
    if (res && res.blocked) handle(res);
    return;
  }
  handle(res);
}

stage.addEventListener("pointerdown", (event) => {
  if (!canSwipe(event)) return;
  if (!event.target.closest("button, a, [data-act]")) event.preventDefault();
  gesture = { x: event.clientX, y: event.clientY, id: event.pointerId, armed: false, origin: game.state.screen };
  window.addEventListener("pointermove", onSwipeMove, { passive: false });
  window.addEventListener("pointerup", onSwipeUp);
  window.addEventListener("pointercancel", onSwipeUp);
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
    if (act && !current.node.dataset.act) {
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
  const which = game.state.screen === "daily" ? "daily" : "main";
  const res = game.perform("drop", { which, from: current.from, to: parseRef(drop.dataset.drop) });
  if (!res || !res.ok) {
    snapBack(current, () => handle(res));
    return;
  }
  if (current.ghost) current.ghost.remove();
  current.node.classList.remove("lifted");
  handle(res);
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
  if (dirty && !drag) show();
}

window.addEventListener("resize", () => { fit(); fitScene(); fitBoard(); });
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
window.__ink.refresh = show;
