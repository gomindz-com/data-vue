"use client";

import { useState } from "react";
import { IconDots, IconLink, IconTable, IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { SourceTable } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/store/useWorkspace";
import { useRemovalWarning } from "./useSheetsUsingTable";

type Props = {
  table: SourceTable;
  isMain: boolean;
  isRelated: boolean;
  selected: boolean;
  onSelect: () => void;
  onEditRelationship?: () => void; // lookups only: the main table is what others relate to
};

// One table on the canvas. Clicking selects it for the grid below; the menu relates or removes a
// lookup. Removing a related one takes its fields off every worksheet, so it asks first.
export default function TableCard(props: Props) {
  const { table, isMain, isRelated, selected, onSelect, onEditRelationship } = props;
  const removeTable = useWorkspace((s) => s.removeTable);
  const [confirming, setConfirming] = useState(false);
  const warning = useRemovalWarning(table.id);

  async function remove() {
    try {
      await removeTable(table.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not remove ${table.name}`);
    }
  }

  if (confirming) {
    return (
      <div
        data-table-card={table.name}
        role="alertdialog"
        aria-label={`Remove ${table.name}?`}
        className="w-80 space-y-2 rounded-lg border border-destructive/40 bg-background px-3 py-2.5 text-sm shadow-md"
      >
        <p className="font-medium">Remove {table.name}?</p>
        <p className="text-xs text-muted-foreground">{warning.text}</p>
        <div className="flex justify-end gap-2">
          <Button size="xs" variant="ghost" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button size="xs" variant="destructive" onClick={remove}>
            Remove
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-table-card={table.name}
      className={cn(
        "flex h-12 w-full items-center rounded-lg border bg-background text-sm shadow-sm transition-shadow hover:shadow-md",
        !isMain && !isRelated && "border-dashed border-muted-foreground/40 bg-background/70",
        selected && "border-brand ring-2 ring-brand/25",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="flex h-full min-w-0 flex-1 items-center gap-2.5 px-2.5 text-left"
      >
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-md",
            isMain ? "bg-brand text-brand-foreground" : "bg-brand/10 text-brand",
            !isMain && !isRelated && "bg-muted text-muted-foreground",
          )}
        >
          <IconTable className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-medium">{table.name}</span>
            {isMain && (
              <span
                aria-hidden
                className="rounded bg-brand/10 px-1 font-mono text-[9px] tracking-wide text-brand uppercase"
              >
                Main
              </span>
            )}
          </span>
          {/* Hidden from the button's name, which stays the table's name */}
          <span aria-hidden className="block font-mono text-[10px] text-muted-foreground">
            {table.fields.length} fields · {table.rowCount.toLocaleString()} rows
          </span>
        </span>
      </button>
      {!isMain && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`${table.name}: table menu`}
            className="mr-1 grid size-6 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <IconDots className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuItem onClick={onEditRelationship}>
              <IconLink />
              {isRelated ? "Edit relationship" : "Relate"}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => {
                // As when dragged off the canvas: it asks only if a sheet would lose fields
                if (warning.inUse) setConfirming(true);
                else remove();
              }}
            >
              <IconTrash />
              Remove
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
