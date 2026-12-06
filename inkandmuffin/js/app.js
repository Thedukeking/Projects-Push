import { createAudio } from "./audio.js";
import {
  assess,
  boatCells,
  castOffStars,
  dailyCastOff,
  DIRS,
  fullMask,
  solve,
  trace,
} from "./castoff.js";
import { chainHint, chainStars, dailyChain, isWord, oneApart } from "./chain.js";
import { characterSvg, helperName, LINES } from "./characters.js";
import {
  addDays,
  daysInMonth,
  formatLong,
  formatShare,
  inRange,
  LAUNCH,
  londonDate,
  monthLabel,
  parseDate,
  weekdayIndex,
} from "./date.js";
import {
  advanceStreak,
  CATALOG,
  catalogItem,
  fullSetCrumbs,
  grantFreeze,
  HINT_COST,
  solveCrumbs,
} from "./economy.js";
import { dailyLedger, ledgerStars, legalDigits } from "./ledger.js";
import { hashString, mulberry32 } from "./rng.js";
import { loadState, saveState } from "./storage.js";

const PUZZLES = [
  { id: "castoff", name: "Cast Off", line: "Tap a boat. If the lane is clear, it sails off." },
  { id: "chain", name: "Chain", line: "Change one letter at a time. Each step is a real word." },
  { id: "ledger", name: "Ledger", line: "Fill the grid so every row and column adds up." },
];
const RESULT = { 3: "Clean.", 2: "Nicely done.", 1: "That counts.", 0: "That's the answer." };
const DIR_WORD = { N: "north", E: "east", S: "south", W: "west" };
const HUES = ["#e07a5f", "#8fa387", "#d4a054", "#e6c98a", "#9bb0c4"];
const BOARD = 300;
const CELL = BOARD / 6;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const audio = createAudio();
let today = londonNow();
let state = loadState();
let view = { name: "today", date: today };
let play = null;
let helperMood = "idle";
let shownHelper = "";
let turnToken = 0;
let moodToken = 0;
let idleTimer = 0;
let sayTimer = 0;
let toastTimer = 0;
let pendingCopy = "";
let cal = { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) };

grantFreeze(state, today);
saveState(state);
audio.setMuted(state.mute);

function londonNow() {
  const value = londonDate();
  return value < LAUNCH ? LAUNCH : value;
}

function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function announce(text) {
  const live = document.getElementById("live");
  if (live) live.textContent = text || "";
}

function toast(text) {
  const node = document.getElementById("toast");
  if (!node) return;
  node.hidden = false;
  node.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.hidden = true;
  }, 2200);
}

function say(text) {
  const node = document.getElementById("say");
  if (!node) return;
  if (!text) {
    node.hidden = true;
    return;
  }
  node.hidden = false;
  node.textContent = text;
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => {
    node.hidden = true;
  }, 2200);
}

function wake() {
  if (helperMood === "doze") {
    helperMood = "idle";
    syncHelper();
  }
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    helperMood = "doze";
    syncHelper();
    say("");
  }, 20000);
}

function setMood(mood, line) {
  helperMood = mood;
  const token = ++moodToken;
  syncHelper();
  if (line) say(line);
  else if (mood === "idle" || mood === "doze") say("");
  if (mood === "wince") {
    setTimeout(() => {
      if (token === moodToken && helperMood === "wince") setMood("idle");
    }, 1500);
  }
}

function applyTheme() {
  document.body.dataset.paper = state.equipped.paper;
  document.body.dataset.ink = state.equipped.ink;
  document.body.dataset.cover = state.equipped.cover;
  document.body.dataset.view = view.name;
}

function syncHelper() {
  const id = state.equipped.helper;
  const pal = document.getElementById("pal");
  const aside = document.getElementById("margin");
  if (!pal) return;
  if (shownHelper !== id) {
    pal.innerHTML = characterSvg(id);
    shownHelper = id;
  }
  pal.dataset.mood = helperMood;
  if (aside) aside.setAttribute("aria-label", helperName(id) + " is with you");
}

function persist() {
  saveState(state);
}

function ensureDay(date) {
  if (!state.days[date]) state.days[date] = { closed: false, fullSet: false, bonus: 0 };
  return state.days[date];
}

function puzzleById(id) {
  return PUZZLES.find((puzzle) => puzzle.id === id);
}

function recordOf(date, id) {
  return state.days[date] && state.days[date][id];
}

function makePuzzle(date, id) {
  if (id === "castoff") return dailyCastOff(date);
  if (id === "chain") return dailyChain(date);
  return dailyLedger(date);
}

function begin(date, id) {
  const puzzle = makePuzzle(date, id);
  const rec = recordOf(date, id);
  const session = {
    id,
    date,
    puzzle,
    hints: rec ? rec.hints || 0 : 0,
    phase: "play",
    demo: !state.seenDemo[id],
    note: "",
    justClosed: false,
  };
  if (rec && (rec.status === "solved" || rec.status === "failed")) {
    session.phase = "done";
    session.rec = rec;
    session.demo = false;
    return session;
  }
  if (id === "castoff") {
    const full = fullMask(puzzle);
    session.mask = full;
    session.bumps = 0;
    session.reveal = -1;
    session.busy = false;
    if (rec && rec.progress) {
      session.mask = rec.progress.mask & full;
      session.bumps = Math.min(2, rec.progress.bumps || 0);
    }
  }
  if (id === "chain") {
    session.words = [puzzle.start];
    session.wrongs = 0;
    session.guess = "";
    const progress = rec && rec.progress;
    if (progress && progress.words && progress.words[0] === puzzle.start) {
      let ok = true;
      for (let i = 1; i < progress.words.length; i++) {
        if (!isWord(progress.words[i]) || !oneApart(progress.words[i - 1], progress.words[i])) ok = false;
      }
      if (ok) {
        session.words = progress.words.slice();
        session.wrongs = progress.wrongs || 0;
      }
    }
  }
  if (id === "ledger") {
    session.grid = puzzle.givens.map((row) => row.slice());
    session.locks = puzzle.givens.map((row) => row.map((value) => (value ? 1 : 0)));
    session.mistakes = 0;
    session.selected = null;
    const progress = rec && rec.progress;
    if (progress && progress.cells && progress.cells.length === 16) {
      for (let i = 0; i < 16; i++) {
        const r = (i / 4) | 0;
        const c = i % 4;
        if (puzzle.givens[r][c]) {
          session.grid[r][c] = puzzle.givens[r][c];
          session.locks[r][c] = 1;
        } else {
          session.grid[r][c] = progress.cells[i] || 0;
          session.locks[r][c] = progress.locks && progress.locks[i] ? 1 : 0;
        }
      }
      session.mistakes = progress.mistakes || 0;
    }
  }
  return session;
}

