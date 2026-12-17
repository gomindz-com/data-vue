"use client";

import { useDraggable } from "@dnd-kit/core";
import type { Field } from "@/lib/types";
import { cn } from "@/lib/utils";
import FieldTypeIcon from "./FieldTypeIcon";

// A field in the Data pane, dragged onto a shelf. Its text is only the field's name: tests and
// screen readers find fields by it.
export default function FieldItem({ field }: { field: Field }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `field-${field.name}`,
    data: { field },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn(
        "flex cursor-grab items-center gap-2 rounded-sm px-2 py-[3px] text-[13px] outline-none select-none",
        "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 active:cursor-grabbing",
        isDragging && "opacity-40",
      )}
    >
      <FieldTypeIcon field={field} className="size-3.5" />
      <span className={cn("min-w-0 flex-1 truncate", field.isCount && "italic")}>{field.name}</span>
    </div>
  );
}

// A field of a table that isn't related: shown, but it can't be dragged
export function UnavailableField({ field }: { field: Field }) {
  return (
    <div
      aria-disabled="true"
      className="flex cursor-not-allowed items-center gap-2 px-2 py-[3px] text-[13px] opacity-50 select-none"
    >
      <FieldTypeIcon field={field} className="size-3.5" />
      <span className="min-w-0 flex-1 truncate">{field.name}</span>
    </div>
  );
}
