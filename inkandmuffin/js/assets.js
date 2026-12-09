// Every image the game draws is named here. Swap files, not call sites.
// Final art keeps the filenames from the art drop.

export const Assets = {
  logo: "img/ui/logo.webp",
  paw: "img/ui/icon_paw.webp",
  hammer: "img/ui/icon_hammer.webp",
  coin: "img/ui/icon_coin.webp",
  btnGreen: "img/ui/btn_green.webp",
  btnCream: "img/ui/btn_cream.webp",

  // Glass centre inside the window canvas (same point on every state).
  windowGlass: { x: 0.501, y: 0.469 },
  // Classic pets have a little empty canvas under the feet.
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

export function applyAssetVars() {
  const root = document.documentElement;
  root.style.setProperty("--btn-green", `url("${Assets.btnGreen}")`);
  root.style.setProperty("--btn-cream", `url("${Assets.btnCream}")`);
  root.style.setProperty("--home-bg", `url("${Assets.homeBg}")`);
}
