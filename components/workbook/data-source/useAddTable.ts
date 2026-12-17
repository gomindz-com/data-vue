"use client";

import { useState } from "react";
import { toast } from "sonner";
import { placeTable } from "@/lib/duckdb/load";
import { addConnectedTable, addFile } from "@/lib/loaders";
import { useWorkspace } from "@/store/useWorkspace";

// Drag type for a connection's table (an Excel sheet, or a CSV or JSON file), dragged from the
// left pane onto the canvas. The data is JSON: which file, and which of its tables, since two
// files can have sheets with the same name.
export const SHEET_DRAG_TYPE = "application/x-datavue-excel-sheet";
export type SheetDrag = { file: string; sheet: string };

export function readSheetDrag(data: string): SheetDrag | null {
  if (!data) return null;
  const parsed: unknown = JSON.parse(data);
  if (typeof parsed !== "object" || parsed === null) return null;
  if (!("file" in parsed) || !("sheet" in parsed)) return null;
  if (typeof parsed.file !== "string" || typeof parsed.sheet !== "string") return null;
  return { file: parsed.file, sheet: parsed.sheet };
}

type OnAdded = (tableId: string, parentId: string | undefined) => void | Promise<void>;
// inlineErrors: the caller shows `failed` itself instead of a toast
type Options = { inlineErrors?: boolean };

// Adds a sheet or a file to the data source as a new table. `adding` names the one loading;
// onAdded gets the new table's id, so the canvas can open its relationship straight away. With
// parentId the table is placed under that card before the canvas sees it, so it doesn't jump.
export function useAddTable(onAdded?: OnAdded, options: Options = {}) {
  const addTable = useWorkspace((s) => s.addTable);
  const [adding, setAdding] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ name: string; message: string } | null>(null);

  async function run(name: string, load: () => ReturnType<typeof addFile>, parentId?: string) {
    setAdding(name);
    setFailed(null);
    try {
      let opened = await load();
      const added = opened.source.tables[opened.source.tables.length - 1];
      if (parentId) opened = await placeTable(added.id, parentId);
      addTable(opened);
      if (onAdded) await onAdded(added.id, parentId);
    } catch (err) {
      const message = err instanceof Error ? err.message : `Could not add ${name}`;
      if (options.inlineErrors) setFailed({ name, message });
      else toast.error(message);
    } finally {
      setAdding(null);
    }
  }

  return {
    adding,
    failed,
    dismissFailed: () => setFailed(null),
    addSheet: (fileName: string, sheetName: string, parentId?: string) =>
      run(sheetName, () => addConnectedTable(fileName, sheetName), parentId),
    addFile: (file: File, parentId?: string) => run(file.name, () => addFile(file), parentId),
  };
}
