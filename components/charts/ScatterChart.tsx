"use client";

// One dot per row. Dots carry a 2px surface ring so overlaps stay readable.

import { memo, useState } from "react";
import { niceTicks, scaleLinear } from "@/lib/charts/scales";
import { formatValue, textWidth, tickFormatter } from "@/lib/charts/format";
import {
  CHART_HEIGHT,
  ChartTooltip,
  axisText,
  axisTitle,
  pointerIn,
} from "./parts";

export type XY = { x: number; y: number; group?: string };

type Props = {
  points: XY[];
  width: number;
  xLabel: string;
  yLabel: string;
  colorOf: (group: string) => string;
  height?: number; // drawing height; dashboard tiles pass theirs
};

const HIT_RADIUS = 16;

// Takes plain numbers, not scale functions: memo compares props by identity, and
// rebuilt scales would redraw every dot on each hover move
const Dots = memo(function Dots({
  points,
  domain,
  innerW,
  innerH,
  colorOf,
}: {
  points: XY[];
  domain: string; // "x0,x1,y0,y1" so it compares by value
  innerW: number;
  innerH: number;
  colorOf: (group: string) => string;
}) {
  const [x0, x1, y0, y1] = domain.split(",").map(Number);
  const sx = scaleLinear([x0, x1], [0, innerW]);
  const sy = scaleLinear([y0, y1], [innerH, 0]);
  return (
    <g>
      {points.map((p, i) => (
        <circle
          key={i}
          cx={sx(p.x)}
          cy={sy(p.y)}
          r={4}
          fill={colorOf(p.group ?? "")}
          data-mark
          stroke="var(--chart-surface)"
          strokeWidth={1.5}
        />
      ))}
    </g>
  );
});

export default function ScatterChart({
  points,
  width,
  xLabel,
  yLabel,
  colorOf,
  height = CHART_HEIGHT,
}: Props) {
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null);

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const xTicks = niceTicks(Math.min(0, ...xs), Math.max(0, ...xs));
  const yTicks = niceTicks(Math.min(0, ...ys), Math.max(0, ...ys));
  const fx = tickFormatter(xTicks);
  const fy = tickFormatter(yTicks);

  const left = Math.max(...yTicks.map((t) => textWidth(fy(t)))) + 34;
  const right = 24;
  const top = 12;
  const bottom = 52;
  const innerW = Math.max(width - left - right, 50);
  const innerH = height - top - bottom;

  const sx = scaleLinear([xTicks[0], xTicks[xTicks.length - 1]], [0, innerW]);
  const sy = scaleLinear([yTicks[0], yTicks[yTicks.length - 1]], [innerH, 0]);

  function onMove(e: React.MouseEvent<SVGRectElement>) {
    const p = pointerIn(e);
    const px = p.x - left;
    const py = p.y - top;
    let best = -1;
    let bestD = HIT_RADIUS * HIT_RADIUS;
    for (let i = 0; i < points.length; i++) {
      const dx = sx(points[i].x) - px;
      const dy = sy(points[i].y) - py;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    setHover(best >= 0 ? { i: best, ...p } : null);
  }

  const hp = hover ? points[hover.i] : null;

  return (
    <>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Scatter plot of ${yLabel} against ${xLabel}`}
        onMouseLeave={() => setHover(null)}
      >
        <g transform={`translate(${left},${top})`}>
          {yTicks.map((t) => (
            <g key={`y${t}`}>
              <line
                x1={0}
                x2={innerW}
                y1={sy(t)}
                y2={sy(t)}
                stroke={t === 0 ? "var(--chart-axis)" : "var(--chart-grid)"}
              />
              <text x={-8} y={sy(t)} textAnchor="end" dominantBaseline="middle" {...axisText}>
                {fy(t)}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <g key={`x${t}`}>
              {t === 0 && (
                <line x1={sx(0)} x2={sx(0)} y1={0} y2={innerH} stroke="var(--chart-axis)" />
              )}
              <text x={sx(t)} y={innerH + 18} textAnchor="middle" {...axisText}>
                {fx(t)}
              </text>
            </g>
          ))}

          <Dots
            points={points}
            domain={`${xTicks[0]},${xTicks[xTicks.length - 1]},${yTicks[0]},${yTicks[yTicks.length - 1]}`}
            innerW={innerW}
            innerH={innerH}
            colorOf={colorOf}
          />

          {hp && (
            <circle
              cx={sx(hp.x)}
              cy={sy(hp.y)}
              r={6}
              fill={colorOf(hp.group ?? "")}
              stroke="var(--chart-surface)"
              strokeWidth={2}
            />
          )}

          <rect width={innerW} height={innerH} fill="transparent" onMouseMove={onMove} />

          <text x={innerW / 2} y={innerH + 44} textAnchor="middle" {...axisTitle}>
            {xLabel}
          </text>
          <text
            transform={`translate(${-left + 12},${innerH / 2}) rotate(-90)`}
            textAnchor="middle"
            {...axisTitle}
          >
            {yLabel}
          </text>
        </g>
      </svg>

      {hover && hp && (
        <ChartTooltip
          x={hover.x}
          y={hover.y}
          width={width}
          title={hp.group ?? "Row"}
          rows={[
            { name: xLabel, value: formatValue(hp.x), color: colorOf(hp.group ?? "") },
            { name: yLabel, value: formatValue(hp.y) },
          ]}
        />
      )}
    </>
  );
}
