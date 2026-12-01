import type { FieldType } from "../types";

export function formatCell(v: unknown, type: FieldType): string {
  if (v === null || v === undefined || v === "") return "";

  if (type === "number") {
    const n = Number(v);
    return Number.isNaN(n) ? String(v) : n.toLocaleString();
  }

  if (type === "date") {
    const d = v instanceof Date ? v : new Date(String(v));
    return Number.isNaN(d.getTime())
      ? String(v)
      : d.toLocaleDateString("en-GB", { timeZone: "UTC" });
  }

  return String(v);
}