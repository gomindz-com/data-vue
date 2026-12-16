import type { Row } from "../types";
import { flattenObject } from "../data/flatten";

function findRows(json: unknown): Record<string, unknown>[] {
  if (Array.isArray(json)) return json as Record<string, unknown>[];

  if (json && typeof json === "object") {
    const arrays = Object.values(json).filter(Array.isArray);
    if (arrays.length > 0) return arrays[0] as Record<string, unknown>[];
    return [json as Record<string, unknown>]; // a single object = one row
  }

  throw new Error("JSON must be an array or an object");
}

export async function readJsonRows(file: File): Promise<Row[]> {
  const text = await file.text();
  const json = JSON.parse(text);

  return findRows(json).map((item) => flattenObject(item as Record<string, unknown>));
}
