"use client";

// Every chart that splits a dimension by a measure, in panes or not. The plan says which mark
// to draw; the data is already aggregated.

import type { SeriesPlan } from "@/lib/charts/pickChart";
import type { Grouped, PaneData } from "@/lib/query/types";
import { formatBucket } from "@/lib/data/dates";
import { DATE_LEVEL, isDatePart, type SortDirection } from "@/lib/spec";
import { useWorkspace } from "@/store/useWorkspace";
import BarChart from "./BarChart";
import HBarChart from "./HBarChart";
import HeatmapChart from "./HeatmapChart";
import LineChart from "./LineChart";
import PanedChart from "./PanedChart";
import PieChart from "./PieChart";
import TextTable from "./TextTable";
import TreemapChart from "./TreemapChart";
import { ChartFrame, type SortControl } from "./parts";

// Quick sort cycles: original order, largest first, smallest first, back to original
const NEXT_SORT: Record<"none" | SortDirection, SortDirection | undefined> = {
  none: "desc",
  desc: "asc",
  asc: undefined,
};

export default function GroupedChart({
  plan,
  data,
  panes,
  colorOf,
  shadeOf,
  opacity,
  fill,
}: {
  plan: SeriesPlan;
  data: Grouped;
  panes: PaneData[] | null; // set when the plan has a pane dimension
  colorOf: (series: string) => string;
  shadeOf?: (value: number) => string; // a measure on Color
  opacity: number; // Marks card opacity, 0 to 100
  fill: boolean; // fill a dashboard tile
}) {
  const measureLabel = `${plan.agg.toUpperCase()}(${plan.measure.name})`;
  const isDate = plan.dimension.type === "date";
  const grain = plan.grain;
  const dimLabel = isDate ? `${DATE_LEVEL[grain]}(${plan.dimension.name})` : plan.dimension.name;
  // Date values sit on a time axis; date parts (every September together) are evenly spaced
  const isTime = isDate && !isDatePart(grain);
  const common = {
    data,
    formatLabel: isDate ? (l: string) => formatBucket(l, grain) : undefined,
    colorOf,
    hasColor: !!plan.color,
    showTotal: plan.agg !== "avg",
    shadeOf,
  };

  const updatePill = useWorkspace((s) => s.updatePill);
  // Quick sort on single bar charts in the editor; dates keep time order, tiles stay read-only
  let sortControl: SortControl | undefined;
  if (plan.mark === "bar" && !plan.pane && !isDate && !fill) {
    const target = plan.sortTarget;
    sortControl = {
      direction: plan.sort,
      onToggle: () => {
        const next = NEXT_SORT[plan.sort ?? "none"];
        updatePill(target.shelf, target.index, { sort: next });
      },
    };
  }

  if (plan.mark === "text") {
    return (
      <TextTable
        {...common}
        panes={panes}
        paneLabel={plan.pane?.field.name}
        dimLabel={dimLabel}
        measureLabel={measureLabel}
        opacity={opacity}
        fill={fill}
      />
    );
  }

  const mark = plan.mark;
  const pane = plan.pane;
  if (pane && panes) {
    return (
      <ChartFrame opacity={opacity} fill={fill}>
        {(width, height) => (
          <PanedChart
            plan={plan}
            pane={pane}
            panes={panes}
            width={width}
            height={height}
            fill={fill}
            dimLabel={dimLabel}
            measureLabel={measureLabel}
            isTime={isTime}
            common={common}
          />
        )}
      </ChartFrame>
    );
  }
  return (
    <ChartFrame opacity={opacity} fill={fill}>
      {(width, height) => {
        if (mark === "pie") {
          return (
            <PieChart
              plan={plan}
              data={data}
              width={width}
              height={height}
              measureLabel={measureLabel}
            />
          );
        }
        if (mark === "heatmap") {
          return (
            <HeatmapChart
              data={data}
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
              data={data}
              colorOf={colorOf}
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
      }}
    </ChartFrame>
  );
}
