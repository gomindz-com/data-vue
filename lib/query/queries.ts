"use client";

// Query definitions (key + function) for everything read from DuckDB. Keys start with the
// table version, so a new file or a retyped column never serves an old result.
// The table only changes by bumping the version, so a result never goes stale.

import { queryOptions, skipToken, type QueryClient } from "@tanstack/react-query";
import type { Field } from "../types";
import { addsUp, type AggFn, type DateGrain, type Filter } from "../spec";
import type { ChartPlan, SeriesPlan } from "../charts/pickChart";
import { colorScale, SERIES_SLOTS } from "../charts/palette";
import { runQuery } from "../duckdb/run";
import * as compile from "./compile";
import { relationFor, tableOf, type Model } from "./model";
import { alignedOrder, shapePanes, shapeSeries, sortLabels } from "./shape";
import type { CellRow, ChartView, Distinct, MeasureTotal, PaneCellRow, ScatterRow, XY } from "./types";

// field undefined (e.g. a filter whose field was renamed away) or no data source: nothing runs.
// grain: a date filtered by a level lists its buckets.
export function distinctOptions(
  version: number,
  model: Model | null,
  field: Field | undefined,
  grain?: DateGrain,
) {
  return queryOptions({
    queryKey: ["duckdb", version, "distinct", field?.name, field?.type, grain],
    queryFn:
      field && model
        ? async (): Promise<Distinct> => {
          const rows = await runQuery<{ label: string; total: number }>(compile.compileDistinct(model, field, grain));
          return { values: sortLabels(rows.map((r) => r.label), false), total: rows[0]?.total ?? 0 };
        }
      : skipToken,
    staleTime: Infinity,
  });
}

// A pie's slice colors: categories ranked by value on all rows, unfiltered
export function pieRankingOptions(
  version: number,
  plan: SeriesPlan,
  fields: Field[],
  model: Model | null,
) {
  const { dimension, measure, agg, grain } = plan;
  return queryOptions({
    queryKey: ["duckdb", version, "pie-ranking", dimension.name, measure.name, agg, grain],
    enabled: model !== null,
    queryFn: async (): Promise<string[]> => {
      if (!model) return [];
      const query = compile.compileSeries({ dimension, measure, agg, grain, keep: null, filters: [], fields, model });
      const full = shapeSeries(await runQuery<CellRow>(query), {
        isDate: dimension.type === "date",
        measureName: measure.name,
        seriesOrder: [],
      });
      const totals = full.series[0]?.values ?? {};
      return Object.keys(totals).sort((a, b) => totals[b] - totals[a]);
    },
    staleTime: Infinity,
  });
}

export function previewOptions(
  version: number,
  fields: Field[],
  limit: number,
  offset: number,
  from: string,
) {
  return queryOptions({
    queryKey: ["duckdb", version, "preview", from, limit, offset],
    queryFn: () =>
      runQuery<Record<string, unknown>>(compile.compileRows(from, fields, { limit, offset })),
    staleTime: Infinity,
    placeholderData: (previous) => previous,
  });
}

type ChartInput = { version: number; plan: ChartPlan; filters: Filter[]; fields: Field[]; model: Model };

// plan or model null: no chart yet, so nothing runs. The model isn't in the key: it only
// changes together with the version.
export function chartOptions(
  input: Omit<ChartInput, "plan" | "model"> & { plan: ChartPlan | null; model: Model | null },
) {
  const { version, plan, filters, fields, model } = input;
  let queryFn = undefined;
  if (plan && model) {
    queryFn = ({ client }: { client: QueryClient }) =>
      loadChartView(client, { version, plan, filters, fields, model });
  }
  return queryOptions({
    queryKey: ["duckdb", version, "chart", plan, filters],
    queryFn: queryFn ?? skipToken,
    staleTime: Infinity,
    // While a changed view loads, keep drawing the previous one (dimmed) instead of flashing empty
    placeholderData: (previous) => previous,
  });
}

