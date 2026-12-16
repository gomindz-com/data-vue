// Reads Excel workbooks. The first sheet loads on open; the workbook is kept so its other
// sheets can load later without picking the file again. cellDates: true makes Excel dates real dates.

import * as XLSX from "xlsx";
import type { Row } from "../types";

const pad = (n: number) => String(n).padStart(2, "0");

// The last workbook opened. Lives only in this tab's memory: after a refresh the file has to be
// opened again before another sheet can load.
let openWorkbook: { fileName: string; workbook: XLSX.WorkBook; activeSheet: string } | null = null;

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
  const firstSheet = workbook.SheetNames[0];
  openWorkbook = { fileName: file.name, workbook, activeSheet: firstSheet };
  return sheetRows(workbook, firstSheet);
}

// Rows of another sheet in the open workbook. The caller marks it active once it has loaded.
export function readOpenSheet(sheetName: string): Row[] {
  if (!openWorkbook || !openWorkbook.workbook.SheetNames.includes(sheetName)) {
    throw new Error(`Open the Excel file again to load the sheet "${sheetName}".`);
  }
  return sheetRows(openWorkbook.workbook, sheetName);
}

export function setActiveSheet(sheetName: string) {
  if (openWorkbook) openWorkbook.activeSheet = sheetName;
}

// The sheets of the workbook behind this data source, or null if it isn't in memory
export function openExcelSheets(fileName: string): { names: string[]; active: string } | null {
  if (!openWorkbook || openWorkbook.fileName !== fileName) return null;
  return { names: openWorkbook.workbook.SheetNames, active: openWorkbook.activeSheet };
}

// A CSV or JSON replaced the workbook: let it be garbage collected
export function forgetExcelWorkbook() {
  openWorkbook = null;
}
