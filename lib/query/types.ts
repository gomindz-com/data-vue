import type { ChartPlan } from "../charts/pickChart";
import type { AggFn, DateGrain } from "../spec";
import type { Field } from "../types";

// What the charts draw: categories along an axis, one value per category per series
export type Series = { name: string; values: Record<string, number> };
// shades / markLabels: each label's Color / Label measure value, when the view has one
export type Grouped = {
  labels: string[];
  series: Series[];
  shades?: Record<string, number>;
  markLabels?: Record<string, number>;
  // Tooltip shelf fields per mark, keyed by tooltipKey(label, series)
  tooltips?: Record<string, TooltipValue[]>;
};

// One Tooltip shelf value. Measures and dates stay raw so the chart prints them in the field's
// format; text is a dimension's one value, or * when the mark covers several.
export type TooltipValue =
  | { kind: "measure"; name: string; field: string; agg: AggFn; value: number }
  | { kind: "date"; name: string; field: string; grain: DateGrain; label: string }
  | { kind: "text"; name: string; text: string };

export const tooltipKey = (label: string, series: string) => `${label}\u001f${series}`;
export type PaneData = { name: string; data: Grouped };
// One scatter point: group is its Color value, detail its Detail values (in shelf order),
// size its Size measure
export type XY = { x: number; y: number; group?: string; detail?: string[]; size?: number };

// What a scatter query returns; d0, d1, ... are the Detail values
export type ScatterRow = {
  x: number;
  y: number;
  series: string | null;
  size: number | null;
  total: number;
  [detail: `d${number}`]: string;
};

// A SQL string with its `?` parameters, in order
export type Query = { sql: string; params: unknown[] };

// What a series query returns: one row per (label, series) cell
// shade / mark_label: the Color / Label measure's value for the cell (null when there's none)
export type CellRow = {
  label: string;
  series: string | null;
  value: number | null;
  shade?: number | null;
  mark_label?: number | null;
  [tip: `t${number}`]: string | number | null; // Tooltip shelf fields, in shelf order
};

// A pane query adds the pane each cell belongs to
export type PaneCellRow = CellRow & { pane: string };

// How the status bar totals a measure. "marks": add up what's drawn. "data": a related table
// splits the measure's rows across marks, so adding them up would overcount; the total is read
// from the data instead. "none": that split plus a measure filter has no total to read.
export type MeasureTotal = { from: "marks" } | { from: "data"; value: number } | { from: "none" };

// Everything one chart needs, computed together so a stale result never mixes with a new one
export type ChartView = {
  plan: ChartPlan; // the plan these results were computed for
  rowCount: number; // rows that pass the filters
  colorValues: string[]; // every Color value in the full data, sorted (empty without Color)
  grouped: Grouped | null;
  panes: { panes: PaneData[]; count: number } | null;
  // Several measures: one chart each, in shelf order, all with the first chart's categories
  measureCharts: { field: Field; agg: AggFn; data: Grouped; total: MeasureTotal }[] | null;
  points: XY[] | null;
  pointTotal: number; // points before the MAX_POINTS cap
  card: number | null;
  filterTotals: Record<string, number>; // distinct values per filtered field
  total: MeasureTotal; // the plan's measure
  notes: string[]; // what the data does to the view, such as marks that share rows
};

export type Distinct = { values: string[]; total: number };
