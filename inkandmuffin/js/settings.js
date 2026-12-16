// Ink & Muffin settings. Every tunable number lives here.
// A sale or a special is a one-line edit. Restart the page after saving.

export const SETTINGS = {
  paw: {
    // One paw is one drop from a basket. Hand plus jar never pass the cap,
    // and the jar gains one paw each refill. A full purse is one busy sitting.
    cap: 36,
    refillSeconds: 48,
    luckyDropChance: 0.12,
    // Jar art steps by how full the jar is, as a fraction of the cap.
    jarSteps: [0, 0.01, 0.34, 0.67],
  },

  hammersPerBase: 6,

  coins: {
    mergeChance: 0.008,
    mergeAmount: 10,
  },

  reveal: {
    minTier: 6,
    // Chains whose early tiers are noted in Recipes without a pop-up.
    quietBelow: { yarn: 4, timber: 4, bluepaint: 4, buttons: 3, fixings: 3, frames: 4, candles: 4 },
    paws: 10,
  },

  // Recycle clears a square. Tier 1 and 2 pay nothing.
  // Tier 3+ returns floor(2^(tier-1) / pawsPer) paws. Tier 6+ also returns a coin.
  recycle: {
    pawsPer: 4,
    coinFromTier: 6,
    coin: 1,
    wildPaws: 5,
    // Recycling any generator pays this many extra Coins, the same for every chain and tier.
    genCoin: 5,
    // The last generator of a chain cannot be recycled. List a chain here to switch that lock off for it. Nothing uses this yet.
    unlockedChains: [],
  },

  storageSlots: 4,

  board: {
    cols: 7,
    rows: 9,
    // Moving boxes are off for now. Flip this to bring them back.
    boxesEnabled: false,
    // Boxes sit on corners and edges. Each hides a webbed piece.
    // Webs sit one cell inward, never on the outer edge. A few are small prizes.
    boxes: [
      { index: 0, chain: "yarn", tier: 1 },
      { index: 3, chain: "yarn", tier: 3 },
      { index: 6, chain: "timber", tier: 1 },
      { index: 21, chain: "yarn", tier: 1 },
      { index: 27, chain: "timber", tier: 1 },
      { index: 35, chain: "timber", tier: 3 },
      { index: 41, chain: "yarn", tier: 1 },
      { index: 49, chain: "yarn", tier: 1 },
      { index: 52, chain: "timber", tier: 1 },
      { index: 55, chain: "timber", tier: 3 },
    ],
  },

  // Zones keyed by number. Players see the name; the game keeps the number. Each zone opens its own floorplan page.
  zones: {
    1: { name: "Our First Home", floorplan: "house", art: "map/zone1_floorplan.webp", fog: "map/zone1_fog_", size: [780, 1076], fogPad: 56 },
  },
  // Display names for zones that are not built yet. Callback pop-ups use these instead of "Zone 2".
  // Books open in Zone 2, so the Reading Hammock says this name. Remove it once that zone has its own entry above.
  zoneNames: { 2: "Bookshop" },

  baskets: {
    yarn: "Yarn Basket",
    timber: "Wood Crate",
    bluepaint: "Blue Paint Bucket",
  },

  orderSlots: 2,

  // Friends can reuse this list. A spot says who is standing there and whether their picture is flipped.
  characters: {
    ink: { id: "ink", name: "Ink" },
    muffin: { id: "muffin", name: "Muffin" },
  },
  // Left spot always asks for 2 items. Right spot always asks for 1.
  // Switched off: the watching pets in the room scene and the boosts feature. Code and art stay in place.
  watchingPets: false,
  boostsEnabled: false,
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
      { until: 0.12, tiers: [3, 5] },
      { until: 0.4, tiers: [4, 6] },
      { until: 0.7, tiers: [5, 7] },
      { until: 1.01, tiers: [6, 8] },
    ],
    bigChance: 0.14,
    timerChance: 0.28,
    timerSeconds: 360,
    basketChance: 0.18,
    bigCoins: 60,
    pieceCoins: 10,
  },

  wildMaxTier: 8,

  shop: {
    pawPack: { coins: 100, paws: 50, perDay: 1 },
    split: { coins: 120 },
    wild: { coins: 400 },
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

  dailyTreat: {
    paws: 100,
  },

  // Each generator drops its main chain and the rare side chain that goes with it, then a higher tier, plus an Odd Sock.
  // The side chain starts at 15 percent for a generator's first tier and gains 5 points for each tier above, up to 30 percent.
  // A generator whose side chain is not open yet drops its main chain only.
  drops: {
    sock: [0, 0, 0],
    side: { first: 0.15, step: 0.05, cap: 0.3 },
    tier3: [0.03, 0.07, 0.12],
    tier2: [0.12, 0.2, 0.26],
    // Finds: a rare third chain with no generator of its own. The share is for a generator's first tier and gains
    // step for each tier above, up to cap. The main chain takes what is left (Yarn Basket: Yarn 77, Buttons 15, Candles 8).
    find: {
      yarn: { chain: "candles", first: 0.08 },
      timber: { chain: "frames", first: 0.06 },
      kitchenware: { chain: "candles", first: 0.08 },
    },
    findStep: 0.01,
    findCap: 0.12,
    // Soft pity: a find that an open room order still needs, not dropped in this many taps, gets its odds multiplied.
    pity: { taps: 30, boost: 1.5 },
  },
  // Side chain tops that open when tapped and spill these pieces (chain, tier) into free squares near them.
  // They need a free square for every piece, else the player is asked to make room.
  openables: {
    fixings: { tier: 6, spill: [["timber", 3], ["fixings", 3], ["frames", 3], ["timber", 2]] },
    buttons: { tier: 6, spill: [["yarn", 3], ["buttons", 3], ["candles", 3], ["yarn", 2]] },
  },
  // How each generator reaches the board. "order": handed over when the order that needs it is placed (Blue Paint, with Wall Paint).
  // "level": gifted by its level, so it arrives inside a large gift box once that level opens (the Kitchen Cupboard).
  // The Seed Tray is in neither list: it is only ever merged from Plants.
  movingBoxes: { bluepaint: "order", kitchenware: "level" },
  // From Zone 1 Level 4 the Wood Crate sometimes drops a Potted Tomato, so the player can merge up a Seed Tray.
  // It stops while a Seed Tray is on the board or in storage.
  seedDrop: { from: "timber", chain: "plants", tier: 4, chance: 0.1 },
  basketChains: {
    yarn: ["yarn", "buttons"],
    timber: ["timber", "fixings"],
    bluepaint: ["bluepaint", "wallpaper"],
    kitchenware: ["kitchenware", "baking"],
    plants: ["plants", "flowers"],
  },
  sockCoins: 4,
  bubble: { chance: 0.1, seconds: 60, coins: 5 },
  level: { merge: 2, order: 14, first: 4, base: 24, step: 12 },
  // Gift boxes. A gift box is placed on player level 3, then every largeEvery levels after that (6, 9, 12, ...).
  // Each of those is a large gift box at largeChance, otherwise the small box. No gift box on the levels in between.
  // The boxes never merge and open with two taps.
  // Each box holds its currency plus items from current open orders: small = one low-tier item, large = one low-tier
  // and one higher-tier item. Low tier is up to lowTier; higher tier sits above it, up to highTier and one below the ask.
  // With no open order, the items come from the chains of the board's generators instead.
  giftBox: {
    largeChance: 0.15,
    largeEvery: 3,
    small: { paws: 8, coins: 0 },
    large: { paws: 6, coins: 16 },
    lowTier: 2,
    highTier: 4,
  },
  // Zone 1 rooms, one per level. Item ids are unique across rooms, so one stages map holds every room.
  // A room is finished, and the next level opens, once every piece is built except callbacks still waiting on a later chain.
  // callback: needs a chain from a later level.
  // disc: hammer position in scene pixels (390 x 634). scene: backdrops and layers in draw order, back to front;
  // in each group the first art whose pieces are all built is drawn. Art boxes are in art pixels (630 x 1024).
  rooms: {
    living: {
      name: "Living Room",
      level: 1,
      wallFinish: "paint",
      paintUnlockItem: "wall",
      paintUnlockStage: 1,
      folder: "z1/living",
      layers: {painting: [76, 242, 95, 114], lamp: [19, 347, 94, 331], bookcase: [456, 243, 164, 439], sofa: [57, 481, 484, 266], sofa_cushions_muffin: [57, 481, 484, 266], rug: [0, 652, 630, 270], rug_table: [0, 652, 630, 270], rug_table_candles: [0, 603, 630, 319]},
      scene: {
        backs: [[["curtains"],"bg_curtains"],[["wall"],"bg_painted"],[[],"bg_plain"]],
        layers: [
          [[["painting"],"painting"]],
          [[["bookcase"],"bookcase"]],
          [[["lamp"],"lamp"]],
          [[["sofa","cushions"],"sofa_cushions_muffin"],[["sofa"],"sofa"]],
          [[["rug","table"],"rug_table_candles"],[["rug"],"rug"]],
        ],
      },
      items: [
        { id: "sofa", name: "Sofa", art: "z1/living/sofa_cushions_muffin", unlockAfter: "", disc: { x: 185, y: 371 }, needs: [{ chain: "timber", tier: 3 }, { chain: "timber", tier: 3 }, { chain: "yarn", tier: 3 }] },
        { id: "rug", name: "Rug", art: "z1/living/rug_table_candles", unlockAfter: "sofa", disc: { x: 68, y: 545 }, needs: [{ chain: "yarn", tier: 3 }, { chain: "yarn", tier: 3 }] },
        { id: "wall", name: "Wall Paint", caption: "Fresh Paint", art: "z1/living/bg_painted", unlockAfter: "sofa", disc: { x: 195, y: 65 }, needs: [{ chain: "bluepaint", tier: 3 }, { chain: "bluepaint", tier: 3 }] },
        { id: "curtains", name: "Curtains", art: "z1/living/bg_curtains", unlockAfter: "wall", disc: { x: 145, y: 155 }, needs: [{ chain: "yarn", tier: 4 }, { chain: "yarn", tier: 4 }, { chain: "buttons", tier: 1 }] },
        { id: "cushions", name: "Cushions", art: "z1/living/sofa_cushions_muffin", unlockAfter: "curtains", disc: { x: 102, y: 347 }, needs: [{ chain: "yarn", tier: 4 }, { chain: "buttons", tier: 2 }] },
        { id: "painting", name: "Painting", art: "z1/living/painting", unlockAfter: "wall", disc: { x: 76, y: 185 }, needs: [{ chain: "bluepaint", tier: 4 }, { chain: "frames", tier: 3 }, { chain: "timber", tier: 3 }] },
        { id: "bookcase", name: "Bookcase", art: "z1/living/bookcase", unlockAfter: "painting", disc: { x: 333, y: 286 }, needs: [{ chain: "timber", tier: 6 }, { chain: "timber", tier: 5 }, { chain: "fixings", tier: 2 }, { chain: "fixings", tier: 2 }] },
        { id: "lamp", name: "Lamp", art: "z1/living/lamp", unlockAfter: "wall", disc: { x: 41, y: 317 }, needs: [{ chain: "yarn", tier: 5 }, { chain: "bluepaint", tier: 4 }] },
        { id: "table", name: "Coffee Table", art: "z1/living/rug_table_candles", unlockAfter: "rug", disc: { x: 195, y: 470 }, needs: [{ chain: "timber", tier: 4 }, { chain: "timber", tier: 4 }, { chain: "candles", tier: 3 }, { chain: "fixings", tier: 1 }] },
      ],
    },
    kitchen: {
      name: "Kitchen",
      level: 2,
      folder: "z1/kitchen",
      layers: {shelf: [46, 191, 145, 145], shelf_candles: [46, 191, 145, 145], herb: [246, 350, 150, 72], cupboards: [154, 125, 474, 514], range: [2, 357, 192, 285], table: [243, 400, 313, 389], table_bread: [243, 400, 313, 389], table_jug: [243, 400, 313, 389], table_bread_jug: [243, 400, 313, 389], chairs_ink: [70, 487, 536, 375]},
      scene: {
        backs: [[["kit_curt"],"bg_curtains"],[["kit_wall"],"bg_painted"],[[],"bg_plain"]],
        layers: [
          [[["kit_shelf"],"shelf_candles"]],
          [[["kit_herb"],"herb"]],
          [[["kit_cup"],"cupboards"]],
          [[["kit_range"],"range"]],
          [[["kit_table","kit_bread","kit_jug"],"table_bread_jug"],[["kit_table","kit_bread"],"table_bread"],[["kit_table","kit_jug"],"table_jug"],[["kit_table"],"table"]],
          [[["kit_chair"],"chairs_ink"]],
        ],
      },
      items: [
        { id: "kit_wall", name: "Wall Paint", caption: "Fresh Paint", art: "z1/kitchen/bg_painted", unlockAfter: "", disc: { x: 59, y: 68 }, needs: [{ chain: "bluepaint", tier: 4 }, { chain: "bluepaint", tier: 4 }] },
        { id: "kit_curt", name: "Curtains", art: "z1/kitchen/bg_curtains", unlockAfter: "kit_wall", disc: { x: 143, y: 167 }, needs: [{ chain: "yarn", tier: 5 }, { chain: "buttons", tier: 3 }] },
        { id: "kit_herb", name: "Herb Box", art: "z1/kitchen/herb", unlockAfter: "kit_curt", callback: true, disc: { x: 199, y: 238 }, needs: [{ chain: "plants", tier: 2 }, { chain: "plants", tier: 2 }] },
        { id: "kit_shelf", name: "Tea Shelf", art: "z1/kitchen/shelf_candles", unlockAfter: "kit_wall", disc: { x: 73, y: 163 }, needs: [{ chain: "kitchenware", tier: 2 }, { chain: "kitchenware", tier: 2 }, { chain: "timber", tier: 3 }, { chain: "candles", tier: 3 }] },
        { id: "kit_cup", name: "Cupboards", art: "z1/kitchen/cupboards", unlockAfter: "", disc: { x: 322, y: 155 }, needs: [{ chain: "kitchenware", tier: 4 }, { chain: "timber", tier: 5 }, { chain: "fixings", tier: 3 }] },
        { id: "kit_range", name: "Range Cooker", art: "z1/kitchen/range", unlockAfter: "kit_cup", disc: { x: 61, y: 310 }, needs: [{ chain: "timber", tier: 6 }, { chain: "kitchenware", tier: 5 }, { chain: "baking", tier: 3 }, { chain: "bluepaint", tier: 5 }] },
        { id: "kit_table", name: "Kitchen Table", art: "z1/kitchen/table_bread_jug", unlockAfter: "kit_cup", disc: { x: 266, y: 427 }, needs: [{ chain: "timber", tier: 5 }, { chain: "fixings", tier: 2 }] },
        { id: "kit_chair", name: "Chairs", art: "z1/kitchen/chairs_ink", unlockAfter: "kit_table", disc: { x: 350, y: 396 }, needs: [{ chain: "timber", tier: 4 }, { chain: "yarn", tier: 4 }] },
        { id: "kit_bread", name: "Fresh Bread", art: "z1/kitchen/table_bread_jug", unlockAfter: "kit_table", disc: { x: 223, y: 328 }, needs: [{ chain: "baking", tier: 3 }, { chain: "baking", tier: 3 }, { chain: "kitchenware", tier: 3 }] },
        { id: "kit_jug", name: "Jug Of Flowers", art: "z1/kitchen/table_bread_jug", unlockAfter: "kit_table", callback: true, disc: { x: 277, y: 291 }, needs: [{ chain: "flowers", tier: 2 }, { chain: "kitchenware", tier: 3 }] },
      ],
    },
    bedroom: {
      name: "Bedroom",
      level: 3,
      folder: "z1/bedroom",
      layers: {mirror: [111, 250, 77, 132], wardrobe: [0, 145, 122, 533], bed: [38, 398, 556, 409], bed_quilt_ink: [38, 398, 556, 409], bedside: [480, 412, 122, 238], bedside_lamp: [480, 412, 122, 238], bedside_candles: [480, 412, 122, 238], bedside_lamp_candles: [480, 412, 122, 238], rug: [28, 723, 602, 241], rug_dogbed: [28, 723, 602, 241], dogbed: [298, 723, 332, 234]},
      scene: {
        backs: [[["bed_curt"],"bg_curtains"],[["bed_wall"],"bg_wallpaper"],[[],"bg_plain"]],
        layers: [
          [[["bed_mirror"],"mirror"]],
          [[["bed_ward"],"wardrobe"]],
          [[["bed_side","bed_lamp"],"bedside_lamp_candles"],[["bed_side"],"bedside_candles"]],
          [[["bed_bed","bed_quilt"],"bed_quilt_ink"],[["bed_bed"],"bed"]],
          [[["bed_rug","bed_muffin"],"rug_dogbed"],[["bed_rug"],"rug"],[["bed_muffin"],"dogbed"]],
        ],
      },
      items: [
        { id: "bed_wall", name: "Wallpaper", caption: "Fresh Wallpaper", art: "z1/bedroom/bg_wallpaper", unlockAfter: "", disc: { x: 279, y: 74 }, needs: [{ chain: "wallpaper", tier: 2 }, { chain: "wallpaper", tier: 2 }, { chain: "bluepaint", tier: 4 }] },
        { id: "bed_curt", name: "Curtains", art: "z1/bedroom/bg_curtains", unlockAfter: "bed_wall", disc: { x: 145, y: 167 }, needs: [{ chain: "yarn", tier: 5 }, { chain: "wallpaper", tier: 3 }] },
        { id: "bed_ward", name: "Wardrobe", art: "z1/bedroom/wardrobe", unlockAfter: "bed_curt", disc: { x: 38, y: 248 }, needs: [{ chain: "timber", tier: 6 }, { chain: "timber", tier: 6 }, { chain: "fixings", tier: 4 }, { chain: "wallpaper", tier: 3 }, { chain: "bluepaint", tier: 5 }] },
        { id: "bed_mirror", name: "Mirror", art: "z1/bedroom/mirror", unlockAfter: "bed_ward", disc: { x: 92, y: 196 }, needs: [{ chain: "frames", tier: 4 }, { chain: "bluepaint", tier: 6 }, { chain: "fixings", tier: 2 }] },
        { id: "bed_bed", name: "Bed", art: "z1/bedroom/bed_quilt_ink", unlockAfter: "", disc: { x: 260, y: 291 }, needs: [{ chain: "timber", tier: 5 }, { chain: "timber", tier: 5 }, { chain: "fixings", tier: 2 }] },
        { id: "bed_quilt", name: "Quilt", art: "z1/bedroom/bed_quilt_ink", unlockAfter: "bed_bed", disc: { x: 186, y: 396 }, needs: [{ chain: "yarn", tier: 5 }, { chain: "yarn", tier: 5 }, { chain: "buttons", tier: 3 }] },
        { id: "bed_muffin", name: "Muffin's Bed", art: "z1/bedroom/rug_dogbed", unlockAfter: "bed_quilt", disc: { x: 282, y: 514 }, needs: [{ chain: "yarn", tier: 6 }, { chain: "timber", tier: 4 }] },
        { id: "bed_side", name: "Bedside Table", art: "z1/bedroom/bedside_lamp_candles", unlockAfter: "bed_bed", disc: { x: 335, y: 347 }, needs: [{ chain: "timber", tier: 5 }, { chain: "candles", tier: 3 }, { chain: "fixings", tier: 3 }] },
        { id: "bed_lamp", name: "Bedside Lamp", art: "z1/bedroom/bedside_lamp_candles", unlockAfter: "bed_side", disc: { x: 331, y: 288 }, needs: [{ chain: "bluepaint", tier: 4 }, { chain: "kitchenware", tier: 2 }] },
        { id: "bed_rug", name: "Bedroom Rug", art: "z1/bedroom/rug_dogbed", unlockAfter: "bed_bed", disc: { x: 124, y: 520 }, needs: [{ chain: "yarn", tier: 4 }, { chain: "yarn", tier: 4 }, { chain: "buttons", tier: 2 }] },
      ],
    },
    garden: {
      name: "Garden",
      level: 4,
      folder: "z1/garden",
      layers: {washing: [408, 423, 146, 101], birdhouse: [550, 436, 74, 178], arch: [210, 302, 210, 306], tree: [0, 120, 246, 497], tree_hammock: [0, 120, 246, 497], path: [98, 612, 269, 339], path_lantern: [98, 612, 269, 339], flowerbed: [0, 598, 234, 236], veg: [360, 594, 270, 130], bench: [435, 639, 195, 311]},
      scene: {
        backs: [[["gar_fence"],"bg_painted"],[[],"bg_plain"]],
        layers: [
          [[["gar_wash"],"washing"]],
          [[["gar_bird"],"birdhouse"]],
          [[["gar_rose"],"arch"]],
          [[["gar_apple","gar_ham"],"tree_hammock"],[["gar_apple"],"tree"]],
          [[["gar_path"],"path_lantern"]],
          [[["gar_flower"],"flowerbed"]],
          [[["gar_veg"],"veg"]],
          [[["gar_bench"],"bench"]],
        ],
      },
      items: [
        { id: "gar_fence", name: "Fence Paint", caption: "Fresh Paint", art: "z1/garden/bg_painted", unlockAfter: "", disc: { x: 279, y: 334 }, needs: [{ chain: "bluepaint", tier: 5 }, { chain: "bluepaint", tier: 5 }] },
        { id: "gar_wash", name: "Washing Line", art: "z1/garden/washing", unlockAfter: "gar_fence", disc: { x: 297, y: 285 }, needs: [{ chain: "yarn", tier: 6 }, { chain: "buttons", tier: 3 }] },
        { id: "gar_bird", name: "Bird House", art: "z1/garden/birdhouse", unlockAfter: "gar_fence", disc: { x: 363, y: 322 }, needs: [{ chain: "timber", tier: 4 }, { chain: "fixings", tier: 2 }, { chain: "bluepaint", tier: 3 }] },
        { id: "gar_rose", name: "Rose Arch", art: "z1/garden/arch", unlockAfter: "gar_bird", disc: { x: 195, y: 223 }, needs: [{ chain: "timber", tier: 6 }, { chain: "flowers", tier: 3 }, { chain: "flowers", tier: 3 }] },
        { id: "gar_path", name: "Path", art: "z1/garden/path_lantern", unlockAfter: "", disc: { x: 142, y: 514 }, needs: [{ chain: "timber", tier: 5 }, { chain: "timber", tier: 5 }, { chain: "candles", tier: 4 }, { chain: "fixings", tier: 3 }] },
        { id: "gar_flower", name: "Flower Bed", art: "z1/garden/flowerbed", unlockAfter: "gar_path", disc: { x: 56, y: 446 }, needs: [{ chain: "plants", tier: 2 }, { chain: "plants", tier: 2 }, { chain: "flowers", tier: 1 }] },
        { id: "gar_veg", name: "Veg Patch", art: "z1/garden/veg", unlockAfter: "gar_flower", disc: { x: 310, y: 405 }, needs: [{ chain: "plants", tier: 5 }, { chain: "kitchenware", tier: 4 }] },
        { id: "gar_apple", name: "Apple Tree", art: "z1/garden/tree_hammock", unlockAfter: "gar_flower", disc: { x: 68, y: 186 }, needs: [{ chain: "plants", tier: 5 }, { chain: "plants", tier: 5 }, { chain: "plants", tier: 5 }, { chain: "timber", tier: 6 }, { chain: "timber", tier: 6 }] },
        { id: "gar_ham", name: "Reading Hammock", art: "z1/garden/tree_hammock", unlockAfter: "gar_apple", callback: true, disc: { x: 77, y: 322 }, needs: [{ chain: "books", tier: 1 }, { chain: "yarn", tier: 6 }] },
        { id: "gar_bench", name: "Bench", art: "z1/garden/bench", unlockAfter: "gar_path", disc: { x: 337, y: 495 }, needs: [{ chain: "timber", tier: 6 }, { chain: "bluepaint", tier: 5 }] },
      ],
    },
  },

  // Later rooms are not separate scenes yet. Costs live here so pacing sims can retune them.
  // Room 2 starts near Room 1's last item (Wall, 125 hammers), then eases up.
  // Rooms 3 and 4 keep climbing. Room 5 is the normal pace. Later rooms copy Room 5.
  pacing: {
    room2: [
      { id: "sofa", name: "2 Seater Sofa", costs: [{ hammers: 40 }, { hammers: 55, tier: 4 }, { hammers: 70, tier: 5 }] },
      { id: "sidetable", name: "Side Table", costs: [{ hammers: 50 }, { hammers: 70, tier: 4 }, { hammers: 90, tier: 5 }] },
      { id: "bookshelf", name: "Bookshelf", costs: [{ hammers: 80 }, { hammers: 120, tier: 5 }, { hammers: 180, tier: 5 }] },
      { id: "rug", name: "Rug", costs: [{ hammers: 90 }, { hammers: 140, tier: 5 }, { hammers: 220, tier: 5 }] },
      { id: "petbed", name: "Pet Bed", costs: [{ hammers: 100 }, { hammers: 160, tier: 5 }, { hammers: 260, tier: 6 }] },
      { id: "picture", name: "Picture", costs: [{ hammers: 80 }, { hammers: 130, tier: 5 }, { hammers: 200, tier: 5 }] },
      { id: "curtains", name: "Curtains", costs: [{ hammers: 90 }, { hammers: 150, tier: 5 }, { hammers: 240, tier: 5 }] },
      { id: "wall", name: "Back Wall", costs: [{ hammers: 120 }, { hammers: 180, tier: 5 }, { hammers: 280, tier: 6 }] },
    ],
    room3: [
      { id: "sofa", costs: [{ hammers: 80 }, { hammers: 140, tier: 5 }, { hammers: 220, tier: 5 }] },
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
  // The one reward for finishing a zone (every non-callback piece built). The card and the grant both read this object.
  // Change a number here, or add another kind (coins, energy, gift), and nothing else needs editing.
  // 120 paws is one and a half times the room-clear paw gift (80), and well under the four room gifts together.
  zoneReward: { paws: 120 },

  // Every finish-sequence timing, in milliseconds. The room hold, the page fade,
  // the floorplan drop and the map glide all read this and nothing else.
  transitions: {
    roomHold: 500,
    fadeOut: 380,
    fadeIn: 380,
    settle: 700,
    fogLift: 1200,
    hammerPause: 300,
    hammerDrop: 660,
    hammerBounce: 620,
    spark: 700,
    ringMove: 620,
    pulse: 1150,
    glide: 1400,
    cardPause: 400,
    cardIn: 420,
    revealPause: 500,
    fogFade: 1200,
    hammerStagger: 280,
    banner: 2200,
    starLead: 500,
    starStep: 600,
    starPop: 550,
    starSpark: 60,
  },

  chains: {
    // Chains follow planning/plan-data.js. art holds the icon file per tier; null means no art yet, so that tier is held back.
    // A main chain's tiers from gen upward are its generators: merging up the tier below makes one.
    yarn: { name: "Yarn", kind: "main", gen: 7, unlock: { area: 1, level: 1 }, names: ["Yarn Tuft", "Yarn Ball", "Skein", "Knitted Square", "Fabric Roll", "Fabric Bundle", "Yarn Basket", "Knitting Bag", "Spinning Wheel", "Sewing Machine"], art: ["yarn_1", "yarn_2", "yarn_3", "yarn_4", "yarn_5", "fabric_bundle", "basket_yarn", "gen_knitting_bag", "gen_spinning_wheel", "gen_sewing_machine"] },
    buttons: { name: "Buttons", kind: "side", of: "yarn", unlock: { area: 1, level: 1 }, names: ["Button", "Pair Of Buttons", "Spool Of Thread", "Button Jar", "Pincushion", "Sewing Tin"], art: ["buttons_1", "buttons_2", "buttons_3", "buttons_4", "buttons_5", "buttons_6"] },
    timber: { name: "Timber", kind: "main", gen: 7, unlock: { area: 1, level: 1 }, names: ["Twig", "Stick", "Stick Bundle", "Log", "Plank", "Plank Stack", "Wood Crate", "Workbench", "Log Store"], art: ["sticks_1", "sticks_2", "sticks_3", "sticks_4", "sticks_5", "sticks_6", "basket_sticks", "sticks_9", "gen_log_store"] },
    fixings: { name: "Fixings", kind: "side", of: "timber", unlock: { area: 1, level: 1 }, names: ["Nail", "Screw", "Hinge", "Bracket", "Jar Of Screws", "Toolbox"], art: ["fixings_1", "fixings_2", "fixings_3", "fixings_4", "fixings_5", "fixings_6"] },
    bluepaint: { name: "Blue Paint", kind: "main", gen: 7, unlock: { area: 1, level: 1 }, names: ["Blue Paint Drop", "Blue Paint Splodge", "Blue Paint Tube", "Blue Spray Can", "Blue Paint Pot", "Brush Set", "Blue Paint Bucket", "Painter's Trolley", "Paint Mixer"], art: ["bluepaint_1", "bluepaint_2", "bluepaint_3", "bluepaint_4", "bluepaint_5", "gen_brush_set", "bluepaint_6", "gen_painters_trolley", "gen_paint_mixer"] },
    wallpaper: { name: "Wallpaper", kind: "side", of: "bluepaint", unlock: { area: 1, level: 3 }, names: ["Wallpaper Scrap", "Pattern Swatch", "Wallpaper Roll", "Roll Bundle", "Paste Brush", "Pasting Table"], art: ["wallpaper_scrap", "wallpaper_pattern_swatch", "wallpaper_roll", "wallpaper_roll_bundle", "wallpaper_paste_brush", "wallpaper_pasting_table"] },
    kitchenware: { name: "Kitchenware", kind: "main", gen: 6, unlock: { area: 1, level: 2 }, names: ["Teacup", "Mug", "Teapot", "Mixing Bowl", "Dinner Plate", "Kitchen Cupboard", "Pots And Pans", "Range Cooker"], art: ["kitchenware_teacup", "kitchenware_mug", "kitchenware_teapot", "kitchenware_mixing_bowl", "kitchenware_dinner_plate", "gen_kitchen_cupboard", "gen_pots_and_pans", "gen_range_cooker"] },
    baking: { name: "Baking", kind: "side", of: "kitchenware", unlock: { area: 1, level: 2 }, names: ["Butter Dish", "Flour Bag", "Dough", "Cake Tin", "Loaf Tin", "Bread Loaf"], art: ["baking_butter_dish", "baking_flour_bag", "baking_dough", "baking_cake_tin", "baking_loaf_tin", "baking_bread_loaf"] },
    plants: { name: "Plants", kind: "main", gen: 6, unlock: { area: 1, level: 4 }, names: ["Seedling", "Herb Pot", "Lettuce", "Potted Tomato", "Veg Trug", "Seed Tray", "Potting Bench", "Garden Shed"], art: ["plants_seedling", "plants_herb_pot", "plants_lettuce", "plants_potted_tomato", "plants_veg_trug", "gen_seed_tray", "gen_potting_bench", "gen_garden_shed"] },
    flowers: { name: "Flowers", kind: "side", of: "plants", unlock: { area: 1, level: 4 }, names: ["Daisy", "Posy", "Tulip Bunch", "Rose Bunch", "Hanging Basket", "Flower Barrow"], art: ["flowers_daisy", "flowers_posy", "flowers_tulip_bunch", "flowers_rose_bunch", "flowers_hanging_basket", "flowers_flower_barrow"] },
    frames: { name: "Frames", kind: "find", unlock: { area: 1, level: 1 }, names: ["Postcard", "Photo Print", "Small Frame", "Large Frame", "Wall Mirror", "Gallery Wall"], art: ["frames_postcard", "frames_photo_print", "frames_small_frame", "frames_large_frame", "frames_wall_mirror", "frames_gallery_wall"] },
    candles: { name: "Candles", kind: "find", unlock: { area: 1, level: 1 }, names: ["Tea Light", "Candle", "Candle Trio", "Lantern", "Candelabra"], art: ["candles_tea_light", "candles_candle", "candles_candle_trio", "candles_lantern", "candles_candelabra"] },
    books: { name: "Books", kind: "main", gen: 6, unlock: { area: 2, level: 1 }, names: ["Storybook", "Picture Book", "Novel", "Book Stack", "Book Bundle", "Shelf Of Books", "Book Chest", "Bookcase"], art: [null, null, null, null, null, null, null, null] },
    writing: { name: "Writing", kind: "side", of: "books", unlock: { area: 2, level: 1 }, names: ["Pencil", "Bookmark", "Notebook", "Reading Glasses", "Writing Set"], art: [null, null, null, null, null] },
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
    { id: "furniture", name: "Furniture", live: true },
    { id: "walls", name: "Walls", live: true },
    { id: "owned", name: "Owned", live: true },
  ],
};


// The room on screen now. state.js keeps it in step with state.roomId.
export const ROOM = { id: "living" };
export const ROOM_IDS = ["living", "kitchen", "bedroom", "garden"];

export function roomById(id = ROOM.id) {
  return SETTINGS.rooms[id] || SETTINGS.rooms.living;
}

export function roomItems(id = ROOM.id) {
  return roomById(id).items;
}

export function allItems() {
  return ROOM_IDS.flatMap((id) => SETTINGS.rooms[id].items);
}

export function roomOfItem(id) {
  return ROOM_IDS.find((room) => SETTINGS.rooms[room].items.some((item) => item.id === id)) || "";
}

export function itemNeeds(item) {
  return item && Array.isArray(item.needs) ? item.needs : [];
}

export function builtCount(stages, id = ROOM.id) {
  return roomItems(id).filter((item) => (stages[item.id] ?? 0) >= 3).length;
}

export function itemById(id) {
  return allItems().find((item) => item.id === id);
}

// How far the player has reached in each zone. A chain opens only when its own zone has reached its level.
// Finishing one zone never opens another zone's chains (see state.js setReached).
export const REACHED = { area: 1, level: 1, zones: { 1: 1 } };

// A callback piece waits while any chain its order asks for has not arrived yet.
export function callbackWaiting(item) {
  return waitingChains(item).length > 0;
}

export function waitingChains(item) {
  if (!item || !item.callback) return [];
  return [...new Set(itemNeeds(item).map((need) => need.chain).filter((chain) => !chainOpen(chain)))];
}

// Where a waiting chain arrives, for the locked hammer line.
// Same zone as the piece: that zone's room at the chain's level. Another zone: the zone's display name.
export function chainArrives(chain, fromZone) {
  const unlock = (SETTINGS.chains[chain] || {}).unlock || { area: 1, level: 1 };
  const zoneId = Number(unlock.area) || 1;
  const level = Number(unlock.level) || 1;
  const room = ROOM_IDS.map((id) => SETTINGS.rooms[id]).find((row) => (Number(row.zone) || 1) === zoneId && Number(row.level) === level);
  const origin = fromZone == null ? zoneId : (Number(fromZone) || 1);
  if (origin === zoneId && room) return `The ${room.name}`;
  const named = SETTINGS.zones[zoneId];
  if (named && named.name) return named.name;
  const extra = SETTINGS.zoneNames && SETTINGS.zoneNames[zoneId];
  if (extra) return extra;
  return room ? room.name : "";
}

// Open only once the player has reached this chain's own zone and level. Another zone's progress does not count.
export function chainOpen(id) {
  const chain = SETTINGS.chains[id];
  if (!chain || !chain.unlock) return true;
  const zone = Number(chain.unlock.area) || 1;
  const level = Number(chain.unlock.level) || 1;
  const got = Number(REACHED.zones && REACHED.zones[zone]) || 0;
  return got >= level;
}

export function chainArt(id, tier) {
  const chain = SETTINGS.chains[id];
  if (!chain) return null;
  if (!chain.art) return `${id}_${tier}`;
  return chain.art[tier - 1] || null;
}

// Highest tier reachable by merging. For a main chain that is its first generator tier.
export function chainMax(chain) {
  const def = SETTINGS.chains[chain];
  if (!def) return 1;
  if (!def.art) return def.names.length;
  let top = 0;
  while (top < def.names.length && def.art[top]) top += 1;
  return def.gen ? Math.min(top, def.gen) : top;
}

// How many generator tiers of a chain have art, so can be reached.
export function genLevels(chain) {
  const def = SETTINGS.chains[chain];
  if (!def || !def.gen || !def.art) return 0;
  let n = 0;
  while (def.gen - 1 + n < def.names.length && def.art[def.gen - 1 + n]) n += 1;
  return n;
}

export function genTier(chain, level = 1) {
  const def = SETTINGS.chains[chain];
  return def && def.gen ? def.gen + Math.max(1, level) - 1 : 0;
}

// Generators have their own discovery record (state.genSeen, keyed "chain:level"), apart from state.discovered, which holds
// the highest ordinary tier of each chain. A generator's tier number sits above every ordinary tier of its chain, so sharing
// the one record would unlock the whole chain below it.
export function genKey(chain, level = 1) {
  return `${chain}:${Math.max(1, level)}`;
}

export function genKnown(state, chain, level = 1) {
  return !!(state && state.genSeen && state.genSeen[genKey(chain, level)]);
}

export function genName(chain, level = 1) {
  const tier = genTier(chain, level);
  if (tier) return chainName(chain, tier);
  return SETTINGS.baskets[chain] || "Basket";
}

// Share of a generator's drops that come from its side chain, by generator level (1 = its first tier).
export function sideRate(level = 1) {
  const row = SETTINGS.drops.side;
  return Math.min(row.cap, row.first + row.step * (Math.max(1, level) - 1));
}

// A generator's rare find (a chain with no generator), and its share by generator level. Null when it has none or it is not open.
export function findFor(gen, level = 1) {
  const row = (SETTINGS.drops.find || {})[gen];
  if (!row || !chainOpen(row.chain)) return null;
  const rate = Math.min(SETTINGS.drops.findCap, row.first + SETTINGS.drops.findStep * (Math.max(1, level) - 1));
  return { chain: row.chain, rate };
}

// Where a chain's pieces come from, for the Recipe Book title: the first generator of each generator family that drops it.
// Only generators count (never tins or openables). Main chains come from their own generators, side chains from the main chain's
// generators (basketChains), and finds from the generators that list them in drops.find. Empty when no generator makes the chain.
export function chainSources(id) {
  const out = [];
  for (const [gen, def] of Object.entries(SETTINGS.chains)) {
    if (!def.gen) continue;
    const drops = id === gen || SETTINGS.chains[id].of === gen || (SETTINGS.basketChains[gen] || []).includes(id) || (SETTINGS.drops.find || {})[gen]?.chain === id;
    if (drops) out.push(chainName(gen, def.gen));
  }
  return out;
}

// A side chain top tier that opens when tapped (Toolbox, Sewing Tin).
export function openableOf(cell) {
  if (!cell || cell.kind || !cell.chain || cell.cobweb) return null;
  const row = (SETTINGS.openables || {})[cell.chain];
  return row && row.tier === cell.tier ? row : null;
}

export function dropChains(gen) {
  return (SETTINGS.basketChains[gen] || [gen]).filter(chainOpen);
}

export function chainName(chain, tier) {
  return SETTINGS.chains[chain].names[tier - 1] || "Piece";
}

export function baseCount(tier) {
  return 2 ** (tier - 1);
}

export function fmt(n) {
  const value = Math.floor(Number(n));
  return (Number.isFinite(value) && value > 0 ? value : 0).toLocaleString("en-US");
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
