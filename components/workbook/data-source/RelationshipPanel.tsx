"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { type DataSource, parentOf, type SourceTable, subtreeIds } from "@/lib/dataSource";
import { checkRelationship } from "@/lib/duckdb/load";
import { useWorkspace } from "@/store/useWorkspace";
import RelationshipKeys, { type KeyPair } from "./RelationshipKeys";
import ParentChoice from "./ParentChoice";
import RelationshipHeader from "./RelationshipHeader";
import RelationshipStatus from "./RelationshipStatus";
import RemoveRelationship from "./RemoveRelationship";

type Props = {
  source: DataSource;
  tableId: string;
  parentId?: string; // the card the table was dropped on, or the line clicked
  version: number;
  onClose: () => void;
};

// A field with the same name on both sides is the likely key, as in Tableau
function suggestKeys(parent: SourceTable, child: SourceTable): KeyPair[] {
  for (const field of child.fields) {
    const match = parent.fields.find((f) => f.name.toLowerCase() === field.name.toLowerCase());
    if (match) return [{ parent: match.name, child: field.name }];
  }
  return [{ parent: "", child: "" }];
}

// Tableau's "Edit relationship", in a dialog over the canvas: which table this one hangs from
// and which fields match, checked against the data before it's saved
export default function RelationshipPanel(props: Props) {
  const { source, tableId, version, onClose } = props;
  const relateTable = useWorkspace((s) => s.relateTable);
  const unrelateTable = useWorkspace((s) => s.unrelateTable);
  const main = source.tables[0];
  const child = source.tables.find((t) => t.id === tableId);
  const existing = source.relationships.find((r) => r.tableId === tableId);

  // Any other card, except the tables hanging below this one
  const below = subtreeIds(source, tableId);
  const parents = source.tables.filter((t) => !below.has(t.id));

  const [parentId, setParentId] = useState(() => {
    // The card it was dropped or moved onto, else where it's related now
    if (props.parentId && parents.some((t) => t.id === props.parentId)) return props.parentId;
    if (existing) return existing.parentId;
    // Otherwise the card it hangs from on the canvas
    return (child && parentOf(source, child)) ?? main.id;
  });
  const parent = parents.find((t) => t.id === parentId) ?? main;
  const [pairs, setPairs] = useState<KeyPair[]>(() => {
    if (existing && existing.parentId === parentId) return existing.keys;
    if (!child) return [];
    return suggestKeys(parent, child);
  });
  const [saving, setSaving] = useState(false);

  const complete = pairs.every((p) => p.parent !== "" && p.child !== "");
  const draft = { parentId: parent.id, tableId, keys: pairs };
  const checked = useQuery({
    queryKey: ["duckdb", version, "relationship-check", draft],
    queryFn: () => checkRelationship(draft),
    enabled: complete,
  });
  if (!child) return null;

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
  const canSave = complete && checked.data !== undefined && problem === null && !saving;

  return (
    // Escape and a click outside close it, as the ✕ does
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto bg-background p-0 sm:max-w-2xl"
      >
        <RelationshipHeader
          title={`${parent.name} and ${child.name}`}
          isNew={!existing}
          onClose={onClose}
        />

        <div className="space-y-5 p-5">
          <ParentChoice
            child={child}
            parents={parents}
            value={parent}
            onChange={(next) => {
              setParentId(next.id);
              setPairs(suggestKeys(next, child));
            }}
          />
          <RelationshipKeys parent={parent} child={child} pairs={pairs} onChange={setPairs} />
          <RelationshipStatus
            parent={parent}
            child={child}
            checking={complete && checked.isFetching}
            result={complete ? checked.data : undefined}
          />
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-5 py-3">
          {existing && (
            <RemoveRelationship
              tableId={tableId}
              disabled={saving}
              onRemove={() =>
                run(() => unrelateTable(tableId), `${child.name} is no longer related`)
              }
            />
          )}
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={!canSave}
              onClick={() =>
                run(() => relateTable(draft), `${parent.name} and ${child.name} are related`)
              }
            >
              {existing ? "Save" : "Relate"}
            </Button>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
