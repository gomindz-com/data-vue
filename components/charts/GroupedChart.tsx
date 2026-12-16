"use client";

// Every chart that splits a dimension by a measure, in panes or not. The plan says which mark
// to draw; the data is already aggregated.

import type { SeriesPlan } from "@/lib/charts/pickChart";
import type { ChartView, Grouped, PaneData } from "@/lib/query/types";
import { DATE_LEVEL, addsUp, isDatePart } from "@/lib/spec";
import MeasureStack from "./MeasureStack";
import PanedChart from "./PanedChart";
import SingleChart from "./SingleChart";
import TextTable from "./TextTable";
import { ChartFrame } from "./parts";
import { useSortControl } from "./useSortControl";
import { useFormats } from "./formats";

export default function GroupedChart({
  plan,
  data,
  panes,
  measureCharts,
  colorOf,
  shadeOf,
  opacity,
  fill,
}: {
  plan: SeriesPlan;
  data: Grouped;
  panes: PaneData[] | null; // set when the plan has a pane dimension
  measureCharts: ChartView["measureCharts"]; // set when the plan has several measures
  colorOf: (series: string) => string;
  shadeOf?: (value: number) => string; // a measure on Color
  opacity: number; // Marks card opacity, 0 to 100
  fill: boolean; // fill a dashboard tile
}) {
  const measureLabel = `${plan.agg.toUpperCase()}(${plan.measure.name})`;
  const isDate = plan.dimension.type === "date";
  const grain = plan.grain;
  const { formats } = useFormats();
  const dimLabel = isDate ? `${DATE_LEVEL[grain]}(${plan.dimension.name})` : plan.dimension.name;
  // A continuous date value sits on a time axis; discrete dates and parts are evenly spaced
  const isTime = isDate && !isDatePart(grain) && plan.continuous;
  const common = {
    data,
    formatLabel: isDate ? (l: string) => formats.bucket(plan.dimension.name, l, grain) : undefined,
    colorOf,
    hasColor: !!plan.color,
    showTotal: addsUp(plan.agg),
    shadeOf,
  };

  const sortControl = useSortControl(plan, fill);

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
  if (
    measureCharts &&
    (mark === "bar" || mark === "line" || mark === "area" || mark === "circle")
  ) {
    return (
      <ChartFrame opacity={opacity} fill={fill}>
        {(width, height) => (
          <MeasureStack
            charts={measureCharts}
            mark={mark}
            horizontal={plan.horizontal}
            width={width}
            height={height}
            fill={fill}
            dimLabel={dimLabel}
            isTime={isTime}
            common={common}
            sortControl={sortControl}
          />
        )}
      </ChartFrame>
    );
  }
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
      {(width, height) => (
        <SingleChart
          plan={plan}
          width={width}
          height={height}
          dimLabel={dimLabel}
          measureLabel={measureLabel}
          isTime={isTime}
          common={common}
          sortControl={sortControl}
        />
      )}
    </ChartFrame>
  );
}
