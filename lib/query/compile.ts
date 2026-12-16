// Turns a chart's needs into SQL over the "data" table: one function per kind of query.
// Sorting by label happens in JS afterwards (shape.ts): SQL can't order "Item 2" before "Item 10".

import type { Field } from "../types";
import type { AggFn, DateGrain, Filter } from "../spec";
import type { TooltipField } from "../charts/pickChart";
import { OTHER } from "../charts/palette";
import type { Query } from "./types";
import {
  aggExpr,
  filterExpr,
  filterWhere,
  groupExpr,
  having,
  labelExpr,
  measureConditions,
  measureExpr,
  quoteIdent,
  TABLE,
  where,
} from "./sql";

// Caps on queries that return rows rather than aggregates
export const MAX_DISTINCT = 1000;
export const MAX_POINTS = 5000;
// More panes than this would draw a wall of tiny charts; a note asks for a filter instead
export const MAX_PANES = 12;

type Source = { filters: Filter[]; fields: Field[] };

type SeriesInput = Source & {
  dimension: Field;
  measure: Field;
  agg: AggFn;
  grain: DateGrain;
  color?: Field;
  // Color values that keep their own series; the rest fold into "Other". null: no folding.
  keep: string[] | null;
  // Measures on Color and on Label: aggregated per cell alongside the measure
  shade?: { field: Field; agg: AggFn };
  markLabel?: { field: Field; agg: AggFn };
  tooltip?: TooltipField[];
};

// Tooltip fields as columns t0, t1, ...: a measure aggregated per mark; a dimension's one
// value, or * when the mark covers several (it never joins the GROUP BY)
function tooltipColumns(tooltip: TooltipField[] | undefined): string {
  const columns = (tooltip ?? []).map((t, i) => {
    if (t.field.role === "measure") return `, ${aggExpr(t.agg, t.field)} AS t${i}`;
    const value = groupExpr(t.field, t.grain);
    return `, CASE WHEN COUNT(DISTINCT ${value}) = 1 THEN MIN(${value}) ELSE '*' END AS t${i}`;
  });
  return columns.join("");
}

// An extra measure per cell, or NULL when the view doesn't have it
function extraExpr(extra: { field: Field; agg: AggFn } | undefined): string {
  if (!extra) return "NULL";
  return aggExpr(extra.agg, extra.field);
}

// The color label, folded into "Other" past the kept values. Its parameters come first in the query.
function seriesExpr(color: Field | undefined, keep: string[] | null): Query {
  if (!color) return { sql: "NULL", params: [] };
  const label = labelExpr(color);
  if (keep === null) return { sql: label, params: [] };
  if (keep.length === 0) return { sql: "?", params: [OTHER] };
  const marks = keep.map(() => "?").join(", ");
  return { sql: `CASE WHEN ${label} IN (${marks}) THEN ${label} ELSE ? END`, params: [...keep, OTHER] };
}

// One row per (dimension label, color series) with the aggregated measure
export function compileSeries(input: SeriesInput): Query {
  const label = groupExpr(input.dimension, input.grain);
  const series = seriesExpr(input.color, input.keep);
  const filters = filterWhere(input.filters, input.fields);
  const measures = measureConditions(input.filters, input.fields, false);
  // Rows with no date can't be placed on a time axis
  const dateCheck = input.dimension.type === "date" ? `${label} IS NOT NULL` : "";

  const sql = `SELECT ${label} AS label, ${series.sql} AS series, ${aggExpr(input.agg, input.measure)} AS value,
      ${extraExpr(input.shade)} AS shade, ${extraExpr(input.markLabel)} AS mark_label
      ${tooltipColumns(input.tooltip)}
    FROM ${TABLE}
    ${where([dateCheck, filters.sql])}
    GROUP BY ALL
    ${having(measures)}`;
  return { sql, params: [...series.params, ...filters.params, ...measures.params] };
}

type PaneInput = { pane: Field; paneGrain: DateGrain };

// Every pane value (up to MAX_DISTINCT) with how many there are in all
export function compilePaneNames(input: Source & PaneInput): Query {
  const name = groupExpr(input.pane, input.paneGrain);
  const filters = filterWhere(input.filters, input.fields);
  const dateCheck = input.pane.type === "date" ? `${name} IS NOT NULL` : "";

  const sql = `SELECT name, CAST(count(*) OVER () AS DOUBLE) AS total
    FROM (SELECT DISTINCT ${name} AS name FROM ${TABLE} ${where([dateCheck, filters.sql])})
    ORDER BY name
    LIMIT ${MAX_DISTINCT}`;
  return { sql, params: filters.params };
}

// The series query for the chosen panes in one go, with each cell's pane
export function compilePanes(input: SeriesInput & PaneInput & { names: string[] }): Query {
  if (input.names.length === 0) return { sql: "SELECT NULL AS pane WHERE FALSE", params: [] };
  const pane = groupExpr(input.pane, input.paneGrain);
  const label = groupExpr(input.dimension, input.grain);
  const series = seriesExpr(input.color, input.keep);
  const filters = filterWhere(input.filters, input.fields);
  const measures = measureConditions(input.filters, input.fields, false);
  const dateCheck = input.dimension.type === "date" ? `${label} IS NOT NULL` : "";
  const marks = input.names.map(() => "?").join(", ");

  const sql = `SELECT ${pane} AS pane, ${label} AS label, ${series.sql} AS series,
      ${aggExpr(input.agg, input.measure)} AS value, ${extraExpr(input.shade)} AS shade,
      ${extraExpr(input.markLabel)} AS mark_label ${tooltipColumns(input.tooltip)}
    FROM ${TABLE}
    ${where([`${pane} IN (${marks})`, dateCheck, filters.sql])}
    GROUP BY ALL
    ${having(measures)}`;
  return { sql, params: [...series.params, ...input.names, ...filters.params, ...measures.params] };
}