function currentProgress() {
  if (play.id === "castoff") return { mask: play.mask, bumps: play.bumps };
  if (play.id === "chain") return { words: play.words.slice(), wrongs: play.wrongs };
  const cells = [];
  const locks = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      cells.push(play.grid[r][c]);
      locks.push(play.locks[r][c] ? 1 : 0);
    }
  }
  return { cells, locks, mistakes: play.mistakes };
}

function remember() {
  if (!play || play.phase !== "play") return;
  const day = ensureDay(play.date);
  const existing = day[play.id];
  if (existing && existing.status !== "playing") return;
  day[play.id] = {
    status: "playing",
    stars: 0,
    mistakes: play.bumps || play.wrongs || play.mistakes || 0,
    hints: play.hints || 0,
    awarded: 0,
    progress: currentProgress(),
  };
  persist();
}

function maybeClose(date) {
  const day = state.days[date];
  if (!day || day.closed) return false;
  const done = PUZZLES.every((puzzle) => {
    const rec = day[puzzle.id];
    return rec && (rec.status === "solved" || rec.status === "failed");
  });
  if (!done) return false;
  day.fullSet = PUZZLES.every((puzzle) => day[puzzle.id].status === "solved");
  day.closed = true;
  day.bonus = 0;
  if (date === today) {
    advanceStreak(state, today);
    if (day.fullSet) {
      day.bonus = fullSetCrumbs(false, state.streak);
      state.crumbs += day.bonus;
    }
  }
  return true;
}

function finishPuzzle(status, stars) {
  if (!play || play.phase === "done") return;
  const day = ensureDay(play.date);
  const prev = day[play.id];
  if (prev && (prev.status === "solved" || prev.status === "failed")) {
    play.phase = "done";
    play.rec = prev;
    paint();
    return;
  }
  const archive = play.date !== today;
  const awarded = status === "solved" ? solveCrumbs(stars, archive, state.streak) : 0;
  day[play.id] = {
    status,
    stars: status === "solved" ? stars : 0,
    mistakes: play.bumps || play.wrongs || play.mistakes || 0,
    hints: play.hints || 0,
    awarded,
    progress: null,
  };
  state.crumbs += awarded;
  const stats = state.stats[play.id];
  stats.attempted += 1;
  if (status === "solved") stats.solved += 1;
  stats.stars += day[play.id].stars;
  const closed = maybeClose(play.date);
  persist();
  play.phase = "done";
  play.demo = false;
  play.note = "";
  play.rec = day[play.id];
  play.justClosed = closed;
  const line = LINES[state.equipped.helper];
  if (status === "solved" && stars === 3) {
    setMood("cheer", line.cheer);
    audio.win();
  } else if (status === "solved") {
    setMood("idle");
    audio.stamp();
  } else {
    setMood("wince", line.wince);
    audio.fail();
  }
  announce(RESULT[stars] || RESULT[0]);
  paint();
}

function spendHint() {
  if (state.hintSlips > 0) {
    state.hintSlips -= 1;
    persist();
    return true;
  }
  if (state.crumbs >= HINT_COST) {
    state.crumbs -= HINT_COST;
    persist();
    return true;
  }
  toast("A hint is " + HINT_COST + " crumbs.");
  return false;
}

function starText(rec) {
  if (!rec || rec.status === "playing") return "";
  if (rec.status === "failed") return "Missed";
  return rec.stars + (rec.stars === 1 ? " star" : " stars");
}

