// Date bucket keys come from SQL (lib/query/sql.ts bucketExpr); this turns them into axis text.
// Values: "2026", "2026-04" (a month, or the quarter it starts), "2026-01-05".
// Weeks: "2026-01-05", the Monday they start on. Parts: "2" (quarter), "09" (month),
// "05" (day of the month), "07" (ISO week), "1" (weekday, Monday).

import type { DateGrain } from "../spec";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function formatBucket(key: string, grain: DateGrain): string {
  if (grain === "quarter-part") return `Q${key}`;
  if (grain === "week-part") return `Week ${Number(key)}`;
  if (grain === "weekday-part") return WEEKDAYS[Number(key) - 1] ?? key;
  if (grain === "month-part") return MONTH_NAMES[Number(key) - 1] ?? key;
  if (grain === "day-part") return String(Number(key));

  const [y, m, d] = key.split("-");
  if (!m) return y ?? key;
  const month = MONTHS[Number(m) - 1];
  if (!month) return key;
  if (grain === "quarter") return `Q${Math.floor((Number(m) - 1) / 3) + 1} ${y}`;
  if (grain === "month" || !d) return `${month} ${y}`;
  if (grain === "week") return `Week of ${Number(d)} ${month} ${y}`;
  return `${Number(d)} ${month} ${y}`;
}
