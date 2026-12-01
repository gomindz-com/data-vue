"use client";

// The open dashboard: Sheets list | canvas. Dragging a sheet onto the canvas adds it.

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
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";
import { useWorkspace } from "@/store/useWorkspace";
import type { Dashboard } from "@/lib/spec";
import DashboardGrid, { CANVAS_ID } from "./DashboardGrid";
import SheetsPane from "./SheetsPane";

export default function DashboardView({ dashboard }: { dashboard: Dashboard }) {
  const addToDashboard = useWorkspace((s) => s.addToDashboard);
  const [draggingName, setDraggingName] = useState<string | null>(null);
  const sheetsPane = usePaneSize("dash-sheets", { initial: 224, min: 170, max: 380 });

  // A small move starts a drag, so double-clicking a sheet doesn't
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor)
  );

  function handleDragStart(event: DragStartEvent) {
    setDraggingName((event.active.data.current?.sheetName as string) ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setDraggingName(null);
    if (event.over?.id !== CANVAS_ID) return;
    addToDashboard(dashboard.id, String(event.active.id));
  }

  return (
    <DndContext
      id="dashboard"
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDraggingName(null)}
    >
      <div className="flex h-full">
        <aside
          data-pane={sheetsPane.key}
          className="shrink-0 border-r bg-background"
          style={{ width: sheetsPane.size }}
        >
          <SheetsPane dashboard={dashboard} />
        </aside>
        <ResizeHandle pane={sheetsPane} label="Resize Sheets pane" />
        <main className="min-w-0 flex-1">
          <DashboardGrid dashboard={dashboard} draggingName={draggingName} />
        </main>
      </div>

      <DragOverlay dropAnimation={null}>
        {draggingName && (
          <div className="w-fit border bg-background px-3 py-1.5 text-sm shadow-md">
            {draggingName}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