function stampSvg(stars) {
  if (!stars) {
    return `<svg class="stamp miss" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6c8 1 16 2 22 8 4 8 5 16 2 24-2 8-8 16-16 20-10 3-18 1-26-4-8-6-12-16-10-26 2-10 10-18 20-22 2 0 6 0 8 0z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M22 22l20 20M42 22L22 42" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  }
  const marks = [0, 1, 2].map((i) => {
    const x = 16 + i * 12;
    const on = i < stars ? "currentColor" : "none";
    return `<path d="M${x} 36l2 4.2 4.6.5-3.4 3.2.9 4.6-4.1-2.2-4.1 2.2.9-4.6-3.4-3.2 4.6-.5z" fill="${on}" stroke="currentColor" stroke-width="1.2"/>`;
  }).join("");
  return `<svg class="stamp" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5c9 1 18 3 23 10 5 8 6 18 3 26-3 9-10 16-19 19-10 3-20 1-28-5-7-6-11-16-9-26 2-11 12-20 22-24 3 0 6 0 8 0z" fill="none" stroke="currentColor" stroke-width="2.2"/>${marks}</svg>`;
}

function navCurrent() {
  if (view.name === "play") return "";
  if (view.name === "today") return view.date === today ? "today" : "archive";
  return view.name;
}

function renderHeader() {
  const current = navCurrent();
  const item = (id, label) => `<button type="button" data-go="${id}" ${current === id ? 'aria-current="page"' : ""}>${label}</button>`;
  return `<nav class="nav" aria-label="Book">${item("today", "Today")}${item("archive", "Archive")}${item("stats", "Stats")}${item("shop", "Shop")}</nav>
    <div class="tools"><p class="crumbs"><b>${state.crumbs}</b> crumbs</p>
    <button type="button" class="tool" data-action="mute" aria-pressed="${state.mute ? "true" : "false"}" aria-label="${state.mute ? "Sound off" : "Sound on"}">${state.mute ? "Muted" : "Sound"}</button></div>`;
}

function renderToday(date) {
  const day = state.days[date];
  const archive = date !== today;
  const rows = PUZZLES.map((puzzle) => {
    const rec = day && day[puzzle.id];
    const done = rec && (rec.status === "solved" || rec.status === "failed");
    const mark = done
      ? `<span class="stamp-wrap" role="img" aria-label="${esc(starText(rec))}">${stampSvg(rec.status === "solved" ? rec.stars : 0)}</span>`
      : "";
    return `<button type="button" class="puzzle-row" data-action="open" data-date="${date}" data-puzzle="${puzzle.id}">
      <span class="copy"><span class="pname">${esc(puzzle.name)}</span><span class="pline">${esc(puzzle.line)}</span></span>${mark}</button>`;
  }).join("");
  const seal = day && day.fullSet ? `<span class="seal">Full set</span>` : "";
  const banner = archive
    ? `<p class="banner">An earlier page. Crumbs are lighter, and the streak stays put.</p>`
    : `<p class="quiet">Three puzzles. The same ones for everyone.</p>`;
  const streak = !archive && state.streak ? `<p class="quiet">Streak ${state.streak}${state.freeze ? ". A freeze is tucked in." : "."}</p>` : "";
  const share = day && day.closed
    ? `<button type="button" class="share" data-action="share" data-date="${date}">Share the day</button>`
    : "";
  const inkChosen = state.equipped.helper === "helper-ink" ? " chosen" : "";
  const muffinChosen = state.equipped.helper === "helper-muffin" ? " chosen" : "";
  return `<article class="sheet">
    <i class="wash a" aria-hidden="true"></i><i class="wash b" aria-hidden="true"></i>
    <div class="mast">
      <button type="button" class="flank${inkChosen}" data-action="equip" data-id="helper-ink" aria-label="Ink, sit with me">${characterSvg("helper-ink")}${inkChosen ? '<span class="withyou">with you</span>' : ""}</button>
      <div class="brand"><h1>Ink &amp; Muffin</h1><p class="tag">a daily puzzle book</p></div>
      <button type="button" class="flank${muffinChosen}" data-action="equip" data-id="helper-muffin" aria-label="Muffin, sit with me">${characterSvg("helper-muffin")}${muffinChosen ? '<span class="withyou">with you</span>' : ""}</button>
    </div>
    <p class="dateline">${esc(formatLong(date))}${seal}</p>
    ${banner}${streak}
    <div class="rows">${rows}</div>
    ${share}
    ${pendingCopy ? `<pre class="copybox">${esc(pendingCopy)}</pre>` : ""}
  </article>`;
}

function renderArchive() {
  const rows = [];
  let cursor = today;
  while (cursor >= LAUNCH) {
    const day = state.days[cursor];
    const marks = PUZZLES.map((puzzle) => {
      const rec = day && day[puzzle.id];
      if (!rec || rec.status === "playing") return "·";
      if (rec.status === "failed") return "×";
      return "★".repeat(rec.stars);
    }).join(" ");
    rows.push(`<button type="button" class="archive-row" data-action="open-day" data-date="${cursor}"><span>${esc(formatLong(cursor))}${cursor === today ? " · today" : ""}</span><span class="marks">${marks}</span></button>`);
    if (cursor === LAUNCH) break;
    cursor = addDays(cursor, -1);
  }
  const note = today === LAUNCH ? `<p class="quiet">The book opens today.</p>` : `<p class="quiet">From 6 Dec 2026.</p>`;
  return `<article class="sheet"><i class="wash a" aria-hidden="true"></i><h1>Archive</h1>${note}<div class="list">${rows.join("")}</div></article>`;
}

function renderStats() {
  const cards = PUZZLES.map((puzzle) => {
    const row = state.stats[puzzle.id];
    const rate = row.attempted ? Math.round((row.solved / row.attempted) * 100) + "%" : "None yet";
    const avg = row.attempted ? (row.stars / row.attempted).toFixed(1) : "None yet";
    return `<div class="stat"><b>${esc(rate)}</b><span>${esc(puzzle.name)} solved</span></div><div class="stat"><b>${esc(avg)}</b><span>average stars</span></div>`;
  }).join("");
  const freeze = state.freeze ? "A freeze is tucked in." : "Freeze used.";
  const month = calendarHtml();
  return `<article class="sheet"><i class="wash b" aria-hidden="true"></i><h1>Stats</h1>
    <div class="stats">
      <div class="stat"><b>${state.streak}</b><span>streak</span></div>
      <div class="stat"><b>${state.bestStreak}</b><span>best streak</span></div>
      ${cards}
    </div>
    <p class="quiet">${freeze}</p>
    ${month}</article>`;
}

function calendarHtml() {
  const label = monthLabel(cal.y, cal.m);
  const count = daysInMonth(cal.y, cal.m);
  const first = `${cal.y}-${String(cal.m).padStart(2, "0")}-01`;
  const lead = (weekdayIndex(first) + 6) % 7;
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(`<span class="cal-day empty"></span>`);
  for (let day = 1; day <= count; day++) {
    const iso = `${cal.y}-${String(cal.m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cells.push(calendarDay(iso, day));
  }
  const now = parseDate(today);
  const atStart = cal.y === 2026 && cal.m === 12;
  const atEnd = cal.y === now.y && cal.m === now.m;
  return `<div class="cal-nav">
      <button type="button" data-action="month" data-delta="-1" ${atStart ? "disabled" : ""}>Prev</button>
      <span>${esc(label)}</span>
      <button type="button" data-action="month" data-delta="1" ${atEnd ? "disabled" : ""}>Next</button>
    </div>
    <div class="weekdays"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>
    <div class="cal-grid">${cells.join("")}</div>`;
}

function calendarDay(iso, day) {
  if (!inRange(iso, today)) return `<span class="cal-day">${day}</span>`;
  const kind = dayKind(iso);
  const mark = kind === "full" ? `<i class="tick" aria-hidden="true"></i>` : kind === "mixed" ? `<i class="half" aria-hidden="true"></i>` : kind === "partial" ? `<i class="dotmark" aria-hidden="true"></i>` : "";
  const word = kind === "full" ? "full set" : kind === "mixed" ? "attempted" : kind === "partial" ? "started" : "open";
  return `<button type="button" class="cal-day" data-action="open-day" data-date="${iso}" aria-label="${esc(formatShare(iso))}, ${word}">${day}${mark}</button>`;
}

function dayKind(iso) {
  const day = state.days[iso];
  if (!day) return "none";
  if (day.fullSet) return "full";
  const finished = PUZZLES.filter((puzzle) => {
    const rec = day[puzzle.id];
    return rec && (rec.status === "solved" || rec.status === "failed");
  });
  if (finished.length === 3) return "mixed";
  if (finished.length || PUZZLES.some((puzzle) => day[puzzle.id])) return "partial";
  return "none";
}

function renderShop() {
  const hint = `<button type="button" class="shop-row" data-action="buy-hint"><span>Hint slip<small>${HINT_COST} crumbs. You hold ${state.hintSlips}.</small></span><span class="price">Buy</span></button>`;
  const groups = ["paper", "ink", "cover", "helper"].map((kind) => {
    const title = { paper: "Paper", ink: "Ink", cover: "Covers", helper: "Companions" }[kind];
    const rows = CATALOG.filter((item) => item.kind === kind).map((item) => {
      const owned = state.owned.includes(item.id);
      const equipped = state.equipped[kind] === item.id;
      let action = "buy";
      let label = item.cost + " crumbs";
      if (owned && equipped) {
        action = "";
        label = "In the book";
      } else if (owned) {
        action = "equip";
        label = "Use";
      }
      const attrs = action ? `data-action="${action}" data-id="${item.id}"` : "disabled";
      return `<button type="button" class="shop-row" ${attrs}><span>${esc(item.name)}<small>${esc(item.note)}</small></span><span class="price">${esc(label)}</span></button>`;
    }).join("");
    return `<h2>${title}</h2><div class="list">${rows}</div>`;
  }).join("");
  const unowned = CATALOG.filter((item) => !state.owned.includes(item.id));
  let goal = "";
  if (!unowned.length) {
    goal = `<p class="quiet">The shelf is full.</p>`;
  } else {
    if (!unowned.some((item) => item.id === state.goal)) state.goal = unowned[0].id;
    const chosen = catalogItem(state.goal);
    const pct = Math.max(0, Math.min(100, Math.round((state.crumbs / chosen.cost) * 100)));
    const options = unowned.map((item) => `<option value="${item.id}" ${item.id === state.goal ? "selected" : ""}>${esc(item.name)}</option>`).join("");
    goal = `<div class="goal"><label for="goal">Saving for</label><select id="goal">${options}</select>
      <div class="goal-bar" role="img" aria-label="${state.crumbs} of ${chosen.cost} crumbs"><span class="goal-fill" style="width:${pct}%"></span></div>
      <p class="quiet">${state.crumbs} of ${chosen.cost} crumbs</p></div>`;
  }
  return `<article class="sheet"><i class="wash a" aria-hidden="true"></i><h1>Shop</h1>
    <p class="quiet">Save them up. Nothing here costs money.</p>
    <div class="list">${hint}</div>${groups}${goal}</article>`;
}

function renderStage() {
  if (view.name === "today") return renderToday(view.date);
  if (view.name === "archive") return renderArchive();
  if (view.name === "stats") return renderStats();
  if (view.name === "shop") return renderShop();
  if (view.name === "play" && play) return renderPlay();
  return renderToday(today);
}

function pager(id) {
  const index = PUZZLES.findIndex((puzzle) => puzzle.id === id);
  const prev = index === 0 ? "Cover" : "Previous";
  const next = index === 2 ? "Cover" : "Next";
  return `<div class="pager"><button type="button" data-action="page-prev">${prev}</button><span>${index + 1} of 3</span><button type="button" data-action="page-next">${next}</button></div>`;
}

function demoHtml() {
  if (!play.demo || play.phase !== "play") return "";
  let body = "";
  if (play.id === "castoff") body = `<p>A clear lane, and the boat sails off. Into another boat, it bumps.</p>`;
  if (play.id === "chain") body = `<p class="miniwords">COLD → CO<b>R</b>D</p><p>One letter. The new word has to be real.</p>`;
  if (play.id === "ledger") body = `<p>2, 5, and two empty squares. The row says 20. No number twice.</p>`;
  return `<div class="demo">${body}<button type="button" data-action="demo">Got it</button></div>`;
}

function hintButton() {
  const ready = state.hintSlips > 0 || state.crumbs >= HINT_COST;
  const cost = state.hintSlips > 0 ? "use a slip" : HINT_COST + " crumbs";
  return `<button type="button" class="texty" data-action="hint" ${ready ? "" : 'aria-disabled="true"'}>Hint, ${cost}</button>`;
}

function renderPlay() {
  const meta = puzzleById(play.id);
  const head = `<h1>${esc(meta.name)}</h1><p class="how">${esc(meta.line)}</p>${demoHtml()}`;
  let body = "";
  if (play.phase === "done") body = renderDone();
  else if (play.id === "castoff") body = renderCastOff();
  else if (play.id === "chain") body = renderChain();
  else body = renderLedger();
  return `<article class="sheet"><i class="wash a" aria-hidden="true"></i><i class="wash b" aria-hidden="true"></i>${head}${body}<p class="note">${esc(play.note || "")}</p>${pager(play.id)}</article>`;
}

function renderDone() {
  const rec = play.rec;
  const stars = rec && rec.status === "solved" ? rec.stars : 0;
  const label = rec && rec.status === "failed" ? "Missed" : stars + (stars === 1 ? " star" : " stars");
  let extra = "";
  if (rec && rec.status === "solved" && rec.awarded) {
    extra = `<p>${rec.awarded} crumbs.</p>`;
  }
  if (play.justClosed && play.date === today) {
    extra += `<p>Streak ${state.streak}.</p>`;
    if (state.days[play.date].fullSet) extra += `<p>Full set.</p>`;
  }
  const share = state.days[play.date] && state.days[play.date].closed
    ? `<button type="button" class="share" data-action="share" data-date="${play.date}">Share the day</button>`
    : "";
  let answer = "";
  if (rec && rec.status === "failed") answer = renderAnswer();
  return `<div class="result"><div role="img" aria-label="${esc(label)}">${stampSvg(stars).replace('class="stamp', 'class="bigstamp')}</div>
    <p>${esc(RESULT[stars] || RESULT[0])}</p>${extra}${answer}${share}</div>`;
}

function ledgerMarkup(grid, locks, rowSums, colSums, interactive, selected) {
  let html = `<div class="sumgrid">`;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const value = grid[r][c] || "";
      const locked = locks[r][c];
      const picked = selected && selected[0] === r && selected[1] === c;
      const cls = `cell${locked ? " given" : ""}${picked ? " picked" : ""}${!locked && value ? " inked" : ""}`;
      if (interactive && !locked) {
        html += `<button type="button" class="${cls}" data-cell="${r}-${c}" aria-label="Row ${r + 1} column ${c + 1}, ${value || "empty"}">${value}</button>`;
      } else {
        html += `<span class="${cls}">${value}</span>`;
      }
    }
    html += `<span class="sum">${rowSums[r]}</span>`;
  }
  for (const sum of colSums) html += `<span class="sum">${sum}</span>`;
  html += `<span></span></div>`;
  return html;
}

function renderAnswer() {
  if (play.id === "castoff") {
    return `<p>They leave in this order.</p>${castBoard(play.puzzle, fullMask(play.puzzle), { numbers: true, interactive: false })}`;
  }
  if (play.id === "chain") {
    return `<p class="path">${play.puzzle.path.map(esc).join(" → ")}</p>`;
  }
  const locks = play.puzzle.givens.map((row) => row.map((value) => (value ? 1 : 0)));
  return ledgerMarkup(play.puzzle.solution, locks, play.puzzle.rowSums, play.puzzle.colSums, false, null);
}

function wobble(x1, y1, x2, y2, rng) {
  let d = `M ${x1} ${y1}`;
  for (let i = 1; i <= 4; i++) {
    const t = i / 4;
    const jx = i === 4 ? 0 : (rng() - 0.5) * 2.4;
    const jy = i === 4 ? 0 : (rng() - 0.5) * 2.4;
    d += ` L ${(x1 + (x2 - x1) * t + jx).toFixed(1)} ${(y1 + (y2 - y1) * t + jy).toFixed(1)}`;
  }
  return d;
}

function gridSvg(seed) {
  const rng = mulberry32(hashString("grid|" + seed));
  let lines = "";
  for (let i = 0; i <= 6; i++) {
    lines += `<path d="${wobble(0, i * CELL, BOARD, i * CELL, rng)}"/>`;
    lines += `<path d="${wobble(i * CELL, 0, i * CELL, BOARD, rng)}"/>`;
  }
  return `<svg class="grid" viewBox="0 0 ${BOARD} ${BOARD}" aria-hidden="true"><ellipse class="sea" cx="154" cy="168" rx="120" ry="86"/>${lines}</svg>`;
}

function boatGraphic(boat, number) {
  const cells = boatCells(boat);
  const cs = cells.map((cell) => cell.c);
  const rs = cells.map((cell) => cell.r);
  const minC = Math.min(...cs);
  const maxC = Math.max(...cs);
  const minR = Math.min(...rs);
  const maxR = Math.max(...rs);
  const x = minC * CELL;
  const y = minR * CELL;
  const w = (maxC - minC + 1) * CELL;
  const h = (maxR - minR + 1) * CELL;
  const bow = cells[0];
  const stern = cells[cells.length - 1];
  const bx = (bow.c + 0.5) * CELL;
  const by = (bow.r + 0.5) * CELL;
  const sx = (stern.c + 0.5) * CELL;
  const sy = (stern.r + 0.5) * CELL;
  const dx = bx - sx;
  const dy = by - sy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const half = CELL * 0.28;
  const tip = [bx + ux * CELL * 0.36, by + uy * CELL * 0.36];
  const sl = [sx - ux * CELL * 0.22 + px * half, sy - uy * CELL * 0.22 + py * half];
  const sr = [sx - ux * CELL * 0.22 - px * half, sy - uy * CELL * 0.22 - py * half];
  const ml = [sx + ux * len * 0.45 + px * half * 1.05, sy + uy * len * 0.45 + py * half * 1.05];
  const mr = [sx + ux * len * 0.45 - px * half * 1.05, sy + uy * len * 0.45 - py * half * 1.05];
  const back = [sx - ux * CELL * 0.36, sy - uy * CELL * 0.36];
  const hull = `M ${sl.map(n => n.toFixed(1)).join(" ")} Q ${ml.map(n => n.toFixed(1)).join(" ")} ${tip.map(n => n.toFixed(1)).join(" ")} Q ${mr.map(n => n.toFixed(1)).join(" ")} ${sr.map(n => n.toFixed(1)).join(" ")} Q ${back.map(n => n.toFixed(1)).join(" ")} ${sl.map(n => n.toFixed(1)).join(" ")}`;
  const deck = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${(bx - ux * 6).toFixed(1)} ${(by - uy * 6).toFixed(1)}`;
  const wash = `<ellipse class="boat-wash" cx="${(sx + ux * len * 0.4 + 4).toFixed(1)}" cy="${(sy + uy * len * 0.4 + 3).toFixed(1)}" rx="${(Math.max(w, h) * 0.26).toFixed(1)}" ry="${(CELL * 0.2).toFixed(1)}" fill="${HUES[boat.hue % 5]}"/>`;
  const num = number ? `<text class="ord" x="${(x + w / 2).toFixed(1)}" y="${(y + h / 2 + 6).toFixed(1)}" text-anchor="middle">${number}</text>` : "";
  const svg = `<svg viewBox="${x} ${y} ${w} ${h}" aria-hidden="true">${wash}<path class="hull" d="${hull}"/><path class="deck" d="${deck}"/>${num}</svg>`;
  return {
    svg,
    style: `left:${(minC / 6) * 100}%;top:${(minR / 6) * 100}%;width:${((maxC - minC + 1) / 6) * 100}%;height:${((maxR - minR + 1) / 6) * 100}%`,
  };
}

function castBoard(level, mask, opts) {
  const numbers = opts && opts.numbers;
  const interactive = !opts || opts.interactive !== false;
  const highlight = opts && opts.highlight;
  const order = numbers && level.solution ? level.solution : assess(level).solution;
  let boats = "";
  level.boats.forEach((boat, index) => {
    if ((mask & (1 << index)) === 0) return;
    const graphic = boatGraphic(boat, numbers ? order.indexOf(index) + 1 : 0);
    const hinted = highlight === index ? " hinted" : "";
    if (interactive) {
      boats += `<button type="button" class="boat${hinted}" data-boat="${index}" style="${graphic.style}" aria-label="Boat facing ${DIR_WORD[boat.dir]}">${graphic.svg}</button>`;
    } else {
      boats += `<div class="boat" style="${graphic.style}">${graphic.svg}</div>`;
    }
  });
  return `<div class="board">${gridSvg(level.boats.length + ":" + (play ? play.date : "x"))}${boats}</div>`;
}

function renderCastOff() {
  const left = 3 - play.bumps;
  const hearts = [0, 1, 2].map((i) => `<span class="heart${i >= left ? " gone" : ""}"><svg viewBox="0 0 24 22" aria-hidden="true"><path fill="currentColor" d="M12 19.4C7.2 16.2 3.2 13.2 2.2 9.4 1.2 5.8 3.6 3.2 6.6 3.2c1.8 0 3.2.9 4.1 2.2C11.6 4.1 13 3.2 14.8 3.2c3 0 5.4 2.6 4.4 6.2-1 3.8-5 6.8-7.2 10z"/></svg></span>`).join("");
  return `<div class="hearts" role="img" aria-label="${left} hearts left">${hearts}</div>
    ${castBoard(play.puzzle, play.mask, { highlight: play.reveal })}
    <div class="actions">${hintButton()}</div>`;
}

function renderChain() {
  const words = play.words.map((word, index) => {
    const prev = play.words[index - 1];
    const letters = word.split("").map((ch, i) => `<span class="${prev && prev[i] !== ch ? "changed" : ""}">${esc(ch)}</span>`).join("");
    return `<p class="linkword">${letters}</p>`;
  }).join("");
  const slots = Array.from({ length: play.puzzle.length }, (_, i) => {
    const ch = play.guess[i] || "";
    return `<span class="slot${i === play.guess.length ? " cur" : ""}">${esc(ch)}</span>`;
  }).join("");
  const dots = Array.from({ length: 5 }, (_, i) => `<i class="dot${i < play.wrongs ? " used" : ""}"></i>`).join("");
  const keys = "abcdefghijklmnopqrstuvwxyz".split("").map((letter) => `<button type="button" class="key" data-letter="${letter}">${letter}</button>`).join("");
  return `<div class="chain-top"><p class="par">Reach</p><p class="goalword">${esc(play.puzzle.end)}</p><p class="par">Par ${play.puzzle.par}</p></div>
    <div class="dots" role="img" aria-label="${5 - play.wrongs} wrong guesses left">${dots}</div>
    <div class="words">${words}</div>
    <div class="slots" aria-hidden="true">${slots}</div>
    <div class="keys">${keys}<button type="button" class="key wide" data-action="backspace">Back</button><button type="button" class="key wide" data-action="enter">Enter</button></div>
    <div class="actions">${hintButton()}</div>`;
}

function renderLedger() {
  const pad = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => `<button type="button" data-digit="${digit}">${digit}</button>`).join("");
  const left = 4 - play.mistakes;
  return `<p class="tries">${left} ${left === 1 ? "try" : "tries"} left</p>
    ${ledgerMarkup(play.grid, play.locks, play.puzzle.rowSums, play.puzzle.colSums, true, play.selected)}
    <div class="pad">${pad}</div>
    <div class="actions">${hintButton()}</div>`;
}

function paint() {
  const active = document.activeElement;
  let restore = "";
  if (active && active.dataset) {
    if (active.dataset.letter) restore = `[data-letter="${active.dataset.letter}"]`;
    else if (active.dataset.digit) restore = `[data-digit="${active.dataset.digit}"]`;
  }
  applyTheme();
  document.getElementById("top").innerHTML = renderHeader();
  document.getElementById("stage").innerHTML = renderStage();
  syncHelper();
  if (restore) {
    const node = document.querySelector(restore);
    if (node) node.focus();
  }
}

function turnTo(next) {
  const token = ++turnToken;
  const go = () => {
    if (token !== turnToken) return;
    view = next;
    if (next.name !== "play") play = null;
    pendingCopy = next.name === "today" ? pendingCopy : "";
    paint();
  };
  const stage = document.getElementById("stage");
  const sheet = stage && stage.querySelector(".sheet");
  if (reduceMotion || !sheet) {
    audio.page();
    go();
    return;
  }
  const toastNode = document.getElementById("toast");
  if (toastNode) toastNode.hidden = true;
  audio.page();
  sheet.classList.add("turn-out");
  setTimeout(() => {
    if (token !== turnToken) return;
    go();
    const nextSheet = document.querySelector("#stage .sheet");
    if (!nextSheet) return;
    nextSheet.classList.add("turn-in");
    setTimeout(() => {
      if (token === turnToken) nextSheet.classList.remove("turn-in");
    }, 400);
  }, 260);
}

function openPuzzle(date, id) {
  if (!inRange(date, today)) return;
  play = begin(date, id);
  turnTo({ name: "play", date });
}

function openBook(date) {
  turnTo({ name: "today", date });
}

function equip(id) {
  if (!state.owned.includes(id)) {
    toast("Not on the shelf yet.");
    return;
  }
  const slots = {
    "paper-cream": "paper",
    "paper-laid": "paper",
    "paper-speck": "paper",
    "ink-navy": "ink",
    "ink-coral": "ink",
    "ink-sage": "ink",
    "ink-honey": "ink",
    "cover-plain": "cover",
    "cover-cloth": "cover",
    "cover-marble": "cover",
    "helper-ink": "helper",
    "helper-muffin": "helper",
    "helper-owl": "helper",
    "helper-hedge": "helper",
  };
  const slot = slots[id];
  if (!slot) return;
  state.equipped[slot] = id;
  persist();
  applyTheme();
  syncHelper();
  paint();
}

function buy(id) {
  const item = catalogItem(id);
  if (!item || state.owned.includes(id)) return;
  if (state.crumbs < item.cost) {
    toast("Not enough crumbs.");
    return;
  }
  state.crumbs -= item.cost;
  state.owned.push(id);
  equip(id);
  audio.stamp();
  toast(item.name + " is yours.");
}

function buyHint() {
  if (state.crumbs < HINT_COST) {
    toast("A hint is " + HINT_COST + " crumbs.");
    return;
  }
  state.crumbs -= HINT_COST;
  state.hintSlips += 1;
  persist();
  audio.pencil();
  paint();
  toast("A hint slip, tucked in.");
}

async function shareDay(date) {
  const day = state.days[date];
  if (!day || !day.closed) return;
  const lines = ["Ink & Muffin " + formatShare(date)];
  for (const puzzle of PUZZLES) {
    const rec = day[puzzle.id];
    if (!rec || rec.status === "failed") lines.push(puzzle.name + " x");
    else lines.push(puzzle.name + " " + "★".repeat(rec.stars) + "☆".repeat(3 - rec.stars));
  }
  if (date === today) lines.push("Streak " + state.streak);
  const text = lines.join("\n");
  pendingCopy = text;
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    copied = false;
  }
  if (navigator.share) {
    try {
      await navigator.share({ text });
    } catch {
      /* dismissed, the copy still stands */
    }
  }
  toast(copied ? "Copied." : "Here it is, to copy.");
  paint();
}

