"use client";

// Vertical bars, stacked by color. Bars fill most of their slot (up to 72px).

import { useState } from "react";
import { scaleBand, scaleLinear } from "@/lib/charts/scales";
import { barTicks, verticalBarLayout } from "@/lib/charts/bars";
import { categoryText, tickFormatter } from "@/lib/charts/format";
import { CHART_HEIGHT, axisTitle, pointerIn } from "./parts";
import type { BarProps } from "./barProps";
import AxisSortButton from "./AxisSortButton";
import BarMarks from "./BarMarks";
import BarTooltip from "./BarTooltip";
import CategoryLabel from "./CategoryLabel";
import ValueGrid from "./ValueGrid";

const BAR_MAX = 72;
const identity = (s: string) => s;

export default function BarChart(props: BarProps) {
  const {
    data,
    width,
    xLabel,
    yLabel,
    formatLabel = identity,
    colorOf,
    shadeOf,
    sortControl,
    height = CHART_HEIGHT,
    domain,
    valueAxis = true,
    categoryAxis = true,
    labelLayout,
    axisWidth,
  } = props;
  const [pointer, setHover] = useState<{ label: string; x: number; y: number } | null>(null);
  // A hover left over from before the data changed points at nothing
  const hover = pointer && data.labels.includes(pointer.label) ? pointer : null;

  const ticks = barTicks(data, domain);
  const fmt = tickFormatter(ticks);

  const texts = data.labels.map((l) => categoryText(l, formatLabel));
  const { left, top, bottom, innerW, innerH, labelMode, every } = verticalBarLayout({
    texts,
    tickTexts: ticks.map(fmt),
    width,
    height,
    valueAxis,
    categoryAxis,
    // Room above the tallest bar for its value label, or for the sort button
    roomAbove: !!data.markLabels || (valueAxis && !!sortControl),
    labelLayout,
    axisWidth,
  });

  const x = scaleBand(data.labels, [0, innerW], 0.35);
  const barW = Math.min(x.bandwidth, BAR_MAX);
  const y = scaleLinear([ticks[0], ticks[ticks.length - 1]], [innerH, 0]);
  // The whole column, highlighted on hover and used as the hit target
  const slot = (label: string) => ({
    x: x.position(label) - (x.step - x.bandwidth) / 2,
    width: x.step,
    height: innerH,
  });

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
          <ValueGrid
            ticks={ticks}
            format={fmt}
            scale={y}
            length={innerW}
            horizontal={false}
            showValues={valueAxis}
          />

          {hover && <rect {...slot(hover.label)} rx={4} fill="var(--chart-grid)" opacity={0.5} />}

          {data.labels.map((label, i) => (
            <g key={label}>
              <BarMarks
                data={data}
                label={label}
                value={y}
                start={x.position(label) + (x.bandwidth - barW) / 2}
                thickness={barW}
                horizontal={false}
                colorOf={colorOf}
                shadeOf={shadeOf}
              />
              {categoryAxis && i % every === 0 && (
                <CategoryLabel
                  x={x.position(label) + x.bandwidth / 2}
                  y={innerH}
                  text={texts[i]}
                  fullText={formatLabel(label)}
                  mode={labelMode}
                />
              )}
              <rect
                {...slot(label)}
                fill="transparent"
                onMouseMove={(e) => setHover({ label, ...pointerIn(e) })}
              />
            </g>
          ))}

          <line x1={0} x2={innerW} y1={y(0)} y2={y(0)} stroke="var(--chart-axis)" />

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
          {valueAxis && sortControl && (
            <AxisSortButton
              x={-left + 3}
              y={-top + 4}
              measureLabel={yLabel}
              control={sortControl}
            />
          )}
        </g>
      </svg>

      {hover && <BarTooltip hover={hover} chart={props} measureLabel={yLabel} />}
    </>
  );
}
