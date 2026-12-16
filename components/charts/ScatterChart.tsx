"use client";

// Two measures against each other: one dot per Color and Detail combination, or per row with
// Aggregate Measures off. A measure on Size sizes the dots.

import { useState } from "react";
import { niceTicks, scaleLinear } from "@/lib/charts/scales";
import { textWidth } from "@/lib/charts/format";
import { useFormats } from "./formats";
import type { SizeScale } from "@/lib/charts/sizes";
import type { ScatterPlan } from "@/lib/charts/pickChart";
import type { XY } from "@/lib/query/types";
import { CHART_HEIGHT, pointerIn } from "./parts";
import AxisTitles from "./AxisTitles";
import ScatterDots from "./ScatterDots";
import ScatterTooltip, { measureName } from "./ScatterTooltip";
import ValueGrid from "./ValueGrid";

const HIT_RADIUS = 16;

type Props = {
  plan: ScatterPlan;
  points: XY[];
  width: number;
  colorOf: (group: string) => string;
  size: SizeScale | null; // a measure on Size
  height?: number; // drawing height; dashboard tiles pass theirs
};

export default function ScatterChart({
  plan,
  points,
  width,
  colorOf,
  size,
  height = CHART_HEIGHT,
}: Props) {
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null);
  const xLabel = measureName(plan, plan.x, plan.xAgg);
  const yLabel = measureName(plan, plan.y, plan.yAgg);

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const xTicks = niceTicks(Math.min(0, ...xs), Math.max(0, ...xs));
  const yTicks = niceTicks(Math.min(0, ...ys), Math.max(0, ...ys));
  const { formats } = useFormats();
  const fx = formats.measure(plan.x.name, plan.aggregate ? plan.xAgg : null).ticks(xTicks);
  const fy = formats.measure(plan.y.name, plan.aggregate ? plan.yAgg : null).ticks(yTicks);

  const left = Math.max(...yTicks.map((t) => textWidth(fy(t)))) + 34;
  const top = 16; // room for the biggest dot at the top edge
  const bottom = 52;
  const innerW = Math.max(width - left - 24, 50);
  const innerH = height - top - bottom;

  const sx = scaleLinear([xTicks[0], xTicks[xTicks.length - 1]], [0, innerW]);
  const sy = scaleLinear([yTicks[0], yTicks[yTicks.length - 1]], [innerH, 0]);
  const domain = `${xTicks[0]},${xTicks[xTicks.length - 1]},${yTicks[0]},${yTicks[yTicks.length - 1]}`;
  let sizeDomain = "";
  if (size) sizeDomain = `${size.min},${size.max}`;

  // The nearest dot within reach of the pointer (or within a big dot's own radius)
  function onMove(e: React.MouseEvent<SVGRectElement>) {
    const p = pointerIn(e);
    let best = -1;
    let bestD = Infinity;
    points.forEach((point, i) => {
      let reach = HIT_RADIUS;
      if (size && point.size !== undefined) reach = Math.max(HIT_RADIUS, size.radiusOf(point.size));
      const d = Math.hypot(sx(point.x) - (p.x - left), sy(point.y) - (p.y - top));
      if (d <= reach && d < bestD) {
        bestD = d;
        best = i;
      }
    });
    setHover(best >= 0 ? { i: best, ...p } : null);
  }

  const hp = hover ? points[hover.i] : undefined;
  let hoverRadius = 6;
  if (hp && size && hp.size !== undefined) hoverRadius = size.radiusOf(hp.size) + 2;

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
          <ValueGrid
            ticks={yTicks}
            format={fy}
            scale={sy}
            length={innerW}
            horizontal={false}
            showValues
          />
          <ValueGrid ticks={xTicks} format={fx} scale={sx} length={innerH} horizontal showValues />
          {/* Both axes start at 0 or below, so the zero lines are always in view */}
          <line x1={0} x2={innerW} y1={sy(0)} y2={sy(0)} stroke="var(--chart-axis)" />
          <line x1={sx(0)} x2={sx(0)} y1={0} y2={innerH} stroke="var(--chart-axis)" />

          <ScatterDots
            points={points}
            domain={domain}
            sizeDomain={sizeDomain}
            innerW={innerW}
            innerH={innerH}
            colorOf={colorOf}
          />

          {hp && (
            <circle
              cx={sx(hp.x)}
              cy={sy(hp.y)}
              r={hoverRadius}
              fill={colorOf(hp.group ?? "")}
              stroke="var(--chart-surface)"
              strokeWidth={2}
            />
          )}

          <rect width={innerW} height={innerH} fill="transparent" onMouseMove={onMove} />

          <AxisTitles
            xLabel={xLabel}
            yLabel={yLabel}
            innerW={innerW}
            innerH={innerH}
            left={left}
            xTitleY={innerH + 44}
          />
        </g>
      </svg>

      {hover && hp && (
        <ScatterTooltip plan={plan} point={hp} at={hover} width={width} colorOf={colorOf} />
      )}
    </>
  );
}
