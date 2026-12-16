// Turns query rows into what the charts draw (Grouped, PaneData). Rows arrive unordered;
// order is decided here, the same way the charts always ordered them.

import { DATE_LEVEL, type PillSort } from "../spec";
import type { TooltipField } from "../charts/pickChart";
import { tooltipKey, type Grouped, type PaneData, type Series, type TooltipValue } from "./types";
import type { CellRow, PaneCellRow } from "./types";

// "Item 2" before "Item 10"
export const naturalCompare = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true });

// Date bucket keys ("2026-01") sort as plain strings; everything else naturally
export function sortLabels(labels: string[], isDate: boolean): string[] {
  if (isDate) return [...labels].sort();
  return [...labels].sort(naturalCompare);
}

type ShapeOptions = {
  isDate: boolean;
  // Series name when there's no color field
  measureName: string;
  // Legend order; unknown names go last
  seriesOrder: string[];
  // Sort labels by their total (all series added up), as Tableau's computed sort
  sort?: PillSort;
  tooltip?: TooltipField[]; // the Tooltip shelf, to name and format columns t0, t1, ...
};

// Each mark's Tooltip fields: SUM(Profit) -68425.76, Segment *
function tooltipsOf(rows: CellRow[], opts: ShapeOptions) {
  const fields = opts.tooltip ?? [];
  if (fields.length === 0) return undefined;
  const tooltips: Record<string, TooltipValue[]> = {};
  for (const row of rows) {
    tooltips[tooltipKey(row.label, row.series ?? opts.measureName)] = fields.map((t, i) => {
      const raw = row[`t${i}`];
      const field = t.field.name;
      if (t.field.role === "measure") {
        const name = `${t.agg.toUpperCase()}(${field})`;
        return { kind: "measure", name, field, agg: t.agg, value: Number(raw) };
      }
      const text = String(raw ?? "");
      if (t.field.type === "date" && raw !== null && raw !== "*") {
        const name = `${DATE_LEVEL[t.grain]}(${field})`;
        return { kind: "date", name, field, grain: t.grain, label: text };
      }
      let name = field;
      if (t.field.type === "date") name = `${DATE_LEVEL[t.grain]}(${field})`;
      return { kind: "text", name, text };
    });
  }
  return tooltips;
}

// The label order: by total when sorted (ties A to Z), Z to A, else natural. Dates sort by
// time, latest first for Z to A, and never by the measure.
function orderLabels(rows: CellRow[], opts: ShapeOptions): string[] {
  const labels = sortLabels([...new Set(rows.map((r) => r.label))], opts.isDate);
  const sort = opts.sort;
  if (sort === "z-a") return labels.reverse();
  if (!sort || opts.isDate) return labels;

  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.label, (totals.get(row.label) ?? 0) + (row.value ?? 0));
  const direction = sort === "desc" ? -1 : 1;
  // Array sort is stable, so equal totals keep the natural order from above
  return labels.sort((a, b) => direction * (totals.get(a)! - totals.get(b)!));
}

// A second measure's value per label (Color or Label); undefined when the view has none
function extraByLabel(rows: CellRow[], pick: (row: CellRow) => number | null | undefined) {
  const values: Record<string, number> = {};
  let found = false;
  for (const row of rows) {
    const value = pick(row);
    if (value === null || value === undefined) continue;
    values[row.label] = value;
    found = true;
  }
  if (!found) return undefined;
  return values;
}

export function shapeSeries(rows: CellRow[], opts: ShapeOptions): Grouped {
  const labels = orderLabels(rows, opts);

  const byName = new Map<string, Record<string, number>>();
  for (const row of rows) {
    const name = row.series ?? opts.measureName;
    if (!byName.has(name)) byName.set(name, {});
    // A cell whose values were all missing still has a mark, at 0
    byName.get(name)![row.label] = row.value ?? 0;
  }

  const rank = (name: string) => {
    const i = opts.seriesOrder.indexOf(name);
    if (i === -1) return Infinity;
    return i;
  };
  const series: Series[] = [...byName]
    .map(([name, values]) => ({ name, values }))
    .sort((a, b) => rank(a.name) - rank(b.name) || naturalCompare(a.name, b.name));

  // Measures on Color and Label: one value per label (both apply only with a single series)
  const grouped: Grouped = { labels, series };
  const shades = extraByLabel(rows, (r) => r.shade);
  if (shades) grouped.shades = shades;
  const markLabels = extraByLabel(rows, (r) => r.mark_label);
  if (markLabels) grouped.markLabels = markLabels;
  const tooltips = tooltipsOf(rows, opts);
  if (tooltips) grouped.tooltips = tooltips;
  return grouped;
}

// Panes in the given order. Nested panes keep their own categories (each sorted on its own);
// small multiples all share one category list so their marks line up (sorted by overall total).
export function shapePanes(
  rows: PaneCellRow[],
  names: string[],
  opts: ShapeOptions & { nested: boolean },
): PaneData[] {
  const panes = names.map((name) => ({
    name,
    data: shapeSeries(
      rows.filter((r) => r.pane === name),
      opts,
    ),
  }));
  if (opts.nested) return panes;

  const labels = orderLabels(rows, opts);
  for (const pane of panes) pane.data.labels = labels;
  return panes;
}

// One category order for charts stacked per measure: the first chart's sorted order with any
// other categories after it, or the natural order of them all when nothing is sorted.
export function alignedOrder(labelLists: string[][], isDate: boolean, sorted: boolean): string[] {
  const all = new Set(labelLists.flat());
  if (!sorted) return sortLabels([...all], isDate);
  const first = labelLists[0];
  const known = new Set(first);
  return [...first, ...[...all].filter((label) => !known.has(label))];
}
