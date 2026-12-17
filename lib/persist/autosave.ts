// Writes the workbook to IndexedDB (docs/AUTOSAVE_PLAN.md). Tables go first, then the original
// files, then the workbook record, so the record never points at something not yet saved.

import type { DataSource, SourceTable } from "../dataSource";
import { exportTable } from "../duckdb/load";
import { connectionFiles } from "../loaders";
import { deleteItem, getItem, keysWithPrefix, putItem } from "./idb";
import {
  fileKey,
  readSaved,
  SAVE_VERSION,
  type SavedWorkbook,
  tableKey,
  WORKBOOK_KEY,
} from "./saved";

// What the store holds that a save needs
export type WorkbookSnapshot = Pick<
  SavedWorkbook,
  "fieldFormats" | "sheets" | "dashboards" | "activeSheetId" | "activeDashboardId"
> & { workbookId: string; dataSource: DataSource };

// A table's export only goes stale when its columns or rows change: a new role or a pill move
// leaves the Parquet as it was
function signatureOf(table: SourceTable): string {
  const columns = table.fields.map((f) => `${f.name}:${f.type}`).join(",");
  return `${columns}|${table.rowCount}`;
}

// File blobs this tab already wrote for the workbook on disk; files never change once added
const savedFileKeys = new Set<string>();

// After a restore: these files came back from disk, so they're saved already
export function markFilesSaved(workbookId: string, fileNames: string[]) {
  savedFileKeys.clear();
  for (const name of fileNames) savedFileKeys.add(fileKey(workbookId, name));
}

export async function saveWorkbook(snapshot: WorkbookSnapshot): Promise<void> {
  const { workbookId, dataSource } = snapshot;
  // Another tab may have saved its own workbook since: then nothing of ours is on disk to reuse
  const onDisk = readSaved(await getItem(WORKBOOK_KEY));
  const previous = onDisk?.id === workbookId ? onDisk : null;
  if (!previous) savedFileKeys.clear();

  const tables: Record<string, string> = {};
  for (const table of dataSource.tables) {
    const signature = signatureOf(table);
    if (previous?.tables[table.id] !== signature) {
      // Copied into a plain ArrayBuffer: Blob refuses a view that may sit on shared memory
      const bytes = new Uint8Array(await exportTable(table.id));
      await putItem(tableKey(workbookId, table.id), new Blob([bytes]));
    }
    tables[table.id] = signature;
  }

  const files = connectionFiles();
  for (const file of files) {
    const key = fileKey(workbookId, file.name);
    if (savedFileKeys.has(key)) continue;
    await putItem(key, file);
    savedFileKeys.add(key);
  }

  const record: SavedWorkbook = {
    version: SAVE_VERSION,
    id: workbookId,
    savedAt: Date.now(),
    dataSource,
    fieldFormats: snapshot.fieldFormats,
    sheets: snapshot.sheets,
    dashboards: snapshot.dashboards,
    activeSheetId: snapshot.activeSheetId,
    activeDashboardId: snapshot.activeDashboardId,
    connections: files.map((f) => f.name),
    tables,
  };
  await putItem(WORKBOOK_KEY, record);

  // Only now is anything else safe to drop: removed tables, and every older workbook's blobs
  const keep = new Set<string>();
  for (const tableId of Object.keys(tables)) keep.add(tableKey(workbookId, tableId));
  for (const file of files) keep.add(fileKey(workbookId, file.name));
  const stored = [...(await keysWithPrefix("table:")), ...(await keysWithPrefix("file:"))];
  for (const key of stored) {
    if (keep.has(key)) continue;
    await deleteItem(key);
    savedFileKeys.delete(key);
  }
}
