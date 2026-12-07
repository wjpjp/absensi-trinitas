import { config } from '../config.js';

const TZ = config.timezone;
const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});
const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});

export function jakartaParts(date = new Date()) {
  const dateText = dateFormatter.format(date);
  const timeText = timeFormatter.format(date);
  return {
    date: dateText,
    time: timeText,
    hhmm: timeText.slice(0, 5),
    hour: Number(timeText.slice(0, 2)),
    minute: Number(timeText.slice(3, 5)),
    second: Number(timeText.slice(6, 8))
  };
}

export const todayJakarta = (date = new Date()) => jakartaParts(date).date;
export const nowJakarta = (date = new Date()) => jakartaParts(date).time;
export const nowHmJakarta = (date = new Date()) => jakartaParts(date).hhmm;

export function isDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidClock(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function addDays(dateString, amount) {
  const d = new Date(`${dateString}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + amount);
  return d.toISOString().slice(0, 10);
}

export function diffDays(from, to) {
  const a = Date.parse(`${from}T12:00:00Z`);
  const b = Date.parse(`${to}T12:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function isWeekday(dateString) {
  const day = new Date(`${dateString}T12:00:00Z`).getUTCDay();
  return day >= 1 && day <= 5;
}

export function datesBetween(from, to, { weekdaysOnly = false } = {}) {
  const out = [];
  const total = diffDays(from, to);
  if (total < 0) return out;
  for (let i = 0; i <= total; i += 1) {
    const date = addDays(from, i);
    if (!weekdaysOnly || isWeekday(date)) out.push(date);
  }
  return out;
}

export function lastSchoolDays(count, endDate = todayJakarta()) {
  const out = [];
  let cursor = endDate;
  let guard = 0;
  while (out.length < count && guard < count * 3 + 10) {
    if (isWeekday(cursor)) out.unshift(cursor);
    cursor = addDays(cursor, -1);
    guard += 1;
  }
  return out;
}

export function isLate(time, startTime) {
  if (!time) return false;
  return time.slice(0, 5) > startTime.slice(0, 5);
}

export function prettyDate(dateString) {
  if (!isDateString(dateString)) return dateString;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date(`${dateString}T12:00:00Z`));
}

export function schoolNow(now = new Date()) {
  const parts = jakartaParts(now);
  return {
    now: now.toISOString(),
    date: parts.date,
    time: parts.time,
    timezone: TZ
  };
}
