"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useRemovalWarning } from "./useSheetsUsingTable";

type Props = { tableId: string; disabled: boolean; onRemove: () => void };

// Unrelating takes the table's fields (and its children's) off every sheet, so it warns first
export default function RemoveRelationship({ tableId, disabled, onRemove }: Props) {
  const [confirming, setConfirming] = useState(false);
  const warning = useRemovalWarning(tableId);

  if (!confirming) {
    return (
      <Button variant="outline" disabled={disabled} onClick={() => setConfirming(true)}>
        Remove relationship
      </Button>
    );
  }

  return (
    <div role="alert" className="w-full space-y-2 rounded-md border border-destructive/50 p-3">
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
