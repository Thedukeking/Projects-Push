// Every image the game draws is named here. Swap files, not call sites.
// Final art keeps these filenames. Missing files fall back through Placeholders
// until the painted files are dropped in beside them.

const WALLPAPER = "contrast(1.15) saturate(1.35) hue-rotate(300deg)";
const TILES = "contrast(1.2) saturate(0.7) hue-rotate(90deg)";

function roomFile(name) {
  return `img/room/${name}.webp`;
}

// Real Build 4 files are in img/. These remain until wallpaper and tile art arrives.
export const Placeholders = {};
// Temporary stand-ins until the painted Build 7 files arrive.
Placeholders["img/ui/icon_daily_build.webp"] = { src: "img/ui/icon_daily.webp" };
Placeholders["img/ui/paint_splat.webp"] = { src: "img/ui/cobweb.webp" };
Placeholders["img/ui/frozen.webp"] = { src: "img/ui/cobweb.webp" };
Placeholders["img/icons/snow_1.webp"] = { src: "img/icons/ginger_1.webp" };
Placeholders["img/icons/snow_2.webp"] = { src: "img/icons/ginger_2.webp" };
Placeholders["img/icons/snow_3.webp"] = { src: "img/icons/ginger_3.webp" };
Placeholders["img/icons/snow_4.webp"] = { src: "img/icons/ginger_4.webp" };
Placeholders["img/icons/snow_5.webp"] = { src: "img/icons/ginger_5.webp" };
Placeholders["img/icons/snow_6.webp"] = { src: "img/icons/ginger_6.webp" };
Placeholders["img/icons/basket_snow.webp"] = { src: "img/icons/basket_ginger.webp" };
Placeholders["img/room/room_xmas_wreath.webp"] = { src: "img/room/picture_style_cosy.webp" };
Placeholders["img/room/room_xmas_rug.webp"] = { src: "img/room/rug_style_cosy.webp" };
Placeholders["img/room/room_xmas_petbed.webp"] = { src: "img/room/petbed_style_cosy.webp" };
Placeholders["img/ui/item_xmas_wreath.webp"] = { src: "img/icons/xmas_7.webp" };
Placeholders["img/ui/item_xmas_rug.webp"] = { src: "img/icons/xmas_7.webp" };
Placeholders["img/ui/item_xmas_petbed.webp"] = { src: "img/icons/xmas_7.webp" };
Placeholders["map/map_base.webp"] = { src: "img/ui/home_bg.webp" };
Placeholders["map/fog_edge.webp"] = { src: "img/ui/outline_wide.webp" };
for (const room of ["living", "kitchen", "bedroom", "bathroom", "garden"]) {
  Placeholders[`map/mist_${room}.webp`] = { src: "img/ui/outline_square.webp" };
}
for (const style of ["cosy", "modern", "rustic"]) {
  Placeholders[roomFile(`wall_wallpaper_${style}`)] = { src: roomFile("wall_style_cosy"), filter: WALLPAPER };
  Placeholders[roomFile(`wall_tiles_${style}`)] = { src: roomFile("wall_style_cosy"), filter: TILES };
}

