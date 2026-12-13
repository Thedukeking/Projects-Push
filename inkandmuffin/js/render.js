import { Assets, artAttrs, outlinePath, piecePath, stylePath } from "./assets.js";
import { ICON_BOUNDS } from "./icon-bounds.js";
import {
  SETTINGS, STAGE_KEYS, STAGE_NAMES, builtCount, chainName, costItems, coverFor, coverTintFor, fitLabels, fmt, rewardById, slotFits,
} from "./settings.js";
import {
  canRepair, countdownText, discKind, jarIndex, lockText, paintOpen, previewRewardId, progressCount, tutorialView, unlocked, weekCountdown,
} from "./state.js";

const LOCK = `<svg class="locksvg" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;

function img(src, alt = "", attrs = "") {
  return `<img src="${src}" alt="${alt}" draggable="false" ${attrs}>`;
}

function artImg(path, alt = "", className = "") {
  const cls = className ? ` class="${className}"` : "";
  return `<img ${artAttrs(path)} alt="${alt}" draggable="false"${cls}>`;
}

function pill(icon, value, attrs = "") {
  return `<span class="pill" ${attrs}>${img(icon, "")}<span class="num">${value}</span></span>`;
}

function iconBtn(src, label, act) {
  return `<button class="iconbtn" data-act="${act}" aria-label="${label}">${img(src, "")}</button>`;
}

function topBar(title, extra = "", left = "") {
  const pills = extra.includes("class=\"pills\"") ? extra : `<div class="pills">${extra}</div>`;
  return `<header class="top"><div class="top-left">${left}</div><h1>${title}</h1>${pills}<div class="top-right">${iconBtn(Assets.iconCog, "Settings", "go:settings")}</div></header>`;
}

function pawPill(state, extra = "") {
  return `<span class="pill paw" ${extra}>${img(Assets.paw, "")}<span class="num" data-bind="paws">${fmt(state.paws)}</span></span>`;
}

function place(spec, kind) {
  if (!spec) return "";
  if (kind === "top") return `left:${spec.x}px;top:${spec.y}px;width:${spec.w}px;height:${spec.h}px`;
  if (kind === "centre") return `left:${spec.x}px;top:${spec.y}px;width:${spec.w}px;transform:translate(-50%,-50%)`;
  if (kind === "glass") {
    const g = Assets.windowGlass;
    return `left:${spec.x}px;top:${spec.y}px;width:${spec.w}px;transform:translate(${(-g.x * 100).toFixed(2)}%,${(-g.y * 100).toFixed(2)}%)`;
  }
  return `left:${spec.x}px;top:${spec.y}px;width:${spec.w}px;transform:translate(-50%,-100%)`;
}

const OUTLINE_KIND = {
  sofa: "wide",
  sidetable: "square",
  petbed: "wide",
  picture: "square",
  bookshelf: "tall",
  curtains: "square",
  rug: "round",
};

function outlineKind(id) {
  return OUTLINE_KIND[id] || "";
}

// Scene boxes. Each one hugs its spot, with a gap so no two outlines meet.
// The hammer stays at the box centre. Every stage of art is centred in the same box.
const SPOT = {
  picture: { x: 70, y: 78, w: 76, h: 72 },
  curtains: { x: 193, y: 134, w: 154, h: 152 },
  bookshelf: { x: 342, y: 240, w: 80, h: 164 },
  sidetable: { x: 50, y: 288, w: 68, h: 80 },
  sofa: { x: 193, y: 273, w: 202, h: 110 },
  rug: { x: 204, y: 410, w: 192, h: 104 },
  petbed: { x: 308, y: 548, w: 120, h: 80 },
};

// Clear wall, right side, above the bookcase. Clear of every outline.
const WALL_DISC = { x: 342, y: 100 };

// Pile canvases are furniture-sized, with the stack sitting low and small.
// Centre that stack in the outline instead of the empty canvas around it.
const PILE_BODY = {
  "build_pile_wood.webp": { aw: 303, ah: 173, cx: 0.5, cy: 0.621, fw: 0.61, fh: 0.75 },
  "build_pile_fabric.webp": { aw: 303, ah: 173, cx: 0.5, cy: 0.636, fw: 0.61, fh: 0.72 },
};

function boxStyle(box) {
  return `left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;transform:translate(-50%,-50%)`;
}

function artMeta(path, spec) {
  const file = (path || "").split("/").pop();
  if (PILE_BODY[file]) return PILE_BODY[file];
  return { aw: spec.w || 1, ah: spec.h || spec.w || 1, cx: 0.5, cy: 0.5, fw: 1, fh: 1 };
}

function artStyle(box, meta) {
  const pad = 0.92;
  const aspect = meta.aw / meta.ah;
  const width = Math.min((box.w * pad) / meta.fw, ((box.h * pad) / meta.fh) * aspect);
  const left = box.x - (meta.cx - 0.5) * width;
  const top = box.y - (meta.cy - 0.5) * (width / aspect);
  return `left:${left.toFixed(1)}px;top:${top.toFixed(1)}px;width:${width.toFixed(1)}px;transform:translate(-50%,-50%)`;
}

function anchorKind(anchor) {
  if (anchor === "top-left") return "top";
  if (anchor === "glass-centre") return "glass";
  if (anchor === "centre" || anchor === "center") return "centre";
  return "bottom";
}

const FLOOR = new Set(["bookshelf", "sidetable", "sofa", "rug", "petbed"]);

function discPoint(id, state) {
  if (id === "wall") {
    if (state.stages.bookshelf != null) return { x: 64, y: 166 };
    return WALL_DISC;
  }
  const box = SPOT[id];
  return box ? { x: box.x, y: box.y } : WALL_DISC;
}

function itemSpec(item, layout) {
  if (item.anchor === "window") return layout.window;
  if (item.anchor === "wall") return layout.wall;
  return layout[item.id] || layout[item.anchor];
}

function pets() {
  return {
    ink: { x: 58, y: 600, w: 74, back: true },
    muffin: { x: 116, y: 612, w: 90, back: true },
  };
}

function iconFit(key, longest = 0.7) {
  const b = ICON_BOUNDS[key];
  if (!b) return { fit: 1, x: 0, y: 0 };
  const long = Math.max(b.w, b.h) || 1;
  const fit = (longest * b.cw) / long;
  const ox = (b.x + b.w / 2 - b.cw / 2) / b.cw;
  const oy = (b.y + b.h / 2 - b.ch / 2) / b.ch;
  return { fit: Number(fit.toFixed(3)), x: Number((-ox * fit * 100).toFixed(2)), y: Number((-oy * fit * 100).toFixed(2)) };
}

function fittedIcon(src, alt, key, longest) {
  const fit = iconFit(key, longest);
  return `<span class="icon-fit" style="--fit:${fit.fit};--x:${fit.x}%;--y:${fit.y}%">${img(src, alt)}</span>`;
}

function boundsIcon(src, alt, longest = 1) {
  return `<span class="bounds-fit" data-longest="${longest}">${img(src, alt)}</span>`;
}

const boundCache = new Map();

function readBounds(img) {
  const src = img.currentSrc || img.src;
  if (boundCache.has(src)) return boundCache.get(src);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return null;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  let data;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return null;
  }
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] <= 16) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;
  const bounds = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, cw: w, ch: h };
  boundCache.set(src, bounds);
  return bounds;
}

export function fitVisibleIcons(root) {
  root.querySelectorAll(".bounds-fit").forEach((host) => {
    const image = host.querySelector("img");
    if (!image) return;
    const apply = () => {
      if (!host.isConnected) return;
      const bounds = readBounds(image);
      if (!bounds) return;
      const longest = Number(host.dataset.longest) || 1;
      const long = Math.max(bounds.w, bounds.h) || 1;
      const imgW = (longest * bounds.cw / long) * 100;
      const imgH = (longest * bounds.ch / long) * 100;
      const left = 50 - ((bounds.x + bounds.w / 2) / bounds.cw) * imgW;
      const top = 50 - ((bounds.y + bounds.h / 2) / bounds.ch) * imgH;
      image.style.width = `${imgW.toFixed(2)}%`;
      image.style.height = `${imgH.toFixed(2)}%`;
      image.style.left = `${left.toFixed(2)}%`;
      image.style.top = `${top.toFixed(2)}%`;
    };
    if (image.complete && image.naturalWidth) apply();
    else image.addEventListener("load", apply, { once: true });
  });
}

// Living Room layers. Each built piece is one painted cut-out, stacked over the backdrop.
// Boxes are in art pixels (630 x 1024), which is the scene (390 x 634) at 1.615x.
const LR_SCALE = 390 / 630;
const LR_DISC = {
  wall: { x: 71, y: 99 }, painting: { x: 76, y: 158 }, lamp: { x: 41, y: 260 }, sofa: { x: 186, y: 313 },
  rug: { x: 195, y: 452 }, table: { x: 192, y: 396 }, teapot: { x: 186, y: 358 }, cushions: { x: 102, y: 298 },
  bookcase: { x: 335, y: 248 }, vase: { x: 329, y: 115 },
};

function lrLayer(name, z) {
  const box = SETTINGS.rooms.living.layers[name];
  if (!box) return "";
  const [x, y, w, h] = box.map((n) => (n * LR_SCALE).toFixed(1));
  return `<img class="lr-layer" data-piece="${name}" src="img/room/lr/${name}.webp" alt="" draggable="false" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;z-index:${z}">`;
}

