"use client";

import { useQuery } from "@tanstack/react-query";
import { IconAlertTriangle, IconInfoCircle } from "@tabler/icons-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useWorkspace } from "@/store/useWorkspace";
import { useModel } from "@/lib/query/useModel";
import { cn } from "@/lib/utils";
import { pickChart } from "@/lib/charts/pickChart";
import { colorScale, singleSeries } from "@/lib/charts/palette";
import { chartOptions } from "@/lib/query/queries";
import type { Sheet } from "@/lib/spec";
import ChartBody from "./ChartBody";
import EmptyChart from "./EmptyChart";
import { Panel, subtitleFor, type Variant } from "./ChartPanel";
import { chartLegend } from "./chartLegend";
import { chartNotes } from "./chartNotes";
import { useLegendHighlight } from "./useLegendHighlight";
import { useChartStatus } from "./useChartStatus";
import { FormatsProvider, useChartFormats } from "./formats";

export default function ChartRenderer({
  sheet,
  variant,
  actions,
  showTitle = true,
}: {
  sheet: Sheet;
  variant: Variant;
  actions?: React.ReactNode;
  showTitle?: boolean; // a dashboard zone can hide its sheet's title, as in Tableau
}) {
  const dataset = useWorkspace((s) => s.dataset);
  const model = useModel();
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
      model,
    }),
  );
  const view = plan ? query.data : undefined;
  const formats = useChartFormats(view?.plan);
  useChartStatus(view, isTile, formats.formats);
  const legendHighlight = useLegendHighlight(plan?.color?.name);

  if ((!dataset || !result || !plan) && isTile) {
    return (
      <Panel title={showTitle ? sheet.name : null} variant={variant} actions={actions}>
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
      <Panel title={showTitle ? sheet.name : null} variant={variant} className="dot-grid">
        <EmptyChart started={started} hint={hint} />
      </Panel>
    );
  }

  if (!view) {
    let message = "Loading data…";
    if (query.error) message = `Couldn't run this view: ${query.error.message}`;
    return (
      <Panel title={showTitle ? sheet.name : null} variant={variant} actions={actions}>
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

  const notes = chartNotes(plan, result.plan ? result.notes : [], view, scale);

  const { legend, shade, size } = chartLegend(
    view,
    scale,
    formats.formats,
    legendHighlight.highlight,
  );

  const body = (
    <div className={cn("h-full transition-opacity", query.isPlaceholderData && "opacity-50")}>
      <FormatsProvider value={formats}>
        <ChartBody
          view={view}
          scale={scale}
          shade={shade}
          size={size}
          spec={spec}
          isTile={isTile}
        />
      </FormatsProvider>
    </div>
  );

  if (isTile) {
    return (
      <Panel title={showTitle ? sheet.name : null} variant={variant} legend={legend} actions={actions}>
        {body}
      </Panel>
    );
  }

  const subtitle = subtitleFor(plan, spec.filters, view.filterTotals, formats.formats);
  return (
    <Panel title={showTitle ? sheet.name : null} variant={variant} subtitle={subtitle} legend={legend}>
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
