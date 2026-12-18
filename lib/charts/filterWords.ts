// The filters in words, for the line under a chart's title: "Region: 6 of 7 · SUM(Profit) at most 10,000"

import type { Filter } from "../spec";
import type { ChartFormats } from "./fieldFormats";

const MATCH_WORDS = { contains: "contains", starts: "starts with", ends: "ends with", exact: "is" };

// One filter in words, or null when it keeps everything. total: how many values the field has.
// A dimension adds its wildcard, condition and top: "Region: contains "river", top 3 by SUM(Sales)"
function describeFilter(f: Filter, total: number, formats: ChartFormats): string | null {
  const values = describeValues(f, total, formats);
  if (f.kind !== "values") return values;
  const extras: string[] = [];
  if (f.wildcard && f.wildcard.pattern !== "") {
    let words = `${MATCH_WORDS[f.wildcard.match]} "${f.wildcard.pattern}"`;
    if (f.wildcard.exclude) words = `not ${words}`;
    extras.push(words);
  }
  if (f.condition) {
    const { by, agg, op, value } = f.condition;
    const print = formats.measure(by, agg).full;
    extras.push(`${agg.toUpperCase()}(${by}) ${op} ${print(value)}`);
  }
  if (f.top) {
    const { direction, n, by, agg } = f.top;
    extras.push(`${direction} ${n} by ${agg.toUpperCase()}(${by})`);
  }
  if (extras.length === 0) return values;
  if (values === null) return `${f.field}: ${extras.join(", ")}`;
  return `${values}, ${extras.join(", ")}`;
}

function describeValues(f: Filter, total: number, formats: ChartFormats): string | null {
  if (f.kind === "measure") {
    const name = `${f.agg.toUpperCase()}(${f.field})`;
    const print = formats.measure(f.field, f.agg).full;
    if (f.min !== null && f.max !== null) return `${name} ${print(f.min)} to ${print(f.max)}`;
    if (f.max !== null) return `${name} at most ${print(f.max)}`;
    if (f.min !== null) return `${name} at least ${print(f.min)}`;
    return null;
  }
  if (f.kind === "dates") {
    const from = f.from ? formats.bucket(f.field, f.from, "day") : null;
    const to = f.to ? formats.bucket(f.field, f.to, "day") : null;
    if (from && to) return `${f.field}: ${from} to ${to}`;
    if (from) return `${f.field}: from ${from}`;
    if (to) return `${f.field}: until ${to}`;
    return null;
  }
  const grain = f.grain;
  const named = f.values.map((v) => (grain ? formats.bucket(f.field, v, grain) : v)).join(", ");
  if (f.mode === "exclude") {
    if (f.values.length === 0) return null;
    if (f.values.length <= 2) return `${f.field}: excluding ${named}`;
    return `${f.field}: excluding ${f.values.length}`;
  }
  if (f.values.length === total) return null;
  if (f.values.length <= 2) return `${f.field}: ${named || "none"}`;
  return `${f.field}: ${f.values.length} of ${total}`;
}

// totals: how many distinct values each filtered field has, to say "3 of 7"
export function describeFilters(
  filters: Filter[],
  totals: Record<string, number>,
  formats: ChartFormats,
) {
  return filters
    .map((f) => describeFilter(f, totals[f.field] ?? 0, formats))
    .filter(Boolean)
    .join(" · ");
}