function layeredScene(state, interactive) {
  const built = (id) => (state.stages[id] ?? 0) >= 3;
  const back = built("wall") ? "bg_painted" : "bg_plain";
  const parts = [`<img class="lr-layer lr-back" src="img/room/lr/${back}.webp" alt="" draggable="false" style="left:0;top:0;width:390px;height:634px;z-index:1">`];
  if (built("painting")) parts.push(lrLayer("painting", 2));
  if (built("bookcase")) parts.push(lrLayer(built("vase") ? "bookcase_vase" : "bookcase", 3));
  if (built("lamp")) parts.push(lrLayer("lamp", 4));
  if (built("sofa")) parts.push(lrLayer(built("cushions") ? "sofa_cushions_muffin" : "sofa", 5));
  if (built("rug")) parts.push(lrLayer(built("table") ? (built("teapot") ? "rug_table_teapot" : "rug_table") : "rug", 6));
  const discs = interactive ? SETTINGS.rooms.living.items.map((item) => {
    const kind = discKind(state, item.id);
    if (kind === "none" || kind === "style") return "";
    const at = LR_DISC[item.id] || { x: 195, y: 317 };
    return `<button class="disc ${kind}" style="left:${at.x}px;top:${at.y}px" data-act="open:${item.id}" data-hl="disc-${item.id}" aria-label="${item.name}">${artImg(Assets.hammer, "")}</button>`;
  }).join("") : "";
  return `<div class="scene-root">${parts.join("")}${discs}</div>`;
}

function sceneHtml(state, layout, interactive) {
  if (SETTINGS.rooms.living.layered) return layeredScene(state, interactive);
  const items = SETTINGS.rooms.living.items;
  const wallItem = items.find((item) => item.id === "wall");
  const wallStage = state.stages.wall;
  const wallArt = wallStage == null
    ? "img/room/wall_base.webp"
    : piecePath(wallItem, wallStage, state.chosen.wall);
  const floor = `<img class="layer" data-piece="floor" ${artAttrs("img/room/floor_perfect.webp")} alt="" draggable="false" style="${place(layout.floor, "top")}">`;
  const wall = `<img class="layer" data-piece="wall" ${artAttrs(wallArt)} alt="" draggable="false" style="${place(layout.wall, "top")}">`;
  const windowBare = `<img class="piece" data-piece="window" ${artAttrs("img/room/window_bare.webp")} alt="" draggable="false" style="${place(layout.window, "glass")};z-index:20">`;

  const pieces = items.filter((item) => item.id !== "wall").map((item) => {
    const box = SPOT[item.id];
    const spec = itemSpec(item, layout);
    if (!box || !spec) return "";
    const stage = state.stages[item.id];
    const cast = FLOOR.has(item.id) ? " cast" : "";
    const z = item.id === "curtains" ? 21 : Math.round(box.y + box.h / 2);
    const shape = outlineKind(item.id);
    const outline = !state.styleMode && stage == null && shape
      ? `<img class="outline" data-piece="${item.id}" src="${Assets.outline(shape)}" alt="" draggable="false" style="${boxStyle(box)};z-index:${z}">`
      : "";
    const path = stage == null ? "" : piecePath(item, stage, state.chosen[item.id]);
    const art = path
      ? `<img class="piece${cast}" data-piece="${item.id}" ${artAttrs(path)} alt="" draggable="false" style="${artStyle(box, artMeta(path, spec))};z-index:${z}">`
      : "";
    return `${outline}${art}`;
  }).join("");

  const now = Date.now();
  const spot = pets();
  const petHtml = !SETTINGS.watchingPets ? "" : ["ink", "muffin"].map((who) => {
    const pet = spot[who];
    const src = pet.back ? Assets.petBack(who) : Assets.classic(who);
    const ty = pet.back ? -100 : -(Assets.classicFeet * 100);
    const react = now < (state.reactUntil || 0) ? " react" : "";
    return `<img class="pet cast${react}" data-pet="${who}" src="${src}" alt="" draggable="false" style="left:${pet.x}px;top:${pet.y}px;width:${pet.w}px;transform:translate(-50%,${ty.toFixed(2)}%)">`;
  }).join("");

  const discs = interactive ? items.map((item) => {
    const kind = discKind(state, item.id);
    if (kind === "none") return "";
    const at = discPoint(item.id, state);
    const icon = kind === "style" ? Assets.iconStyle : Assets.hammer;
    const label = kind === "style" ? `${item.name} styles` : item.name;
    return `<button class="disc ${kind}" style="left:${at.x}px;top:${at.y}px" data-act="open:${item.id}" data-hl="disc-${item.id}" aria-label="${label}">${artImg(icon, "")}</button>`;
  }).join("") : "";

  return `<div class="scene-root">${wall}${floor}${windowBare}${pieces}${petHtml}${discs}</div>`;
}

function artFallback(path) {
  const match = path && path.match(/img\/room\/(.+)_style_cosy\.webp$/);
  if (!match) return "";
  const stand = {
    sofa: "sofa", sidetable: "sidetable", bookshelf: "bookshelf", rug: "rug",
    petbed: "petbed", picture: "picture", curtains: "window", wall: "wall",
  };
  const base = stand[match[1]] || match[1];
  return `img/room/${base}_perfect.webp`;
}

function face(state, id) {
  if (Date.now() < (state.excitedUntil?.[id] || 0)) return "excited";
  const orders = state.screen === "daily" ? state.daily.orders : state.orders;
  const index = (state.cast || []).findIndex((spot) => spot.id === id);
  const order = orders && orders[index];
  return order ? "thinking" : "happy";
}

function spotOf(state, slot) {
  const cast = state.cast && state.cast[slot] ? state.cast : SETTINGS.defaultCast;
  const spot = cast[slot] || SETTINGS.defaultCast[slot] || SETTINGS.defaultCast[0];
  const character = SETTINGS.characters[spot.id] || { id: spot.id, name: spot.id };
  return { ...character, mirror: !!spot.mirror };
}

function spotAvatar(state, slot) {
  const spot = spotOf(state, slot);
  const flip = spot.mirror ? " avatar flip" : " avatar";
  return `<span class="avatar-wrap" data-who="${spot.id}">${img(Assets.avatar(spot.id, face(state, spot.id)), spot.name, `class="${flip.trim()}"`)}</span>`;
}

function known(state, chain, tier) {
  return tier <= (state.discovered[chain] || 0);
}

function askIcon(state, ask, longest = 0.7) {
  const src = Assets.chain(ask.chain, ask.tier);
  const name = chainName(ask.chain, ask.tier);
  return boundsIcon(src, name, longest);
}

function payBits(order, which = "main") {
  const bits = [];
  if (which === "main" && !order.tutorial) bits.push(`<span class="pay xp">${img(Assets.level, "XP")}<span class="num">${fmt(SETTINGS.level.order)}</span></span>`);
  if (order.paws) bits.push(`<span class="pay">${img(Assets.pawBag, "Paws")}<span class="num">${fmt(order.paws)}</span></span>`);
  if (order.coins) bits.push(`<span class="pay">${img(Assets.coin, "Coins")}<span class="num">${fmt(order.coins)}</span></span>`);
  if (order.giftTier) bits.push(`<span class="pay">${img(Assets.giftAt(order.giftTier), "Gift")}</span>`);
  if (order.basketUp) bits.push(`<span class="pay">${img(Assets.basket("yarn"), "Basket")}</span>`);
  return bits.join("");
}

function orderCard(state, index, which = "main") {
  const orders = ordersFor(state, which);
  const order = orders && orders[index];
  const name = order ? pieceName(state, order, index, which) : "";
  const act = `order:${index}`;
    if (!order) {
    return `<div class="order quiet"><span class="quiet-label">All happy for now</span></div>`;
  }
  const longest = order.items.length >= 3 ? 1 : 0.7;
  const asks = order.items.map((ask) => `<span class="ask ${ask.got ? "got" : ""}">${askIcon(state, ask, longest)}</span>`).join("");
  const left = order.until ? Math.max(0, Math.ceil((order.until - Date.now()) / 1000)) : 0;
  const clock = order.until ? `<span class="order-timer${left < 60 ? " soon" : ""}" data-until="${order.until}">${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}</span>` : "";
  const spark = order.basketUp ? " spark" : "";
  return `<button class="order asks-${order.items.length}${spark}" data-drop="order:${index}" data-act="${act}" data-hl="order-${index}" aria-label="Order for the ${name}">
    <span class="name-row"><span class="piece-name">${name}</span></span>${clock}
    <span class="asks">${asks}</span>
    <span class="pays">${payBits(order, which)}</span>
  </button>`;
}

// Each order card is titled with the room piece it is working towards.
function pieceName(state, order, index, which) {
  if (which === "main") {
    const own = order.piece && (SETTINGS.rooms.living.items || []).find((item) => item.id === order.piece);
    if (own) return own.name;
    const open = (SETTINGS.rooms.living.items || []).filter((item) => !item.hidden && (state.stages[item.id] ?? -1) < 3 && unlocked(state, item.id));
    if (open.length) return open[index % open.length].name;
  }
  const ask = order.items && order.items[0];
  return ask ? chainName(ask.chain, ask.tier) : "Order";
}

function cellHtml(cell, index, open, which) {
  if (!open) return `<div class="cell locked"></div>`;
  const pop = "";
  if (!cell) return `<div class="cell" data-drop="cell:${index}"></div>`;
  const wild = cell.chain === "wild";
  const src = wild ? Assets.boost("wild") : Assets.chain(cell.chain, cell.tier);
  const key = wild ? "boost_wild" : `${cell.chain}_${cell.tier}`;
  const label = wild ? "Wild Item" : chainName(cell.chain, cell.tier);
  return `<div class="cell" data-drop="cell:${index}" data-drag="cell:${index}" data-hl="pair-${cell.chain}-${cell.tier}">
    ${fittedIcon(src, label, key)}
  </div>`;
}

function giftLongest(tier) {
  if (tier >= 3) return 0.9;
  if (tier === 2) return 0.72;
  return 0.55;
}

const COVER_LONG = 0.84;

