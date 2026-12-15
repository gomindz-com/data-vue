// The frame around a chart: title, one-line description, legend and tile actions.

import { cn } from "@/lib/utils";
import type { ChartPlan } from "@/lib/charts/pickChart";
import type { DateGrain, Filter } from "@/lib/spec";

const AGG_WORD = { sum: "Sum", avg: "Average", count: "Count" } as const;
const GRAIN_WORD: Record<DateGrain, string> = { year: "year", month: "month", day: "day" };

// totals: how many distinct values each filtered field has, to say "3 of 7"
function describeFilters(filters: Filter[], totals: Record<string, number>) {
  return filters
    .map((f) => {
      const total = totals[f.field] ?? 0;
      if (f.include.length === total) return null;
      if (f.include.length <= 2) return `${f.field}: ${f.include.join(", ") || "none"}`;
      return `${f.field}: ${f.include.length} of ${total}`;
    })
    .filter(Boolean)
    .join(" · ");
}

function titleFor(plan: ChartPlan) {
  if (plan.type === "scatter") return `${plan.y.name} vs ${plan.x.name}`;
  if (plan.type === "card") return plan.measure.name;
  const by =
    plan.dimension.type === "date"
      ? `${GRAIN_WORD[plan.grain]} of ${plan.dimension.name}`
      : plan.dimension.name;
  if (plan.pane) return `${plan.measure.name} by ${plan.pane.field.name} and ${by}`;
  return `${plan.measure.name} by ${by}`;
}

// "sheet": the worksheet view. "tile": a compact copy on a dashboard that fills its tile.
export type Variant = "sheet" | "tile";

// The sheet: its name as the title, a one-line description, the legend on the right
export function Panel({
  title,
  variant,
  subtitle,
  legend,
  actions,
  children,
}: {
  title: string;
  variant: Variant;
  subtitle?: string;
  legend?: React.ReactNode;
  actions?: React.ReactNode; // dashboard tile buttons, after the legend
  children: React.ReactNode;
}) {
  const isTile = variant === "tile";
  return (
    <section
      className={cn("flex flex-col border bg-card", isTile ? "h-full min-h-0" : "min-h-full")}
    >
      <header
        className={cn(
          "flex flex-wrap items-start gap-x-8",
          isTile ? "gap-y-1 px-3 pt-2 pb-1" : "gap-y-3 px-5 pt-4 pb-2"
        )}
      >
        <div className="min-w-0">
          <h2 className={cn("truncate", isTile ? "text-sm font-medium" : "text-2xl font-light")}>
            {title}
          </h2>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {legend && <div className="ml-auto">{legend}</div>}
        {actions && <div className={cn("shrink-0", !legend && "ml-auto")}>{actions}</div>}
      </header>
      <div className={cn("flex-1", isTile ? "min-h-0 px-2 pb-2" : "px-4 pb-4 sm:px-5")}>
        {children}
      </div>
    </section>
  );
}

// e.g. "Sales by Region · sum · colored by Segment · filtered to Region: 3 of 7"
export function subtitleFor(plan: ChartPlan, filters: Filter[], totals: Record<string, number>) {
  const filterText = describeFilters(filters, totals);
  const parts = [
    titleFor(plan),
    plan.type === "scatter" ? "one point per row" : AGG_WORD[plan.agg].toLowerCase(),
    plan.color ? `colored by ${plan.color.name}` : "",
    filterText ? `filtered to ${filterText}` : "",
  ];
  return parts.filter((p) => p !== "").join(" · ");
}
