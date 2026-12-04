import type { Field, Row } from "../types";
import type { AggFn, DateGrain } from "../spec";
import { bucketKey } from "./dates";

export type Series = { name: string; values: Record<string, number> };
export type Grouped = { labels: string[]; series: Series[] };

export function toLabel(raw: unknown): string {
  if (raw instanceof Date) return raw.toISOString().slice(0, 10);
  return String(raw ?? "(empty)");
}

function combine(values: number[], fn: AggFn) {
  const total = values.reduce((a, b) => a + b, 0);
  if (fn === "sum") return total;
  if (fn === "avg") return total / (values.length || 1);
  return values.length;
}

// One number for the whole (filtered) data: what a card shows
export function aggregateTotal(rows: Row[], measure: Field, agg: AggFn): number {
  const values: number[] = [];
  for (const row of rows) {
    const value = Number(row[measure.name]);
    if (!Number.isNaN(value)) values.push(value);
  }
  return combine(values, agg);
}

const byText = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true });

type Options = {
  dimension: Field;
  measure: Field;
  color?: Field;
  agg?: AggFn;
  grain?: DateGrain;
  // Maps a color value to its series name (folds extra values into "Other")
  fold?: (value: string) => string;
  // Series order, e.g. the legend order; unknown names go last
  seriesOrder?: string[];
};

export function aggregateSeries(rows: Row[], opts: Options): Grouped {
  const {
    dimension,
    measure,
    color,
    agg = "sum",
    grain = "month",
    fold = (v: string) => v,
    seriesOrder = [],
  } = opts;
  const isDate = dimension.type === "date";
  const buckets = new Map<string, Map<string, number[]>>();
  const labelSet = new Set<string>();

  for (const row of rows) {
    // Dates group into year/month/day buckets; rows with no date are skipped
    const label = isDate
      ? bucketKey(row[dimension.name], grain)
      : toLabel(row[dimension.name]);
    if (label === null) continue;
    const seriesName = color ? fold(toLabel(row[color.name])) : measure.name;
    const value = Number(row[measure.name]);

    labelSet.add(label);
    if (!buckets.has(seriesName)) buckets.set(seriesName, new Map());
    const bySeries = buckets.get(seriesName)!;
    if (!bySeries.has(label)) bySeries.set(label, []);
    if (!Number.isNaN(value)) bySeries.get(label)!.push(value);
  }

  // Dates in time order (bucket keys sort as strings); everything else A to Z
  const labels = [...labelSet].sort(isDate ? undefined : byText);

  const rank = (name: string) => {
    const i = seriesOrder.indexOf(name);
    return i === -1 ? Infinity : i;
  };
  const series: Series[] = [...buckets]
    .map(([name, byLabel]) => {
      const values: Record<string, number> = {};
      for (const [label, vals] of byLabel) values[label] = combine(vals, agg);
      return { name, values };
    })
    .sort((a, b) => rank(a.name) - rank(b.name) || byText(a.name, b.name));

  return { labels, series };
}
