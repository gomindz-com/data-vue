// A field's chosen format (Data Source grid) applied to chart values. A field without one keeps
// the automatic format, so an unformatted workbook draws exactly as before.

import type { FieldFormat } from "../types";
import type { TooltipValue } from "../query/types";
import type { AggFn, DateGrain } from "../spec";
import { formatDate, formatNumber } from "../data/fieldFormat";
import { formatBucket } from "../data/dates";
import { formatCard, formatValue, tickFormatter } from "./format";

// How one measure's numbers print: in full (tooltips, tables), compact (cards, labels), on an axis
export type ValueFormat = {
  full: (v: number) => string;
  compact: (v: number) => string;
  ticks: (ticks: number[]) => (v: number) => string;
};

export const AUTO_VALUE: ValueFormat = {
  full: formatValue,
  compact: formatCard,
  ticks: tickFormatter,
};

// agg null: raw row values (a scatter with Aggregate Measures off).
// A count is a number of rows, not an amount of the field: "D1,000.00" rows would be wrong.
function valueFormat(format: FieldFormat | undefined, agg: AggFn | null): ValueFormat {
  if (!format || format.kind === "date") return AUTO_VALUE;
  if (agg === "count" || agg === "countd") return AUTO_VALUE;
  const print = (v: number) => formatNumber(v, format);
  return { full: print, compact: print, ticks: () => print };
}

export type ChartFormats = {
  measure: (field: string, agg: AggFn | null) => ValueFormat;
  // A date label: a day value uses the field's date format, coarser levels and parts never do
  bucket: (field: string, label: string, grain: DateGrain) => string;
};

export function chartFormats(formats: Record<string, FieldFormat>): ChartFormats {
  return {
    measure: (field, agg) => valueFormat(formats[field], agg),
    bucket: (field, label, grain) => {
      const format = formats[field];
      if (grain === "day" && format?.kind === "date") return formatDate(label, format);
      return formatBucket(label, grain);
    },
  };
}

export const AUTO_FORMATS = chartFormats({});

// A Tooltip shelf value as the hover card prints it
export function tooltipText(v: TooltipValue, formats: ChartFormats): string {
  if (v.kind === "measure") return formats.measure(v.field, v.agg).full(v.value);
  if (v.kind === "date") return formats.bucket(v.field, v.label, v.grain);
  return v.text;
}
