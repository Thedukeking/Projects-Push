// Civil dates in Europe/London. The puzzle day flips at London midnight.

export const LAUNCH = "2026-12-06";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function londonDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function parseDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}

export function addDays(iso, n) {
  const { y, m, d } = parseDate(iso);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${mm}-${dd}`;
}

export function daysBetween(a, b) {
  const pa = parseDate(a);
  const pb = parseDate(b);
  const ua = Date.UTC(pa.y, pa.m - 1, pa.d);
  const ub = Date.UTC(pb.y, pb.m - 1, pb.d);
  return Math.round((ub - ua) / 86400000);
}

export function isoWeek(iso) {
  const { y, m, d } = parseDate(iso);
  const date = new Date(Date.UTC(y, m - 1, d));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function weekdayIndex(iso) {
  const { y, m, d } = parseDate(iso);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function formatLong(iso) {
  const { m, d } = parseDate(iso);
  return `${WEEKDAYS[weekdayIndex(iso)]} ${d} ${MONTHS[m - 1]}`;
}

export function formatShare(iso) {
  const { m, d } = parseDate(iso);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
}

export function monthLabel(y, m) {
  return `${MONTHS[m - 1]} ${y}`;
}

export function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function inRange(iso, today) {
  return iso >= LAUNCH && iso <= today;
}
