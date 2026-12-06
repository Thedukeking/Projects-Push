// Crumbs are earned only by playing. Nothing here is sold for money.

import { daysBetween, isoWeek } from "./date.js";

export const HINT_COST = 18;

export const CATALOG = [
  { id: "paper-laid", kind: "paper", name: "Laid paper", cost: 36, note: "Quiet lines." },
  { id: "paper-speck", kind: "paper", name: "Speckled paper", cost: 72, note: "A few flecks." },
  { id: "ink-coral", kind: "ink", name: "Coral ink", cost: 28, note: "A warmer line." },
  { id: "ink-sage", kind: "ink", name: "Sage ink", cost: 48, note: "Green, and calm." },
  { id: "ink-honey", kind: "ink", name: "Honey ink", cost: 64, note: "Deep gold." },
  { id: "cover-cloth", kind: "cover", name: "Cloth cover", cost: 110, note: "Sage bookcloth." },
  { id: "cover-marble", kind: "cover", name: "Marbled cover", cost: 190, note: "A slow swirl." },
  { id: "helper-owl", kind: "helper", name: "Owl", cost: 380, note: "Sleepy, and kind." },
  { id: "helper-hedge", kind: "helper", name: "Hedgehog", cost: 480, note: "Small and bright." },
];

export const STARTERS = [
  "paper-cream",
  "ink-navy",
  "cover-plain",
  "helper-ink",
  "helper-muffin",
];

export function streakMultiplier(streak) {
  const steps = Math.floor(Math.max(0, streak || 0) / 2);
  return Math.min(0.5, steps * 0.1);
}

export function solveCrumbs(stars, archive, streak) {
  if (!stars) return 0;
  const base = 2 + stars;
  if (archive) return Math.max(1, Math.floor(base / 2));
  return Math.round(base * (1 + streakMultiplier(streak)));
}

export function fullSetCrumbs(archive, streak) {
  if (archive) return 0;
  return Math.round(4 * (1 + streakMultiplier(streak)));
}

export function catalogItem(id) {
  return CATALOG.find((item) => item.id === id) || null;
}

// One freeze a week, held at most one. Granted when the London week changes.
export function grantFreeze(state, today) {
  const week = isoWeek(today);
  if (state.freezeWeek !== week) {
    if ((state.freeze || 0) < 1) state.freeze = 1;
    state.freezeWeek = week;
  }
}

// Call only when today's three puzzles have all been attempted.
export function advanceStreak(state, today) {
  if (state.lastStreakDate === today) return state.streak;
  const last = state.lastStreakDate;
  let streak;
  if (!last) {
    streak = 1;
  } else {
    const gap = daysBetween(last, today);
    if (gap <= 0) streak = state.streak || 1;
    else if (gap === 1) streak = (state.streak || 0) + 1;
    else if (gap === 2 && state.freeze > 0) {
      state.freeze -= 1;
      streak = (state.streak || 0) + 1;
    } else streak = 1;
  }
  state.streak = streak;
  state.lastStreakDate = today;
  if (streak > (state.bestStreak || 0)) state.bestStreak = streak;
  return streak;
}

// Reserved for a later retry slip. Nothing in the shop grants one.
export function retryAvailable(state) {
  return (state.retryTokens || 0) > 0;
}
