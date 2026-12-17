// The workbook as autosave keeps it in IndexedDB (docs/AUTOSAVE_PLAN.md). The backend will store
// this same shape once workbooks are saved to an account.

import type { DataSource } from "../dataSource";
import type { Dashboard, Sheet } from "../spec";
import type { FieldFormat } from "../types";

// Bump when the shape of anything below changes (Sheet, ViewSpec, Dashboard, DataSource,
// FieldFormat): a save with another version is discarded, not upgraded
export const SAVE_VERSION = 1;

export type SavedWorkbook = {
  version: typeof SAVE_VERSION;
  id: string; // one per opened workbook; its table and file blobs are keyed by it
  savedAt: number;
  dataSource: DataSource;
  fieldFormats: Record<string, FieldFormat>;
  sheets: Sheet[];
  dashboards: Dashboard[];
  activeSheetId: string;
  activeDashboardId: string | null;
  connections: string[]; // file names in the Sources pane, in order
  tables: Record<string, string>; // tableId → signature of the Parquet export saved for it
};

// IndexedDB keys. Blobs carry the workbook id, so two tabs saving in turn never mix tables.
export const WORKBOOK_KEY = "workbook";
export const tableKey = (workbookId: string, tableId: string) => `table:${workbookId}:${tableId}`;
export const fileKey = (workbookId: string, fileName: string) => `file:${workbookId}:${fileName}`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The saved workbook, or null when there is none or it can't be trusted: another version, or a
// required part missing. The parts inside (sheets, specs) are trusted at the right version.
export function readSaved(value: unknown): SavedWorkbook | null {
  if (!isRecord(value)) return null;
  if (value.version !== SAVE_VERSION) return null;
  if (typeof value.id !== "string" || typeof value.savedAt !== "number") return null;
  if (typeof value.activeSheetId !== "string") return null;
  const activeDashboard = value.activeDashboardId;
  if (activeDashboard !== null && typeof activeDashboard !== "string") return null;

  const source = value.dataSource;
  if (!isRecord(source) || !Array.isArray(source.tables) || source.tables.length === 0) {
    return null;
  }
  if (!Array.isArray(source.relationships)) return null;
  if (!Array.isArray(value.sheets) || value.sheets.length === 0) return null;
  if (!Array.isArray(value.dashboards)) return null;
  if (!isRecord(value.fieldFormats) || !isRecord(value.tables)) return null;
  const connections = value.connections;
  if (!Array.isArray(connections) || !connections.every((c) => typeof c === "string")) {
    return null;
  }
  // Checked above as far as restore relies on it; IndexedDB gives no static type to narrow from
  return value as SavedWorkbook;
}
