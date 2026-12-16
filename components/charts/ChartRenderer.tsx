"use client";

import { useQuery } from "@tanstack/react-query";
import {
  IconAlertTriangle,
  IconChartBar,
  IconChartDots,
  IconChartLine,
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
import { pickChart } from "@/lib/charts/pickChart";
import { colorScale, singleSeries } from "@/lib/charts/palette";
import { chartOptions } from "@/lib/query/queries";
import { MAX_POINTS } from "@/lib/query/compile";
import type { Sheet } from "@/lib/spec";
import ChartBody from "./ChartBody";
import { Panel, subtitleFor, type Variant } from "./ChartPanel";
import Legend from "./Legend";
import GradientLegend from "./GradientLegend";
import { shadeScale, shadeValues, type ShadeScale } from "@/lib/charts/shade";
import { useChartStatus } from "./useChartStatus";

const RULES = [
  { icon: IconChartBar, text: "A dimension and a measure make a bar chart" },
  { icon: IconChartLine, text: "A date and a measure make a line chart" },
  { icon: IconChartDots, text: "Two measures make a scatter plot" },
];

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

  const result = dataset ? pickChart(spec, dataset.fields) : null;
  const plan = result?.plan ?? null;

  // DuckDB answers asynchronously; while a changed view loads, the previous one stays up, dimmed
  const query = useQuery(
    chartOptions({
      version: dataset?.version ?? 0,
      plan,
      filters: spec.filters,
      fields: dataset?.fields ?? [],
    })
  );
  const view = plan ? query.data : undefined;
  useChartStatus(view, isTile);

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

  if (!view) {
    let message = "Loading data…";
    if (query.error) message = `Couldn't run this view: ${query.error.message}`;
    return (
      <Panel title={sheet.name} variant={variant} actions={actions}>
        <p className="grid h-full min-h-40 place-items-center text-sm text-muted-foreground">
          {message}
        </p>
      </Panel>
    );
  }

  // Colors come from the full data, so filtering never repaints what's left.
  // With Color empty, every mark uses the Marks card color (or the first slot).
  const markColor = spec.markColor;
  let scale = singleSeries;
  if (view.plan.color) scale = colorScale(view.colorValues);
  else if (markColor) scale = { ...singleSeries, colorOf: () => markColor };

  const notes = result.plan ? [...result.notes] : [];
  if (plan.type !== "scatter" && plan.type !== "card" && plan.pane && view.panes) {
    const { panes, count } = view.panes;
    if (count > panes.length) {
      notes.push(`Showing the first ${panes.length} of ${count} ${plan.pane.field.name} values. Filter ${plan.pane.field.name} to choose which.`);
    }
  }
  if (view.points && view.pointTotal > view.points.length) {
    notes.push(`Showing the first ${MAX_POINTS.toLocaleString()} of ${view.pointTotal.toLocaleString()} points. Filter the data to see the rest.`);
  }
  if (plan.type === "scatter" && plan.color && scale.names.length > 3) {
    notes.push(
      `${plan.color.name} has ${scale.names.length} values. More than 3 colors are hard to tell apart in a scatter plot; try filtering it.`
    );
  }

  // A heatmap names its Color values on the grid itself and draws its own value ramp
  const isHeatmap = view.plan.type !== "scatter" && view.plan.type !== "card" && view.plan.mark === "heatmap";
  let legend: React.ReactNode = null;
  if (view.plan.color && scale.names.length > 1 && !isHeatmap) {
    legend = <Legend title={view.plan.color.name} names={scale.names} colorOf={scale.colorOf} />;
  }
  // A measure on Color: one gradient over every shaded bar, in every pane
  let shade: ShadeScale | null = null;
  if (view.plan.type !== "scatter" && view.plan.type !== "card" && view.plan.shade) {
    shade = shadeScale(shadeValues(view));
    const { field, agg } = view.plan.shade;
    if (shade) legend = <GradientLegend title={`${agg.toUpperCase()}(${field.name})`} scale={shade} />;
  }

  const body = (
    <div className={cn("h-full transition-opacity", query.isPlaceholderData && "opacity-50")}>
      <ChartBody view={view} scale={scale} shade={shade} spec={spec} isTile={isTile} />
    </div>
  );

  if (isTile) {
    return (
      <Panel title={sheet.name} variant={variant} legend={legend} actions={actions}>
        {body}
      </Panel>
    );
  }

  const subtitle = subtitleFor(plan, spec.filters, view.filterTotals);
  return (
    <Panel title={sheet.name} variant={variant} subtitle={subtitle} legend={legend}>
      {query.error && (
        <Alert variant="destructive" className="mb-4">
          <IconAlertTriangle />
          <AlertDescription>Couldn&apos;t update this view: {query.error.message}</AlertDescription>
        </Alert>
      )}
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
