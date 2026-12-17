// Reads Excel workbooks. The first sheet loads on open; the workbook is kept so its other
// sheets can load later without picking the file again. cellDates: true makes Excel dates real dates.

import * as XLSX from "xlsx";
import type { Row } from "../types";

const pad = (n: number) => String(n).padStart(2, "0");

// Every workbook in the data source, by file name. Lives only in this tab's memory: after a
// refresh the file has to be opened again before another sheet can load.
const openWorkbooks = new Map<string, XLSX.WorkBook>();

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

// Reads the workbook into memory and names its sheets; none of them is loaded yet
export async function openExcelWorkbook(file: File): Promise<string[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  openWorkbooks.set(file.name, workbook);
  return workbook.SheetNames;
}

export async function readExcelRows(file: File): Promise<Row[]> {
  const [first] = await openExcelWorkbook(file);
  return readOpenSheet(file.name, first);
}

// Rows of another sheet in an Excel file already opened or added
export function readOpenSheet(fileName: string, sheetName: string): Row[] {
  const workbook = openWorkbooks.get(fileName);
  if (!workbook || !workbook.SheetNames.includes(sheetName)) {
    throw new Error(`Open ${fileName} again to load the sheet "${sheetName}".`);
  }
  return sheetRows(workbook, sheetName);
}

// The sheets of every Excel file in memory, by file name
export function openWorkbookSheets(): Map<string, string[]> {
  const sheets = new Map<string, string[]>();
  for (const [fileName, workbook] of openWorkbooks) sheets.set(fileName, workbook.SheetNames);
  return sheets;
}

// A new data source: the old one's workbooks can be garbage collected
export function forgetExcelWorkbooks() {
  openWorkbooks.clear();
}
