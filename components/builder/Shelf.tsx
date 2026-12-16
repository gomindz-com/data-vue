"use client";

// Shelves. "row" shelves (Columns, Rows) run across the top of the view;
// "card" shelves (Filters, Marks) stack pills vertically in the cards column.

import { useDndContext, useDroppable } from "@dnd-kit/core";
import type { Icon } from "@tabler/icons-react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { pillsOn, type ShelfId } from "@/lib/spec";
import { pickChart } from "@/lib/charts/pickChart";
import { cn } from "@/lib/utils";
import Pill from "./Pill";

// Drop-zone styling shared by every shelf
export function useDropZone(id: string) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const { active } = useDndContext(); // a field is being dragged somewhere
  const zoneClass = cn(
    "transition-colors",
    active && "bg-brand/[0.04] rounded-none outline-1 outline-brand/40 outline-dashed -outline-offset-2",
    isOver && "bg-brand/10 outline-2 outline-solid outline-brand"
  );
  return { setNodeRef, isOver, zoneClass };
}

export function ShelfRow({
  id,
  label,
  icon: Icon,
}: {
  id: ShelfId;
  label: string;
  icon: Icon;
}) {
  const { setNodeRef, zoneClass } = useDropZone(id);
  const spec = useWorkspace(selectSpec);
  const dataset = useWorkspace((s) => s.dataset);
  const pills = pillsOn(spec, id);
  const fields = dataset?.fields ?? [];
  // A scatter with Aggregate Measures off plots each row's own value, so measures show no SUM()
  const plan = dataset ? pickChart(spec, dataset.fields).plan : null;
  const rowLevel = plan?.type === "scatter" && !plan.aggregate;

  return (
    <div className="flex min-h-9 items-stretch border-b">
      <span className="flex w-28 shrink-0 items-center gap-2 border-r bg-pane px-3 text-[13px] text-muted-foreground">
        <Icon className="size-4" />
        {label}
      </span>
      <div
        ref={setNodeRef}
        data-shelf={label}
        className={cn("flex flex-1 flex-wrap items-center gap-1.5 px-2 py-1", zoneClass)}
      >
        {pills.map((p, i) => (
          <Pill
            key={`${p.field}-${i}`}
            shelf={id}
            index={i}
            pill={p}
            field={fields.find((f) => f.name === p.field)}
            rowLevel={rowLevel}
          />
        ))}
      </div>
    </div>
  );
}

// A titled card in the cards column (Filters, Marks)
export function Card({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border bg-background", className)}>
      <h3 className="px-2.5 pt-2 pb-1.5 text-[13px] text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}
