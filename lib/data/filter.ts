// Dimension filters: keep only rows whose value is in the filter's include list.
// Values are compared as labels (toLabel), the same text the checklist shows.

import type { Row } from "../types";
import type { Filter } from "../spec";
import { toLabel } from "./aggregate";

export function distinctValues(rows: Row[], field: string): string[] {
  const values = new Set<string>();
  for (const row of rows) values.add(toLabel(row[field]));
  return [...values].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );
}

export function applyFilters(rows: Row[], filters: Filter[]): Row[] {
  if (filters.length === 0) return rows;
  const checks = filters.map((f) => ({
    field: f.field,
    include: new Set(f.include),
  }));
  return rows.filter((row) =>
    checks.every((c) => c.include.has(toLabel(row[c.field])))
  );
}
