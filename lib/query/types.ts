import type { ChartPlan } from "../charts/pickChart";

// What the charts draw: categories along an axis, one value per category per series
export type Series = { name: string; values: Record<string, number> };
// shades: each label's Color measure value, when a measure is on Color
export type Grouped = { labels: string[]; series: Series[]; shades?: Record<string, number> };
export type PaneData = { name: string; data: Grouped };
// One scatter point; group is its Color value
export type XY = { x: number; y: number; group?: string };

// A SQL string with its `?` parameters, in order
export type Query = { sql: string; params: unknown[] };

// What a series query returns: one row per (label, series) cell
// shade: the Color measure's value for the cell (null when Color holds no measure)
export type CellRow = {
  label: string;
  series: string | null;
  value: number | null;
  shade?: number | null;
};

// A pane query adds the pane each cell belongs to
export type PaneCellRow = CellRow & { pane: string };

// Everything one chart needs, computed together so a stale result never mixes with a new one
export type ChartView = {
  plan: ChartPlan; // the plan these results were computed for
  rowCount: number; // rows that pass the filters
  colorValues: string[]; // every Color value in the full data, sorted (empty without Color)
  grouped: Grouped | null;
  panes: { panes: PaneData[]; count: number } | null;
  points: XY[] | null;
  pointTotal: number; // points before the MAX_POINTS cap
  card: number | null;
  filterTotals: Record<string, number>; // distinct values per filtered field
};

export type Distinct = { values: string[]; total: number };
