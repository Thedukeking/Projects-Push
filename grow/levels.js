"use strict";

/* The Vine House. Outcomes are fully determined by these beds. */
(function (root, factory) {
  const LEVELS = factory();
  if (typeof module === "object" && module.exports) module.exports = LEVELS;
  else root.GROW_LEVELS = LEVELS;
})(typeof self !== "undefined" ? self : this, function () {
  return [
    {
      id: "vine-1",
      name: "First Shoot",
      blurb: "Grows 1 bed at a time.",
      cost: 1,
      reward: 2,
      cadence: [1],
      rows: ["###", "S##"],
    },
    {
      id: "vine-2",
      name: "Dew Path",
      blurb: "Grows 1, then 1, then 2. The blue drop is worth 1 credit.",
      cost: 1,
      reward: 3,
      cadence: [1, 1, 2],
      rows: ["..##", "####", "#S.#"],
      bonuses: [{ x: 3, y: 0, kind: "dew" }],
    },
    {
      id: "vine-3",
      name: "Iron Trellis",
      blurb: "Same grow as Dew Path. The gray rock blocks the vine.",
      cost: 2,
      reward: 4,
      cadence: [1, 1, 2],
      rows: ["###", "X##", ".#S", ".##"],
    },
    {
      id: "vine-4",
      name: "Side Blossom",
      blurb: "The flower also fills the bed with the pink outline.",
      cost: 2,
      reward: 5,
      cadence: [1, 1, 2],
      rows: ["..##", "####", "#S##"],
      bonuses: [{ x: 2, y: 1, kind: "branch", dx: 0, dy: 1 }],
    },
    {
      id: "vine-5",
      name: "Sunseed Bend",
      blurb: "The gold seed makes that grow one bed longer.",
      cost: 3,
      reward: 6,
      cadence: [1, 1, 2],
      rows: ["####", "####", "#S.."],
      bonuses: [
        { x: 0, y: 1, kind: "burst" },
        { x: 3, y: 0, kind: "dew" },
      ],
    },
    {
      id: "vine-6",
      name: "Heartvine",
      hard: true,
      blurb: "Hard. Back to 1 bed at a time, and the shape is bigger.",
      cost: 3,
      reward: 7,
      cadence: [1],
      rows: ["X##.", "####", "#S##", ".##."],
      bonuses: [{ x: 1, y: 0, kind: "dew" }],
    },
  ];
});