// One number for the whole (filtered) data: a card. No rows gives 0, as before.
// A measure filter tests that one number; failing it leaves no row (the card shows 0).
export function compileTotal(input: Source & { measure: Field; agg: AggFn }): Query {
  const filters = filterWhere(input.filters, input.fields);
  const measures = measureConditions(input.filters, input.fields, false);
  const sql = `SELECT COALESCE(${aggExpr(input.agg, input.measure)}, 0) AS value
    FROM ${TABLE}
    ${where([filters.sql])}
    ${having(measures)}`;
  return { sql, params: [...filters.params, ...measures.params] };
}

// One point per row (up to MAX_POINTS), in file order, with how many rows had both values
export type ScatterInput = Source & {
  x: Field;
  y: Field;
  xAgg: AggFn;
  yAgg: AggFn;
  color?: Field;
  keep: string[] | null;
  aggregate: boolean;
  detail: { field: Field; grain: DateGrain }[];
  size?: { field: Field; agg: AggFn };
};

// Scatter dots, capped at MAX_POINTS, each with the full count. Aggregated: one dot per
// combination of Color and Detail values (d0, d1, ... in Detail order). Otherwise one per row.
export function compileScatter(input: ScatterInput): Query {
  const series = seriesExpr(input.color, input.keep);
  const filters = filterWhere(input.filters, input.fields);

  if (!input.aggregate) {
    const x = measureExpr(input.x);
    const y = measureExpr(input.y);
    let size = "NULL";
    if (input.size) size = measureExpr(input.size.field);
    // One point per row, so a measure filter tests each row's own value
    const measures = measureConditions(input.filters, input.fields, true);
    const sql = `SELECT ${x} AS x, ${y} AS y, ${series.sql} AS series, ${size} AS size,
        CAST(count(*) OVER () AS DOUBLE) AS total
      FROM ${TABLE}
      ${where([`${x} IS NOT NULL`, `${y} IS NOT NULL`, filters.sql, measures.sql])}
      LIMIT ${MAX_POINTS}`;
    return { sql, params: [...series.params, ...filters.params, ...measures.params] };
  }

  let size = "NULL";
  if (input.size) size = aggExpr(input.size.agg, input.size.field);
  const details = input.detail.map((d, i) => `${groupExpr(d.field, d.grain)} AS d${i}`);
  const columns = [
    `${aggExpr(input.xAgg, input.x)} AS x`,
    `${aggExpr(input.yAgg, input.y)} AS y`,
    `${series.sql} AS series`,
    `${size} AS size`,
    ...details,
  ];
  // Each dot is an aggregate, so a measure filter tests the dot (HAVING), as for bars
  const measures = measureConditions(input.filters, input.fields, false);
  const sql = `SELECT *, CAST(count(*) OVER () AS DOUBLE) AS total FROM (
      SELECT ${columns.join(", ")}
      FROM ${TABLE}
      ${where([filters.sql])}
      GROUP BY ALL
      ${having(measures)}
    )
    WHERE x IS NOT NULL AND y IS NOT NULL
    ORDER BY ALL
    LIMIT ${MAX_POINTS}`;
  return { sql, params: [...series.params, ...filters.params, ...measures.params] };
}

// A field's distinct labels in the full data (up to MAX_DISTINCT) with how many there are in all.
// A date filtered by a level lists its buckets ("2025", "2026") instead of every day.
export function compileDistinct(field: Field, grain?: DateGrain): Query {
  const sql = `SELECT label, CAST(count(*) OVER () AS DOUBLE) AS total
    FROM (SELECT DISTINCT ${filterExpr(field, grain)} AS label FROM ${TABLE})
    ORDER BY label
    LIMIT ${MAX_DISTINCT}`;
  return { sql, params: [] };
}

// Raw rows for the Data Source preview: plain numbers (not BigInt), dates and text as strings
// from: the view by default; the Data Source page passes a table id (t_<n>) to preview one table
export function compileRows(
  fields: Field[],
  page?: { limit: number; offset: number },
  from: string = TABLE,
): Query {
  const columns = fields.map((f) => {
    const column = quoteIdent(f.name);
    if (f.type === "number") return `CAST(${column} AS DOUBLE) AS ${column}`;
    if (f.type === "boolean") return column;
    return `CAST(${column} AS VARCHAR) AS ${column}`;
  });
  let sql = `SELECT ${columns.join(", ")} FROM ${quoteIdent(from)}`;
  if (page) sql += ` LIMIT ${Math.trunc(page.limit)} OFFSET ${Math.trunc(page.offset)}`;
  return { sql, params: [] };
}

// How many rows pass the filters: none means "No data matches the filter"
export function compileRowCount(input: Source): Query {
  const filters = filterWhere(input.filters, input.fields);
  const sql = `SELECT CAST(count(*) AS DOUBLE) AS n FROM ${TABLE} ${where([filters.sql])}`;
  return { sql, params: filters.params };
}
