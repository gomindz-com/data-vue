import type { Opened } from "../duckdb/load";
import { addCsv, addRows, openCsv, openRows } from "../duckdb/load";
import { readJsonRows } from "./json";
import {
  forgetExcelWorkbooks,
  openExcelWorkbook,
  openWorkbookSheets,
  readExcelRows,
  readOpenSheet,
} from "./excel";

// The data source's connections, as in Tableau: every file brought in, on the canvas or not.
// Excel workbooks are kept by excel.ts; CSV and JSON files are kept here as the File itself.
// Both live only in this tab's memory.
const keptFiles = new Map<string, File>();

function extensionOf(fileName: string) {
  return fileName.split(".").pop()?.toLowerCase();
}

function isExcelName(fileName: string) {
  const ext = extensionOf(fileName);
  return ext === "xlsx" || ext === "xls";
}

// A new data source: the old one's connections can be garbage collected
function forgetConnections() {
  forgetExcelWorkbooks();
  keptFiles.clear();
}

// Opens a file as a new data source; an Excel file opens its first sheet
export async function loadFile(file: File): Promise<Opened> {
  const ext = extensionOf(file.name);
  if (ext !== "csv" && ext !== "json" && !isExcelName(file.name)) {
    throw new Error(`Unsupported file type: .${ext}`);
  }
  forgetConnections();
  if (isExcelName(file.name)) {
    const rows = await readExcelRows(file);
    return openRows(file.name, firstSheetName(file.name), rows);
  }
  keptFiles.set(file.name, file);
  return openPlainFile(file);
}

function openPlainFile(file: File): Promise<Opened> {
  if (extensionOf(file.name) === "csv") return openCsv(file);
  return readJsonRows(file).then((rows) => openRows(file.name, file.name, rows));
}

// Lists a file as a connection without putting anything on the canvas. Returns its tables: an
// Excel file's sheets, or the file itself for CSV and JSON.
export async function connectFile(file: File): Promise<string[]> {
  const ext = extensionOf(file.name);
  if (isExcelName(file.name)) return openExcelWorkbook(file);
  if (ext !== "csv" && ext !== "json") throw new Error(`Unsupported file type: .${ext}`);
  keptFiles.set(file.name, file);
  return [file.name];
}

// Every connection and its tables, in the order they were brought in
export function connectionTables(): Map<string, string[]> {
  const tables = openWorkbookSheets();
  for (const fileName of keptFiles.keys()) tables.set(fileName, [fileName]);
  return tables;
}

// Adds a file to the open data source as another table; an Excel file adds its first sheet.
// The file becomes a connection, so it stays listed after its table leaves the canvas.
export async function addFile(file: File): Promise<Opened> {
  const [first] = await connectFile(file);
  return addConnectedTable(file.name, first);
}

// Adds one table of a connection: a sheet of an Excel file, or a CSV or JSON file
export async function addConnectedTable(fileName: string, tableName: string): Promise<Opened> {
  if (isExcelName(fileName)) {
    return addRows(tableName, readOpenSheet(fileName, tableName), fileName);
  }
  const file = keptFile(fileName);
  if (extensionOf(fileName) === "csv") return addCsv(file);
  return addRows(file.name, await readJsonRows(file));
}

// Replaces the data source with one table of a connection. The connections stay listed.
export function loadConnectedTable(fileName: string, tableName: string): Promise<Opened> {
  if (isExcelName(fileName)) {
    return openRows(fileName, tableName, readOpenSheet(fileName, tableName));
  }
  return openPlainFile(keptFile(fileName));
}

function keptFile(fileName: string): File {
  const file = keptFiles.get(fileName);
  if (!file) throw new Error(`Open ${fileName} again to use it.`);
  return file;
}

// readExcelRows has just read this file's first sheet
function firstSheetName(fileName: string): string {
  const names = openWorkbookSheets().get(fileName);
  if (!names || names.length === 0) throw new Error(`${fileName} has no sheets.`);
  return names[0];
}
