// Date bucket keys ("2026", "2026-01", "2026-01-05") come from SQL (lib/query/sql.ts bucketExpr);
// this turns them into axis text.

import type { DateGrain } from "../spec";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatBucket(key: string, grain: DateGrain): string {
  const [y, m, d] = key.split("-");
  if (!m) return y ?? key;
  const month = MONTHS[Number(m) - 1];
  if (!month) return key;
  if (grain === "month" || !d) return `${month} ${y}`;
  return `${Number(d)} ${month} ${y}`;
}
