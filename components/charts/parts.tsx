"use client";

// Shared chart pieces: a frame that measures its width, the hover tooltip, and mark shapes.

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { SortDirection } from "@/lib/spec";
import { RESIZE_END_EVENT } from "@/components/app/ResizeHandle";

export const CHART_HEIGHT = 380;
const MIN_FILL_HEIGHT = 160; // below this, axes and labels collide
export const AXIS_FONT = 12;

// Measures its own width so charts draw at real pixel size (text stays 12px)
export function ChartFrame({
  children,
  className,
  opacity = 100,
  fill = false,
}: {
  children: (width: number, height: number) => React.ReactNode;
  className?: string;
  opacity?: number; // Marks card opacity, 0 to 100; applies to [data-mark] elements
  fill?: boolean; // take the parent's height (dashboard tile) instead of the fixed chart height
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(CHART_HEIGHT);

  // While a pane is being dragged, keep the current drawing and redraw once on release
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const box = el.getBoundingClientRect();
      setWidth(Math.floor(box.width));
      if (fill) setHeight(Math.max(Math.floor(box.height), MIN_FILL_HEIGHT));
    };
    const ro = new ResizeObserver(() => {
      if (!document.body.dataset.resizing) measure();
    });
    ro.observe(el);
    window.addEventListener(RESIZE_END_EVENT, measure);
    return () => {
      ro.disconnect();
      window.removeEventListener(RESIZE_END_EVENT, measure);
    };
  }, [fill]);

  return (
    <div
      ref={ref}
      data-chart-frame
      className={cn("relative w-full", fill && "h-full overflow-auto", className)}
      style={{ "--mark-opacity": opacity / 100 } as React.CSSProperties}
    >
      {width > 0 && children(width, height)}
    </div>
  );
}

export type TooltipRow = { name: string; value: string; color?: string };

export function ChartTooltip({
  x,
  y,
  width,
  title,
  rows,
}: {
  x: number;
  y: number;
  width: number; // frame width, to flip the tooltip near the right edge
  title: string;
  rows: TooltipRow[];
}) {
  const flip = x > width - 220;
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-10 min-w-40 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
      style={{
        left: x,
        top: y,
        transform: `translate(${flip ? "calc(-100% - 12px)" : "12px"}, 12px)`,
      }}
    >
      <p className="mb-1.5 font-medium">{title}</p>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center gap-2">
            {r.color && (
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: r.color }} />
            )}
            <span className="text-muted-foreground">{r.name}</span>
            <span className="ml-auto pl-3 font-medium tabular-nums">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Pointer position relative to the frame (the svg's parent)
export function pointerIn(e: React.MouseEvent<SVGElement>) {
  const svg = e.currentTarget.ownerSVGElement ?? (e.currentTarget as SVGSVGElement);
  const r = svg.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

// A bar with a 4px rounded data end and a square baseline end.
// end: which side is the data end ("top" | "bottom" | "right" | "left" | "none")
export function barPath(
  x: number,
  y: number,
  w: number,
  h: number,
  end: "top" | "bottom" | "right" | "left" | "none"
): string {
  if (w <= 0 || h <= 0) return "";
  const r = end === "none" ? 0 : Math.min(4, end === "top" || end === "bottom" ? h : w, w / 2, h / 2);
  const [tl, tr, br, bl] =
    end === "top" ? [r, r, 0, 0]
    : end === "bottom" ? [0, 0, r, r]
    : end === "right" ? [0, r, r, 0]
    : end === "left" ? [r, 0, 0, r]
    : [0, 0, 0, 0];
  return [
    `M${x + tl},${y}`,
    `H${x + w - tr}`,
    tr ? `Q${x + w},${y} ${x + w},${y + tr}` : "",
    `V${y + h - br}`,
    br ? `Q${x + w},${y + h} ${x + w - br},${y + h}` : "",
    `H${x + bl}`,
    bl ? `Q${x},${y + h} ${x},${y + h - bl}` : "",
    `V${y + tl}`,
    tl ? `Q${x},${y} ${x + tl},${y}` : "",
    "Z",
  ].join(" ");
}

export const axisText = {
  fontSize: AXIS_FONT,
  fill: "var(--chart-ink-2)",
  style: { fontVariantNumeric: "tabular-nums" as const },
};

export const axisTitle = {
  fontSize: AXIS_FONT,
  fontWeight: 500,
  fill: "var(--chart-ink-2)",
};

// What every chart inside a pane shares, passed down from GroupedChart
export type PaneChartProps = {
  formatLabel?: (label: string) => string;
  colorOf: (series: string) => string;
  hasColor: boolean;
  showTotal: boolean;
  shadeOf?: (value: number) => string; // a measure on Color
};

// The quick sort button on a bar chart's value axis: off, then largest first, then smallest
export type SortControl = { direction: SortDirection | undefined; onToggle: () => void };
