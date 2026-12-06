// Versioned save. Unknown or older shapes are migrated, never trusted raw.

import { STARTERS } from "./economy.js";

const KEY = "inkandmuffin.v1";
const LEGACY = "inkandmuffin";

export function freshState() {
  return {
    v: 1,
    crumbs: 0,
    streak: 0,
    bestStreak: 0,
    freeze: 0,
    freezeWeek: null,
    lastStreakDate: null,
    hintSlips: 0,
    retryTokens: 0,
    goal: "helper-owl",
    owned: STARTERS.slice(),
    equipped: {
      paper: "paper-cream",
      ink: "ink-navy",
      cover: "cover-plain",
      helper: "helper-ink",
    },
    mute: false,
    seenDemo: { castoff: false, chain: false, ledger: false },
    days: {},
    stats: {
      castoff: { attempted: 0, solved: 0, stars: 0 },
      chain: { attempted: 0, solved: 0, stars: 0 },
      ledger: { attempted: 0, solved: 0, stars: 0 },
    },
  };
}

function num(value, fallback = 0) {
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

function sanitizeProgress(id, progress) {
  if (!progress || typeof progress !== "object") return null;
  if (id === "castoff") {
    if (!Number.isFinite(progress.mask)) return null;
    return { mask: progress.mask >>> 0, bumps: Math.min(3, num(progress.bumps)) };
  }
  if (id === "chain") {
    if (!Array.isArray(progress.words)) return null;
    const words = progress.words.filter((word) => typeof word === "string").slice(0, 24);
    if (!words.length) return null;
    return { words: words.map((word) => word.toLowerCase()), wrongs: Math.min(5, num(progress.wrongs)) };
  }
  if (id === "ledger") {
    if (!Array.isArray(progress.cells) || progress.cells.length !== 16) return null;
    const cells = progress.cells.map((value) => Math.min(9, num(value)));
    const locks = Array.isArray(progress.locks) && progress.locks.length === 16
      ? progress.locks.map((value) => (value ? 1 : 0))
      : cells.map(() => 0);
    return { cells, locks, mistakes: Math.min(4, num(progress.mistakes)) };
  }
  return null;
}

export function sanitize(data) {
  const base = freshState();
  if (!data || typeof data !== "object") return base;
  base.crumbs = num(data.crumbs);
  base.streak = num(data.streak);
  base.bestStreak = Math.max(base.streak, num(data.bestStreak));
  base.freeze = data.freeze > 0 ? 1 : 0;
  base.freezeWeek = typeof data.freezeWeek === "string" ? data.freezeWeek : null;
  base.lastStreakDate = typeof data.lastStreakDate === "string" ? data.lastStreakDate : null;
  base.hintSlips = num(data.hintSlips);
  base.retryTokens = num(data.retryTokens);
  base.mute = !!data.mute;
  base.goal = typeof data.goal === "string" ? data.goal : base.goal;
  if (Array.isArray(data.owned)) {
    const extra = data.owned.filter((id) => typeof id === "string");
    base.owned = Array.from(new Set(STARTERS.concat(extra)));
  }
  if (data.equipped && typeof data.equipped === "object") {
    for (const key of ["paper", "ink", "cover", "helper"]) {
      const id = data.equipped[key];
      if (typeof id === "string" && base.owned.includes(id)) base.equipped[key] = id;
    }
  }
  if (data.seenDemo && typeof data.seenDemo === "object") {
    for (const key of ["castoff", "chain", "ledger"]) base.seenDemo[key] = !!data.seenDemo[key];
  }
  if (data.stats && typeof data.stats === "object") {
    for (const key of ["castoff", "chain", "ledger"]) {
      const row = data.stats[key];
      if (!row || typeof row !== "object") continue;
      base.stats[key] = {
        attempted: num(row.attempted),
        solved: num(row.solved),
        stars: num(row.stars),
      };
    }
  }
  if (data.days && typeof data.days === "object") {
    for (const [date, day] of Object.entries(data.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !day || typeof day !== "object") continue;
      const clean = { closed: !!day.closed, fullSet: !!day.fullSet, bonus: num(day.bonus) };
      for (const id of ["castoff", "chain", "ledger"]) {
        const puzzle = day[id];
        if (!puzzle || typeof puzzle !== "object") continue;
        const status = puzzle.status === "solved" || puzzle.status === "failed" || puzzle.status === "playing"
          ? puzzle.status
          : null;
        if (!status) continue;
        clean[id] = {
          status,
          stars: Math.min(3, num(puzzle.stars)),
          mistakes: num(puzzle.mistakes),
          hints: num(puzzle.hints),
          awarded: num(puzzle.awarded),
          progress: status === "playing" ? sanitizeProgress(id, puzzle.progress) : null,
        };
      }
      base.days[date] = clean;
    }
  }
  return base;
}

export function loadState() {
  const store = typeof localStorage === "undefined" ? null : localStorage;
  if (!store) return freshState();
  try {
    const raw = store.getItem(KEY) || store.getItem(LEGACY);
    if (!raw) return freshState();
    return sanitize(JSON.parse(raw));
  } catch {
    return freshState();
  }
}

export function saveState(state) {
  const store = typeof localStorage === "undefined" ? null : localStorage;
  if (!store) return;
  try {
    store.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode, or a full disk */
  }
}
