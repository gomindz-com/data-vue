// Turns a chart's needs into SQL over the data source's tables: one function per kind of query.
// The grouped ones go through groupedQuery (grouped.ts), which joins only the tables a chart uses
// and never counts a row twice. Sorting by label happens in JS afterwards (shape.ts): SQL can't
// order "Item 2" before "Item 10".

import type { Field } from "../types";
import type { AggFn, DateGrain, Filter } from "../spec";
import type { TooltipField } from "../charts/pickChart";
import { OTHER } from "../charts/palette";
import type { Query } from "./types";
import {
  groupedQuery,
  markTotalQuery,
  rowFilters,
  type Group,
  type Label,
  type Measure,
} from "./grouped";
import { relationFor, tableOf, type Model } from "./model";
import {
  filterExpr,
  groupExpr,
  labelExpr,
  measureConditions,
  measureExpr,
  quoteIdent,
  where,
} from "./sql";

// Caps on queries that return rows rather than aggregates
export const MAX_DISTINCT = 1000;
export const MAX_POINTS = 5000;
// More panes than this would draw a wall of tiny charts; a note asks for a filter instead
export const MAX_PANES = 12;

type Source = { filters: Filter[]; fields: Field[]; model: Model };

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

// The fields that dimension and date filters read: their tables join the query
function filterFields(input: Source): Field[] {
  const found: Field[] = [];
  for (const filter of input.filters) {
    if (filter.kind === "measure") continue;
    const field = input.fields.find((f) => f.name === filter.field);
    if (field) found.push(field);
  }
  return found;
}

// The color label, folded into "Other" past the kept values. Its parameters come first in the query.
function seriesExpr(color: Field | undefined, keep: string[] | null): Query {
  if (!color) return { sql: "NULL", params: [] };
  const label = labelExpr(color);
  if (keep === null) return { sql: label, params: [] };
  if (keep.length === 0) return { sql: "?", params: [OTHER] };
  const marks = keep.map(() => "?").join(", ");
  return {
    sql: `CASE WHEN ${label} IN (${marks}) THEN ${label} ELSE ? END`,
    params: [...keep, OTHER],
  };
}

// A cell of a bar, line or table: the dimension's label (rows with no date can't be placed on a
// time axis) and the color series
function cellGroups(input: SeriesInput): Group[] {
  const label: Group = {
    alias: "label",
    expr: { sql: groupExpr(input.dimension, input.grain), params: [] },
    fields: [input.dimension],
    notNull: input.dimension.type === "date",
  };
  const colorFields: Field[] = [];
  if (input.color) colorFields.push(input.color);
  const series: Group = {
    alias: "series",
    expr: seriesExpr(input.color, input.keep),
    fields: colorFields,
  };
  return [label, series];
}

// A cell's measures: the measure, Color's and Label's when present, and Tooltip measures as t0, t1, ...
function cellMeasures(input: SeriesInput): Measure[] {
  const measures: Measure[] = [{ alias: "value", field: input.measure, agg: input.agg }];
  if (input.shade) measures.push({ alias: "shade", ...input.shade });
  if (input.markLabel) measures.push({ alias: "mark_label", ...input.markLabel });
  (input.tooltip ?? []).forEach((t, i) => {
    if (t.field.role === "measure") measures.push({ alias: `t${i}`, field: t.field, agg: t.agg });
  });
  return measures;
}

// Tooltip dimensions: one value per mark, or * when the mark covers several (never a group)
function cellLabels(tooltip: TooltipField[] | undefined): Label[] {
  const labels: Label[] = [];
  (tooltip ?? []).forEach((t, i) => {
    if (t.field.role === "measure") return;
    labels.push({
      alias: `t${i}`,
      expr: { sql: groupExpr(t.field, t.grain), params: [] },
      fields: [t.field],
    });
  });
  return labels;
}

// The columns every cell row has, in the order shape.ts reads them; absent extras are NULL
function cellColumns(input: SeriesInput): string {
  const columns = ["value"];
  columns.push(input.shade ? "shade" : "NULL AS shade");
  columns.push(input.markLabel ? "mark_label" : "NULL AS mark_label");
  (input.tooltip ?? []).forEach((_, i) => columns.push(`t${i}`));
  return columns.join(", ");
}

