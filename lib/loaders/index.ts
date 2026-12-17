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

// The data source's connections, as in Tableau: every file brought in, on the canvas or not, in
// the order it came. Each is kept as the File itself, which autosave stores; an Excel file's
// parsed workbook is kept by excel.ts as well. All of it lives in this tab's memory.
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
  keptFiles.set(file.name, file);
  if (isExcelName(file.name)) {
    const rows = await readExcelRows(file);
    return openRows(file.name, firstSheetName(file.name), rows);
  }
  return openPlainFile(file);
}

function openPlainFile(file: File): Promise<Opened> {
  if (extensionOf(file.name) === "csv") return openCsv(file);
  return readJsonRows(file).then((rows) => openRows(file.name, file.name, rows));
}

// A name no connection has yet: "sales.csv", then "sales (1).csv", "sales (2).csv"…
function freeFileName(fileName: string): string {
  const taken = connectionTables();
  if (!taken.has(fileName)) return fileName;
  const dot = fileName.lastIndexOf(".");
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  const ext = dot > 0 ? fileName.slice(dot) : "";
  let copy = 1;
  while (taken.has(`${base} (${copy})${ext}`)) copy += 1;
  return `${base} (${copy})${ext}`;
}

// Lists a file as a connection without putting anything on the canvas, renamed if another
// connection has its name. Returns the name it's listed under and its tables: an Excel file's
// sheets, or the file itself for CSV and JSON.
export async function connectFile(picked: File): Promise<{ fileName: string; tables: string[] }> {
  const ext = extensionOf(picked.name);
  if (ext !== "csv" && ext !== "json" && !isExcelName(picked.name)) {
    throw new Error(`Unsupported file type: .${ext}`);
  }
  const fileName = freeFileName(picked.name);
  // The name travels with the File: it names the CSV or JSON table and keys the workbook
  const file = fileName === picked.name ? picked : new File([picked], fileName);
  if (isExcelName(fileName)) {
    const sheets = await openExcelWorkbook(file);
    keptFiles.set(fileName, file);
    return { fileName, tables: sheets };
  }
  keptFiles.set(fileName, file);
  return { fileName, tables: [fileName] };
}

// Brings back the Sources pane of a saved workbook: each file under its saved name, no numbering
export async function restoreConnections(files: File[]): Promise<void> {
  forgetConnections();
  for (const file of files) {
    if (isExcelName(file.name)) await openExcelWorkbook(file);
    keptFiles.set(file.name, file);
  }
}

// Every connection and its tables, in the order they were brought in
export function connectionTables(): Map<string, string[]> {
  const sheets = openWorkbookSheets();
  const tables = new Map<string, string[]>();
  for (const fileName of keptFiles.keys()) {
    tables.set(fileName, sheets.get(fileName) ?? [fileName]);
  }
  return tables;
}

// The connections' files, in order, for autosave to store
export function connectionFiles(): File[] {
  return [...keptFiles.values()];
}

// Adds a file to the open data source as another table; an Excel file adds its first sheet.
// The file becomes a connection, so it stays listed after its table leaves the canvas.
export async function addFile(file: File): Promise<Opened> {
  const { fileName, tables } = await connectFile(file);
  return addConnectedTable(fileName, tables[0]);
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