function coveredPiece(hidden) {
  if (!hidden) return "";
  if (hidden.kind === "basket") {
    const name = SETTINGS.baskets[hidden.chain] || "Basket";
    return img(Assets.basket(hidden.chain, hidden.level || 1), name, 'class="blanket-item"');
  }
  if (hidden.kind === "gift") {
    const tier = hidden.tier || 1;
    const key = tier >= 3 ? "gift_3" : tier === 2 ? "gift_2" : "gift_closed";
    return fittedIcon(Assets.giftAt(tier), "Gift Box", key, giftLongest(tier));
  }
  if (hidden.kind === "sock") {
    const pair = hidden.tier >= 2;
    return boundsIcon(pair ? Assets.sockPair : Assets.oddSock, pair ? "Pair Of Socks" : "Odd Sock", 0.7);
  }
  if (!hidden.chain) return "";
  const wild = hidden.chain === "wild";
  const src = wild ? Assets.boost("wild") : Assets.chain(hidden.chain, Math.max(1, hidden.tier));
  const label = wild ? "Wild Item" : chainName(hidden.chain, hidden.tier);
  return fittedIcon(src, label, wild ? "boost_wild" : `${hidden.chain}_${Math.max(1, hidden.tier)}`);
}

function cellFace(cell, index, which) {
  if (cell.kind === "cover") {
    const name = coverFor(which);
    const tint = coverTintFor(which);
    const hue = tint ? ` data-hue="${tint}" style="--cover-hue:${tint}deg"` : "";
    return `<div class="cell cover">${coveredPiece(cell.hidden)}<span class="cover-top"${hue}>${fittedIcon(Assets.cover(name), "Blanket", name, COVER_LONG)}</span></div>`;
  }
  if (cell.kind === "basket") {
    const name = SETTINGS.baskets[cell.chain] || (cell.chain === "xmas" ? "Christmas Basket" : cell.chain === "ginger" ? "Cookie Tin" : cell.chain === "snow" ? "Snow Bucket" : "Basket");
    return `<div class="cell basket-cell" data-drop="cell:${index}" data-drag="cell:${index}" data-act="cell-tap:${index}" data-hl="basket-${cell.chain}">
      <span class="stitch"></span>
      ${img(Assets.basket(cell.chain, cell.level || 1), name)}
      <span class="paw-badge">${img(Assets.paw, "")}</span>
    </div>`;
  }
  if (cell.kind === "sock") {
    const pair = cell.tier >= 2;
    const src = pair ? Assets.sockPair : Assets.oddSock;
    const label = pair ? "Pair Of Socks" : "Odd Sock";
    return `<div class="cell" data-drop="cell:${index}" data-drag="cell:${index}" data-act="cell-tap:${index}">${boundsIcon(src, label, 0.7)}</div>`;
  }
  if (cell.kind === "gift") {
    const tier = cell.tier || 1;
    const key = tier >= 3 ? "gift_3" : tier === 2 ? "gift_2" : "gift_closed";
    return `<div class="cell" data-drop="cell:${index}" data-drag="cell:${index}" data-act="cell-tap:${index}">${fittedIcon(Assets.giftAt(tier), "Gift Box", key, giftLongest(tier))}</div>`;
  }
  if (cell.kind === "bubble") {
    return `<div class="cell bubbled" data-drop="cell:${index}" data-act="cell-tap:${index}">${boundsIcon(Assets.chain(cell.chain, cell.tier), chainName(cell.chain, cell.tier), 0.7)}</div>`;
  }
  return "";
}

function gridHtml(state, which) {
  const play = which === "daily" || which === "daybuild";
  const daily = play;
  const cols = play ? SETTINGS.daily.cols : SETTINGS.board.cols;
  const rows = play ? SETTINGS.daily.rows : SETTINGS.board.rows;
  const cells = which === "daybuild" ? (state.daybuild && state.daybuild.board) || [] : play ? state.daily.board || [] : state.board;
  const boxes = daily ? [] : state.boxes || [];
  let html = "";
  for (let i = 0; i < cols * rows; i++) {
    if (!daily && boxes.includes(i)) {
      html += `<div class="cell box">${img(Assets.iconLockBox, "Moving Box")}</div>`;
      continue;
    }
    const cell = cells[i];
    if (!cell) {
      html += `<div class="cell" data-drop="cell:${i}"></div>`;
      continue;
    }
    if (cell.kind) {
      html += cellFace(cell, i, which);
      continue;
    }
    const wild = cell.chain === "wild";
    const src = wild ? Assets.boost("wild") : Assets.chain(cell.chain, Math.max(1, cell.tier));
    const label = wild ? "Wild Item" : chainName(cell.chain, cell.tier);
    const popping = state.pop && state.pop.which === which && state.pop.index === i && state.pop.until > Date.now();
    const tier = state.pop && state.pop.tier ? state.pop.tier : 1;
    const popClass = popping ? (tier >= 5 ? " pop pop-hi" : " pop") : "";
    const burst = popping ? ` style="--burst:${(1.08 + Math.min(tier, 8) * 0.07).toFixed(2)}"` : "";
    if (cell.present) {
      html += `<div class="cell" data-drop="cell:${i}"></div>`;
      continue;
    }
    const drag = cell.cobweb ? "" : ` data-drag="cell:${i}"`;
    const piece = fittedIcon(src, label, wild ? "boost_wild" : `${cell.chain}_${Math.max(1, cell.tier)}`);
    const dust = iconFit("dust_bunny", 0.85);
    const cover = `<span class="dust-fit" style="--fit:${dust.fit};--x:${dust.x}%;--y:${dust.y}%">${img(Assets.dustBunny, "")}</span>`;
    const web = cell.cobweb ? `${piece}${cover}` : piece;
    const hint = !daily && state.hintIndex === i;
    const dragLesson = !daily && state.tutorDrag === i;
    const glow = !daily && Array.isArray(state.glow) ? state.glow.find((row) => row.index === i) : null;
    const mark = glow ? glow.hl : hint ? "store-piece" : dragLesson ? "free-web" : cell.cobweb ? "web" : `pair-${cell.chain}-${cell.tier}`;
    html += `<div class="cell${popClass}${cell.cobweb ? " cobweb" : ""}${hint || dragLesson ? " hint" : ""}"${burst} data-drop="cell:${i}"${drag} data-hl="${mark}">${web}</div>`;
  }
  return html;
}

function buildItem(state) {
  const id = (state.modal && state.modal.itemId) || state.repairId;
  return SETTINGS.rooms.living.items.find((row) => row.id === id);
}

function rowArt(item, index, state) {
  if (SETTINGS.rooms.living.layered) return index === 3 ? `img/room/${item.art}.webp` : `img/room/${item.pile}.webp`;
  if (index === 0) return `img/room/${item.pile}.webp`;
  if (index === 1) return `img/room/${item.art}_getting.webp`;
  if (index === 2) return `img/room/${item.art}_almost.webp`;
  const chosen = state.chosen[item.id] || (item.id === "wall" ? "paint:cosy" : "cosy");
  return piecePath(item, 3, chosen);
}

function buildBody(state) {
  const item = buildItem(state);
  if (!item) return "";
  const stage = state.stages[item.id] ?? 0;
  const tut = tutorialView(state);
  const pulse = tut && tut.act === "ask-build-step" ? " tutor-pulse" : "";
  const tiles = [0, 1, 2, 3].map((index) => {
    const done = index <= stage;
    const current = stage < 3 && index === stage + 1;
    const cost = index === 0 ? null : item.costs[index - 1];
    const need = costItems(item, cost).map((part) => chainName(part.chain, part.tier)).join(", ");
    return `<div class="stage-row${done ? " done" : ""}${current ? " now" : ""}">
      <div class="stage-icon">${artImg(rowArt(item, index, state), STAGE_NAMES[index])}</div>
      <div class="stage-copy">
        <b>${STAGE_NAMES[index]}</b>
        ${need ? `<div class="small">${need}</div>` : ""}
      </div>
      <i class="stage-tick">${done ? "✓" : ""}</i>
    </div>`;
  }).join("");
  const next = stage < 3 ? item.costs[stage] : null;
  let action = "";
  let status = "This one is Perfect.";
  if (next) {
    status = "Ready to build.";
    const parts = costItems(item, next);
    if (parts.length) {
      const names = parts.map((part) => chainName(part.chain, part.tier)).join(" and ");
      status = canRepair(state, item.id) ? "You have everything for this step." : `Needs ${names}.`;
    }
    const dull = canRepair(state, item.id) ? "" : " off";
    action = `<button class="plate green lg${dull}${pulse}" data-act="ask-build-step" data-hl="build-go"><span class="btn-label">Build</span></button>`;
  }
  const hideClose = tut && (tut.act === "ask-build-step" || tut.act === "sofa-done" || tut.id === "wall-plan" || tut.id === "sofa-plan");
  return `<div class="card repair" data-act="stop">
    <div class="plan-top" data-hl="plan-top">
      <h2>${item.name}</h2>
      <div class="stages">${tiles}</div>
    </div>
    <p class="status">${status}</p>
    ${action}
    ${hideClose ? "" : `<button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button>`}
  </div>`;
}

function buildAskBody(state) {
  const item = buildItem(state);
  if (!item) return "";
  return `<div class="card" data-act="stop">
    <h2>${item.name}</h2>
    <button class="plate green lg" data-act="ask-build" data-hl="build-go"><span class="btn-label">Build</span></button>
  </div>`;
}

