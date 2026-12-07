// Wardrobe stock and streak rewards. Pure helpers so check.mjs can test them.

export const ITEMS = [
  { id: "scarf", slot: "neck", key: "scarf", name: "Pink scarf", price: 0, free: true, icon: "neck_scarf" },
  { id: "collar", slot: "neck", key: "collar", name: "Blue collar", price: 0, free: true, icon: "neck_collar" },
  { id: "bandana", slot: "neck", key: "bandana", name: "Bandana", price: 2, icon: "neck_bandana" },
  { id: "beanie", slot: "head", key: "beanie", name: "Beanie", price: 2, icon: "head_beanie" },
  { id: "yarn", slot: "ground", key: "yarn", name: "Yarn", price: 1, icon: "ground_yarn" },
  { id: "plant", slot: "ground", key: "plant", name: "Plant", price: 3, icon: "ground_plant" },
  { id: "flower", slot: "head", key: "flower", name: "Flower crown", price: 0, streak: 3, icon: "head_flower" },
  { id: "crown", slot: "head", key: "crown", name: "Gold crown", price: 0, streak: 10, icon: "head_crown" },
];

export const SLOTS = ["head", "neck", "ground"];

export const STREAKS = [
  { day: 1, kind: "berries", amount: 2, label: "Day 1" },
  { day: 3, kind: "item", item: "flower", label: "Day 3" },
  { day: 5, kind: "berries", amount: 4, label: "Day 5" },
  { day: 10, kind: "item", item: "crown", label: "Day 10" },
];

export function itemById(id) {
  return ITEMS.find((item) => item.id === id) || null;
}

export function blankWear() {
  return {
    owned: { scarf: true, collar: true },
    equip: {
      ink: { head: "none", neck: "scarf", ground: "none" },
      muffin: { head: "none", neck: "collar", ground: "none" },
    },
    claims: {},
  };
}

export function avatarSrc(pet, wear) {
  const fit = wear || { head: "none", neck: "none", ground: "none" };
  const head = fit.head || "none";
  const neck = fit.neck || "none";
  const ground = fit.ground || "none";
  return `art/avatars/${pet}/${pet}_${head}_${neck}_${ground}.webp`;
}

export function bustSrc(pet, wear) {
  const fit = wear || { head: "none", neck: "none" };
  return `art/avatars/${pet}/${pet}_${fit.head || "none"}_${fit.neck || "none"}_none.webp`;
}

export function buyItem(state, itemId) {
  const item = itemById(itemId);
  if (!item) return { ok: false, reason: "missing", state };
  if (state.owned[itemId]) return { ok: false, reason: "owned", state };
  if (item.streak) return { ok: false, reason: "streak", state };
  if ((state.berries || 0) < item.price) return { ok: false, reason: "berries", state };
  return {
    ok: true,
    reason: "bought",
    state: {
      ...state,
      berries: state.berries - item.price,
      owned: { ...state.owned, [itemId]: true },
    },
  };
}

export function equipItem(state, pet, itemId) {
  const item = itemById(itemId);
  if (!item || (pet !== "ink" && pet !== "muffin")) return { ok: false, state };
  if (!state.owned[itemId]) return { ok: false, reason: "owned", state };
  return {
    ok: true,
    state: {
      ...state,
      equip: {
        ...state.equip,
        [pet]: { ...state.equip[pet], [item.slot]: item.key },
      },
    },
  };
}

export function takeOff(state, pet, slot) {
  if (!state.equip[pet]) return state;
  return {
    ...state,
    equip: {
      ...state.equip,
      [pet]: { ...state.equip[pet], [slot]: "none" },
    },
  };
}

export function canClaim(state, day) {
  const reward = STREAKS.find((row) => row.day === day);
  if (!reward || state.claims[day]) return false;
  return (state.streak || 0) >= day;
}

export function claimDay(state, day) {
  if (!canClaim(state, day)) return { ok: false, state };
  const reward = STREAKS.find((row) => row.day === day);
  const next = {
    ...state,
    berries: state.berries || 0,
    owned: { ...state.owned },
    claims: { ...state.claims, [day]: true },
  };
  if (reward.kind === "berries") next.berries += reward.amount;
  if (reward.kind === "item") next.owned[reward.item] = true;
  return { ok: true, state: next, reward };
}
