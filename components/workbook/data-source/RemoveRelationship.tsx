"use client";

import { useState } from "react";
import { IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useRemovalWarning } from "./useSheetsUsingTable";

type Props = { tableId: string; disabled: boolean; onRemove: () => void };

// Unrelating takes the table's fields (and its children's) off every sheet, so it warns first
export default function RemoveRelationship({ tableId, disabled, onRemove }: Props) {
  const [confirming, setConfirming] = useState(false);
  const warning = useRemovalWarning(tableId).text;

  if (!confirming) {
    return (
      <Button
        variant="ghost"
        disabled={disabled}
        onClick={() => setConfirming(true)}
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
      >
        <IconTrash className="size-4" />
        Remove relationship
      </Button>
    );
  }

  return (
    <div
      role="alert"
      className="w-full space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 animate-in fade-in-0 slide-in-from-bottom-1"
    >
      <p className="text-sm">{warning}</p>
      <div className="flex gap-2">
        <Button variant="destructive" size="sm" disabled={disabled} onClick={onRemove}>
          Remove relationship
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
