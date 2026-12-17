"use client";

import { useState } from "react";
import { toast } from "sonner";
import { addExcelSheet, addFile } from "@/lib/loaders";
import { useWorkspace } from "@/store/useWorkspace";

// Drag type for a sheet of the open Excel file, dragged from the left pane onto the canvas
export const SHEET_DRAG_TYPE = "application/x-datavue-excel-sheet";

// Adds a sheet or a file to the data source as a new table. `adding` names the one loading;
// onAdded gets the new table's id, so the canvas can open its relationship straight away.
export function useAddTable(onAdded?: (tableId: string) => void | Promise<void>) {
  const addTable = useWorkspace((s) => s.addTable);
  const [adding, setAdding] = useState<string | null>(null);

  async function run(name: string, load: () => ReturnType<typeof addFile>) {
    setAdding(name);
    try {
      const opened = await load();
      addTable(opened);
      const added = opened.source.tables[opened.source.tables.length - 1];
      if (onAdded) await onAdded(added.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not add ${name}`);
    } finally {
      setAdding(null);
    }
  }

  return {
    adding,
    addSheet: (sheetName: string) => run(sheetName, () => addExcelSheet(sheetName)),
    addFile: (file: File) => run(file.name, () => addFile(file)),
  };
}
