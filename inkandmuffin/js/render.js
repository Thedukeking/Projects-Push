import { Assets } from "./assets.js";
import {
  SETTINGS, STAGE_KEYS, STAGE_NAMES, chainName, fmt,
} from "./settings.js";
import {
  canRepair, countdownText, discKind, jarIndex, lockText, paintOpen, progressCount, tutorialView, unlocked,
} from "./state.js";

const LOCK = `<svg class="locksvg" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;

function img(src, alt = "", attrs = "") {
  return `<img src="${src}" alt="${alt}" draggable="false" ${attrs}>`;
}

function pill(icon, value, attrs = "") {
  return `<span class="pill" ${attrs}>${img(icon, "")}<span class="num">${value}</span></span>`;
}

function iconBtn(src, label, act) {
  return `<button class="iconbtn" data-act="${act}" aria-label="${label}">${img(src, "")}</button>`;
}

function topBar(title, extra = "") {
  return `<header class="top">${iconBtn(Assets.iconHome, "Home", "go:home")}<h1>${title}</h1>${extra}${iconBtn(Assets.iconCog, "Settings", "go:settings")}</header>`;
}

function pawPill(state) {
  return `<span class="pill paw">${img(Assets.paw, "")}<span class="num" data-bind="paws">${fmt(state.paws)}/${fmt(SETTINGS.paw.cap)}</span></span>`;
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

function anchorKind(anchor) {
  if (anchor === "top-left") return "top";
  if (anchor === "glass-centre") return "glass";
  if (anchor === "centre" || anchor === "center") return "centre";
  return "bottom";
}

const FLOOR = new Set(["bookshelf", "sidetable", "sofa", "rug", "petbed"]);

function pieceSrc(state, item) {
  const key = STAGE_KEYS[state.stages[item.id] || 0];
  return Assets.room(item.art, key);
}

function styleName(state, item) {
  if (!item.perfect || (state.stages[item.id] || 0) < 3) return "classic";
  return SETTINGS.styles[(state.styles[item.id] || 1) - 1]?.id || "classic";
}

function discPoint(id, layout) {
  const p = layout[id];
  if (id === "picture") return { x: p.x, y: p.y };
  if (id === "window") return { x: p.x + 42, y: p.y - 36 };
  if (id === "sidetable") return { x: p.x, y: p.y - 48 };
  if (id === "sofa") return { x: p.x - 46, y: p.y - 58 };
  if (id === "bookshelf") return { x: p.x, y: p.y - 92 };
  if (id === "rug") return { x: p.x - 16, y: p.y - 50 };
  if (id === "petbed") return { x: p.x + 8, y: p.y - 58 };
  if (id === "wall") return { x: layout.bookshelf.x, y: 84 };
  return { x: layout.rug.x - 6, y: layout.rug.y + 50 };
}

function pets(state, layout) {
  const bed = state.stages.petbed >= 3;
  const sofa = state.stages.sofa >= 3;
  const rug = state.stages.rug >= 3;
  const ink = bed
    ? { x: layout.petbed.x - 16, y: layout.petbed.y - 2, w: 64, back: false }
    : sofa
      ? { x: layout.sofa.x + 48, y: layout.sofa.y - 4, w: 72, back: false }
      : { x: 58, y: 622, w: 74, back: true };
  const muffin = bed
    ? { x: layout.petbed.x + 28, y: layout.petbed.y + 4, w: 76, back: false }
    : rug
      ? { x: layout.rug.x + 30, y: layout.rug.y, w: 88, back: false }
      : { x: 116, y: 634, w: 90, back: true };
  return { ink, muffin };
}

function sceneHtml(state, layout, interactive) {
  const items = SETTINGS.rooms.living.items;
  const layers = ["wall", "floor"].map((id) => {
    const spec = layout[id];
    const stage = id === "floor" ? (state.stages.floorboards || 0) : (state.stages.wall || 0);
    const src = Assets.room(id, STAGE_KEYS[stage]);
    return `<img class="layer" data-piece="${id === "floor" ? "floorboards" : "wall"}" src="${src}" alt="" draggable="false" style="${place(spec, "top")}">`;
  }).join("");

  const pieces = items.filter((item) => item.id !== "wall" && item.id !== "floorboards" && layout[item.id]).map((item) => {
    const spec = layout[item.id];
    const src = pieceSrc(state, item);
    const style = styleName(state, item);
    const cast = FLOOR.has(item.id) ? " cast" : "";
    const z = Math.round(spec.y || 0);
    const recolor = style === "classic"
      ? `src="${src}"`
      : `src="${src}" data-src="${src}" data-style="${style}"`;
    return `<img class="piece${cast}" data-piece="${item.id}" ${recolor} alt="" draggable="false" style="${place(spec, anchorKind(spec.anchor))};z-index:${z}">`;
  }).join("");

  const now = Date.now();
  const spot = pets(state, layout);
  const petHtml = ["ink", "muffin"].map((who) => {
    const pet = spot[who];
    const src = pet.back ? Assets.petBack(who) : Assets.classic(who);
    const ty = pet.back ? -100 : -(Assets.classicFeet * 100);
    const react = now < (state.reactUntil || 0) ? " react" : "";
    return `<img class="pet cast${react}" data-pet="${who}" src="${src}" alt="" draggable="false" style="left:${pet.x}px;top:${pet.y}px;width:${pet.w}px;transform:translate(-50%,${ty.toFixed(2)}%)">`;
  }).join("");

  const discs = interactive ? items.map((item) => {
    const kind = discKind(state, item.id);
    if (kind === "none") return "";
    const at = discPoint(item.id, layout);
    if (kind === "lock") {
      return `<button class="disc lock" style="left:${at.x}px;top:${at.y}px" data-act="locked:${item.id}" data-hl="disc-${item.id}" aria-label="${item.name}">${LOCK}</button>`;
    }
    return `<button class="disc ${kind}" style="left:${at.x}px;top:${at.y}px" data-act="open:${item.id}" data-hl="disc-${item.id}" aria-label="${item.name}">${img(Assets.hammer, "")}</button>`;
  }).join("") : "";

  return `${layers}${pieces}${petHtml}${discs}`;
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
  const spot = cast[slot];
  const character = SETTINGS.characters[spot.id] || { id: spot.id, name: spot.id };
  return { ...character, mirror: !!spot.mirror };
}

function spotAvatar(state, slot) {
  const spot = spotOf(state, slot);
  const flip = spot.mirror ? " avatar flip" : " avatar";
  return img(Assets.avatar(spot.id, face(state, spot.id)), spot.name, `class="${flip.trim()}"`);
}

function known(state, chain, tier) {
  return tier <= (state.discovered[chain] || 0);
}

function askIcon(state, ask) {
  const src = Assets.chain(ask.chain, ask.tier);
  if (!known(state, ask.chain, ask.tier)) {
    return `<span class="mystery" title="A new piece">${img(src, "", 'class="sil"')}<i>?</i></span>`;
  }
  const name = chainName(ask.chain, ask.tier);
  return img(src, name, `title="${name}"`);
}

function payBits(order) {
  const bits = [];
  if (order.hammers) bits.push(`<span class="pay">${img(Assets.hammer, "Hammers")}<span class="num">${fmt(order.hammers)}</span></span>`);
  if (order.paws) bits.push(`<span class="pay">${img(Assets.paw, "Paws")}<span class="num">${fmt(order.paws)}</span></span>`);
  if (order.coins) bits.push(`<span class="pay">${img(Assets.coin, "Coins")}<span class="num">${fmt(order.coins)}</span></span>`);
  return bits.join("");
}

function orderCard(state, index, which = "main") {
  const orders = which === "daily" ? state.daily.orders : state.orders;
  const order = orders && orders[index];
  const name = order ? spotOf(state, index).name : spotOf(state, index).name;
  const act = `order:${index}`;
  if (!order) {
    return `<div class="order quiet"><div class="small">${name} is free for now</div></div>`;
  }
  const asks = order.items.map((ask) => `<span class="ask ${ask.got ? "got" : ""}">${askIcon(state, ask)}</span>`).join("");
  return `<button class="order" data-drop="order:${index}" data-act="${act}" data-hl="order-${index}" aria-label="${name} wants this order">
    <span class="who">${name} Wants</span>
    <span class="asks">${asks}</span>
    <span class="pays">${payBits(order)}</span>
  </button>`;
}

function cellHtml(cell, index, open, which) {
  if (!open) return `<div class="cell locked"></div>`;
  const pop = "";
  if (!cell) return `<div class="cell" data-drop="cell:${index}"></div>`;
  const src = cell.chain === "wild" ? Assets.boost("wild") : Assets.chain(cell.chain, cell.tier);
  const mystery = cell.chain !== "wild" && !known({ discovered: {} }, cell.chain, cell.tier);
  return `<div class="cell" data-drop="cell:${index}" data-drag="cell:${index}" data-hl="pair-${cell.chain}-${cell.tier}">
    ${img(src, "", mystery ? 'class="sil"' : "")}
  </div>`;
}

function gridHtml(state, which) {
  const daily = which === "daily";
  const cols = daily ? SETTINGS.daily.cols : SETTINGS.board.cols;
  const rows = daily ? SETTINGS.daily.rows : SETTINGS.board.rows;
  const cells = daily ? state.daily.board || [] : state.board;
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
    const wild = cell.chain === "wild";
    const src = wild ? Assets.boost("wild") : Assets.chain(cell.chain, Math.max(1, cell.tier));
    const show = wild || known(state, cell.chain, cell.tier);
    const label = wild ? "Wild Item" : show ? chainName(cell.chain, cell.tier) : "";
    const popping = state.pop && state.pop.which === which && state.pop.index === i && state.pop.until > Date.now();
    const drag = cell.cobweb ? "" : ` data-drag="cell:${i}"`;
    const web = cell.cobweb ? `${img(src, label, `class="${show ? "stuck" : "stuck sil"}"`)}${img(Assets.cobweb, "", 'class="web"')}` : img(src, label, show ? "" : 'class="sil"');
    const mark = cell.cobweb ? "web" : `pair-${cell.chain}-${cell.tier}`;
    html += `<div class="cell${popping ? " pop" : ""}${cell.cobweb ? " cobweb" : ""}" data-drop="cell:${i}"${drag} data-hl="${mark}">${web}</div>`;
  }
  return html;
}

function repairBody(state) {
  const item = SETTINGS.rooms.living.items.find((row) => row.id === state.repairId);
  if (!item) return "";
  const stage = state.stages[item.id] || 0;
  const tiles = [0, 1, 2, 3].map((index) => {
    const src = Assets.room(item.art, STAGE_KEYS[index]);
    const mark = index < stage ? " done" : index === stage ? " now" : index === stage + 1 ? " next" : "";
    const cost = index === 0 ? null : item.costs[index - 1];
    const need = cost ? `${fmt(cost.hammers)} hammers${cost.tier ? ` + ${chainName(item.chain, cost.tier)}` : ""}` : "";
    const tick = index < stage ? `<i class="tick">✓</i>` : index === stage + 1 ? `<i class="nexttag">Next</i>` : "";
    return `<div class="stage-row${mark}">
      <div class="stage-icon">${img(src, STAGE_NAMES[index])}${tick}</div>
      <div>
        <b>${STAGE_NAMES[index]}</b>
        ${need ? `<div class="small">${need}</div>` : ""}
      </div>
    </div>`;
  }).join("");
  const next = item.costs[stage];
  let action = "";
  let status = "This one is Perfect.";
  if (next) {
    const ready = canRepair(state, item.id);
    const extra = next.tier ? ` + ${chainName(item.chain, next.tier)}` : "";
    const verb = `Fix It! ${fmt(next.hammers)} Hammers${extra}`;
    status = `You have ${fmt(state.hammers)} hammers.`;
    if (state.hammers < next.hammers) status += ` Needs ${fmt(next.hammers - state.hammers)} more.`;
    if (next.tier) {
      const name = chainName(item.chain, next.tier);
      status += countItemSafe(state, item.chain, next.tier) ? ` You have a ${name} ready.` : ` Needs a ${name}.`;
    }
    action = `<button class="plate ${ready ? "green" : "cream"} xl" ${ready ? 'data-act="ask-repair" data-hl="repair-go"' : "disabled"}><span class="btn-label">${verb}</span></button>`;
  }
  const styles = item.perfect ? `<p class="small center">Perfect Styles: Classic, Floral, Stripes. More styles in the Shop.</p>` : "";
  const tut = tutorialView(state);
  const hideClose = tut && ["ask-repair", "go:board", "open:floorboards", "open:sofa"].includes(tut.act);
  return `<div class="card repair" data-act="stop">
    <div class="card-top">
      <h2>${item.name}</h2>
      ${item.perfect ? `<span class="badge gold">Perfect Piece</span>` : ""}
    </div>
    <p class="small">Current Stage: ${STAGE_NAMES[stage]}</p>
    <div class="stages">${tiles}</div>
    ${styles}
    <p class="status">${status}</p>
    ${action}
    ${hideClose ? "" : `<button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button>`}
  </div>`;
}

function countItemSafe(state, chain, tier) {
  let n = 0;
  for (const cell of state.board) if (cell && !cell.cobweb && cell.chain === chain && cell.tier === tier) n += 1;
  for (const cell of state.storage) if (cell && cell.chain === chain && cell.tier === tier) n += 1;
  return n;
}

function modalHtml(state) {
  const modal = state.modal;
  if (!modal) return "";
  if (modal.type === "repair") return `<div class="scrim" data-act="dismiss">${repairBody(state)}</div>`;
  if (modal.type === "styles") return `<div class="scrim" data-act="dismiss">${stylesBody(state)}</div>`;
  if (modal.type === "chain") return `<div class="scrim" data-act="dismiss">${chainBody(state)}</div>`;
  if (modal.type === "outofpaws") return `<div class="scrim" data-act="dismiss">${outBody(state)}</div>`;
  if (modal.type === "gift") return `<div class="scrim" data-act="dismiss">${giftBody(modal)}</div>`;
  if (modal.type === "treat") return `<div class="scrim">${treatBody()}</div>`;
  if (modal.type === "celebrate") return `<div class="scrim" data-act="dismiss">${celebrateBody(state, modal)}</div>`;
  if (modal.type === "spend") return `<div class="scrim" data-act="dismiss">${spendBody(state)}</div>`;
  if (modal.type === "order") return `<div class="scrim" data-act="dismiss">${orderBody(state)}</div>`;
  if (modal.type === "storage") return `<div class="scrim" data-act="dismiss">${storageBody(state)}</div>`;
  if (modal.type === "need-boost") return `<div class="scrim" data-act="dismiss">${needBoostBody(modal)}</div>`;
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
    <button class="plate green lg" data-act="dismiss"><span class="btn-label">OK</span></button>
  </div></div>`;
}