function shiftMonth(delta) {
  let y = cal.y;
  let m = cal.m + delta;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  if (m > 12) {
    m = 1;
    y += 1;
  }
  const now = parseDate(today);
  if (y < 2026 || (y === 2026 && m < 12)) return;
  if (y > now.y || (y === now.y && m > now.m)) return;
  cal = { y, m };
  paint();
}

function animateBoat(index, dir, cells, leave) {
  const button = document.querySelector(`[data-boat="${index}"]`);
  if (reduceMotion || !button || !button.animate) return Promise.resolve();
  const board = button.closest(".board");
  const cell = board ? board.clientWidth / 6 : 48;
  const dist = leave ? (cells + 1.4) * cell : Math.max(14, cells * cell * 0.5);
  const dx = DIRS[dir].c * dist;
  const dy = DIRS[dir].r * dist;
  const frames = leave
    ? [{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 }]
    : [{ transform: "translate(0,0)" }, { transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0,0)" }];
  return button.animate(frames, {
    duration: leave ? 460 : 280,
    easing: leave ? "ease-in" : "ease-out",
    fill: "forwards",
  }).finished.catch(() => {});
}

async function tapBoat(index) {
  if (!play || play.busy || play.phase !== "play") return;
  if ((play.mask & (1 << index)) === 0) return;
  const result = trace(play.puzzle, play.mask, index);
  const boat = play.puzzle.boats[index];
  play.reveal = -1;
  if (result.type === "clear") {
    play.busy = true;
    audio.sail();
    await animateBoat(index, boat.dir, result.steps + boat.len, true);
    play.mask &= ~(1 << index);
    play.busy = false;
    if (play.mask === 0) {
      finishPuzzle("solved", castOffStars(play.bumps));
      return;
    }
    play.note = "Off it goes.";
    remember();
    paint();
    return;
  }
  play.busy = true;
  audio.bump();
  setMood("wince", LINES[state.equipped.helper].wince);
  await animateBoat(index, boat.dir, Math.max(0.4, result.steps), false);
  play.bumps += 1;
  play.busy = false;
  const left = 3 - play.bumps;
  play.note = "Bumped.";
  announce("Bumped. " + left + (left === 1 ? " heart left." : " hearts left."));
  if (play.bumps >= 3) {
    finishPuzzle("failed", 0);
    return;
  }
  remember();
  paint();
}

function hintCast() {
  if (!play || play.busy) return;
  if (!spendHint()) return;
  const path = solve(play.puzzle, play.mask);
  play.hints += 1;
  play.reveal = path && path.length ? path[0] : -1;
  play.note = play.reveal >= 0 ? "This one can leave." : "No clear boat.";
  audio.pencil();
  remember();
  paint();
}

function typeLetter(letter) {
  if (play.guess.length >= play.puzzle.length) return;
  play.guess += letter;
  audio.pencil();
  paint();
}

function backspace() {
  play.guess = play.guess.slice(0, -1);
  paint();
}

function submitGuess() {
  const guess = play.guess;
  if (guess.length !== play.puzzle.length) {
    play.note = play.puzzle.length + " letters.";
    announce(play.note);
    paint();
    return;
  }
  const current = play.words[play.words.length - 1];
  let why = "";
  if (!isWord(guess)) why = "Not a word.";
  else if (!oneApart(current, guess)) why = "Change one letter.";
  else if (play.words.includes(guess)) why = "Already in the chain.";
  if (why) {
    play.wrongs += 1;
    play.guess = "";
    play.note = why;
    setMood("wince", LINES[state.equipped.helper].wince);
    audio.bump();
    announce(why);
    if (play.wrongs >= 5) {
      finishPuzzle("failed", 0);
      return;
    }
    remember();
    paint();
    return;
  }
  play.words.push(guess);
  play.guess = "";
  play.note = "";
  audio.pencil();
  if (guess === play.puzzle.end) {
    finishPuzzle("solved", chainStars(play.words.length - 1, play.puzzle.par));
    return;
  }
  remember();
  paint();
}

function hintChain() {
  if (!spendHint()) return;
  const next = chainHint(play.words[play.words.length - 1], play.puzzle.end);
  if (!next || play.words.includes(next)) {
    play.note = "No step from here.";
    paint();
    return;
  }
  play.hints += 1;
  play.words.push(next);
  play.guess = "";
  play.note = "Try " + next + ".";
  audio.pencil();
  if (next === play.puzzle.end) {
    finishPuzzle("solved", chainStars(play.words.length - 1, play.puzzle.par));
    return;
  }
  remember();
  paint();
}

function selectCell(r, c) {
  if (play.locks[r][c]) return;
  play.selected = [r, c];
  play.note = "";
  paint();
}

function ledgerStuck() {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (play.grid[r][c]) continue;
      if (!legalDigits(play.puzzle, play.grid, r, c).length) return true;
    }
  }
  return false;
}

