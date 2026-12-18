"use client";

// The open dashboard: Dashboard pane (Sheets, Objects) | canvas. A drop lands tiled on the side
// of the zone nearest the pointer, or floating at the pointer when the Floating toggle is on.
// Holding Shift reverses the toggle, as in Tableau.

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
  type DragMoveEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";
import { useWorkspace } from "@/store/useWorkspace";
import type { Dashboard } from "@/lib/spec";
import type { Placement, ZoneTarget } from "@/lib/dashboard/zones";
import DashboardCanvas from "./DashboardCanvas";
import SheetsPane from "./SheetsPane";
import type { DashboardDrag, DropData, DropHover } from "./drag";
import { hoverOf, layoutBox, zoneRectInLayout } from "./layoutRect";
import { useShiftHeld } from "./useShiftHeld";

export default function DashboardView({ dashboard }: { dashboard: Dashboard }) {
  const addToDashboard = useWorkspace((s) => s.addToDashboard);
  const addObject = useWorkspace((s) => s.addObject);
  const moveZone = useWorkspace((s) => s.moveZone);
  const setFloating = useWorkspace((s) => s.setFloating);
  const [dragging, setDragging] = useState<DashboardDrag | null>(null);
  const [hover, setHover] = useState<DropHover | null>(null);
  const [newFloating, setNewFloating] = useState(false); // the Tiled / Floating toggle
  const shiftHeld = useShiftHeld();
  const sheetsPane = usePaneSize("dash-sheets", { initial: 224, min: 170, max: 380 });

  // A small move starts a drag, so double-clicking a sheet doesn't
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor)
  );

  const floatsNow = () => newFloating !== shiftHeld.current;

  // Re-render only when the highlighted zone or side changes, not on every pointer move
  function handleDragMove(event: DragMoveEvent) {
    let next = hoverOf(event);
    if (floatsNow()) next = null;
    setHover((current) => {
      if (current?.zoneId === next?.zoneId && current?.side === next?.side) return current;
      return next;
    });
  }

  // A floating drop lands at the pointer, if the pointer is over the canvas
  function dropFloating(drag: DashboardDrag, event: DragEndEvent) {
    const layout = layoutBox();
    const start = event.activatorEvent;
    if (!layout || !(start instanceof MouseEvent)) return;
    const x = Math.round(start.clientX + event.delta.x - layout.left);
    const y = Math.round(start.clientY + event.delta.y - layout.top);
    if (x < 0 || y < 0 || x > layout.width || y > layout.height) return;

    const at: Placement = { kind: "floating", x, y };
    if (drag.kind === "add") addToDashboard(dashboard.id, drag.sheetId, at);
    if (drag.kind === "object") addObject(dashboard.id, drag.object, at);
    if (drag.kind === "move") {
      const rect = zoneRectInLayout(drag.zoneId);
      if (rect) setFloating(dashboard.id, drag.zoneId, true, { ...rect, x, y });
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    setDragging(null);
    setHover(null);
    const drag = event.active.data.current as DashboardDrag | undefined;
    if (!drag) return;
    if (floatsNow()) {
      dropFloating(drag, event);
      return;
    }

    const data = event.over?.data.current as DropData | undefined;
    if (!data) return;
    let target: ZoneTarget;
    if (data.kind === "empty") {
      target = { kind: "into", containerId: data.containerId, index: 0 };
    } else {
      const landing = hoverOf(event);
      if (!landing) return;
      target = { kind: "beside", zoneId: landing.zoneId, side: landing.side };
    }
    if (drag.kind === "add") addToDashboard(dashboard.id, drag.sheetId, { kind: "tiled", target });
    if (drag.kind === "object") addObject(dashboard.id, drag.object, { kind: "tiled", target });
    if (drag.kind === "move") moveZone(dashboard.id, drag.zoneId, target);
  }

  function handleDragCancel() {
    setDragging(null);
    setHover(null);
  }

  return (
    <DndContext
      id="dashboard"
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={(event: DragStartEvent) =>
        setDragging((event.active.data.current as DashboardDrag | undefined) ?? null)
      }
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="flex h-full">
        <aside
          data-pane={sheetsPane.key}
          className="shrink-0 border-r bg-background"
          style={{ width: sheetsPane.size }}
        >
          <SheetsPane
            dashboard={dashboard}
            newFloating={newFloating}
            onNewFloatingChange={setNewFloating}
          />
        </aside>
        <ResizeHandle pane={sheetsPane} label="Resize Sheets pane" />
        <main className="min-w-0 flex-1">
          <DashboardCanvas dashboard={dashboard} dragging={dragging !== null} hover={hover} />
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
