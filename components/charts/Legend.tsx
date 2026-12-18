// Legend for two or more series. Text stays in text colors; the swatch carries identity.
// Clicking an item highlights its marks (Tableau's legend highlight).

import { cn } from "@/lib/utils";
import type { LegendHighlight } from "./useLegendHighlight";

export default function Legend({
  title,
  names,
  colorOf,
  highlight,
}: {
  title: string;
  names: string[];
  colorOf: (name: string) => string;
  highlight?: LegendHighlight;
}) {
  return (
    <div className="space-y-1.5 text-sm">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <ul className="flex max-h-24 flex-wrap gap-x-4 gap-y-1.5 overflow-y-auto">
        {names.map((n) => (
          <li key={n}>
            <button
              type="button"
              aria-pressed={highlight?.active === n}
              disabled={!highlight}
              onClick={() => highlight?.toggle(n)}
              className={cn(
                "flex items-center gap-1.5 rounded-sm outline-none enabled:hover:underline focus-visible:ring-2 focus-visible:ring-ring/50",
                highlight?.active && highlight.active !== n && "text-muted-foreground",
              )}
            >
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: colorOf(n) }} />
              <span className="max-w-40 truncate">{n}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
