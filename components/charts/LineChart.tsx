"use client";

// Lines, areas or dots along an axis: dates spaced by time, anything else one slot per label.
// 2px lines, a crosshair and tooltip at the nearest point.

import { useState } from "react";
import { niceTicks, scaleBand, scaleLinear } from "@/lib/charts/scales";
import { formatValue, textWidth, tickFormatter, truncate } from "@/lib/charts/format";
import {
  CHART_HEIGHT,
  ChartTooltip,
  axisText,
  axisTitle,
  pointerIn,
} from "./parts";
import type { BarProps } from "./BarChart";

type Props = Omit<BarProps, "showTotal"> & {
  isTime: boolean; // date buckets: place by time; otherwise evenly by label
  shape: "line" | "area" | "circle"; // area: filled down to zero; circle: dots only
};

const identity = (s: string) => s;
const CHART_NAME = { line: "Line chart", area: "Area chart", circle: "Dot chart" };
// Overlapping areas muddy fast, so with several series the fills fade and the lines carry it
const AREA_FILL_ONE = 0.2;
const AREA_FILL_MANY = 0.06;
const MAX_MARKERS = 36; // past this many points, line markers show only on hover

function timePositions(labels: string[], innerW: number): number[] {
  const times = labels.map((l) => Date.parse(l));
  const min = Math.min(...times);
  const max = Math.max(...times);
  if (min === max) return times.map(() => innerW / 2);
  const x = scaleLinear([min, max], [0, innerW]);
  return times.map(x);
}

function bandCenters(labels: string[], innerW: number): number[] {
  const band = scaleBand(labels, [0, innerW], 0.2);
  return labels.map((l) => band.position(l) + band.bandwidth / 2);
}

export default function LineChart({
  data,
  width,
  xLabel,
  yLabel,
  formatLabel = identity,
  colorOf,
  hasColor,
  isTime,
  shape,
  height = CHART_HEIGHT,
  domain,
  valueAxis = true,
  categoryAxis = true,
}: Props) {
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null);

  const all = data.series.flatMap((s) => Object.values(s.values));
  let low = Math.min(0, ...all);
  let high = Math.max(0, ...all);
  if (domain) {
    low = domain[0];
    high = domain[1];
  }
  const ticks = niceTicks(low, high);
  const fmt = tickFormatter(ticks);

  let left = Math.max(...ticks.map((t) => textWidth(fmt(t)))) + 34;
  if (!valueAxis) left = 8;
  const right = 24;
  const top = 12;
  let bottom = 52;
  if (!categoryAxis) bottom = 8;
  const innerW = Math.max(width - left - right, 50);
  const innerH = height - top - bottom;

  // x position of each label, by index
  const xs = isTime ? timePositions(data.labels, innerW) : bandCenters(data.labels, innerW);
  const y = scaleLinear([ticks[0], ticks[ticks.length - 1]], [innerH, 0]);

  // ~1 label per 90px, evenly spaced
  const maxLabels = Math.max(2, Math.floor(innerW / 90));
  const every = Math.max(1, Math.ceil(data.labels.length / maxLabels));
  // An area reads as one shape, so its points show only on hover
  let showMarkers = data.labels.length <= MAX_MARKERS;
  if (shape === "circle") showMarkers = true;
  if (shape === "area") showMarkers = false;

  function onMove(e: React.MouseEvent<SVGRectElement>) {
    const p = pointerIn(e);
    const px = p.x - left;
    let best = 0;
    for (let i = 1; i < xs.length; i++) {
      if (Math.abs(xs[i] - px) < Math.abs(xs[best] - px)) best = i;
    }
    setHover({ index: best, ...p });
  }

  const hoverLabel = hover ? data.labels[hover.index] : null;

  return (
    <>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${CHART_NAME[shape]} of ${yLabel} by ${xLabel}`}
        onMouseLeave={() => setHover(null)}
      >
        <g transform={`translate(${left},${top})`}>
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={0}
                x2={innerW}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? "var(--chart-axis)" : "var(--chart-grid)"}
              />
              {valueAxis && (
                <text x={-8} y={y(t)} textAnchor="end" dominantBaseline="middle" {...axisText}>
                  {fmt(t)}
                </text>
              )}
            </g>
          ))}

          {data.labels.map(
            (label, j) =>
              categoryAxis &&
              j % every === 0 && (
                <text key={label} x={xs[j]} y={innerH + 18} textAnchor="middle" {...axisText}>
                  <title>{formatLabel(label)}</title>
                  {truncate(formatLabel(label), 16)}
                </text>
              )
          )}

          {hover && (
            <line
              x1={xs[hover.index]}
              x2={xs[hover.index]}
              y1={0}
              y2={innerH}
              stroke="var(--chart-axis)"
            />
          )}

          {data.series.map((s) => {
            const color = colorOf(s.name);
            const pts = data.labels
              .map((label, j) => ({ label, px: xs[j], v: s.values[label] }))
              .filter((p) => p.v !== undefined);
            const path = pts
              .map((p, k) => `${k === 0 ? "M" : "L"}${p.px},${y(p.v)}`)
              .join(" ");

            // The area runs along the line and closes back on the zero line
            let area = "";
            if (shape === "area" && pts.length > 0) {
              area = `${path} L${pts[pts.length - 1].px},${y(0)} L${pts[0].px},${y(0)} Z`;
            }

            return (
              <g key={s.name}>
                {area && (
                  <path d={area} fill={color} fillOpacity={data.series.length > 1 ? AREA_FILL_MANY : AREA_FILL_ONE} data-mark />
                )}
                {shape !== "circle" && (
                  <path
                    d={path}
                    fill="none"
                    stroke={color}
                    data-mark
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {pts.map((p) =>
                  showMarkers || p.label === hoverLabel ? (
                    <circle
                      key={p.label}
                      cx={p.px}
                      cy={y(p.v)}
                      r={p.label === hoverLabel ? 5 : 4}
                      fill={color}
                      data-mark
                      stroke="var(--chart-surface)"
                      strokeWidth={2}
                    />
                  ) : null
                )}
              </g>
            );
          })}

          {/* hit target: the whole plot */}
          <rect width={innerW} height={innerH} fill="transparent" onMouseMove={onMove} />

          {categoryAxis && (
            <text x={innerW / 2} y={innerH + 44} textAnchor="middle" {...axisTitle}>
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

      {hover && hoverLabel !== null && (
        <ChartTooltip
          x={hover.x}
          y={hover.y}
          width={width}
          title={formatLabel(hoverLabel)}
          rows={data.series
            .filter((s) => s.values[hoverLabel] !== undefined)
            .map((s) => ({
              name: hasColor ? s.name : yLabel,
              value: formatValue(s.values[hoverLabel]),
              color: colorOf(s.name),
            }))}
        />
      )}
    </>
  );
}
