"use client";

import { useDraggable } from "@dnd-kit/core";
import { IconX } from "@tabler/icons-react";
import FieldTypeIcon from "@/components/data/FieldTypeIcon";
import { useWorkspace } from "@/store/useWorkspace";
import { isContinuous, pillLabel, type Pill as PillT, type ShelfId } from "@/lib/spec";
import type { Field } from "@/lib/types";
import { cn } from "@/lib/utils";
import PillMenu from "./PillMenu";
import { pillMenu } from "./pillOptions";

// Shared pill styling, as Tableau: green when continuous (an axis), blue when discrete (headers)
export function pillClass(continuous: boolean, block = false) {
  return cn(
    "inline-flex h-6 items-center rounded-full text-[13px] font-medium shadow-xs",
    block && "flex w-full min-w-0",
    continuous ? "bg-measure text-measure-foreground" : "bg-dimension text-dimension-foreground",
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
  // Pills drag to another shelf or place; dropped off every shelf, they're removed (as Tableau)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pill-${shelf}-${index}`,
    data: { field, from: { shelf, index } },
  });

  const isMeasure = field?.role === "measure";
  const unaggregated = isMeasure && rowLevel;
  // On a row-level chart a measure is plotted as is, so "SUM(Sales)" would be wrong
  const label = unaggregated ? pill.field : pillLabel(pill, field);

  const continuous = isContinuous(pill, field);
  const menu = pillMenu({ shelf, index, pill, field, unaggregated, updatePill });

  const content = (
    <>
      {field && <FieldTypeIcon field={field} className="size-3.5 text-current opacity-80" />}
      <span className="truncate">{label}</span>
    </>
  );

  return (
    <span
      ref={setNodeRef}
      data-pill={shelf}
      {...attributes}
      {...listeners}
      role={undefined}
      tabIndex={undefined}
      className={cn(pillClass(continuous, block), "cursor-grab", isDragging && "opacity-40")}
    >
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
      <RemoveButton label={`Remove ${pill.field}`} onClick={() => removePill(shelf, index)} />
    </span>
  );
}