function buildStylesBody(state) {
  const item = buildItem(state);
  if (!item) return "";
  const tut = tutorialView(state);
  const pulse = state.pendingStyle && tut && tut.act === "choose-style" ? " tutor-pulse" : "";
  const thumbs = SETTINGS.rooms.living.layered ? (() => {
    const on = state.pendingStyle === "cosy" ? " on" : "";
    return '<button class="thumb' + on + '" data-act="pick:cosy" aria-label="' + item.name + '">' + artImg("img/room/" + item.art + ".webp", item.name) + '<span class="style-name">' + item.name + '</span>' + (on ? '<i class="picktick">✓</i>' : "") + "</button>";
  })() : SETTINGS.styles.map((style) => {
    const on = state.pendingStyle === style.id ? " on" : "";
    const key = item.id === "wall" ? `paint:${style.id}` : style.id;
    return `<button class="thumb${on}" data-act="pick:${style.id}" aria-label="${style.name}">
      ${artImg(stylePath(item, key), style.name)}
      <span class="style-name">${style.name}</span>
      ${on ? `<i class="picktick">✓</i>` : ""}
    </button>`;
  }).join("");
  return `<div class="card picker" data-act="stop">
    <h2>${item.name}</h2>
    <div class="thumbs">${thumbs}</div>
    <button class="plate green lg${pulse}" data-act="choose-style"><span class="btn-label">Build</span></button>
  </div>`;
}

function countItemSafe(state, chain, tier) {
  let n = 0;
  for (const cell of state.board) if (cell && !cell.cobweb && cell.chain === chain && cell.tier === tier) n += 1;
  for (const cell of state.storage) if (cell && cell.chain === chain && cell.tier === tier) n += 1;
  return n;
}

function scrimAct(state) {
  const tut = tutorialView(state);
  if (tut && (tut.lit || tut.act === "sofa-done" || tut.act === "style-close" || tut.act === "claim-gift")) return "stop";
  return "dismiss";
}

function giftBasketBody(state) {
  const tut = tutorialView(state);
  const pulse = tut && tut.act === "claim-gift" ? " tutor-pulse" : "";
  const text = (state.modal && state.modal.text) || "Here's a gift.";
  return `<div class="card gift-card" data-act="stop">
    ${img(Assets.giftBasket, "Gift basket", 'class="gift-basket"')}
    <p>${text}</p>
    <button class="plate green lg${pulse}" data-act="claim-gift" data-hl="gift-go"><span class="btn-label">Thanks</span></button>
  </div>`;
}

function modalHtml(state) {
  const modal = state.modal;
  if (!modal) return "";
  const scrim = scrimAct(state);
  if (modal.type === "repair" || modal.type === "build") return `<div class="scrim" data-act="${scrim}">${buildBody(state)}</div>`;
  if (modal.type === "gift-basket") return `<div class="scrim" data-act="${scrim}">${giftBasketBody(state)}</div>`;
  if (modal.type === "build-ask") return `<div class="scrim" data-act="${scrim}">${buildAskBody(state)}</div>`;
  if (modal.type === "build-styles") return `<div class="scrim" data-act="${scrim}">${buildStylesBody(state)}</div>`;
  if (modal.type === "style" || modal.type === "styles") return `<div class="scrim" data-act="${scrim}">${stylePicker(state)}</div>`;
  if (modal.type === "chain") return `<div class="scrim" data-act="dismiss">${chainBody(state)}</div>`;
  if (modal.type === "outofpaws") return `<div class="scrim" data-act="dismiss">${outBody(state)}</div>`;
  if (modal.type === "gift") return `<div class="scrim" data-act="dismiss">${giftBody(modal)}</div>`;
  if (modal.type === "treat") return `<div class="scrim">${treatBody()}</div>`;
  if (modal.type === "celebrate") return `<div class="scrim" data-act="dismiss">${celebrateBody(state, modal)}</div>`;
  if (modal.type === "spend") return `<div class="scrim" data-act="${scrim}">${spendBody(state)}</div>`;
  if (modal.type === "order") return `<div class="scrim" data-act="dismiss">${orderBody(state)}</div>`;
  if (modal.type === "storage") return `<div class="scrim" data-act="dismiss">${storageBody(state)}</div>`;
  if (modal.type === "need-boost") return `<div class="scrim" data-act="dismiss">${needBoostBody(modal)}</div>`;
  if (modal.type === "rewards") return `<div class="scrim" data-act="${scrim}">${rewardsBody(state)}</div>`;
  if (modal.type === "day-rewards") return dayRewardBody(state);
  if (modal.type === "pick-reward") return pickRewardBody(state);
  if (modal.type === "pick-confirm") return `<div class="scrim" data-act="stop">${pickConfirmBody(state)}</div>`;
  if (modal.type === "today") return `<div class="scrim" data-act="stop">${todayBody(state)}</div>`;
  if (modal.type === "level") return `<div class="scrim" data-act="dismiss">${levelBody(state)}</div>`;
  if (modal.type === "boards") return `<div class="scrim" data-act="dismiss">${boardsBody(state)}</div>`;
  if (modal.type === "pawjar") return `<div class="scrim" data-act="stop">${pawJarBody()}</div>`;
  if (modal.type === "need") return `<div class="scrim" data-act="dismiss">${needBody(state)}</div>`;
  if (modal.type === "starter") return `<div class="scrim" data-act="stop">${starterBody()}</div>`;
  if (modal.type === "item") return `<div class="scrim" data-act="dismiss">${itemBody(modal)}</div>`;
  if (modal.type === "confirm") {
    return `<div class="scrim" data-act="dismiss"><div class="card" data-act="stop">
      <h2>${modal.title}</h2>
      <p>${modal.text}</p>
      <button class="plate green lg" data-act="confirm-reset"><span class="btn-label">Start Again</span></button>
      <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Keep Playing</span></button>
    </div></div>`;
  }
  return `<div class="scrim" data-act="dismiss"><div class="card" data-act="stop">
    <h2>${modal.title || "Hello"}</h2>
    <p>${modal.text || ""}</p>
    <button class="plate green lg" data-act="dismiss"><span class="btn-label">${modal.label || "OK"}</span></button>
  </div></div>`;
}

function costChips(state, cost, item) {
  const chips = [];
  const want = new Map();
  for (const part of costItems(item, cost)) {
    const key = part.chain + ":" + part.tier;
    want.set(key, { ...part, need: (want.get(key)?.need || 0) + 1 });
  }
  for (const part of want.values()) {
    const name = chainName(part.chain, part.tier);
    const have = Math.min(part.need, countItemSafe(state, part.chain, part.tier));
    chips.push({ src: Assets.chain(part.chain, part.tier), alt: name, have, need: part.need, ok: have >= part.need, title: name });
  }
  return chips;
}

function chipsHtml(chips) {
  return `<div class="costchips">${chips.map((chip) => `<div class="costchip${chip.ok ? "" : " short"}">${boundsIcon(chip.src, chip.alt, 1)}<span class="num ${chip.ok ? "ok" : "short"}">${chip.have}/${chip.need}</span></div>`).join("")}</div>`;
}

function shortTitle(chips) {
  const short = chips.filter((chip) => !chip.ok);
  if (short.length !== 1) return "Not Enough";
  if (short[0].title === "Hammers") return "Not Enough Hammers";
  return `Missing A ${short[0].title}`;
}

function spendBody(state) {
  const modal = state.modal;
  let title = modal.title || "Spend this?";
  let icons = "";
  if (modal.cost) {
    const item = SETTINGS.rooms.living.items.find((row) => row.id === modal.itemId);
    const chips = costChips(state, modal.cost, item);
    title = `Build the ${modal.title}?`;
    icons = chipsHtml(chips);
  } else if (modal.price != null) {
    title = `Spend ${fmt(modal.price)} coins on a ${modal.title}?`;
    icons = `<p class="costline">${img(Assets.coin, "Coins")}<span class="num">${fmt(modal.price)}</span></p>`;
  }
  return `<div class="card" data-act="stop">
    <h2>${title}</h2>
    ${icons}
    <button class="plate green lg${tutorialView(state)?.act === "spend-yes" ? " tutor-pulse" : ""}" data-act="spend-yes" data-hl="spend-yes"><span class="btn-label">Yes</span></button>
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">No</span></button>
  </div>`;
}

function orderBody(state) {
  const modal = state.modal;
  const which = modal.which === "daily" ? "daily" : modal.which === "daybuild" ? "daybuild" : "main";
  const orders = ordersFor(state, which);
  const order = orders && orders[modal.index];
  if (!order) return "";
  const name = pieceName(state, order, modal.index, which);
  const tiles = order.items.map((ask) => {
    const label = chainName(ask.chain, ask.tier);
    return `<div class="otile"><div class="otile-art">${askIcon(state, ask)}</div><span class="small">${label}</span></div>`;
  }).join("");
  return `<div class="card" data-act="stop">
    <h2 class="order-title">${name}</h2>
    <div class="otiles">${tiles}</div>
    <h3 class="rewards-head">Rewards</h3>
    <div class="reward-row">${payBits(order, which)}</div>
  </div>`;
}

function storageBody(state) {
  const slots = state.storage.map((cell, index) => {
    if (!cell) return `<div class="stash empty" aria-hidden="true"></div>`;
    const src = cell.chain === "wild" ? Assets.boost("wild") : Assets.chain(cell.chain, cell.tier);
    const name = cell.chain === "wild" ? "Wild Item" : chainName(cell.chain, cell.tier);
    return `<button class="stash" data-act="unstash:${index}" aria-label="Put ${name} back">${img(src, name)}</button>`;
  }).join("");
  return `<div class="card" data-act="stop">
    <h2>Storage</h2>
    <p class="small">Tap a piece to put it back on the board.</p>
    <div class="stashes">${slots}</div>
  </div>`;
}

function needBoostBody(modal) {
  const price = modal.price == null ? "" : `<button class="plate green lg" data-act="ask-buy:${modal.id}"><span class="btn-label">Buy ${fmt(modal.price)}</span></button>`;
  return `<div class="card" data-act="stop">
    <h2>No ${modal.name} Yet</h2>
    <p>You don't have any.</p>
    ${price}
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Not Now</span></button>
  </div>`;
}

