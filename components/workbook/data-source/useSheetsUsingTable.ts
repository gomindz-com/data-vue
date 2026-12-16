"use client";

import { sheetsUsingFields, useWorkspace } from "@/store/useWorkspace";

// What taking a table's fields away would break, in words, as Tableau warns before it does it
export function useRemovalWarning(tableName: string): string {
  const dataset = useWorkspace((s) => s.dataset);
  const sheets = useWorkspace((s) => s.sheets);
  const fields = new Set<string>();
  for (const field of dataset?.fields ?? []) {
    if (field.table === tableName) fields.add(field.name);
  }
  const using = sheetsUsingFields(sheets, fields);
  if (using.length === 0) return "No sheet uses its fields.";
  const list =
    using.length === 1 ? using[0] : `${using.slice(0, -1).join(", ")} and ${using.at(-1)}`;
  const verb = using.length === 1 ? "uses" : "use";
  return `${list} ${verb} its fields. They'll be taken off, and undo can't bring them back.`;
}
