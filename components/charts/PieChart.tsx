"use client";

// A donut: one slice per category, largest first from 12 o'clock, the total in the middle.
// Slice colors are ranked on the full data, so a filter never repaints the slices that remain.

import { useMemo, useState } from "react";
import { useWorkspace } from "@/store/useWorkspace";
import type { SeriesPlan } from "@/lib/charts/pickChart";
import type { Grouped } from "@/lib/data/aggregate";
import { aggregateSeries } from "@/lib/data/aggregate";
import { colorScale } from "@/lib/charts/palette";
import { donutSlices, sharesOf } from "@/lib/charts/shares";
import { formatCard, formatShare, formatValue } from "@/lib/charts/format";
import { ChartTooltip, pointerIn } from "./parts";

const LEGEND_WIDTH = 200;

export default function PieChart({
  plan,
  data,
  width,
  height,
  measureLabel,
}: {
  plan: SeriesPlan;
  data: Grouped;
  width: number;
  height: number;
  measureLabel: string; // e.g. SUM(Sales)
}) {
  const dataset = useWorkspace((s) => s.dataset);
  const [hover, setHover] = useState<{
    name: string;
    x: number;
    y: number;
  } | null>(null);

  // Rank categories by their value on all rows: the 7 largest keep a color, the rest fold into Other
  const { dimension, measure, agg } = plan;
  const scale = useMemo(() => {
    if (!dataset) return colorScale([]);
    const full = aggregateSeries(dataset.rows, { dimension, measure, agg });
    const totals = full.series[0]?.values ?? {};
    const ranked = Object.keys(totals).sort((a, b) => totals[b] - totals[a]);
    return colorScale(ranked);
  }, [dataset, dimension, measure, agg]);

  const { shares, total, dropped } = sharesOf(data, scale.fold);
  if (shares.length === 0) {
    return (
      <p className="py-16 text-center text-sm text-muted-foreground">
        No values above zero to share out.
      </p>
    );
  }
  const wide = width >= LEGEND_WIDTH * 2;
  const size = Math.max(Math.min(height, wide ? width - LEGEND_WIDTH : width), 120);
  const slices = donutSlices(shares, total, size);
  const hovered = shares.find((s) => s.name === hover?.name);

  return (
    <div className="relative flex flex-wrap items-start gap-x-6 gap-y-3">
      <svg
        width={size}
        height={size}
        role="img"
        aria-label={`Pie chart of ${measureLabel} by ${dimension.name}`}
        onMouseLeave={() => setHover(null)}
      >
        {slices.map((s) => (
          <path
            key={s.name}
            d={s.path}
            fill={scale.colorOf(s.name)}
            stroke="var(--chart-surface)"
            strokeWidth={2}
            data-mark
            onMouseMove={(e) => setHover({ name: s.name, ...pointerIn(e) })}
          />
        ))}
        <text
          x={size / 2}
          y={size / 2 - 4}
          textAnchor="middle"
          fontSize={Math.max(size / 9, 16)}
          fontWeight={300}
          fill="var(--chart-ink)"
        >
          {formatCard(total)}
        </text>
        <text
          x={size / 2}
          y={size / 2 + 16}
          textAnchor="middle"
          fontSize={11}
          fill="var(--chart-ink-2)"
        >
          {measureLabel}
        </text>
      </svg>

      <ul
        aria-label={dimension.name}
        className="min-w-0 space-y-1 overflow-auto text-xs"
        style={{ maxHeight: size, width: wide ? LEGEND_WIDTH - 24 : "100%" }}
      >
        {shares.map((s) => (
          <li key={s.name} className="flex items-center gap-2">
            <span
              className="size-2.5 shrink-0 rounded-sm"
              style={{ background: scale.colorOf(s.name) }}
            />
            <span className="truncate">{s.name}</span>
            <span className="ml-auto pl-2 text-muted-foreground tabular-nums">
              {formatShare(s.value / total)}
            </span>
          </li>
        ))}
        {dropped > 0 && (
          <li className="pt-1 text-muted-foreground">{dropped} at or below zero left out</li>
        )}
      </ul>

      {hover && hovered && (
        <ChartTooltip
          x={hover.x}
          y={hover.y}
          width={width}
          title={hovered.name}
          rows={[
            {
              name: measureLabel,
              value: formatValue(hovered.value),
              color: scale.colorOf(hovered.name),
            },
            { name: "Share", value: formatShare(hovered.value / total) },
          ]}
        />
      )}
    </div>
  );
}
