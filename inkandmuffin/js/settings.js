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
    // Boxes sit on corners and edges. Each hides a webbed piece.
    // Webs sit one cell inward, never on the outer edge. A few are small prizes.
    boxes: [
      { index: 0, chain: "yarn", tier: 1 },
      { index: 3, chain: "yarn", tier: 2 },
      { index: 6, chain: "sticks", tier: 1 },
      { index: 21, chain: "yarn", tier: 1 },
      { index: 27, chain: "sticks", tier: 1 },
      { index: 35, chain: "sticks", tier: 2 },
      { index: 41, chain: "yarn", tier: 1 },
      { index: 49, chain: "yarn", tier: 1 },
      { index: 52, chain: "sticks", tier: 1 },
      { index: 55, chain: "sticks", tier: 2 },
    ],
    webs: [
      { index: 8, chain: "yarn", tier: 1 },
      { index: 10, chain: "yarn", tier: 2 },
      { index: 12, chain: "sticks", tier: 1 },
      { index: 22, chain: "yarn", tier: 1 },
      { index: 26, chain: "sticks", tier: 2 },
      { index: 36, chain: "yarn", tier: 3 },
      { index: 40, chain: "sticks", tier: 1 },
      { index: 43, chain: "yarn", tier: 1 },
      { index: 45, chain: "sticks", tier: 4 },
      { index: 47, chain: "sticks", tier: 1 },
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
      wallFinish: "paint",
      paintUnlockItem: "picture",
      paintUnlockStage: 1,
      // Room 1 taster. Under Construction is free. Costs are Getting There, Almost Finished, Perfect.
      // Hammers only are tuned here. Board orders, paw return and coin chances stay as they are.
      // Sofa 45, Side Table 65, Bookshelf 90, Rug 85, Pet Bed 110, Picture 80, Curtains 95, Wall 125. Total 695.
      items: [
        { id: "sofa", name: "2 Seater Sofa", art: "sofa", chain: "yarn", pile: "build_pile_wood", anchor: "sofa", unlockAfter: "",
          costs: [{ hammers: 10 }, { hammers: 15, tier: 2 }, { hammers: 20, tier: 3 }] },
        { id: "sidetable", name: "Side Table", art: "sidetable", chain: "sticks", pile: "build_pile_wood", anchor: "sidetable", unlockAfter: "",
          costs: [{ hammers: 15 }, { hammers: 20, tier: 2 }, { hammers: 30, tier: 3 }] },
        { id: "bookshelf", name: "Bookshelf", art: "bookshelf", chain: "sticks", pile: "build_pile_wood", anchor: "bookshelf", unlockAfter: "",
          costs: [{ hammers: 20 }, { hammers: 30, tier: 3 }, { hammers: 40, tier: 4 }] },
        { id: "rug", name: "Rug", art: "rug", chain: "yarn", pile: "build_pile_fabric", anchor: "rug", unlockAfter: "",
          costs: [{ hammers: 20 }, { hammers: 25, tier: 3 }, { hammers: 40, tier: 4 }] },
        { id: "petbed", name: "Pet Bed", art: "petbed", chain: "yarn", pile: "build_pile_fabric", anchor: "petbed", unlockAfter: "",
          costs: [{ hammers: 25 }, { hammers: 35, tier: 3 }, { hammers: 50, tier: 4 }] },
        { id: "picture", name: "Picture", art: "picture", chain: "paint", pile: "build_frame_empty", anchor: "picture", unlockAfter: "",
          costs: [{ hammers: 15 }, { hammers: 25, tier: 2 }, { hammers: 40, tier: 3 }] },
        { id: "curtains", name: "Curtains", art: "curtains", chain: "yarn", pile: "build_curtain_pole", anchor: "window", unlockAfter: "",
          costs: [{ hammers: 20 }, { hammers: 30, tier: 3 }, { hammers: 45, tier: 4 }] },
        { id: "wall", name: "Back Wall", art: "wall", chain: "paint", pile: "wall_construct", anchor: "wall", unlockAfter: "",
          costs: [{ hammers: 25 }, { hammers: 40, tier: 3 }, { hammers: 60, tier: 4 }] },
      ],
    },
  },

  // Later rooms are not separate scenes yet. Costs live here so pacing sims can retune them.
  // Room 2 starts near Room 1's last item (Wall, 125 hammers), then eases up.
  // Rooms 3 and 4 keep climbing. Room 5 is the normal pace. Later rooms copy Room 5.
  pacing: {
    room2: [
      { id: "sofa", name: "2 Seater Sofa", costs: [{ hammers: 40 }, { hammers: 55, tier: 3 }, { hammers: 70, tier: 4 }] },
      { id: "sidetable", name: "Side Table", costs: [{ hammers: 50 }, { hammers: 70, tier: 3 }, { hammers: 90, tier: 4 }] },
      { id: "bookshelf", name: "Bookshelf", costs: [{ hammers: 80 }, { hammers: 120, tier: 4 }, { hammers: 180, tier: 5 }] },
      { id: "rug", name: "Rug", costs: [{ hammers: 90 }, { hammers: 140, tier: 4 }, { hammers: 220, tier: 5 }] },
      { id: "petbed", name: "Pet Bed", costs: [{ hammers: 100 }, { hammers: 160, tier: 5 }, { hammers: 260, tier: 6 }] },
      { id: "picture", name: "Picture", costs: [{ hammers: 80 }, { hammers: 130, tier: 4 }, { hammers: 200, tier: 5 }] },
      { id: "curtains", name: "Curtains", costs: [{ hammers: 90 }, { hammers: 150, tier: 4 }, { hammers: 240, tier: 5 }] },
      { id: "wall", name: "Back Wall", costs: [{ hammers: 120 }, { hammers: 180, tier: 5 }, { hammers: 280, tier: 6 }] },
    ],
    room3: [
      { id: "sofa", costs: [{ hammers: 80 }, { hammers: 140, tier: 4 }, { hammers: 220, tier: 5 }] },
      { id: "sidetable", costs: [{ hammers: 100 }, { hammers: 180, tier: 5 }, { hammers: 280, tier: 6 }] },
      { id: "bookshelf", costs: [{ hammers: 140 }, { hammers: 240, tier: 5 }, { hammers: 400, tier: 6 }] },
      { id: "rug", costs: [{ hammers: 150 }, { hammers: 260, tier: 5 }, { hammers: 420, tier: 6 }] },
      { id: "petbed", costs: [{ hammers: 180 }, { hammers: 300, tier: 6 }, { hammers: 500, tier: 7 }] },
      { id: "picture", costs: [{ hammers: 120 }, { hammers: 220, tier: 5 }, { hammers: 360, tier: 6 }] },
      { id: "curtains", costs: [{ hammers: 150 }, { hammers: 260, tier: 5 }, { hammers: 420, tier: 6 }] },
      { id: "wall", costs: [{ hammers: 180 }, { hammers: 300, tier: 6 }, { hammers: 480, tier: 6 }] },
    ],
    room4: [
      { id: "sofa", costs: [{ hammers: 140 }, { hammers: 240, tier: 5 }, { hammers: 400, tier: 6 }] },
      { id: "sidetable", costs: [{ hammers: 180 }, { hammers: 300, tier: 5 }, { hammers: 500, tier: 6 }] },
      { id: "bookshelf", costs: [{ hammers: 220 }, { hammers: 380, tier: 6 }, { hammers: 700, tier: 7 }] },
      { id: "rug", costs: [{ hammers: 220 }, { hammers: 400, tier: 6 }, { hammers: 720, tier: 7 }] },
      { id: "petbed", costs: [{ hammers: 260 }, { hammers: 460, tier: 6 }, { hammers: 860, tier: 7 }] },
      { id: "picture", costs: [{ hammers: 180 }, { hammers: 320, tier: 5 }, { hammers: 560, tier: 6 }] },
      { id: "curtains", costs: [{ hammers: 220 }, { hammers: 380, tier: 6 }, { hammers: 680, tier: 7 }] },
      { id: "wall", costs: [{ hammers: 240 }, { hammers: 420, tier: 6 }, { hammers: 760, tier: 7 }] },
    ],
    // Normal pace from the garden onward. Later rooms reuse this table.
    room5: [
      { id: "sofa", costs: [{ hammers: 200 }, { hammers: 400, tier: 5 }, { hammers: 700, tier: 6 }] },
      { id: "sidetable", costs: [{ hammers: 250 }, { hammers: 450, tier: 6 }, { hammers: 800, tier: 7 }] },
      { id: "bookshelf", costs: [{ hammers: 300 }, { hammers: 550, tier: 6 }, { hammers: 1000, tier: 7 }] },
      { id: "rug", costs: [{ hammers: 300 }, { hammers: 550, tier: 6 }, { hammers: 1000, tier: 7 }] },
      { id: "petbed", costs: [{ hammers: 350 }, { hammers: 650, tier: 6 }, { hammers: 1200, tier: 7 }] },
      { id: "picture", costs: [{ hammers: 220 }, { hammers: 400, tier: 5 }, { hammers: 700, tier: 6 }] },
      { id: "curtains", costs: [{ hammers: 280 }, { hammers: 500, tier: 6 }, { hammers: 900, tier: 7 }] },
      { id: "wall", costs: [{ hammers: 300 }, { hammers: 500, tier: 6 }, { hammers: 900, tier: 7 }] },
    ],
  },

  roomClear: { paws: 80, coins: 20 },

  chains: {
    yarn: { name: "Yarn", names: ["Yarn Tuft", "Yarn Ball", "Skein", "Knitted Square", "Fabric Roll", "Cushion", "Blanket", "Patchwork Quilt", "Blanket Fort"] },
    sticks: { name: "Sticks", names: ["Twig", "Stick", "Stick Bundle", "Log", "Plank", "Plank Stack", "Wooden Crate", "Workbench", "Muffin's Kennel"] },
    paint: { name: "Paint", names: ["Paint Drop", "Paint Splodge", "Paint Tube", "Small Pot", "Paint Pot", "Big Pot", "Paint Bucket", "Rainbow Bucket"] },
    xmas: { name: "Christmas", names: ["Ribbon", "Bow", "Bauble", "Small Present", "Wrapped Present", "Present Pile", "Christmas Tree"] },
  },

  styles: [
    { id: "cosy", name: "Cosy" },
    { id: "modern", name: "Modern" },
    { id: "rustic", name: "Rustic" },
  ],

  wallKinds: [
    { id: "paint", name: "Paint" },
    { id: "wallpaper", name: "Wallpaper" },
    { id: "tiles", name: "Tiles" },
  ],

  // A treat, not a grind. Owning a style lets you use it on that item in any room, once it is built.
  stylePrices: { cosy: 30, modern: 40, rustic: 50 },

  house: [
    { id: "living", name: "Living Room", open: true },
    { id: "kitchen", name: "Kitchen", open: false },
    { id: "bedroom", name: "Bedroom", open: false },
    { id: "bathroom", name: "Bathroom", open: false },
    { id: "garden", name: "Garden", open: false },
  ],

  shopTabs: [
    { id: "boosts", name: "Boosts", live: true },
    { id: "furniture", name: "Furniture", live: true },
    { id: "walls", name: "Walls", live: true },
    { id: "owned", name: "Owned", live: true },
  ],
};

export const STAGE_NAMES = ["Under Construction", "Getting There", "Almost Finished", "Perfect"];
export const STAGE_KEYS = ["pile", "getting", "almost", "perfect"];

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
