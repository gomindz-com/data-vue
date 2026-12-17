// Brings the autosaved workbook back after a refresh (docs/AUTOSAVE_PLAN.md, step 4)

import { type Opened, restoreSource } from "../duckdb/load";
import { restoreConnections } from "../loaders";
import { markFilesSaved } from "./autosave";
import { deleteItem, getItem, keysWithPrefix } from "./idb";
import { fileKey, readSaved, type SavedWorkbook, tableKey, WORKBOOK_KEY } from "./saved";

export type SavedSummary = { name: string; savedAt: number };

// What the start page's Continue card shows, or null when there's nothing usable to continue
export async function savedSummary(): Promise<SavedSummary | null> {
  const saved = readSaved(await getItem(WORKBOOK_KEY));
  if (!saved) return null;
  return { name: saved.dataSource.name, savedAt: saved.savedAt };
}

// null when nothing is saved. Throws when a save is there but can't be brought back whole.
export async function loadSavedWorkbook(): Promise<{
  saved: SavedWorkbook;
  opened: Opened;
} | null> {
  const value = await getItem(WORKBOOK_KEY);
  if (value === undefined) return null;
  const saved = readSaved(value);
  if (!saved) throw new Error("it was saved by another version of Datavue");

  const buffers = new Map<string, Uint8Array>();
  for (const table of saved.dataSource.tables) {
    const blob = await getItem(tableKey(saved.id, table.id));
    if (!(blob instanceof Blob)) throw new Error(`the data for ${table.name} is missing`);
    buffers.set(table.id, new Uint8Array(await blob.arrayBuffer()));
  }

  const files: File[] = [];
  for (const name of saved.connections) {
    const file = await getItem(fileKey(saved.id, name));
    if (!(file instanceof File)) throw new Error(`the file ${name} is missing`);
    files.push(file);
  }

  const opened = await restoreSource(saved.dataSource, buffers);
  await restoreConnections(files);
  // The files are on disk already: the first autosave after a restore needn't write them again
  markFilesSaved(saved.id, saved.connections);
  return { saved, opened };
}

// Deletes the saved workbook and everything it points at
export async function discardSaved(): Promise<void> {
  for (const key of await keysWithPrefix("")) await deleteItem(key);
}
