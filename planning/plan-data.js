var PLAN = {
  chains: [
    { id: "yarn", name: "Yarn", kind: "main", toPlan: false, generator: "Yarn Basket", source: "Yarn Basket, 77% of taps. Start board dust bunnies hold Tier 1 to 2.", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Yarn Tuft", "Yarn Ball", "Skein", "Knitted Square", "Fabric Roll", "Fabric Bundle", "Yarn Basket", "Knitting Bag", "Spinning Wheel", "Sewing Machine"] },
    { id: "buttons", name: "Buttons", kind: "side", toPlan: false, generator: "Yarn Basket", source: "Yarn Basket, 15%. Tier 6 Sewing Tin opens and spills four pieces.", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Button", "Pair Of Buttons", "Spool Of Thread", "Button Jar", "Pincushion", "Sewing Tin"] },
    { id: "timber", name: "Timber", kind: "main", toPlan: false, generator: "Wood Crate", source: "Wood Crate, 79%. Start board dust bunnies hold Tier 1 to 2.", note: "Current game art is mismatched. The tier 8 file shows the Toolbox art, the Workbench art sits in the tier 9 file, and the Kennel art is unused. This needs fixing in the build.", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Twig", "Stick", "Stick Bundle", "Log", "Plank", "Plank Stack", "Wood Crate", "Workbench", "Log Store"] },
    { id: "fixings", name: "Fixings", kind: "side", toPlan: false, generator: "Wood Crate", source: "Wood Crate, 15%. Tier 6 Toolbox opens and spills four pieces.", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Nail", "Screw", "Hinge", "Bracket", "Jar Of Screws", "Toolbox"] },
    { id: "bluepaint", name: "Blue Paint", kind: "main", toPlan: false, generator: "Blue Paint Bucket", source: "Blue Paint Bucket. Arrives in a moving box when Wall Paint opens, right after the Sofa (Zone 1 - Level 1, Region 1).", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Blue Paint Drop", "Blue Paint Splodge", "Blue Paint Tube", "Blue Spray Can", "Blue Paint Pot", "Brush Set", "Blue Paint Bucket", "Painter's Trolley", "Paint Mixer"] },
    { id: "wallpaper", name: "Wallpaper", kind: "side", toPlan: false, generator: "Blue Paint Bucket", source: "Blue Paint Bucket, side chain. Unlocks when Zone 1 - Level 3 opens, Region 1.", unlock: { area: 1, level: 3, region: 1 }, tiers: ["Wallpaper Scrap", "Pattern Swatch", "Wallpaper Roll", "Roll Bundle", "Paste Brush", "Pasting Table"] },
    { id: "kitchenware", name: "Kitchenware", kind: "main", toPlan: false, colour: "Terracotta", generator: "Kitchen Cupboard", source: "Kitchen Cupboard, 77%. Arrives in a moving box when Zone 1 - Level 2 opens, Region 1. Colour: Terracotta.", unlock: { area: 1, level: 2, region: 1 }, tiers: ["Teacup", "Mug", "Teapot", "Mixing Bowl", "Dinner Plate", "Kitchen Cupboard", "Pots And Pans", "Range Cooker"] },
    { id: "baking", name: "Baking", kind: "side", toPlan: false, colour: "Warm Gold", generator: "Kitchen Cupboard", source: "Kitchen Cupboard, 15%. Colour: Warm Gold.", unlock: { area: 1, level: 2, region: 1 }, tiers: ["Butter Dish", "Flour Bag", "Dough", "Cake Tin", "Loaf Tin", "Bread Loaf"] },
    { id: "plants", name: "Plants", kind: "main", toPlan: false, colour: "Leaf Green", generator: "Seed Tray", source: "Seed Tray. The Wood Crate drops Potted Tomato (Tier 4) about 1 tap in 10 from Zone 1 - Level 4, Region 1, and four merge into the Seed Tray. The drop stops while a Seed Tray exists. Colour: Leaf Green.", unlock: { area: 1, level: 4, region: 1 }, tiers: ["Seedling", "Herb Pot", "Lettuce", "Potted Tomato", "Veg Trug", "Seed Tray", "Potting Bench", "Garden Shed"] },
    { id: "flowers", name: "Flowers", kind: "side", toPlan: false, colour: "Lilac", generator: "Seed Tray", source: "Seed Tray, rare. Colour: Lilac.", unlock: { area: 1, level: 4, region: 1 }, tiers: ["Daisy", "Posy", "Tulip Bunch", "Rose Bunch", "Hanging Basket", "Flower Barrow"] },
    { id: "books", name: "Books", kind: "main", toPlan: false, colour: "Deep Red", generator: "Shelf Of Books", source: "Shelf Of Books. Colour: Deep Red, when Region 2 opens. Zone 1 sees Books only as the Reading Hammock callback.", unlock: { area: 2, level: 1, region: 2 }, tiers: ["Storybook", "Picture Book", "Novel", "Book Stack", "Book Bundle", "Shelf Of Books", "Book Chest", "Bookcase"] },
    { id: "frames", name: "Frames", kind: "find", toPlan: false, colour: "Dusty Rose", generator: "Wood Crate", source: "Wood Crate, 6% of taps. One start board pair. Tier 5 and 6 are never needed in Zone 1 (Wall Mirror, Gallery Wall).", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Postcard", "Photo Print", "Small Frame", "Large Frame", "Wall Mirror", "Gallery Wall"] },
    { id: "candles", name: "Candles", kind: "find", toPlan: false, colour: "Candle Cream", generator: "Yarn Basket", source: "Yarn Basket 8% and Kitchen Cupboard 8% of taps. One start board pair.", unlock: { area: 1, level: 1, region: 1 }, tiers: ["Tea Light", "Candle", "Candle Trio", "Lantern", "Candelabra"] },
    { id: "writing", name: "Writing", kind: "side", toPlan: false, colour: "Charcoal", generator: "Shelf Of Books", source: "Shelf Of Books, rare. Colour: Charcoal.", unlock: { area: 2, level: 1, region: 2 }, tiers: ["Pencil", "Bookmark", "Notebook", "Reading Glasses", "Writing Set"] },
  ],
  callbacks: [
    { pieceId: "KIT_HERB", chainId: "plants", area: 1, level: 4, label: "Plants", fromId: "seed", note: "Herb Box: needs Plants, from the Seed Tray in Zone 1 - Level 4." },
    { pieceId: "KIT_JUG", chainId: "flowers", area: 1, level: 4, label: "Flowers", fromId: "seed", note: "Jug Of Flowers: needs Flowers, from the Seed Tray in Zone 1 - Level 4." },
    { pieceId: "GAR_HAM", chainId: "books", area: 2, level: 1, label: "Books", fromId: "books", note: "Reading Hammock: needs Books, from the Shelf Of Books in Zone 2." }
  ],
  // Names players see. Mechanics and building keep the zone number.
  zoneNames: { 1: "Our First Home" },
  zones: [
    { area: 1, region: 1 },
    { area: 2, region: 2 }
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
      area: 1, region: 1, level: 4, name: "Garden", chart: "a1l4", threshold: 9, startOpen: 2,
      unlocks: [
        { id: "seed", text: "Seed Tray, made by merging Potted Tomatoes (Plants Tier 4). From Zone 1 - Level 4 the Wood Crate drops one about 1 tap in 10. Four merge into the Seed Tray. The drop stops while a Seed Tray exists." },
        { text: "Books only as the Reading Hammock callback in Zone 1. Shelf Of Books arrives in Zone 2. No generator retires in Zone 1." }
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
        { id: "GAR_HAM", name: "Reading Hammock", needs: [{ chainId: "books", tier: 1, count: 1 }, { chainId: "yarn", tier: 6, count: 1 }] },
        { id: "GAR_BENCH", name: "Bench", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "bluepaint", tier: 5, count: 1 }] }
      ]
    },
    {
      area: 2, region: 2, level: 1, name: "", chart: "", toPlan: true, subtitle: "Level 1 to plan.",
      unlocks: [
        { id: "books", text: "Shelf Of Books, when Region 2 opens. Level 1 to plan." }
      ],
      links: [],
      pieces: []
    }
  ]
};
if (typeof window !== "undefined") window.PLAN = PLAN;
