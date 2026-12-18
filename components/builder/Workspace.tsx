"use client";

// The worksheet: Data pane | Filters + Marks cards | Columns/Rows shelves over the view | Show Me.

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { IconLayoutColumns, IconLayoutRows } from "@tabler/icons-react";
import { toast } from "sonner";
import FieldList from "@/components/data/FieldList";
import ChartRenderer from "@/components/charts/ChartRenderer";
import { selectActiveSheet, useWorkspace, type PillSpot, type ShelfId } from "@/store/useWorkspace";
import type { Field } from "@/lib/types";
import { ShelfRow } from "./Shelf";
import FiltersCard, { FILTERS_SHELF } from "./FilterShelf";
import MarksCard from "./MarksCard";
import ShowMe from "./ShowMe";
import { useAddFilter } from "./useAddFilter";
import { dropIndex, refusal } from "./dropRules";
import { DraggedField } from "./Pill";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";
import { SHEET_VIEW_ID } from "@/components/workbook/Toolbar";

// The Size, Label and Detail buttons sit inside the Marks card, which takes Color drops as a
// whole. With the pointer on a button, the button wins; elsewhere the usual overlap rule applies.
const MARK_BUTTONS = new Set(["size", "label", "detail", "tooltip"]);
const buttonsFirst: CollisionDetection = (args) => {
  const onButton = pointerWithin(args).find((hit) => MARK_BUTTONS.has(String(hit.id)));
  if (onButton) return [onButton];
  return rectIntersection(args);
};

export default function Workspace() {
  const dataset = useWorkspace((s) => s.dataset);
  const showMeOpen = useWorkspace((s) => s.showMeOpen);
  const activeSheet = useWorkspace(selectActiveSheet);
  const addPill = useWorkspace((s) => s.addPill);
  const movePill = useWorkspace((s) => s.movePill);
  const removePill = useWorkspace((s) => s.removePill);
  const addFilterFor = useAddFilter();
  const [dragging, setDragging] = useState<Field | null>(null);
  const dataPane = usePaneSize("sheet-data", { initial: 224, min: 170, max: 420 });
  const cardsPane = usePaneSize("sheet-cards", { initial: 192, min: 160, max: 320 });
  const showMePane = usePaneSize("sheet-showme", { initial: 224, min: 190, max: 360 });

  // A small move starts a drag, so clicking a field doesn't
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor),
  );

  function handleDragStart(event: DragStartEvent) {
    setDragging((event.active.data.current?.field as Field) ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setDragging(null);
    const field = event.active.data.current?.field as Field | undefined;
    const from = event.active.data.current?.from as PillSpot | undefined;
    if (!field || !dataset) return;
    if (!event.over) {
      if (from) removePill(from.shelf, from.index);
      return;
    }

    if (event.over.id === FILTERS_SHELF) {
      addFilterFor(field);
      return;
    }

    const shelf = event.over.id as ShelfId;
    const problem = refusal(shelf, field);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (from) movePill(from, { shelf, index: dropIndex(shelf, event) });
    else addPill(shelf, field);
  }

  return (
    <DndContext
      id="workspace"
      sensors={sensors}
      collisionDetection={buttonsFirst}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragging(null)}
    >
      <div className="flex h-full overflow-x-auto bg-pane">
        <aside
          data-pane={dataPane.key}
          className="shrink-0 overflow-hidden rounded-r-xl border-r bg-background"
          style={{ width: dataPane.size }}
        >
          <FieldList />
        </aside>
        <ResizeHandle pane={dataPane} label="Resize Data pane" />

        <aside
          data-pane={cardsPane.key}
          className="shrink-0 space-y-2.5 overflow-y-auto pb-2.5 pl-2.5"
          style={{ width: cardsPane.size }}
        >
          <FiltersCard />
          <MarksCard />
        </aside>
        <ResizeHandle pane={cardsPane} label="Resize Filters and Marks" />

        <main className="flex min-w-[420px] flex-1 flex-col gap-2.5 px-2.5 pb-2.5">
          <div className="shrink-0 divide-y overflow-hidden rounded-b-xl border border-t-0 bg-background shadow-xs">
            <ShelfRow id="columns" label="Columns" icon={IconLayoutColumns} />
            <ShelfRow id="rows" label="Rows" icon={IconLayoutRows} />
          </div>
          <div id={SHEET_VIEW_ID} className="min-h-0 flex-1 overflow-auto rounded-xl">
            <ChartRenderer sheet={activeSheet} variant="sheet" />
          </div>
        </main>

        {showMeOpen && <ResizeHandle pane={showMePane} label="Resize Show Me" grow={-1} />}
        {showMeOpen && (
          <aside
            data-pane={showMePane.key}
            className="shrink-0 overflow-hidden rounded-l-xl border-l bg-background"
            style={{ width: showMePane.size }}
          >
            <ShowMe />
          </aside>
        )}
      </div>

      {/* The pill that follows the pointer while dragging */}
      <DragOverlay dropAnimation={null}>
        {dragging && <DraggedField field={dragging} />}
      </DragOverlay>
    </DndContext>
  );
}
