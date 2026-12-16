// Stacked bar math shared by vertical and horizontal bars, in data units (no pixels).

import type { Grouped } from "@/lib/query/types";
import { niceTicks } from "./scales";
import { categoryAxisFor, textWidth, type CategoryAxis } from "./format";
import type { ValueFormat } from "./fieldFormats";

// Axis ticks covering every stack: positives add up from 0, negatives down. Panes pass one shared domain.
export function barTicks(data: Grouped, domain?: [number, number]): number[] {
  if (domain) return niceTicks(domain[0], domain[1]);
  let low = 0;
  let high = 0;
  for (const label of data.labels) {
    const { pos, neg } = stackBar(data, label);
    low = Math.min(low, neg);
    high = Math.max(high, pos);
  }
  return niceTicks(low, high);
}

// One series' piece of a stack, from→to along the value axis. `outer` is the last piece on its
// side of 0, which gets the rounded end.
export type BarSegment = { series: string; from: number; to: number; outer: boolean };

export function stackBar(data: Grouped, label: string) {
  const values = data.series.map((s) => s.values[label] ?? 0);
  const lastPos = values.findLastIndex((v) => v > 0);
  const lastNeg = values.findLastIndex((v) => v < 0);
  const segments: BarSegment[] = [];
  let pos = 0;
  let neg = 0;
  data.series.forEach((s, j) => {
    const v = values[j];
    if (v > 0) {
      segments.push({ series: s.name, from: pos, to: pos + v, outer: j === lastPos });
      pos += v;
    }
    if (v < 0) {
      segments.push({ series: s.name, from: neg, to: neg + v, outer: j === lastNeg });
      neg += v;
    }
  });
  return { segments, pos, neg };
}

// Where a vertical bar chart's plot sits inside its box: margins for the tick values, the
// category labels (flat, wrapped or rotated) and the room above bars for labels or the sort button.
export function verticalBarLayout(opts: {
  texts: string[]; // category labels as drawn
  tickTexts: string[];
  width: number;
  height: number;
  valueAxis: boolean;
  categoryAxis: boolean;
  roomAbove: boolean;
  labelLayout?: CategoryAxis; // panes share one
  axisWidth?: number; // charts stacked per measure share one
}) {
  let left = opts.axisWidth ?? Math.max(...opts.tickTexts.map((t) => textWidth(t))) + 34;
  if (!opts.valueAxis) left = 8;
  const innerW = Math.max(opts.width - left - 8, 50);
  const step = innerW / Math.max(opts.texts.length, 1);
  const labels = opts.labelLayout ?? categoryAxisFor(opts.texts, step);
  // Rotated labels are thinned out when the slots get narrower than the text height
  let every = 1;
  if (labels.mode === "rotate") every = Math.max(1, Math.ceil(16 / step));
  let bottom = labels.height;
  if (!opts.categoryAxis) bottom = 8;
  let top = 12;
  if (opts.roomAbove) top = 28;
  const innerH = opts.height - top - bottom;
  return { left, top, bottom, innerW, innerH, labelMode: labels.mode, every };
}

// Room past the bar ends for the values a measure on Label writes there; 0 without labels.
// Panes pass every pane's values so their plots line up.
export function valueLabelRoom(values: number[], format: ValueFormat): number {
  if (values.length === 0) return 0;
  return Math.max(...values.map((v) => textWidth(format.compact(v)))) + 8;
}
