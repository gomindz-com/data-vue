"use client";

import type { SourceTable } from "@/lib/dataSource";

type Props = {
  child: SourceTable;
  parents: SourceTable[]; // tables already in the tree that can take this one
  value: SourceTable;
  onChange: (parent: SourceTable) => void;
};

// Which table this one hangs from: the main table, or any table already related to it
export default function ParentChoice({ child, parents, value, onChange }: Props) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <span className="text-muted-foreground">Relate {child.name} to</span>
      <select
        value={value.id}
        onChange={(e) => {
          const next = parents.find((t) => t.id === e.target.value);
          if (next) onChange(next);
        }}
        className="h-8 rounded-md border bg-background px-2 text-sm"
      >
        {parents.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    </label>
  );
}
