"use client";

// Picks the pane layout for a chart split by a second dimension: vertical marks, horizontal
// bars, or a grid of small pies and treemaps. Text tables nest their rows instead (TextTable).

import type { Pane, SeriesPlan } from "@/lib/charts/pickChart";
import type { PaneData } from "@/lib/query/types";
import HPaneGrid from "./HPaneGrid";
import PaneCards from "./PaneCards";
import PaneGrid from "./PaneGrid";

export default function PanedChart({
  plan,
  pane,
  panes,
  width,
  height,
  fill,
  dimLabel,
  measureLabel,
  isTime,
  common,
}: {
  plan: SeriesPlan;
  pane: Pane;
  panes: PaneData[];
  width: number;
  height: number;
  fill: boolean;
  dimLabel: string;
  measureLabel: string;
  isTime: boolean;
  common: {
    formatLabel?: (label: string) => string;
    colorOf: (series: string) => string;
    hasColor: boolean;
    showTotal: boolean;
  };
}) {
  const mark = plan.mark;
  if (mark === "pie" || mark === "treemap") {
    return (
      <PaneCards
        plan={plan}
        pane={pane}
        panes={panes}
        width={width}
        height={height}
        fill={fill}
        dimLabel={dimLabel}
        measureLabel={measureLabel}
        colorOf={common.colorOf}
      />
    );
  }
  if (plan.horizontal) {
    return (
      <HPaneGrid
        pane={pane}
        panes={panes}
        width={width}
        dimLabel={dimLabel}
        measureLabel={measureLabel}
        common={common}
      />
    );
  }
  if (mark === "bar" || mark === "line" || mark === "area" || mark === "circle") {
    return (
      <PaneGrid
        pane={pane}
        panes={panes}
        mark={mark}
        width={width}
        height={height}
        fill={fill}
        dimLabel={dimLabel}
        measureLabel={measureLabel}
        isTime={isTime}
        common={common}
      />
    );
  }
  return null; // heatmaps aren't offered in panes, and text tables never reach here
}
