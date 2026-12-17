import type { Opened } from "../duckdb/load";
import { addCsv, addRows, openCsv, openRows } from "../duckdb/load";
import { readJsonRows } from "./json";
import { forgetExcelWorkbooks, openWorkbookSheets, readExcelRows, readOpenSheet } from "./excel";

// Opens a file as a new data source; an Excel file opens its first sheet
export async function loadFile(file: File): Promise<Opened> {
  const ext = file.name.split(".").pop()?.toLowerCase();

  switch (ext) {
    case "csv":
      forgetExcelWorkbooks();
      return openCsv(file);
    case "json":
      forgetExcelWorkbooks();
      return openRows(file.name, file.name, await readJsonRows(file));
    case "xlsx":
    case "xls": {
      forgetExcelWorkbooks();
      const rows = await readExcelRows(file);
      return openRows(file.name, firstSheetName(file.name), rows);
    }
    default:
      throw new Error(`Unsupported file type: .${ext}`);
  }
}

// Adds a file to the open data source as another table; an Excel file adds its first sheet
export async function addFile(file: File): Promise<Opened> {
  const ext = file.name.split(".").pop()?.toLowerCase();

  switch (ext) {
    case "csv":
      return addCsv(file);
    case "json":
      return addRows(file.name, await readJsonRows(file));
    case "xlsx":
    case "xls": {
      const rows = await readExcelRows(file);
      return addRows(firstSheetName(file.name), rows, file.name);
    }
    default:
      throw new Error(`Unsupported file type: .${ext}`);
  }
}

// Replaces the data source with another sheet of an Excel file already opened or added
export function loadExcelSheet(fileName: string, sheetName: string): Promise<Opened> {
  return openRows(fileName, sheetName, readOpenSheet(fileName, sheetName));
}

// Adds another sheet of an Excel file already opened or added as a table
export function addExcelSheet(fileName: string, sheetName: string): Promise<Opened> {
  return addRows(sheetName, readOpenSheet(fileName, sheetName), fileName);
}

// readExcelRows has just read this file's first sheet
function firstSheetName(fileName: string): string {
  const names = openWorkbookSheets().get(fileName);
  if (!names || names.length === 0) throw new Error(`${fileName} has no sheets.`);
  return names[0];
}
