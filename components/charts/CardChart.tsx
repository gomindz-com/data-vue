"use client";

// A KPI card: one big number with its measure as the caption. The number scales with the
// card's width (container units), so a narrow dashboard tile still fits it on one line.

import { cn } from "@/lib/utils";
import { useFormats } from "./formats";

export default function CardChart({
  value,
  caption,
  opacity,
  color,
  fill,
}: {
  value: number;
  caption: string; // e.g. SUM(Sales)
  opacity: number; // Marks card opacity, 0 to 100
  color: string | null; // Marks card color; text ink when not set
  fill: boolean; // fill a dashboard tile instead of sitting in the sheet view
}) {
  const format = useFormats().value;
  return (
    <div
      className={cn("@container grid place-items-center", fill ? "h-full" : "py-20")}
      style={{ "--mark-opacity": opacity / 100 } as React.CSSProperties}
    >
      <figure className="w-full text-center" title={`${caption}: ${format.full(value)}`}>
        <figcaption className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {caption}
        </figcaption>
        <p
          data-mark
          className="mt-1 text-[clamp(1.75rem,16cqw,4.5rem)] leading-none font-light tabular-nums"
          style={{ color: color ?? "var(--chart-ink)" }}
        >
          {format.compact(value)}
        </p>
      </figure>
    </div>
  );
}
