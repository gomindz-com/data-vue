// Applies a field's chosen format (see FieldFormat). Callers fall back to the automatic
// format when a field has none, so an unformatted workbook looks exactly as before.

import type { DateFormat, FieldFormat, NumberFormat, PercentFormat } from "../types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");

export function formatNumber(v: number, format: NumberFormat | PercentFormat): string {
  const digits = { minimumFractionDigits: format.decimals, maximumFractionDigits: format.decimals };
  if (format.kind === "percent") {
    return new Intl.NumberFormat("en-GB", { style: "percent", ...digits }).format(v);
  }

  let scaled = Math.abs(v);
  let unit = "";
  if (format.units === "K") {
    scaled = scaled / 1_000;
    unit = "K";
  }
  if (format.units === "M") {
    scaled = scaled / 1_000_000;
    unit = "M";
  }
  const number = new Intl.NumberFormat("en-GB", digits).format(scaled);
  const body = `${format.prefix}${number}${unit}${format.suffix}`;

  // A value that rounds to zero shows no sign: "-0" and "(0)" read as errors
  const roundsToZero = Number(number.replaceAll(",", "")) === 0;
  if (v >= 0 || roundsToZero) return body;
  if (format.negative === "parens") return `(${body})`;
  return `-${body}`;
}

// Dates arrive as ISO text ("2025-03-01") or Date; shown in UTC so the day never shifts
export function formatDate(v: unknown, format: DateFormat): string {
  const d = v instanceof Date ? v : new Date(String(v));
  if (Number.isNaN(d.getTime())) return String(v);
  const day = d.getUTCDate();
  const month = d.getUTCMonth();
  const year = d.getUTCFullYear();
  if (format.pattern === "dd/MM/yyyy") return `${pad(day)}/${pad(month + 1)}/${year}`;
  if (format.pattern === "MM/dd/yyyy") return `${pad(month + 1)}/${pad(day)}/${year}`;
  if (format.pattern === "yyyy-MM-dd") return `${year}-${pad(month + 1)}-${pad(day)}`;
  if (format.pattern === "d MMM yyyy") return `${day} ${MONTHS[month]} ${year}`;
  return `${MONTHS[month]} ${year}`;
}

// A raw cell under a format; null when the format doesn't apply to this value
export function formatWith(v: unknown, format: FieldFormat): string | null {
  if (format.kind === "date") return formatDate(v, format);
  const n = Number(v);
  if (Number.isNaN(n)) return null;
  return formatNumber(n, format);
}