// One row per (dimension label, color series) with the aggregated measure
export function compileSeries(input: SeriesInput): Query {
  const grouped = groupedQuery(input.model, {
    groups: cellGroups(input),
    measures: cellMeasures(input),
    labels: cellLabels(input.tooltip),
    filters: input.filters,
    fields: input.fields,
  });
  return {
    sql: `SELECT label, series, ${cellColumns(input)} FROM (${grouped.sql})`,
    params: grouped.params,
  };
}

type PaneInput = { pane: Field; paneGrain: DateGrain };

// A measure's total over the marks drawn that pass every measure filter, each row once.
// For views whose marks share rows; pane views count every pane's marks.
export function compileMarkTotal(
  input: SeriesInput & { pane?: PaneInput; total: { field: Field; agg: AggFn } },
): Query {
  const groups = cellGroups(input);
  if (input.pane) {
    const pane = groupExpr(input.pane.pane, input.pane.paneGrain);
    groups.unshift({ alias: "pane", expr: { sql: pane, params: [] }, fields: [input.pane.pane] });
  }
  return markTotalQuery(input.model, {
    groups,
    measures: [],
    measure: { alias: "value", field: input.total.field, agg: input.total.agg },
    filters: input.filters,
    fields: input.fields,
  });
}

// Every pane value (up to MAX_DISTINCT) with how many there are in all
export function compilePaneNames(input: Source & PaneInput): Query {
  const name = groupExpr(input.pane, input.paneGrain);
  const filters = rowFilters(input.model, input.filters, input.fields);
  const dateCheck = input.pane.type === "date" ? `${name} IS NOT NULL` : "";
  const relation = relationFor(input.model, {
    base: null,
    fields: [input.pane, ...filterFields(input)],
  });

  const sql = `SELECT name, CAST(count(*) OVER () AS DOUBLE) AS total
    FROM (SELECT DISTINCT ${name} AS name FROM ${relation.sql} ${where([dateCheck, filters.sql])})
    ORDER BY name
    LIMIT ${MAX_DISTINCT}`;
  return { sql, params: filters.params };
}

// The series query for the chosen panes in one go, with each cell's pane
export function compilePanes(input: SeriesInput & PaneInput & { names: string[] }): Query {
  if (input.names.length === 0) return { sql: "SELECT NULL AS pane WHERE FALSE", params: [] };
  const pane = groupExpr(input.pane, input.paneGrain);
  const marks = input.names.map(() => "?").join(", ");
  const grouped = groupedQuery(input.model, {
    groups: [
      { alias: "pane", expr: { sql: pane, params: [] }, fields: [input.pane] },
      ...cellGroups(input),
    ],
    measures: cellMeasures(input),
    labels: cellLabels(input.tooltip),
    conditions: [
      { expr: { sql: `${pane} IN (${marks})`, params: input.names }, fields: [input.pane] },
    ],
    filters: input.filters,
    fields: input.fields,
  });
  return {
    sql: `SELECT pane, label, series, ${cellColumns(input)} FROM (${grouped.sql})`,
    params: grouped.params,
  };
}

