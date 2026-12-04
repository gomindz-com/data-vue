"use client";

// The open dashboard: Sheets list | canvas. Dragging a sheet adds it, dragging a tile's grip
// moves it; where it lands comes from the drop zone under the pointer.

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";
import { useWorkspace } from "@/store/useWorkspace";
import type { Dashboard } from "@/lib/spec";
import DashboardCanvas from "./DashboardCanvas";
import SheetsPane from "./SheetsPane";
import type { DashboardDrag, DropZoneData } from "./drag";

export default function DashboardView({ dashboard }: { dashboard: Dashboard }) {
  const addToDashboard = useWorkspace((s) => s.addToDashboard);
  const moveTile = useWorkspace((s) => s.moveTile);
  const [dragging, setDragging] = useState<DashboardDrag | null>(null);
  const sheetsPane = usePaneSize("dash-sheets", { initial: 224, min: 170, max: 380 });

  // A small move starts a drag, so double-clicking a sheet doesn't
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor)
  );

  function handleDragStart(event: DragStartEvent) {
    setDragging((event.active.data.current as DashboardDrag | undefined) ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setDragging(null);
    const drag = event.active.data.current as DashboardDrag | undefined;
    const zone = event.over?.data.current as DropZoneData | undefined;
    if (!drag || !zone) return;
    if (drag.kind === "add") {
      addToDashboard(dashboard.id, drag.sheetId, zone.target, drag.rowHeight);
      return;
    }
    moveTile(dashboard.id, drag.sheetId, zone.target);
  }

  return (
    <DndContext
      id="dashboard"
      sensors={sensors}
      collisionDetection={pointerWithin} // thin zones (row gaps, tile edges) follow the pointer
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragging(null)}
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
          <DashboardCanvas dashboard={dashboard} dragging={dragging !== null} />
        </main>
      </div>

      <DragOverlay dropAnimation={null}>
        {dragging && (
          <div className="w-fit border bg-background px-3 py-1.5 text-sm shadow-md">
            {dragging.sheetName}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
