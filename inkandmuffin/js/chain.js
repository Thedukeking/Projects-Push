// Word chain. One letter changes, and every step is a listed word.

import { WORDS_4, WORDS_5 } from "./words.js";
import { hashString, mulberry32 } from "./rng.js";

const LISTS = { 4: WORDS_4, 5: WORDS_5 };
const graphs = {};

function build(words) {
  const adj = new Map(words.map((word) => [word, []]));
  const buckets = new Map();
  const width = words[0].length;
  for (const word of words) {
    for (let i = 0; i < width; i++) {
      const key = word.slice(0, i) + "_" + word.slice(i + 1);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(word);
    }
  }
  for (const group of buckets.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        adj.get(group[i]).push(group[j]);
        adj.get(group[j]).push(group[i]);
      }
    }
  }
  return { adj, rank: new Map(words.map((word, index) => [word, index])), words };
}

function graph(len) {
  if (!graphs[len]) graphs[len] = build(LISTS[len]);
  return graphs[len];
}

export function isWord(word) {
  if (!word || (word.length !== 4 && word.length !== 5)) return false;
  return graph(word.length).adj.has(word);
}

export function oneApart(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diffs = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diffs++;
  return diffs === 1;
}

function bfs(adj, start, cap) {
  const dist = new Map([[start, 0]]);
  const prev = new Map([[start, null]]);
  const q = [start];
  let head = 0;
  while (head < q.length) {
    const word = q[head++];
    const depth = dist.get(word);
    if (cap != null && depth >= cap) continue;
    for (const next of adj.get(word)) {
      if (dist.has(next)) continue;
      dist.set(next, depth + 1);
      prev.set(next, word);
      q.push(next);
    }
  }
  return { dist, prev };
}

function unwind(prev, target) {
  const path = [];
  let cur = target;
  while (cur) {
    path.push(cur);
    cur = prev.get(cur);
  }
  path.reverse();
  return path;
}

function pick(len, rng) {
  const { adj, rank, words } = graph(len);
  const common = words.slice(0, Math.min(150, words.length));
  const order = common.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  const prefer = 4 + Math.floor(rng() * 3);
  const wants = [prefer, 4, 5, 6].filter((value, index, all) => all.indexOf(value) === index);
  for (const start of order) {
    const { dist, prev } = bfs(adj, start, 6);
    for (const want of wants) {
      const cands = [];
      for (const [word, depth] of dist) {
        if (depth === want && rank.get(word) < 190) cands.push(word);
      }
      if (!cands.length) continue;
      const end = cands[Math.floor(rng() * cands.length)];
      const path = unwind(prev, end);
      if (path.length !== want + 1) continue;
      return { start, end, par: want, path, length: len };
    }
  }
  return null;
}

const cache = new Map();

export function dailyChain(dateStr) {
  if (cache.has(dateStr)) return cache.get(dateStr);
  const rng = mulberry32(hashString("chain|" + dateStr));
  const order = rng() < 0.4 ? [5, 4] : [4, 5];
  let puzzle = null;
  for (const len of order) {
    puzzle = pick(len, rng);
    if (puzzle) break;
  }
  if (!puzzle) throw new Error("No chain for " + dateStr);
  cache.set(dateStr, puzzle);
  return puzzle;
}

export function chainStars(steps, par) {
  if (steps <= par) return 3;
  if (steps <= par + 2) return 2;
  return 1;
}

export function chainHint(current, end) {
  const { adj } = graph(current.length);
  const { prev, dist } = bfs(adj, current, null);
  if (!dist.has(end)) return null;
  const path = unwind(prev, end);
  return path[1] || null;
}