// One number for the whole (filtered) data: a card. No rows gives 0, as before.
// A measure filter tests that one number; failing it leaves no row (the card shows 0).
export function compileTotal(input: Source & { measure: Field; agg: AggFn }): Query {
  const grouped = groupedQuery(input.model, {
    groups: [],
    measures: [{ alias: "value", field: input.measure, agg: input.agg }],
    filters: input.filters,
    fields: input.fields,
  });
  return {
    sql: `SELECT COALESCE(value, 0) AS value FROM (${grouped.sql})`,
    params: grouped.params,
  };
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
  const colorFields: Field[] = [];
  if (input.color) colorFields.push(input.color);

  if (!input.aggregate) {
    // One point per row of x's table; a join that repeats those rows has no single point per row
    const rowFields = [input.x, input.y, ...colorFields, ...filterFields(input)];
    if (input.size) rowFields.push(input.size.field);
    for (const filter of input.filters) {
      const field = input.fields.find((f) => f.name === filter.field);
      if (field && filter.kind === "measure") rowFields.push(field);
    }
    const relation = relationFor(input.model, {
      base: tableOf(input.model, input.x),
      fields: rowFields,
    });
    if (relation.repeats) {
      throw new Error(
        `Turn Aggregate Measures on: ${input.x.name} and ${input.y.name} are in tables that don't match row for row.`,
      );
    }
    const filters = rowFilters(input.model, input.filters, input.fields);
    const x = measureExpr(input.x);
    const y = measureExpr(input.y);
    let size = "NULL";
    if (input.size) size = measureExpr(input.size.field);
    // One point per row, so a measure filter tests each row's own value
    const measures = measureConditions(input.filters, input.fields, true);
    const sql = `SELECT ${x} AS x, ${y} AS y, ${series.sql} AS series, ${size} AS size,
        CAST(count(*) OVER () AS DOUBLE) AS total
      FROM ${relation.sql}
      ${where([`${x} IS NOT NULL`, `${y} IS NOT NULL`, filters.sql, measures.sql])}
      LIMIT ${MAX_POINTS}`;
    return { sql, params: [...series.params, ...filters.params, ...measures.params] };
  }

  const groups: Group[] = [{ alias: "series", expr: series, fields: colorFields }];
  input.detail.forEach((d, i) => {
    groups.push({
      alias: `d${i}`,
      expr: { sql: groupExpr(d.field, d.grain), params: [] },
      fields: [d.field],
    });
  });
  const measures: Measure[] = [
    { alias: "x", field: input.x, agg: input.xAgg },
    { alias: "y", field: input.y, agg: input.yAgg },
  ];
  if (input.size) measures.push({ alias: "size", ...input.size });
  // Each dot is an aggregate, so a measure filter tests the dot, as for bars
  const grouped = groupedQuery(input.model, {
    groups,
    measures,
    filters: input.filters,
    fields: input.fields,
  });

  const columns = ["x", "y", "series", input.size ? "size" : "NULL AS size"];
  input.detail.forEach((_, i) => columns.push(`d${i}`));
  const sql = `SELECT *, CAST(count(*) OVER () AS DOUBLE) AS total FROM (
      SELECT ${columns.join(", ")} FROM (${grouped.sql})
    )
    WHERE x IS NOT NULL AND y IS NOT NULL
    ORDER BY ALL
    LIMIT ${MAX_POINTS}`;
  return { sql, params: grouped.params };
}

// A field's distinct labels in the full data (up to MAX_DISTINCT) with how many there are in all.
// A date filtered by a level lists its buckets ("2025", "2026") instead of every day.
// It reads only the field's own table, so a value with no related rows is still listed.
export function compileDistinct(model: Model, field: Field, grain?: DateGrain): Query {
  const relation = relationFor(model, { base: tableOf(model, field), fields: [field] });
  const sql = `SELECT label, CAST(count(*) OVER () AS DOUBLE) AS total
    FROM (SELECT DISTINCT ${filterExpr(field, grain)} AS label FROM ${relation.sql})
    ORDER BY label
    LIMIT ${MAX_DISTINCT}`;
  return { sql, params: [] };
}

// Raw rows of one table (t_<n>) for the Data Source preview: plain numbers (not BigInt), dates
// and text as strings
export function compileRows(
  from: string,
  fields: Field[],
  page?: { limit: number; offset: number },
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

// How many main-table rows pass the filters: none means "No data matches the filter"
export function compileRowCount(input: Source): Query {
  const main = input.model.source.tables[0].id;
  const relation = relationFor(input.model, { base: main, fields: filterFields(input) });
  const filters = rowFilters(input.model, input.filters, input.fields);
  let count = "count(*)";
  if (relation.repeats) count = "count(DISTINCT __row)";
  const sql = `SELECT CAST(${count} AS DOUBLE) AS n FROM ${relation.sql} ${where([filters.sql])}`;
  return { sql, params: filters.params };
}