function spendBody(state) {
  const modal = state.modal;
  let title = modal.title || "Spend this?";
  let icons = "";
  if (modal.cost) {
    const item = SETTINGS.rooms.living.items.find((row) => row.id === modal.itemId);
    const piece = modal.cost.tier && item ? chainName(item.chain, modal.cost.tier) : "";
    title = piece
      ? `Spend ${fmt(modal.cost.hammers)} hammers and a ${piece} on the ${modal.title}?`
      : `Spend ${fmt(modal.cost.hammers)} hammers on the ${modal.title}?`;
    const pieceIcon = piece
      ? `<span class="pay">${img(Assets.chain(item.chain, modal.cost.tier), piece)}<span class="small">${piece}</span></span>`
      : "";
    icons = `<p class="costline">${img(Assets.hammer, "Hammers")}<span class="num">${fmt(modal.cost.hammers)}</span>${pieceIcon}</p>`;
  } else if (modal.price != null) {
    title = `Spend ${fmt(modal.price)} coins on a ${modal.title}?`;
    icons = `<p class="costline">${img(Assets.coin, "Coins")}<span class="num">${fmt(modal.price)}</span></p>`;
  }
  return `<div class="card" data-act="stop">
    <h2>${title}</h2>
    ${icons}
    <button class="plate green lg" data-act="spend-yes" data-hl="spend-yes"><span class="btn-label">Yes</span></button>
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">No</span></button>
  </div>`;
}

