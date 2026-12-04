"use client";

// A text table (crosstab): the dimension's values down the rows, one column per Color value
// (or the measure alone). Numbers are the marks; a total row closes SUM and COUNT tables.

import type { Grouped } from "@/lib/data/aggregate";
import { formatValue } from "@/lib/charts/format";
import { cn } from "@/lib/utils";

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
}) {
  const labelText = (label: string) => (formatLabel ? formatLabel(label) : label);
  const columnTotals = data.series.map((s) =>
    Object.values(s.values).reduce((sum, v) => sum + v, 0)
  );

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
            <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground">
              {dimLabel}
            </th>
            {data.series.map((s) => (
              <th key={s.name} scope="col" className="px-3 py-2 text-right font-medium">
                {hasColor ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm" style={{ background: colorOf(s.name) }} />
                    {s.name}
                  </span>
                ) : (
                  measureLabel
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.labels.map((label) => (
            <tr key={label} className="border-t hover:bg-muted/60">
              <th scope="row" className="px-3 py-1.5 text-left font-normal">
                {labelText(label)}
              </th>
              {data.series.map((s) => {
                const value = s.values[label];
                return (
                  <td key={s.name} className="px-3 py-1.5 text-right">
                    {value !== undefined && <span data-mark>{formatValue(value)}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        {showTotal && (
          <tfoot className="sticky bottom-0 bg-card shadow-[0_-1px_0_var(--border)]">
            <tr>
              <th scope="row" className="px-3 py-2 text-left font-medium">
                Total
              </th>
              {columnTotals.map((total, i) => (
                <td key={data.series[i].name} className="px-3 py-2 text-right font-medium">
                  {formatValue(total)}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
