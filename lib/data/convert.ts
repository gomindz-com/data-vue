import type { FieldType } from "../types";

export const defaultRole = (type: FieldType) =>
  type === "number" ? ("measure" as const) : ("dimension" as const);

export function convertValue(v: unknown, to: FieldType): unknown {
  if (v === null || v === undefined || v === "") return null;

  switch (to) {
    case "number": {
      const n = typeof v === "number" ? v : Number(String(v).replace(/,/g, ""));
      return Number.isNaN(n) ? null : n;
    }
    case "text":
      return v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
    case "date": {
      const d = v instanceof Date ? v : new Date(String(v));
      return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
    }
    case "boolean": {
      const s = String(v).toLowerCase();
      if (["true", "1", "yes"].includes(s)) return true;
      if (["false", "0", "no"].includes(s)) return false;
      return null;
    }
  }
}