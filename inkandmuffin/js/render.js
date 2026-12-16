import { Assets, artAttrs, stylePath } from "./assets.js";
import { ICON_BOUNDS } from "./icon-bounds.js";
import {
  SETTINGS, builtCount, chainName, chainSources, fmt, itemNeeds, chainArt, chainOpen, genName, genTier, genKnown, itemById, openableOf, roomById, ROOM_IDS } from "./settings.js";
import {
  PHOTO_COUNT_MS, PHOTO_MS, currentZone, discKind, jarIndex, lockText, paintOpen, piecesLeftLine, unlocked, waitText,
  zonePiecesLeft, zoneStarCount, starsShownFor,
} from "./state.js";

export { PHOTO_COUNT_MS, PHOTO_MS };

const TICK = `<i class="tick" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></i>`;
const LOCK = `<svg class="locksvg" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;

function img(src, alt = "", attrs = "") {
  return `<img src="${src}" alt="${alt}" draggable="false" ${attrs}>`;
}

function artImg(path, alt = "", className = "") {
  const cls = className ? ` class="${className}"` : "";
  return `<img ${artAttrs(path)} alt="${alt}" draggable="false"${cls}>`;
}

// Currency figures sit in fixed-width cells so they stay put as they change.
export function figures(text) {
  return String(text).replace(/./g, (ch) => (ch === "," ? '<i class="c">,</i>' : '<i class="d">' + ch + '</i>'));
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
  return `<span class="pill paw" ${extra}>${img(Assets.paw, "")}<span class="num"><span data-bind="paws">${figures(fmt(state.paws))}</span></span></span>`;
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

// Board pieces: the visible part of the art fills 84% of the tile at Tier 1, rising to 92% at Tier 6 and up.
// Generators fill 86%. The art is trimmed to its visible bounds, so a piece never crosses its tile edge.
function tierFill(tier) {
  const t = Math.max(1, Math.min(6, tier || 1));
  return Number((0.84 + (t - 1) * 0.016).toFixed(3));
}
const GEN_FILL = 0.86;
const DUST_FILL = 0.96;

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

// Room layers. Each built piece is one painted cut-out, stacked over the room's backdrop, in the room's own draw order.
// Boxes are in art pixels (630 x 1024), which is the scene (390 x 634) at 1.615x.
const ROOM_SCALE = 390 / 630;

function roomLayer(room, name, z) {
  const box = room.layers[name];
  if (!box) return "";
  const [x, y, w, h] = box.map((n) => (n * ROOM_SCALE).toFixed(1));
  return `<img class="lr-layer" data-piece="${name}" src="img/room/${room.folder}/${name}.webp" alt="" draggable="false" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;z-index:${z}">`;
}

// without: a piece drawn as not built yet, for the room as it was before the photo flash.
function layeredScene(state, interactive, without = "", cls = "") {
  const room = roomById(state.roomId);
  const built = (id) => id !== without && (state.stages[id] ?? 0) >= 3;
  const pick = (group) => (group.find(([needs]) => needs.every(built)) || [])[1];
  const back = pick(room.scene.backs) || room.scene.backs[room.scene.backs.length - 1][1];
  const parts = [`<img class="lr-layer lr-back" src="img/room/${room.folder}/${back}.webp" alt="" draggable="false" style="left:0;top:0;width:390px;height:634px;z-index:1">`];
  room.scene.layers.forEach((group, index) => {
    const art = pick(group);
    if (art) parts.push(roomLayer(room, art, index + 2));
  });
  const discs = interactive ? room.items.map((item) => {
    const kind = discKind(state, item.id);
    if (kind === "none" || kind === "style") return "";
    const at = item.disc || { x: 195, y: 317 };
    const lock = kind === "locked" ? `<i class="disc-lock" aria-hidden="true">${LOCK}</i>` : "";
    return `<button class="disc ${kind}" style="left:${at.x}px;top:${at.y}px" data-act="open:${item.id}" aria-label="${item.name}${kind === "locked" ? " Locked" : ""}">${artImg(Assets.hammer, "")}${lock}</button>`;
  }).join("") : "";
  return `<div class="scene-root${cls}">${parts.join("")}${discs}</div>`;
}

function sceneHtml(state, interactive) {
  // During the photo, the room as it was sits on top until the flash, then the new piece is there.
  // The new piece's layer stays hidden until the flash covers the screen, even while the old room is still loading.
  if (state.photo) return layeredScene(state, interactive, "", " photo-after") + layeredScene(state, interactive, state.photo.id, " photo-before");
  return layeredScene(state, interactive);
}

// The Polaroid after a build runs on one timeline (see state.js), so a redraw picks up where it was.

function photoCaption(item) {
  if (!item) return "";
  return item.caption || `The ${item.name}`;
}

// Flash opacity on the photo clock: full from 1.5s, held until the slide-off at 5.27s, easing out to 0 at 6.2s.
function flashAt(ms) {
  if (ms < 1500) return 0;
  if (ms < 5270) return 1;
  const x = Math.min(1, (ms - 5270) / 930);
  return Math.pow(1 - x, 1.6);
}

let photoSkipFlash = null;

function photoVars(state) {
  const photo = state.photo;
  if (!photo) return "";
  const t = Math.max(0, Math.min(PHOTO_MS, Date.now() - photo.at));
  photoSkipFlash = photo.skipAt ? flashAt(photo.skipFrom || 0) : null;
  return ` photo-on" style="--d:-${t}ms;--tilt:${photo.tilt}deg`;
}

function photoHtml(state) {
  const photo = state.photo;
  if (!photo) return "";
  const item = roomPiece(photo.id);
  const caption = photoCaption(item);
  const size = Math.min(46, Math.floor(270 / Math.max(1, caption.length * 0.45)));
  return `<div class="photo-fx" data-act="photo-skip" aria-label="${caption}">
    <i class="photo-dim"></i>
    <div class="photo-card">
      <div class="photo-win"><div class="photo-scene">${layeredScene(state, false)}</div></div>
      ${img(Assets.polaroid, "", 'class="photo-frame"')}
      <span class="photo-cap" style="font-size:${size}px">${caption}</span>
    </div>
    <i class="photo-flash${photoSkipFlash != null ? " flash-skip" : ""}"${photoSkipFlash != null ? ` style="--fo:${photoSkipFlash.toFixed(3)}"` : ""}></i>
  </div>`;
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
  const orders = state.orders;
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
  // A generator tier is known from its own record, not from the chain's highest ordinary tier.
  const gen = SETTINGS.chains[chain] && SETTINGS.chains[chain].gen;
  if (gen && tier >= gen) return genKnown(state, chain, tier - gen + 1);
  return tier <= (state.discovered[chain] || 0);
}

function askIcon(state, ask, longest = 0.7) {
  const src = Assets.chain(ask.chain, ask.tier);
  const name = chainName(ask.chain, ask.tier);
  // Items the player has not found yet show as their dark silhouette with a plain question mark, as in the Recipe Book.
  if (!ask.got && !known(state, ask.chain, ask.tier)) {
    const shape = chainArt(ask.chain, ask.tier) ? boundsIcon(src, "", longest) : "";
    return `<span class="unknown" aria-label="Not Found Yet">${shape}<i aria-hidden="true">?</i></span>`;
  }
  return boundsIcon(src, name, longest);
}

