// Line chart axes: value ticks, x positions, and the room any value axis's labels need. Shared so charts
// stacked one per measure can give every chart the same left margin and line their plots up.

import type { Grouped } from "@/lib/query/types";
import { niceTicks, scaleBand, scaleLinear } from "./scales";
import { textWidth } from "./format";
import type { ValueFormat } from "./fieldFormats";

// Lines don't stack: the range covers every value, and 0
export function lineTicks(data: Grouped, domain?: [number, number]): number[] {
  if (domain) return niceTicks(domain[0], domain[1]);
  const all = data.series.flatMap((s) => Object.values(s.values));
  return niceTicks(Math.min(0, ...all), Math.max(0, ...all));
}

// Widest tick label plus room for the rotated axis title
export function valueAxisWidth(ticks: number[], format: ValueFormat): number {
  const fmt = format.ticks(ticks);
  return Math.max(...ticks.map((t) => textWidth(fmt(t)))) + 34;
}

// Where each label sits along a line chart's x axis: by time for date values (a gap in the data
// stays a gap), one even slot each otherwise
export function linePositions(labels: string[], innerW: number, isTime: boolean): number[] {
  if (!isTime) {
    const band = scaleBand(labels, [0, innerW], 0.2);
    return labels.map((l) => band.position(l) + band.bandwidth / 2);
  }
  const times = labels.map((l) => Date.parse(l));
  const min = Math.min(...times);
  const max = Math.max(...times);
  if (min === max) return times.map(() => innerW / 2);
  const x = scaleLinear([min, max], [0, innerW]);
  return times.map(x);
}
