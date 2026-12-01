// Date bucketing for date grains (year, month, day).
// Bucket keys ("2026", "2026-01", "2026-01-05") sort as strings and parse with Date.parse.

import type { DateGrain } from "../spec";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Parts = { y: number; m: number; d: number };

function toParts(v: unknown): Parts | null {
  if (v === null || v === undefined || v === "") return null;

  // ISO strings: read the digits directly so time zones can't shift the day
  if (typeof v === "string") {
    const iso = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(v);
    if (iso) return { y: +iso[1], m: +iso[2], d: iso[3] ? +iso[3] : 1 };
  }

  // Date objects (Excel loader builds them in local time) and other date strings
  const date = v instanceof Date ? v : new Date(String(v));
  if (Number.isNaN(date.getTime())) return null;
  return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function bucketKey(v: unknown, grain: DateGrain): string | null {
  const p = toParts(v);
  if (!p) return null;
  if (grain === "year") return String(p.y);
  if (grain === "month") return `${p.y}-${pad(p.m)}`;
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

export function formatBucket(key: string, grain: DateGrain): string {
  const [y, m, d] = key.split("-");
  if (!m) return y ?? key;
  const month = MONTHS[Number(m) - 1];
  if (!month) return key;
  if (grain === "month" || !d) return `${month} ${y}`;
  return `${Number(d)} ${month} ${y}`;
}
