// The view spec: the one object the shelves produce and everything downstream reads.
// After the demo, DuckDB turns this same object into SQL.

import type { Field } from "./types";

export type AggFn = "sum" | "avg" | "count" | "countd" | "min" | "max" | "median";

// Sums and counts add up across marks (stack totals, pies, the status bar total); averages,
// medians, extremes and distinct counts don't (two regions' distinct customers overlap).
export const addsUp = (agg: AggFn) => agg === "sum" || agg === "count";
// Date values keep years apart (Sep 2025, Sep 2026); date parts merge them (every September)
export type DateGrain =
  | "year"
  | "quarter"
  | "month"
  | "week"
  | "day"
  | "quarter-part"
  | "month-part"
  | "week-part"
  | "day-part"
  | "weekday-part";

// A dimension sorted by the view's measure (Tableau's computed sort): largest first, or smallest
export type SortDirection = "asc" | "desc";
// A pill's sort menu: by the measure (above), or alphabetic Z to A. Unset is A to Z.
export type PillSort = SortDirection | "z-a";

export type Pill = {
  field: string; // field name in the dataset
  sort?: PillSort; // dimensions only; unset keeps the natural A to Z order
  agg?: AggFn; // measures only; defaults to "sum"
  grain?: DateGrain; // date dimensions only; defaults to "month"
  continuous?: boolean; // measures and dates only; unset follows the field (see isContinuous)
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
  wildcard?: Wildcard;
  condition?: Condition;
  top?: TopN;
};

// Tableau's Wildcard tab: keep values whose text matches the pattern, ignoring case (or drop
// them with exclude). An empty pattern keeps everything.
export type Wildcard = {
  match: "contains" | "starts" | "ends" | "exact";
  pattern: string;
  exclude: boolean;
};

// Tableau's Condition tab, by field: keep a value when its aggregate of a measure passes
export type ConditionOp = ">=" | ">" | "=" | "<" | "<=";
export type Condition = { by: string; agg: AggFn; op: ConditionOp; value: number };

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

// Tableau's "Range of dates": rows dated from `from` to `to`, both days included. ISO dates
// ("2025-03-01"); null leaves that end open. Rows with no date are dropped once an end is set.
export type DateRangeFilter = {
  kind: "dates";
  field: string;
  from: string | null;
  to: string | null;
};

export type Filter = ValuesFilter | MeasureFilter | DateRangeFilter;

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
  // Marks card Tooltip: extra fields on hover. A dimension never splits marks here: it shows
  // its one value, or * when a mark covers several (ours differs from Tableau on purpose).
  tooltip: Pill[];
  aggregate: boolean; // Tableau's Aggregate Measures: off draws a scatter's rows one by one
  filters: Filter[];
  mark: MarkType;
  markColor: string | null; // one color for all marks when Color is empty; null = default
  opacity: number; // 0 to 100, applied to every mark
};

export type ShelfId = "columns" | "rows" | "color" | "label" | "size" | "detail" | "tooltip";

export const emptySpec = (): ViewSpec => ({
  columns: [],
  rows: [],
  color: null,
  label: null,
  size: null,
  detail: [],
  tooltip: [],
  aggregate: true,
  filters: [],
  mark: "auto",
  markColor: null,
  opacity: 100,
});

// A worksheet: one view on the workbook's data source
// hidden: Tableau's Hide Sheet; only takes effect while the sheet is on a dashboard
export type Sheet = { id: string; name: string; spec: ViewSpec; hidden?: boolean };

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

// A restored workbook brings ids made before the page loaded, while the counters restart at 0:
// move each counter past the highest restored id so a new sheet, dashboard or row never reuses one
export function continueIdsAfter(sheets: Sheet[], dashboards: Dashboard[]) {
  const numberOf = (id: string) => {
    const n = Number(id.slice(id.lastIndexOf("-") + 1));
    if (Number.isInteger(n)) return n;
    return 0;
  };
  for (const sheet of sheets) sheetCount = Math.max(sheetCount, numberOf(sheet.id));
  for (const dashboard of dashboards) {
    dashboardCount = Math.max(dashboardCount, numberOf(dashboard.id));
    for (const row of dashboard.rows) rowCount = Math.max(rowCount, numberOf(row.id));
  }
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

// Tableau's green and blue: continuous draws an axis, discrete draws headers. Measures start
// continuous, dates discrete; text and true/false fields can't be continuous.
export const canBeContinuous = (field: Field | undefined) =>
  field?.role === "measure" || field?.type === "date";

export function isContinuous(pill: Pill, field: Field | undefined): boolean {
  if (!canBeContinuous(field)) return false;
  if (pill.continuous !== undefined) return pill.continuous;
  return field?.role === "measure";
}

// The level as the pill names it: MONTH(Order Date), for a part and a value alike (as Tableau)
export const DATE_LEVEL: Record<DateGrain, string> = {
  year: "YEAR",
  quarter: "QUARTER",
  month: "MONTH",
  week: "WEEK",
  day: "DAY",
  "quarter-part": "QUARTER",
  "month-part": "MONTH",
  "week-part": "WEEK",
  "day-part": "DAY",
  "weekday-part": "WEEKDAY",
};

export function pillLabel(pill: Pill, field: Field | undefined): string {
  if (field?.role === "measure") return `${aggOf(pill).toUpperCase()}(${pill.field})`;
  if (isDateDimension(field)) return `${DATE_LEVEL[grainOf(pill)]}(${pill.field})`;
  return pill.field;
}
