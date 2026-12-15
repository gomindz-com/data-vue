import type { Dataset } from "../types";
import { loadCsvTable, loadRowsTable } from "../duckdb/load";
import { readJsonRows } from "./json";
import { readExcelRows } from "./excel";

export async function loadFile(file: File): Promise<Dataset> {
  const ext = file.name.split(".").pop()?.toLowerCase();

  switch (ext) {
    case "csv":
      return loadCsvTable(file);
    case "json":
      return loadRowsTable(file.name, await readJsonRows(file));
    case "xlsx":
    case "xls":
      return loadRowsTable(file.name, await readExcelRows(file));
    default:
      throw new Error(`Unsupported file type: .${ext}`);
  }
}