function styleOptions(item) {
  return SETTINGS.styles.map((style) => ({
    key: item.id === "wall" ? `paint:${style.id}` : style.id,
    name: style.name,
    group: "",
  }));
}

function stylePrice(key) {
  const name = String(key).split(":").pop();
  return SETTINGS.stylePrices[name] ?? 40;
}

function styleAction(item, key, name, on, marked) {
  if (on) return `<span class="plate cream sm in-use"><span class="btn-label">In Use</span></span>`;
  const mark = !marked.used;
  if (mark) marked.used = true;
  return `<button class="plate green sm" data-act="apply-style:${item.id}:${key}" ${mark ? 'data-hl="style-apply"' : ""} aria-label="${name}"><span class="btn-label">Use</span></button>`;
}

function styleCard(art, name, action, current) {
  return `<div class="style-card${current ? " current" : ""}">
    <div class="style-art">${art}</div>
    <span class="style-name">${name}</span>
    ${action}
  </div>`;
}

function stylePicker(state) {
  const item = buildItem(state);
  if (!item) return "";
  const owned = state.ownedStyles[item.id] || [];
  const marked = { used: false };
  const cards = [];
  for (const opt of styleOptions(item)) {
    const have = owned.includes(opt.key);
    const on = state.chosen[item.id] === opt.key;
    const art = artImg(stylePath(item, opt.key), opt.name);
    const action = have
      ? styleAction(item, opt.key, opt.name, on, marked)
      : `<button class="plate green sm price-btn" data-act="buy-style:${item.id}:${opt.key}" aria-label="Buy ${opt.name}">${img(Assets.coin, "Coins")}<span class="num">${fmt(stylePrice(opt.key))}</span></button>`;
    cards.push(styleCard(art, opt.name, action, on));
  }
  for (const id of state.rewards || []) {
    const reward = rewardById(id);
    if (!reward || !slotFits(item, reward)) continue;
    const key = `reward:${id}`;
    const on = state.chosen[item.id] === key;
    cards.push(styleCard(artImg(reward.art, reward.name), reward.name, styleAction(item, key, reward.name, on, marked), on));
  }
  const tut = tutorialView(state);
  const changed = tut && tut.act === "style-close" && state.chosen[item.id] !== state.tutorial.sofaBuilt;
  const pulse = changed ? " tutor-pulse" : "";
  return `<div class="card picker stylesheet" data-act="stop">
    <h2>${item.name}</h2>
    <div class="style-grid">${cards.join("")}</div>
    <button class="plate cream lg${pulse}" data-act="dismiss" ${changed ? 'data-hl="style-done"' : ""}><span class="btn-label">Close</span></button>
  </div>`;
}

function chainBody(state) {
  const ids = state.screen === "daily" ? SETTINGS.daily.chains : ["yarn", "sticks", "paint"];
  const blocks = ids.map((id) => {
    const chain = SETTINGS.chains[id];
    if (id === "paint" && !paintOpen(state)) {
      return `<section class="chain"><h3>${chain.name}</h3><p class="small">The Paint Tin is still shut.</p></section>`;
    }
    const icons = chain.names.map((name, index) => {
      const tier = index + 1;
      const seen = known(state, id, tier);
      return `<div class="tier">${seen ? img(Assets.chain(id, tier), name) : `<span class="mystery">${img(Assets.chain(id, tier), "", 'class="sil"')}<i>?</i></span>`}<span class="small">${seen ? name : "?"}</span></div>`;
    }).join("");
    return `<section class="chain"><h3>${chain.name}</h3><div class="tiers">${icons}</div></section>`;
  }).join("");
  return `<div class="card sheet" data-act="stop"><h2>Recipe Book</h2><div class="scroll">${blocks}</div>
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button></div>`;
}

function outBody(state) {
  const pour = state.jar > 0 ? `<button class="plate green lg" data-act="pour"><span class="btn-label">Pour Jar</span></button>` : "";
  let top = "";
  if (state.pawPackBought < SETTINGS.shop.pawPack.perDay) {
    top = `<button class="plate cream lg" data-act="ask-topup"><span class="btn-label">Top Up +${SETTINGS.shop.pawPack.paws} Paws</span></button>`;
  } else top = `<p class="small center">The Paw Pack is once a day.</p>`;
  return `<div class="card" data-act="stop">
    <h2>Out Of Paws</h2>
    <p>The Paw Jar fills over time, right up to the cap. Pour it whenever you like.</p>
    ${pour}
    ${top}
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button>
  </div>`;
}

function treatBody() {
  return `<div class="card treat" data-act="stop">
    <h2>Daily Treat</h2>
    <div class="treat-art">
      <span class="burst"></span>
      <img class="treat-pic" src="${Assets.dailyTreat}" alt="A little treat" onerror="this.classList.add('gone')">
      <span class="treat-fallback" aria-hidden="true">${img(Assets.paw, "")}</span>
    </div>
    <p class="num center">100 Paws</p>
    <button class="plate green lg" data-act="claim-treat"><span class="btn-label">Claim</span></button>
  </div>`;
}

function giftBody(modal) {
  return `<div class="card" data-act="stop">
    <h2>${modal.title}</h2>
    ${img(Assets.giftOpen, "Gift", 'class="prize big"')}
    <p class="num center">+${fmt(modal.paws)} Paws</p>
    <p class="center">${modal.boost}</p>
    <p class="num center">+${fmt(modal.coins)} Coins</p>
    <button class="plate green lg" data-act="dismiss"><span class="btn-label">Lovely</span></button>
  </div>`;
}

function celebrateBody(state, modal) {
  return `<div class="card" data-act="stop">
    <h2>Living Room</h2>
    <div class="celebrate-pets">
      ${img(Assets.classic("ink"), "Ink")}
      ${img(Assets.classic("muffin"), "Muffin")}
    </div>
    <p>${modal.text}</p>
    <button class="plate green lg" data-act="dismiss"><span class="btn-label">Wonderful</span></button>
  </div>`;
}

function tutorHtml(state) {
  if (state.screen === "settings") return "";
  const tut = tutorialView(state);
  if (!tut || tut.gift) return "";
  if (tut.id === "admire1b" || tut.id === "admire2b") return "";
  const paras = tut.say.split("\n").filter((line) => line.trim()).map((line) => `<p>${line}</p>`).join("");
  const btn = tut.btn ? `<button class="plate green lg" data-act="${tut.act}" data-hl="tutor-next"><span class="btn-label">${tut.btn}</span></button>` : "";
  const sit = tut.id === "sofa-self" ? " sit" : "";
  return `<div class="tutor-bubble${sit}">${paras}${btn}</div>`;
}

function admireBar(state) {
  if (!state.admire || state.screen !== "room") return "";
  const tut = tutorialView(state);
  const guided = tut && (tut.id === "admire1b" || tut.id === "admire2b");
  const note = guided ? `<p class="admire-note">${tut.say}</p>` : "";
  const lit = guided ? " lit" : "";
  return `<div class="admire-bar">${note}<button class="admire-x${lit}" data-act="admire-close" data-hl="admire-x" aria-label="Close"><span>X</span></button></div>`;
}

function toastHtml(toasts) {
  return `<div class="toasts">${toasts.map((toast) => `<div class="toast">${toast.text}</div>`).join("")}</div>`;
}

function home(state) {
  return `<div class="screen home">
    ${topBar("", pawPill(state), levelPill(state))}
    <div class="logo-glow"><div class="logo-art">
      ${img(Assets.logo, "Ink and Muffin")}
      <i class="blink ink-a"></i><i class="blink ink-b"></i>
      <i class="blink dog-a"></i><i class="blink dog-b"></i>
    </div></div>
    <div class="jar-stand${state.jar > 0 ? " ready" : ""}">
      <button class="jar" data-act="pour" data-hl="paw-jar" aria-label="Paw jar, ${fmt(state.jar)} paws">
        ${img(Assets.jar(jarIndex(state.jar)), "Paw jar", 'data-bind="jarimg"')}
      </button>
      <span class="jar-pill"><span class="num" data-bind="jarcount">${fmt(state.jar)}</span></span>
    </div>
    <div class="home-dock">
      <button class="plate green hero" data-act="play"><span class="btn-label">Play</span></button>
      <div class="home-grid">
        ${SETTINGS.weeklyEnabled ? `<button class="homecard daily" data-act="go:daily" data-hl="menu-weekly">${img(Assets.iconDaily, "")}<b>Weekly Challenge</b></button>` : ""}
        ${SETTINGS.dailyEnabled ? `<button class="homecard daybuild" data-act="go:daybuild" data-hl="menu-daily">${img(Assets.iconDailyBuild, "")}<b>Daily Build</b></button>` : ""}
        <button class="homecard shop" data-act="go:shop">${img(Assets.iconShop, "")}<b>Shop</b></button>
        <button class="homecard house" data-act="go:house">${img(Assets.iconMap, "")}<b>Map</b></button>
      </div>
    </div>
  </div>`;
}

function intro(state, layout) {
  const step = state.introStep || 0;
  const dots = [0, 1, 2, 3, 4].map((i) => `<i class="${i === step ? "on" : ""}"></i>`).join("");
  let body = "";
  if (step === 0) body = `<div class="intro-art wave">${img(Assets.classic("ink"), "Ink")}</div><h1>This is Ink.</h1>`;
  else if (step === 1) body = `<div class="intro-art wag">${img(Assets.classic("muffin"), "Muffin")}</div><h1>And this is Muffin.</h1>`;
  else if (step === 2) body = `<div class="bungalow-art" aria-hidden="true"><div class="roof"></div><div class="house"><div class="win"></div><div class="door"></div></div><div class="path"></div></div><h1>And this is their new house...</h1>`;
  else if (step === 3) body = `<div class="mini-hold"><div class="scene">${sceneHtml(state, layout, false)}</div></div><h1>A clean shell, ready to build.</h1>`;
  else body = `<div class="intro-pair">${img(Assets.classic("ink"), "Ink")}${img(Assets.classic("muffin"), "Muffin")}</div><h1>Let's build it together!</h1>`;
  return `<div class="screen intro" data-act="intro-next">
    <div class="intro-bar">${iconBtn(Assets.iconHome, "Home", "go:home")}${iconBtn(Assets.iconCog, "Settings", "go:settings")}</div>
    ${body}
    <p class="small tap">Tap to continue</p>
    <div class="dots">${dots}</div>
  </div>`;
}