function orderBody(state) {
  const modal = state.modal;
  const orders = modal.which === "daily" ? state.daily.orders : state.orders;
  const order = orders && orders[modal.index];
  if (!order) return "";
  const name = spotOf(state, modal.index).name;
  const tiles = order.items.map((ask) => {
    const seen = known(state, ask.chain, ask.tier);
    const name = seen ? chainName(ask.chain, ask.tier) : "New Piece";
    return `<div class="otile"><div class="otile-art">${askIcon(state, ask)}</div><span class="small">${name}</span></div>`;
  }).join("");
  return `<div class="card" data-act="stop">
    <h2 class="order-title">${name} Wants</h2>
    <div class="otiles">${tiles}</div>
    <h3 class="rewards-head">Rewards</h3>
    <div class="reward-row">${payBits(order)}</div>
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

function stylesBody(state) {
  const rows = SETTINGS.rooms.living.items.filter((item) => item.perfect && state.stages[item.id] >= 3).map((item) => {
    const thumbs = SETTINGS.styles.map((style, index) => {
      const src = Assets.room(item.art, "perfect");
      const on = (state.styles[item.id] || 1) === index + 1;
      const recolor = style.id === "classic" ? `src="${src}"` : `src="${src}" data-src="${src}" data-style="${style.id}"`;
      return `<button class="thumb ${on ? "on" : ""}" data-act="set-style" data-id="${item.id}" data-index="${index + 1}" aria-label="${style.name}">
        <img ${recolor} alt="" draggable="false">
        <span class="small">${style.name}</span>
      </button>`;
    }).join("");
    return `<div class="style-row"><h3>${item.name}</h3><div class="thumbs">${thumbs}</div></div>`;
  }).join("");
  return `<div class="card sheet" data-act="stop">
    <h2>Styles</h2>
    ${rows}
    <button class="textlink" data-act="shop-link">Shop For More Styles</button>
    <button class="plate cream lg" data-act="dismiss"><span class="btn-label">Close</span></button>
  </div>`;
}

function chainBody(state) {
  const blocks = ["yarn", "sticks", "paint"].map((id) => {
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
  if (state.boosts.pawpack > 0) {
    top = `<button class="plate cream lg" data-act="use:pawpack"><span class="btn-label">Use Paw Pack</span></button>`;
  } else if (state.pawPackBought < SETTINGS.shop.pawPack.perDay) {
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
  const tut = tutorialView(state);
  if (!tut) return "";
  const btn = tut.btn ? `<button class="plate green lg" data-act="${tut.act}" data-hl="tutor-next"><span class="btn-label">${tut.btn}</span></button>` : "";
  return `<div class="tutor-bubble"><p>${tut.say}</p>${btn}</div>`;
}

function toastHtml(toasts) {
  return `<div class="toasts">${toasts.map((toast) => `<div class="toast">${toast.text}</div>`).join("")}</div>`;
}

function home(state) {
  return `<div class="screen home">
    ${pawPill(state)}
    ${iconBtn(Assets.iconCog, "Settings", "go:settings")}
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
        <button class="homecard daily" data-act="go:daily">${img(Assets.iconDaily, "")}<b>Daily Build</b></button>
        <button class="homecard shop" data-act="go:shop">${img(Assets.iconShop, "")}<b>Shop</b></button>
        <button class="homecard house" data-act="go:house">${img(Assets.iconHome, "")}<b>House</b></button>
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
  else if (step === 3) body = `<div class="mini-hold"><div class="scene">${sceneHtml(state, layout, false)}</div></div><h1>It is a little tired right now.</h1>`;
  else body = `<div class="intro-pair">${img(Assets.classic("ink"), "Ink")}${img(Assets.classic("muffin"), "Muffin")}</div><h1>Let's fix it up together!</h1>`;
  return `<div class="screen intro" data-act="intro-next">
    <div class="intro-bar">${iconBtn(Assets.iconHome, "Home", "go:home")}${iconBtn(Assets.iconCog, "Settings", "go:settings")}</div>
    ${body}
    <p class="small tap">Tap to continue</p>
    <div class="dots">${dots}</div>
  </div>`;
}