function ledgerFull() {
  return play.grid.every((row) => row.every(Boolean));
}

function missLedger(message) {
  play.mistakes += 1;
  play.note = message;
  setMood("wince", LINES[state.equipped.helper].wince);
  audio.bump();
  const left = 4 - play.mistakes;
  announce(message + " " + left + (left === 1 ? " try left." : " tries left."));
  if (play.mistakes >= 4) {
    finishPuzzle("failed", 0);
    return;
  }
  remember();
  paint();
}

function placeDigit(digit) {
  if (!play.selected) {
    play.note = "Choose a square.";
    announce(play.note);
    paint();
    return;
  }
  const [r, c] = play.selected;
  if (play.locks[r][c]) return;
  const legal = legalDigits(play.puzzle, play.grid, r, c);
  if (!legal.includes(digit)) {
    missLedger("That number does not fit.");
    return;
  }
  play.grid[r][c] = digit;
  if (ledgerStuck()) {
    play.grid[r][c] = 0;
    missLedger("That path is closed.");
    return;
  }
  audio.pencil();
  play.note = "";
  if (ledgerFull()) {
    finishPuzzle("solved", ledgerStars(play.mistakes, play.hints));
    return;
  }
  remember();
  paint();
}

function hintLedger() {
  if (!spendHint()) return;
  play.hints += 1;
  let best = null;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (play.grid[r][c]) continue;
      const legal = legalDigits(play.puzzle, play.grid, r, c);
      const answer = play.puzzle.solution[r][c];
      if (!legal.includes(answer)) continue;
      if (!best || legal.length < best.n) best = { r, c, n: legal.length, answer };
    }
  }
  if (!best) {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (!play.locks[r][c] && play.grid[r][c] && play.grid[r][c] !== play.puzzle.solution[r][c]) {
          play.grid[r][c] = 0;
        }
      }
    }
    for (let r = 0; r < 4 && !best; r++) {
      for (let c = 0; c < 4; c++) {
        if (play.grid[r][c]) continue;
        const legal = legalDigits(play.puzzle, play.grid, r, c);
        const answer = play.puzzle.solution[r][c];
        if (legal.includes(answer) && (!best || legal.length < best.n)) best = { r, c, n: legal.length, answer };
      }
    }
  }
  if (!best) {
    play.note = "Nothing to show.";
    remember();
    paint();
    return;
  }
  for (let i = 0; i < 4; i++) {
    if (i !== best.c && !play.locks[best.r][i] && play.grid[best.r][i] === best.answer) play.grid[best.r][i] = 0;
    if (i !== best.r && !play.locks[i][best.c] && play.grid[i][best.c] === best.answer) play.grid[i][best.c] = 0;
  }
  play.grid[best.r][best.c] = best.answer;
  play.locks[best.r][best.c] = 1;
  play.note = "One square, filled in.";
  audio.pencil();
  if (ledgerFull()) {
    finishPuzzle("solved", ledgerStars(play.mistakes, play.hints));
    return;
  }
  remember();
  paint();
}

