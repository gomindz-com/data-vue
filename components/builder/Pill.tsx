"use client";

import { IconX } from "@tabler/icons-react";
import FieldTypeIcon from "@/components/data/FieldTypeIcon";
import { useWorkspace } from "@/store/useWorkspace";
import {
  aggOf,
  grainOf,
  isDateDimension,
  pillLabel,
  type Pill as PillT,
  type ShelfId,
} from "@/lib/spec";
import type { Field } from "@/lib/types";
import { cn } from "@/lib/utils";
import PillMenu, { AGGS, DATE_PARTS, DATE_VALUES, type Menu } from "./PillMenu";

// Shared pill styling: solid blue for dimensions, solid green for measures
export function pillClass(role: Field["role"] | undefined, block = false) {
  return cn(
    "inline-flex h-6 items-center rounded-full text-[13px] font-medium shadow-xs",
    block && "flex w-full min-w-0",
    role === "measure"
      ? "bg-measure text-measure-foreground"
      : "bg-dimension text-dimension-foreground"
  );
}

export const pillButtonClass =
  "flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-l-full pr-1 pl-2.5 text-left outline-none hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-white/70 aria-expanded:bg-black/10";

export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-full w-6 shrink-0 place-items-center rounded-r-full opacity-70 outline-none hover:bg-black/10 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-white/70"
    >
      <IconX className="size-3.5" />
    </button>
  );
}

type Props = {
  shelf: ShelfId;
  index?: number; // position on Rows or Columns; Color and Label hold one pill
  pill: PillT;
  field: Field | undefined;
  block?: boolean;
  rowLevel?: boolean; // the chart draws one mark per row (scatter), so nothing is aggregated
};

export default function Pill({
  shelf,
  index = 0,
  pill,
  field,
  block = false,
  rowLevel = false,
}: Props) {
  const removePill = useWorkspace((s) => s.removePill);
  const updatePill = useWorkspace((s) => s.updatePill);

  const isMeasure = field?.role === "measure";
  const unaggregated = isMeasure && rowLevel;
  // On a row-level chart a measure is plotted as is, so "SUM(Sales)" would be wrong
  const label = unaggregated ? pill.field : pillLabel(pill, field);

  // Measures pick an aggregation; date dimensions pick a part or a value; others have no menu
  let menu: Menu | null = null;
  if (isMeasure && !unaggregated) {
    menu = {
      title: "Aggregation",
      groups: [{ label: "Aggregation", options: AGGS }],
      value: aggOf(pill),
      onChange: (v) => updatePill(shelf, index, { agg: v as PillT["agg"] }),
    };
  } else if (isDateDimension(field)) {
    menu = {
      title: "Date level",
      groups: [
        { label: "Date part", options: DATE_PARTS },
        { label: "Date value", options: DATE_VALUES },
      ],
      value: grainOf(pill),
      onChange: (v) => updatePill(shelf, index, { grain: v as PillT["grain"] }),
    };
  }

  const content = (
    <>
      {field && <FieldTypeIcon field={field} className="size-3.5 text-current opacity-80" />}
      <span className="truncate">{label}</span>
    </>
  );

  return (
    <span className={pillClass(field?.role, block)}>
      {menu ? (
        <PillMenu menu={menu} label={label} triggerClassName={pillButtonClass}>
          {content}
        </PillMenu>
      ) : (
        <span
          className="flex min-w-0 flex-1 items-center gap-1.5 pr-1 pl-2.5"
          title={unaggregated ? "One mark per row, so this measure isn't summed" : undefined}
        >
          {content}
        </span>
      )}
      <RemoveButton
        label={`Remove ${pill.field}`}
        onClick={() => removePill(shelf, index)}
      />
    </span>
  );
}
