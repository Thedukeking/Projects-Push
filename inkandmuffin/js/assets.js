// Every image the game draws is named here. Swap files, not call sites.
// Final art keeps these filenames. Missing files fall back through Placeholders
// until the painted files are dropped in beside them.

const BUILD_ITEMS = ["sofa", "sidetable", "bookshelf", "rug", "petbed", "picture", "curtains", "wall"];

// Curtains have no painted stand-in yet, so they borrow the window until their own files arrive.
const STAND_IN = {
  sofa: "sofa",
  sidetable: "sidetable",
  bookshelf: "bookshelf",
  rug: "rug",
  petbed: "petbed",
  picture: "picture",
  curtains: "window",
  wall: "wall",
};

const PILES = {
  build_pile_wood: "sofa_tatty",
  build_pile_fabric: "rug_tatty",
  build_frame_empty: "picture_tatty",
  build_curtain_pole: "window_tatty",
  wall_base: "wall_tatty",
};

const MODERN = "hue-rotate(198deg) saturate(1.2)";
const RUSTIC = "sepia(0.55) saturate(0.82) hue-rotate(-8deg)";
const WALLPAPER = "contrast(1.15) saturate(1.35) hue-rotate(300deg)";
const TILES = "contrast(1.2) saturate(0.7) hue-rotate(90deg)";

function roomFile(name) {
  return `img/room/${name}.webp`;
}

export const Placeholders = {};

for (const item of BUILD_ITEMS) {
  const base = STAND_IN[item];
  Placeholders[roomFile(`${item}_getting`)] = { src: roomFile(`${base}_fixed`) };
  Placeholders[roomFile(`${item}_almost`)] = { src: roomFile(`${base}_cosy`) };
  Placeholders[roomFile(`${item}_style_cosy`)] = { src: roomFile(`${base}_perfect`) };
  Placeholders[roomFile(`${item}_style_modern`)] = { src: roomFile(`${base}_perfect`), filter: MODERN };
  Placeholders[roomFile(`${item}_style_rustic`)] = { src: roomFile(`${base}_perfect`), filter: RUSTIC };
}

for (const [name, file] of Object.entries(PILES)) {
  Placeholders[roomFile(name)] = { src: roomFile(file) };
}

Placeholders[roomFile("window_bare")] = { src: roomFile("window_perfect") };

for (const style of ["cosy", "modern", "rustic"]) {
  Placeholders[roomFile(`wall_wallpaper_${style}`)] = { src: roomFile("wall_perfect"), filter: WALLPAPER };
  Placeholders[roomFile(`wall_tiles_${style}`)] = { src: roomFile("wall_perfect"), filter: TILES };
}

Placeholders["img/ui/icon_style.webp"] = { src: "img/ui/icon_hammer.webp", filter: "hue-rotate(265deg) saturate(1.45)" };
Placeholders["img/ui/icon_eye.webp"] = { src: "img/ui/icon_paw.webp", filter: "grayscale(0.2) brightness(0.85)" };

export const Assets = {
  logo: "img/ui/logo.webp",
  paw: "img/ui/icon_paw.webp",
  hammer: "img/ui/icon_hammer.webp",
  coin: "img/ui/icon_coin.webp",
  iconStyle: "img/ui/icon_style.webp",
  iconEye: "img/ui/icon_eye.webp",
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
    return `img/icons/${id}_${tier}.webp`;
  },
  room(part, stage) {
    return `img/room/${part}_${stage}.webp`;
  },
  basket(id) {
    return `img/icons/basket_${id}.webp`;
  },
  boost(id) {
    return `img/icons/boost_${id}.webp`;
  },
  giftClosed: "img/icons/gift_closed.webp",
  giftOpen: "img/icons/gift_open.webp",
  homeBg: "img/ui/home_bg.webp",
  iconHome: "img/ui/icon_home.webp",
  iconCog: "img/ui/icon_cog.webp",
  iconRecycle: "img/ui/icon_recycle.webp",
  iconShop: "img/ui/icon_shop.webp",
  iconDaily: "img/ui/icon_daily.webp",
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

export function piecePath(item, stage, styleKey) {
  if (stage == null) return "";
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