function room(state, layout) {
  const done = progressCount(state);
  const total = SETTINGS.rooms.living.items.length * 3;
  const fresh = state.styleNew ? `<i class="newbadge">New</i>` : "";
  return `<div class="screen room">
    ${topBar("Living Room", `<div class="pills">${pill(Assets.hammer, `<span data-bind="hammers">${fmt(state.hammers)}</span>`, 'data-kind="hammers"')}${pill(Assets.coin, `<span data-bind="coins">${fmt(state.coins)}</span>`)}</div>`)}
    <div class="progress-block">
      <div class="bar"><span style="width:${(done / total) * 100}%"></span></div>
      <p class="small">Room Repaired: ${done} of ${total}</p>
    </div>
    <div class="scene-fit"><div class="scene-frame"><div class="scene">${sceneHtml(state, layout, true)}</div></div></div>
    <footer class="dock">
      <button class="plate cream dockbtn" data-act="go:house"><span class="btn-label">House</span></button>
      <button class="plate green play" data-act="go:board"><span class="btn-label">Play</span><span class="goto">Go To Board</span></button>
      <button class="plate cream dockbtn stylebtn" data-act="styles"><span class="btn-label">Style</span>${fresh}</button>
    </footer>
  </div>`;
}

function board(state) {
  const armed = state.armed === "split" ? `<div class="armbar">Tap an item to split it. <button data-act="use:split">Cancel</button></div>` : "";
  return `<div class="screen board">
    ${topBar("", `${pawPill(state)}${pill(Assets.hammer, `<span data-bind="hammers">${fmt(state.hammers)}</span>`)}${pill(Assets.coin, `<span data-bind="coins">${fmt(state.coins)}</span>`)}`)}
    <div class="petstrip">
      ${spotAvatar(state, 0)}
      <div class="orders">${orderCard(state, 0)}${orderCard(state, 1)}</div>
      ${spotAvatar(state, 1)}
    </div>
    <div class="boardwrap"><div class="grid" data-cols="7">${gridHtml(state, "main")}</div></div>
    <div class="baskets">
      ${basketBtn("yarn", SETTINGS.baskets.yarn, true)}
      ${basketBtn("sticks", SETTINGS.baskets.sticks, true)}
      ${basketBtn("paint", SETTINGS.baskets.paint, paintOpen(state))}
      <button class="basket storage" data-hl="storage" data-drop="storage" data-act="storage-open" aria-label="Storage">
        <b>Storage</b>
        <div class="slots">${state.storage.map((cell, i) => `<div class="slot" data-drop="store:${i}" ${cell ? `data-drag="store:${i}"` : ""}>${cell ? img(cell.chain === "wild" ? Assets.boost("wild") : Assets.chain(cell.chain, cell.tier), "") : ""}</div>`).join("")}</div>
      </button>
    </div>
    <div class="boosts">
      ${boostBtn(state, "pawpack", "Paw Pack", "+50 paws")}
      ${boostBtn(state, "split", "Split", "1 to 2")}
      ${boostBtn(state, "wild", "Wild Item", "Any Piece")}
    </div>
    <div class="strip">
      <button class="plate cream stripbtn back" data-act="go:room"><span class="btn-label">Back to Build</span></button>
      <div class="plate cream stripbtn recycle" data-drop="recycle" data-hl="recycle" aria-label="Recycle">${img(Assets.iconRecycle, "Recycle", 'class="ricon"')}</div>
      <button class="plate cream stripbtn" data-act="chain"><span class="btn-label">Recipe Book</span></button>
    </div>
    ${armed}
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
    ${topBar("Shop", pill(Assets.coin, `<span data-bind="coins">${fmt(state.coins)}</span>`))}
    <div class="tabs">${tabs}</div>
    <div class="scroll shop-body">${shopPanel(state)}</div>
  </div>`;
}

