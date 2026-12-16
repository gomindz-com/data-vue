"use client";

// Panes: one copy of the chart per value of a second dimension, on one shared value axis.
// Across: side by side under a header row, the axis drawn once on the left.
// Down: stacked, a header on the left of each, category labels only under the last.

import type { Pane } from "@/lib/charts/pickChart";
import type { PaneData } from "@/lib/query/types";
import { formatBucket } from "@/lib/data/dates";
import { niceTicks } from "@/lib/charts/scales";
import { sharedDomain } from "@/lib/charts/panes";
import {
  categoryAxisFor,
  categoryText,
  roomiestCategoryAxis,
  textWidth,
  tickFormatter,
  truncate,
  type CategoryAxis,
} from "@/lib/charts/format";
import BarChart from "./BarChart";
import LineChart from "./LineChart";

const HEADER_HEIGHT = 24; // header row above panes laid across
const HEADER_WIDTH = 110; // header column beside panes laid down
const PANE_GAP = 8;
const MIN_PANE_HEIGHT = 150; // a pane laid down, on a worksheet
const CATEGORY_AXIS_HEIGHT = 52;

export default function PaneGrid({
  pane,
  panes,
  mark,
  width,
  height,
  fill,
  dimLabel,
  measureLabel,
  isDate,
  common,
}: {
  pane: Pane;
  panes: PaneData[];
  mark: "bar" | "line" | "area" | "circle";
  width: number;
  height: number;
  fill: boolean; // a dashboard tile: fit its height instead of growing
  dimLabel: string;
  measureLabel: string;
  isDate: boolean;
  common: {
    formatLabel?: (label: string) => string;
    colorOf: (series: string) => string;
    hasColor: boolean;
    showTotal: boolean;
  };
}) {
  const domain = sharedDomain(panes, mark === "bar");
  const ticks = niceTicks(domain[0], domain[1]);
  const fmt = tickFormatter(ticks);
  const axisWidth = Math.max(...ticks.map((t) => textWidth(fmt(t)))) + 34;

  const paneName = (name: string) => {
    if (pane.field.type === "date") return formatBucket(name, pane.grain);
    return name;
  };

  // Across, the pane headers name the outer values, so the inner axis title would only repeat
  const xLabel = pane.direction === "across" ? "" : dimLabel;
  function chart(
    p: PaneData,
    w: number,
    h: number,
    valueAxis: boolean,
    categoryAxis: boolean,
    labelLayout?: CategoryAxis
  ) {
    const props = { ...common, data: p.data, width: w, height: h, domain, valueAxis, categoryAxis };
    if (mark === "bar") {
      return <BarChart {...props} xLabel={xLabel} yLabel={measureLabel} labelLayout={labelLayout} />;
    }
    return (
      <LineChart {...props} xLabel={xLabel} yLabel={measureLabel} isTime={isDate} shape={mark} />
    );
  }

  if (pane.direction === "across") {
    // Width in proportion to each pane's categories, so every bar is the same width
    const slots = panes.map((p) => Math.max(p.data.labels.length, 1));
    const totalSlots = slots.reduce((sum, n) => sum + n, 0);
    const plotsWidth = width - axisWidth - PANE_GAP * (panes.length - 1);
    const plotWidths = slots.map((n) => (plotsWidth * n) / totalSlots);

    // Nested panes hold different labels: one layout for all, so every baseline lines up
    const formatLabel = common.formatLabel ?? ((label: string) => label);
    const labelLayout = roomiestCategoryAxis(
      panes.map((p, i) => {
        const texts = p.data.labels.map((l) => categoryText(l, formatLabel));
        return categoryAxisFor(texts, plotWidths[i] / slots[i]);
      })
    );
    return (
      // Narrow panes rotate their labels; let them run past the pane's edge instead of clipping
      <div className="flex [&_svg]:overflow-visible" aria-label={`Panes by ${pane.field.name}`}>
        {panes.map((p, i) => {
          const paneWidth = i === 0 ? axisWidth + plotWidths[i] : PANE_GAP + plotWidths[i];
          return (
            <div key={p.name} data-pane={p.name} className="relative" style={{ width: paneWidth }}>
              <p
                className="truncate border-b text-center text-xs font-medium"
                style={{ marginLeft: i === 0 ? axisWidth : PANE_GAP, height: HEADER_HEIGHT }}
                title={paneName(p.name)}
              >
                {paneName(p.name)}
              </p>
              {chart(p, Math.floor(paneWidth), height - HEADER_HEIGHT, i === 0, true, labelLayout)}
            </div>
          );
        })}
      </div>
    );
  }

  // Down: on a worksheet each pane keeps a readable height and the view grows to fit
  let plotHeight = (height - CATEGORY_AXIS_HEIGHT) / panes.length;
  if (!fill) plotHeight = Math.max(plotHeight, MIN_PANE_HEIGHT);
  return (
    <div aria-label={`Panes by ${pane.field.name}`}>
      {panes.map((p, i) => {
        const last = i === panes.length - 1;
        let paneHeight = plotHeight;
        if (last) paneHeight += CATEGORY_AXIS_HEIGHT;
        return (
          <div key={p.name} data-pane={p.name} className="relative flex border-b last:border-b-0">
            <p
              className="flex shrink-0 items-center border-r px-2 text-xs font-medium"
              style={{ width: HEADER_WIDTH, height: paneHeight }}
              title={paneName(p.name)}
            >
              {truncate(paneName(p.name), 16)}
            </p>
            <div className="relative">
              {chart(p, Math.floor(width - HEADER_WIDTH), Math.floor(paneHeight), true, last)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