function room(state, layout) {
  const layered = SETTINGS.rooms.living.layered;
  const done = layered ? builtCount(state.stages) : progressCount(state);
  const total = SETTINGS.rooms.living.items.length * (layered ? 1 : 3);
  return `<div class="screen room">
    ${topBar("Living Room", currencies(state), levelPill(state))}
    <div class="progress-block">
      <div class="bar"><span style="width:${total ? (done / total) * 100 : 0}%"></span></div>
      <p class="small">${layered ? "Pieces Built" : "Room Built"}: ${done} of ${total}</p>
    </div>
    <div class="scene-fit" data-hl="room-space"><div class="scene-frame"><div class="scene">${sceneHtml(state, layout, true)}</div></div></div>
    <footer class="dock">
      <button class="plate cream dockbtn mapbtn" data-act="go:home" data-hl="main-menu" aria-label="Main Menu">${img(Assets.iconHome, "")}<span class="btn-label">Main Menu</span></button>
      <button class="plate green boardgo" data-act="go:board" data-hl="go-board"><span class="btn-label">Go To Board</span></button>
      ${layered ? `<span class="dockbtn dock-spacer" aria-hidden="true"></span>` : state.styleMode
        ? `<button class="plate cream dockbtn stylebtn" data-act="build-mode" data-hl="build-btn" aria-label="Build">${img(Assets.hammer, "")}<span class="btn-label">Build</span></button>`
        : `<button class="plate cream dockbtn stylebtn" data-act="style-mode" data-hl="style-btn" aria-label="Style">${img(Assets.iconStyle, "")}<span class="btn-label">Style</span></button>`}
    </footer>
  </div>`;
}

function snowHtml(on) {
  if (!on) return "";
  return `<div class="snow" aria-hidden="true">${Array.from({ length: 12 }, () => "<i></i>").join("")}</div>`;
}

function levelPill(state) {
  const need = SETTINGS.level.base + Math.max(0, (state.level || 1) - 1) * SETTINGS.level.step;
  const pct = Math.max(0, Math.min(100, ((state.xp || 0) / need) * 100));
  return `<span class="level-hold" data-hl="level-badge"><span class="level-badge">${img(Assets.level, "Level")}<b>${state.level || 1}</b></span><i class="xpbar" aria-hidden="true"><i style="width:${pct.toFixed(0)}%"></i></i></span>`;
}

function ordersFor(state, which) {
  if (which === "daily") return (state.daily && state.daily.orders) || [];
  if (which === "daybuild") return (state.daybuild && state.daybuild.orders) || [];
  return state.orders || [];
}

function orderStrip(state, which) {
  const orders = ordersFor(state, which);
  const count = Math.max(2, orders.length);
  const cards = Array.from({ length: count }, (_, index) => orderCard(state, index, which)).join("");
  const pages = Math.ceil(count / 2);
  const dots = pages > 1
    ? `<div class="odots" aria-hidden="true">${Array.from({ length: pages }, (_, index) => `<i class="${index === 0 ? "on" : ""}"></i>`).join("")}</div>`
    : "";
  return `<div class="strip-col ${pages > 1 ? "paged" : ""}"><div class="ostrip" data-pages="${pages}">${cards}</div>${dots}</div>`;
}

function topRow(state, which) {
  return `<div class="petstrip toprow">
      ${spotAvatar(state, 0)}
      ${orderStrip(state, which)}
      ${spotAvatar(state, 1)}
    </div>`;
}

function dockBox(icon, label, attrs) {
  return `<button class="dockbox" ${attrs}>${img(icon, "", 'class="dock-ic"')}<b>${label}</b></button>`;
}

function storageBox(state) {
  const slots = state.storage.map((cell, i) => `<div class="slot" data-drop="store:${i}" ${cell ? `data-drag="store:${i}"` : ""}>${cell ? img(Assets.chain(cell.chain, cell.tier), chainName(cell.chain, cell.tier)) : ""}</div>`).join("");
  return `<button class="dockbox storebox" data-drop="storage" data-act="storage-open" data-hl="storage" aria-label="Storage"><div class="slots">${slots}</div><b>Storage</b></button>`;
}

function boardDock(state, which) {
  const middle = which === "daybuild"
    ? dockBox(Assets.giftClosed, "Rewards", 'data-act="open-day-rewards" data-hl="day-rewards"')
    : which === "daily"
      ? dockBox(Assets.giftClosed, "Rewards", 'data-act="open-rewards" data-hl="rewards"')
      : dockBox(Assets.iconMap, "Map", 'data-act="go:house"');
  return `<div class="boarddock">
      <div class="dock-row two">
        <div class="dockbox recyclebox" data-drop="recycle" data-hl="recycle" aria-label="Recycle">${img(Assets.recycleBin, "", 'class="dock-ic"')}<b>Recycle</b></div>
        ${storageBox(state)}
      </div>
      <div class="dock-row three">
        ${dockBox(Assets.roomHouse, "Room", 'data-act="go:room" data-hl="back-room"')}
        ${middle}
        ${dockBox(Assets.recipeBook, "Recipes", 'data-act="chain"')}
      </div>
    </div>`;
}

function currencies(state, extra = "") {
  return `${pawPill(state, extra)}${pill(Assets.coin, `<span data-bind="coins">${fmt(state.coins)}</span>`)}`;
}

function board(state) {
  return `<div class="screen board">
    ${topBar("", currencies(state, 'data-hl="paw-pill"'), levelPill(state))}
    ${topRow(state, "main")}
    <div class="boardwrap">${snowHtml(false)}<div class="grid">${gridHtml(state, "main")}</div></div>
    ${boardDock(state, "main")}
  </div>`;
}

function basketBtn(id, name, open) {
  if (!open) {
    return `<button class="basket shut" data-act="basket:${id}" data-hl="basket-${id}">${img(Assets.basket(id), name)}<b>${name}</b><span class="small">Locked</span></button>`;
  }
  return `<button class="basket" data-act="basket:${id}" data-hl="basket-${id}">${img(Assets.basket(id), name)}<b>${name}</b><span class="cost">${img(Assets.paw, "")}<span class="num">-1</span></span></button>`;
}

function boostBtn(state, id, name, sub) {
  const count = state.boosts[id] || 0;
  return `<button class="boost" data-act="use:${id}" data-hl="boost-${id}"><i class="count ${count ? "on" : "zero"}">${count}</i>${img(Assets.boost(id), name)}<b>${name}</b><span class="small">${sub}</span></button>`;
}

function shop(state) {
  const tabs = SETTINGS.shopTabs.map((tab) => {
    const live = tab.live || (SETTINGS.cosmeticsEnabled && tab.group);
    return `<button class="tab ${state.shopTab === tab.id ? "on" : ""} ${live ? "" : "shut"}" data-act="tab:${tab.id}" data-hl="tab-${tab.id}">${live ? "" : LOCK}<span>${tab.name}</span></button>`;
  }).join("");
  return `<div class="screen paper">
    ${topBar("Shop", pill(Assets.coin, `<span data-bind="coins">${fmt(state.coins)}</span>`), levelPill(state))}
    <div class="tabs">${tabs}</div>
    <div class="scroll shop-body">${shopPanel(state)}</div>
  </div>`;
}

function shopPanel(state) {
  const tab = state.shopTab;
  if (tab === "owned") {
    const boosts = "";
    const extras = (state.owned || []).map((id) => `<div class="own-row"><span>${cosmeticName(id)}</span></div>`).join("");
    return boosts || extras ? `${boosts}${extras}` : `<p class="empty">Things you pick up will wait here.</p>`;
  }
  if (tab === "furniture") return furniturePanel(state);
  if (tab === "walls") return wallsPanel(state);
  if (tab === "boosts" || !tab) return furniturePanel(state);
  if (SETTINGS.boostsEnabled && tab === "boosts-old") {
    return `<div class="shop-grid">
      ${shopCard("pawpack", "Paw Pack", `+${SETTINGS.shop.pawPack.paws} paws`, SETTINGS.shop.pawPack.coins, state.pawPackBought >= SETTINGS.shop.pawPack.perDay ? "Once a day" : "Any time")}
      ${shopCard("split", "Split", "One piece becomes two", SETTINGS.shop.split.coins, "")}
      ${shopCard("wild", "Wild Item", "Merges with anything up to tier 8", SETTINGS.shop.wild.coins, "")}
    </div>`;
  }
  const meta = SETTINGS.shopTabs.find((row) => row.id === tab);
  if (meta && SETTINGS.cosmeticsEnabled && meta.group) {
    const list = SETTINGS.cosmetics[meta.group] || [];
    return `<div class="shop-grid">${list.map((row) => `<div class="shopcard"><b>${row.name}</b><button class="plate green sm" data-act="cosmetic:${row.id}"><span class="btn-label">${fmt(row.coins)}</span></button></div>`).join("")}</div>`;
  }
  return `<p class="empty">Coming Soon.</p>`;
}

function cosmeticName(id) {
  for (const group of Object.values(SETTINGS.cosmetics)) {
    const found = group.find((row) => row.id === id);
    if (found) return found.name;
  }
  return id;
}

