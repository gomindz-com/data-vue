"use client";

import { type DataSource, subtreeIds } from "@/lib/dataSource";
import type { Sheet } from "@/lib/spec";
import type { Dataset } from "@/lib/types";
import { sheetsUsingFields, useWorkspace } from "@/store/useWorkspace";

type Workbook = { dataset: Dataset | null; dataSource: DataSource | null; sheets: Sheet[] };

// What taking a table out of the view would break, in words, as Tableau warns before it does it.
// The tables below it in the tree leave the view with it. inUse: some sheet would lose a field.
export function removalWarning(workbook: Workbook, tableId: string) {
  const { dataset, dataSource: source, sheets } = workbook;
  if (!source) return { text: "", inUse: false };

  const names = new Set<string>();
  for (const id of subtreeIds(source, tableId)) {
    const table = source.tables.find((t) => t.id === id);
    if (table) names.add(table.name);
  }
  const fields = new Set<string>();
  for (const field of dataset?.fields ?? []) {
    if (field.table && names.has(field.table)) fields.add(field.name);
  }

  const using = sheetsUsingFields(sheets, fields);
  const tables = names.size > 1 ? "its fields and those of the tables below it" : "its fields";
  if (using.length === 0) return { text: `No sheet uses ${tables}.`, inUse: false };
  const list =
    using.length === 1 ? using[0] : `${using.slice(0, -1).join(", ")} and ${using.at(-1)}`;
  const verb = using.length === 1 ? "uses" : "use";
  const text = `${list} ${verb} ${tables}. They'll be taken off, and undo can't bring them back.`;
  return { text, inUse: true };
}

export function useRemovalWarning(tableId: string): string {
  const dataset = useWorkspace((s) => s.dataset);
  const dataSource = useWorkspace((s) => s.dataSource);
  const sheets = useWorkspace((s) => s.sheets);
  return removalWarning({ dataset, dataSource, sheets }, tableId).text;
}
