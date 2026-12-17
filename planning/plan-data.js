var PLAN = {
  chains: [
    { id: "yarn", name: "Yarn", kind: "main", toPlan: false, generator: "Yarn Basket", source: "Yarn Basket, 77% of taps. Start board dust bunnies hold Tier 1 to 2.", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Yarn Tuft", "Yarn Ball", "Skein", "Knitted Square", "Fabric Roll", "Fabric Bundle", "Yarn Basket", "Knitting Bag", "Spinning Wheel", "Sewing Machine"] },
    { id: "buttons", name: "Buttons", kind: "side", toPlan: false, generator: "Yarn Basket", source: "Yarn Basket, 15%. Tier 6 Sewing Tin opens and spills four pieces.", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Button", "Pair Of Buttons", "Spool Of Thread", "Button Jar", "Pincushion", "Sewing Tin"] },
    { id: "timber", name: "Timber", kind: "main", toPlan: false, generator: "Wood Crate", source: "Wood Crate, 79%. Start board dust bunnies hold Tier 1 to 2.", note: "Current game art is mismatched. The tier 8 file shows the Toolbox art, the Workbench art sits in the tier 9 file, and the Kennel art is unused. This needs fixing in the build.", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Twig", "Stick", "Stick Bundle", "Log", "Plank", "Plank Stack", "Wood Crate", "Workbench", "Log Store"] },
    { id: "fixings", name: "Fixings", kind: "side", toPlan: false, generator: "Wood Crate", source: "Wood Crate, 15%. Tier 6 Toolbox opens and spills four pieces.", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Nail", "Screw", "Hinge", "Bracket", "Jar Of Screws", "Toolbox"] },
    { id: "bluepaint", name: "Blue Paint", kind: "main", toPlan: false, generator: "Blue Paint Bucket", source: "Blue Paint Bucket. Arrives in a moving box when Wall Paint opens, right after the Sofa (Zone 1 - Level 1, Region 1). Decorating joins its drops at 8% when Workshop - Level 1 is finished, Region 2.", unlock: { area: 1, level: 1, region: 1 }, tiers: [ "Blue Paint Drop", "Blue Paint Splodge", "Blue Paint Tube", "Blue Spray Can", "Blue Paint Pot", "Brush Set", "Blue Paint Bucket", "Painter's Trolley", "Paint Mixer" ] },
    { id: "wallpaper", name: "Wallpaper", kind: "side", toPlan: false, generator: "Blue Paint Bucket", source: "Blue Paint Bucket, side chain. Unlocks when Zone 1 - Level 3 opens, Region 1.", unlock: { area: 1, level: 3, region: 1 }, tiers: ["Wallpaper Scrap", "Pattern Swatch", "Wallpaper Roll", "Roll Bundle", "Paste Brush", "Pasting Table"] },
    { id: "kitchenware", name: "Kitchenware", kind: "main", toPlan: false, colour: "Terracotta", generator: "Kitchen Cupboard", source: "Kitchen Cupboard, 77%. Arrives in a moving box when Zone 1 - Level 2 opens, Region 1. Colour: Terracotta.", unlock: { area: 1, level: 2, region: 1 }, tiers: ["Teacup", "Mug", "Teapot", "Mixing Bowl", "Dinner Plate", "Kitchen Cupboard", "Pots And Pans", "Range Cooker"] },
    { id: "baking", name: "Baking", kind: "side", toPlan: false, colour: "Warm Gold", generator: "Kitchen Cupboard", source: "Kitchen Cupboard, 15%. Colour: Warm Gold.", unlock: { area: 1, level: 2, region: 1 }, tiers: ["Butter Dish", "Flour Bag", "Dough", "Cake Tin", "Loaf Tin", "Bread Loaf"] },
    { id: "plants", name: "Plants", kind: "main", toPlan: false, colour: "Leaf Green", generator: "Seed Tray", source: "Seed Tray. The Wood Crate drops Potted Tomato (Tier 4) about 1 tap in 10 from Zone 1 - Level 4, Region 1, and four merge into the Seed Tray. The drop stops while a Seed Tray exists. Colour: Leaf Green. Potting joins its drops at 8% when Greenhouse - Level 1 is finished, Region 2.", unlock: { area: 1, level: 4, region: 1 }, tiers: [ "Seedling", "Herb Pot", "Lettuce", "Potted Tomato", "Veg Trug", "Seed Tray", "Potting Bench", "Garden Shed" ] },
    { id: "flowers", name: "Flowers", kind: "side", toPlan: false, colour: "Lilac", generator: "Seed Tray", source: "Seed Tray, rare. Colour: Lilac.", unlock: { area: 1, level: 4, region: 1 }, tiers: ["Daisy", "Posy", "Tulip Bunch", "Rose Bunch", "Hanging Basket", "Flower Barrow"] },
    { id: "books", name: "Books", kind: "main", toPlan: false, colour: "Deep Red", generator: "Shelf Of Books", source: "Shelf Of Books. Arrives in a gift box when Bookshop - Level 1 is finished, Region 2. Colour: Deep Red. Zone 1 does not use Books.", unlock: { area: 4, level: 2, region: 2 }, tiers: [ "Storybook", "Picture Book", "Novel", "Book Stack", "Book Bundle", "Shelf Of Books", "Book Chest", "Bookcase" ] },
    { id: "frames", name: "Frames", kind: "find", toPlan: false, colour: "Dusty Rose", generator: "Wood Crate", source: "Wood Crate, 6% of taps. One start board pair. Tier 5 and 6 are never needed in Zone 1 (Wall Mirror, Gallery Wall).", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Postcard", "Photo Print", "Small Frame", "Large Frame", "Wall Mirror", "Gallery Wall"] },
    { id: "candles", name: "Candles", kind: "find", toPlan: false, colour: "Candle Cream", generator: "Yarn Basket", source: "Yarn Basket 8% and Kitchen Cupboard 8% of taps. One start board pair. From the Cafe - Level 1 finish, Coffee replaces Candles in the Kitchen Cupboard drops; from the Bookshop - Level 1 finish, the Shelf Of Books drops Candles 8%.", unlock: { area: 1, level: 1, region: 1 }, tiers: [ "Tea Light", "Candle", "Candle Trio", "Lantern", "Candelabra" ] },
    { id: "writing", name: "Writing", kind: "side", toPlan: false, colour: "Charcoal", generator: "Shelf Of Books", source: "Shelf Of Books, side chain, 15%. Joins when Bookshop - Level 3 opens, Region 2. Tier 5 Writing Set opens and spills four pieces. Colour: Charcoal.", unlock: { area: 4, level: 3, region: 2 }, tiers: [ "Pencil", "Bookmark", "Notebook", "Reading Glasses", "Writing Set" ] },
    { id: "potting", name: "Potting", kind: "find", toPlan: false, generator: "Seed Tray", source: "Seed Tray, find chain, 8%. Joins when Greenhouse - Level 1 is finished, Region 2. Proposed tier names: Clay Pot, Pot Stack, Trowel, Watering Can, Cold Frame.", unlock: { area: 2, level: 2, region: 2 }, tiers: [ "Clay Pot", "Pot Stack", "Trowel", "Watering Can", "Cold Frame" ] },
    { id: "decor", name: "Decorating", kind: "find", toPlan: false, generator: "Blue Paint Bucket", source: "Blue Paint Bucket, find chain, 8%. Joins when Workshop - Level 1 is finished, Region 2. Proposed tier names: Sandpaper, Scraper, Paint Roller, Roller Tray, Dust Sheet, Stepladder.", unlock: { area: 3, level: 2, region: 2 }, tiers: [ "Sandpaper", "Scraper", "Paint Roller", "Roller Tray", "Dust Sheet", "Stepladder" ] },
    { id: "coffee", name: "Coffee", kind: "find", toPlan: false, generator: "Kitchen Cupboard", source: "Kitchen Cupboard, find chain, 8%, replacing Candles. Joins when Cafe - Level 1 is finished, Region 2. Proposed tier names: Coffee Beans, Bag Of Beans, Cafetiere, Coffee Grinder, Coffee Sack.", unlock: { area: 5, level: 2, region: 2 }, tiers: [ "Coffee Beans", "Bag Of Beans", "Cafetiere", "Coffee Grinder", "Coffee Sack" ] }
  ],
  callbacks: [
    { pieceId: "KIT_HERB", chainId: "plants", area: 1, level: 4, label: "Plants", fromId: "seed", note: "Herb Box: needs Plants, from the Seed Tray in Zone 1 - Level 4." },
    { pieceId: "KIT_JUG", chainId: "flowers", area: 1, level: 4, label: "Flowers", fromId: "seed", note: "Jug Of Flowers: needs Flowers, from the Seed Tray in Zone 1 - Level 4." },
    { pieceId: "GH2_PLANT_LABELS", chainId: "writing", area: 4, level: 3, label: "Writing", fromId: "writing", note: "Plant Labels: needs Writing, from Zone 4, Bookshop." },
    { pieceId: "GH2_PAINTED_DOOR", chainId: "decor", area: 3, level: 2, label: "Decorating", fromId: "decor", note: "Painted Door: needs Decorating, from Zone 3, Workshop." },
    { pieceId: "WS1_MANUALS_SHELF", chainId: "books", area: 4, level: 2, label: "Books", fromId: "books", note: "Manuals Shelf: needs Books, from Zone 4, Bookshop." },
    { pieceId: "WS3_TEA_BREAK_BENCH", chainId: "coffee", area: 5, level: 2, label: "Coffee", fromId: "coffee", note: "Tea Break Bench: needs Coffee, from Zone 5, Cafe." },
    { pieceId: "BS1_SHOP_SIGN", chainId: "decor", area: 3, level: 2, label: "Decorating", fromId: "decor", note: "Shop Sign: needs Decorating, from Zone 3, Workshop." },
    { pieceId: "BS2_COFFEE_CORNER", chainId: "coffee", area: 5, level: 2, label: "Coffee", fromId: "coffee", note: "Coffee Corner: needs Coffee, from Zone 5, Cafe." },
    { pieceId: "BS3_WINDOW_FERNS", chainId: "potting", area: 2, level: 2, label: "Potting", fromId: "potting", note: "Window Ferns: needs Potting, from Zone 2, Greenhouse." },
    { pieceId: "CF1_HERB_WINDOW_BOX", chainId: "potting", area: 2, level: 2, label: "Potting", fromId: "potting", note: "Herb Window Box: needs Potting, from Zone 2, Greenhouse." },
    { pieceId: "CF2_BOOK_SWAP_SHELF", chainId: "books", area: 4, level: 2, label: "Books", fromId: "books", note: "Book Swap Shelf: needs Books, from Zone 4, Bookshop." }
  ],
  // Names players see. Mechanics and building keep the zone number.
  zoneNames: { 1: "Our First Home", 2: "Greenhouse", 3: "Workshop", 4: "Bookshop", 5: "Cafe" },
  regions: [
    { region: 1, title: "Region 1", zones: "Zone 1: Our First Home" },
    { region: 2, title: "Region 2", zones: "Zone 2: Greenhouse, Zone 3: Workshop, Zone 4: Bookshop, Zone 5: Cafe", note: "All four zones unlock together and play in any order." }
  ],
  zones: [
    { area: 1, region: 1 },
    { area: 2, region: 2, name: "Greenhouse" },
    { area: 3, region: 2, name: "Workshop" },
    { area: 4, region: 2, name: "Bookshop" },
    { area: 5, region: 2, name: "Cafe" }
      ],
  levels: [
    {
      area: 1, region: 1, level: 1, name: "Living Room", chart: "a1l1", threshold: 9, startOpen: 1, subtitle: "Tutorial room: 100% to finish, no callbacks.",
      unlocks: [
        { text: "Yarn Basket and Wood Crate, at the start. Start board: Yarn and Timber (Tier 1 to 2) and one pair each of Buttons, Fixings, Candles and Frames (Tier 1). A few edge dust spots hide tier 1-2 Kitchen Cupboard and Plant items." },
        { text: "Yarn Basket drops Yarn 77, Buttons 15, Candles 8. Wood Crate drops Timber 79, Fixings 15, Frames 6." },
        { text: "Blue Paint Bucket, in a moving box when Wall Paint opens, right after the Sofa. Drops Blue Paint only." }
      ],
      links: [
        ["LIV_SOFA", "LIV_WALL"], ["LIV_SOFA", "LIV_RUG"], ["LIV_WALL", "LIV_CURT"],
        ["LIV_CURT", "LIV_CUSH"], ["LIV_WALL", "LIV_PAINTING"], ["LIV_PAINTING", "LIV_BOOK"],
        ["LIV_WALL", "LIV_LAMP"], ["LIV_RUG", "LIV_TABLE"]
      ],
      pieces: [
        { id: "LIV_SOFA", name: "Sofa", needs: [{ chainId: "timber", tier: 3, count: 2 }, { chainId: "yarn", tier: 3, count: 1 }] },
        { id: "LIV_RUG", name: "Rug", needs: [{ chainId: "yarn", tier: 3, count: 2 }] },
        { id: "LIV_WALL", name: "Wall Paint", needs: [{ chainId: "bluepaint", tier: 3, count: 2 }] },
        { id: "LIV_CURT", name: "Curtains", needs: [{ chainId: "yarn", tier: 4, count: 2 }, { chainId: "buttons", tier: 1, count: 1 }] },
        { id: "LIV_CUSH", name: "Cushions", needs: [{ chainId: "yarn", tier: 4, count: 1 }, { chainId: "buttons", tier: 2, count: 1 }] },
        { id: "LIV_PAINTING", name: "Painting", needs: [{ chainId: "bluepaint", tier: 4, count: 1 }, { chainId: "frames", tier: 3, count: 1 }, { chainId: "timber", tier: 3, count: 1 }] },
        { id: "LIV_BOOK", name: "Bookcase", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "timber", tier: 5, count: 1 }, { chainId: "fixings", tier: 2, count: 2 }] },
        { id: "LIV_LAMP", name: "Lamp", needs: [{ chainId: "yarn", tier: 5, count: 1 }, { chainId: "bluepaint", tier: 4, count: 1 }] },
        { id: "LIV_TABLE", name: "Coffee Table", needs: [{ chainId: "timber", tier: 4, count: 2 }, { chainId: "candles", tier: 3, count: 1 }, { chainId: "fixings", tier: 1, count: 1 }] }
      ]
    },
    {
      area: 1, region: 1, level: 2, name: "Kitchen", chart: "a1l2", threshold: 8, startOpen: 2,
      unlocks: [
        { id: "cupboard", text: "Kitchen Cupboard, in a moving box when Zone 1 - Level 2 opens. Drops Kitchenware 77, Baking 15, Candles 8." }
      ],
      links: [
        ["KIT_WALL", "KIT_CURT"], ["KIT_CURT", "KIT_HERB"], ["KIT_WALL", "KIT_SHELF"],
        ["KIT_CUP", "KIT_RANGE"], ["KIT_CUP", "KIT_TABLE"], ["KIT_TABLE", "KIT_CHAIR"],
        ["KIT_TABLE", "KIT_BREAD"], ["KIT_TABLE", "KIT_JUG"]
      ],
      pieces: [
        { id: "KIT_WALL", name: "Wall Paint", needs: [{ chainId: "bluepaint", tier: 4, count: 2 }] },
        { id: "KIT_CURT", name: "Curtains", needs: [{ chainId: "yarn", tier: 5, count: 1 }, { chainId: "buttons", tier: 3, count: 1 }] },
        { id: "KIT_HERB", name: "Herb Box", needs: [{ chainId: "plants", tier: 2, count: 2 }] },
        { id: "KIT_SHELF", name: "Tea Shelf", needs: [{ chainId: "kitchenware", tier: 2, count: 2 }, { chainId: "timber", tier: 3, count: 1 }, { chainId: "candles", tier: 3, count: 1 }] },
        { id: "KIT_CUP", name: "Cupboards", needs: [{ chainId: "kitchenware", tier: 4, count: 1 }, { chainId: "timber", tier: 5, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }] },
        { id: "KIT_RANGE", name: "Range Cooker", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "kitchenware", tier: 5, count: 1 }, { chainId: "baking", tier: 3, count: 1 }, { chainId: "bluepaint", tier: 5, count: 1 }] },
        { id: "KIT_TABLE", name: "Kitchen Table", needs: [{ chainId: "timber", tier: 5, count: 1 }, { chainId: "fixings", tier: 2, count: 1 }] },
        { id: "KIT_CHAIR", name: "Chairs", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "yarn", tier: 4, count: 1 }] },
        { id: "KIT_BREAD", name: "Fresh Bread", needs: [{ chainId: "baking", tier: 3, count: 2 }, { chainId: "kitchenware", tier: 3, count: 1 }] },
        { id: "KIT_JUG", name: "Jug Of Flowers", needs: [{ chainId: "flowers", tier: 2, count: 1 }, { chainId: "kitchenware", tier: 3, count: 1 }] }
      ]
    },
    {
      area: 1, region: 1, level: 3, name: "Bedroom", chart: "a1l3", threshold: 10, startOpen: 2,
      unlocks: [
        { text: "No new generator. Wallpaper joins the Blue Paint Bucket drops when Zone 1 - Level 3 opens. Blue Paint Bucket drops Blue Paint 85, Wallpaper 15." }
      ],
      links: [
        ["BED_WALL", "BED_CURT"], ["BED_CURT", "BED_WARD"], ["BED_WARD", "BED_MIRROR"],
        ["BED_BED", "BED_QUILT"], ["BED_QUILT", "BED_MUFFIN"], ["BED_BED", "BED_SIDE"],
        ["BED_SIDE", "BED_LAMP"], ["BED_BED", "BED_RUG"]
      ],
      pieces: [
        { id: "BED_WALL", name: "Wallpaper", needs: [{ chainId: "wallpaper", tier: 2, count: 2 }, { chainId: "bluepaint", tier: 4, count: 1 }] },
        { id: "BED_CURT", name: "Curtains", needs: [{ chainId: "yarn", tier: 5, count: 1 }, { chainId: "wallpaper", tier: 3, count: 1 }] },
        { id: "BED_WARD", name: "Wardrobe", needs: [{ chainId: "timber", tier: 6, count: 2 }, { chainId: "fixings", tier: 4, count: 1 }, { chainId: "wallpaper", tier: 3, count: 1 }, { chainId: "bluepaint", tier: 5, count: 1 }] },
        { id: "BED_MIRROR", name: "Mirror", needs: [{ chainId: "frames", tier: 4, count: 1 }, { chainId: "bluepaint", tier: 6, count: 1 }, { chainId: "fixings", tier: 2, count: 1 }] },
        { id: "BED_BED", name: "Bed", needs: [{ chainId: "timber", tier: 5, count: 2 }, { chainId: "fixings", tier: 2, count: 1 }] },
        { id: "BED_QUILT", name: "Quilt", needs: [{ chainId: "yarn", tier: 5, count: 2 }, { chainId: "buttons", tier: 3, count: 1 }] },
        { id: "BED_MUFFIN", name: "Muffin's Bed", needs: [{ chainId: "yarn", tier: 6, count: 1 }, { chainId: "timber", tier: 4, count: 1 }] },
        { id: "BED_SIDE", name: "Bedside Table", needs: [{ chainId: "timber", tier: 5, count: 1 }, { chainId: "candles", tier: 3, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }] },
        { id: "BED_LAMP", name: "Bedside Lamp", needs: [{ chainId: "bluepaint", tier: 4, count: 1 }, { chainId: "kitchenware", tier: 2, count: 1 }] },
        { id: "BED_RUG", name: "Bedroom Rug", needs: [{ chainId: "yarn", tier: 4, count: 2 }, { chainId: "buttons", tier: 2, count: 1 }] }
      ]
    },
    {
      area: 1, region: 1, level: 4, name: "Garden", chart: "a1l4", threshold: 10, startOpen: 2,
      unlocks: [
        { id: "seed", text: "Seed Tray, made by merging Potted Tomatoes (Plants Tier 4). From Zone 1 - Level 4 the Wood Crate drops one about 1 tap in 10. Four merge into the Seed Tray. The drop stops while a Seed Tray exists." },
        { text: "Shelf Of Books arrives in Zone 2. No generator retires in Zone 1." }
      ],
      links: [
        ["GAR_FENCE", "GAR_WASH"], ["GAR_FENCE", "GAR_BIRD"], ["GAR_BIRD", "GAR_ROSE"],
        ["GAR_PATH", "GAR_FLOWER"], ["GAR_FLOWER", "GAR_VEG"], ["GAR_FLOWER", "GAR_APPLE"],
        ["GAR_APPLE", "GAR_HAM"], ["GAR_PATH", "GAR_BENCH"]
      ],
      pieces: [
        { id: "GAR_FENCE", name: "Fence Paint", needs: [{ chainId: "bluepaint", tier: 5, count: 2 }] },
        { id: "GAR_WASH", name: "Washing Line", needs: [{ chainId: "yarn", tier: 6, count: 1 }, { chainId: "buttons", tier: 3, count: 1 }] },
        { id: "GAR_BIRD", name: "Bird House", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "fixings", tier: 2, count: 1 }, { chainId: "bluepaint", tier: 3, count: 1 }] },
        { id: "GAR_ROSE", name: "Rose Arch", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "flowers", tier: 3, count: 2 }] },
        { id: "GAR_PATH", name: "Path", needs: [{ chainId: "timber", tier: 5, count: 2 }, { chainId: "candles", tier: 4, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }] },
        { id: "GAR_FLOWER", name: "Flower Bed", needs: [{ chainId: "plants", tier: 2, count: 2 }, { chainId: "flowers", tier: 1, count: 1 }] },
        { id: "GAR_VEG", name: "Veg Patch", needs: [{ chainId: "plants", tier: 5, count: 1 }, { chainId: "kitchenware", tier: 4, count: 1 }] },
        { id: "GAR_APPLE", name: "Apple Tree", needs: [{ chainId: "plants", tier: 5, count: 3 }, { chainId: "timber", tier: 6, count: 2 }] },
        { id: "GAR_HAM", name: "Reading Hammock", needs: [{ chainId: "yarn", tier: 6, count: 1 }] },
        { id: "GAR_BENCH", name: "Bench", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "bluepaint", tier: 5, count: 1 }] }
      ]
    },
    {
      area: 2, region: 2, level: 1, name: "Potting Shed", chart: "a2l1", threshold: 5, startOpen: 2, subtitle: "Greenhouse. First level: carried chains only.",
      unlocks: [
        { id: "potting", text: "Potting Shed built from carried chains. On finishing it, Potting joins the Seed Tray drops at 8%. Region 2 room clears give 40 paws." }
      ],
      links: [
        ["GH1_BENCHES", "GH1_COMPOST_BIN"], ["GH1_SEEDLING_SHELF", "GH1_LANTERN_HOOK"], ["GH1_COMPOST_BIN", "GH1_POTTING_TABLE"]
      ],
      pieces: [
        { id: "GH1_BENCHES", name: "Benches", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "fixings", tier: 2, count: 1 }], extras: ["Gardening Gloves", "Seed Packets"] },
        { id: "GH1_SEEDLING_SHELF", name: "Seedling Shelf", needs: [{ chainId: "plants", tier: 4, count: 1 }, { chainId: "plants", tier: 3, count: 1 }, { chainId: "timber", tier: 3, count: 1 }], extras: ["Small Pots", "Spilt Soil"] },
        { id: "GH1_COMPOST_BIN", name: "Compost Bin", needs: [{ chainId: "plants", tier: 4, count: 1 }, { chainId: "yarn", tier: 3, count: 1 }], extras: ["Hessian Sack"] },
        { id: "GH1_LANTERN_HOOK", name: "Lantern Hook", needs: [{ chainId: "candles", tier: 2, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }], extras: ["Hanging Twine"] },
        { id: "GH1_POTTING_TABLE", name: "Potting Table", needs: [{ chainId: "timber", tier: 5, count: 1 }, { chainId: "plants", tier: 4, count: 1 }, { chainId: "bluepaint", tier: 4, count: 1 }], extras: ["Apron", "Muffin Asleep Underneath"] }
      ]
    },
    {
      area: 2, region: 2, level: 2, name: "Glasshouse", chart: "a2l2", threshold: 7, startOpen: 3, subtitle: "Greenhouse.",
      unlocks: [
        { text: "No new generator. Flower Barrow (Flowers Tier 6) opens and spills Potting. Seed Tray can retire once the Greenhouse and its Potting callbacks are done." }
      ],
      links: [
        ["GH2_FERN_STAND", "GH2_HANGING_BASKETS"], ["GH2_FLOWER_TROUGH", "GH2_TOMATO_ROW"], ["GH2_POT_STACK", "GH2_BENCH_SEAT"], ["GH2_HANGING_BASKETS", "GH2_COLD_FRAME"], ["GH2_TOMATO_ROW", "GH2_COLD_FRAME"], ["GH2_BENCH_SEAT", "GH2_COLD_FRAME"], ["GH2_COLD_FRAME", "GH2_PLANT_LABELS"], ["GH2_COLD_FRAME", "GH2_PAINTED_DOOR"]
      ],
      pieces: [
        { id: "GH2_FERN_STAND", name: "Fern Stand", needs: [{ chainId: "plants", tier: 4, count: 1 }, { chainId: "flowers", tier: 2, count: 1 }], extras: ["Mister Bottle"] },
        { id: "GH2_FLOWER_TROUGH", name: "Flower Trough", needs: [{ chainId: "flowers", tier: 3, count: 1 }, { chainId: "timber", tier: 4, count: 1 }, { chainId: "plants", tier: 3, count: 1 }], extras: ["Fallen Petals"] },
        { id: "GH2_POT_STACK", name: "Pot Stack", needs: [{ chainId: "potting", tier: 2, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }], extras: ["Stacked Saucers"] },
        { id: "GH2_HANGING_BASKETS", name: "Hanging Baskets", needs: [{ chainId: "flowers", tier: 2, count: 1 }, { chainId: "yarn", tier: 4, count: 1 }], extras: ["Macrame Hangers"] },
        { id: "GH2_TOMATO_ROW", name: "Tomato Row", needs: [{ chainId: "plants", tier: 4, count: 1 }, { chainId: "timber", tier: 4, count: 1 }], extras: ["Canes", "Twine Ball"] },
        { id: "GH2_BENCH_SEAT", name: "Bench Seat", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "yarn", tier: 3, count: 1 }, { chainId: "buttons", tier: 2, count: 1 }], extras: ["Cushion", "Ink Napping"] },
        { id: "GH2_COLD_FRAME", name: "Cold Frame", needs: [{ chainId: "potting", tier: 2, count: 1 }, { chainId: "timber", tier: 5, count: 1 }, { chainId: "bluepaint", tier: 3, count: 1 }, { chainId: "plants", tier: 4, count: 1 }], extras: ["Seedling Trays"] },
        { id: "GH2_PLANT_LABELS", name: "Plant Labels", needs: [{ chainId: "writing", tier: 2, count: 1 }, { chainId: "plants", tier: 3, count: 1 }], callback: true },
        { id: "GH2_PAINTED_DOOR", name: "Painted Door", needs: [{ chainId: "decor", tier: 3, count: 1 }, { chainId: "bluepaint", tier: 4, count: 1 }], callback: true }
      ]
    },
    {
      area: 3, region: 2, level: 1, name: "Woodshop", chart: "a3l1", threshold: 5, startOpen: 2, subtitle: "Workshop. First level: carried chains only.",
      unlocks: [
        { id: "decor", text: "Woodshop built from carried chains. On finishing it, Decorating joins the Blue Paint Bucket drops at 8%. No new generator." }
      ],
      links: [
        ["WS1_WORKBENCH", "WS1_PAINT_SHELF"], ["WS1_TOOL_WALL", "WS1_APRON_HOOK"], ["WS1_PAINT_SHELF", "WS1_TIMBER_STORE"], ["WS1_TIMBER_STORE", "WS1_MANUALS_SHELF"]
      ],
      pieces: [
        { id: "WS1_WORKBENCH", name: "Workbench", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "fixings", tier: 2, count: 1 }], extras: ["Wood Shavings", "Carpenter's Pencil"] },
        { id: "WS1_TOOL_WALL", name: "Tool Wall", needs: [{ chainId: "fixings", tier: 3, count: 1 }, { chainId: "bluepaint", tier: 3, count: 1 }], extras: ["Hanging Saw", "Hammer"] },
        { id: "WS1_PAINT_SHELF", name: "Paint Shelf", needs: [{ chainId: "bluepaint", tier: 4, count: 1 }, { chainId: "candles", tier: 2, count: 1 }], extras: ["Paint Drips"] },
        { id: "WS1_APRON_HOOK", name: "Apron Hook", needs: [{ chainId: "yarn", tier: 4, count: 1 }, { chainId: "buttons", tier: 3, count: 1 }], extras: ["Work Apron", "Flat Cap"] },
        { id: "WS1_TIMBER_STORE", name: "Timber Store", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }, { chainId: "bluepaint", tier: 4, count: 1 }], extras: ["Offcuts", "Muffin With A Stick"] },
        { id: "WS1_MANUALS_SHELF", name: "Manuals Shelf", needs: [{ chainId: "books", tier: 3, count: 1 }, { chainId: "timber", tier: 4, count: 1 }], callback: true }
      ]
    },
    {
      area: 3, region: 2, level: 2, name: "Paint Bay", chart: "a3l2", threshold: 6, startOpen: 3, subtitle: "Workshop.",
      unlocks: [
        { text: "No new generator. Pasting Table (Wallpaper Tier 6) opens and spills Decorating." }
      ],
      links: [
        ["WS2_PAINT_TABLE", "WS2_PAINT_TINS"], ["WS2_SANDING_BENCH", "WS2_WALLPAPER_BENCH"], ["WS2_DRYING_RACK", "WS2_PAINTED_CABINET"]
      ],
      pieces: [
        { id: "WS2_PAINT_TABLE", name: "Paint Table", needs: [{ chainId: "bluepaint", tier: 4, count: 1 }, { chainId: "bluepaint", tier: 3, count: 1 }, { chainId: "timber", tier: 3, count: 1 }], extras: ["Stirring Sticks"] },
        { id: "WS2_SANDING_BENCH", name: "Sanding Bench", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "decor", tier: 1, count: 1 }], extras: ["Sawdust"] },
        { id: "WS2_DRYING_RACK", name: "Drying Rack", needs: [{ chainId: "wallpaper", tier: 2, count: 1 }, { chainId: "yarn", tier: 4, count: 1 }], extras: ["Drying Samples"] },
        { id: "WS2_PAINT_TINS", name: "Paint Tins", needs: [{ chainId: "decor", tier: 2, count: 1 }, { chainId: "fixings", tier: 2, count: 1 }], extras: ["Lids And Rags"] },
        { id: "WS2_WALLPAPER_BENCH", name: "Wallpaper Bench", needs: [{ chainId: "wallpaper", tier: 3, count: 1 }, { chainId: "frames", tier: 2, count: 1 }], extras: ["Pattern Books"] },
        { id: "WS2_PAINTED_CABINET", name: "Painted Cabinet", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "bluepaint", tier: 5, count: 1 }, { chainId: "wallpaper", tier: 3, count: 1 }, { chainId: "decor", tier: 2, count: 1 }], extras: ["Drop Cloth", "Ink Watching"] }
      ]
    },
    {
      area: 3, region: 2, level: 3, name: "Timber Yard", chart: "a3l3", threshold: 7, startOpen: 3, subtitle: "Workshop.",
      unlocks: [
        { text: "No new generator. Sawmill Cart is the showpiece." }
      ],
      links: [
        ["WS3_LOG_PILE", "WS3_YARD_LANTERNS"], ["WS3_SAW_BENCH", "WS3_YARD_BENCH"], ["WS3_FENCE_PANELS", "WS3_DUST_SHEETS"], ["WS3_YARD_LANTERNS", "WS3_SAWMILL_CART"], ["WS3_YARD_BENCH", "WS3_SAWMILL_CART"], ["WS3_DUST_SHEETS", "WS3_SAWMILL_CART"], ["WS3_SAWMILL_CART", "WS3_TEA_BREAK_BENCH"]
      ],
      pieces: [
        { id: "WS3_LOG_PILE", name: "Log Pile", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "timber", tier: 3, count: 1 }], extras: ["Axe In Stump"] },
        { id: "WS3_SAW_BENCH", name: "Saw Bench", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "fixings", tier: 2, count: 1 }], extras: ["Sawdust Pile"] },
        { id: "WS3_FENCE_PANELS", name: "Fence Panels", needs: [{ chainId: "bluepaint", tier: 3, count: 1 }, { chainId: "fixings", tier: 2, count: 1 }], extras: ["Paint Pot"] },
        { id: "WS3_YARD_LANTERNS", name: "Yard Lanterns", needs: [{ chainId: "candles", tier: 2, count: 1 }, { chainId: "timber", tier: 4, count: 1 }], extras: ["Lantern Hooks"] },
        { id: "WS3_YARD_BENCH", name: "Yard Bench", needs: [{ chainId: "yarn", tier: 3, count: 1 }, { chainId: "buttons", tier: 3, count: 1 }], extras: ["Flask", "Muffin In The Sun"] },
        { id: "WS3_DUST_SHEETS", name: "Dust Sheets", needs: [{ chainId: "decor", tier: 2, count: 1 }, { chainId: "yarn", tier: 3, count: 1 }], extras: ["Pegs"] },
        { id: "WS3_SAWMILL_CART", name: "Sawmill Cart", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }, { chainId: "yarn", tier: 3, count: 1 }], extras: ["Stacked Planks"] },
        { id: "WS3_TEA_BREAK_BENCH", name: "Tea Break Bench", needs: [{ chainId: "coffee", tier: 3, count: 1 }, { chainId: "timber", tier: 5, count: 1 }], callback: true }
      ]
    },
    {
      area: 4, region: 2, level: 1, name: "Shop Floor", chart: "a4l1", threshold: 5, startOpen: 2, subtitle: "Bookshop. First level: carried chains only.",
      unlocks: [
        { id: "books", text: "Shop Floor built from carried chains. On finishing it, Shelf Of Books arrives in a gift box and drops Books 92, Candles 8." }
      ],
      links: [
        ["BS1_WALL_PAINT", "BS1_SHOP_COUNTER"], ["BS1_SHELVING", "BS1_WINDOW_DISPLAY"], ["BS1_SHOP_COUNTER", "BS1_FRONT_SHELVES"], ["BS1_FRONT_SHELVES", "BS1_SHOP_SIGN"]
      ],
      pieces: [
        { id: "BS1_WALL_PAINT", name: "Wall Paint", needs: [{ chainId: "bluepaint", tier: 4, count: 2 }], extras: ["Picture Rail"] },
        { id: "BS1_SHELVING", name: "Shelving", needs: [{ chainId: "timber", tier: 5, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }], extras: ["Bookends"] },
        { id: "BS1_SHOP_COUNTER", name: "Shop Counter", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "yarn", tier: 4, count: 1 }, { chainId: "buttons", tier: 2, count: 1 }], extras: ["Bell", "Till Roll"] },
        { id: "BS1_WINDOW_DISPLAY", name: "Window Display", needs: [{ chainId: "frames", tier: 2, count: 1 }, { chainId: "candles", tier: 2, count: 1 }], extras: ["Potted Fern"] },
        { id: "BS1_FRONT_SHELVES", name: "Front Shelves", needs: [{ chainId: "timber", tier: 5, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }, { chainId: "bluepaint", tier: 4, count: 1 }], extras: ["Rolling Ladder", "Muffin By The Door"] },
        { id: "BS1_SHOP_SIGN", name: "Shop Sign", needs: [{ chainId: "decor", tier: 3, count: 1 }, { chainId: "bluepaint", tier: 4, count: 1 }, { chainId: "timber", tier: 4, count: 1 }], callback: true }
      ]
    },
    {
      area: 4, region: 2, level: 2, name: "Reading Nook", chart: "a4l2", threshold: 6, startOpen: 3, subtitle: "Bookshop.",
      unlocks: [
        { text: "No new generator. Books in the rooms." }
      ],
      links: [
        ["BS2_BOOK_STACKS", "BS2_READING_CANDLE"], ["BS2_WINDOW_SEAT", "BS2_SIDE_TABLE"], ["BS2_NOOK_RUG", "BS2_READING_CORNER"], ["BS2_READING_CORNER", "BS2_COFFEE_CORNER"]
      ],
      pieces: [
        { id: "BS2_BOOK_STACKS", name: "Book Stacks", needs: [{ chainId: "books", tier: 4, count: 1 }, { chainId: "books", tier: 3, count: 1 }], extras: ["Bookmark Ribbons"] },
        { id: "BS2_WINDOW_SEAT", name: "Window Seat", needs: [{ chainId: "yarn", tier: 4, count: 1 }, { chainId: "timber", tier: 4, count: 1 }], extras: ["Cushions", "Throw"] },
        { id: "BS2_NOOK_RUG", name: "Nook Rug", needs: [{ chainId: "yarn", tier: 4, count: 1 }, { chainId: "buttons", tier: 3, count: 1 }], extras: ["Ink Curled Up"] },
        { id: "BS2_READING_CANDLE", name: "Reading Candle", needs: [{ chainId: "books", tier: 3, count: 1 }, { chainId: "candles", tier: 2, count: 1 }], extras: ["Candle Dish"] },
        { id: "BS2_SIDE_TABLE", name: "Side Table", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }, { chainId: "books", tier: 2, count: 1 }], extras: ["Teacup"] },
        { id: "BS2_READING_CORNER", name: "Reading Corner", needs: [{ chainId: "books", tier: 5, count: 1 }, { chainId: "timber", tier: 4, count: 1 }, { chainId: "yarn", tier: 4, count: 1 }, { chainId: "candles", tier: 2, count: 1 }], extras: ["Armchair Blanket", "Slippers"] },
        { id: "BS2_COFFEE_CORNER", name: "Coffee Corner", needs: [{ chainId: "coffee", tier: 3, count: 1 }, { chainId: "kitchenware", tier: 3, count: 1 }], callback: true }
      ]
    },
    {
      area: 4, region: 2, level: 3, name: "Children's Corner", chart: "a4l3", threshold: 6, startOpen: 3, subtitle: "Bookshop.",
      unlocks: [
        { id: "writing", text: "Writing joins the Shelf Of Books drops: Books 77, Writing 15, Candles 8." }
      ],
      links: [
        ["BS3_WALLPAPER", "BS3_FLOOR_CUSHIONS"], ["BS3_LOW_SHELVES", "BS3_PICTURE_BOOK_STAND"], ["BS3_DRAWING_TABLE", "BS3_STORY_CORNER"], ["BS3_STORY_CORNER", "BS3_WINDOW_FERNS"]
      ],
      pieces: [
        { id: "BS3_WALLPAPER", name: "Wallpaper", needs: [{ chainId: "wallpaper", tier: 3, count: 1 }, { chainId: "wallpaper", tier: 2, count: 1 }, { chainId: "bluepaint", tier: 3, count: 1 }], extras: ["Height Chart"] },
        { id: "BS3_LOW_SHELVES", name: "Low Shelves", needs: [{ chainId: "books", tier: 3, count: 2 }, { chainId: "timber", tier: 4, count: 1 }], extras: ["Toy Blocks"] },
        { id: "BS3_DRAWING_TABLE", name: "Drawing Table", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "writing", tier: 2, count: 1 }], extras: ["Crayons", "Paper Scraps"] },
        { id: "BS3_FLOOR_CUSHIONS", name: "Floor Cushions", needs: [{ chainId: "yarn", tier: 4, count: 1 }, { chainId: "buttons", tier: 3, count: 1 }], extras: ["Teddy"] },
        { id: "BS3_PICTURE_BOOK_STAND", name: "Picture Book Stand", needs: [{ chainId: "writing", tier: 2, count: 1 }, { chainId: "frames", tier: 2, count: 1 }], extras: ["Puppet"] },
        { id: "BS3_STORY_CORNER", name: "Story Corner", needs: [{ chainId: "timber", tier: 5, count: 1 }, { chainId: "books", tier: 4, count: 1 }, { chainId: "yarn", tier: 4, count: 1 }, { chainId: "writing", tier: 3, count: 1 }], extras: ["Muffin Listening"] },
        { id: "BS3_WINDOW_FERNS", name: "Window Ferns", needs: [{ chainId: "potting", tier: 3, count: 1 }, { chainId: "plants", tier: 4, count: 1 }], callback: true }
      ]
    },
    {
      area: 4, region: 2, level: 4, name: "Back Office", chart: "a4l4", threshold: 7, startOpen: 3, subtitle: "Bookshop.",
      unlocks: [
        { text: "Writing Set (Writing Tier 5) opens and spills four pieces. Owner's Desk is the showpiece." }
      ],
      links: [
        ["BS4_DESK", "BS4_FRAMED_PRINTS"], ["BS4_FILING_CABINET", "BS4_LEDGER_SHELF"], ["BS4_WRITING_SET", "BS4_OFFICE_CHAIR"], ["BS4_FRAMED_PRINTS", "BS4_OWNER_S_DESK"], ["BS4_LEDGER_SHELF", "BS4_OWNER_S_DESK"], ["BS4_OFFICE_CHAIR", "BS4_OWNER_S_DESK"]
      ],
      pieces: [
        { id: "BS4_DESK", name: "Desk", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "writing", tier: 2, count: 1 }], extras: ["Stack Of Post"] },
        { id: "BS4_FILING_CABINET", name: "Filing Cabinet", needs: [{ chainId: "fixings", tier: 3, count: 1 }, { chainId: "timber", tier: 4, count: 1 }], extras: ["Box Files"] },
        { id: "BS4_WRITING_SET", name: "Writing Set", needs: [{ chainId: "writing", tier: 2, count: 1 }, { chainId: "books", tier: 3, count: 1 }], extras: ["Ink Pot"] },
        { id: "BS4_FRAMED_PRINTS", name: "Framed Prints", needs: [{ chainId: "frames", tier: 2, count: 1 }, { chainId: "bluepaint", tier: 4, count: 1 }], extras: ["Picture Hooks"] },
        { id: "BS4_LEDGER_SHELF", name: "Ledger Shelf", needs: [{ chainId: "books", tier: 4, count: 1 }, { chainId: "timber", tier: 3, count: 1 }], extras: ["Ledgers"] },
        { id: "BS4_OFFICE_CHAIR", name: "Office Chair", needs: [{ chainId: "yarn", tier: 4, count: 1 }, { chainId: "buttons", tier: 3, count: 1 }], extras: ["Cardigan On Chair"] },
        { id: "BS4_OWNER_S_DESK", name: "Owner's Desk", needs: [{ chainId: "timber", tier: 5, count: 1 }, { chainId: "books", tier: 4, count: 1 }, { chainId: "writing", tier: 3, count: 1 }, { chainId: "candles", tier: 2, count: 1 }], extras: ["Spectacles", "Ink On The Desk"] }
      ]
    },
    {
      area: 5, region: 2, level: 1, name: "Counter", chart: "a5l1", threshold: 5, startOpen: 2, subtitle: "Cafe. First level: carried chains only.",
      unlocks: [
        { id: "coffee", text: "Counter built from carried chains. On finishing it, Coffee joins the Kitchen Cupboard drops at 8%, replacing Candles." }
      ],
      links: [
        ["CF1_WALL_PAINT", "CF1_CAKE_STAND"], ["CF1_COUNTER", "CF1_CUP_SHELVES"], ["CF1_CAKE_STAND", "CF1_DISPLAY_CABINET"], ["CF1_DISPLAY_CABINET", "CF1_HERB_WINDOW_BOX"]
      ],
      pieces: [
        { id: "CF1_WALL_PAINT", name: "Wall Paint", needs: [{ chainId: "bluepaint", tier: 4, count: 2 }], extras: ["Chalk Menu"] },
        { id: "CF1_COUNTER", name: "Counter", needs: [{ chainId: "timber", tier: 5, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }], extras: ["Tip Jar"] },
        { id: "CF1_CAKE_STAND", name: "Cake Stand", needs: [{ chainId: "baking", tier: 3, count: 1 }, { chainId: "kitchenware", tier: 3, count: 1 }], extras: ["Cake Dome"] },
        { id: "CF1_CUP_SHELVES", name: "Cup Shelves", needs: [{ chainId: "kitchenware", tier: 4, count: 1 }, { chainId: "timber", tier: 3, count: 1 }], extras: ["Hanging Mugs"] },
        { id: "CF1_DISPLAY_CABINET", name: "Display Cabinet", needs: [{ chainId: "timber", tier: 5, count: 1 }, { chainId: "kitchenware", tier: 5, count: 1 }, { chainId: "baking", tier: 3, count: 1 }, { chainId: "candles", tier: 2, count: 1 }], extras: ["Price Tags", "Muffin Waiting"] },
        { id: "CF1_HERB_WINDOW_BOX", name: "Herb Window Box", needs: [{ chainId: "potting", tier: 3, count: 1 }, { chainId: "plants", tier: 3, count: 1 }, { chainId: "timber", tier: 4, count: 1 }], callback: true }
      ]
    },
    {
      area: 5, region: 2, level: 2, name: "Tea Room", chart: "a5l2", threshold: 6, startOpen: 3, subtitle: "Cafe.",
      unlocks: [
        { text: "No new generator. Coffee in the rooms." }
      ],
      links: [
        ["CF2_TABLES", "CF2_VASES"], ["CF2_CHAIRS", "CF2_CURTAINS"], ["CF2_TEA_SET", "CF2_WINDOW_TABLE"], ["CF2_WINDOW_TABLE", "CF2_BOOK_SWAP_SHELF"]
      ],
      pieces: [
        { id: "CF2_TABLES", name: "Tables", needs: [{ chainId: "timber", tier: 5, count: 1 }, { chainId: "yarn", tier: 3, count: 1 }], extras: ["Tablecloths", "Sugar Bowls"] },
        { id: "CF2_CHAIRS", name: "Chairs", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }], extras: ["Seat Pads"] },
        { id: "CF2_TEA_SET", name: "Tea Set", needs: [{ chainId: "kitchenware", tier: 4, count: 1 }, { chainId: "coffee", tier: 1, count: 1 }], extras: ["Spoons"] },
        { id: "CF2_VASES", name: "Vases", needs: [{ chainId: "kitchenware", tier: 3, count: 1 }, { chainId: "candles", tier: 2, count: 1 }], extras: ["Doilies"] },
        { id: "CF2_CURTAINS", name: "Curtains", needs: [{ chainId: "yarn", tier: 4, count: 1 }, { chainId: "buttons", tier: 3, count: 1 }], extras: ["Tie Backs"] },
        { id: "CF2_WINDOW_TABLE", name: "Window Table", needs: [{ chainId: "kitchenware", tier: 5, count: 1 }, { chainId: "coffee", tier: 3, count: 1 }, { chainId: "baking", tier: 2, count: 1 }], extras: ["Cakes On Plates", "Ink At The Window"] },
        { id: "CF2_BOOK_SWAP_SHELF", name: "Book Swap Shelf", needs: [{ chainId: "books", tier: 4, count: 1 }, { chainId: "timber", tier: 5, count: 1 }], callback: true }
      ]
    },
    {
      area: 5, region: 2, level: 3, name: "Bakehouse", chart: "a5l3", threshold: 7, startOpen: 3, subtitle: "Cafe.",
      unlocks: [
        { text: "Bread Loaf (Baking Tier 6) opens and spills Coffee. Baker's Bench is the showpiece. Kitchen Cupboard can retire once the Cafe and its Coffee callbacks are done." }
      ],
      links: [
        ["CF3_WALL_TILES", "CF3_FLOUR_SACKS"], ["CF3_OVEN", "CF3_COFFEE_GRINDER"], ["CF3_BREAD_RACK", "CF3_APRON_RAIL"], ["CF3_FLOUR_SACKS", "CF3_BAKER_S_BENCH"], ["CF3_COFFEE_GRINDER", "CF3_BAKER_S_BENCH"], ["CF3_APRON_RAIL", "CF3_BAKER_S_BENCH"]
      ],
      pieces: [
        { id: "CF3_WALL_TILES", name: "Wall Tiles", needs: [{ chainId: "bluepaint", tier: 4, count: 1 }, { chainId: "bluepaint", tier: 3, count: 1 }], extras: ["Tile Trim"] },
        { id: "CF3_OVEN", name: "Oven", needs: [{ chainId: "kitchenware", tier: 4, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }], extras: ["Oven Gloves"] },
        { id: "CF3_BREAD_RACK", name: "Bread Rack", needs: [{ chainId: "baking", tier: 3, count: 1 }, { chainId: "timber", tier: 4, count: 1 }], extras: ["Baguettes"] },
        { id: "CF3_FLOUR_SACKS", name: "Flour Sacks", needs: [{ chainId: "baking", tier: 2, count: 1 }, { chainId: "yarn", tier: 4, count: 1 }], extras: ["Flour Dust"] },
        { id: "CF3_COFFEE_GRINDER", name: "Coffee Grinder", needs: [{ chainId: "coffee", tier: 2, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }], extras: ["Bean Sacks"] },
        { id: "CF3_APRON_RAIL", name: "Apron Rail", needs: [{ chainId: "yarn", tier: 4, count: 1 }, { chainId: "buttons", tier: 3, count: 1 }], extras: ["Baker's Hat"] },
        { id: "CF3_BAKER_S_BENCH", name: "Baker's Bench", needs: [{ chainId: "kitchenware", tier: 5, count: 1 }, { chainId: "timber", tier: 4, count: 1 }, { chainId: "baking", tier: 3, count: 1 }], extras: ["Rolling Pins", "Muffin Begging"] }
      ]
    }
  ]
};
if (typeof window !== "undefined") window.PLAN = PLAN;
