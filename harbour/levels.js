// Built by make-levels.mjs. Levels are fixed; do not edit by hand.

export const AREAS = [
  {
    id: "bay",
    name: "Calm Bay",
    perk: "sun",
    perkName: "Sun bleach",
    hint: "Tap a boat and it sails straight ahead.",
    done: "Calm Bay is done. Sun bleach is yours."
  },
  {
    id: "dock",
    name: "Busy Dock",
    perk: "paint",
    perkName: "Dock paint",
    hint: "Rocks and buoys stay where they are.",
    done: "Busy Dock is done. Dock paint is yours."
  },
  {
    id: "ice",
    name: "Night Ice",
    perk: "moon",
    perkName: "Moon gloss",
    hint: "Tied boats wait until the other one leaves.",
    done: "That's the whole harbour. Moon gloss is yours."
  }
];

export const LEVELS = [
  {
    id: 1,
    area: "bay",
    cols: 4,
    rows: 4,
    boats: [
      { c: 2, r: 1, len: 2, dir: "E", hue: 0 },
      { c: 2, r: 2, len: 1, dir: "S", hue: 1 }
    ],
    blocks: []
  },
  {
    id: 2,
    area: "bay",
    cols: 4,
    rows: 4,
    boats: [
      { c: 1, r: 1, len: 2, dir: "E", hue: 0 },
      { c: 2, r: 1, len: 1, dir: "E", hue: 1 },
      { c: 2, r: 2, len: 1, dir: "S", hue: 2 }
    ],
    blocks: []
  },
  {
    id: 3,
    area: "bay",
    cols: 5,
    rows: 5,
    boats: [
      { c: 1, r: 1, len: 2, dir: "E", hue: 0 },
      { c: 3, r: 1, len: 2, dir: "E", hue: 1 },
      { c: 4, r: 1, len: 1, dir: "E", hue: 2 },
      { c: 2, r: 3, len: 1, dir: "S", hue: 3 }
    ],
    blocks: []
  },
  {
    id: 4,
    area: "bay",
    cols: 5,
    rows: 5,
    boats: [
      { c: 2, r: 2, len: 2, dir: "S", hue: 0 },
      { c: 2, r: 3, len: 2, dir: "E", hue: 1 },
      { c: 2, r: 4, len: 1, dir: "S", hue: 2 }
    ],
    blocks: []
  },
  {
    id: 5,
    area: "bay",
    cols: 5,
    rows: 5,
    boats: [
      { c: 1, r: 1, len: 2, dir: "E", hue: 0 },
      { c: 4, r: 1, len: 1, dir: "E", hue: 1 },
      { c: 3, r: 4, len: 2, dir: "S", hue: 2 },
      { c: 0, r: 0, len: 1, dir: "S", hue: 3 }
    ],
    blocks: []
  },
  {
    id: 6,
    area: "bay",
    cols: 5,
    rows: 6,
    boats: [
      { c: 1, r: 2, len: 3, dir: "S", hue: 0 },
      { c: 1, r: 3, len: 2, dir: "E", hue: 1 },
      { c: 3, r: 3, len: 2, dir: "E", hue: 2 },
      { c: 2, r: 5, len: 1, dir: "S", hue: 3 },
      { c: 4, r: 3, len: 1, dir: "E", hue: 4 }
    ],
    blocks: []
  },
  {
    id: 7,
    area: "bay",
    cols: 6,
    rows: 6,
    boats: [
      { c: 2, r: 1, len: 3, dir: "E", hue: 0 },
      { c: 4, r: 1, len: 1, dir: "E", hue: 1 },
      { c: 2, r: 4, len: 2, dir: "S", hue: 2 },
      { c: 1, r: 5, len: 2, dir: "E", hue: 3 },
      { c: 4, r: 5, len: 2, dir: "E", hue: 4 },
      { c: 2, r: 5, len: 1, dir: "S", hue: 5 }
    ],
    blocks: []
  },
  {
    id: 8,
    area: "bay",
    cols: 6,
    rows: 6,
    boats: [
      { c: 2, r: 2, len: 3, dir: "S", hue: 0 },
      { c: 1, r: 1, len: 2, dir: "E", hue: 1 },
      { c: 3, r: 3, len: 2, dir: "E", hue: 2 },
      { c: 5, r: 3, len: 1, dir: "E", hue: 3 },
      { c: 2, r: 5, len: 2, dir: "S", hue: 4 }
    ],
    blocks: []
  },
  {
    id: 9,
    area: "bay",
    cols: 6,
    rows: 6,
    boats: [
      { c: 0, r: 2, len: 3, dir: "S", hue: 0 },
      { c: 2, r: 1, len: 2, dir: "W", hue: 1 },
      { c: 5, r: 2, len: 2, dir: "S", hue: 2 },
      { c: 1, r: 3, len: 2, dir: "E", hue: 3 },
      { c: 2, r: 4, len: 2, dir: "N", hue: 4 },
      { c: 5, r: 4, len: 2, dir: "E", hue: 5 }
    ],
    blocks: []
  },
  {
    id: 10,
    area: "bay",
    cols: 6,
    rows: 7,
    boats: [
      { c: 0, r: 2, len: 3, dir: "S", hue: 0 },
      { c: 3, r: 1, len: 2, dir: "E", hue: 1 },
      { c: 5, r: 0, len: 2, dir: "N", hue: 2 },
      { c: 1, r: 3, len: 2, dir: "E", hue: 3 },
      { c: 3, r: 4, len: 2, dir: "N", hue: 4 },
      { c: 5, r: 5, len: 2, dir: "N", hue: 5 },
      { c: 5, r: 4, len: 1, dir: "W", hue: 0 }
    ],
    blocks: []
  },
  {
    id: 11,
    area: "dock",
    cols: 5,
    rows: 5,
    boats: [
      { c: 1, r: 1, len: 2, dir: "E", hue: 0 },
      { c: 2, r: 1, len: 1, dir: "E", hue: 1 },
      { c: 2, r: 4, len: 2, dir: "S", hue: 2 }
    ],
    blocks: [{ c: 3, r: 2, kind: "rock" }]
  },
  {
    id: 12,
    area: "dock",
    cols: 5,
    rows: 5,
    boats: [
      { c: 1, r: 1, len: 2, dir: "E", hue: 0 },
      { c: 4, r: 1, len: 1, dir: "E", hue: 1 },
      { c: 1, r: 4, len: 2, dir: "S", hue: 2 },
      { c: 0, r: 0, len: 1, dir: "S", hue: 3 }
    ],
    blocks: [{ c: 2, r: 0, kind: "buoy" }, { c: 2, r: 2, kind: "rock" }]
  },
  {
    id: 13,
    area: "dock",
    cols: 6,
    rows: 6,
    boats: [
      { c: 1, r: 2, len: 3, dir: "N", hue: 0 },
      { c: 3, r: 0, len: 3, dir: "E", hue: 1 },
      { c: 5, r: 2, len: 3, dir: "S", hue: 2 },
      { c: 3, r: 5, len: 3, dir: "W", hue: 3 },
      { c: 0, r: 3, len: 3, dir: "N", hue: 4 },
      { c: 5, r: 4, len: 3, dir: "E", hue: 5 }
    ],
    blocks: [{ c: 2, r: 4, kind: "rock" }, { c: 2, r: 1, kind: "buoy" }]
  },
  {
    id: 14,
    area: "dock",
    cols: 6,
    rows: 6,
    boats: [
      { c: 3, r: 2, len: 3, dir: "W", hue: 0 },
      { c: 1, r: 3, len: 3, dir: "S", hue: 1 },
      { c: 0, r: 2, len: 3, dir: "N", hue: 2 },
      { c: 3, r: 5, len: 3, dir: "E", hue: 3 },
      { c: 2, r: 0, len: 3, dir: "E", hue: 4 },
      { c: 5, r: 5, len: 3, dir: "S", hue: 5 }
    ],
    blocks: [{ c: 2, r: 1, kind: "rock" }, { c: 5, r: 1, kind: "buoy" }]
  },
  {
    id: 15,
    area: "dock",
    cols: 6,
    rows: 6,
    boats: [
      { c: 4, r: 2, len: 3, dir: "N", hue: 0 },
      { c: 4, r: 0, len: 3, dir: "E", hue: 1 },
      { c: 5, r: 2, len: 3, dir: "S", hue: 2 },
      { c: 3, r: 5, len: 3, dir: "W", hue: 3 },
      { c: 1, r: 3, len: 3, dir: "N", hue: 4 },
      { c: 0, r: 3, len: 3, dir: "N", hue: 5 },
      { c: 1, r: 1, len: 3, dir: "W", hue: 0 }
    ],
    blocks: [{ c: 3, r: 4, kind: "rock" }, { c: 2, r: 4, kind: "buoy" }, { c: 3, r: 2, kind: "rock" }]
  },
  {
    id: 16,
    area: "dock",
    cols: 6,
    rows: 7,
    boats: [
      { c: 3, r: 4, len: 3, dir: "E", hue: 0 },
      { c: 5, r: 5, len: 3, dir: "S", hue: 1 },
      { c: 3, r: 6, len: 3, dir: "W", hue: 2 },
      { c: 0, r: 4, len: 3, dir: "N", hue: 3 },
      { c: 2, r: 0, len: 3, dir: "E", hue: 4 },
      { c: 2, r: 2, len: 3, dir: "E", hue: 5 },
      { c: 4, r: 1, len: 3, dir: "N", hue: 0 }
    ],
    blocks: [{ c: 4, r: 5, kind: "rock" }, { c: 1, r: 5, kind: "buoy" }, { c: 3, r: 1, kind: "rock" }]
  },
  {
    id: 17,
    area: "dock",
    cols: 6,
    rows: 6,
    boats: [
      { c: 4, r: 4, len: 3, dir: "S", hue: 0 },
      { c: 2, r: 5, len: 3, dir: "W", hue: 1 },
      { c: 0, r: 3, len: 3, dir: "N", hue: 2 },
      { c: 2, r: 0, len: 3, dir: "E", hue: 3 },
      { c: 5, r: 2, len: 3, dir: "S", hue: 4 },
      { c: 5, r: 4, len: 2, dir: "S", hue: 5 },
      { c: 0, r: 1, len: 3, dir: "W", hue: 0 }
    ],
    blocks: [{ c: 4, r: 1, kind: "rock" }, { c: 1, r: 2, kind: "buoy" }]
  },
  {
    id: 18,
    area: "dock",
    cols: 6,
    rows: 7,
    boats: [
      { c: 2, r: 2, len: 3, dir: "N", hue: 0 },
      { c: 2, r: 0, len: 3, dir: "W", hue: 1 },
      { c: 0, r: 2, len: 3, dir: "S", hue: 2 },
      { c: 2, r: 6, len: 3, dir: "E", hue: 3 },
      { c: 5, r: 4, len: 3, dir: "N", hue: 4 },
      { c: 5, r: 1, len: 1, dir: "N", hue: 5 },
      { c: 0, r: 5, len: 3, dir: "W", hue: 1 }
    ],
    blocks: [{ c: 1, r: 4, kind: "rock" }, { c: 1, r: 1, kind: "buoy" }, { c: 1, r: 2, kind: "rock" }]
  },
  {
    id: 19,
    area: "dock",
    cols: 6,
    rows: 7,
    boats: [
      { c: 3, r: 5, len: 3, dir: "E", hue: 0 },
      { c: 5, r: 3, len: 3, dir: "N", hue: 1 },
      { c: 3, r: 0, len: 3, dir: "W", hue: 2 },
      { c: 0, r: 2, len: 3, dir: "S", hue: 3 },
      { c: 2, r: 6, len: 3, dir: "E", hue: 4 },
      { c: 4, r: 5, len: 3, dir: "S", hue: 5 },
      { c: 4, r: 6, len: 1, dir: "E", hue: 0 },
      { c: 5, r: 1, len: 3, dir: "E", hue: 1 }
    ],
    blocks: [{ c: 4, r: 2, kind: "rock" }, { c: 1, r: 4, kind: "buoy" }, { c: 3, r: 4, kind: "rock" }]
  },
  {
    id: 20,
    area: "dock",
    cols: 6,
    rows: 7,
    boats: [
      { c: 4, r: 4, len: 3, dir: "E", hue: 0 },
      { c: 5, r: 2, len: 3, dir: "N", hue: 1 },
      { c: 3, r: 0, len: 3, dir: "W", hue: 2 },
      { c: 1, r: 2, len: 3, dir: "S", hue: 3 },
      { c: 1, r: 6, len: 3, dir: "W", hue: 4 },
      { c: 1, r: 5, len: 3, dir: "W", hue: 5 },
      { c: 0, r: 2, len: 3, dir: "S", hue: 0 },
      { c: 0, r: 6, len: 3, dir: "S", hue: 1 }
    ],
    blocks: [{ c: 2, r: 3, kind: "rock" }, { c: 4, r: 5, kind: "buoy" }, { c: 2, r: 1, kind: "rock" }, { c: 4, r: 3, kind: "buoy" }]
  },
  {
    id: 21,
    area: "ice",
    cols: 5,
    rows: 5,
    boats: [
      { c: 1, r: 0, len: 2, dir: "E", hue: 0 },
      { c: 0, r: 2, len: 2, dir: "S", hue: 1, tie: 0 },
      { c: 2, r: 2, len: 3, dir: "W", hue: 2 }
    ],
    blocks: []
  },
  {
    id: 22,
    area: "ice",
    cols: 5,
    rows: 5,
    boats: [
      { c: 2, r: 0, len: 2, dir: "E", hue: 0 },
      { c: 0, r: 0, len: 1, dir: "E", hue: 1 },
      { c: 3, r: 0, len: 1, dir: "E", hue: 2 },
      { c: 2, r: 2, len: 2, dir: "S", hue: 3, tie: 0 },
      { c: 3, r: 2, len: 2, dir: "W", hue: 4 }
    ],
    blocks: []
  },
  {
    id: 23,
    area: "ice",
    cols: 5,
    rows: 6,
    boats: [
      { c: 2, r: 4, len: 3, dir: "S", hue: 0, tie: 1 },
      { c: 2, r: 5, len: 3, dir: "E", hue: 1 },
      { c: 4, r: 3, len: 3, dir: "N", hue: 2 },
      { c: 2, r: 0, len: 3, dir: "W", hue: 3 },
      { c: 2, r: 1, len: 3, dir: "W", hue: 4 }
    ],
    blocks: []
  },
  {
    id: 24,
    area: "ice",
    cols: 6,
    rows: 6,
    boats: [
      { c: 2, r: 2, len: 3, dir: "E", hue: 0, tie: 5 },
      { c: 5, r: 4, len: 3, dir: "S", hue: 1, tie: 4 },
      { c: 4, r: 2, len: 3, dir: "N", hue: 2 },
      { c: 2, r: 0, len: 3, dir: "W", hue: 3 },
      { c: 3, r: 5, len: 3, dir: "W", hue: 4 },
      { c: 1, r: 5, len: 3, dir: "S", hue: 5 }
    ],
    blocks: []
  },
  {
    id: 25,
    area: "ice",
    cols: 6,
    rows: 6,
    boats: [
      { c: 2, r: 1, len: 3, dir: "N", hue: 0, tie: 1 },
      { c: 4, r: 0, len: 3, dir: "E", hue: 1, tie: 2 },
      { c: 5, r: 2, len: 3, dir: "S", hue: 2 },
      { c: 3, r: 5, len: 3, dir: "W", hue: 3 },
      { c: 1, r: 3, len: 3, dir: "N", hue: 4 },
      { c: 5, r: 4, len: 3, dir: "E", hue: 5 }
    ],
    blocks: [{ c: 2, r: 4, kind: "floe" }]
  },
  {
    id: 26,
    area: "ice",
    cols: 6,
    rows: 6,
    boats: [
      { c: 2, r: 5, len: 3, dir: "W", hue: 0 },
      { c: 0, r: 3, len: 3, dir: "N", hue: 1 },
      { c: 2, r: 1, len: 3, dir: "E", hue: 2, tie: 4 },
      { c: 5, r: 3, len: 3, dir: "S", hue: 3, tie: 5 },
      { c: 2, r: 0, len: 3, dir: "E", hue: 4 },
      { c: 4, r: 1, len: 3, dir: "N", hue: 5 },
      { c: 5, r: 0, len: 1, dir: "N", hue: 0 }
    ],
    blocks: [{ c: 4, r: 4, kind: "floe" }]
  },
  {
    id: 27,
    area: "ice",
    cols: 6,
    rows: 7,
    boats: [
      { c: 3, r: 2, len: 3, dir: "E", hue: 0 },
      { c: 5, r: 4, len: 3, dir: "S", hue: 1 },
      { c: 3, r: 6, len: 3, dir: "W", hue: 2 },
      { c: 0, r: 4, len: 3, dir: "N", hue: 3, tie: 6 },
      { c: 2, r: 1, len: 3, dir: "E", hue: 4, tie: 5 },
      { c: 2, r: 0, len: 3, dir: "E", hue: 5 },
      { c: 1, r: 6, len: 3, dir: "S", hue: 0 }
    ],
    blocks: [{ c: 1, r: 3, kind: "floe" }, { c: 4, r: 5, kind: "floe" }]
  },
  {
    id: 28,
    area: "ice",
    cols: 6,
    rows: 7,
    boats: [
      { c: 3, r: 4, len: 3, dir: "S", hue: 0 },
      { c: 1, r: 6, len: 3, dir: "W", hue: 1, tie: 2 },
      { c: 4, r: 5, len: 3, dir: "E", hue: 2, tie: 3 },
      { c: 5, r: 3, len: 3, dir: "N", hue: 3 },
      { c: 3, r: 1, len: 3, dir: "W", hue: 4 },
      { c: 0, r: 1, len: 3, dir: "N", hue: 5, tie: 6 },
      { c: 1, r: 1, len: 3, dir: "N", hue: 0 }
    ],
    blocks: [{ c: 4, r: 2, kind: "floe" }]
  },
  {
    id: 29,
    area: "ice",
    cols: 6,
    rows: 7,
    boats: [
      { c: 3, r: 1, len: 3, dir: "W", hue: 0 },
      { c: 1, r: 1, len: 3, dir: "N", hue: 1, tie: 2 },
      { c: 0, r: 3, len: 3, dir: "S", hue: 2 },
      { c: 2, r: 5, len: 3, dir: "E", hue: 3, tie: 4 },
      { c: 2, r: 6, len: 3, dir: "E", hue: 4 },
      { c: 5, r: 5, len: 3, dir: "S", hue: 5, tie: 7 },
      { c: 4, r: 5, len: 3, dir: "S", hue: 0 },
      { c: 5, r: 6, len: 2, dir: "E", hue: 1 }
    ],
    blocks: [{ c: 1, r: 4, kind: "floe" }, { c: 5, r: 2, kind: "floe" }]
  },
  {
    id: 30,
    area: "ice",
    cols: 6,
    rows: 7,
    boats: [
      { c: 1, r: 4, len: 3, dir: "W", hue: 0, tie: 1 },
      { c: 0, r: 2, len: 3, dir: "N", hue: 1 },
      { c: 2, r: 0, len: 3, dir: "E", hue: 2 },
      { c: 4, r: 2, len: 3, dir: "S", hue: 3, tie: 6 },
      { c: 4, r: 6, len: 3, dir: "E", hue: 4, tie: 7 },
      { c: 4, r: 5, len: 3, dir: "E", hue: 5 },
      { c: 5, r: 2, len: 3, dir: "S", hue: 0 },
      { c: 5, r: 6, len: 3, dir: "S", hue: 1 }
    ],
    blocks: [{ c: 1, r: 1, kind: "floe" }, { c: 1, r: 3, kind: "floe" }]
  }
];
