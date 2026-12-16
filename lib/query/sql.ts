// SQL building blocks shared by every query. Field names come from users' file headers,
// so they only ever reach SQL through quoteIdent; values only ever go in as `?` parameters.
// Pure TypeScript (no DuckDB import): the backend can compile the same queries later.

import type { Field } from "../types";
import type { AggFn, DateGrain, Filter } from "../spec";
import type { Query } from "./types";

// The one table that holds the open data source
export const TABLE = "data";

// Shown for a missing value, the same text the charts and filter checklist use
export const EMPTY_LABEL = "(empty)";

// "Sales" -> "Sales"; a header like x"y becomes "x""y" (a quote inside is doubled)
export function quoteIdent(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

// A column as text the way JS prints it: a whole number is "1" where DuckDB prints "1.0",
// and an exponent is "1e-7" where DuckDB prints "1e-07"
export function textExpr(field: Field): string {
  const column = quoteIdent(field.name);
  if (field.type !== "number") return `CAST(${column} AS VARCHAR)`;
  return `CASE WHEN ${column} = trunc(${column}) AND abs(${column}) < 1e15
            THEN CAST(CAST(${column} AS BIGINT) AS VARCHAR)
            ELSE regexp_replace(CAST(${column} AS VARCHAR), 'e([+-])0+(\\d)', 'e\\1\\2') END`;
}

// A value as the text label charts group on and filters compare; a missing value is "(empty)"
export function labelExpr(field: Field): string {
  return `COALESCE(${textExpr(field)}, '${EMPTY_LABEL}')`;
}

// A date's bucket key ("2026", "2026-01", "2026-01-05"). NULL for a missing date: those rows are left out.
// Keys sort as text. Value keys also parse as dates, so a line can place them in time:
// a quarter is keyed by its first month ("2025-04" is Q2 2025), a week by its Monday (ISO weeks).
// Week and weekday parts are ISO too: weeks 01 to 53, weekdays 1 (Monday) to 7 (Sunday).
export function bucketExpr(field: Field, grain: DateGrain): string {
  const column = quoteIdent(field.name);
  const keys: Record<DateGrain, string> = {
    year: `strftime(${column}, '%Y')`,
    quarter: `strftime(date_trunc('quarter', ${column}), '%Y-%m')`,
    month: `strftime(${column}, '%Y-%m')`,
    week: `strftime(date_trunc('week', ${column}), '%Y-%m-%d')`,
    day: `strftime(${column}, '%Y-%m-%d')`,
    "quarter-part": `CAST(quarter(${column}) AS VARCHAR)`,
    "month-part": `strftime(${column}, '%m')`,
    "week-part": `lpad(CAST(week(${column}) AS VARCHAR), 2, '0')`,
    "day-part": `strftime(${column}, '%d')`,
    "weekday-part": `CAST(isodow(${column}) AS VARCHAR)`,
  };
  return keys[grain];
}

// How a dimension groups: dates by bucket, everything else by label
export function groupExpr(field: Field, grain: DateGrain): string {
  if (field.type === "date") return bucketExpr(field, grain);
  return labelExpr(field);
}

// A measure as a DOUBLE (integer columns would come back as BigInt). A non-number field used
// as a measure counts only values that read as numbers.
export function measureExpr(field: Field): string {
  const column = quoteIdent(field.name);
  if (field.type === "number") return `CAST(${column} AS DOUBLE)`;
  return `TRY_CAST(CAST(${column} AS VARCHAR) AS DOUBLE)`;
}

// Missing values are skipped, as in Tableau. DOUBLE so results never come back as BigInt.
export function aggExpr(agg: AggFn, field: Field): string {
  const value = measureExpr(field);
  if (agg === "sum") return `CAST(SUM(${value}) AS DOUBLE)`;
  if (agg === "avg") return `CAST(AVG(${value}) AS DOUBLE)`;
  if (agg === "countd") return `CAST(COUNT(DISTINCT ${value}) AS DOUBLE)`;
  if (agg === "min") return `CAST(MIN(${value}) AS DOUBLE)`;
  if (agg === "max") return `CAST(MAX(${value}) AS DOUBLE)`;
  if (agg === "median") return `CAST(MEDIAN(${value}) AS DOUBLE)`;
  return `CAST(COUNT(${value}) AS DOUBLE)`;
}

// What a values filter compares: the label, or for a date filtered by a level, its bucket.
// Never NULL (a missing value is "(empty)"), so NOT IN is safe.
export function filterExpr(field: Field, grain: DateGrain | undefined): string {
  if (field.type === "date" && grain) return `COALESCE(${bucketExpr(field, grain)}, '${EMPTY_LABEL}')`;
  return labelExpr(field);
}

// Values filters, on rows: include keeps the listed values, exclude drops them. All must match.
export function filterWhere(filters: Filter[], fields: Field[]): Query {
  const conditions: string[] = [];
  const params: unknown[] = [];
  for (const filter of filters) {
    const field = fields.find((f) => f.name === filter.field);
    if (field && filter.kind === "dates") {
      const day = `CAST(${quoteIdent(field.name)} AS DATE)`;
      if (filter.from !== null) {
        conditions.push(`${day} >= CAST(? AS DATE)`);
        params.push(filter.from);
      }
      if (filter.to !== null) {
        conditions.push(`${day} <= CAST(? AS DATE)`);
        params.push(filter.to);
      }
      continue;
    }
    if (!field || filter.kind !== "values") continue;
    // Nothing included keeps nothing; nothing excluded keeps everything
    if (filter.values.length === 0) {
      if (filter.mode === "include") conditions.push("FALSE");
      continue;
    }
    const marks = filter.values.map(() => "?").join(", ");
    const operator = filter.mode === "include" ? "IN" : "NOT IN";
    conditions.push(`${filterExpr(field, filter.grain)} ${operator} (${marks})`);
    params.push(...filter.values);
  }

  // Top N ranks inside every values filter above (never inside another Top N)
  const base = { sql: conditions.join(" AND "), params: [...params] };
  for (const filter of filters) {
    if (filter.kind !== "values" || !filter.top) continue;
    const field = fields.find((f) => f.name === filter.field);
    const by = fields.find((f) => f.name === filter.top!.by);
    if (!field || !by) continue;
    const label = filterExpr(field, filter.grain);
    const order = filter.top.direction === "top" ? "DESC" : "ASC";
    const n = Math.max(1, Math.trunc(filter.top.n));
    // Ties at the cut-off are broken by label, so the same n values come back every time
    conditions.push(`${label} IN (SELECT ${label} FROM ${TABLE} ${where([base.sql])}
      GROUP BY 1 ORDER BY ${aggExpr(filter.top.agg, by)} ${order} NULLS LAST, 1 LIMIT ${n})`);
    params.push(...base.params);
  }
  return { sql: conditions.join(" AND "), params };
}

// Measure filters. On a grouped query they test each group's aggregate (HAVING); on a
// row-level query (scatter) there's nothing to aggregate, so they test each row's value.
export function measureConditions(filters: Filter[], fields: Field[], rowLevel: boolean): Query {
  const conditions: string[] = [];
  const params: unknown[] = [];
  for (const filter of filters) {
    const field = fields.find((f) => f.name === filter.field);
    if (!field || filter.kind !== "measure") continue;
    const value = rowLevel ? measureExpr(field) : aggExpr(filter.agg, field);
    if (filter.min !== null) {
      conditions.push(`${value} >= ?`);
      params.push(filter.min);
    }
    if (filter.max !== null) {
      conditions.push(`${value} <= ?`);
      params.push(filter.max);
    }
  }
  return { sql: conditions.join(" AND "), params };
}

// "HAVING a AND b", or "" when there's nothing to test
export function having(conditions: Query): string {
  if (conditions.sql === "") return "";
  return `HAVING ${conditions.sql}`;
}

// Joins WHERE conditions, skipping empty ones: [] -> "", ["a", "b"] -> "WHERE a AND b"
export function where(conditions: string[]): string {
  const present = conditions.filter((c) => c !== "");
  if (present.length === 0) return "";
  return `WHERE ${present.join(" AND ")}`;
}
