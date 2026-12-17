"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SourceTable } from "@/lib/dataSource";
import { useWorkspace } from "@/store/useWorkspace";
import { useRemovalWarning } from "./useSheetsUsingTable";

type Props = { table: SourceTable; onClose: () => void };

// Asked when a table dragged off the canvas has fields some sheet uses
export default function RemoveTableDialog({ table, onClose }: Props) {
  const removeTable = useWorkspace((s) => s.removeTable);
  const warning = useRemovalWarning(table.id).text;

  async function remove() {
    onClose();
    try {
      await removeTable(table.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not remove ${table.name}`);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogTitle>Remove {table.name}?</DialogTitle>
        <DialogDescription>{warning}</DialogDescription>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={remove}>
            Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
