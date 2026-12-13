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

  rewards: {
    perfectPaws: 30,
    perfectCoins: 20,
  },

  reveal: {
    minTier: 6,
    // Chains whose early tiers are noted in Recipes without a pop-up.
    quietBelow: { yarn: 4, timber: 4, bluepaint: 4, buttons: 3, fixings: 3 },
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
    rows: 9,
    // One cover file per board. coverTint is a hue in degrees for a later board. Empty keeps the file's own colours.
    cover: "cover_heart_mustard",
    coverTint: "",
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
    webs: [
      { index: 8, chain: "yarn", tier: 1 },
      { index: 10, chain: "yarn", tier: 3 },
      { index: 14, chain: "timber", tier: 1 },
      { index: 16, chain: "yarn", tier: 1 },
      { index: 20, chain: "timber", tier: 3 },
      { index: 26, chain: "yarn", tier: 1 },
      { index: 32, chain: "timber", tier: 1 },
    ],
  },

  baskets: {
    yarn: "Yarn Basket",
    timber: "Wood Crate",
    bluepaint: "Brush Set",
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

  // Weekly Challenge is off for now. Flip this to bring the menu entry back.
  weeklyEnabled: false,
  // Daily Build and its Christmas chains are switched off. Code and art stay in place.
  dailyEnabled: false,

  daily: {
    cols: 7,
    rows: 9,
    cover: "cover_heart_mustard",
    coverTint: "",
    chains: ["xmas", "ginger", "snow"],
    streakDays: 5,
    weekLength: 7,
    orderReward: { paws: 16, coins: 2 },
    reward: "tree",
    presents: 0,
  },

  dailyTreat: {
    paws: 100,
  },

  tutorial: {
    enabled: false,
    firstOrderHammers: 100,
  },

  // Each generator drops its main chain and the rare side chain that goes with it, then a higher tier, plus an Odd Sock.
  // The side chain starts at 15 percent for a generator's first tier and gains 5 points for each tier above, up to 30 percent.
  // A generator whose side chain is not open yet drops its main chain only.
  drops: {
    sock: [0, 0, 0],
    side: { first: 0.15, step: 0.05, cap: 0.3 },
    tier3: [0.03, 0.07, 0.12],
    tier2: [0.12, 0.2, 0.26],
  },
  basketChains: {
    yarn: ["yarn", "buttons"],
    timber: ["timber", "fixings"],
    bluepaint: ["bluepaint", "wallpaper"],
    kitchenware: ["kitchenware", "baking"],
    plants: ["plants", "flowers"],
    xmas: ["xmas"],
    ginger: ["ginger"],
    snow: ["snow"],
  },
  sockCoins: 4,
  bubble: { chance: 0.1, seconds: 60, coins: 5 },
  level: { merge: 2, order: 14, first: 4, base: 24, step: 12, paws: 10, coins: 18 },
  gifts: {
    1: { paws: 8 },
    2: { coins: 16 },
    3: { coins: 40, paws: 6 },
  },
  rooms: {
    living: {
      name: "Living Room",
      wallFinish: "paint",
      paintUnlockItem: "wall",
      buildTarget: 7,
      layers: {sofa: [52, 417, 505, 257], sofa_cushions_muffin: [52, 417, 505, 257], rug: [0, 618, 630, 406], rug_table: [0, 574, 630, 450], rug_table_teapot: [0, 547, 630, 477], bookcase: [461, 202, 167, 402], bookcase_vase: [461, 150, 167, 454], painting: [76, 209, 92, 100], lamp: [15, 300, 103, 296]},
      paintUnlockStage: 1,
      // Area 1 Level 1. One painted look per piece, stacked over the backdrop.
      // Each piece is one order on the main board. needs is the full order, as planned.
      items: [
        { id: "sofa", name: "Sofa", art: "lr/sofa", unlockAfter: "", needs: [{ chain: "timber", tier: 3 }, { chain: "timber", tier: 3 }, { chain: "yarn", tier: 3 }, { chain: "buttons", tier: 1 }] },
        { id: "rug", name: "Rug", art: "lr/rug", unlockAfter: "sofa", needs: [{ chain: "yarn", tier: 3 }, { chain: "yarn", tier: 3 }] },
        { id: "wall", name: "Wall Paint", art: "lr/bg_painted", unlockAfter: "sofa", needs: [{ chain: "bluepaint", tier: 3 }, { chain: "bluepaint", tier: 3 }] },
        { id: "lamp", name: "Lamp", art: "lr/lamp", unlockAfter: "sofa", needs: [{ chain: "yarn", tier: 5 }, { chain: "bluepaint", tier: 4 }] },
        { id: "table", name: "Coffee Table", art: "lr/rug_table", unlockAfter: "rug", needs: [{ chain: "timber", tier: 4 }, { chain: "timber", tier: 4 }, { chain: "fixings", tier: 1 }] },
        { id: "cushions", name: "Cushions", art: "lr/sofa_cushions_muffin", unlockAfter: "rug", needs: [{ chain: "yarn", tier: 4 }, { chain: "yarn", tier: 4 }, { chain: "buttons", tier: 1 }] },
        { id: "painting", name: "Painting", art: "lr/painting", unlockAfter: "wall", needs: [{ chain: "bluepaint", tier: 4 }, { chain: "timber", tier: 4 }] },
        { id: "bookcase", name: "Bookcase", art: "lr/bookcase", unlockAfter: "wall", needs: [{ chain: "timber", tier: 6 }, { chain: "timber", tier: 5 }, { chain: "fixings", tier: 2 }, { chain: "fixings", tier: 2 }] },
        // Callbacks: these need pieces from later rooms, so they stay closed for now.
        { id: "vase", name: "Vase of Flowers", art: "lr/bookcase_vase", unlockAfter: "bookcase", needs: [{ chain: "flowers", tier: 2 }, { chain: "bluepaint", tier: 4 }] },
        { id: "teapot", name: "Teapot", art: "lr/rug_table_teapot", unlockAfter: "table", needs: [{ chain: "kitchenware", tier: 3 }] },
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

  chains: {
    // Chains follow planning/plan-data.js. art holds the icon file per tier; null means no art yet, so that tier is held back.
    // A main chain's tiers from gen upward are its generators: merging up the tier below makes one.
    yarn: { name: "Yarn", kind: "main", gen: 7, unlock: { area: 1, level: 1 }, names: ["Yarn Tuft", "Yarn Ball", "Skein", "Knitted Square", "Fabric Roll", "Fabric Bundle", "Yarn Basket", "Knitting Bag", "Spinning Wheel", "Sewing Machine"], art: ["yarn_1", "yarn_2", "yarn_3", "yarn_4", "yarn_5", "fabric_bundle", "basket_yarn", "gen_knitting_bag", "gen_spinning_wheel", "gen_sewing_machine"] },
    buttons: { name: "Buttons", kind: "side", of: "yarn", unlock: { area: 1, level: 1 }, names: ["Button", "Pair Of Buttons", "Spool Of Thread", "Button Jar", "Pincushion", "Sewing Tin"], art: ["buttons_1", "buttons_2", "buttons_3", "buttons_4", "buttons_5", "buttons_6"] },
    timber: { name: "Timber", kind: "main", gen: 7, unlock: { area: 1, level: 1 }, names: ["Twig", "Stick", "Stick Bundle", "Log", "Plank", "Plank Stack", "Wood Crate", "Workbench", "Log Store"], art: ["sticks_1", "sticks_2", "sticks_3", "sticks_4", "sticks_5", "sticks_6", "basket_sticks", "sticks_9", "gen_log_store"] },
    fixings: { name: "Fixings", kind: "side", of: "timber", unlock: { area: 1, level: 1 }, names: ["Nail", "Screw", "Hinge", "Bracket", "Jar Of Screws", "Toolbox"], art: ["fixings_1", "fixings_2", "fixings_3", "fixings_4", "fixings_5", "fixings_6"] },
    bluepaint: { name: "Blue Paint", kind: "main", gen: 7, unlock: { area: 1, level: 1 }, names: ["Blue Paint Drop", "Blue Paint Splodge", "Blue Paint Tube", "Blue Spray Can", "Blue Paint Pot", "Blue Paint Bucket", "Brush Set", "Painter's Trolley", "Paint Mixer"], art: ["bluepaint_1", "bluepaint_2", "bluepaint_3", "bluepaint_4", "bluepaint_5", "bluepaint_6", "basket_paint", "gen_painters_trolley", "gen_paint_mixer"] },
    wallpaper: { name: "Wallpaper", kind: "side", of: "bluepaint", unlock: { area: 1, level: 3 }, names: ["Wallpaper Scrap", "Pattern Swatch", "Wallpaper Roll", "Roll Bundle", "Paste Brush", "Pasting Table"], art: ["wallpaper_scrap", "wallpaper_pattern_swatch", "wallpaper_roll", "wallpaper_roll_bundle", "wallpaper_paste_brush", "wallpaper_pasting_table"] },
    kitchenware: { name: "Kitchenware", kind: "main", gen: 6, unlock: { area: 1, level: 2 }, names: ["Teacup", "Mug", "Teapot", "Mixing Bowl", "Dinner Plate", "Kitchen Cupboard", "Pots And Pans", "Range Cooker"], art: ["kitchenware_teacup", "kitchenware_mug", "kitchenware_teapot", "kitchenware_mixing_bowl", "kitchenware_dinner_plate", "gen_kitchen_cupboard", "gen_pots_and_pans", "gen_range_cooker"] },
    baking: { name: "Baking", kind: "side", of: "kitchenware", unlock: { area: 1, level: 2 }, names: ["Butter Dish", "Flour Bag", "Dough", "Cake Tin", "Loaf Tin", "Bread Loaf"], art: ["baking_butter_dish", "baking_flour_bag", "baking_dough", "baking_cake_tin", "baking_loaf_tin", "baking_bread_loaf"] },
    plants: { name: "Plants", kind: "main", gen: 6, unlock: { area: 1, level: 4 }, names: ["Seedling", "Herb Pot", "Lettuce", "Potted Tomato", "Veg Trug", "Seed Tray", "Potting Bench", "Garden Shed"], art: ["plants_seedling", "plants_herb_pot", "plants_lettuce", "plants_potted_tomato", "plants_veg_trug", "gen_seed_tray", "gen_potting_bench", "gen_garden_shed"] },
    flowers: { name: "Flowers", kind: "side", of: "plants", unlock: { area: 1, level: 4 }, names: ["Daisy", "Posy", "Tulip Bunch", "Rose Bunch", "Hanging Basket", "Flower Barrow"], art: ["flowers_daisy", "flowers_posy", "flowers_tulip_bunch", "flowers_rose_bunch", "flowers_hanging_basket", "flowers_flower_barrow"] },
    books: { name: "Books", kind: "main", gen: 6, unlock: { area: 2, level: 1 }, names: ["Storybook", "Picture Book", "Novel", "Book Stack", "Book Bundle", "Shelf Of Books", "Book Chest", "Bookcase"], art: [null, null, null, null, null, null, null, null] },
    writing: { name: "Writing", kind: "side", of: "books", unlock: { area: 2, level: 1 }, names: ["Pencil", "Bookmark", "Notebook", "Reading Glasses", "Writing Set"], art: [null, null, null, null, null] },
    xmas: { name: "Christmas", names: ["Ribbon", "Bow", "Bauble", "Candy Cane", "Christmas Stocking", "Small Present", "Wrapped Present", "Present Pile", "Santa's Sack", "Christmas Tree"] },
    ginger: { name: "Gingerbread", names: ["Dough", "Cookie Cutter", "Baking Tray", "Gingerbread Man", "Iced Gingerbread Man", "Plate Of Gingerbread", "Gingerbread House", "Gingerbread Village"] },
    snow: { name: "Snow", names: ["Snowflake", "Snowball", "Snowball Pile", "Small Snowman", "Snowman", "Snowman With Scarf", "Snow Family", "Igloo"] },
  },

  // Same type only. A smaller size fits this size and every larger size of that type.
  slotSizes: {
    sofa: ["2 Seater", "3 Seater"],
    table: ["Small", "Medium", "Large"],
    bookcase: ["Small", "Medium", "Large"],
    rug: ["Small", "Medium", "Large"],
    petbed: ["Small", "Medium", "Large"],
    picture: ["Small", "Medium", "Large"],
    curtains: ["Small", "Medium", "Large"],
    wall: ["Back"],
    floor: ["Room"],
  },

  slotLabels: {
    sofa: { "2 Seater": "2 Seater Sofa", "3 Seater": "3 Seater Sofa" },
    table: { Small: "Small Side Table", Medium: "Medium Side Table", Large: "Large Side Table" },
    bookcase: { Small: "Small Bookcase", Medium: "Medium Bookcase", Large: "Large Bookcase" },
    rug: { Small: "Small Round Rug", Medium: "Medium Round Rug", Large: "Large Round Rug" },
    petbed: { Small: "Small Pet Bed", Medium: "Medium Pet Bed", Large: "Large Pet Bed" },
    picture: { Small: "Small Picture", Medium: "Medium Picture", Large: "Large Picture" },
    curtains: { Small: "Small Curtains", Medium: "Medium Curtains", Large: "Large Curtains" },
    wall: { Back: "Back Wall" },
    floor: { Room: "Room Floor" },
  },

  // Daily pick. Swap the rows below to change the prizes.
  pickList: [
    { kind: "item", id: "tree" },
    { kind: "item", id: "wreath" },
    { kind: "item", id: "festive-rug" },
    { kind: "item", id: "xmas-bed" },
  ],

  rewards: [
    {
      id: "tree",
      name: "Christmas Tree",
      art: "img/room/room_xmas_tree.webp",
      icon: "img/icons/xmas_10.webp",
      fits: [{ type: "bookcase", size: "Medium" }],
      blurb: "A festive tree for a bookcase slot.",
    },
    {
      id: "wreath",
      name: "Christmas Wreath",
      art: "img/room/room_xmas_wreath.webp",
      icon: "img/icons/item_xmas_wreath.webp",
      fits: [{ type: "picture", size: "Small" }],
      blurb: "A wreath for a picture slot.",
    },
    {
      id: "festive-rug",
      name: "Festive Rug",
      art: "img/room/room_xmas_rug.webp",
      icon: "img/icons/item_xmas_rug.webp",
      fits: [{ type: "rug", size: "Small" }],
      blurb: "A festive rug for a round rug slot.",
    },
    {
      id: "xmas-bed",
      name: "Christmas Pet Bed",
      art: "img/room/room_xmas_petbed.webp",
      icon: "img/icons/item_xmas_petbed.webp",
      fits: [{ type: "petbed", size: "Small" }],
      blurb: "A festive bed for a pet bed slot.",
    },
  ],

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


export function roomItems() {
  return SETTINGS.rooms.living.items;
}

export function itemNeeds(item) {
  return item && Array.isArray(item.needs) ? item.needs : [];
}

export function builtCount(stages) {
  return roomItems().filter((item) => (stages[item.id] ?? 0) >= 3).length;
}

export function itemById(id) {
  return roomItems().find((item) => item.id === id);
}

export function coverFor(which) {
  if (which === "daily" || which === "daybuild") return SETTINGS.daily.cover;
  return SETTINGS.board.cover;
}

export function coverTintFor(which) {
  const tint = which === "daily" || which === "daybuild" ? SETTINGS.daily.coverTint : SETTINGS.board.coverTint;
  return tint ? String(tint) : "";
}

// The furthest area and level the game has opened. Chains from later levels stay out of the drops until then.
export const REACHED = { area: 1, level: 1 };

export function chainOpen(id) {
  const chain = SETTINGS.chains[id];
  if (!chain || !chain.unlock) return true;
  return chain.unlock.area < REACHED.area || (chain.unlock.area === REACHED.area && chain.unlock.level <= REACHED.level);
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

export function genName(chain, level = 1) {
  const tier = genTier(chain, level);
  if (tier) return chainName(chain, tier);
  return SETTINGS.baskets[chain] || (chain === "xmas" ? "Christmas Basket" : chain === "ginger" ? "Cookie Tin" : chain === "snow" ? "Snow Bucket" : "Basket");
}

// Share of a generator's drops that come from its side chain, by generator level (1 = its first tier).
export function sideRate(level = 1) {
  const row = SETTINGS.drops.side;
  return Math.min(row.cap, row.first + row.step * (Math.max(1, level) - 1));
}

export function dropChains(gen) {
  return (SETTINGS.basketChains[gen] || [gen]).filter(chainOpen);
}

export function chainName(chain, tier) {
  return SETTINGS.chains[chain].names[tier - 1] || "Piece";
}

export function rewardById(id) {
  return SETTINGS.rewards.find((row) => row.id === id);
}

export function fitLabels(fits) {
  const names = [];
  for (const fit of fits || []) {
    const sizes = SETTINGS.slotSizes[fit.type] || [];
    const labels = SETTINGS.slotLabels[fit.type] || {};
    const start = sizes.indexOf(fit.size);
    if (start < 0) continue;
    for (let i = start; i < sizes.length; i++) names.push(labels[sizes[i]] || `${sizes[i]} ${fit.type}`);
  }
  return names;
}

export function slotFits(item, reward) {
  if (!item || !item.slot || !reward) return false;
  return (reward.fits || []).some((fit) => {
    if (fit.type !== item.slot.type) return false;
    const sizes = SETTINGS.slotSizes[fit.type] || [];
    return sizes.indexOf(fit.size) >= 0 && sizes.indexOf(item.slot.size) >= sizes.indexOf(fit.size);
  });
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
