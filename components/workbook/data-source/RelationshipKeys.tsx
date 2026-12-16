"use client";

import { IconPlus, IconX } from "@tabler/icons-react";
import type { SourceTable } from "@/lib/dataSource";

export type KeyPair = { main: string; lookup: string };

type Props = {
  main: SourceTable;
  lookup: SourceTable;
  pairs: KeyPair[];
  onChange: (pairs: KeyPair[]) => void;
};

const selectClass =
  "h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

// The matching fields, one pair per row: "Staff.Facility_ID = Facilities.Facility_ID"
export default function RelationshipKeys({ main, lookup, pairs, onChange }: Props) {
  function setPair(index: number, pair: KeyPair) {
    onChange(pairs.map((p, i) => (i === index ? pair : p)));
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2 text-xs font-medium text-muted-foreground">
        <span className="flex-1">{main.name}</span>
        <span className="w-4" />
        <span className="flex-1">{lookup.name}</span>
        <span className="w-7" />
      </div>
      {pairs.map((pair, index) => (
        <div key={index} className="flex items-center gap-2">
          <select
            aria-label={`${main.name} field ${index + 1}`}
            value={pair.main}
            onChange={(e) => setPair(index, { ...pair, main: e.target.value })}
            className={selectClass}
          >
            <option value="">Pick a field</option>
            {main.fields.map((f) => (
              <option key={f.name} value={f.name}>
                {f.name}
              </option>
            ))}
          </select>
          <span className="w-4 text-center text-muted-foreground">=</span>
          <select
            aria-label={`${lookup.name} field ${index + 1}`}
            value={pair.lookup}
            onChange={(e) => setPair(index, { ...pair, lookup: e.target.value })}
            className={selectClass}
          >
            <option value="">Pick a field</option>
            {lookup.fields.map((f) => (
              <option key={f.name} value={f.name}>
                {f.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label={`Remove key ${index + 1}`}
            disabled={pairs.length === 1}
            onClick={() => onChange(pairs.filter((_, i) => i !== index))}
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted disabled:opacity-30"
          >
            <IconX className="size-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...pairs, { main: "", lookup: "" }])}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <IconPlus className="size-4" />
        Add a key
      </button>
    </div>
  );
}
