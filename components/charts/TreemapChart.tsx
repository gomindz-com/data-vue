"use client";

// A treemap: one rectangle per category, its area by the measure, in one hue.
// Names and values sit inside rectangles big enough to hold them; the rest show on hover.

import { useState } from "react";
import { OTHER } from "@/lib/charts/palette";
import { sharesOf } from "@/lib/charts/shares";
import { squarify } from "@/lib/charts/treemap";
import { formatShare, truncate } from "@/lib/charts/format";
import type { Grouped } from "@/lib/query/types";
import { pointerIn } from "./parts";
import { ChartTooltip } from "./ChartTooltip";
import { useFormats } from "./formats";

const MAX_RECTS = 100; // past this many, the smallest fold into "Other"
const GAP = 2; // px of surface between rectangles

export default function TreemapChart({
  data,
  colorOf,
  width,
  height,
  measureLabel,
  dimLabel,
}: {
  data: Grouped;
  colorOf: (series: string) => string;
  width: number;
  height: number;
  measureLabel: string; // e.g. SUM(Sales)
  dimLabel: string;
}) {
  const format = useFormats().value;
  const [hover, setHover] = useState<{
    name: string;
    x: number;
    y: number;
  } | null>(null);

  const values = data.series[0]?.values ?? {};
  const largest = new Set(
    [...data.labels].sort((a, b) => (values[b] ?? 0) - (values[a] ?? 0)).slice(0, MAX_RECTS),
  );
  const { shares, total, dropped } = sharesOf(data, (name) => (largest.has(name) ? name : OTHER));
  const noteHeight = dropped > 0 ? 20 : 0;
  const rects = squarify(shares, width, height - noteHeight);
  const color = colorOf(data.series[0]?.name ?? "");
  const hovered = shares.find((s) => s.name === hover?.name);

  return (
    <>
      <svg
        width={width}
        height={height - noteHeight}
        role="img"
        aria-label={`Treemap of ${measureLabel} by ${dimLabel}`}
        onMouseLeave={() => setHover(null)}
      >
        {rects.map((r) => {
          const w = r.w - GAP;
          const h = r.h - GAP;
          const maxChars = Math.floor((w - 12) / 7);
          return (
            <g key={r.name} onMouseMove={(e) => setHover({ name: r.name, ...pointerIn(e) })}>
              <rect
                x={r.x}
                y={r.y}
                width={Math.max(w, 0)}
                height={Math.max(h, 0)}
                rx={2}
                fill={color}
                data-mark
              />
              {w > 44 && h > 22 && (
                <text
                  x={r.x + 6}
                  y={r.y + 16}
                  fontSize={12}
                  fontWeight={500}
                  fill="#fff"
                  pointerEvents="none"
                >
                  {truncate(r.name, maxChars)}
                </text>
              )}
              {w > 44 && h > 40 && (
                <text
                  x={r.x + 6}
                  y={r.y + 32}
                  fontSize={12}
                  fill="#fff"
                  fillOpacity={0.85}
                  pointerEvents="none"
                >
                  {format.compact(r.value)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {dropped > 0 && (
        <p className="text-xs text-muted-foreground">{dropped} at or below zero left out</p>
      )}

      {hover && hovered && (
        <ChartTooltip
          x={hover.x}
          y={hover.y}
          width={width}
          title={hovered.name}
          rows={[
            { name: measureLabel, value: format.full(hovered.value), color },
            { name: "Share", value: formatShare(hovered.value / total) },
          ]}
        />
      )}
    </>
  );
}
