"use client";

// The worksheet: Data pane | Filters + Marks cards | Columns/Rows shelves over the view | Show Me.

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { IconLayoutColumns, IconLayoutRows } from "@tabler/icons-react";
import { toast } from "sonner";
import FieldList from "@/components/data/FieldList";
import FieldTypeIcon from "@/components/data/FieldTypeIcon";
import ChartRenderer from "@/components/charts/ChartRenderer";
import { selectActiveSheet, useWorkspace, type ShelfId } from "@/store/useWorkspace";
import { distinctValues } from "@/lib/data/filter";
import type { Field } from "@/lib/types";
import { ShelfRow } from "./Shelf";
import FiltersCard, { FILTERS_SHELF } from "./FilterShelf";
import MarksCard from "./MarksCard";
import ShowMe from "./ShowMe";
import { pillClass } from "./Pill";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";

export default function Workspace() {
  const dataset = useWorkspace((s) => s.dataset);
  const showMeOpen = useWorkspace((s) => s.showMeOpen);
  const activeSheet = useWorkspace(selectActiveSheet);
  const addPill = useWorkspace((s) => s.addPill);
  const addFilter = useWorkspace((s) => s.addFilter);
  const [dragging, setDragging] = useState<Field | null>(null);
  const dataPane = usePaneSize("sheet-data", { initial: 224, min: 170, max: 420 });
  const cardsPane = usePaneSize("sheet-cards", { initial: 192, min: 160, max: 320 });
  const showMePane = usePaneSize("sheet-showme", { initial: 224, min: 190, max: 360 });

  // A small move starts a drag, so clicking a field doesn't
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor)
  );

  function handleDragStart(event: DragStartEvent) {
    setDragging((event.active.data.current?.field as Field) ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setDragging(null);
    const field = event.active.data.current?.field as Field | undefined;
    if (!field || !event.over || !dataset) return;

    if (event.over.id === FILTERS_SHELF) {
      if (field.role === "measure") {
        toast.error(`Filters take a dimension for now. ${field.name} is a measure.`);
        return;
      }
      addFilter(field.name, distinctValues(dataset.rows, field.name));
      return;
    }

    const shelf = event.over.id as ShelfId;
    // Color splits marks into groups, so it needs a dimension
    if (shelf === "color" && field.role === "measure") {
      toast.error(`Color needs a dimension. ${field.name} is a measure.`);
      return;
    }
    addPill(shelf, field);
  }

  return (
    <DndContext
      id="workspace"
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragging(null)}
    >
      <div className="flex h-full overflow-x-auto">
        <aside data-pane={dataPane.key} className="shrink-0 border-r bg-background" style={{ width: dataPane.size }}>
          <FieldList />
        </aside>
        <ResizeHandle pane={dataPane} label="Resize Data pane" />

        <aside
          data-pane={cardsPane.key}
          className="shrink-0 space-y-2 overflow-y-auto border-r bg-pane p-2"
          style={{ width: cardsPane.size }}
        >
          <FiltersCard />
          <MarksCard />
        </aside>
        <ResizeHandle pane={cardsPane} label="Resize Filters and Marks" />

        <main className="flex min-w-[420px] flex-1 flex-col">
          <ShelfRow id="columns" label="Columns" icon={IconLayoutColumns} />
          <ShelfRow id="rows" label="Rows" icon={IconLayoutRows} />
          <div className="min-h-0 flex-1 overflow-auto bg-pane p-3">
            <ChartRenderer sheet={activeSheet} variant="sheet" />
          </div>
        </main>

        {showMeOpen && <ResizeHandle pane={showMePane} label="Resize Show Me" grow={-1} />}
        {showMeOpen && (
          <aside
            data-pane={showMePane.key}
            className="shrink-0 border-l bg-background"
            style={{ width: showMePane.size }}
          >
            <ShowMe />
          </aside>
        )}
      </div>

      {/* The pill that follows the pointer while dragging */}
      <DragOverlay dropAnimation={null}>
        {dragging && (
          <span className={`${pillClass(dragging.role)} cursor-grabbing gap-1.5 px-2.5 shadow-lg`}>
            <FieldTypeIcon field={dragging} className="size-3.5 text-current" />
            {dragging.name}
          </span>
        )}
      </DragOverlay>
    </DndContext>
  );
}
