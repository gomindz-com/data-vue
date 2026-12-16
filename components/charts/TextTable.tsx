"use client";

// A text table (crosstab): the dimension's values down the rows, one column per Color value
// (or the measure alone). Numbers are the marks; a total row closes SUM and COUNT tables.

import type { Grouped, PaneData } from "@/lib/query/types";
import { cn } from "@/lib/utils";
import { useFormats } from "./formats";

export default function TextTable({
  data,
  formatLabel,
  colorOf,
  hasColor,
  showTotal,
  dimLabel,
  measureLabel,
  opacity,
  fill,
  panes,
  paneLabel,
}: {
  data: Grouped;
  formatLabel?: (label: string) => string;
  colorOf: (series: string) => string;
  hasColor: boolean;
  showTotal: boolean; // SUM and COUNT add up; averages don't
  dimLabel: string;
  measureLabel: string; // e.g. SUM(Sales)
  opacity: number; // Marks card opacity, 0 to 100
  fill: boolean; // fill a dashboard tile (and scroll inside it)
  panes?: PaneData[] | null; // a second dimension: its values head groups of rows
  paneLabel?: string;
}) {
  const format = useFormats().value;
  const labelText = (label: string) => (formatLabel ? formatLabel(label) : label);
  let groups: { name: string | null; data: Grouped }[] = [{ name: null, data }];
  if (panes) groups = panes;

  // Columns: every series in any group, in the order first seen; totals over all groups
  const columns: string[] = [];
  const totals = new Map<string, number>();
  for (const g of groups) {
    for (const s of g.data.series) {
      if (!totals.has(s.name)) columns.push(s.name);
      const sum = Object.values(s.values).reduce((a, b) => a + b, 0);
      totals.set(s.name, (totals.get(s.name) ?? 0) + sum);
    }
  }

  return (
    <div
      data-chart-frame
      className={cn("overflow-auto border", fill ? "h-full" : "max-h-[600px]")}
      style={{ "--mark-opacity": opacity / 100 } as React.CSSProperties}
    >
      <table className="w-full border-collapse text-[13px] tabular-nums">
        <caption className="sr-only">
          {measureLabel} by {dimLabel}
        </caption>
        <thead className="sticky top-0 bg-card shadow-[0_1px_0_var(--border)]">
          <tr>
            {panes && (
              <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground">
                {paneLabel}
              </th>
            )}
            <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground">
              {dimLabel}
            </th>
            {columns.map((name) => (
              <th key={name} scope="col" className="px-3 py-2 text-right font-medium">
                {hasColor ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm" style={{ background: colorOf(name) }} />
                    {name}
                  </span>
                ) : (
                  measureLabel
                )}
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((g) => {
          // Panes share one label list; a group shows only the labels it has values for
          const labels = g.data.labels.filter((l) =>
            g.data.series.some((s) => s.values[l] !== undefined),
          );
          return (
            <tbody key={g.name ?? "all"}>
              {labels.map((label, i) => (
                <tr key={label} className="border-t hover:bg-muted/60">
                  {g.name !== null && i === 0 && (
                    <th
                      scope="rowgroup"
                      rowSpan={labels.length}
                      className="border-r px-3 py-1.5 text-left align-top font-medium"
                    >
                      {g.name}
                    </th>
                  )}
                  <th scope="row" className="px-3 py-1.5 text-left font-normal">
                    {labelText(label)}
                  </th>
                  {columns.map((name) => {
                    const value = g.data.series.find((s) => s.name === name)?.values[label];
                    return (
                      <td key={name} className="px-3 py-1.5 text-right">
                        {value !== undefined && <span data-mark>{format.full(value)}</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          );
        })}
        {showTotal && (
          <tfoot className="sticky bottom-0 bg-card shadow-[0_-1px_0_var(--border)]">
            <tr>
              <th scope="row" colSpan={panes ? 2 : 1} className="px-3 py-2 text-left font-medium">
                Total
              </th>
              {columns.map((name) => (
                <td key={name} className="px-3 py-2 text-right font-medium">
                  {format.full(totals.get(name) ?? 0)}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
