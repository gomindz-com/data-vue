"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IconAlertTriangle, IconCircleCheck, IconLink, IconX } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { DataSource } from "@/lib/dataSource";
import { checkRelationship } from "@/lib/duckdb/load";
import { useWorkspace } from "@/store/useWorkspace";
import RelationshipKeys, { type KeyPair } from "./RelationshipKeys";
import { useRemovalWarning } from "./useSheetsUsingTable";

type Props = { source: DataSource; tableId: string; version: number; onClose: () => void };

// Tableau's "Edit relationship": which fields match, checked against the data before it's saved
export default function RelationshipPanel({ source, tableId, version, onClose }: Props) {
  const relateTable = useWorkspace((s) => s.relateTable);
  const unrelateTable = useWorkspace((s) => s.unrelateTable);
  const main = source.tables[0];
  const lookup = source.tables.find((t) => t.id === tableId);
  const existing = source.relationships.find((r) => r.tableId === tableId);

  // A field with the same name on both sides is the likely key, as in Tableau
  const [pairs, setPairs] = useState<KeyPair[]>(() => {
    if (existing) return existing.keys;
    const suggested: KeyPair[] = [];
    for (const field of lookup?.fields ?? []) {
      const match = main.fields.find((f) => f.name.toLowerCase() === field.name.toLowerCase());
      if (match) suggested.push({ main: match.name, lookup: field.name });
    }
    if (suggested.length === 0) return [{ main: "", lookup: "" }];
    return suggested.slice(0, 1);
  });
  const [saving, setSaving] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const warning = useRemovalWarning(lookup?.name ?? "");

  const complete = pairs.every((p) => p.main !== "" && p.lookup !== "");
  const relationship = { tableId, keys: pairs };
  const checked = useQuery({
    queryKey: ["duckdb", version, "relationship-check", relationship],
    queryFn: () => checkRelationship(relationship),
    enabled: complete,
  });
  if (!lookup) return null;

  async function run(action: () => Promise<void>, done: string) {
    setSaving(true);
    try {
      await action();
      toast.success(done);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change the relationship");
    } finally {
      setSaving(false);
    }
  }

  const problem = checked.data?.problem ?? null;
  const unmatched = checked.data?.unmatched ?? 0;
  const canSave = complete && checked.data !== undefined && problem === null && !saving;

  return (
    <section aria-label="Edit relationship" className="min-h-0 flex-1 overflow-auto bg-pane p-6">
      <div className="mx-auto max-w-2xl space-y-5 rounded-lg border bg-background p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <IconLink className="size-5 text-dimension" />
          <h2 className="text-base font-semibold">
            {main.name} and {lookup.name}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ml-auto grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted"
          >
            <IconX className="size-4" />
          </button>
        </div>
        <p className="text-sm text-muted-foreground">
          Each {main.name} row gets the {lookup.name} row whose fields match. {lookup.name}&apos;s
          fields then appear in every worksheet.
        </p>

        <RelationshipKeys main={main} lookup={lookup} pairs={pairs} onChange={setPairs} />

        <div role="status" className="min-h-10 text-sm">
          {complete && checked.isFetching && <p className="text-muted-foreground">Checking…</p>}
          {problem && (
            <p className="flex gap-2 text-destructive">
              <IconAlertTriangle className="size-4 shrink-0" />
              {problem}
            </p>
          )}
          {checked.data && !problem && !checked.isFetching && (
            <p className="flex gap-2">
              <IconCircleCheck className="size-4 shrink-0 text-dimension" />
              {unmatched === 0
                ? `Every ${main.name} row matches a ${lookup.name} row.`
                : `${unmatched.toLocaleString()} of ${main.rowCount.toLocaleString()} ${main.name} rows have no matching ${lookup.name} row. They stay, with ${lookup.name}'s fields empty.`}
            </p>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            disabled={!canSave}
            onClick={() =>
              run(() => relateTable(relationship), `${main.name} and ${lookup.name} are related`)
            }
          >
            {existing ? "Save" : "Relate"}
          </Button>
          {existing && !confirmingRemove && (
            <Button variant="outline" disabled={saving} onClick={() => setConfirmingRemove(true)}>
              Remove relationship
            </Button>
          )}
        </div>
        {confirmingRemove && (
          <div role="alert" className="space-y-2 rounded-md border border-destructive/50 p-3">
            <p className="text-sm">{warning}</p>
            <div className="flex gap-2">
              <Button
                variant="destructive"
                size="sm"
                disabled={saving}
                onClick={() =>
                  run(() => unrelateTable(tableId), `${lookup.name} is no longer related`)
                }
              >
                Remove relationship
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmingRemove(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
