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
import { selectActiveSheet, selectSpec, useWorkspace } from "@/store/useWorkspace";
import { aggregateSeries, toLabel } from "@/lib/data/aggregate";
import { pickChart, type ChartPlan } from "@/lib/charts/pickChart";
import { colorScale, singleSeries } from "@/lib/charts/palette";
import { formatBucket } from "@/lib/data/dates";
import { formatValue } from "@/lib/charts/format";
import { applyFilters, distinctValues } from "@/lib/data/filter";
import type { DateGrain, Filter } from "@/lib/spec";
import BarChart from "./BarChart";
import HBarChart from "./HBarChart";
import LineChart from "./LineChart";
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
  const by =
    plan.dimension.type === "date"
      ? `${GRAIN_WORD[plan.grain]} of ${plan.dimension.name}`
      : plan.dimension.name;
  return `${plan.measure.name} by ${by}`;
}

// The sheet: its name as the title, a one-line description, the legend on the right
function Panel({
  subtitle,
  legend,
  children,
}: {
  subtitle?: string;
  legend?: React.ReactNode;
  children: React.ReactNode;
}) {
  const sheetName = useWorkspace((s) => selectActiveSheet(s).name);
  return (
    <section className="flex min-h-full flex-col border bg-card">
      <header className="flex flex-wrap items-start gap-x-8 gap-y-3 px-5 pt-4 pb-2">
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-light">{sheetName}</h2>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {legend && <div className="ml-auto">{legend}</div>}
      </header>
      <div className="flex-1 px-4 pb-4 sm:px-5">{children}</div>
    </section>
  );
}

export default function ChartRenderer() {
  const dataset = useWorkspace((s) => s.dataset);
  const spec = useWorkspace(selectSpec);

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
    if (!plan || plan.type === "scatter") return null;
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

  // Tell the status bar what's in the view
  const setStatus = useWorkspace((s) => s.setStatus);
  useEffect(() => {
    if (!plan || rows.length === 0) return setStatus(null);
    if (plan.type === "scatter") {
      setStatus({ marks: points?.length ?? 0, detail: "1 row by 1 column", total: "" });
      return;
    }
    if (!grouped) return;
    const marks = grouped.series.reduce((n, s) => n + Object.keys(s.values).length, 0);
    const n = grouped.labels.length;
    const detail = plan.horizontal
      ? `${n} rows by 1 column`
      : plan.dimension.type === "date"
        ? "1 row by 1 column"
        : `1 row by ${n} columns`;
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
  }, [plan, rows.length, grouped, points, setStatus]);
  useEffect(() => () => setStatus(null), [setStatus]);

  if (!dataset || !result || !plan) {
    const started = spec.columns.length + spec.rows.length > 0;
    return (
      <Panel>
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
  const filterText = describeFilters(spec.filters, (f) => distinctValues(dataset.rows, f));

  const subtitle = [
    titleFor(plan),
    plan.type === "scatter" ? "one point per row" : AGG_WORD[plan.agg].toLowerCase(),
    plan.color && `colored by ${plan.color.name}`,
    filterText && `filtered to ${filterText}`,
  ]
    .filter(Boolean)
    .join(" · ");

  const legend =
    plan.color && scale.names.length > 1 ? (
      <Legend title={plan.color.name} names={scale.names} colorOf={scale.colorOf} />
    ) : null;

  if (plan.type === "scatter" && plan.color && scale.names.length > 3) {
    notes.push(
      `${plan.color.name} has ${scale.names.length} values. More than 3 colors are hard to tell apart in a scatter plot; try filtering it.`
    );
  }

  let body: React.ReactNode = null;
  if (rows.length === 0) {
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
  } else if (plan.type === "scatter" && points) {
    body = (
      <ChartFrame opacity={spec.opacity}>
        {(width) => (
          <ScatterChart
            points={points}
            width={width}
            xLabel={plan.x.name}
            yLabel={plan.y.name}
            colorOf={scale.colorOf}
          />
        )}
      </ChartFrame>
    );
  } else if (plan.type !== "scatter" && grouped) {
    const measureLabel = `${plan.agg.toUpperCase()}(${plan.measure.name})`;
    const isDate = plan.dimension.type === "date";
    const dimLabel = isDate
      ? `${plan.grain.toUpperCase()}(${plan.dimension.name})`
      : plan.dimension.name;
    const grain = plan.grain;
    const common = {
      data: grouped,
      formatLabel: isDate ? (l: string) => formatBucket(l, grain) : undefined,
      colorOf: scale.colorOf,
      hasColor: !!plan.color,
      showTotal: plan.agg !== "avg",
    };
    const horizontal = plan.horizontal;
    const mark = plan.mark;
    body = (
      <ChartFrame opacity={spec.opacity}>
        {(width) =>
          horizontal ? (
            <HBarChart {...common} width={width} xLabel={measureLabel} yLabel={dimLabel} />
          ) : mark === "bar" ? (
            <BarChart {...common} width={width} xLabel={dimLabel} yLabel={measureLabel} />
          ) : (
            <LineChart
              {...common}
              width={width}
              xLabel={dimLabel}
              yLabel={measureLabel}
              isTime={isDate}
              shape={mark === "line" ? "line" : "circle"}
            />
          )
        }
      </ChartFrame>
    );
  }

  return (
    <Panel subtitle={subtitle} legend={legend}>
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
