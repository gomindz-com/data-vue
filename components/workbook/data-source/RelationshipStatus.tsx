"use client";

import { IconAlertTriangle, IconCircleCheck } from "@tabler/icons-react";
import type { SourceTable } from "@/lib/dataSource";
import type { RelationshipCheck } from "@/lib/duckdb/load";

type Props = {
  parent: SourceTable;
  child: SourceTable;
  checking: boolean;
  result: RelationshipCheck | undefined;
};

// What the check found: why it can't be saved, or how many parent rows find no match
export default function RelationshipStatus({ parent, child, checking, result }: Props) {
  let message = `Every ${parent.name} row matches a ${child.name} row.`;
  if (result && result.unmatched > 0) {
    message = `${result.unmatched.toLocaleString()} of ${parent.rowCount.toLocaleString()} ${parent.name} rows have no matching ${child.name} row. They stay, with ${child.name}'s fields empty.`;
  }

  return (
    <div role="status" className="min-h-10 text-sm">
      {checking && <p className="text-muted-foreground">Checking…</p>}
      {!checking && result?.problem && (
        <p className="flex gap-2 text-destructive">
          <IconAlertTriangle className="size-4 shrink-0" />
          {result.problem}
        </p>
      )}
      {!checking && result && !result.problem && (
        <p className="flex gap-2">
          <IconCircleCheck className="size-4 shrink-0 text-dimension" />
          {message}
        </p>
      )}
    </div>
  );
}