async function loadChartView(client: QueryClient, input: ChartInput): Promise<ChartView> {
  const { version, plan, filters, fields, model } = input;
  const source = { filters, fields, model };

  const counted = await runQuery<{ n: number }>(compile.compileRowCount(source));
  const view: ChartView = {
    plan,
    rowCount: counted[0]?.n ?? 0,
    colorValues: [],
    grouped: null,
    panes: null,
    measureCharts: null,
    points: null,
    pointTotal: 0,
    card: null,
    filterTotals: {},
    total: { from: "marks" },
    notes: [],
  };

  // The filter summary under the title needs each filtered field's value count
  for (const filter of filters) {
    const field = fields.find((f) => f.name === filter.field);
    if (!field || filter.kind !== "values") continue;
    const distinct = await client.fetchQuery(distinctOptions(version, model, field, filter.grain));
    view.filterTotals[field.name] = distinct.total;
  }

  if (plan.type === "card") {
    const rows = await runQuery<{ value: number }>(compile.compileTotal({ ...source, measure: plan.measure, agg: plan.agg }));
    view.card = rows[0]?.value ?? 0;
    return view;
  }

  // Color values come from the full data, so a filter never repaints what's left.
  // Past SERIES_SLOTS values, the first ones keep a series and the rest fold into "Other".
  let keep: string[] | null = null;
  if (plan.color) {
    const distinct = await client.fetchQuery(distinctOptions(version, model, plan.color));
    view.colorValues = distinct.values;
    if (distinct.values.length > SERIES_SLOTS) keep = distinct.values.slice(0, SERIES_SLOTS - 1);
  }

  if (plan.type === "scatter") {
    const query = compile.compileScatter({ ...source, ...plan, keep });
    const rows = await runQuery<ScatterRow>(query);
    view.points = rows.map((r) => {
      const point: XY = { x: r.x, y: r.y, group: r.series ?? undefined };
      if (plan.aggregate && plan.detail.length > 0) point.detail = plan.detail.map((_, i) => r[`d${i}`]);
      if (r.size !== null) point.size = r.size;
      return point;
    });
    view.pointTotal = rows[0]?.total ?? 0;
    return view;
  }

  const series = { ...source, dimension: plan.dimension, measure: plan.measure, agg: plan.agg, grain: plan.grain, color: plan.color, keep, shade: plan.shade, markLabel: plan.markLabel, tooltip: plan.tooltip };
  const shape = {
    isDate: plan.dimension.type === "date",
    measureName: plan.measure.name,
    seriesOrder: colorScale(view.colorValues).names,
    sort: plan.sort,
    tooltip: plan.tooltip,
  };
  view.grouped = shapeSeries(await runQuery<CellRow>(compile.compileSeries(series)), shape);

  // A related table can split one measure row across several marks (a staff member with two
  // movement types). Then adding up the marks overcounts, and shares of a whole overlap.
  const splits = (measure: Field, by: Field[]) =>
    relationFor(model, { base: tableOf(model, measure), fields: by }).repeats;
  const markFields = [plan.dimension];
  if (plan.color) markFields.push(plan.color);
  if (plan.pane) markFields.push(plan.pane.field);
  const hasMeasureFilter = filters.some((f) => f.kind === "measure");
  let pane: { pane: Field; paneGrain: DateGrain } | undefined;
  if (plan.pane) pane = { pane: plan.pane.field, paneGrain: plan.pane.grain };
  const totalOf = async (measure: Field, agg: AggFn): Promise<MeasureTotal> => {
    if (!addsUp(agg) || !splits(measure, markFields)) return { from: "marks" };
    // A measure filter drops marks, so the total is over the rows of the marks that pass
    let query = compile.compileTotal({ ...source, measure, agg });
    if (hasMeasureFilter) {
      query = compile.compileMarkTotal({ ...series, pane, total: { field: measure, agg } });
    }
    const rows = await runQuery<{ value: number }>(query);
    return { from: "data", value: rows[0]?.value ?? 0 };
  };
  view.total = await totalOf(plan.measure, plan.agg);

  const measureTable = model.source.tables.find((t) => t.id === tableOf(model, plan.measure));
  const tableName = measureTable?.name ?? "its";
  if ((plan.mark === "pie" || plan.mark === "treemap") && splits(plan.measure, [plan.dimension])) {
    view.notes.push(`${plan.dimension.name} repeats ${tableName} rows: slices can overlap.`);
  }
  if (plan.mark === "bar" && plan.color && splits(plan.measure, [plan.color])) {
    view.notes.push(`${plan.color.name} repeats ${tableName} rows: stacked bars can overlap.`);
  }

  // Several measures: the first chart is the one above. Every chart gets every category, in
  // the first chart's order (its sort), so the stacked charts share one category axis.
  if (plan.measures) {
    const charts = [{ ...plan.measures[0], data: view.grouped, total: view.total }];
    for (const m of plan.measures.slice(1)) {
      const rows = await runQuery<CellRow>(compile.compileSeries({ ...series, measure: m.field, agg: m.agg }));
      const data = shapeSeries(rows, { ...shape, measureName: m.field.name });
      charts.push({ ...m, data, total: await totalOf(m.field, m.agg) });
    }
    const order = alignedOrder(charts.map((c) => c.data.labels), shape.isDate, !!plan.sort);
    view.measureCharts = charts.map((c) => ({ ...c, data: { ...c.data, labels: order } }));
  }

  if (plan.pane) {
    const pane = { pane: plan.pane.field, paneGrain: plan.pane.grain };
    const nameRows = await runQuery<{ name: string; total: number }>(compile.compilePaneNames({ ...source, ...pane }));
    const names = sortLabels(nameRows.map((r) => r.name), plan.pane.field.type === "date").slice(0, compile.MAX_PANES);
    const cells = await runQuery<PaneCellRow>(compile.compilePanes({ ...series, ...pane, names }));
    view.panes = { panes: shapePanes(cells, names, { ...shape, nested: plan.pane.nested }), count: nameRows[0]?.total ?? 0 };
  }

  // Pies rank their slice colors on the full data; fetched here so the chart has it on first paint
  if (plan.mark === "pie") await client.fetchQuery(pieRankingOptions(version, plan, fields, model));
  return view;
}
