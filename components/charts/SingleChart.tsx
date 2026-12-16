"use client";

// One chart, no panes: the mark the plan asks for, drawn at the frame's size.

import type { SeriesPlan } from "@/lib/charts/pickChart";
import type { Grouped } from "@/lib/query/types";
import BarChart from "./BarChart";
import HBarChart from "./HBarChart";
import HeatmapChart from "./HeatmapChart";
import LineChart from "./LineChart";
import PieChart from "./PieChart";
import TreemapChart from "./TreemapChart";
import type { PaneChartProps, SortControl } from "./parts";

export default function SingleChart({
  plan,
  width,
  height,
  dimLabel,
  measureLabel,
  isTime,
  common,
  sortControl,
}: {
  plan: SeriesPlan;
  width: number;
  height: number;
  dimLabel: string;
  measureLabel: string;
  isTime: boolean;
  common: PaneChartProps & { data: Grouped };
  sortControl?: SortControl;
}) {
  const mark = plan.mark;
  if (mark === "pie") {
    return (
      <PieChart
        plan={plan}
        data={common.data}
        width={width}
        height={height}
        measureLabel={measureLabel}
      />
    );
  }
  if (mark === "heatmap") {
    return (
      <HeatmapChart
        data={common.data}
        horizontal={plan.horizontal}
        formatLabel={common.formatLabel}
        width={width}
        height={height}
        measureLabel={measureLabel}
      />
    );
  }
  if (mark === "treemap") {
    return (
      <TreemapChart
        data={common.data}
        colorOf={common.colorOf}
        width={width}
        height={height}
        measureLabel={measureLabel}
        dimLabel={dimLabel}
      />
    );
  }
  if (plan.horizontal) {
    return (
      <HBarChart
        {...common}
        sortControl={sortControl}
        width={width}
        xLabel={measureLabel}
        yLabel={dimLabel}
      />
    );
  }
  if (mark === "bar") {
    return (
      <BarChart
        {...common}
        sortControl={sortControl}
        width={width}
        height={height}
        xLabel={dimLabel}
        yLabel={measureLabel}
      />
    );
  }
  let shape: "line" | "area" | "circle" = "circle";
  if (mark === "line" || mark === "area") shape = mark;
  return (
    <LineChart
      {...common}
      width={width}
      height={height}
      xLabel={dimLabel}
      yLabel={measureLabel}
      isTime={isTime}
      shape={shape}
    />
  );
}
