// It reads the first sheet. cellDates: true makes Excel dates come in as real dates.

import * as XLSX from "xlsx";
import type { Row } from "../types";

const pad = (n: number) => String(n).padStart(2, "0");

export async function readExcelRows(file: File): Promise<Row[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });

  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Row>(firstSheet, { defval: null });

  // Dates go to DuckDB as "2026-01-05" text, read in local time like the sheet shows them
  return rows.map((row) => {
    const out: Row = {};
    for (const [key, value] of Object.entries(row)) {
      if (value instanceof Date) {
        out[key] = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
      } else {
        out[key] = value;
      }
    }
    return out;
  });
}