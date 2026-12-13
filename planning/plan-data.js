var PLAN = {
  chains: [
    { id: "yarn", name: "Yarn", kind: "main", toPlan: false, generator: "Yarn Basket", source: "Yarn Basket", unlock: { area: 1, level: 1 }, tiers: ["Yarn Tuft", "Yarn Ball", "Skein", "Knitted Square", "Fabric Roll", "Fabric Bundle", "Yarn Basket", "Knitting Bag", "Spinning Wheel", "Sewing Machine"] },
    { id: "buttons", name: "Buttons", kind: "side", toPlan: false, generator: "Yarn Basket", source: "Yarn Basket, rare", unlock: { area: 1, level: 1 }, tiers: ["Button", "Pair Of Buttons", "Spool Of Thread", "Button Jar", "Pincushion", "Sewing Tin"] },
    { id: "timber", name: "Timber", kind: "main", toPlan: false, generator: "Wood Crate", source: "Wood Crate", note: "Current game art is mismatched. The tier 8 file shows the Toolbox art, the Workbench art sits in the tier 9 file, and the Kennel art is unused. This needs fixing in the build.", unlock: { area: 1, level: 1 }, tiers: ["Twig", "Stick", "Stick Bundle", "Log", "Plank", "Plank Stack", "Wood Crate", "Workbench", "Log Store"] },
    { id: "fixings", name: "Fixings", kind: "side", toPlan: false, generator: "Wood Crate", source: "Wood Crate, rare", unlock: { area: 1, level: 1 }, tiers: ["Nail", "Screw", "Hinge", "Bracket", "Jar Of Screws", "Toolbox"] },
    { id: "bluepaint", name: "Blue Paint", kind: "main", toPlan: false, generator: "Brush Set", source: "Brush Set", unlock: { area: 1, level: 1 }, tiers: ["Blue Paint Drop", "Blue Paint Splodge", "Blue Paint Tube", "Blue Spray Can", "Blue Paint Pot", "Blue Paint Bucket", "Brush Set", "Painter's Trolley", "Paint Mixer"] },
    { id: "wallpaper", name: "Wallpaper", kind: "side", toPlan: false, generator: "Brush Set", source: "Brush Set, side chain. Unlocks when Area 1 - Level 3 opens.", unlock: { area: 1, level: 3 }, tiers: ["Wallpaper Scrap", "Pattern Swatch", "Wallpaper Roll", "Roll Bundle", "Paste Brush", "Pasting Table"] },
    { id: "kitchenware", name: "Kitchenware", kind: "main", toPlan: false, colour: "Terracotta", generator: "Kitchen Cupboard", source: "Kitchen Cupboard. Colour: Terracotta.", unlock: { area: 1, level: 2 }, tiers: ["Teacup", "Mug", "Teapot", "Mixing Bowl", "Dinner Plate", "Kitchen Cupboard", "Pots And Pans", "Range Cooker"] },
    { id: "baking", name: "Baking", kind: "side", toPlan: false, colour: "Warm Gold", generator: "Kitchen Cupboard", source: "Kitchen Cupboard, rare. Colour: Warm Gold.", unlock: { area: 1, level: 2 }, tiers: ["Butter Dish", "Flour Bag", "Dough", "Cake Tin", "Loaf Tin", "Bread Loaf"] },
    { id: "plants", name: "Plants", kind: "main", toPlan: false, colour: "Leaf Green", generator: "Seed Tray", source: "Seed Tray, merged from Tier 4 Plants drops of the Wood Crate. Colour: Leaf Green.", unlock: { area: 1, level: 4 }, tiers: ["Seedling", "Herb Pot", "Lettuce", "Potted Tomato", "Veg Trug", "Seed Tray", "Potting Bench", "Garden Shed"] },
    { id: "flowers", name: "Flowers", kind: "side", toPlan: false, colour: "Lilac", generator: "Seed Tray", source: "Seed Tray, rare. Colour: Lilac.", unlock: { area: 1, level: 4 }, tiers: ["Daisy", "Posy", "Tulip Bunch", "Rose Bunch", "Hanging Basket", "Flower Barrow"] },
    { id: "books", name: "Books", kind: "main", toPlan: false, colour: "Deep Red", generator: "Shelf Of Books", source: "Shelf Of Books. Colour: Deep Red. Unlocks when Area 2 opens.", unlock: { area: 2, level: 1 }, tiers: ["Storybook", "Picture Book", "Novel", "Book Stack", "Book Bundle", "Shelf Of Books", "Book Chest", "Bookcase"] },
    { id: "writing", name: "Writing", kind: "side", toPlan: false, colour: "Charcoal", generator: "Shelf Of Books", source: "Shelf Of Books, rare. Colour: Charcoal.", unlock: { area: 2, level: 1 }, tiers: ["Pencil", "Bookmark", "Notebook", "Reading Glasses", "Writing Set"] },
    { id: "christmas", name: "Christmas", kind: "daily", toPlan: false, generator: "", source: "Daily only", unlock: null, tiers: ["Ribbon", "Bow", "Bauble", "Candy Cane", "Christmas Stocking", "Small Present", "Wrapped Present", "Present Pile", "Santa's Sack", "Christmas Tree"] },
    { id: "gingerbread", name: "Gingerbread", kind: "daily", toPlan: false, generator: "", source: "Daily only", note: "This shorter list lands in the game in the next build.", unlock: null, tiers: ["Cookie Cutter", "Baking Tray", "Gingerbread Man", "Iced Gingerbread Man", "Plate Of Gingerbread", "Gingerbread House", "Gingerbread Village"] },
    { id: "snow", name: "Snow", kind: "daily", toPlan: false, generator: "", source: "Daily only", unlock: null, tiers: ["Snowflake", "Snowball", "Snowball Pile", "Small Snowman", "Snowman", "Snowman With Scarf", "Snow Family", "Igloo"] }
  ],
  callbacks: [
    { pieceId: "LIV_TEA", chainId: "kitchenware", area: 1, level: 2, label: "Kitchenware", fromId: "cupboard", note: "Teapot: needs Kitchenware, from the Kitchen Cupboard in Area 1 - Level 2." },
    { pieceId: "LIV_VASE", chainId: "flowers", area: 1, level: 4, label: "Flowers", fromId: "seed", note: "Vase of Flowers: needs Flowers, from the Seed Tray in Area 1 - Level 4." },
    { pieceId: "KIT_HERB", chainId: "plants", area: 1, level: 4, label: "Plants", fromId: "seed", note: "Herb Box: needs Plants, from the Seed Tray in Area 1 - Level 4." },
    { pieceId: "BED_WINDOW", chainId: "flowers", area: 1, level: 4, label: "Flowers", fromId: "seed", note: "Window Box: needs Flowers, from the Seed Tray in Area 1 - Level 4." },
    { pieceId: "GAR_HAM", chainId: "books", area: 2, level: 1, label: "Books", fromId: "books", note: "Reading Hammock: needs Books, from the Shelf Of Books in Area 2." }
  ],
  levels: [
    {
      area: 1, level: 1, name: "Living Room", chart: "a1l1", threshold: 7, startOpen: 1,
      unlocks: [
        { text: "Yarn Basket and Wood Crate, at the start." },
        { text: "Brush Set, in a moving box when Wall Paint opens, right after the Sofa. Drops Blue Paint only." }
      ],
      links: [
        ["LIV_SOFA", "LIV_RUG"], ["LIV_SOFA", "LIV_WALL"],
        ["LIV_RUG", "LIV_TABLE"], ["LIV_RUG", "LIV_CUSH"],
        ["LIV_WALL", "LIV_PAINTING"], ["LIV_WALL", "LIV_BOOK"],
        ["LIV_PAINTING", "LIV_LAMP"], ["LIV_BOOK", "LIV_VASE"],
        ["LIV_TABLE", "LIV_TEA"]
      ],
      pieces: [
        { id: "LIV_SOFA", name: "Sofa", needs: [{ chainId: "timber", tier: 3, count: 2 }, { chainId: "yarn", tier: 3, count: 1 }, { chainId: "buttons", tier: 1, count: 1 }] },
        { id: "LIV_RUG", name: "Rug", needs: [{ chainId: "yarn", tier: 3, count: 2 }] },
        { id: "LIV_WALL", name: "Wall Paint", needs: [{ chainId: "bluepaint", tier: 3, count: 2 }] },
        { id: "LIV_TABLE", name: "Coffee Table", needs: [{ chainId: "timber", tier: 4, count: 2 }, { chainId: "fixings", tier: 1, count: 1 }] },
        { id: "LIV_CUSH", name: "Cushions", needs: [{ chainId: "yarn", tier: 4, count: 2 }, { chainId: "buttons", tier: 1, count: 1 }] },
        { id: "LIV_PAINTING", name: "Painting", needs: [{ chainId: "bluepaint", tier: 4, count: 1 }, { chainId: "timber", tier: 4, count: 1 }] },
        { id: "LIV_BOOK", name: "Bookcase", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "timber", tier: 5, count: 1 }, { chainId: "fixings", tier: 2, count: 2 }] },
        { id: "LIV_LAMP", name: "Lamp", needs: [{ chainId: "yarn", tier: 5, count: 1 }, { chainId: "bluepaint", tier: 4, count: 1 }] },
        { id: "LIV_VASE", name: "Vase of Flowers", needs: [{ chainId: "flowers", tier: 2, count: 1 }, { chainId: "bluepaint", tier: 4, count: 1 }] },
        { id: "LIV_TEA", name: "Teapot", needs: [{ chainId: "kitchenware", tier: 3, count: 1 }] }
      ]
    },
    {
      area: 1, level: 2, name: "Kitchen", chart: "a1l2", threshold: 8, startOpen: 3,
      unlocks: [
        { id: "cupboard", text: "Kitchen Cupboard, in a moving box when Area 1 - Level 2 opens." }
      ],
      links: [
        ["KIT_TABLE", "KIT_CHAIR"], ["KIT_CHAIR", "KIT_CURT"], ["KIT_CURT", "KIT_DRESS"],
        ["KIT_WALL", "KIT_CUP"], ["KIT_CUP", "KIT_SHELF"], ["KIT_SHELF", "KIT_RANGE"],
        ["KIT_RANGE", "KIT_BREAD"], ["KIT_TABLE", "KIT_HERB"]
      ],
      pieces: [
        { id: "KIT_TABLE", name: "Table", needs: [{ chainId: "timber", tier: 5, count: 2 }, { chainId: "fixings", tier: 2, count: 1 }, { chainId: "baking", tier: 2, count: 1 }] },
        { id: "KIT_CHAIR", name: "Chairs", needs: [{ chainId: "timber", tier: 4, count: 1 }, { chainId: "yarn", tier: 4, count: 1 }] },
        { id: "KIT_CURT", name: "Curtains", needs: [{ chainId: "yarn", tier: 5, count: 2 }, { chainId: "buttons", tier: 3, count: 1 }] },
        { id: "KIT_DRESS", name: "Dresser", needs: [{ chainId: "timber", tier: 5, count: 2 }, { chainId: "bluepaint", tier: 4, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }] },
        { id: "KIT_WALL", name: "Wall Paint", needs: [{ chainId: "bluepaint", tier: 5, count: 2 }] },
        { id: "KIT_CUP", name: "Cupboards", needs: [{ chainId: "kitchenware", tier: 5, count: 1 }, { chainId: "timber", tier: 5, count: 1 }, { chainId: "fixings", tier: 4, count: 1 }] },
        { id: "KIT_SHELF", name: "Tea Shelf", needs: [{ chainId: "kitchenware", tier: 2, count: 1 }, { chainId: "timber", tier: 5, count: 1 }, { chainId: "fixings", tier: 4, count: 1 }] },
        { id: "KIT_RANGE", name: "Kitchen Stove", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "baking", tier: 5, count: 1 }, { chainId: "bluepaint", tier: 5, count: 1 }] },
        { id: "KIT_BREAD", name: "Fresh Bread", needs: [{ chainId: "baking", tier: 6, count: 4 }] },
        { id: "KIT_HERB", name: "Herb Box", needs: [{ chainId: "plants", tier: 2, count: 2 }] }
      ]
    },
    {
      area: 1, level: 3, name: "Bedroom", chart: "a1l3", threshold: 7, startOpen: 3,
      unlocks: [
        { text: "Wallpaper joins the Brush Set drops when Area 1 - Level 3 opens." }
      ],
      links: [
        ["BED_BED", "BED_QUILT"], ["BED_QUILT", "BED_CHEST"], ["BED_CHEST", "BED_MUFFIN"],
        ["BED_BED", "BED_SIDE"], ["BED_SIDE", "BED_LAUNDRY"],
        ["BED_WALL", "BED_WARD"], ["BED_WARD", "BED_MIRROR"], ["BED_WALL", "BED_WINDOW"]
      ],
      pieces: [
        { id: "BED_BED", name: "Bed", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "yarn", tier: 6, count: 1 }, { chainId: "fixings", tier: 4, count: 1 }] },
        { id: "BED_QUILT", name: "Quilt", needs: [{ chainId: "yarn", tier: 6, count: 2 }, { chainId: "wallpaper", tier: 5, count: 1 }] },
        { id: "BED_CHEST", name: "Chest Of Drawers", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }] },
        { id: "BED_MUFFIN", name: "Muffin's Bed", needs: [{ chainId: "yarn", tier: 6, count: 2 }, { chainId: "timber", tier: 6, count: 2 }] },
        { id: "BED_SIDE", name: "Bedside Table", needs: [{ chainId: "timber", tier: 6, count: 2 }, { chainId: "fixings", tier: 5, count: 1 }] },
        { id: "BED_LAUNDRY", name: "Laundry Basket", needs: [{ chainId: "yarn", tier: 4, count: 1 }, { chainId: "timber", tier: 4, count: 1 }] },
        { id: "BED_WALL", name: "Wallpaper", needs: [{ chainId: "wallpaper", tier: 3, count: 2 }] },
        { id: "BED_WARD", name: "Wardrobe", needs: [{ chainId: "timber", tier: 6, count: 2 }, { chainId: "fixings", tier: 5, count: 1 }, { chainId: "wallpaper", tier: 4, count: 1 }] },
        { id: "BED_MIRROR", name: "Mirror", needs: [{ chainId: "bluepaint", tier: 6, count: 1 }, { chainId: "fixings", tier: 3, count: 1 }] },
        { id: "BED_WINDOW", name: "Window Box", needs: [{ chainId: "flowers", tier: 2, count: 1 }, { chainId: "timber", tier: 6, count: 1 }] }
      ]
    },
    {
      area: 1, level: 4, name: "Garden", chart: "a1l4", threshold: 7, startOpen: 3,
      unlocks: [
        { id: "seed", text: "Seed Tray, merged from Tier 4 Plants drops of the Wood Crate. Four of those make the Seed Tray. Arrives with Area 1 - Level 4." }
      ],
      links: [
        ["GAR_PATH", "GAR_BENCH"], ["GAR_BENCH", "GAR_WASH"],
        ["GAR_PATH", "GAR_FLOWER"], ["GAR_FLOWER", "GAR_VEG"], ["GAR_VEG", "GAR_APPLE"], ["GAR_APPLE", "GAR_HAM"],
        ["GAR_FENCE", "GAR_ROSE"], ["GAR_FENCE", "GAR_BIRD"]
      ],
      pieces: [
        { id: "GAR_PATH", name: "Path", needs: [{ chainId: "timber", tier: 5, count: 2 }, { chainId: "fixings", tier: 5, count: 1 }] },
        { id: "GAR_BENCH", name: "Bench", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "yarn", tier: 6, count: 1 }, { chainId: "bluepaint", tier: 6, count: 1 }] },
        { id: "GAR_WASH", name: "Washing Line", needs: [{ chainId: "yarn", tier: 6, count: 1 }, { chainId: "yarn", tier: 5, count: 1 }, { chainId: "buttons", tier: 2, count: 1 }] },
        { id: "GAR_FLOWER", name: "Flower Bed", needs: [{ chainId: "plants", tier: 1, count: 2 }, { chainId: "flowers", tier: 1, count: 1 }] },
        { id: "GAR_VEG", name: "Veg Patch", needs: [{ chainId: "plants", tier: 5, count: 2 }] },
        { id: "GAR_FENCE", name: "Fence Paint", needs: [{ chainId: "bluepaint", tier: 5, count: 2 }] },
        { id: "GAR_ROSE", name: "Rose Arch", needs: [{ chainId: "timber", tier: 6, count: 1 }, { chainId: "flowers", tier: 4, count: 2 }] },
        { id: "GAR_BIRD", name: "Bird House", needs: [{ chainId: "timber", tier: 3, count: 1 }, { chainId: "fixings", tier: 2, count: 1 }, { chainId: "bluepaint", tier: 3, count: 1 }] },
        { id: "GAR_APPLE", name: "Apple Tree", needs: [{ chainId: "plants", tier: 5, count: 2 }, { chainId: "flowers", tier: 4, count: 1 }] },
        { id: "GAR_HAM", name: "Reading Hammock", needs: [{ chainId: "books", tier: 1, count: 1 }, { chainId: "yarn", tier: 6, count: 1 }] }
      ]
    },
    {
      area: 2, level: 1, name: "", chart: "", toPlan: true, subtitle: "Level 1 to plan.",
      unlocks: [
        { id: "books", text: "Shelf Of Books, when Area 2 opens. Level 1 to plan." }
      ],
      links: [],
      pieces: []
    }
  ]
};
if (typeof window !== "undefined") window.PLAN = PLAN;
