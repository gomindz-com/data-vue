// The hover card shown over a chart; flips left near the right edge.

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
