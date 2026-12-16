// Reads Excel workbooks. The first sheet loads on open; the workbook is kept so its other
// sheets can load later without picking the file again. cellDates: true makes Excel dates real dates.

import * as XLSX from "xlsx";
import type { Row } from "../types";

const pad = (n: number) => String(n).padStart(2, "0");

// The last workbook opened. Lives only in this tab's memory: after a refresh the file has to be
// opened again before another sheet can load.
let openWorkbook: { fileName: string; workbook: XLSX.WorkBook } | null = null;

function sheetRows(workbook: XLSX.WorkBook, sheetName: string): Row[] {
  const rows = XLSX.utils.sheet_to_json<Row>(workbook.Sheets[sheetName], { defval: null });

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

export async function readExcelRows(file: File): Promise<Row[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  openWorkbook = { fileName: file.name, workbook };
  return sheetRows(workbook, workbook.SheetNames[0]);
}

// Rows of another sheet in the open workbook
export function readOpenSheet(sheetName: string): Row[] {
  if (!openWorkbook || !openWorkbook.workbook.SheetNames.includes(sheetName)) {
    throw new Error(`Open the Excel file again to load the sheet "${sheetName}".`);
  }
  return sheetRows(openWorkbook.workbook, sheetName);
}

// The sheets of the last Excel file opened or added, or null when none is in memory
export function openWorkbookSheets(): { fileName: string; names: string[] } | null {
  if (!openWorkbook) return null;
  return { fileName: openWorkbook.fileName, names: openWorkbook.workbook.SheetNames };
}

// A CSV or JSON opened as a new data source: let the workbook be garbage collected
export function forgetExcelWorkbook() {
  openWorkbook = null;
}