function payBits(order, which = "main") {
  const bits = [];
  if (which === "main") bits.push(`<span class="pay xp">${img(Assets.xp, "XP")}<span class="num">${fmt(SETTINGS.level.order)}</span></span>`);
  if (order.paws) bits.push(`<span class="pay paws">${img(Assets.paw, "Paws")}<span class="num">${fmt(order.paws)}</span></span>`);
  if (order.coins) bits.push(`<span class="pay">${img(Assets.coin, "Coins")}<span class="num">${fmt(order.coins)}</span></span>`);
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
  const asks = order.items.map((ask) => `<span class="ask ${ask.got ? "got" : ""}">${askIcon(state, ask, longest)}${ask.got ? TICK : ""}</span>`).join("");
  const left = order.until ? Math.max(0, Math.ceil((order.until - Date.now()) / 1000)) : 0;
  const clock = order.until ? `<span class="order-timer${left < 60 ? " soon" : ""}" data-until="${order.until}">${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}</span>` : "";
  const spark = order.basketUp ? " spark" : "";
  // Five or more asks: one row up to six, then more rows of up to six. Each icon is sized to fit the space.
  const count = order.items.length;
  const rows = Math.max(1, Math.ceil(count / 6));
  const many = count >= 5 ? ` asks-many" style="--per:${Math.ceil(count / rows)};--rows:${rows}` : "";
  return `<button class="order asks-${count}${spark}${many}" data-drop="order:${index}" data-act="${act}" data-slot="${index}" aria-label="Order for the ${name}">
    <span class="name-row"><span class="piece-name">${name}</span></span>${clock}
    <span class="asks">${asks}</span>
    <span class="pays">${payBits(order, which)}</span>
  </button>`;
}