function useHint() {
  if (!play || play.phase !== "play") return;
  if (play.id === "castoff") hintCast();
  else if (play.id === "chain") hintChain();
  else hintLedger();
}

function turnPage(delta) {
  if (!play) return;
  const index = PUZZLES.findIndex((puzzle) => puzzle.id === play.id);
  const next = index + delta;
  if (next < 0 || next > 2) openBook(play.date);
  else openPuzzle(play.date, PUZZLES[next].id);
}

function onClick(event) {
  const node = event.target.closest("button, select");
  wake();
  if (!node || node.disabled) return;
  if (node.dataset.go) {
    const name = node.dataset.go;
    if (name === "today") turnTo({ name: "today", date: today });
    else turnTo({ name });
    return;
  }
  const action = node.dataset.action;
  if (action === "mute") {
    state.mute = !state.mute;
    audio.setMuted(state.mute);
    persist();
    paint();
    return;
  }
  if (action === "open") {
    openPuzzle(node.dataset.date, node.dataset.puzzle);
    return;
  }
  if (action === "open-day") {
    openBook(node.dataset.date);
    return;
  }
  if (action === "equip") {
    equip(node.dataset.id);
    return;
  }
  if (action === "buy") {
    buy(node.dataset.id);
    return;
  }
  if (action === "buy-hint") {
    buyHint();
    return;
  }
  if (action === "share") {
    shareDay(node.dataset.date);
    return;
  }
  if (action === "month") {
    shiftMonth(Number(node.dataset.delta));
    return;
  }
  if (action === "demo") {
    state.seenDemo[play.id] = true;
    play.demo = false;
    persist();
    paint();
    return;
  }
  if (action === "hint") {
    useHint();
    return;
  }
  if (action === "page-prev") {
    turnPage(-1);
    return;
  }
  if (action === "page-next") {
    turnPage(1);
    return;
  }
  if (action === "backspace") {
    backspace();
    return;
  }
  if (action === "enter") {
    submitGuess();
    return;
  }
  if (node.dataset.boat != null && play && play.id === "castoff") {
    tapBoat(Number(node.dataset.boat));
    return;
  }
  if (node.dataset.letter && play && play.id === "chain") {
    typeLetter(node.dataset.letter);
    return;
  }
  if (node.dataset.digit && play && play.id === "ledger") {
    placeDigit(Number(node.dataset.digit));
    return;
  }
  if (node.dataset.cell && play && play.id === "ledger") {
    const [r, c] = node.dataset.cell.split("-").map(Number);
    selectCell(r, c);
  }
}

function onChange(event) {
  if (event.target.id !== "goal") return;
  state.goal = event.target.value;
  persist();
  paint();
}

function onKey(event) {
  wake();
  if (!play || view.name !== "play" || play.phase !== "play") return;
  if (play.id === "chain") {
    if (event.key === "Backspace") {
      event.preventDefault();
      backspace();
    } else if (event.key === "Enter") {
      event.preventDefault();
      submitGuess();
    } else if (/^[a-zA-Z]$/.test(event.key)) {
      event.preventDefault();
      typeLetter(event.key.toLowerCase());
    }
  } else if (play.id === "ledger" && /^[1-9]$/.test(event.key)) {
    event.preventDefault();
    placeDigit(Number(event.key));
  }
}

document.getElementById("app").addEventListener("click", onClick);
document.getElementById("app").addEventListener("change", onChange);
document.addEventListener("keydown", onKey);
document.addEventListener("pointerdown", wake);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  const now = londonNow();
  if (now === today) return;
  const prev = today;
  today = now;
  grantFreeze(state, today);
  persist();
  if (view.name === "today" && view.date === prev) view.date = today;
  cal = { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) };
  paint();
});

applyTheme();
syncHelper();
paint();
wake();
announce("Ink and Muffin. " + formatLong(today));
