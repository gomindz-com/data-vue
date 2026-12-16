// The frame around a chart: title, one-line description, legend and tile actions.

import { cn } from "@/lib/utils";
import type { ChartPlan } from "@/lib/charts/pickChart";
import { isDatePart, type DateGrain, type Filter } from "@/lib/spec";
import type { Field } from "@/lib/types";
import { formatValue } from "@/lib/charts/format";
import { formatBucket } from "@/lib/data/dates";

const AGG_WORD = { sum: "Sum", avg: "Average", count: "Count" } as const;
const GRAIN_WORD: Record<DateGrain, string> = {
  year: "year",
  quarter: "quarter",
  month: "month",
  day: "day",
  "quarter-part": "quarter",
  "month-part": "month",
  "day-part": "day of month",
};

// One filter in words, or null when it keeps everything. total: how many values the field has.
function describeFilter(f: Filter, total: number): string | null {
  const values = describeValues(f, total);
  if (f.kind !== "values" || !f.top) return values;
  const { direction, n, by, agg } = f.top;
  const top = `${direction} ${n} by ${agg.toUpperCase()}(${by})`;
  if (values === null) return `${f.field}: ${top}`;
  return `${values}, ${top}`;
}

function describeValues(f: Filter, total: number): string | null {
  if (f.kind === "measure") {
    const name = `${f.agg.toUpperCase()}(${f.field})`;
    if (f.min !== null && f.max !== null) return `${name} ${formatValue(f.min)} to ${formatValue(f.max)}`;
    if (f.max !== null) return `${name} at most ${formatValue(f.max)}`;
    if (f.min !== null) return `${name} at least ${formatValue(f.min)}`;
    return null;
  }
  const grain = f.grain;
  const named = f.values.map((v) => (grain ? formatBucket(v, grain) : v)).join(", ");
  if (f.mode === "exclude") {
    if (f.values.length === 0) return null;
    if (f.values.length <= 2) return `${f.field}: excluding ${named}`;
    return `${f.field}: excluding ${f.values.length}`;
  }
  if (f.values.length === total) return null;
  if (f.values.length <= 2) return `${f.field}: ${named || "none"}`;
  return `${f.field}: ${f.values.length} of ${total}`;
}

// totals: how many distinct values each filtered field has, to say "3 of 7"
function describeFilters(filters: Filter[], totals: Record<string, number>) {
  return filters
    .map((f) => describeFilter(f, totals[f.field] ?? 0))
    .filter(Boolean)
    .join(" · ");
}

// "month of Order Date" for a date, the field's name otherwise
function fieldWords(field: Field, grain: DateGrain) {
  if (field.type === "date") return `${GRAIN_WORD[grain]} of ${field.name}`;
  return field.name;
}

function titleFor(plan: ChartPlan) {
  if (plan.type === "scatter") return `${plan.y.name} vs ${plan.x.name}`;
  if (plan.type === "card") return plan.measure.name;
  let measures = plan.measure.name;
  if (plan.measures) measures = plan.measures.map((m) => m.field.name).join(" and ");
  let title = `${measures} by ${fieldWords(plan.dimension, plan.grain)}`;
  if (plan.pane) {
    title = `${plan.measure.name} by ${fieldWords(plan.pane.field, plan.pane.grain)} and ${fieldWords(plan.dimension, plan.grain)}`;
  }
  // A date part merges years, unless it sits under headers of the same date (YEAR, QUARTER)
  const underSameDate = plan.pane?.field.name === plan.dimension.name;
  if (plan.dimension.type === "date" && isDatePart(plan.grain) && !underSameDate) {
    title += ", years combined";
  }
  return title;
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
  let how = "";
  let split = "";
  if (plan.type === "scatter") {
    how = plan.aggregate ? "aggregated" : "one point per row";
    if (plan.aggregate && plan.detail.length > 0) {
      split = `one point per ${plan.detail.map((d) => d.field.name).join(" and ")}`;
    }
  } else {
    how = AGG_WORD[plan.agg].toLowerCase();
  }
  const parts = [
    titleFor(plan),
    how,
    split,
    plan.color ? `colored by ${plan.color.name}` : "",
    filterText ? `filtered to ${filterText}` : "",
  ];
  return parts.filter((p) => p !== "").join(" · ");
}
