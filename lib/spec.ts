// The view spec: the one object the shelves produce and everything downstream reads.
// After the demo, DuckDB turns this same object into SQL.

import type { Field } from "./types";

export type AggFn = "sum" | "avg" | "count";
export type DateGrain = "year" | "month" | "day";

export type Pill = {
  field: string; // field name in the dataset
  agg?: AggFn; // measures only; defaults to "sum"
  grain?: DateGrain; // date dimensions only; defaults to "month"
};

export type Filter = { field: string; include: string[] };

// Marks card type. "auto" lets the chart rules pick (bar, line or circle)
export type MarkType = "auto" | "bar" | "line" | "circle";

export type ViewSpec = {
  columns: Pill[];
  rows: Pill[];
  color: Pill | null;
  filters: Filter[];
  mark: MarkType;
  markColor: string | null; // one color for all marks when Color is empty; null = default
  opacity: number; // 0 to 100, applied to every mark
};

export type ShelfId = "columns" | "rows" | "color";

export const emptySpec = (): ViewSpec => ({
  columns: [],
  rows: [],
  color: null,
  filters: [],
  mark: "auto",
  markColor: null,
  opacity: 100,
});

// A worksheet: one view on the workbook's data source
export type Sheet = { id: string; name: string; spec: ViewSpec };

// A counter, not crypto.randomUUID: that is missing on plain-http LAN addresses
let sheetCount = 0;

export function newSheet(name: string): Sheet {
  sheetCount += 1;
  return { id: `sheet-${sheetCount}`, name, spec: emptySpec() };
}

// A dashboard places existing sheets on one canvas, by id, in the order they were added
export type Dashboard = { id: string; name: string; sheetIds: string[] };

// The automatic grid has room for a 2×2 layout at most
export const DASHBOARD_LIMIT = 4;

let dashboardCount = 0;

export function newDashboard(name: string): Dashboard {
  dashboardCount += 1;
  return { id: `dash-${dashboardCount}`, name, sheetIds: [] };
}

export function pillsOn(spec: ViewSpec, shelf: ShelfId): Pill[] {
  if (shelf === "color") return spec.color ? [spec.color] : [];
  return spec[shelf];
}

export const aggOf = (pill: Pill): AggFn => pill.agg ?? "sum";
export const grainOf = (pill: Pill): DateGrain => pill.grain ?? "month";

export const isDateDimension = (field: Field | undefined) =>
  field?.type === "date" && field.role === "dimension";

export function pillLabel(pill: Pill, field: Field | undefined): string {
  if (field?.role === "measure") return `${aggOf(pill).toUpperCase()}(${pill.field})`;
  if (isDateDimension(field)) return `${grainOf(pill).toUpperCase()}(${pill.field})`;
  return pill.field;
}
