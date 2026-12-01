// Every loader (CSV, JSON, Excel) will call this, so they all produce the same Dataset.

import type { Dataset, Row } from "../types";
import { inferType } from "./inferTypes";

export function buildDataset(name: string, rows: Row[]): Dataset {
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  const fields = columns.map((col) => {
    const type = inferType(rows.map((r) => r[col]));
    return {
      name: col,
      type,
      role: type === "number" ? ("measure" as const) : ("dimension" as const),
    };
  });

  return { name, fields, rows };
}