// Turns query rows into what the charts draw (Grouped, PaneData). Rows arrive unordered;
// order is decided here, the same way the charts always ordered them.

import type { Grouped, PaneData, Series } from "./types";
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
};

export function shapeSeries(rows: CellRow[], opts: ShapeOptions): Grouped {
  const labels = sortLabels([...new Set(rows.map((r) => r.label))], opts.isDate);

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

  // A measure on Color: one value per label (Color holds one field, so there's one series)
  const shades: Record<string, number> = {};
  let shaded = false;
  for (const row of rows) {
    if (row.shade === null || row.shade === undefined) continue;
    shades[row.label] = row.shade;
    shaded = true;
  }
  if (shaded) return { labels, series, shades };
  return { labels, series };
}

// Panes in the given order. Nested panes keep their own categories; small multiples all share
// one category list so their marks line up.
export function shapePanes(
  rows: PaneCellRow[],
  names: string[],
  opts: ShapeOptions & { nested: boolean }
): PaneData[] {
  const panes = names.map((name) => ({
    name,
    data: shapeSeries(rows.filter((r) => r.pane === name), opts),
  }));
  if (opts.nested) return panes;

  const labels = sortLabels([...new Set(rows.map((r) => r.label))], opts.isDate);
  for (const pane of panes) pane.data.labels = labels;
  return panes;
}
