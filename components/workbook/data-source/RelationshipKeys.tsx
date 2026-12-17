"use client";

import { IconChevronDown, IconPlus, IconX } from "@tabler/icons-react";
import type { SourceTable } from "@/lib/dataSource";

export type KeyPair = { parent: string; child: string };

type Props = {
  parent: SourceTable;
  child: SourceTable;
  pairs: KeyPair[];
  onChange: (pairs: KeyPair[]) => void;
};

type FieldSelectProps = {
  label: string;
  table: SourceTable;
  value: string;
  onChange: (field: string) => void;
};

function FieldSelect({ label, table, value, onChange }: FieldSelectProps) {
  return (
    <div className="relative min-w-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full cursor-pointer appearance-none truncate rounded-lg border bg-background pr-8 pl-3 text-sm outline-none hover:border-foreground/20 focus-visible:ring-2 focus-visible:ring-ring/50 data-[empty=true]:text-muted-foreground"
        data-empty={value === ""}
      >
        <option value="">Pick a field</option>
        {table.fields.map((f) => (
          <option key={f.name} value={f.name}>
            {f.name}
          </option>
        ))}
      </select>
      <IconChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

const ROW = "grid grid-cols-[minmax(0,1fr)_1.75rem_minmax(0,1fr)_1.75rem] items-center gap-2";

// The matching fields, one pair per row: "Staff.Facility_ID = Facilities.Facility_ID"
export default function RelationshipKeys({ parent, child, pairs, onChange }: Props) {
  function setPair(index: number, pair: KeyPair) {
    onChange(pairs.map((p, i) => (i === index ? pair : p)));
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium">Matching fields</h3>
        <span className="text-xs text-muted-foreground">Rows join where these are equal</span>
      </div>
      <div
        className={`${ROW} text-[11px] font-medium tracking-wide text-muted-foreground uppercase`}
      >
        <span className="truncate">{parent.name}</span>
        <span />
        <span className="truncate">{child.name}</span>
        <span />
      </div>
      {pairs.map((pair, index) => (
        <div key={index} className={ROW}>
          <FieldSelect
            label={`${parent.name} field ${index + 1}`}
            table={parent}
            value={pair.parent}
            onChange={(field) => setPair(index, { ...pair, parent: field })}
          />
          <span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
            =
          </span>
          <FieldSelect
            label={`${child.name} field ${index + 1}`}
            table={child}
            value={pair.child}
            onChange={(field) => setPair(index, { ...pair, child: field })}
          />
          <button
            type="button"
            aria-label={`Remove key ${index + 1}`}
            disabled={pairs.length === 1}
            onClick={() => onChange(pairs.filter((_, i) => i !== index))}
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:invisible"
          >
            <IconX className="size-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...pairs, { parent: "", child: "" }])}
        className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium text-dimension hover:bg-dimension-muted/50"
      >
        <IconPlus className="size-3.5" />
        Add a key
      </button>
    </div>
  );
}
