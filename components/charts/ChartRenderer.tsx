"use client";

import { useEffect, useMemo } from "react";
import {
  IconChartBar,
  IconChartDots,
  IconChartLine,
  IconFilter,
  IconInfoCircle,
} from "@tabler/icons-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useWorkspace } from "@/store/useWorkspace";
import { cn } from "@/lib/utils";
import {
  aggregatePanes,
  aggregateSeries,
  aggregateTotal,
  toLabel,
} from "@/lib/data/aggregate";
import { pickChart, type ChartPlan } from "@/lib/charts/pickChart";
import { colorScale, singleSeries } from "@/lib/charts/palette";
import { formatValue } from "@/lib/charts/format";
import { applyFilters, distinctValues } from "@/lib/data/filter";
import type { DateGrain, Filter, Sheet } from "@/lib/spec";
import CardChart from "./CardChart";
import GroupedChart from "./GroupedChart";
import ScatterChart from "./ScatterChart";
import Legend from "./Legend";
import { ChartFrame } from "./parts";

const AGG_WORD = { sum: "Sum", avg: "Average", count: "Count" } as const;
const GRAIN_WORD: Record<DateGrain, string> = { year: "year", month: "month", day: "day" };

const RULES = [
  { icon: IconChartBar, text: "A dimension and a measure make a bar chart" },
  { icon: IconChartLine, text: "A date and a measure make a line chart" },
  { icon: IconChartDots, text: "Two measures make a scatter plot" },
];

