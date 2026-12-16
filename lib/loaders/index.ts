import type { Dataset } from "../types";
import { loadCsvTable, loadRowsTable } from "../duckdb/load";
import { readJsonRows } from "./json";
import { forgetExcelWorkbook, readExcelRows, readOpenSheet, setActiveSheet } from "./excel";

export async function loadFile(file: File): Promise<Dataset> {
  const ext = file.name.split(".").pop()?.toLowerCase();

  switch (ext) {
    case "csv":
      forgetExcelWorkbook();
      return loadCsvTable(file);
    case "json":
      forgetExcelWorkbook();
      return loadRowsTable(file.name, await readJsonRows(file));
    case "xlsx":
    case "xls":
      return loadRowsTable(file.name, await readExcelRows(file));
    default:
      throw new Error(`Unsupported file type: .${ext}`);
  }
}

// Replaces the "data" table with another sheet of the open Excel workbook
export async function loadExcelSheet(fileName: string, sheetName: string): Promise<Dataset> {
  const dataset = await loadRowsTable(fileName, readOpenSheet(sheetName));
  setActiveSheet(sheetName);
  return dataset;
}