// Each order card is titled with the room piece it is working towards.
function pieceName(state, order, index, which) {
  if (which === "main") {
    const own = order.piece && itemById(order.piece);
    if (own) return own.name;
    const open = (roomById(state.roomId).items || []).filter((item) => !item.hidden && (state.stages[item.id] ?? -1) < 3 && unlocked(state, item.id));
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
  const key = wild ? "boost_wild" : chainArt(cell.chain, cell.tier);
  const label = wild ? "Wild Item" : chainName(cell.chain, cell.tier);
  return `<div class="cell" data-drop="cell:${index}" data-drag="cell:${index}">
    ${fittedIcon(src, label, key)}
  </div>`;
}

// Gift boxes: the large box fills more of its square than the small one, so the two read apart at a glance.
function giftLongest(tier) {
  return tier >= 2 ? 0.92 : 0.7;
}

// Storage slots show the right art for every kind of piece, gift boxes and generators included.
function storeArt(cell) {
  if (cell.kind === "gift") return { src: Assets.giftAt(cell.tier || 1), name: cell.tier >= 2 ? "Large Gift Box" : "Gift Box" };
  if (cell.kind === "basket") return { src: Assets.basket(cell.chain, cell.level || 1), name: genName(cell.chain, cell.level || 1) };
  if (cell.chain === "wild") return { src: Assets.boost("wild"), name: "Wild Item" };
  return { src: Assets.chain(cell.chain, cell.tier), name: chainName(cell.chain, cell.tier) };
}

function cellFace(cell, index, which) {
  if (cell.kind === "basket") {
    const name = genName(cell.chain, cell.level || 1);
    // The generator art is sized from its visible bounds too. It stays a direct child so the bob and squash animations keep working.
    const tier = genTier(cell.chain, cell.level || 1);
    const key = (tier && chainArt(cell.chain, tier)) || `basket_${cell.chain}`;
    const fit = iconFit(key, GEN_FILL);
    const size = `style="width:${(fit.fit * 100).toFixed(2)}%;height:${(fit.fit * 100).toFixed(2)}%;left:${fit.x}%;top:${fit.y}%"`;
    return `<div class="cell basket-cell" data-drop="cell:${index}" data-drag="cell:${index}" data-act="cell-tap:${index}">
      ${img(Assets.basket(cell.chain, cell.level || 1), name, size)}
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
    const tier = cell.tier >= 2 ? 2 : 1;
    const key = tier === 2 ? "gift_large" : "gift_small";
    const label = tier === 2 ? "Large Gift Box" : "Gift Box";
    return `<div class="cell" data-drop="cell:${index}" data-drag="cell:${index}" data-act="cell-tap:${index}">${fittedIcon(Assets.giftAt(tier), label, key, giftLongest(tier))}</div>`;
  }
  if (cell.kind === "bubble") {
    return `<div class="cell bubbled" data-drop="cell:${index}" data-act="cell-tap:${index}">${fittedIcon(Assets.chain(cell.chain, cell.tier), chainName(cell.chain, cell.tier), chainArt(cell.chain, cell.tier), tierFill(cell.tier))}</div>`;
  }
  return "";
}

// A tapped Toolbox, Sewing Tin or present waits with a soft gold outline and a Tap To Open tag.
function pickClass(state, index) {
  return state.openPick === index ? " open-pick" : "";
}
function pickTag(state, index) {
  return state.openPick === index ? `<span class="open-tag">Tap To Open</span>` : "";
}

// While the recycle question is open, the item being asked about is hidden from its spot.
function onBin(state, area, index) {
  const modal = state.modal;
  return modal && modal.type === "recycle" && modal.from.area === area && modal.from.index === index ? " binning" : "";
}

function gridHtml(state) {
  const which = "main";
  const cols = SETTINGS.board.cols;
  const rows = SETTINGS.board.rows;
  const cells = state.board;
  const boxes = state.boxes || [];
  let html = "";
  for (let i = 0; i < cols * rows; i++) {
    if (boxes.includes(i)) {
      html += `<div class="cell box">${img(Assets.iconLockBox, "Moving Box")}</div>`;
      continue;
    }
    const cell = cells[i];
    if (!cell) {
      html += `<div class="cell" data-drop="cell:${i}"></div>`;
      continue;
    }
    if (cell.kind) {
      const face = cellFace(cell, i, which).replace('class="cell', `class="cell${onBin(state, "cell", i)}${pickClass(state, i)}`);
      html += state.openPick === i ? face.replace(/<\/div>$/, `${pickTag(state, i)}</div>`) : face;
      continue;
    }
    // A piece with no known chain is drawn as an empty-looking tile instead of stopping the whole board from drawing.
    if (!cell.chain || !SETTINGS.chains[cell.chain]) {
      html += `<div class="cell" data-drop="cell:${i}"></div>`;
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
    // A Toolbox or Sewing Tin opens with a tap.
    const tap = openableOf(cell) ? ` data-act="cell-tap:${i}"` : "";
    const piece = fittedIcon(src, label, wild ? "boost_wild" : chainArt(cell.chain, Math.max(1, cell.tier)), tierFill(cell.tier));
    const dust = iconFit("dust_bunny", DUST_FILL);
    const cover = `<span class="dust-fit" style="--fit:${dust.fit};--x:${dust.x}%;--y:${dust.y}%">${img(Assets.dustBunny, "")}</span>`;
    const web = cell.cobweb ? `${piece}${cover}` : piece;
    html += `<div class="cell${popClass}${cell.cobweb ? " cobweb" : ""}${onBin(state, "cell", i)}${pickClass(state, i)}"${burst} data-drop="cell:${i}"${drag}${tap}>${web}${pickTag(state, i)}</div>`;
  }
  return html;
}

function roomPiece(id) {
  return itemById(id);
}

// The pop-up shown after tapping a hammer: what the piece needs, before it becomes an order.
function pieceOrderBody(state) {
  const item = roomPiece(state.modal.itemId);
  if (!item) return "";
  const locked = state.modal.type === "piece-locked";
  const groups = [];
  for (const need of itemNeeds(item)) {
    const same = groups.find((row) => row.chain === need.chain && row.tier === need.tier);
    if (same) same.count += 1;
    else groups.push({ chain: need.chain, tier: need.tier, count: 1 });
  }
  const tiles = groups.map((row) => {
    const name = chainName(row.chain, row.tier);
    const badge = row.count > 1 ? `<span class="need-count num">×${row.count}</span>` : "";
    // Not found yet: the Recipe Book's own silhouette with its question mark. Found items keep their full colour art.
    // On a locked callback, chains already here show in full; the chain still to arrive is a silhouette.
    const art = (locked ? chainOpen(row.chain) : known(state, row.chain, row.tier))
      ? boundsIcon(Assets.chain(row.chain, row.tier), name, 1)
      : `<span class="mystery" aria-label="Not Found Yet">${img(Assets.chain(row.chain, row.tier), "", 'class="sil"')}<i aria-hidden="true">?</i></span>`;
    return `<div class="need-tile"><div class="need-icon">${art}${badge}</div><span class="need-name">${name}</span></div>`;
  }).join("");
  return `<div class="card piece-order${locked ? " locked" : ""}" data-act="stop">
    ${locked ? "" : `<span class="piece-kicker">New Order</span>`}
    <h2>${item.name}</h2>
    <div class="need-grid need-${groups.length}">${tiles}</div>
    <p class="small${locked ? " wait-line" : ""}">${locked ? waitText(item.id) : "Fill this order to build it."}</p>
    ${locked
      ? `<button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button>`
      : `<button class="plate green lg" data-act="piece-order-go"><span class="btn-label">Let's Go</span></button>`}
  </div>`;
}

function modalHtml(state) {
  const modal = state.modal;
  if (!modal) return "";
  if (modal.type === "piece-locked") return `<div class="scrim piece-scrim" data-act="dismiss">${pieceOrderBody(state)}</div>`;
  if (modal.type === "piece-order") return `<div class="scrim piece-scrim" data-act="stop">${pieceOrderBody(state)}</div>`;
  if (modal.type === "chain") return `<div class="scrim" data-act="dismiss">${chainBody(state)}</div>`;
  if (modal.type === "outofpaws") return `<div class="scrim" data-act="dismiss">${outBody(state)}</div>`;
  if (modal.type === "gift") return `<div class="scrim" data-act="dismiss">${giftBody(modal)}</div>`;
  if (modal.type === "treat") return `<div class="scrim">${treatBody()}</div>`;
  if (modal.type === "celebrate") return `<div class="scrim" data-act="dismiss">${celebrateBody(state, modal)}</div>`;
  if (modal.type === "zone-card") {
    const gone = Math.max(0, Date.now() - Number(modal.at || 0));
    const ease = modal.ease ? ` class="scrim card-in" style="--card-d:-${gone}ms"` : ` class="scrim"`;
    return `<div${ease} data-act="dismiss">${zoneCardBody(state, modal)}</div>`;
  }
  if (modal.type === "coming-soon") return `<div class="scrim" data-act="dismiss">${comingSoonBody(state)}</div>`;
  if (modal.type === "spend") return `<div class="scrim" data-act="dismiss">${spendBody(state)}</div>`;
  if (modal.type === "order") return `<div class="scrim" data-act="dismiss">${orderBody(state)}</div>`;
  if (modal.type === "storage") return `<div class="scrim" data-act="dismiss">${storageBody(state)}</div>`;
  if (modal.type === "need-boost") return `<div class="scrim" data-act="dismiss">${needBoostBody(modal)}</div>`;
  if (modal.type === "level") return `<div class="scrim" data-act="dismiss">${levelBody(state)}</div>`;
  if (modal.type === "boards") return `<div class="scrim" data-act="dismiss">${boardsBody(state)}</div>`;
  if (modal.type === "starter") return `<div class="scrim" data-act="stop">${starterBody()}</div>`;
  if (modal.type === "recycle") return `<div class="scrim recycle-scrim" data-act="dismiss">${recycleBody(modal)}</div>`;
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

function recycleBody(modal) {
  if (modal.locked) {
    return `<div class="card" data-act="stop">
    <h2>Recycling Doesn't Want This</h2>
    <button class="plate green lg" data-act="dismiss"><span class="btn-label">Got It</span></button>
  </div>`;
  }
  const gain = modal.gain || { paws: 0, coins: 0 };
  const bits = [];
  if (gain.paws) bits.push(`${img(Assets.paw, "Paws")}<span class="num">${fmt(gain.paws)}</span>`);
  if (gain.coins) bits.push(`${img(Assets.coin, "Coins")}<span class="num">${fmt(gain.coins)}</span>`);
  const line = bits.length
    ? `<p class="recycle-line">Recycle ${modal.name} For</p><p class="costline">${bits.join("")}</p>`
    : `<p class="recycle-line">Recycle ${modal.name}</p>`;
  return `<div class="card" data-act="stop">
    <h2>Are You Sure?</h2>
    ${line}
    <button class="plate green lg" data-act="recycle-yes"><span class="btn-label">Recycle</span></button>
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Cancel</span></button>
  </div>`;
}

function spendBody(state) {
  const modal = state.modal;
  let title = modal.title || "Spend this?";
  let icons = "";
  if (modal.price != null) {
    title = `Spend ${fmt(modal.price)} coins on a ${modal.title}?`;
    icons = `<p class="costline">${img(Assets.coin, "Coins")}<span class="num">${fmt(modal.price)}</span></p>`;
  }
  return `<div class="card" data-act="stop">
    <h2>${title}</h2>
    ${icons}
    <button class="plate green lg" data-act="spend-yes"><span class="btn-label">Yes</span></button>
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">No</span></button>
  </div>`;
}

function orderBody(state) {
  const modal = state.modal;
  const which = "main";
  const orders = ordersFor(state);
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
    const { src, name } = storeArt(cell);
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

function stylePrice(key) {
  const name = String(key).split(":").pop();
  return SETTINGS.stylePrices[name] ?? 40;
}

// Recipe Book title: the chain name, then its source in a lighter, non-bold style on the same line.
function chainTitle(id) {
  const sources = chainSources(id);
  const name = SETTINGS.chains[id].name;
  return sources.length ? `${name}<span class="src"> - Source: ${sources.map((gen) => gen + " and above").join(", ")}</span>` : name;
}

function chainBody(state) {
  const ids = Object.keys(SETTINGS.chains).filter((id) => SETTINGS.chains[id].unlock && chainOpen(id));
  const blocks = ids.map((id) => {
    const chain = SETTINGS.chains[id];
    if (id === "bluepaint" && !paintOpen(state)) {
      return `<section class="chain"><h3>${chainTitle(id)}</h3><p class="small">The Blue Paint Bucket is still shut.</p></section>`;
    }
    const icons = chain.names.map((name, index) => {
      const tier = index + 1;
      if (!chainArt(id, tier)) return "";
      const seen = known(state, id, tier);
      return `<div class="tier">${seen ? img(Assets.chain(id, tier), name) : `<span class="mystery">${img(Assets.chain(id, tier), "", 'class="sil"')}<i>?</i></span>`}<span class="small">${seen ? name : "?"}</span></div>`;
    }).join("");
    return `<section class="chain"><h3>${chainTitle(id)}</h3><div class="tiers">${icons}</div></section>`;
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
    <h2>${modal.title || "Room"}</h2>
    <div class="celebrate-pets">
      ${img(Assets.classic("ink"), "Ink")}
      ${img(Assets.classic("muffin"), "Muffin")}
    </div>
    <p>${modal.text}</p>
    <button class="plate green lg" data-act="dismiss"><span class="btn-label">Wonderful</span></button>
  </div>`;
}

const REWARD_FACE = {
  paws: { icon: Assets.paw, word: "Paws" },
  coins: { icon: Assets.coin, word: "Coins" },
  energy: { word: "Energy" },
  gift: { icon: Assets.giftClosed, word: "Gift" },
  giftBox: { icon: Assets.giftClosed, word: "Gift" },
};

function rewardBlock(reward) {
  return Object.entries(reward || {}).map(([kind, raw]) => {
    const n = Math.floor(Number(raw));
    if (!Number.isFinite(n) || n <= 0) return "";
    const face = REWARD_FACE[kind] || { word: kind.charAt(0).toUpperCase() + kind.slice(1) };
    const icon = face.icon ? img(face.icon, face.word) : "";
    return `<p class="reward-line">${icon}<span class="num">+${fmt(n)}</span> ${face.word}</p>`;
  }).join("");
}

function cardStars(from, count, at) {
  const n = Math.max(0, Math.min(3, Math.floor(Number(count)) || 0));
  const prior = Math.max(0, Math.min(n, Math.floor(Number(from)) || 0));
  const gone = Math.max(0, Date.now() - Number(at || Date.now()));
  const empty = img(Assets.zoneStarEmpty, "");
  const filled = img(Assets.zoneStarFilled, "");
  const slot = (i) => {
    if (i <= prior) return `<span class="star-slot">${filled}</span>`;
    if (i > n) return `<span class="star-slot">${empty}</span>`;
    const vars = `--i:${i - prior - 1};--d:-${gone}ms`;
    return `<span class="star-slot">${empty}${img(Assets.zoneStarFilled, "", `class="pending-fill" style="${vars}"`)}<i class="twinkle" style="${vars}"></i></span>`;
  };
  return `<span class="zone-stars card-stars go" data-stars="${n}" data-from="${prior}">${slot(1)}${slot(2)}${slot(3)}</span>`;
}

function zoneCardBody(state, modal) {
  const zoneId = Number(modal.zoneId) || 1;
  const zone = SETTINGS.zones[zoneId] || { name: "Zone" };
  const upgrade = modal.kind === "upgrade";
  const stars = Math.max(0, Math.min(3, Math.floor(Number(modal.stars)) || zoneStarCount(state, zoneId)));
  const from = upgrade ? modal.from : 0;
  const heading = upgrade ? (stars >= 3 ? "Every piece built!" : "More stars!") : "Build Complete!";
  const left = upgrade && stars >= 3 ? "" : piecesLeftLine(zonePiecesLeft(state, zoneId));
  return `<div class="card zone-card" data-act="stop">
    <div class="zone-banner">${img(Assets.bannerFrame, "", 'class="fp-ribbon"')}<b class="fp-title">${zone.name}</b></div>
    ${cardStars(from, stars, modal.at)}
    <h2>${heading}</h2>
    ${upgrade ? "" : rewardBlock(SETTINGS.zoneReward)}
    ${left ? `<p class="left-line">${left}</p>` : ""}
    <button class="plate green lg" data-act="dismiss"><span class="btn-label">OK</span></button>
  </div>`;
}

function comingSoonBody(state) {
  const nudge = anyZoneShort(state);
  return `<div class="card town-soon" data-act="stop">
    <h2>Your Next Build is Coming Soon</h2>
    <p>You've finished every area in town for now. Ink and Muffin are getting the next one ready.</p>
    <p class="soon-kicker">Check Back Soon</p>
    ${nudge ? `<p class="left-line">Meanwhile, go back for any missing stars!</p>` : ""}
    <button class="plate green lg" data-act="dismiss"><span class="btn-label">OK</span></button>
  </div>`;
}

function toastHtml(toasts) {
  const row = (list) => list.map((toast) => `<div class="toast">${toast.text}</div>`).join("");
  // A middle toast sits a little below the middle of the screen so it is easy to see.
  return `<div class="toasts">${row(toasts.filter((toast) => !toast.mid))}</div><div class="toasts mid">${row(toasts.filter((toast) => toast.mid))}</div>`;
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
      <button class="jar" data-act="pour" aria-label="Paw jar, ${fmt(state.jar)} paws">
        ${img(Assets.jar(jarIndex(state.jar)), "Paw jar", 'data-bind="jarimg"')}
      </button>
      <span class="jar-pill"><span class="num" data-bind="jarcount">${fmt(state.jar)}</span></span>
    </div>
    <div class="home-dock">
      <button class="plate green hero" data-act="play"><span class="btn-label">Play</span></button>
      <div class="home-grid">
        <button class="homecard shop" data-act="go:shop">${img(Assets.iconShop, "")}<b>Shop</b></button>
        <button class="homecard house" data-act="go:town">${img(Assets.iconMap, "")}<b>Map</b></button>
      </div>
    </div>
  </div>`;
}

function room(state, layout) {
  const here = roomById(state.roomId);
  const done = builtCount(state.stages, state.roomId);
  const total = here.items.length;
  return `<div class="screen room${photoVars(state)}">
    ${topBar("", currencies(state), levelPill(state))}
    <div class="progress-block">
      <div class="bar"><span style="width:${total ? (done / total) * 100 : 0}%"></span></div>
      <p class="small room-line"><b>${here.name}</b> - ${done} of ${total} Built</p>
    </div>
    <div class="scene-fit"><div class="scene-frame"><div class="scene">${sceneHtml(state, true)}</div></div></div>
    ${photoHtml(state)}
    <footer class="dock roomdock">
      <div class="dock-row three">
        ${dockBox(Assets.iconFloorplan, "Floorplan", 'data-act="floorplan"')}
        ${dockBox(Assets.iconMap, "Map", 'data-act="go:town"')}
        ${dockBox(Assets.iconBackToBoard, "Back To Board", 'data-act="go:board"')}
      </div>
    </footer>
  </div>`;
}

// The level badge: the sparkle with the level number drawn live on top, so it fits any level.
function levelBadge(level, extra = "") {
  const text = String(level);
  return `<span class="level-badge${extra} digits-${Math.min(4, text.length)}" aria-label="Level ${text}">${img(Assets.levelBadge, "", 'class="lv-badge"')}<b>${text}</b></span>`;
}

function levelPill(state) {
  const need = SETTINGS.level.base + Math.max(0, (state.level || 1) - 1) * SETTINGS.level.step;
  const pct = Math.max(0, Math.min(100, ((state.xp || 0) / need) * 100));
  return `<span class="level-hold">${levelBadge(state.level || 1)}<i class="xpbar" aria-hidden="true"><i style="width:${pct.toFixed(0)}%"></i></i></span>`;
}

function ordersFor(state) {
  return state.orders || [];
}

// The page the order strip is on, so a redraw draws the right dot straight away.
let stripAt = 0;
export function setStripPage(page) {
  stripAt = Math.max(0, page | 0);
}

function orderStrip(state, which) {
  const orders = ordersFor(state, which);
  const count = Math.max(2, orders.length);
  const cards = Array.from({ length: count }, (_, index) => orderCard(state, index, which)).join("");
  const pages = Math.ceil(count / 2);
  const dots = pages > 1
    ? `<div class="odots" aria-hidden="true">${Array.from({ length: pages }, (_, index) => `<i class="${index === Math.min(pages - 1, stripAt) ? "on" : ""}"></i>`).join("")}</div>`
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

function dockBox(icon, label, attrs, extra = "") {
  return `<button class="dockbox${extra}" ${attrs}>${img(icon, "", 'class="dock-ic"')}<b>${label}</b></button>`;
}

function storageBox(state) {
  const slots = state.storage.map((cell, i) => `<div class="slot${onBin(state, "store", i)}" ${cell ? `data-drag="store:${i}"` : ""}>${cell ? img(storeArt(cell).src, storeArt(cell).name) : ""}</div>`).join("");
  const full = state.storage.every(Boolean) ? " full" : "";
  return `<button class="dockbox storebox${full}" data-drop="storage" data-act="storage-open" aria-label="Storage"><div class="slots">${slots}</div><b>Storage</b></button>`;
}

function boardDock(state, which) {
  const middle = dockBox(Assets.iconMap, "Map", 'data-act="go:town"');
  return `<div class="boarddock">
      <div class="dock-row two">
        <div class="dockbox recyclebox" data-drop="recycle" aria-label="Recycle">${img(Assets.recycleBin, "", 'class="dock-ic"')}<b>Recycle</b></div>
        ${storageBox(state)}
      </div>
      <div class="dock-row three">
        <button class="dockbox dock-back" data-act="nav-back" aria-label="Back"><b>Back</b></button>
        ${middle}
        ${dockBox(Assets.recipeBook, "Recipes", 'data-act="chain"')}
      </div>
    </div>`;
}

function currencies(state, extra = "") {
  return `${pawPill(state, extra)}${pill(Assets.coin, `<span data-bind="coins">${figures(fmt(state.coins))}</span>`)}`;
}

function board(state) {
  return `<div class="screen board">
    ${topBar("", currencies(state), levelPill(state))}
    ${topRow(state, "main")}
    <div class="boardwrap"><div class="grid">${gridHtml(state, "main")}</div></div>
    ${boardDock(state, "main")}
  </div>`;
}

function basketBtn(id, name, open) {
  if (!open) {
    return `<button class="basket shut" data-act="basket:${id}">${img(Assets.basket(id), name)}<b>${name}</b><span class="small">Locked</span></button>`;
  }
  return `<button class="basket" data-act="basket:${id}">${img(Assets.basket(id), name)}<b>${name}</b><span class="cost">${img(Assets.paw, "")}<span class="num">-1</span></span></button>`;
}

function boostBtn(state, id, name, sub) {
  const count = state.boosts[id] || 0;
  return `<button class="boost" data-act="use:${id}"><i class="count ${count ? "on" : "zero"}">${count}</i>${img(Assets.boost(id), name)}<b>${name}</b><span class="small">${sub}</span></button>`;
}

function shop(state) {
  return `<div class="screen paper">
    ${topBar("Shop", pill(Assets.coin, `<span data-bind="coins">${figures(fmt(state.coins))}</span>`), levelPill(state))}
    <div class="shop-soon"><div class="soon-card"><h1>Coming Soon</h1></div></div>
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
    return `<h3>${item.name}</h3><div class="shop-grid">${thumbs}</div>`;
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
  return `<div class="shopcard">
    ${img(Assets.boost(id), name)}
    <b>${name}</b>
    <span class="small">${sub}</span>
    ${note ? `<span class="small mute">${note}</span>` : ""}
    <button class="plate green sm" data-act="ask-buy:${id}"><span class="btn-label">${fmt(price)}</span></button>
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

function levelBody(state) {
  const modal = state.modal || {};
  return `<div class="card rewards" data-act="stop">
    <div class="level-pop">${img(Assets.levelSparkle, "")}</div>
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

// A room opens when the room before it is finished (state.unlockedRooms).
function roomUnlocked(state, id) {
  if (id === "living") return true;
  return ROOM_IDS.includes(id) && (state.unlockedRooms || []).includes(id);
}

// Where each room's disc sits on the Zone 1 floorplan, in pixels on the zone's floorplan art (zone.size).
const FLOORPLAN_DISCS = {
  living: { x: 522, y: 772 },
  kitchen: { x: 631, y: 289 },
  bedroom: { x: 412, y: 289 },
  garden: { x: 188, y: 538 },
};
// The fog follows unlocks: one stage per room open, in this order. The Bathroom is never built; its fog fades with its neighbours.
const FOG_ORDER = ["living", "kitchen", "bedroom", "garden"];

// Every piece in the room is built, callbacks included.
function roomComplete(state, id) {
  const room = SETTINGS.rooms[id];
  return !!room && room.items.every((item) => item.hidden || (state.stages[item.id] ?? 0) >= 3);
}

// Every room in the zone is complete. Zone 1 holds every room the game has so far.
function zoneComplete(state, zone) {
  const ids = Object.keys(SETTINGS.rooms).filter((id) => (SETTINGS.rooms[id].zone || 1) === zone);
  return ids.length > 0 && ids.every((id) => roomComplete(state, id));
}

// The room's own gold hammer disc: the sign that there is more to do there.
function workDisc() {
  return `<span class="work-disc">${artImg(Assets.hammer, "")}</span>`;
}

const pct = (part, whole) => `${(part / whole * 100).toFixed(4)}%`;

function house(state) {
  const zone = currentZone(state);
  const zoneId = Number(state.zone) || 1;
  const arrival = state.arrival && Number(state.arrival.zoneId) === zoneId ? state.arrival : null;
  const waiting = !!(arrival && arrival.waiting);
  const playing = !!(arrival && !arrival.waiting);
  let stage = 0;
  for (const id of FOG_ORDER) {
    if (!roomUnlocked(state, id)) break;
    stage += 1;
  }
  stage = Math.max(1, Math.min(FOG_ORDER.length, stage));
  if (waiting && arrival.fromStage) stage = arrival.fromStage;
  else if (playing && arrival.toStage) stage = arrival.toStage;
  const elapsed = playing ? Math.max(0, Date.now() - Number(arrival.at || 0)) : 0;
  // The art sits in a slot sized from its own shape, so a taller floorplan fits the same way.
  const [w, h] = zone.size || [780, 1076];
  const pad = zone.fogPad || 0;
  // A room keeps the bobbing hammer until every piece in it is built, callbacks included. Then it shows the ticked floorplan disc.
  const done = (id) => roomComplete(state, id);
  const discs = Object.keys(FLOORPLAN_DISCS).map((id) => {
    const at = FLOORPLAN_DISCS[id];
    const meta = SETTINGS.house.find((row) => row.id === id) || { name: id };
    const pos = `style="left:${pct(at.x, w)};top:${pct(at.y, h)}"`;
    const arriving = playing && arrival.roomId === id;
    const held = waiting && arrival.roomId === id;
    // The ring stays on the room just finished until the new hammer has landed, then travels.
    const current = (!arrival || waiting) && id === (arrival ? arrival.prevRoomId : state.roomId) ? " current" : "";
    const fresh = !arrival && state.freshRoom === id ? " fresh" : "";
    const spark = arriving ? `<i class="twinkle hammer-spark"></i>` : "";
    const drop = arriving ? " drop-in" : (held ? " hold-out" : "");
    return roomUnlocked(state, id)
      ? `<button class="fp-disc open${current}${fresh}${done(id) ? " done" : " work"}${drop}" data-act="room:${id}" data-room="${id}" aria-label="${meta.name}${done(id) ? " Finished" : ""}" ${pos}>${done(id) ? `${img(Assets.discFloorplan, "")}<span class="fp-done">${TICK}</span>` : workDisc()}${spark}</button>`
      : `<button class="fp-disc lock" data-act="soon:${meta.name}" data-room="${id}" aria-label="${meta.name} locked" ${pos}>${img(Assets.discPadlock, "")}</button>`;
  }).join("");
  const ring = (() => {
    if (!playing) return "";
    const from = FLOORPLAN_DISCS[arrival.prevRoomId];
    const to = FLOORPLAN_DISCS[arrival.roomId];
    if (!from || !to) return "";
    return `<span class="fp-ring" style="--x0:${pct(from.x, w)};--y0:${pct(from.y, h)};--x1:${pct(to.x, w)};--y1:${pct(to.y, h)};--d:-${elapsed}ms"></span>`;
  })();
  // The fog image has a margin all round so it can drift past the art onto the cream.
  const fogBox = `left:-${pct(pad, w)};top:-${pct(pad, h)};width:${pct(w + 2 * pad, w)};height:${pct(h + 2 * pad, h)}`;
  const lift = playing && arrival.fromStage && arrival.fromStage !== stage
    ? `<img class="fp-fog lifting" src="${zone.fog}${arrival.fromStage}.webp" alt="" draggable="false" style="${fogBox};--d:-${elapsed}ms">`
    : "";
  return `<div class="screen floorplan" data-stage="${stage}"${arrival ? ` data-arrival="${arrival.roomId}"` : ""}>
    <div class="fp-slot"><div class="fp-art" style="--ar:${w} / ${h};--arn:${(w / h).toFixed(5)}">
      <img class="fp-layer" src="${zone.art}" alt="" draggable="false">
      <img class="fp-fog" src="${zone.fog}${stage}.webp" alt="" draggable="false" style="${fogBox}">
      ${lift}
      ${discs}
      ${ring}
    </div></div>
    <div class="fp-banner">${img(Assets.bannerFrame, "", 'class="fp-ribbon"')}<b class="fp-title">${zone.name}</b>${zoneStarRow(state, state.zone || 1, "floor")}</div>
    <div class="fp-top">${topBar("", "", "")}</div>
    <footer class="dock roomdock fp-dock"><div class="dock-row three">${dockBox(Assets.iconMap, "Map", 'data-act="go:town"')}</div></footer>
  </div>`;
}

// The town map. The painting is the agreed 940×907 master and is never resampled.
// pad: empty canvas around the art, covered by the edge-fog overlays, not by stretched pixels.
// The level bar, settings gear and Menu button sit over that band. close: source pixels of the
// painting across the stage at the nearest pinch. 187 of 940 stays the agreed phone framing.
const TOWN_ART_W = 940;
const TOWN_ART_H = 907;
const TOWN_FOG_PAD = 168;
export const TOWN_MAP = {
  artW: TOWN_ART_W,
  artH: TOWN_ART_H,
  pad: TOWN_FOG_PAD,
  w: TOWN_ART_W + TOWN_FOG_PAD * 2,
  h: TOWN_ART_H + TOWN_FOG_PAD * 2,
  art: "map/town_map.webp",
  close: 187,
};

// Region 1 (Zone 1, the blue-roofed starting house) is always open and has no fog layer.
// unlockedBy is the previous region. This region opens once every zone there has at least one star.
export const TOWN_REGIONS = {
  2: { unlockedBy: 1 },
  3: { unlockedBy: 2 },
  4: { unlockedBy: 3 },
  5: { unlockedBy: 4 },
  6: { unlockedBy: 5 },
};

function zonesInRegion(regionId) {
  const ids = [];
  for (const disc of TOWN_DISCS) {
    if ((disc.region || 1) !== Number(regionId) || ids.includes(disc.zone)) continue;
    ids.push(disc.zone);
  }
  return ids;
}

export function isRegionUnlocked(n, state) {
  const id = Number(n);
  if (id === 1) return true;
  const region = TOWN_REGIONS[id];
  if (!region || region.unlockedBy == null || !state) return false;
  const prev = Number(region.unlockedBy);
  if (!Number.isFinite(prev) || prev === id || !isRegionUnlocked(prev, state)) return false;
  const zones = zonesInRegion(prev);
  if (!zones.length) return false;
  return zones.every((zoneId) => zoneStarCount(state, zoneId) >= 1);
}

// Stamp a region the first time it is open. Region 1 stays at 0 so a later region is always the more recent one.
function isRegionRevealed(state, id) {
  if (Number(id) === 1) return true;
  const book = state && state.regionRevealed;
  if (!book || typeof book !== "object") return false;
  return !!(book[id] || book[String(id)]);
}

export function noteRegionUnlocks(state) {
  if (!state.regionUnlockedAt || typeof state.regionUnlockedAt !== "object" || Array.isArray(state.regionUnlockedAt)) {
    state.regionUnlockedAt = {};
  }
  const ids = [1, ...Object.keys(TOWN_REGIONS).map(Number)].sort((a, b) => a - b);
  let clock = Date.now();
  let changed = false;
  for (const id of ids) {
    if (!isRegionUnlocked(id, state)) continue;
    if (state.regionUnlockedAt[id] == null) {
      state.regionUnlockedAt[id] = id === 1 ? 0 : clock++;
      changed = true;
    }
  }
  // An old save has no reveal book. Regions already unlocked were already on the map, so they count as revealed.
  // Region 1 is always revealed. A book that exists is left alone, so a pending reveal can stay pending.
  if (!state.regionRevealed || typeof state.regionRevealed !== "object" || Array.isArray(state.regionRevealed)) {
    state.regionRevealed = { 1: true };
    for (const id of ids) if (isRegionUnlocked(id, state)) state.regionRevealed[id] = true;
    changed = true;
  }
  if (!state.regionRevealed[1]) {
    state.regionRevealed[1] = true;
    changed = true;
  }
  return changed;
}

export function regionZones(regionId) {
  return zonesInRegion(regionId);
}

export function regionIsComplete(state, id) {
  if (!isRegionUnlocked(id, state)) return false;
  const zones = zonesInRegion(id);
  if (!zones.length) return isRegionRevealed(state, id);
  return zones.every((zoneId) => zoneStarCount(state, zoneId) >= 1);
}

export function allAvailableComplete(state) {
  const ids = [1, ...Object.keys(TOWN_REGIONS).map(Number)];
  const open = ids.filter((id) => isRegionUnlocked(id, state));
  return open.length > 0 && open.every((id) => regionIsComplete(state, id));
}

export function anyZoneShort(state) {
  return TOWN_DISCS.some((disc) => isRegionUnlocked(disc.region || 1, state) && zoneStarCount(state, disc.zone) < 3);
}

export function nextUnrevealed(state) {
  const ids = [1, ...Object.keys(TOWN_REGIONS).map(Number)].sort((a, b) => a - b);
  for (const id of ids) {
    if (id === 1) continue;
    if (isRegionUnlocked(id, state) && !isRegionRevealed(state, id)) return id;
  }
  return 0;
}

const TOWN_HANDLED = Symbol("townHandled");

// The map pill stays hidden until the zone-finish card has closed.
function hideMapStars(state, zoneId) {
  const id = Number(zoneId);
  if (state.modal && state.modal.type === "zone-card" && state.modal.kind !== "upgrade" && Number(state.modal.zoneId) === id) return true;
  if (state.mapCue && state.mapCue.type === "zone" && Number(state.mapCue.zoneId) === id) return true;
  if (state.pace && state.pace.next && state.pace.next.type === "zone" && Number(state.pace.next.zoneId) === id) return true;
  return false;
}

// Stars already celebrated are recorded. Anything still behind just shows the count.
// A zone whose finish card has not closed yet is left alone, so the pill can appear when it does.
function catchUpStars(state) {
  if (!state.starsShown || typeof state.starsShown !== "object" || Array.isArray(state.starsShown)) state.starsShown = {};
  for (const disc of TOWN_DISCS) {
    if (hideMapStars(state, disc.zone)) continue;
    const count = zoneStarCount(state, disc.zone);
    const shown = starsShownFor(state, disc.zone);
    if (shown == null || shown < count) state.starsShown[String(disc.zone)] = count;
  }
}

// Once per map open: a pending reveal, else the Coming Soon card. Stars are not filled in again here.
export function openTownVisit(state) {
  if (!state || state.screen !== "town") return false;
  noteRegionUnlocks(state);
  catchUpStars(state);
  const visit = Number(state.townVisit) || 0;
  if (state[TOWN_HANDLED] === visit) return false;
  state[TOWN_HANDLED] = visit;
  // This visit already belongs to the zone-finish card or its glide. The reveal follows the card.
  if (state.modal && state.modal.type === "zone-card" && state.modal.kind === "complete") return false;
  if (state.pace && state.pace.next && state.pace.next.type === "zone") return false;
  if (state.mapCue && state.mapCue.type === "stars") state.mapCue = null;
  if (state.mapCue && (state.mapCue.type === "zone" || state.mapCue.type === "pill" || state.mapCue.type === "reveal")) return false;
  const revealId = nextUnrevealed(state);
  if (revealId) {
    state.mapCue = { type: "reveal", regionId: revealId };
    state.afterStars = "";
    return true;
  }
  if (allAvailableComplete(state) && !(state.modal && state.modal.type === "zone-card")) {
    state.modal = { type: "coming-soon" };
    return true;
  }
  return false;
}

export function settleMapCue(state) {
  if (!state || !state.mapCue || state.mapCue.type !== "reveal-check") return false;
  const afterCard = !!state.mapCue.afterCard;
  const id = nextUnrevealed(state);
  if (id) {
    state.mapCue = { type: "reveal", regionId: id, afterCard };
    return true;
  }
  state.mapCue = null;
  if (state.afterStars === "soon" && !state.modal) {
    state.afterStars = "";
    state.modal = { type: "coming-soon" };
  } else state.afterStars = "";
  return true;
}

export function zoneMapPoint(zoneId) {
  const disc = TOWN_DISCS.find((row) => row.zone === Number(zoneId));
  if (!disc) return { x: 0.5, y: 0.5 };
  return { x: disc.x, y: disc.y };
}

export function regionMapPoint(regionId) {
  const id = Number(regionId);
  const discs = TOWN_DISCS.filter((row) => (row.region || 1) === id);
  if (!discs.length && TOWN_REGION_FOCUS[id]) return { ...TOWN_REGION_FOCUS[id] };
  if (!discs.length) return { x: 0.5, y: 0.5 };
  return {
    x: discs.reduce((sum, row) => sum + row.x, 0) / discs.length,
    y: discs.reduce((sum, row) => sum + row.y, 0) / discs.length,
  };
}

export function revealStartPoint(regionId) {
  const region = TOWN_REGIONS[Number(regionId)];
  const prev = region && region.unlockedBy != null ? Number(region.unlockedBy) : 1;
  return regionMapPoint(prev);
}

// Where the "New area unlocked" banner sits, as fractions of the full map.
// above: centre on the hammers and place it just over the topmost one. Otherwise centre on the fog point.
export function revealBannerAnchor(regionId) {
  const id = Number(regionId);
  const discs = TOWN_DISCS.filter((row) => (row.region || 1) === id);
  if (!discs.length) {
    const focus = regionMapPoint(id);
    return { x: focus.x, y: focus.y, above: false };
  }
  let top = discs[0].y;
  let x = 0;
  for (const row of discs) {
    x += row.x;
    if (row.y < top) top = row.y;
  }
  return { x: x / discs.length, y: top, above: true };
}

// The map opens on the middle of the hammers in the most recently unlocked region.
export function openingFocus(state) {
  const ids = [1, ...Object.keys(TOWN_REGIONS).map(Number)].filter((id) => isRegionUnlocked(id, state));
  const stamps = state.regionUnlockedAt || {};
  let region = 1;
  let best = -Infinity;
  for (const id of ids) {
    const stamp = Number(stamps[id]);
    const value = Number.isFinite(stamp) ? stamp : (id === 1 ? 0 : -1);
    if (value > best || (value === best && id > region)) {
      best = value;
      region = id;
    }
  }
  const discs = TOWN_DISCS.filter((row) => (row.region || 1) === region);
  if (!discs.length && TOWN_REGION_FOCUS[region]) return { region, ...TOWN_REGION_FOCUS[region] };
  const use = discs.length ? discs : TOWN_DISCS.filter((row) => (row.region || 1) === 1);
  if (!use.length) return { region, x: 0.5, y: 0.5 };
  return {
    region,
    x: use.reduce((sum, row) => sum + row.x, 0) / use.length,
    y: use.reduce((sum, row) => sum + row.y, 0) / use.length,
  };
}

function zoneStarRow(state, zoneId, kind) {
  const count = zoneStarCount(state, zoneId);
  if (!count) return "";
  // The card is the star moment. The row underneath waits until it closes.
  const held = state.modal && state.modal.type === "zone-card" && Number(state.modal.zoneId) === Number(zoneId);
  if (held || (kind === "map" && hideMapStars(state, zoneId))) return "";
  const recorded = kind === "map" ? starsShownFor(state, zoneId) : null;
  const shown = recorded == null ? count : Math.max(0, Math.min(count, recorded));
  const popping = kind === "map" && state.pillAt && Number(state.pillAt.zoneId) === Number(zoneId) && Date.now() - Number(state.pillAt.at) < 900;
  const star = (n) => {
    if (n <= shown) return `<span class="star-slot">${img(Assets.zoneStarFilled, "")}</span>`;
    if (n <= count) {
      const i = n - shown - 1;
      return `<span class="star-slot">${img(Assets.zoneStarEmpty, "")}${img(Assets.zoneStarFilled, "", `class="pending-fill" style="--i:${i}"`)}<i class="twinkle" style="--i:${i}"></i></span>`;
    }
    return `<span class="star-slot">${img(Assets.zoneStarEmpty, "")}</span>`;
  };
  const label = kind === "map" ? ` aria-hidden="true"` : ` aria-label="${count} of 3 stars"`;
  return `<span class="zone-stars ${kind}${popping ? " pill-in" : ""}" data-stars="${count}" data-shown="${shown}"${label}>${star(1)}${star(2)}${star(3)}</span>`;
}

// Permanent edge fog. Drop a side from this list when that side of the map is expanded.
// map/town_fog_edge.webp is the combined reference and is never drawn with these.
export const TOWN_FOG_EDGES = ["top", "right", "bottom", "left"];

function fogOverlay(src, kind, region) {
  const data = region ? ` data-region="${region}"` : "";
  return `<img class="tm-fog ${kind}" src="${src}" alt="" width="${TOWN_MAP.w}" height="${TOWN_MAP.h}" draggable="false"${data}>`;
}

// Base art plus every overlay the current unlocks will draw, so they can be decoded together.
export function townLayerSrcs(state) {
  noteRegionUnlocks(state);
  const regions = Object.keys(TOWN_REGIONS)
    .map(Number)
    .filter((n) => !isRegionUnlocked(n, state) || !isRegionRevealed(state, n))
    .map((n) => `map/town_fog_region_${n}.webp`);
  const edges = TOWN_FOG_EDGES.map((side) => `map/town_fog_edge_${side}.webp`);
  return [TOWN_MAP.art, ...regions, ...edges];
}

// A point on the painting, as fractions of the full map (painting plus the fog pad),
// so a hammer stays on its house while the map pans and zooms.
function onPainting(artX, artY) {
  return {
    x: (TOWN_MAP.pad + artX) / TOWN_MAP.w,
    y: (TOWN_MAP.pad + artY) / TOWN_MAP.h,
  };
}

// Zone 1 is the small blue-roofed house along the bottom, just right of centre.
// 347, 804.5 is the centre of that roof on the 940×907 painting.
export const TOWN_DISCS = [{ zone: 1, region: 1, ...onPainting(347, 804.5) }];

// Centre of a region's fog, as a fraction of the full map, for a region that has no hammers yet.
// Region 2's figure is the middle of map/town_fog_region_2.webp.
export const TOWN_REGION_FOCUS = {
  2: { x: 0.2504, y: 0.6848 },
};

function town(state) {
  noteRegionUnlocks(state);
  catchUpStars(state);
  const viewed = Number(state.viewedZone) || Number(state.zone) || 1;
  const revealing = state.mapCue && state.mapCue.type === "reveal" ? Number(state.mapCue.regionId) : 0;
  const dropped = revealing ? Math.max(0, Math.floor(Number(state.mapCue.dropped) || 0)) : 0;
  let revealIndex = 0;
  const discs = TOWN_DISCS.filter((at) => {
    const region = at.region || 1;
    if (!isRegionUnlocked(region, state)) return false;
    if (isRegionRevealed(state, region)) return true;
    return region === revealing;
  }).map((at) => {
    const zone = SETTINGS.zones[at.zone] || { name: "", floorplan: "house" };
    // The zone keeps the bobbing hammer until every room in it is complete. Then it shows the ticked floorplan disc.
    // The property name stays in the accessible name only. It is not drawn under the hammer.
    const done = zoneComplete(state, at.zone);
    const stars = zoneStarCount(state, at.zone);
    const mark = done ? `${img(Assets.discFloorplan, "")}<span class="fp-done">${TICK}</span>` : workDisc();
    const spot = `left:${(at.x * 100).toFixed(4)}%;top:${(at.y * 100).toFixed(4)}%`;
    const current = at.zone === viewed ? " current" : "";
    const arriving = (at.region || 1) === revealing;
    let revealClass = "";
    if (arriving) {
      const n = revealIndex;
      revealIndex += 1;
      revealClass = n < dropped ? " drop-in reveal-hammer" : " hold-out reveal-hammer";
    }
    const spark = arriving && revealClass.includes("drop-in") ? `<i class="twinkle hammer-spark"></i>` : "";
    const starLabel = stars ? `, ${stars} of 3 stars` : "";
    return `<button class="tm-disc${done ? " done" : " work"}${current}${revealClass}" data-act="zone:${at.zone}" data-zone="${at.zone}" data-stars="${stars}" aria-label="${zone.name}${done ? " Finished" : ""}${starLabel}" style="${spot}">${mark}${spark}${zoneStarRow(state, at.zone, "map")}</button>`;
  }).join("");
  const clearingId = state.mapCue && state.mapCue.type === "reveal" && state.mapCue.clearing ? Number(state.mapCue.regionId) : 0;
  const regions = Object.keys(TOWN_REGIONS)
    .map(Number)
    .filter((n) => !isRegionUnlocked(n, state) || !isRegionRevealed(state, n))
    .map((n) => fogOverlay(`map/town_fog_region_${n}.webp`, n === clearingId ? "tm-region clearing" : "tm-region", n))
    .join("");
  const edges = TOWN_FOG_EDGES.map((side) => fogOverlay(`map/town_fog_edge_${side}.webp`, "tm-edge")).join("");
  // In the map's own space, so the banner stays over the region after the glide.
  const banner = state.mapCue && state.mapCue.type === "reveal"
    ? `<div class="area-banner${state.mapCue.banner ? " show" : ""}" data-area-banner>New area unlocked</div>`
    : "";
  const left = (TOWN_MAP.pad / TOWN_MAP.w * 100).toFixed(4);
  const top = (TOWN_MAP.pad / TOWN_MAP.h * 100).toFixed(4);
  const width = (TOWN_MAP.artW / TOWN_MAP.w * 100).toFixed(4);
  const height = (TOWN_MAP.artH / TOWN_MAP.h * 100).toFixed(4);
  return `<div class="screen town-map">
    <div class="tm-view"><div class="tm-space" data-ready="0" style="width:${TOWN_MAP.w}px;height:${TOWN_MAP.h}px">
      <img class="tm-layer" src="${TOWN_MAP.art}" alt="" width="${TOWN_MAP.artW}" height="${TOWN_MAP.artH}" draggable="false" style="left:${left}%;top:${top}%;width:${width}%;height:${height}%">
      ${regions}
      ${discs}
      ${edges}
      ${banner}
    </div></div>
    <div class="tm-top">${topBar("", "", levelPill(state))}</div>
    <footer class="dock roomdock fp-dock tm-dock"><div class="dock-row three">${dockBox(Assets.iconHome, "Menu", 'data-act="go:home"')}</div></footer>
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
      <!-- TEMPORARY test tools. Remove before release. -->
      <div class="test-tools">
        <p class="test-label">Test</p>
        <button class="plate cream lg" data-act="test-finish-zone"><span class="btn-label">Test: finish Zone 1</span></button>
        <button class="plate cream lg" data-act="test-build-next"><span class="btn-label">Test: build next item</span></button>
        <button class="plate cream lg" data-act="test-next-callback"><span class="btn-label">Test: build next callback</span></button>
      </div>
    </div>
  </div>`;
}

export function render(state, layout, toasts = [], mapRooms = null) {
  let screen = "";
  if (state.screen === "room") screen = room(state, layout);
  else if (state.screen === "board") screen = board(state);
  else if (state.screen === "home") screen = home(state);
  else if (state.screen === "shop") screen = shop(state);
  else if (state.screen === "house") screen = house(state);
  else if (state.screen === "town") screen = town(state);
  else if (state.screen === "settings") screen = settings(state);
  else screen = home(state);
  return `${screen}${modalHtml(state)}${toastHtml(toasts)}${paceVeil(state)}`;
}

function paceVeil(state) {
  const pace = state && state.pace;
  if (!pace || (pace.step !== "out" && pace.step !== "in")) return "";
  const gone = Math.max(0, Date.now() - Number(pace.at || 0));
  const which = pace.step === "out" ? "out" : "in";
  return `<div class="page-veil ${which}" style="--d:-${gone}ms"></div>`;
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
