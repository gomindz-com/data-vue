"use client";

// Horizontal bars (dimension on Rows): xLabel names the measure along the bottom, yLabel the side.

import { useState } from "react";
import { scaleBand, scaleLinear } from "@/lib/charts/scales";
import { barTicks, valueLabelRoom } from "@/lib/charts/bars";
import { textWidth, truncate } from "@/lib/charts/format";
import { useFormats } from "./formats";
import { axisText, axisTitle, pointerIn } from "./parts";
import type { BarProps } from "./barProps";
import AxisSortButton from "./AxisSortButton";
import BarMarks from "./BarMarks";
import BarTooltip from "./BarTooltip";
import ValueGrid from "./ValueGrid";

const BAR_MAX = 24;
const ROW = 32;
const identity = (s: string) => s;

// Panes line their bars up by sharing one label column width and one value label room
type HBarProps = BarProps & { labelWidth?: number; valueRoom?: number };

export default function HBarChart(props: HBarProps) {
  const {
    data,
    width,
    xLabel,
    yLabel,
    formatLabel = identity,
    colorOf,
    shadeOf,
    sortControl,
    domain,
    valueAxis = true,
    categoryAxis = true,
    labelWidth,
    valueRoom,
  } = props;
  const [pointer, setHover] = useState<{ label: string; x: number; y: number } | null>(null);
  // A hover left over from before the data changed points at nothing
  const hover = pointer && data.labels.includes(pointer.label) ? pointer : null;

  const ticks = barTicks(data, domain);
  const formats = useFormats();
  const fmt = formats.value.ticks(ticks);
  const texts = data.labels.map((l) => truncate(formatLabel(l), 22));
  let left = labelWidth ?? Math.min(Math.max(...texts.map((t) => textWidth(t))) + 16, 180);
  if (!categoryAxis) left = 8;
  const right =
    16 + (valueRoom ?? valueLabelRoom(Object.values(data.markLabels ?? {}), formats.label));
  let bottom = 48;
  if (!valueAxis) bottom = 8;
  const innerW = Math.max(width - left - right, 50);
  const innerH = Math.max(data.labels.length * ROW, 96);
  const top = 24; // room for the dimension title
  const height = innerH + top + bottom;

  const x = scaleLinear([ticks[0], ticks[ticks.length - 1]], [0, innerW]);
  const y = scaleBand(data.labels, [0, innerH], 0.25);
  const barH = Math.min(y.bandwidth, BAR_MAX);
  // The whole row, label included, highlighted on hover and used as the hit target
  const slot = (label: string) => ({
    x: -left + 4,
    y: y.position(label) - (y.step - y.bandwidth) / 2,
    width: innerW + left - 4,
    height: y.step,
  });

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
          <ValueGrid
            ticks={ticks}
            format={fmt}
            scale={x}
            length={innerH}
            horizontal
            showValues={valueAxis}
          />

          {hover && <rect {...slot(hover.label)} rx={4} fill="var(--chart-grid)" opacity={0.5} />}

          {data.labels.map((label, i) => (
            <g key={label}>
              <BarMarks
                data={data}
                label={label}
                value={x}
                start={y.position(label) + (y.bandwidth - barH) / 2}
                thickness={barH}
                horizontal
                colorOf={colorOf}
                shadeOf={shadeOf}
              />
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
                {...slot(label)}
                fill="transparent"
                onMouseMove={(e) => setHover({ label, ...pointerIn(e) })}
              />
            </g>
          ))}

          <line x1={x(0)} x2={x(0)} y1={0} y2={innerH} stroke="var(--chart-axis)" />

          {valueAxis && (
            <text x={innerW / 2} y={innerH + 42} textAnchor="middle" {...axisTitle}>
              {xLabel}
            </text>
          )}
          {valueAxis && sortControl && (
            <AxisSortButton
              x={innerW / 2 + textWidth(xLabel) / 2 + 8}
              y={innerH + 29}
              measureLabel={xLabel}
              control={sortControl}
            />
          )}
          {categoryAxis && (
            <text x={-left + 4} y={-10} {...axisTitle}>
              {yLabel}
            </text>
          )}
        </g>
      </svg>

      {hover && <BarTooltip hover={hover} chart={props} measureLabel={xLabel} />}
    </>
  );
}
