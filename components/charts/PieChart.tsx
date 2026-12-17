"use client";

// A donut: one slice per category, largest first from 12 o'clock, the total in the middle.
// Slice colors are ranked on the full data, so a filter never repaints the slices that remain.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWorkspace } from "@/store/useWorkspace";
import { useModel } from "@/lib/query/useModel";
import type { SeriesPlan } from "@/lib/charts/pickChart";
import type { Grouped } from "@/lib/query/types";
import { colorScale } from "@/lib/charts/palette";
import { pieRankingOptions } from "@/lib/query/queries";
import { donutSlices, sharesOf } from "@/lib/charts/shares";
import { formatShare } from "@/lib/charts/format";
import { pointerIn } from "./parts";
import { ChartTooltip } from "./ChartTooltip";
import { useFormats } from "./formats";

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
  const format = useFormats().value;
  const dataset = useWorkspace((s) => s.dataset);
  const model = useModel();
  const [hover, setHover] = useState<{
    name: string;
    x: number;
    y: number;
  } | null>(null);

  // Categories ranked by value on all rows: the 7 largest keep a color, the rest fold into Other.
  // The chart query fetched this already, so it's there on first paint.
  const ranking = useQuery(pieRankingOptions(dataset?.version ?? 0, plan, dataset?.fields ?? [], model));
  const scale = colorScale(ranking.data ?? []);
  const { dimension } = plan;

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
          {format.compact(total)}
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
              value: format.full(hovered.value),
              color: scale.colorOf(hovered.name),
            },
            { name: "Share", value: formatShare(hovered.value / total) },
          ]}
        />
      )}
    </div>
  );
}
