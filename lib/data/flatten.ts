// Real JSON is often nested. This turns { customer: { name: "Awa" } } into a flat column called customer.name.

import type { Row } from "../types";

export function flattenObject(
  obj: Record<string, unknown>,
  prefix = ""
): Row {
  const result: Row = {};

  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;

    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value as Record<string, unknown>, path));
    } else if (Array.isArray(value)) {
      result[path] = JSON.stringify(value); // keep arrays as text for now
    } else {
      result[path] = value;
    }
  }

  return result;
}