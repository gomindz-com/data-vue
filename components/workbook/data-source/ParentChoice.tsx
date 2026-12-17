"use client";

import { IconChevronDown, IconLink, IconTable } from "@tabler/icons-react";
import type { SourceTable } from "@/lib/dataSource";

type Props = {
  child: SourceTable;
  parents: SourceTable[]; // tables this one can hang from
  value: SourceTable;
  onChange: (parent: SourceTable) => void;
};

// The two tables joined by a link: the parent is a picker, the child is the table being related
export default function ParentChoice({ child, parents, value, onChange }: Props) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-3">
      <div className="relative min-w-0 flex-1">
        <IconTable className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <select
          aria-label={`Relate ${child.name} to`}
          value={value.id}
          onChange={(e) => {
            const next = parents.find((t) => t.id === e.target.value);
            if (next) onChange(next);
          }}
          className="h-10 w-full cursor-pointer appearance-none truncate rounded-lg border bg-background pr-8 pl-9 text-sm font-medium shadow-xs outline-none hover:border-foreground/20 focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {parents.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <IconChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>

      <div className="flex w-16 shrink-0 items-center" aria-hidden>
        <span className="h-px flex-1 bg-dimension/40" />
        <span className="grid size-7 place-items-center rounded-full border border-dimension/30 bg-background text-dimension">
          <IconLink className="size-3.5" />
        </span>
        <span className="h-px flex-1 bg-dimension/40" />
      </div>

      <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-dimension/30 bg-dimension-muted/50 px-3 text-sm font-medium">
        <IconTable className="size-4 shrink-0 text-dimension" />
        <span className="truncate">{child.name}</span>
      </div>
    </div>
  );
}
