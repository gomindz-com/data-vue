// Every loader (CSV, JSON, Excel) calls this, so they all produce the same Dataset.

import type { Dataset, Row } from "../types";
import { inferType } from "./inferTypes";
import { convertValue, defaultRole } from "./convert";

// Papa Parse puts the surplus cells of a too-long CSV row here; they have no header
const PAPA_EXTRA = "__parsed_extra";

export function buildDataset(name: string, rows: Row[]): Dataset {
  // Every key seen in any row, in first-seen order: a blank cell in row 1 (or a JSON
  // object missing a key) must not drop the whole column
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter(
    (c) => c !== PAPA_EXTRA
  );
  if (rows.length === 0 || columns.length === 0) {
    throw new Error(`${name} has no rows of data to chart.`);
  }

  const fields = columns.map((col) => {
    const type = inferType(rows.map((r) => r[col]));
    return { name: col, type, role: defaultRole(type) };
  });

  // Numbers written as text ("1,200.50") become real numbers so they can be summed
  const numberColumns = fields.filter((f) => f.type === "number").map((f) => f.name);
  const needsCleaning = rows.some(
    (r) => PAPA_EXTRA in r || numberColumns.some((c) => typeof r[c] === "string")
  );
  const cleanRows = needsCleaning
    ? rows.map((r) => {
        const row: Row = {};
        for (const c of columns) {
          row[c] = numberColumns.includes(c) ? convertValue(r[c], "number") : r[c];
        }
        return row;
      })
    : rows;

  return { name, fields, rows: cleanRows };
}