function describeFilters(filters: Filter[], allValues: (field: string) => string[]) {
  return filters
    .map((f) => {
      const total = allValues(f.field).length;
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
type Variant = "sheet" | "tile";

// The sheet: its name as the title, a one-line description, the legend on the right
function Panel({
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

export default function ChartRenderer({
  sheet,
  variant,
  actions,
}: {
  sheet: Sheet;
  variant: Variant;
  actions?: React.ReactNode;
}) {
  const dataset = useWorkspace((s) => s.dataset);
  const spec = sheet.spec;
  const isTile = variant === "tile";

  const result = useMemo(
    () => (dataset ? pickChart(spec, dataset.fields) : null),
    [spec, dataset]
  );
  const plan = result?.plan ?? null;

  // Filters apply to the rows before anything is aggregated or plotted
  const rows = useMemo(
    () => (dataset ? applyFilters(dataset.rows, spec.filters) : []),
    [dataset, spec.filters]
  );

  // Colors come from the full data, so filtering never repaints what's left
  // With Color empty, every mark uses the Marks card color (or the first slot)
  const colorField = plan?.color;
  const markColor = spec.markColor;
  const scale = useMemo(() => {
    if (!dataset || !colorField) {
      return markColor ? { ...singleSeries, colorOf: () => markColor } : singleSeries;
    }
    return colorScale(distinctValues(dataset.rows, colorField.name));
  }, [dataset, colorField, markColor]);

  const grouped = useMemo(() => {
    if (!plan || plan.type === "scatter" || plan.type === "card") return null;
    return aggregateSeries(rows, {
      dimension: plan.dimension,
      measure: plan.measure,
      color: plan.color,
      agg: plan.agg,
      grain: plan.grain,
      fold: scale.fold,
      seriesOrder: scale.names,
    });
  }, [plan, rows, scale]);

  // A pane dimension: the same chart once per pane value (the status bar still reads `grouped`)
  const paneResult = useMemo(() => {
    if (!plan || plan.type === "scatter" || plan.type === "card" || !plan.pane) return null;
    return aggregatePanes(rows, plan.pane, {
      dimension: plan.dimension,
      measure: plan.measure,
      color: plan.color,
      agg: plan.agg,
      grain: plan.grain,
      fold: scale.fold,
      seriesOrder: scale.names,
    });
  }, [plan, rows, scale]);

  const points = useMemo(() => {
    if (!plan || plan.type !== "scatter") return null;
    const color = plan.color;
    return rows
      .map((r) => ({
        x: Number(r[plan.x.name]),
        y: Number(r[plan.y.name]),
        group: color ? scale.fold(toLabel(r[color.name])) : undefined,
      }))
      .filter((p) => !Number.isNaN(p.x) && !Number.isNaN(p.y));
  }, [plan, rows, scale]);

  const cardValue = useMemo(() => {
    if (!plan || plan.type !== "card") return null;
    return aggregateTotal(rows, plan.measure, plan.agg);
  }, [plan, rows]);

  // Tell the status bar what's in the view. Dashboard tiles stay quiet so they don't fight over it.
  const setStatus = useWorkspace((s) => s.setStatus);
  useEffect(() => {
    if (isTile) return;
    if (!plan || rows.length === 0) return setStatus(null);
    if (plan.type === "scatter") {
      setStatus({ marks: points?.length ?? 0, detail: "1 row by 1 column", total: "" });
      return;
    }
    if (plan.type === "card") {
      const label = `${plan.agg.toUpperCase()}(${plan.measure.name})`;
      setStatus({ marks: 1, detail: "1 row by 1 column", total: `${label}: ${formatValue(cardValue ?? 0)}` });
      return;
    }
    if (!grouped) return;
    const n = grouped.labels.length;
    let detail = `1 row by ${n} columns`;
    if (plan.dimension.type === "date") detail = "1 row by 1 column";
    if (plan.horizontal) detail = `${n} rows by 1 column`;
    if (plan.mark === "text") {
      const columns = grouped.series.length;
      detail = `${n} rows by ${columns} ${columns === 1 ? "column" : "columns"}`;
    }
    let marks = grouped.series.reduce((n, s) => n + Object.keys(s.values).length, 0);
    if (plan.pane && paneResult) {
      detail = `${paneResult.panes.length} panes by ${plan.pane.field.name}`;
      marks = 0;
      for (const p of paneResult.panes) {
        for (const s of p.data.series) marks += Object.keys(s.values).length;
      }
    }
    const total =
      plan.agg === "avg"
        ? ""
        : `${plan.agg.toUpperCase()}(${plan.measure.name}): ${formatValue(
            grouped.series.reduce(
              (sum, s) => sum + Object.values(s.values).reduce((a, b) => a + b, 0),
              0
            )
          )}`;
    setStatus({ marks, detail, total });
  }, [isTile, plan, rows.length, grouped, paneResult, points, cardValue, setStatus]);
  useEffect(() => {
    if (isTile) return;
    return () => setStatus(null);
  }, [isTile, setStatus]);

  if ((!dataset || !result || !plan) && isTile) {
    return (
      <Panel title={sheet.name} variant={variant} actions={actions}>
        <p className="grid h-full place-items-center text-sm text-muted-foreground">
          This sheet has no chart yet.
        </p>
      </Panel>
    );
  }

  if (!dataset || !result || !plan) {
    const started = spec.columns.length + spec.rows.length > 0;
    return (
      <Panel title={sheet.name} variant={variant}>
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconChartBar />
            </EmptyMedia>
            <EmptyTitle>{started ? "Almost there" : "Add data to visualize"}</EmptyTitle>
            <EmptyDescription>
              {result && !result.plan
                ? result.hint
                : "Drag fields from the Data pane onto Columns and Rows."}
            </EmptyDescription>
          </EmptyHeader>
          <ul className="mx-auto grid gap-2 text-left text-sm text-muted-foreground">
            {RULES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2">
                <Icon className="size-4 text-brand" />
                {text}
              </li>
            ))}
          </ul>
        </Empty>
      </Panel>
    );
  }

  const notes = result.plan ? [...result.notes] : [];
  if (plan.type !== "scatter" && plan.type !== "card" && plan.pane && paneResult) {
    const { panes, count } = paneResult;
    if (count > panes.length) {
      notes.push(`Showing the first ${panes.length} of ${count} ${plan.pane.field.name} values. Filter ${plan.pane.field.name} to choose which.`);
    }
  }
  const filterText = describeFilters(spec.filters, (f) => distinctValues(dataset.rows, f));

  const subtitle = [
    titleFor(plan),
    plan.type === "scatter" ? "one point per row" : AGG_WORD[plan.agg].toLowerCase(),
    plan.color && `colored by ${plan.color.name}`,
    filterText && `filtered to ${filterText}`,
  ]
    .filter(Boolean)
    .join(" · ");

  // A heatmap names its Color values on the grid itself and draws its own value ramp
  const isHeatmap = plan.type !== "scatter" && plan.type !== "card" && plan.mark === "heatmap";
  const legend =
    plan.color && scale.names.length > 1 && !isHeatmap ? (
      <Legend title={plan.color.name} names={scale.names} colorOf={scale.colorOf} />
    ) : null;

  if (plan.type === "scatter" && plan.color && scale.names.length > 3) {
    notes.push(
      `${plan.color.name} has ${scale.names.length} values. More than 3 colors are hard to tell apart in a scatter plot; try filtering it.`
    );
  }

  let body: React.ReactNode = null;
  if (rows.length === 0 && isTile) {
    body = (
      <p className="grid h-full place-items-center text-sm text-muted-foreground">
        No data matches the filter.
      </p>
    );
  } else if (rows.length === 0) {
    body = (
      <Empty className="py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconFilter />
          </EmptyMedia>
          <EmptyTitle>No data matches the filter</EmptyTitle>
          <EmptyDescription>Tick more values in the filter to see data.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  } else if (plan.type === "card" && cardValue !== null) {
    body = (
      <CardChart
        value={cardValue}
        caption={`${plan.agg.toUpperCase()}(${plan.measure.name})`}
        opacity={spec.opacity}
        color={spec.markColor}
        fill={isTile}
      />
    );
  } else if (plan.type === "scatter" && points) {
    body = (
      <ChartFrame opacity={spec.opacity} fill={isTile}>
        {(width, height) => (
          <ScatterChart
            points={points}
            width={width}
            height={height}
            xLabel={plan.x.name}
            yLabel={plan.y.name}
            colorOf={scale.colorOf}
          />
        )}
      </ChartFrame>
    );
  } else if (plan.type !== "scatter" && plan.type !== "card" && grouped) {
    body = (
      <GroupedChart
        plan={plan}
        data={grouped}
        panes={paneResult?.panes ?? null}
        colorOf={scale.colorOf}
        opacity={spec.opacity}
        fill={isTile}
      />
    );
  }

  if (isTile) {
    return (
      <Panel title={sheet.name} variant={variant} legend={legend} actions={actions}>
        {body}
      </Panel>
    );
  }

  return (
    <Panel title={sheet.name} variant={variant} subtitle={subtitle} legend={legend}>
      {notes.length > 0 && (
        <Alert className="mb-4">
          <IconInfoCircle />
          <AlertDescription>
            {notes.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </AlertDescription>
        </Alert>
      )}
      {body}
    </Panel>
  );
}