function furniturePanel(state) {
  const piecesOn = state.furnTab === "pieces";
  const tabs = `<div class="subtabs">
    <button class="${piecesOn ? "on" : ""}" data-act="furn:pieces">Pieces</button>
    <button class="${piecesOn ? "" : "on"}" data-act="furn:decor">Decor</button>
  </div>`;
  if (piecesOn) {
    const rows = SETTINGS.rooms.living.items.filter((item) => item.id !== "wall").map((item) => (
      `<div class="own-row"><b>${item.name}</b><span class="small">Build this in a room</span></div>`
    )).join("");
    return `${tabs}<p class="small">Owning a piece does not skip the build. Each room still starts from a pile.</p>${rows}`;
  }
  const cards = SETTINGS.rooms.living.items.filter((item) => item.id !== "wall").map((item) => {
    const thumbs = SETTINGS.styles.map((style) => styleShopCard(state, item, style.id, style.name)).join("");
    const rewardCards = (state.rewards || []).filter((id) => slotFits(item, rewardById(id))).map((id) => {
      const reward = rewardById(id);
      return `<button class="shopcard" data-act="item:${id}">${artImg(reward.icon, reward.name)}<b>${reward.name}</b><span class="small">Reward</span></button>`;
    }).join("");
    return `<h3>${item.name}</h3><div class="shop-grid">${thumbs}${rewardCards}</div>`;
  }).join("");
  return `${tabs}${cards}`;
}

function styleShopCard(state, item, key, label) {
  const have = (state.ownedStyles[item.id] || []).includes(key);
  const art = artImg(stylePath(item, key), label);
  if (have) return `<div class="shopcard">${art}<b>${label}</b><span class="small">Owned</span></div>`;
  return `<div class="shopcard">${art}<b>${label}</b>
    <span class="small">${img(Assets.coin, "")} ${fmt(stylePrice(key))}</span>
    <button class="plate green sm" data-act="buy-style:${item.id}:${key}"><span class="btn-label">Buy</span></button>
  </div>`;
}

function wallsPanel(state) {
  const item = SETTINGS.rooms.living.items.find((row) => row.id === "wall");
  return SETTINGS.wallKinds.map((kind) => {
    const cards = SETTINGS.styles.map((style) => {
      const key = `${kind.id}:${style.id}`;
      return styleShopCard(state, item, key, style.name);
    }).join("");
    return `<h3>${kind.name}</h3><div class="shop-grid">${cards}</div>`;
  }).join("");
}

function shopCard(id, name, sub, price, note) {
  return `<div class="shopcard" data-hl="boost-${id}">
    ${img(Assets.boost(id), name)}
    <b>${name}</b>
    <span class="small">${sub}</span>
    ${note ? `<span class="small mute">${note}</span>` : ""}
    <button class="plate green sm" data-act="ask-buy:${id}"><span class="btn-label">${fmt(price)}</span></button>
  </div>`;
}

function daily(state) {
  return `<div class="screen board weekly">
    ${topBar("", currencies(state), levelPill(state))}
    ${topRow(state, "daily")}
    <div class="boardwrap">${snowHtml(true)}<div class="grid">${gridHtml(state, "daily")}</div></div>
    <div class="baskets">
      <button class="basket" data-act="basket:xmas">${img(Assets.basket("daily"), "Christmas Basket")}<b>Christmas<br>Basket</b><span class="cost">${img(Assets.paw, "")}<span class="num">-1</span></span></button>
      <button class="basket" data-act="basket:ginger">${img(Assets.basket("ginger"), "Cookie Tin")}<b>Cookie Tin</b><span class="cost">${img(Assets.paw, "")}<span class="num">-1</span></span></button>
      <button class="basket" data-act="basket:snow">${img(Assets.basket("snow"), "Snow Bucket")}<b>Snow<br>Bucket</b><span class="cost">${img(Assets.paw, "")}<span class="num">-1</span></span></button>
    </div>
    ${boardDock(state, "daily")}
  </div>`;
}

function daybuild(state) {
  return `<div class="screen board weekly">
    ${topBar("", currencies(state), levelPill(state))}
    ${topRow(state, "daybuild")}
    <div class="boardwrap">${snowHtml(true)}<div class="grid">${gridHtml(state, "daybuild")}</div></div>
    ${boardDock(state, "daybuild")}
  </div>`;
}

function rewardCard(reward, extra = "") {
  if (!reward) return "";
  if (reward.kind === "paws") {
    return `<div class="rewards-row"><div>${img(Assets.pawBag, "Paws")}<b>${fmt(reward.paws || 0)} Paws</b></div></div>${extra}`;
  }
  if (reward.kind === "boost") {
    const bits = (reward.boosts || []).map((id) => {
      const name = { pawpack: "Paw Pack", split: "Split", wild: "Any Piece" }[id] || id;
      return `<div>${img(Assets.boost(id), name)}<b>${name}</b></div>`;
    }).join("");
    return `<div class="rewards-row">${bits}</div>${extra}`;
  }
  const item = rewardById(reward.id || reward);
  if (!item) return "";
  const labels = fitLabels(item.fits);
  return `<button class="prize" data-act="item:${item.id}" aria-label="${item.name}">${img(item.icon, item.name)}<b>${item.name}</b><span class="small">Fits Following Slots: ${labels.join(", ")}</span></button>`;
}

function rewardsBody(state) {
  const done = Math.min(SETTINGS.daily.streakDays, (state.daily.doneDays || []).length);
  const goal = SETTINGS.daily.streakDays;
  const reward = rewardById(SETTINGS.daily.reward);
  const labels = fitLabels(reward.fits);
  const animate = state.modal && state.modal.animate;
  const points = Array.from({ length: goal }, (_, index) => {
    const on = index < done ? " on" : "";
    const fresh = animate && index === done - 1 ? " fresh" : "";
    return `<i class="point${on}${fresh}"></i>`;
  }).join("");
  return `<div class="card rewards" data-act="stop">
    <h2>Rewards</h2>
    <div class="meter" aria-label="${done} of ${goal} days">
      <div class="meter-track"><span style="width:${(done / goal) * 100}%"></span></div>
      <div class="meter-points">${points}</div>
      <p class="meter-count">${done} of ${goal}</p>
    </div>
    <p class="week-timer" data-hl="week-timer">${img(Assets.iconClock, "")}<span>Weekly Timer ${weekCountdown()}</span></p>
    <button class="prize" data-act="item:${reward.id}" aria-label="${reward.name}">
      ${img(reward.icon, reward.name)}
      <b>${reward.name}</b>
      <span class="small">Fits Following Slots: ${labels.join(", ")}</span>
    </button>
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button>
  </div>`;
}

function pickRows() {
  return SETTINGS.pickList.map((row) => {
    if (row.kind === "boost") return { id: row.id, name: row.name, icon: Assets.boost(row.id), kind: "boost" };
    if (row.kind === "board") {
      const skin = (SETTINGS.backdrops || []).find((item) => item.id === row.id);
      return skin ? { id: skin.id, name: skin.name, icon: skin.art, kind: "board" } : null;
    }
    const prize = rewardById(row.id);
    if (!prize) return null;
    return { id: prize.id, name: prize.name, icon: prize.icon, kind: "item" };
  }).filter(Boolean);
}

function pickGrid(state, mode) {
  const tiles = pickRows().map((row) => {
    const owned = row.kind === "board"
      ? (state.ownedBoards || []).includes(row.id)
      : row.kind === "item" && (state.rewards || []).includes(row.id);
    const ownedWord = owned ? `<span class="owned-word">Owned</span>` : "";
    let control = "";
    if (mode === "pick") {
      control = owned
        ? `<button class="plate cream sm" disabled><span class="btn-label">Owned</span></button>`
        : `<button class="plate green sm" data-act="pick-ask:${row.id}"><span class="btn-label">Pick</span></button>`;
    }
    const kind = mode === "browse" ? " browse" : "";
    return `<div class="pick-tile${kind}">${img(row.icon, row.name)}<b>${row.name}</b>${mode === "browse" ? ownedWord : ""}${control}</div>`;
  }).join("");
  return `<div class="pick-grid${mode === "browse" ? " browse" : ""}">${tiles}</div>`;
}

function pickPanel(state, mode) {
  const title = mode === "pick" ? "Pick Your Reward" : "Rewards";
  const close = mode === "pick" ? "dismiss" : "dismiss";
  const timer = mode === "browse" ? `<p class="week-timer" data-hl="day-timer">${img(Assets.iconClock, "")}<span>New orders in ${countdownText()}</span></p>` : "";
  return `<div class="pick-panel" data-act="stop">
    <div class="pick-bar"><h2>${title}</h2><button class="pick-x" data-act="${close}">Close</button></div>
    ${timer}
    ${pickGrid(state, mode)}
  </div>`;
}

function dayRewardBody(state) {
  return `<div class="scrim pick-scrim" data-act="dismiss">${pickPanel(state, "browse")}</div>`;
}

function pickRewardBody(state) {
  return `<div class="scrim pick-scrim" data-act="stop">${pickPanel(state, "pick")}</div>`;
}

function pickConfirmBody(state) {
  const title = (state.modal && state.modal.title) || "Take this reward?";
  return `<div class="card" data-act="stop">
    <h2>${title}</h2>
    <button class="plate green lg" data-act="pick-yes"><span class="btn-label">Yes</span></button>
    <button class="plate cream lg" data-act="pick-back"><span class="btn-label">No</span></button>
  </div>`;
}