function shopPanel(state) {
  const tab = state.shopTab;
  if (tab === "owned") {
    const boosts = ["pawpack", "split", "wild", "retry"].filter((id) => state.boosts[id] > 0).map((id) => {
      const name = { pawpack: "Paw Pack", split: "Split", wild: "Wild Item", retry: "Daily Retry" }[id];
      return `<div class="own-row">${img(Assets.boost(id), name)}<span>${name}</span><b class="num">${state.boosts[id]}</b></div>`;
    }).join("");
    const extras = (state.owned || []).map((id) => `<div class="own-row"><span>${cosmeticName(id)}</span></div>`).join("");
    return boosts || extras ? `${boosts}${extras}` : `<p class="empty">Boosts you pick up will wait here.</p>`;
  }
  if (tab === "boosts" || !tab) {
    return `<div class="shop-grid">
      ${shopCard("pawpack", "Paw Pack", `+${SETTINGS.shop.pawPack.paws} paws`, SETTINGS.shop.pawPack.coins, state.pawPackBought >= SETTINGS.shop.pawPack.perDay ? "Once a day" : "Any time")}
      ${shopCard("split", "Split", "One piece becomes two", SETTINGS.shop.split.coins, "")}
      ${shopCard("wild", "Wild Item", "Merges with anything up to tier 6", SETTINGS.shop.wild.coins, "")}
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
  const done = (state.daily.doneDays || []).length;
  const dots = Array.from({ length: 7 }, (_, index) => `<i class="${index < done ? "on" : ""}"></i>`).join("");
  const gift = done >= 7
    ? `<p class="small center">The week is complete.</p>`
    : `<p class="small center">Each day adds to the week's gift. All 7 days brings the full gift, with a Split and a Paw Pack.</p>`;
  return `<div class="screen board dailyplay">
    ${topBar("Daily Build", pawPill(state))}
    <div class="weekline">
      <div class="weekdots" aria-label="${done} of 7 days">${dots}</div>
      <span class="clock">${img(Assets.iconClock, "")}<span class="small" data-bind="reset">${countdownText()}</span></span>
    </div>
    <div class="petstrip">
      ${spotAvatar(state, 0)}
      <div class="orders">${orderCard(state, 0, "daily")}${orderCard(state, 1, "daily")}</div>
      ${spotAvatar(state, 1)}
    </div>
    <div class="daily-grid">${gridHtml(state, "daily")}</div>
    <button class="basket daily-basket" data-act="basket:xmas">${img(Assets.basket("daily"), SETTINGS.daily.basketName)}<b>${SETTINGS.daily.basketName}</b><span class="cost">${img(Assets.paw, "")}<span class="num">-1</span></span></button>
    ${gift}
  </div>`;
}

function house() {
  const tiles = SETTINGS.house.map((room) => {
    if (room.open) {
      return `<button class="tile wide" data-act="go:room"><span class="mini-sofa"></span><span class="mini-rug"></span><b>Living Room</b></button>`;
    }
    return `<button class="tile locked" data-act="soon:${room.name}">${LOCK}<b>${room.name}</b></button>`;
  }).join("");
  return `<div class="screen paper">
    ${topBar("House")}
    <p class="small center">The bungalow, from the front.</p>
    <div class="plan"><div class="bungalow">${tiles}</div></div>
  </div>`;
}

function settings(state) {
  const muted = !state.sound && !state.music;
  return `<div class="screen paper">
    ${topBar("Settings")}
    <div class="pad settings">
      <button class="setting" data-act="toggle:sound"><span>Sound</span><b>${state.sound ? "On" : "Off"}</b></button>
      <button class="setting" data-act="toggle:music"><span>Music</span><b>${state.music ? "On" : "Off"}</b></button>
      <button class="setting" data-act="mute"><span>Mute</span><b>${muted ? "On" : "Off"}</b></button>
      <p class="small">This is a test save on this device. You can clear it whenever you like.</p>
      <button class="plate cream lg" data-act="ask-reset"><span class="btn-label">Start Again</span></button>
    </div>
  </div>`;
}

export function render(state, layout, toasts = []) {
  let screen = "";
  if (state.screen === "intro") screen = intro(state, layout);
  else if (state.screen === "home") screen = home(state);
  else if (state.screen === "room") screen = room(state, layout);
  else if (state.screen === "board") screen = board(state);
  else if (state.screen === "shop") screen = shop(state);
  else if (state.screen === "daily") screen = daily(state);
  else if (state.screen === "house") screen = house();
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
