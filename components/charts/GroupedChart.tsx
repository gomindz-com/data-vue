"use client";

// Every chart that splits a dimension by a measure: bars, lines, areas, dots, text tables,
// pies and treemaps.
// The plan says which mark to draw; the data is already aggregated.

import type { SeriesPlan } from "@/lib/charts/pickChart";
import type { Grouped } from "@/lib/data/aggregate";
import { formatBucket } from "@/lib/data/dates";
import BarChart from "./BarChart";
import HBarChart from "./HBarChart";
import LineChart from "./LineChart";
import PieChart from "./PieChart";
import TextTable from "./TextTable";
import TreemapChart from "./TreemapChart";
import { ChartFrame } from "./parts";

export default function GroupedChart({
  plan,
  data,
  colorOf,
  opacity,
  fill,
}: {
  plan: SeriesPlan;
  data: Grouped;
  colorOf: (series: string) => string;
  opacity: number; // Marks card opacity, 0 to 100
  fill: boolean; // fill a dashboard tile
}) {
  const measureLabel = `${plan.agg.toUpperCase()}(${plan.measure.name})`;
  const isDate = plan.dimension.type === "date";
  let dimLabel = plan.dimension.name;
  if (isDate) dimLabel = `${plan.grain.toUpperCase()}(${plan.dimension.name})`;
  const grain = plan.grain;
  const common = {
    data,
    formatLabel: isDate ? (l: string) => formatBucket(l, grain) : undefined,
    colorOf,
    hasColor: !!plan.color,
    showTotal: plan.agg !== "avg",
  };

  if (plan.mark === "text") {
    return (
      <TextTable
        {...common}
        dimLabel={dimLabel}
        measureLabel={measureLabel}
        opacity={opacity}
        fill={fill}
      />
    );
  }

  const mark = plan.mark;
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
          return <HBarChart {...common} width={width} xLabel={measureLabel} yLabel={dimLabel} />;
        }
        if (mark === "bar") {
          return (
            <BarChart
              {...common}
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
            isTime={isDate}
            shape={shape}
          />
        );
      }}
    </ChartFrame>
  );
}
