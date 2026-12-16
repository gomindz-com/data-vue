// The filters in words, for the line under a chart's title: "Region: 6 of 7 · SUM(Profit) at most 10,000"

import type { Filter } from "../spec";
import type { ChartFormats } from "./fieldFormats";

// One filter in words, or null when it keeps everything. total: how many values the field has.
function describeFilter(f: Filter, total: number, formats: ChartFormats): string | null {
  const values = describeValues(f, total, formats);
  if (f.kind !== "values" || !f.top) return values;
  const { direction, n, by, agg } = f.top;
  const top = `${direction} ${n} by ${agg.toUpperCase()}(${by})`;
  if (values === null) return `${f.field}: ${top}`;
  return `${values}, ${top}`;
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
