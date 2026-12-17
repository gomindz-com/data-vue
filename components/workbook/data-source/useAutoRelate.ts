"use client";

import { toast } from "sonner";
import { parentOf, suggestKey } from "@/lib/dataSource";
import { checkRelationship } from "@/lib/duckdb/load";
import { useWorkspace } from "@/store/useWorkspace";

// After a table is added: when it shares a field name with the card it hangs from and the data
// agrees, relate them on it straight away, as Tableau does. Otherwise ask, with the dialog.
export function useAutoRelate(ask: (tableId: string, parentId?: string) => void) {
  const relateTable = useWorkspace((s) => s.relateTable);

  return async function relateOrAsk(tableId: string, droppedOn?: string) {
    const source = useWorkspace.getState().dataSource;
    const child = source?.tables.find((t) => t.id === tableId);
    if (!source || !child) return;
    const parentId = droppedOn ?? parentOf(source, child) ?? source.tables[0].id;
    const parent = source.tables.find((t) => t.id === parentId);
    const key = parent ? suggestKey(parent, child) : null;
    if (!parent || !key) {
      ask(tableId, droppedOn);
      return;
    }

    const draft = { parentId, tableId, keys: [key] };
    try {
      const checked = await checkRelationship(draft);
      if (checked.problem) {
        ask(tableId, droppedOn);
        return;
      }
      await relateTable(draft);
      toast.success(`Related ${child.name} to ${parent.name} on ${key.child}`);
    } catch {
      ask(tableId, droppedOn);
    }
  };
}
