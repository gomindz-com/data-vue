"use client";

import { useQuery } from "@tanstack/react-query";
import { IconAlertTriangle, IconInfoCircle } from "@tabler/icons-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useWorkspace } from "@/store/useWorkspace";
import { cn } from "@/lib/utils";
import { pickChart } from "@/lib/charts/pickChart";
import { colorScale, singleSeries } from "@/lib/charts/palette";
import { chartOptions } from "@/lib/query/queries";
import { MAX_POINTS } from "@/lib/query/compile";
import type { Sheet } from "@/lib/spec";
import ChartBody from "./ChartBody";
import EmptyChart from "./EmptyChart";
import { Panel, subtitleFor, type Variant } from "./ChartPanel";
import { chartLegend } from "./chartLegend";
import { useLegendHighlight } from "./useLegendHighlight";
import { useChartStatus } from "./useChartStatus";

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
    }),
  );
  const view = plan ? query.data : undefined;
  useChartStatus(view, isTile);
  const legendHighlight = useLegendHighlight(plan?.color?.name);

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
    let hint: string | null = null;
    if (result && !result.plan) hint = result.hint;
    return (
      <Panel title={sheet.name} variant={variant}>
        <EmptyChart started={started} hint={hint} />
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
  scale = legendHighlight.apply(scale);

  const notes = result.plan ? [...result.notes] : [];
  if (plan.type !== "scatter" && plan.type !== "card" && plan.pane && view.panes) {
    const { panes, count } = view.panes;
    if (count > panes.length) {
      notes.push(
        `Showing the first ${panes.length} of ${count} ${plan.pane.field.name} values. Filter ${plan.pane.field.name} to choose which.`,
      );
    }
  }
  if (view.points && view.pointTotal > view.points.length) {
    notes.push(
      `Showing the first ${MAX_POINTS.toLocaleString()} of ${view.pointTotal.toLocaleString()} points. Filter the data to see the rest.`,
    );
  }
  if (plan.type === "scatter" && plan.color && scale.names.length > 3) {
    notes.push(
      `${plan.color.name} has ${scale.names.length} values. More than 3 colors are hard to tell apart in a scatter plot; try filtering it.`,
    );
  }

  const { legend, shade, size } = chartLegend(view, scale, legendHighlight.highlight);

  const body = (
    <div className={cn("h-full transition-opacity", query.isPlaceholderData && "opacity-50")}>
      <ChartBody view={view} scale={scale} shade={shade} size={size} spec={spec} isTile={isTile} />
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
