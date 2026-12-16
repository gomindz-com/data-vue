// A line chart's value-axis ticks, and the room any value axis's labels need. Shared so charts
// stacked one per measure can give every chart the same left margin and line their plots up.

import type { Grouped } from "@/lib/query/types";
import { niceTicks } from "./scales";
import { textWidth, tickFormatter } from "./format";

// Lines don't stack: the range covers every value, and 0
export function lineTicks(data: Grouped, domain?: [number, number]): number[] {
  if (domain) return niceTicks(domain[0], domain[1]);
  const all = data.series.flatMap((s) => Object.values(s.values));
  return niceTicks(Math.min(0, ...all), Math.max(0, ...all));
}

// Widest tick label plus room for the rotated axis title
export function valueAxisWidth(ticks: number[]): number {
  const fmt = tickFormatter(ticks);
  return Math.max(...ticks.map((t) => textWidth(fmt(t)))) + 34;
}
