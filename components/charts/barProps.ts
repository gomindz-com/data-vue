// Props shared by bar and line charts, and passed through panes.

import type { Grouped } from "@/lib/query/types";
import type { CategoryAxis } from "@/lib/charts/format";
import type { SortControl } from "./parts";

export type BarProps = {
  data: Grouped;
  width: number;
  xLabel: string;
  yLabel: string;
  formatLabel?: (label: string) => string;
  colorOf: (series: string) => string;
  hasColor: boolean; // series come from a Color field (otherwise one series)
  showTotal: boolean; // totals only make sense for SUM and COUNT
  shadeOf?: (value: number) => string; // a measure on Color: the color for a value in data.shades
  sortControl?: SortControl; // the value axis's quick sort button; unset hides it
  height?: number; // drawing height; dashboard tiles pass theirs. HBar sizes by row count instead.
  // Panes: a value range shared by every pane, and which axes this pane draws
  domain?: [number, number];
  valueAxis?: boolean;
  categoryAxis?: boolean;
  // Panes pass one label layout for all, so every pane's baseline sits at the same height
  labelLayout?: CategoryAxis;
  // Charts stacked one per measure share one value-axis width, so their plots line up
  axisWidth?: number;
};
