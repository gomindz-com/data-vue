"use client";

// A heatmap (highlight table): the dimension along one side, the Color dimension along the
// other, each cell shaded on one blue by the measure with its value printed when it fits.

import { useState } from "react";
import { useTheme } from "next-themes";
import type { Grouped } from "@/lib/data/aggregate";
import { formatCard, formatValue, textWidth, truncate } from "@/lib/charts/format";
import { ChartTooltip, axisText, pointerIn } from "./parts";
import HeatmapRamp, { RAMP_HEIGHT } from "./HeatmapRamp";

const MIN_CELL_WIDTH = 28; // px; narrower and the grid scrolls sideways instead
const MAX_CELL_HEIGHT = 56;
const GAP = 2;

// Mix between the light and dark ends of the ramp; both ends are theme tokens
const cellFill = (t: number) =>
  `color-mix(in oklab, var(--seq-high) ${Math.round(t * 100)}%, var(--seq-low))`;

type Hover = { col: string; row: string; x: number; y: number };

export default function HeatmapChart({
  data,
  horizontal,
  formatLabel,
  width,
  height,
  measureLabel,
}: {
  data: Grouped;
  horizontal: boolean; // dimension on Rows: its values run down the side
  formatLabel?: (label: string) => string;
  width: number;
  height: number;
  measureLabel: string; // e.g. SUM(Sales)
}) {
  const [hover, setHover] = useState<Hover | null>(null);
  // Where the text flips to the dark end's ink: the ramp runs dark-to-light in dark mode
  const { resolvedTheme } = useTheme();
  const inkFlip = resolvedTheme === "dark" ? 0.35 : 0.65;
  const labelText = (label: string) => (formatLabel ? formatLabel(label) : label);
  const seriesNames = data.series.map((s) => s.name);
  // Columns and rows of the grid, and the value where they cross
  let columns = data.labels;
  let rows = seriesNames;
  if (horizontal) {
    columns = seriesNames;
    rows = data.labels;
  }
  function valueAt(col: string, row: string): number | undefined {
    if (horizontal) return data.series.find((s) => s.name === col)?.values[row];
    return data.series.find((s) => s.name === row)?.values[col];
  }

  const all = data.series.flatMap((s) => Object.values(s.values));
  const min = Math.min(...all);
  const max = Math.max(...all);
  const shade = (v: number) => (max === min ? 1 : (v - min) / (max - min));
  const rowLabelText = horizontal ? labelText : (s: string) => s;
  const colLabelText = horizontal ? (s: string) => s : labelText;
  const left = Math.min(Math.max(...rows.map((r) => textWidth(rowLabelText(r)))) + 16, 180);
  const top = RAMP_HEIGHT + 36;
  const cellW = Math.max((width - left) / columns.length, MIN_CELL_WIDTH);
  const cellH = Math.min((height - top - 8) / rows.length, MAX_CELL_HEIGHT);
  const gridW = left + cellW * columns.length;
  const every = Math.max(1, Math.ceil(70 / cellW)); // one column label per ~70px
  const hoverValue = hover ? valueAt(hover.col, hover.row) : undefined;

  return (
    <div className="relative overflow-x-auto" onMouseLeave={() => setHover(null)}>
      <svg
        width={gridW}
        height={top + cellH * rows.length + 4}
        role="img"
        aria-label={`Heatmap of ${measureLabel}`}
      >
        <HeatmapRamp x={left} label={measureLabel} min={min} max={max} />

        {columns.map(
          (col, c) =>
            c % every === 0 && (
              <text key={col} x={left + c * cellW + 4} y={top - 6} {...axisText}>
                <title>{colLabelText(col)}</title>
                {truncate(colLabelText(col), Math.max(Math.floor((cellW * every) / 7), 3))}
              </text>
            )
        )}

        {rows.map((row, r) => (
          <g key={row} transform={`translate(0,${top + r * cellH})`}>
            <text
              x={left - 8}
              y={cellH / 2}
              textAnchor="end"
              dominantBaseline="middle"
              {...axisText}
            >
              <title>{rowLabelText(row)}</title>
              {truncate(rowLabelText(row), 24)}
            </text>
            {columns.map((col, c) => {
              const value = valueAt(col, row);
              if (value === undefined) return null;
              const t = shade(value);
              const x = left + c * cellW;
              return (
                <g key={col} onMouseMove={(e) => setHover({ col, row, ...pointerIn(e) })}>
                  <rect
                    x={x}
                    y={0}
                    width={cellW - GAP}
                    height={cellH - GAP}
                    rx={2}
                    fill={cellFill(t)}
                    data-mark
                  />
                  {cellW >= 44 && cellH >= 20 && (
                    <text
                      x={x + (cellW - GAP) / 2}
                      y={(cellH - GAP) / 2}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={11}
                      fill={t > inkFlip ? "var(--seq-ink-high)" : "var(--seq-ink-low)"}
                      pointerEvents="none"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {formatCard(value)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        ))}
      </svg>

      {hover && hoverValue !== undefined && (
        <ChartTooltip
          x={hover.x}
          y={hover.y}
          width={width}
          title={`${colLabelText(hover.col)} · ${rowLabelText(hover.row)}`}
          rows={[{ name: measureLabel, value: formatValue(hoverValue) }]}
        />
      )}
    </div>
  );
}
