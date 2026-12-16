// The view spec: the one object the shelves produce and everything downstream reads.
// After the demo, DuckDB turns this same object into SQL.

import type { Field } from "./types";

export type AggFn = "sum" | "avg" | "count";
// Date values keep years apart (Sep 2025, Sep 2026); date parts merge them (every September)
export type DateGrain =
  | "year"
  | "quarter"
  | "month"
  | "day"
  | "quarter-part"
  | "month-part"
  | "day-part";

// A dimension sorted by the view's measure (Tableau's computed sort): largest first, or smallest
export type SortDirection = "asc" | "desc";

export type Pill = {
  field: string; // field name in the dataset
  sort?: SortDirection; // dimensions only; unset keeps the natural A to Z order
  agg?: AggFn; // measures only; defaults to "sum"
  grain?: DateGrain; // date dimensions only; defaults to "month"
};

// A values filter. Include keeps the ticked values; exclude drops them (as Tableau's Exclude box:
// the ticks stay, their meaning flips). On a date the values are buckets at `grain` (2025, Q1 2025),
// as Tableau asks "filter Order Date by years?".
export type FilterMode = "include" | "exclude";
export type ValuesFilter = {
  kind: "values";
  field: string;
  mode: FilterMode;
  values: string[];
  grain?: DateGrain; // date fields only
  top?: TopN;
};

// Tableau's Top tab: keep the n values with the highest (or lowest) aggregate of a measure.
// Ours ranks after every other filter, so "top 5 in West Coast" needs no context filter.
export type TopN = { direction: "top" | "bottom"; n: number; by: string; agg: AggFn };

// A measure filter: each mark's aggregate must be at least min and at most max (null: open end).
// It tests the view's marks, not rows: SUM(Profit) per sub-category, run as SQL HAVING.
export type MeasureFilter = {
  kind: "measure";
  field: string;
  agg: AggFn;
  min: number | null;
  max: number | null;
};

export type Filter = ValuesFilter | MeasureFilter;

// Marks card type. "auto" lets the chart rules pick (bar, line or circle); the rest are chosen
export type MarkType =
  | "auto"
  | "bar"
  | "line"
  | "area"
  | "circle"
  | "text"
  | "pie"
  | "treemap"
  | "heatmap";

export type ViewSpec = {
  columns: Pill[];
  rows: Pill[];
  color: Pill | null;
  label: Pill | null; // Marks card Label: a measure here alone makes a card
  size: Pill | null; // Marks card Size: a measure sizes scatter dots
  detail: Pill[]; // Marks card Detail: dimensions that split scatter dots without encoding them
  aggregate: boolean; // Tableau's Aggregate Measures: off draws a scatter's rows one by one
  filters: Filter[];
  mark: MarkType;
  markColor: string | null; // one color for all marks when Color is empty; null = default
  opacity: number; // 0 to 100, applied to every mark
};

export type ShelfId = "columns" | "rows" | "color" | "label" | "size" | "detail";

export const emptySpec = (): ViewSpec => ({
  columns: [],
  rows: [],
  color: null,
  label: null,
  size: null,
  detail: [],
  aggregate: true,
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

// A dashboard lays existing sheets out in rows. Tiles share their row's width; widths sum to 1.
export type DashboardTile = { sheetId: string; width: number };
export type DashboardRow = { id: string; height: number; tiles: DashboardTile[] }; // height in px
export type Dashboard = { id: string; name: string; rows: DashboardRow[] };

// Where a sheet lands: beside the tiles of a row (at index), or as a new row (at index)
export type DropTarget =
  | { kind: "beside"; rowId: string; index: number }
  | { kind: "newRow"; index: number };

// Starting heights for a new row: short for a KPI card, tall for a chart
export const CARD_ROW_HEIGHT = 140;
export const CHART_ROW_HEIGHT = 380;

let dashboardCount = 0;
let rowCount = 0;

export function newDashboard(name: string): Dashboard {
  dashboardCount += 1;
  return { id: `dash-${dashboardCount}`, name, rows: [] };
}

export function newRowId(): string {
  rowCount += 1;
  return `row-${rowCount}`;
}

export function sheetIdsOf(dashboard: Dashboard): string[] {
  return dashboard.rows.flatMap((row) => row.tiles.map((tile) => tile.sheetId));
}

export function pillsOn(spec: ViewSpec, shelf: ShelfId): Pill[] {
  if (shelf === "color") return spec.color ? [spec.color] : [];
  if (shelf === "label") return spec.label ? [spec.label] : [];
  if (shelf === "size") return spec.size ? [spec.size] : [];
  return spec[shelf];
}

export const aggOf = (pill: Pill): AggFn => pill.agg ?? "sum";
export const grainOf = (pill: Pill): DateGrain => pill.grain ?? "month";

export const isDateDimension = (field: Field | undefined) =>
  field?.type === "date" && field.role === "dimension";

export const isDatePart = (grain: DateGrain) => grain.endsWith("-part");

// The level as the pill names it: MONTH(Order Date), for a part and a value alike (as Tableau)
export const DATE_LEVEL: Record<DateGrain, string> = {
  year: "YEAR",
  quarter: "QUARTER",
  month: "MONTH",
  day: "DAY",
  "quarter-part": "QUARTER",
  "month-part": "MONTH",
  "day-part": "DAY",
};

export function pillLabel(pill: Pill, field: Field | undefined): string {
  if (field?.role === "measure") return `${aggOf(pill).toUpperCase()}(${pill.field})`;
  if (isDateDimension(field)) return `${DATE_LEVEL[grainOf(pill)]}(${pill.field})`;
  return pill.field;
}
