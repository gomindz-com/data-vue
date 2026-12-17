"use client";

// Tells the status bar what's in the view: marks, layout and the total.
// Dashboard tiles stay quiet so they don't fight over it.

import { useEffect } from "react";
import { useWorkspace, type ViewStatus } from "@/store/useWorkspace";
import type { ChartFormats } from "@/lib/charts/fieldFormats";
import type { ChartView } from "@/lib/query/types";
import { addsUp } from "@/lib/spec";

function statusOf(view: ChartView, formats: ChartFormats): ViewStatus | null {
  const { plan, grouped, panes } = view;
  if (view.rowCount === 0) return null;
  if (plan.type === "scatter") {
    return { marks: view.points?.length ?? 0, detail: "1 row by 1 column", total: "" };
  }
  if (plan.type === "card") {
    const label = `${plan.agg.toUpperCase()}(${plan.measure.name})`;
    return {
      marks: 1,
      detail: "1 row by 1 column",
      total: `${label}: ${formats.measure(plan.measure.name, plan.agg).full(view.card ?? 0)}`,
    };
  }
  if (!grouped) return null;
  if (view.measureCharts)
    return measureChartsStatus(
      view.measureCharts,
      plan.horizontal,
      plan.dimension.type === "date",
      formats,
    );

  const n = grouped.labels.length;
  let detail = `1 row by ${n} columns`;
  if (plan.dimension.type === "date") detail = "1 row by 1 column";
  if (plan.horizontal) detail = `${n} rows by 1 column`;
  if (plan.mark === "text") {
    const columns = grouped.series.length;
    detail = `${n} rows by ${columns} ${columns === 1 ? "column" : "columns"}`;
  }
  let marks = grouped.series.reduce((sum, s) => sum + Object.keys(s.values).length, 0);
  if (plan.pane && panes) {
    detail = `${panes.panes.length} panes by ${plan.pane.field.name}`;
    marks = 0;
    for (const p of panes.panes) {
      for (const s of p.data.series) marks += Object.keys(s.values).length;
    }
  }
  // Values are already aggregated: adding up averages, medians or extremes would mean nothing.
  // Added up from the marks drawn: in panes those are the pane marks, which a measure filter
  // tests per pane, so the un-paned totals could differ.
  let total = "";
  if (addsUp(plan.agg) && view.total.from !== "none") {
    let drawn = [grouped];
    if (plan.pane && panes) drawn = panes.panes.map((p) => p.data);
    let sum = 0;
    for (const data of drawn) {
      for (const s of data.series) {
        for (const value of Object.values(s.values)) sum += value;
      }
    }
    // Marks that share rows: the data's own total, not their sum
    if (view.total.from === "data") sum = view.total.value;
    const format = formats.measure(plan.measure.name, plan.agg);
    total = `${plan.agg.toUpperCase()}(${plan.measure.name}): ${format.full(sum)}`;
  }
  return { marks, detail, total };
}

// One chart per measure: marks from all of them, a total for each that adds up
function measureChartsStatus(
  charts: NonNullable<ChartView["measureCharts"]>,
  horizontal: boolean,
  isDate: boolean,
  formats: ChartFormats,
): ViewStatus {
  let marks = 0;
  const totals: string[] = [];
  for (const chart of charts) {
    let sum = 0;
    for (const s of chart.data.series) {
      marks += Object.keys(s.values).length;
      for (const value of Object.values(s.values)) sum += value;
    }
    if (chart.total.from === "data") sum = chart.total.value;
    if (addsUp(chart.agg) && chart.total.from !== "none") {
      const format = formats.measure(chart.field.name, chart.agg);
      totals.push(`${chart.agg.toUpperCase()}(${chart.field.name}): ${format.full(sum)}`);
    }
  }
  // Tableau counts panes: one row per measure (one column each when they sit on Columns)
  let categories = charts[0].data.labels.length;
  if (isDate) categories = 1;
  let detail = `${charts.length} rows by ${categories} ${categories === 1 ? "column" : "columns"}`;
  if (horizontal) detail = `${categories} rows by ${charts.length} columns`;
  return { marks, detail, total: totals.join(" · ") };
}

export function useChartStatus(
  view: ChartView | undefined,
  isTile: boolean,
  formats: ChartFormats,
) {
  const setStatus = useWorkspace((s) => s.setStatus);
  useEffect(() => {
    if (isTile) return;
    if (!view) return setStatus(null);
    setStatus(statusOf(view, formats));
  }, [isTile, view, formats, setStatus]);
  useEffect(() => {
    if (isTile) return;
    return () => setStatus(null);
  }, [isTile, setStatus]);
}
