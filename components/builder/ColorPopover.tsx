"use client";

// The Color button on the Marks card: pick one mark color (when Color is empty) and opacity.

import { IconCheck } from "@tabler/icons-react";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { cn } from "@/lib/utils";

// Theme tokens, so a picked color steps correctly in dark mode too
const SWATCHES = [
  "var(--series-1)",
  "var(--series-2)",
  "var(--series-3)",
  "var(--series-4)",
  "var(--series-5)",
  "var(--series-6)",
  "var(--series-7)",
  "var(--series-8)",
  "var(--chart-ink)",
  "var(--chart-ink-2)",
  "var(--chart-other)",
  "var(--chart-axis)",
];
const DEFAULT_COLOR = SWATCHES[0];

// Four colored dots in the chart palette: the Color encoding's icon
export function ColorDotsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4 shrink-0", className)} aria-hidden>
      <circle cx="4.5" cy="4.5" r="3" fill="var(--series-8)" />
      <circle cx="11.5" cy="4.5" r="3" fill="var(--series-1)" />
      <circle cx="4.5" cy="11.5" r="3" fill="var(--series-6)" />
      <circle cx="11.5" cy="11.5" r="3" fill="var(--series-4)" />
    </svg>
  );
}

export default function ColorPopover({ active }: { active: boolean }) {
  const colorField = useWorkspace((s) => selectSpec(s).color?.field ?? null);
  const markColor = useWorkspace((s) => selectSpec(s).markColor);
  const opacity = useWorkspace((s) => selectSpec(s).opacity);
  const setMarkStyle = useWorkspace((s) => s.setMarkStyle);
  const current = markColor ?? DEFAULT_COLOR;

  return (
    <Popover>
      <PopoverTrigger
        aria-label="Color"
        className={cn(
          "flex h-12 flex-col items-center justify-center gap-1 rounded-lg border bg-background text-[11px] transition-colors outline-none",
          "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 aria-expanded:bg-muted",
          active && "border-brand/50 bg-brand/10 text-foreground",
        )}
      >
        <ColorDotsIcon />
        Color
      </PopoverTrigger>
      <PopoverContent side="right" align="start" className="w-60 space-y-4">
        <section className="space-y-2">
          <PopoverTitle>Color</PopoverTitle>
          {colorField ? (
            <p className="text-xs text-muted-foreground">
              Colors come from <span className="font-medium text-foreground">{colorField}</span>.
              Editing each value&apos;s color is coming soon.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-6 gap-1.5">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Use color ${SWATCHES.indexOf(c) + 1}`}
                    aria-pressed={c === current}
                    onClick={() => setMarkStyle({ markColor: c === DEFAULT_COLOR ? null : c })}
                    className="grid aspect-square place-items-center border border-black/10 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    style={{ background: c }}
                  >
                    {c === current && <IconCheck className="size-3.5 text-white drop-shadow" />}
                  </button>
                ))}
              </div>
              {markColor && (
                <button
                  type="button"
                  onClick={() => setMarkStyle({ markColor: null })}
                  className="text-xs text-brand hover:underline"
                >
                  Reset to default
                </button>
              )}
            </>
          )}
        </section>

        <section className="space-y-2 border-t pt-3">
          <p className="text-sm font-medium">Opacity</p>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={100}
              value={opacity}
              aria-label="Opacity"
              onChange={(e) => setMarkStyle({ opacity: Number(e.target.value) }, "opacity")}
              className="flex-1 accent-brand"
            />
            <span className="w-11 border px-1.5 py-0.5 text-right text-xs tabular-nums">
              {opacity}%
            </span>
          </div>
        </section>
      </PopoverContent>
    </Popover>
  );
}
