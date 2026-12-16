"use client";

// Several measures on one shelf: one chart per measure, each on its own value axis (Tableau's
// default). On Rows they stack top to bottom over one category axis; on Columns (horizontal bars)
// they sit side by side, the category labels drawn once on the left.

import type { ChartView } from "@/lib/query/types";
import { barTicks } from "@/lib/charts/bars";
import { lineTicks, valueAxisWidth } from "@/lib/charts/valueAxis";
import { categoryAxisFor, categoryText, textWidth, truncate } from "@/lib/charts/format";
import BarChart from "./BarChart";
import HBarChart from "./HBarChart";
import LineChart from "./LineChart";
import type { PaneChartProps, SortControl } from "./parts";
import { FormatsProvider, useFormats } from "./formats";

type Charts = NonNullable<ChartView["measureCharts"]>;

const PLOT_HEIGHT = 200; // each chart's plot, on a worksheet
const LINE_AXIS_HEIGHT = 52; // a line chart's category labels and title
const GAP = 12;

export default function MeasureStack({
  charts,
  mark,
  horizontal,
  width,
  height,
  fill,
  dimLabel,
  isTime,
  common,
  sortControl,
}: {
  charts: Charts;
  mark: "bar" | "line" | "area" | "circle";
  horizontal: boolean;
  width: number;
  height: number;
  fill: boolean; // a dashboard tile: fit its height instead of growing
  dimLabel: string;
  isTime: boolean;
  common: PaneChartProps;
  sortControl?: SortControl; // sorts by the first measure, so it sits on the first chart
}) {
  const nameOf = (c: Charts[number]) => `${c.agg.toUpperCase()}(${c.field.name})`;
  // Each chart prints its own measure's format
  const outer = useFormats();
  const formatsOf = (c: Charts[number]) => ({
    ...outer,
    value: outer.formats.measure(c.field.name, c.agg),
  });

  if (horizontal) {
    const labels = charts[0].data.labels;
    const formatLabel = common.formatLabel ?? ((l: string) => l);
    const labelWidth = Math.min(
      Math.max(...labels.map((l) => textWidth(truncate(formatLabel(l), 22)))) + 16,
      180,
    );
    const plotWidth = (width - labelWidth - GAP * (charts.length - 1)) / charts.length;
    return (
      <div className="flex" aria-label="One chart per measure">
        {charts.map((c, i) => {
          const first = i === 0;
          let chartWidth = GAP + plotWidth;
          if (first) chartWidth = labelWidth + plotWidth;
          return (
            <FormatsProvider key={c.field.name} value={formatsOf(c)}>
              <div style={{ width: chartWidth, paddingLeft: first ? 0 : GAP }}>
                <HBarChart
                  {...common}
                  data={c.data}
                  width={Math.floor(first ? chartWidth : plotWidth)}
                  xLabel={nameOf(c)}
                  yLabel={first ? dimLabel : ""}
                  categoryAxis={first}
                  labelWidth={labelWidth}
                  sortControl={first ? sortControl : undefined}
                />
              </div>
            </FormatsProvider>
          );
        })}
      </div>
    );
  }

  // One value-axis width for all, so every plot starts at the same x
  const axisWidth = Math.max(
    ...charts.map((c) => {
      const ticks = mark === "bar" ? barTicks(c.data) : lineTicks(c.data);
      return valueAxisWidth(ticks, formatsOf(c).value);
    }),
  );
  // Bars: one label layout for all, measured on the last chart, whose labels are the ones drawn
  const texts = charts[0].data.labels.map((l) => categoryText(l, common.formatLabel ?? ((s) => s)));
  const step = (width - axisWidth - 8) / Math.max(texts.length, 1);
  const labelLayout = categoryAxisFor(texts, step);
  let axisHeight = LINE_AXIS_HEIGHT;
  if (mark === "bar") axisHeight = labelLayout.height;

  // On a worksheet each chart keeps a readable height and the view grows; a tile shares its height
  let plotHeight = PLOT_HEIGHT;
  if (fill) plotHeight = (height - axisHeight) / charts.length;
  return (
    <div className="space-y-1" aria-label="One chart per measure">
      {charts.map((c, i) => {
        const last = i === charts.length - 1;
        let chartHeight = plotHeight;
        if (last) chartHeight += axisHeight;
        const props = {
          ...common,
          data: c.data,
          width,
          height: Math.floor(chartHeight),
          xLabel: last ? dimLabel : "",
          yLabel: nameOf(c),
          categoryAxis: last,
          axisWidth,
        };
        let chart: React.ReactNode;
        if (mark === "bar") {
          chart = (
            <BarChart
              {...props}
              labelLayout={labelLayout}
              sortControl={i === 0 ? sortControl : undefined}
            />
          );
        } else {
          chart = <LineChart {...props} isTime={isTime} shape={mark} />;
        }
        return (
          <FormatsProvider key={c.field.name} value={formatsOf(c)}>
            {chart}
          </FormatsProvider>
        );
      })}
    </div>
  );
}
