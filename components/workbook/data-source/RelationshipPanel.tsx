"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IconLink, IconX } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { type DataSource, type SourceTable, subtreeIds } from "@/lib/dataSource";
import { checkRelationship } from "@/lib/duckdb/load";
import { useWorkspace } from "@/store/useWorkspace";
import RelationshipKeys, { type KeyPair } from "./RelationshipKeys";
import ParentChoice from "./ParentChoice";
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

// Tableau's "Edit relationship": which table this one hangs from and which fields match,
// checked against the data before it's saved
export default function RelationshipPanel(props: Props) {
  const { source, tableId, version, onClose } = props;
  const relateTable = useWorkspace((s) => s.relateTable);
  const unrelateTable = useWorkspace((s) => s.unrelateTable);
  const main = source.tables[0];
  const child = source.tables.find((t) => t.id === tableId);
  const existing = source.relationships.find((r) => r.tableId === tableId);

  // Any table already hanging from the main table, except this one and the tables below it
  const below = subtreeIds(source, tableId);
  const inTree = new Set([main.id, ...source.relationships.map((r) => r.tableId)]);
  const parents = source.tables.filter((t) => inTree.has(t.id) && !below.has(t.id));

  const [parentId, setParentId] = useState(() => {
    if (existing) return existing.parentId;
    if (props.parentId && parents.some((t) => t.id === props.parentId)) return props.parentId;
    return main.id;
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
    <section aria-label="Edit relationship" className="min-h-0 flex-1 overflow-auto bg-pane p-6">
      <div className="mx-auto max-w-2xl space-y-5 rounded-lg border bg-background p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <IconLink className="size-5 text-dimension" />
          <h2 className="text-base font-semibold">
            {parent.name} and {child.name}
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

        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!canSave}
            onClick={() =>
              run(() => relateTable(draft), `${parent.name} and ${child.name} are related`)
            }
          >
            {existing ? "Save" : "Relate"}
          </Button>
          {existing && (
            <RemoveRelationship
              tableId={tableId}
              disabled={saving}
              onRemove={() =>
                run(() => unrelateTable(tableId), `${child.name} is no longer related`)
              }
            />
          )}
        </div>
      </div>
    </section>
  );
}
