"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { FieldRef } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/store/useWorkspace";

// A field's name; double-click to rename it in place. Enter or leaving the box saves, Escape cancels.
export default function FieldName({
  fieldRef,
  className,
}: {
  fieldRef: FieldRef;
  className?: string;
}) {
  const name = fieldRef.column;
  const renameField = useWorkspace((s) => s.renameField);
  const [draft, setDraft] = useState<string | null>(null);

  async function save() {
    if (draft === null) return;
    const next = draft;
    setDraft(null);
    try {
      await renameField(fieldRef, next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not rename ${name}`);
    }
  }

  if (draft === null) {
    return (
      <span
        title="Double-click to rename"
        onDoubleClick={() => setDraft(name)}
        className={cn("block cursor-text truncate", className)}
      >
        {name}
      </span>
    );
  }

  return (
    <input
      autoFocus
      aria-label={`Rename ${name}`}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setDraft(null);
      }}
      className={cn(
        "w-full min-w-0 rounded-sm border border-ring bg-background px-1 outline-none",
        className,
      )}
    />
  );
}
