import { chainArt, genTier } from "./settings.js";

// A clear pixel for tiers that have no art yet. Those tiers are never reachable in play.
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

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
Placeholders["img/ui/paint_splat.webp"] = { src: "img/ui/cobweb.webp" };
Placeholders["img/ui/frozen.webp"] = { src: "img/ui/cobweb.webp" };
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
  iconFloorplan: "img/ui/icon_floorplan.webp",
  iconBackToBoard: "img/ui/icon_back_to_board.webp",
  discPadlock: "img/ui/disc_padlock.webp",
  discFloorplan: "img/ui/disc_floorplan.webp",
  zoneStarFilled: "img/ui/zone_star_filled.webp",
  zoneStarEmpty: "img/ui/zone_star_empty.webp",
  bannerFrame: "img/ui/banner_honeywood.webp",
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
    const file = chainArt(id, tier);
    return file ? `img/icons/${file}.webp` : BLANK;
  },
  room(part, stage) {
    return `img/room/${part}_${stage}.webp`;
  },
  basket(id, level = 1) {
    const tier = genTier(id, level);
    if (tier && chainArt(id, tier)) return `img/icons/${chainArt(id, tier)}.webp`;
    return `img/icons/basket_${id}.webp`;
  },
  boost(id) {
    return `img/icons/boost_${id}.webp`;
  },
  // Gift boxes (v46): warm oatmeal box with a deep teal bow. The red gift art (gift_closed, gift_2, gift_3, gift_open) is no longer used.
  giftClosed: "img/icons/gift_small.webp",
  giftOpen: "img/icons/gift_open_box.webp",
  giftAt(tier) {
    return tier >= 2 ? "img/icons/gift_large.webp" : "img/icons/gift_small.webp";
  },
  oddSock: "img/icons/odd_sock.webp",
  sockPair: "img/icons/sock_pair.webp",
  levelBadge: "img/ui/level_badge.webp",
  levelSparkle: "img/ui/level_sparkle.webp",
  xp: "img/ui/icon_xp.webp",
  polaroid: "img/ui/polaroid_frame.webp",
  homeBg: "img/ui/home_bg.webp",
  iconHome: "img/ui/icon_home.webp",
  iconCog: "img/ui/icon_cog.webp",
  iconRecycle: "img/ui/icon_recycle.webp",
  iconRecipe: "img/ui/icon_recipe_book.webp",
  iconShop: "img/ui/icon_shop.webp",
  dustBunny: "img/ui/dust_bunny.webp",
  frozen: "img/ui/frozen.webp",
  boardBg: "img/ui/board_bg.webp",
  cheer(who) { return `img/pets/${who}_cheer.webp`; },
  nap(who) { return `img/pets/${who}_nap.webp`; },
  walk(who) { return `img/pets/${who}_walk.webp`; },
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

export function applyAssetVars() {
  const root = document.documentElement;
  root.style.setProperty("--btn-green", `url("${Assets.btnGreen}")`);
  root.style.setProperty("--btn-cream", `url("${Assets.btnCream}")`);
  root.style.setProperty("--home-bg", `url("${Assets.homeBg}")`);
}
