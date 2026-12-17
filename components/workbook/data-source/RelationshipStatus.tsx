"use client";

import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
  IconLoader2,
} from "@tabler/icons-react";
import type { SourceTable } from "@/lib/dataSource";
import type { RelationshipCheck } from "@/lib/duckdb/load";
import { cn } from "@/lib/utils";

type Props = {
  parent: SourceTable;
  child: SourceTable;
  checking: boolean;
  result: RelationshipCheck | undefined;
};

const TONES = {
  good: "border-dimension/25 bg-dimension-muted/40 [&>svg]:text-dimension",
  partial: "border-amber-500/30 bg-amber-500/10 [&>svg]:text-amber-600",
  problem: "border-destructive/30 bg-destructive/10 text-destructive",
  quiet: "border-transparent bg-muted/50 text-muted-foreground",
};

// What the check found: why it can't be saved, or how many parent rows find no match
export default function RelationshipStatus({ parent, child, checking, result }: Props) {
  let tone: keyof typeof TONES = "quiet";
  let icon = <IconInfoCircle className="size-4 shrink-0" />;
  let message = "Pick a field on each side to check how the rows match.";
  if (checking) {
    icon = <IconLoader2 className="size-4 shrink-0 animate-spin" />;
    message = "Checking the rows…";
  } else if (result?.problem) {
    tone = "problem";
    icon = <IconAlertTriangle className="size-4 shrink-0" />;
    message = result.problem;
  } else if (result && result.unmatched > 0) {
    tone = "partial";
    icon = <IconCircleCheck className="size-4 shrink-0" />;
    message = `${result.unmatched.toLocaleString()} of ${parent.rowCount.toLocaleString()} ${parent.name} rows have no matching ${child.name} row. They stay, with ${child.name}'s fields empty.`;
  } else if (result) {
    tone = "good";
    icon = <IconCircleCheck className="size-4 shrink-0" />;
    message = `Every ${parent.name} row matches a ${child.name} row.`;
  }

  // Many rows per key is valid, as in Tableau; say so, so the repeats aren't a surprise
  let many: string | null = null;
  if (!checking && result && !result.problem && !result.childUnique) {
    many = `One ${parent.name} row can match several ${child.name} rows (${result.repeats.join(", ")}). Each table is totalled on its own, so nothing is counted twice.`;
  }

  return (
    <div
      role="status"
      className={cn("flex gap-2.5 rounded-lg border px-3 py-2.5 text-sm", TONES[tone])}
    >
      {icon}
      <div className="space-y-1">
        <p className="leading-snug">{message}</p>
        {many && <p className="leading-snug text-muted-foreground">{many}</p>}
      </div>
    </div>
  );
}
