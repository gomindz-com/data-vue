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
    "rounded-lg transition-colors",
    active && "bg-brand/[0.05] ring-1 ring-brand/25 ring-inset",
    isOver && "bg-brand/10 ring-2 ring-brand/70",
  );
  return { setNodeRef, isOver, zoneClass };
}

export function ShelfRow({ id, label, icon: Icon }: { id: ShelfId; label: string; icon: Icon }) {
  const { setNodeRef, zoneClass } = useDropZone(id);
  const spec = useWorkspace(selectSpec);
  const dataset = useWorkspace((s) => s.dataset);
  const pills = pillsOn(spec, id);
  const fields = dataset?.fields ?? [];
  // A scatter with Aggregate Measures off plots each row's own value, so measures show no SUM()
  const plan = dataset ? pickChart(spec, dataset.fields).plan : null;
  const rowLevel = plan?.type === "scatter" && !plan.aggregate;

  return (
    <div className="flex min-h-10 items-stretch">
      <span className="flex w-28 shrink-0 items-center gap-2 px-3 font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
        <Icon className="size-3.5" />
        {label}
      </span>
      <div
        ref={setNodeRef}
        data-shelf={label}
        className={cn("m-1 flex flex-1 flex-wrap items-center gap-1.5 px-1.5 py-0.5", zoneClass)}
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
    <section className={cn("rounded-xl border bg-background shadow-xs", className)}>
      <h3 className="px-3 pt-2.5 pb-2 font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}