export const Assets = {
  logo: "img/ui/logo.webp",
  paw: "img/ui/icon_paw.webp",
  hammer: "img/ui/icon_hammer.webp",
  pawBag: "img/icons/boost_pawpack.webp",
  roomHouse: "img/ui/room_house.webp",
  recipeBook: "img/ui/recipe_book.webp",
  storageBox: "img/ui/storage_box.webp",
  recycleBin: "img/ui/recycle_bin.webp",
  coin: "img/ui/icon_coin.webp",
  iconStyle: "img/ui/icon_style.webp",
  iconCamera: "img/ui/icon_camera.webp",
  iconMap: "img/ui/icon_map.webp",
  giftBasket: "img/ui/gift_basket.webp",
  outline(kind) {
    return `img/ui/outline_${kind}.webp`;
  },
  btnGreen: "img/ui/btn_green.webp",
  btnCream: "img/ui/btn_cream.webp",

  windowGlass: { x: 0.501, y: 0.469 },
  classicFeet: 0.9417,

  avatar(who, face) {
    return `img/pets/${who}_${face}.webp`;
  },
  classic(who) {
    return `img/pets/${who}_classic.webp`;
  },
  petBack(who) {
    return `img/icons/pet_${who}_back.webp`;
  },
  chain(id, tier) {
    const file = id === "paint" ? "bluepaint" : id;
    return `img/icons/${file}_${tier}.webp`;
  },
  room(part, stage) {
    return `img/room/${part}_${stage}.webp`;
  },
  basket(id, level = 1) {
    const file = id === "xmas" ? "daily" : id;
    if ((file === "yarn" || file === "sticks" || file === "paint") && level >= 2) {
      return `img/icons/basket_${file}_${Math.min(3, level)}.webp`;
    }
    return `img/icons/basket_${file}.webp`;
  },
  boost(id) {
    return `img/icons/boost_${id}.webp`;
  },
  giftClosed: "img/icons/gift_closed.webp",
  giftOpen: "img/icons/gift_open.webp",
  giftAt(tier) {
    if (tier >= 3) return "img/icons/gift_3.webp";
    if (tier === 2) return "img/icons/gift_2.webp";
    return "img/icons/gift_closed.webp";
  },
  oddSock: "img/icons/odd_sock.webp",
  sockPair: "img/icons/sock_pair.webp",
  cover(name) {
    return `img/ui/${name}.webp`;
  },
  level: "img/ui/icon_level.webp",
  boardXmas: "img/ui/board_bg_xmas.webp",
  homeBg: "img/ui/home_bg.webp",
  iconHome: "img/ui/icon_home.webp",
  iconCog: "img/ui/icon_cog.webp",
  iconRecycle: "img/ui/icon_recycle.webp",
  iconRecipe: "img/ui/icon_recipe_book.webp",
  iconShop: "img/ui/icon_shop.webp",
  iconDaily: "img/ui/icon_daily.webp",
  iconDailyBuild: "img/ui/icon_daily_build.webp",
  dustBunny: "img/ui/dust_bunny.webp",
  frozen: "img/ui/frozen.webp",
  boardBg: "img/ui/board_bg.webp",
  cheer(who) { return `img/pets/${who}_cheer.webp`; },
  nap(who) { return `img/pets/${who}_nap.webp`; },
  walk(who) { return `img/pets/${who}_walk.webp`; },
  iconClock: "img/ui/icon_clock.webp",
  iconLockBox: "img/ui/icon_lock_box.webp",
  cobweb: "img/ui/cobweb.webp",
  dailyTreat: "img/ui/daily_treat.webp",
  burst: "img/ui/burst.webp",
  jar(level) {
    return `img/ui/jar_${level}.webp`;
  },
};

export function artAttrs(path) {
  const ph = Placeholders[path];
  if (!ph) return `src="${path}"`;
  const filter = ph.filter ? ` data-fallback-filter="${ph.filter}"` : "";
  return `src="${path}" data-fallback="${ph.src}"${filter} onerror="if(!this.dataset.fell&&this.dataset.fallback){this.dataset.fell='1';if(this.dataset.fallbackFilter)this.style.filter=this.dataset.fallbackFilter;this.src=this.dataset.fallback;}"`;
}

export function pilePath(item) {
  return roomFile(item.pile);
}

export function stagePath(item, stage) {
  if (stage === 1) return roomFile(`${item.art}_getting`);
  if (stage === 2) return roomFile(`${item.art}_almost`);
  return "";
}

export function stylePath(item, styleKey) {
  const raw = styleKey || "cosy";
  if (item.art === "wall" && raw.includes(":")) {
    const [kind, name] = raw.split(":");
    if (kind === "paint") return roomFile(`wall_style_${name}`);
    return roomFile(`wall_${kind}_${name}`);
  }
  const name = raw.split(":").pop();
  return roomFile(`${item.art}_style_${name}`);
}

const FESTIVE = {
  tree: "img/room/room_xmas_tree.webp",
  wreath: "img/room/room_xmas_wreath.webp",
  "festive-rug": "img/room/room_xmas_rug.webp",
  "xmas-bed": "img/room/room_xmas_petbed.webp",
};

export function piecePath(item, stage, styleKey) {
  if (stage == null) return "";
  if (String(styleKey || "").startsWith("reward:")) {
    const id = String(styleKey).slice(7);
    return FESTIVE[id] || stylePath(item, "cosy");
  }
  if (stage === 0) return pilePath(item);
  if (stage === 1 || stage === 2) return stagePath(item, stage);
  return stylePath(item, styleKey || "cosy");
}

export function outlinePath(item) {
  return stylePath(item, item.id === "wall" ? "paint:cosy" : "cosy");
}

export function applyAssetVars() {
  const root = document.documentElement;
  root.style.setProperty("--btn-green", `url("${Assets.btnGreen}")`);
  root.style.setProperty("--btn-cream", `url("${Assets.btnCream}")`);
  root.style.setProperty("--home-bg", `url("${Assets.homeBg}")`);
}
