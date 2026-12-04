"use client";

// Vertical bars, stacked by color. Bars fill most of their slot (up to 72px); a 2px gap separates segments.

import { useState } from "react";
import type { Grouped } from "@/lib/data/aggregate";
import { niceTicks, scaleBand, scaleLinear } from "@/lib/charts/scales";
import { formatValue, textWidth, tickFormatter, truncate } from "@/lib/charts/format";
import {
  CHART_HEIGHT,
  ChartTooltip,
  axisText,
  axisTitle,
  barPath,
  pointerIn,
} from "./parts";

export type BarProps = {
  data: Grouped;
  width: number;
  xLabel: string;
  yLabel: string;
  formatLabel?: (label: string) => string;
  colorOf: (series: string) => string;
  hasColor: boolean; // series come from a Color field (otherwise one series)
  showTotal: boolean; // totals only make sense for SUM and COUNT
  height?: number; // drawing height; dashboard tiles pass theirs. HBar sizes by row count instead.
  // Panes: a value range shared by every pane, and which axes this pane draws
  domain?: [number, number];
  valueAxis?: boolean;
  categoryAxis?: boolean;
};

const BAR_MAX = 72;
const GAP = 2;
const identity = (s: string) => s;

// Split a label into at most two lines at the space nearest the middle
function wrapTwo(text: string): string[] {
  const words = text.split(" ");
  if (words.length < 2) return [text];
  let best = 1;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ").length;
    const b = words.slice(0, best).join(" ").length;
    if (Math.abs(a - text.length / 2) < Math.abs(b - text.length / 2)) best = i;
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

export default function BarChart({
  data,
  width,
  xLabel,
  yLabel,
  formatLabel = identity,
  colorOf,
  hasColor,
  showTotal,
  height = CHART_HEIGHT,
  domain,
  valueAxis = true,
  categoryAxis = true,
}: BarProps) {
  const [hover, setHover] = useState<{ label: string; x: number; y: number } | null>(null);

  // Stack extents: positives go up from 0, negatives go down
  const extents = data.labels.map((label) => {
    let pos = 0;
    let neg = 0;
    for (const s of data.series) {
      const v = s.values[label] ?? 0;
      if (v >= 0) pos += v;
      else neg += v;
    }
    return { pos, neg };
  });
  let low = Math.min(0, ...extents.map((e) => e.neg));
  let high = Math.max(0, ...extents.map((e) => e.pos));
  if (domain) {
    low = domain[0];
    high = domain[1];
  }
  const ticks = niceTicks(low, high);
  const fmt = tickFormatter(ticks);

  const texts = data.labels.map((l) => truncate(formatLabel(l), 24));
  let left = Math.max(...ticks.map((t) => textWidth(fmt(t)))) + 34;
  if (!valueAxis) left = 8;
  const innerW = Math.max(width - left - 8, 50);
  const step = innerW / Math.max(data.labels.length, 1);
  // Labels: one line if they fit, else wrap onto two lines (like "Office / Supplies"),
  // else rotate them
  const room = step - 8;
  const widest = Math.max(...texts.map((t) => textWidth(t)));
  const wrapped = texts.map((t) => wrapTwo(t));
  const wraps =
    widest > room && wrapped.every((ls) => Math.max(...ls.map((l) => textWidth(l))) <= room);
  const rotate = widest > room && !wraps;
  const every = rotate ? Math.max(1, Math.ceil(16 / step)) : 1;
  let bottom = (rotate ? Math.min(widest * 0.72, 110) + 22 : wraps ? 44 : 30) + 22;
  if (!categoryAxis) bottom = 8;
  const top = 12;
  const innerH = height - top - bottom;

  const x = scaleBand(data.labels, [0, innerW], 0.35);
  const barW = Math.min(x.bandwidth, BAR_MAX);
  const y = scaleLinear([ticks[0], ticks[ticks.length - 1]], [innerH, 0]);
  const y0 = y(0);

  const hovered = hover ? data.labels.indexOf(hover.label) : -1;

  return (
    <>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Bar chart of ${yLabel} by ${xLabel}`}
        onMouseLeave={() => setHover(null)}
      >
        <g transform={`translate(${left},${top})`}>
          {/* gridlines and value axis */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={0} x2={innerW} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" />
              {valueAxis && (
                <text x={-8} y={y(t)} textAnchor="end" dominantBaseline="middle" {...axisText}>
                  {fmt(t)}
                </text>
              )}
            </g>
          ))}

          {/* hovered column highlight */}
          {hovered >= 0 && (
            <rect
              x={x.position(hover!.label) - (x.step - x.bandwidth) / 2}
              y={0}
              width={x.step}
              height={innerH}
              rx={4}
              fill="var(--chart-grid)"
              opacity={0.5}
            />
          )}

          {/* bars */}
          {data.labels.map((label, i) => {
            const cx = x.position(label) + (x.bandwidth - barW) / 2;
            const values = data.series.map((s) => s.values[label] ?? 0);
            const lastPos = values.findLastIndex((v) => v > 0);
            const lastNeg = values.findLastIndex((v) => v < 0);
            let pos = 0;
            let neg = 0;

            return (
              <g key={label}>
                {data.series.map((s, j) => {
                  const v = values[j];
                  if (v === 0) return null;
                  let d: string;
                  if (v > 0) {
                    const topY = y(pos + v);
                    const bottomY = y(pos) - (pos > 0 ? GAP : 0);
                    d = barPath(cx, topY, barW, bottomY - topY, j === lastPos ? "top" : "none");
                    pos += v;
                  } else {
                    const topY = y(neg) + (neg < 0 ? GAP : 0);
                    const bottomY = y(neg + v);
                    d = barPath(cx, topY, barW, bottomY - topY, j === lastNeg ? "bottom" : "none");
                    neg += v;
                  }
                  return d ? <path key={s.name} d={d} fill={colorOf(s.name)} data-mark /> : null;
                })}

                {categoryAxis && i % every === 0 && (
                  <text
                    {...axisText}
                    fill="var(--chart-ink)"
                    transform={
                      rotate
                        ? `translate(${x.position(label) + x.bandwidth / 2},${innerH + 10}) rotate(-40)`
                        : `translate(${x.position(label) + x.bandwidth / 2},${innerH + 18})`
                    }
                    textAnchor={rotate ? "end" : "middle"}
                    dominantBaseline={rotate ? "middle" : "auto"}
                  >
                    <title>{formatLabel(label)}</title>
                    {wraps
                      ? wrapped[i].map((line, k) => (
                          <tspan key={k} x={0} dy={k === 0 ? 0 : 14}>
                            {line}
                          </tspan>
                        ))
                      : texts[i]}
                  </text>
                )}

                {/* hit target: the whole column, bigger than the bar */}
                <rect
                  x={x.position(label) - (x.step - x.bandwidth) / 2}
                  y={0}
                  width={x.step}
                  height={innerH}
                  fill="transparent"
                  onMouseMove={(e) => setHover({ label, ...pointerIn(e) })}
                />
              </g>
            );
          })}

          {/* baseline at 0 */}
          <line x1={0} x2={innerW} y1={y0} y2={y0} stroke="var(--chart-axis)" />

          {categoryAxis && (
            <text x={innerW / 2} y={innerH + bottom - 8} textAnchor="middle" {...axisTitle}>
              {xLabel}
            </text>
          )}
          {valueAxis && (
            <text
              transform={`translate(${-left + 12},${innerH / 2}) rotate(-90)`}
              textAnchor="middle"
              {...axisTitle}
            >
              {yLabel}
            </text>
          )}
        </g>
      </svg>

      {hover && hovered >= 0 && (
        <ChartTooltip
          x={hover.x}
          y={hover.y}
          width={width}
          title={formatLabel(hover.label)}
          rows={[
            ...data.series
              .filter((s) => s.values[hover.label] !== undefined)
              .map((s) => ({
                name: hasColor ? s.name : yLabel,
                value: formatValue(s.values[hover.label]),
                color: colorOf(s.name),
              })),
            ...(hasColor && showTotal && data.series.length > 1
              ? [
                  {
                    name: "Total",
                    value: formatValue(
                      data.series.reduce((sum, s) => sum + (s.values[hover.label] ?? 0), 0)
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}
    </>
  );
}
