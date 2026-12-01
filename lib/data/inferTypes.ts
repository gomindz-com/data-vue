// This looks at the values in each column and decides its type.

import type { FieldType } from "../types";

const isEmpty = (v: unknown) => v === null || v === undefined || v === "";

const isDateValue = (v: unknown) =>
  v instanceof Date ||
  (typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}|^\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}/.test(v) &&
    !Number.isNaN(Date.parse(v)));

export function inferType(values: unknown[]): FieldType {
  const filled = values.filter((v) => !isEmpty(v));
  if (filled.length === 0) return "text";

  if (filled.every((v) => typeof v === "boolean")) return "boolean";
  if (filled.every((v) => typeof v === "number")) return "number";
  if (filled.every(isDateValue)) return "date";
  return "text";
}