function tightArt(src, alt, longPx) {
  const key = String(src).split("/").pop().replace(/\.(webp|png)$/, "");
  const b = ICON_BOUNDS[key];
  if (!b) return img(src, alt);
  const long = Math.max(b.w, b.h) || 1;
  const w = Math.round(longPx * b.w / long);
  const h = Math.round(longPx * b.h / long);
  const iw = (b.cw / b.w) * 100;
  const ih = (b.ch / b.h) * 100;
  const left = (-b.x / b.w) * 100;
  const top = (-b.y / b.h) * 100;
  return `<span class="tight-art" style="width:${w}px;height:${h}px"><img src="${src}" alt="${alt}" draggable="false" style="width:${iw.toFixed(2)}%;height:${ih.toFixed(2)}%;left:${left.toFixed(2)}%;top:${top.toFixed(2)}%"></span>`;
}

function todayBody(state) {
  const prize = rewardById(previewRewardId());
  const art = prize ? tightArt(prize.icon, prize.name, 168) : "";
  const name = prize ? prize.name : "";
  return `<div class="card rewards today" data-act="stop">
    <h2>Daily Rewards Available</h2>
    <div class="today-piece">${art}</div>
    <b class="today-name">${name}</b>
    <button class="plate green lg" data-act="go:daybuild"><span class="btn-label">Daily Build</span></button>
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button>
  </div>`;
}

function levelBody(state) {
  const modal = state.modal || {};
  return `<div class="card rewards" data-act="stop">
    <div class="level-pop">${img(Assets.level, "Level")}<b>${modal.level || state.level}</b></div>
    <h2>Level ${modal.level || state.level}</h2>
    <p>${modal.text || "Lovely work."}</p>
    <button class="plate green lg" data-act="dismiss"><span class="btn-label">Lovely</span></button>
  </div>`;
}

function boardsBody(state) {
  const cards = (SETTINGS.backdrops || []).map((row) => {
    const owned = (state.ownedBoards || []).includes(row.id);
    const on = state.boardSkin === row.id;
    const btn = on
      ? `<span class="plate cream sm in-use"><span class="btn-label">In Use</span></span>`
      : owned
        ? `<button class="plate green sm" data-act="use-board:${row.id}"><span class="btn-label">Use</span></button>`
        : `<button class="plate green sm" data-act="buy-board:${row.id}"><span class="btn-label">${fmt(row.coins)}</span></button>`;
    return `<div class="style-card${on ? " current" : ""}">
      <div class="style-art board-swatch" style="background-image:url('${row.art}')"></div>
      <span class="style-name">${row.name}</span>${btn}
    </div>`;
  }).join("");
  return `<div class="card picker stylesheet" data-act="stop">
    <h2>Board Theme</h2>
    <div class="style-grid">${cards}</div>
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button>
  </div>`;
}

function pawJarBody() {
  return `<div class="card" data-act="stop">
    <h2>Paw Jar</h2>
    <p>You've used quite a few Paws. Let's top them up!</p>
    <button class="plate green lg" data-act="pawjar-go"><span class="btn-label">Let's Go</span></button>
  </div>`;
}

function needBody(state) {
  const modal = state.modal;
  const item = SETTINGS.rooms.living.items.find((row) => row.id === modal.itemId);
  const chips = costChips(state, modal.cost || {}, item);
  return `<div class="card" data-act="stop">
    <h2>${shortTitle(chips)}</h2>
    ${chipsHtml(chips)}
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button>
  </div>`;
}

function starterBody() {
  return `<div class="card starter" data-act="stop">
    <h2>Here's a Free Gift to get you started!</h2>
    <div class="gift-row">
      <div>${img(Assets.boost("split"), "Split")}<b>Split</b></div>
      <div>${img(Assets.boost("wild"), "Any Piece")}<b>Any Piece</b></div>
      <div>${img(Assets.boost("pawpack"), "Paw Pack")}<b>Paw Pack</b></div>
    </div>
    <button class="plate green lg" data-act="dismiss"><span class="btn-label">Thanks</span></button>
  </div>`;
}

function itemBody(modal) {
  const reward = rewardById(modal.id);
  if (!reward) return "";
  const labels = fitLabels(reward.fits);
  return `<div class="card item-card" data-act="stop">
    ${img(reward.icon, reward.name)}
    <h2>${reward.name}</h2>
    <p>${reward.blurb}</p>
    <p class="fits"><b>Fits Following Slots:</b> ${labels.join(", ")}</p>
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button>
  </div>`;
}

const ROOM_ORDER = ["living", "kitchen", "bedroom", "bathroom", "garden"];

function roomUnlocked(state, id) {
  if (id === "living") return true;
  const index = ROOM_ORDER.indexOf(id);
  const prev = ROOM_ORDER[index - 1];
  if (prev === "living") return !!state.finished;
  return (state.revealedRooms || []).includes(prev) && !!state.finished && prev === "living";
}

function house(state, mapRooms) {
  const rooms = mapRooms && mapRooms.rooms ? mapRooms.rooms : {};
  const mists = [];
  const labels = [];
  for (const id of ROOM_ORDER) {
    const spec = rooms[id] || {};
    const rect = spec.rect || { x: 10, y: 10, w: 30, h: 20 };
    const badge = spec.badge || { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
    const meta = SETTINGS.house.find((row) => row.id === id) || { name: id };
    const open = roomUnlocked(state, id);
    if (!open && id !== "living") {
      mists.push(`<img class="map-mist" data-room="${id}" src="map/mist_${id}.webp" alt="">`);
    }
    labels.push(`<b class="map-name" style="left:${badge.x}%;top:${badge.y}%;width:${rect.w}%">${meta.name}</b>`);
    labels.push(open
      ? `<button class="map-hammer" data-act="${id === "living" ? "go:room" : `room-wait:${meta.name}`}" data-room="${id}" aria-label="${meta.name}" style="left:${badge.x}%;top:${badge.y}%">${img(Assets.roomHouse, "")}</button>`
      : `<button class="map-lock" data-act="soon:${meta.name}" data-room="${id}" aria-label="${meta.name} locked" style="left:${badge.x}%;top:${badge.y}%">${LOCK}</button>`);
  }
  return `<div class="screen map-screen">
    ${topBar("Map", "", levelPill(state))}
    <div class="map-hold"><div class="map-stage">
      <img class="map-base" src="map/map_base.webp" alt="">
      ${mists.join("")}
      <img class="map-fog" src="map/fog_edge.webp" alt="">
      ${labels.join("")}
    </div></div>
  </div>`;
}

function settings(state) {
  const muted = !state.sound && !state.music;
  return `<div class="screen paper">
    ${topBar("Settings", "", levelPill(state))}
    <div class="pad settings">
      <button class="setting" data-act="toggle:sound"><span>Sound</span><b>${state.sound ? "On" : "Off"}</b></button>
      <button class="setting" data-act="toggle:music"><span>Music</span><b>${state.music ? "On" : "Off"}</b></button>
      <button class="setting" data-act="mute"><span>Mute</span><b>${muted ? "On" : "Off"}</b></button>
      <button class="plate cream lg" data-act="go:home"><span class="btn-label">Main Menu</span></button>
      <p class="small">This is a test save on this device. You can clear it whenever you like.</p>
      <button class="plate cream lg" data-act="ask-reset"><span class="btn-label">Start Again</span></button>
    </div>
  </div>`;
}

export function render(state, layout, toasts = [], mapRooms = null) {
  let screen = "";
  if (state.screen === "room") screen = room(state, layout);
  else if (state.screen === "board") screen = board(state);
  else if (state.screen === "intro") screen = intro(state, layout);
  else if (state.screen === "home") screen = home(state);
  else if (state.screen === "shop") screen = shop(state);
  else if (state.screen === "daily") screen = daily(state);
  else if (state.screen === "daybuild") screen = daybuild(state);
  else if (state.screen === "house") screen = house(state, mapRooms);
  else if (state.screen === "settings") screen = settings(state);
  else screen = home(state);
  return `${screen}${modalHtml(state)}${tutorHtml(state)}${toastHtml(toasts)}`;
}

export function applyRecolour(root) {
  root.querySelectorAll("[data-style]").forEach((node) => {
    const style = node.dataset.style;
    const src = node.dataset.src;
    if (!style || style === "classic" || !src) return;
    paintStyle(src, style).then((url) => {
      if (node.isConnected) node.src = url;
    });
  });
}

const styleCache = new Map();

function paintStyle(src, style) {
  const key = `${src}|${style}`;
  if (styleCache.has(key)) return styleCache.get(key);
  const pending = new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = data.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 12) continue;
        const hsl = rgbToHsl(d[i], d[i + 1], d[i + 2]);
        if (style === "floral") {
          hsl[0] = moveHue(hsl[0], 332, 0.62);
          hsl[1] = Math.min(1, hsl[1] * 1.12);
          hsl[2] = Math.min(0.72, hsl[2] * 1.04);
        } else {
          hsl[0] = moveHue(hsl[0], 198, 0.7);
          const y = Math.floor(i / 4 / canvas.width);
          if (Math.floor(y / Math.max(4, canvas.height / 14)) % 2 === 0) hsl[2] *= 0.78;
        }
        const rgb = hslToRgb(hsl[0], hsl[1], hsl[2]);
        d[i] = rgb[0];
        d[i + 1] = rgb[1];
        d[i + 2] = rgb[2];
      }
      ctx.putImageData(data, 0, 0);
      resolve(canvas.toDataURL("image/webp"));
    };
    image.onerror = () => resolve(src);
    image.src = src;
  });
  styleCache.set(key, pending);
  return pending;
}

function moveHue(from, to, amount) {
  let d = ((to - from + 540) % 360) - 180;
  return (from + d * amount + 360) % 360;
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const delta = max - min;
  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / delta + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  return [h * 60, s, l];
}

function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hk = h / 360;
  const ch = (t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return [Math.round(ch(hk + 1 / 3) * 255), Math.round(ch(hk) * 255), Math.round(ch(hk - 1 / 3) * 255)];
}
