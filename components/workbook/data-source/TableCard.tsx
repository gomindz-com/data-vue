"use client";

import { IconDots, IconTable, IconTrash } from "@tabler/icons-react";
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

type Props = {
  table: SourceTable;
  isMain: boolean;
  isRelated: boolean;
  selected: boolean;
  onSelect: () => void;
};

// One table on the canvas. Clicking selects it for the grid below; the menu removes a lookup.
export default function TableCard({ table, isMain, isRelated, selected, onSelect }: Props) {
  const removeTable = useWorkspace((s) => s.removeTable);

  async function remove() {
    try {
      await removeTable(table.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not remove ${table.name}`);
    }
  }

  return (
    <div
      data-table-card={table.name}
      className={cn(
        "flex w-52 items-center rounded-sm border bg-background text-sm shadow-xs",
        isMain || isRelated ? "border-dimension/50" : "border-dashed border-muted-foreground/50",
        selected && "ring-2 ring-dimension/60",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="flex min-w-0 flex-1 items-center gap-2 px-3 py-1.5 text-left font-medium"
      >
        <IconTable className="size-4 shrink-0 text-dimension" />
        <span className="truncate">{table.name}</span>
      </button>
      {!isMain && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`${table.name}: table menu`}
            className="mr-1 grid size-6 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <IconDots className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44">
            <DropdownMenuItem variant="destructive" onClick={remove}>
              <IconTrash />
              Remove
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
