"use client";

// Lines, areas or dots along an axis: dates spaced by time, anything else one slot per label.
// 2px lines, a crosshair and tooltip at the nearest point.

import { useState } from "react";
import { scaleLinear } from "@/lib/charts/scales";
import { lineTicks, linePositions, valueAxisWidth } from "@/lib/charts/valueAxis";
import { truncate } from "@/lib/charts/format";
import { useValueFormat } from "./formats";
import { CHART_HEIGHT, axisText, pointerIn } from "./parts";
import type { BarProps } from "./barProps";
import AxisTitles from "./AxisTitles";
import BarTooltip from "./BarTooltip";
import LineSeries from "./LineSeries";
import ValueGrid from "./ValueGrid";

type Props = Omit<BarProps, "showTotal"> & {
  isTime: boolean; // date buckets: place by time; otherwise evenly by label
  shape: "line" | "area" | "circle"; // area: filled down to zero; circle: dots only
};

const identity = (s: string) => s;
const CHART_NAME = { line: "Line chart", area: "Area chart", circle: "Dot chart" };
const MAX_MARKERS = 36; // past this many points, line markers show only on hover

export default function LineChart(props: Props) {
  const {
    data,
    width,
    xLabel,
    yLabel,
    formatLabel = identity,
    colorOf,
    isTime,
    shape,
    height = CHART_HEIGHT,
    domain,
    valueAxis = true,
    categoryAxis = true,
    axisWidth,
  } = props;
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null);

  const ticks = lineTicks(data, domain);
  const format = useValueFormat();
  const fmt = format.ticks(ticks);

  let left = axisWidth ?? valueAxisWidth(ticks, format);
  if (!valueAxis) left = 8;
  const top = 12;
  let bottom = 52;
  if (!categoryAxis) bottom = 8;
  const innerW = Math.max(width - left - 24, 50);
  const innerH = height - top - bottom;

  const xs = linePositions(data.labels, innerW, isTime);
  const y = scaleLinear([ticks[0], ticks[ticks.length - 1]], [innerH, 0]);

  // ~1 label per 90px, evenly spaced
  const maxLabels = Math.max(2, Math.floor(innerW / 90));
  const every = Math.max(1, Math.ceil(data.labels.length / maxLabels));
  // An area reads as one shape, so its points show only on hover
  let showMarkers = data.labels.length <= MAX_MARKERS;
  if (shape === "circle") showMarkers = true;
  if (shape === "area") showMarkers = false;

  // The nearest label to the pointer, along x only
  function onMove(e: React.MouseEvent<SVGRectElement>) {
    const p = pointerIn(e);
    const px = p.x - left;
    let best = 0;
    for (let i = 1; i < xs.length; i++) {
      if (Math.abs(xs[i] - px) < Math.abs(xs[best] - px)) best = i;
    }
    setHover({ index: best, ...p });
  }

  const hoverLabel = hover ? (data.labels[hover.index] ?? null) : null;
  const hoverX = hover ? xs[hover.index] : 0; // the crosshair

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
          <ValueGrid ticks={ticks} format={fmt} scale={y} length={innerW} showValues={valueAxis} />
          <line x1={0} x2={innerW} y1={y(0)} y2={y(0)} stroke="var(--chart-axis)" />

          {categoryAxis &&
            data.labels.map((label, j) => {
              if (j % every !== 0) return null;
              return (
                <text key={label} x={xs[j]} y={innerH + 18} textAnchor="middle" {...axisText}>
                  <title>{formatLabel(label)}</title>
                  {truncate(formatLabel(label), 16)}
                </text>
              );
            })}

          {hover && <line x1={hoverX} x2={hoverX} y1={0} y2={innerH} stroke="var(--chart-axis)" />}

          {data.series.map((s) => (
            <LineSeries
              key={s.name}
              series={s}
              labels={data.labels}
              xs={xs}
              y={y}
              color={colorOf(s.name)}
              shape={shape}
              manySeries={data.series.length > 1}
              showMarkers={showMarkers}
              hoverLabel={hoverLabel}
            />
          ))}

          {/* hit target: the whole plot */}
          <rect width={innerW} height={innerH} fill="transparent" onMouseMove={onMove} />

          <AxisTitles
            xLabel={categoryAxis ? xLabel : null}
            yLabel={valueAxis ? yLabel : null}
            innerW={innerW}
            innerH={innerH}
            left={left}
            xTitleY={innerH + 44}
          />
        </g>
      </svg>

      {/* Lines never stack, so the tooltip has no total */}
      {hover && hoverLabel !== null && (
        <BarTooltip
          hover={{ label: hoverLabel, x: hover.x, y: hover.y }}
          chart={{ ...props, showTotal: false }}
          measureLabel={yLabel}
        />
      )}
    </>
  );
}
