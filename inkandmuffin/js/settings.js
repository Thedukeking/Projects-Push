// Ink & Muffin settings. Every tunable number lives here.
// A sale or a special is a one-line edit. Restart the page after saving.

export const SETTINGS = {
  paw: {
    cap: 200,
    refillSeconds: 75,
    luckyDropChance: 0.15,
    // Jar art steps by how full the jar is, as a fraction of the cap.
    jarSteps: [0, 0.01, 0.34, 0.67],
  },

  hammersPerBase: 6,

  coins: {
    mergeChance: 0.008,
    mergeAmount: 10,
  },

  rewards: {
    perfectPaws: 30,
    perfectCoins: 20,
  },

  reveal: {
    minTier: 6,
    paws: 10,
  },

  // Recycle clears a square. Tier 1 and 2 pay nothing.
  // Tier 3+ returns floor(2^(tier-1) / pawsPer) paws. Tier 6+ also returns a coin.
  recycle: {
    pawsPer: 4,
    coinFromTier: 6,
    coin: 1,
    wildPaws: 5,
  },

  storageSlots: 4,

  board: {
    cols: 7,
    rows: 8,
    // 14 locked squares: boxes, plus a few cobwebbed pieces beside them.
    boxes: [1, 5, 8, 12, 15, 19, 22, 26, 29, 33],
    webs: [
      { index: 2, chain: "yarn", tier: 1 },
      { index: 9, chain: "sticks", tier: 1 },
      { index: 16, chain: "yarn", tier: 2 },
      { index: 23, chain: "sticks", tier: 1 },
    ],
  },

  baskets: {
    yarn: "Yarn Basket",
    sticks: "Wood Crate",
    paint: "Paint Tin",
  },

  orderSlots: 2,

  // Friends can reuse this list. A spot says who is standing there and whether their picture is flipped.
  characters: {
    ink: { id: "ink", name: "Ink" },
    muffin: { id: "muffin", name: "Muffin" },
  },
  // Left spot always asks for 2 items. Right spot always asks for 1.
  orderSpots: [
    { items: 2 },
    { items: 1 },
  ],
  defaultCast: [
    { id: "ink", mirror: false },
    { id: "muffin", mirror: false },
  ],

  orders: {
    inkCount: 2,
    muffinCount: 1,
    pawsBackPerBase: 2,
    coinChance: 0.25,
    coinAmount: 15,
    bands: [
      { until: 0.12, tiers: [3, 4] },
      { until: 0.4, tiers: [4, 5] },
      { until: 0.7, tiers: [5, 6] },
      { until: 1.01, tiers: [5, 7] },
    ],
  },

  wildMaxTier: 6,

  shop: {
    pawPack: { coins: 100, paws: 50, perDay: 1 },
    split: { coins: 120 },
    wild: { coins: 400 },
    dailyRetry: { coins: 30 },
  },

  // Flip to true when cosmetics go on sale. Tabs unlock from this flag.
  cosmeticsEnabled: false,
  cosmetics: {
    hats: [
      { id: "beanie", name: "Beanie", coins: 1000 },
      { id: "flower", name: "Flower Crown", coins: 2000 },
      { id: "straw", name: "Straw Hat", coins: 2000 },
      { id: "party", name: "Party Hat", coins: 3500 },
      { id: "winter", name: "Winter Hat", coins: 3500 },
      { id: "crown", name: "Gold Crown", coins: 7000 },
    ],
    baskets: [
      { id: "basket-skin", name: "Basket Skin", coins: 1500 },
    ],
    effects: [
      { id: "merge-effect", name: "Merge Effect", coins: 1200 },
    ],
    boards: [
      { id: "board-theme", name: "Board Theme", coins: 3000 },
    ],
    styles: [
      { id: "style-extra", name: "Extra Style", coins: 1500 },
      { id: "style-premium", name: "Premium Pattern", coins: 2500 },
    ],
  },

  daily: {
    cols: 6,
    rows: 6,
    chain: "xmas",
    basketName: "Christmas Basket",
    treeTier: 7,
    treeDays: 2,
    highTier: [5, 6],
    midTier: [3, 4],
    inkCount: 2,
    muffinCount: 1,
    orderReward: { paws: 16, coins: 2 },
    // Full gift at 7 days. Fewer days still pay a share of the paws and coins.
    weekReward: { paws: 300, coins: 40, boosts: ["split", "pawpack"] },
  },

  dailyTreat: {
    paws: 100,
  },

  tutorial: {
    firstOrderHammers: 100,
  },

  rooms: {
    living: {
      name: "Living Room",
      // Later rooms can copy this block and raise costs by about 30%.
      paintUnlockItem: "picture",
      paintUnlockStage: 1,
      items: [
        { id: "floorboards", name: "Floorboards", art: "floor", chain: "sticks", perfect: false, unlockAfter: "",
          costs: [{ hammers: 100 }, { hammers: 200, tier: 4 }, { hammers: 300, tier: 5 }] },
        { id: "window", name: "Window And Curtains", art: "window", chain: "yarn", perfect: false, unlockAfter: "",
          costs: [{ hammers: 100 }, { hammers: 200, tier: 4 }, { hammers: 500, tier: 6 }] },
        { id: "sidetable", name: "Side Table", art: "sidetable", chain: "sticks", perfect: false, unlockAfter: "",
          costs: [{ hammers: 200 }, { hammers: 300, tier: 5 }, { hammers: 700, tier: 6 }] },
        { id: "picture", name: "Picture", art: "picture", chain: "paint", perfect: false, unlockAfter: "",
          costs: [{ hammers: 200 }, { hammers: 300, tier: 4 }, { hammers: 500, tier: 5 }] },
        { id: "wall", name: "Back Wall", art: "wall", chain: "paint", perfect: false, unlockAfter: "picture",
          costs: [{ hammers: 200 }, { hammers: 300, tier: 4 }, { hammers: 500, tier: 5 }] },
        { id: "bookshelf", name: "Bookshelf", art: "bookshelf", chain: "sticks", perfect: false, unlockAfter: "wall",
          costs: [{ hammers: 200 }, { hammers: 400, tier: 5 }, { hammers: 1000, tier: 7 }] },
        { id: "sofa", name: "Sofa", art: "sofa", chain: "yarn", perfect: true, unlockAfter: "",
          costs: [{ hammers: 300 }, { hammers: 500, tier: 5 }, { hammers: 1000, tier: 5 }] },
        { id: "rug", name: "Rug", art: "rug", chain: "yarn", perfect: true, unlockAfter: "bookshelf",
          costs: [{ hammers: 300 }, { hammers: 500, tier: 5 }, { hammers: 1000, tier: 7 }] },
        { id: "petbed", name: "Pet Bed", art: "petbed", chain: "yarn", perfect: true, unlockAfter: "rug",
          costs: [{ hammers: 300 }, { hammers: 600, tier: 6 }, { hammers: 1200, tier: 7 }] },
      ],
    },
  },

  chains: {
    yarn: { name: "Yarn", names: ["Yarn Tuft", "Yarn Ball", "Skein", "Knitted Square", "Fabric Roll", "Cushion", "Blanket", "Patchwork Quilt", "Blanket Fort"] },
    sticks: { name: "Sticks", names: ["Twig", "Stick", "Stick Bundle", "Log", "Plank", "Plank Stack", "Wooden Crate", "Workbench", "Muffin's Kennel"] },
    paint: { name: "Paint", names: ["Paint Drop", "Paint Splodge", "Paint Tube", "Small Pot", "Paint Pot", "Big Pot", "Paint Bucket", "Rainbow Bucket"] },
    xmas: { name: "Christmas", names: ["Ribbon", "Bow", "Bauble", "Small Present", "Wrapped Present", "Present Pile", "Christmas Tree"] },
  },

  styles: [
    { id: "classic", name: "Classic" },
    { id: "floral", name: "Floral" },
    { id: "stripes", name: "Stripes" },
  ],

  house: [
    { id: "living", name: "Living Room", open: true },
    { id: "kitchen", name: "Kitchen", open: false },
    { id: "bedroom", name: "Bedroom", open: false },
    { id: "bathroom", name: "Bathroom", open: false },
    { id: "porch", name: "Porch", open: false },
  ],

  shopTabs: [
    { id: "boosts", name: "Boosts", live: true },
    { id: "hats", name: "Hats", live: false, group: "hats" },
    { id: "baskets", name: "Baskets", live: false, group: "baskets" },
    { id: "effects", name: "Effects", live: false, group: "effects" },
    { id: "boards", name: "Boards", live: false, group: "boards" },
    { id: "styles", name: "Styles", live: false, group: "styles" },
    { id: "owned", name: "Owned", live: true },
  ],
};

export const STAGE_NAMES = ["Tatty", "Fixed", "Cosy", "Perfect"];
export const STAGE_KEYS = ["tatty", "fixed", "cosy", "perfect"];

export function roomItems() {
  return SETTINGS.rooms.living.items;
}

export function itemById(id) {
  return roomItems().find((item) => item.id === id);
}

export function chainMax(chain) {
  return SETTINGS.chains[chain].names.length;
}

export function chainName(chain, tier) {
  return SETTINGS.chains[chain].names[tier - 1] || "Piece";
}

export function baseCount(tier) {
  return 2 ** (tier - 1);
}

export function fmt(n) {
  return Math.round(n).toLocaleString("en-US");
}

export function ymd(time = Date.now()) {
  const d = new Date(time);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function yesterday(time = Date.now()) {
  return ymd(time - 86400000);
}
