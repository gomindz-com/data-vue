"use client";

// Horizontal bars: used when the dimension is on Rows and the measure on Columns.

import { useState } from "react";
import { niceTicks, scaleBand, scaleLinear } from "@/lib/charts/scales";
import { formatValue, textWidth, tickFormatter, truncate } from "@/lib/charts/format";
import { ChartTooltip, axisText, axisTitle, barPath, pointerIn } from "./parts";
import type { BarProps } from "./BarChart";

const BAR_MAX = 24;
const ROW = 32;
const GAP = 2;
const identity = (s: string) => s;

// Panes line their bars up by sharing one label column width
type HBarProps = BarProps & { labelWidth?: number };

// xLabel: the measure along the bottom; yLabel: the dimension down the side
export default function HBarChart({
  data,
  width,
  xLabel,
  yLabel,
  formatLabel = identity,
  colorOf,
  shadeOf,
  hasColor,
  showTotal,
  domain,
  valueAxis = true,
  categoryAxis = true,
  labelWidth,
}: HBarProps) {
  // A measure on Color shades each bar by its own value; otherwise the series color
  const fillOf = (series: string, label: string) => {
    const shade = data.shades?.[label];
    if (shadeOf && shade !== undefined) return shadeOf(shade);
    return colorOf(series);
  };
  const [hover, setHover] = useState<{ label: string; x: number; y: number } | null>(null);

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

  const texts = data.labels.map((l) => truncate(formatLabel(l), 22));
  let left = labelWidth ?? Math.min(Math.max(...texts.map((t) => textWidth(t))) + 16, 180);
  if (!categoryAxis) left = 8;
  const right = 16;
  const top = 24; // room for the dimension title
  let bottom = 48;
  if (!valueAxis) bottom = 8;
  const innerW = Math.max(width - left - right, 50);
  const innerH = Math.max(data.labels.length * ROW, 96);
  const height = innerH + top + bottom;

  const x = scaleLinear([ticks[0], ticks[ticks.length - 1]], [0, innerW]);
  const y = scaleBand(data.labels, [0, innerH], 0.25);
  const barH = Math.min(y.bandwidth, BAR_MAX);
  const x0 = x(0);

  return (
    <>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Bar chart of ${xLabel} by ${yLabel}`}
        onMouseLeave={() => setHover(null)}
      >
        <g transform={`translate(${left},${top})`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={0} y2={innerH} stroke="var(--chart-grid)" />
              {valueAxis && (
                <text x={x(t)} y={innerH + 18} textAnchor="middle" {...axisText}>
                  {fmt(t)}
                </text>
              )}
            </g>
          ))}

          {hover && (
            <rect
              x={-left + 4}
              y={y.position(hover.label) - (y.step - y.bandwidth) / 2}
              width={innerW + left - 4}
              height={y.step}
              rx={4}
              fill="var(--chart-grid)"
              opacity={0.5}
            />
          )}

          {data.labels.map((label, i) => {
            const cy = y.position(label) + (y.bandwidth - barH) / 2;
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
                    const startX = x(pos) + (pos > 0 ? GAP : 0);
                    const endX = x(pos + v);
                    d = barPath(startX, cy, endX - startX, barH, j === lastPos ? "right" : "none");
                    pos += v;
                  } else {
                    const endX = x(neg) - (neg < 0 ? GAP : 0);
                    const startX = x(neg + v);
                    d = barPath(startX, cy, endX - startX, barH, j === lastNeg ? "left" : "none");
                    neg += v;
                  }
                  return d ? <path key={s.name} d={d} fill={fillOf(s.name, label)} data-mark /> : null;
                })}
                {categoryAxis && (
                  <text
                    x={-10}
                    y={y.position(label) + y.bandwidth / 2}
                    textAnchor="end"
                    dominantBaseline="middle"
                    {...axisText}
                    fill="var(--chart-ink)"
                  >
                    <title>{formatLabel(label)}</title>
                    {texts[i]}
                  </text>
                )}
                <rect
                  x={-left}
                  y={y.position(label) - (y.step - y.bandwidth) / 2}
                  width={innerW + left}
                  height={y.step}
                  fill="transparent"
                  onMouseMove={(e) => setHover({ label, ...pointerIn(e) })}
                />
              </g>
            );
          })}

          <line x1={x0} x2={x0} y1={0} y2={innerH} stroke="var(--chart-axis)" />

          {valueAxis && (
            <text x={innerW / 2} y={innerH + 42} textAnchor="middle" {...axisTitle}>
              {xLabel}
            </text>
          )}
          {categoryAxis && (
            <text x={-left + 4} y={-10} {...axisTitle}>
              {yLabel}
            </text>
          )}
        </g>
      </svg>

      {hover && (
        <ChartTooltip
          x={hover.x}
          y={hover.y}
          width={width}
          title={formatLabel(hover.label)}
          rows={[
            ...data.series
              .filter((s) => s.values[hover.label] !== undefined)
              .map((s) => ({
                name: hasColor ? s.name : xLabel,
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
