// Campaign boards. One swipe slides both pets until something stops them.
// C cushion, B basket, I Ink, M Muffin, # hedge, R rock, L lily, W water, * berry.

export const MEADOW = [
  { id: "m1", zone: "meadow", par: 1, rows: ["C.B", "...", "I.M"] },
  { id: "m2", zone: "meadow", par: 2, rows: ["..CB", "....", "IM.."] },
  { id: "m3", zone: "meadow", par: 2, rows: [".CRB", "*...", "I..M"] },
  { id: "m4", zone: "meadow", par: 3, rows: ["C.B", "M#.", "I.."] },
  { id: "m5", zone: "meadow", par: 3, rows: ["C#.B", "..*.", "IM.."] },
  { id: "m6", zone: "meadow", par: 4, rows: ["CB..", "....", "#M..", "I*.."] },
  { id: "m7", zone: "meadow", par: 4, rows: ["C.RB", "M.*.", "I..."] },
  { id: "m8", zone: "meadow", par: 5, rows: [".CRB", "....", "IM*."] },
  { id: "m9", zone: "meadow", par: 5, rows: ["C..B", "....", ".R..", "IM.."] },
  { id: "m10", zone: "meadow", par: 6, rows: ["C.B.", ".#..", "I..M"] },
  { id: "m11", zone: "meadow", par: 7, rows: ["B..C", ".#.#", "..M.", "I..."] },
  { id: "m12", zone: "meadow", par: 8, rows: ["#C#B", "....", "I.*M"] },
];

export const POND = [
  { id: "p1", zone: "pond", par: 1, rows: ["C..B.", "L..L.", "I..M."] },
  { id: "p2", zone: "pond", par: 2, rows: ["..CB", "L*..", "IM.."] },
  { id: "p3", zone: "pond", par: 3, rows: ["C.B.", "ML..", "I..."] },
  { id: "p4", zone: "pond", par: 4, rows: ["C..B", "L.L.", "I...", "M..."] },
  { id: "p5", zone: "pond", par: 4, rows: ["C.WB", "L...", "I.M."] },
  { id: "p6", zone: "pond", par: 5, rows: ["C..B", "L.W.", "I.M."] },
  { id: "p7", zone: "pond", par: 6, rows: ["C.B.", ".LI.", ".M*."] },
  { id: "p8", zone: "pond", par: 7, rows: ["C..B", "L.L.", "I.M."] },
  { id: "p9", zone: "pond", par: 8, rows: ["..BC", "L.*.", "IM.."] },
];

export const DAILIES = [
  { id: "d1", zone: "meadow", par: 2, rows: ["CB..", "....", "..IM"] },
  { id: "d2", zone: "meadow", par: 2, rows: ["B#C.", "....", "M..I"] },
  { id: "d3", zone: "meadow", par: 3, rows: ["C.B", "M#.", "I.*"] },
  { id: "d4", zone: "pond", par: 3, rows: ["C.B.", "ML.*", "I..."] },
  { id: "d5", zone: "meadow", par: 4, rows: ["CB..", "....", "#M..", "I*.."] },
  { id: "d6", zone: "pond", par: 4, rows: ["C..B", "L.L.", "I...", "M*.."] },
  { id: "d7", zone: "meadow", par: 5, rows: [".C#B", "....", "IM*."] },
];

export const CAMPAIGN = [...MEADOW, ...POND];

export function dailyForKey(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return DAILIES[(h >>> 0) % DAILIES.length];
}
