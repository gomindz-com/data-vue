// Dragging onto a dashboard: what's being dragged, the highlighted zone side, and where a drop
// lands. Tiled on the side of the zone nearest the pointer, or floating at the pointer when the
// Floating toggle is on. Holding Shift reverses the toggle, as in Tableau.

import { useState } from "react";
import type { DragEndEvent, DragMoveEvent, DragStartEvent } from "@dnd-kit/core";
import { useWorkspace } from "@/store/useWorkspace";
import type { Placement, ZoneTarget } from "@/lib/dashboard/zones";
import type { DashboardDrag, DropData, DropHover } from "./drag";
import { hoverOf, layoutBox, zoneRectInLayout } from "./layoutRect";
import { useShiftHeld } from "./useShiftHeld";

export function useDashboardDrop(dashboardId: string) {
  const addToDashboard = useWorkspace((s) => s.addToDashboard);
  const addObject = useWorkspace((s) => s.addObject);
  const moveZone = useWorkspace((s) => s.moveZone);
  const setFloating = useWorkspace((s) => s.setFloating);
  const [dragging, setDragging] = useState<DashboardDrag | null>(null);
  const [hover, setHover] = useState<DropHover | null>(null);
  const [newFloating, setNewFloating] = useState(false); // the Tiled / Floating toggle
  const shiftHeld = useShiftHeld();

  const floatsNow = () => newFloating !== shiftHeld.current;

  function onDragStart(event: DragStartEvent) {
    setDragging((event.active.data.current as DashboardDrag | undefined) ?? null);
  }

  // Re-render only when the highlighted zone or side changes, not on every pointer move
  function onDragMove(event: DragMoveEvent) {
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
    if (drag.kind === "add") addToDashboard(dashboardId, drag.sheetId, at);
    if (drag.kind === "object") addObject(dashboardId, drag.object, at);
    if (drag.kind === "move") {
      const rect = zoneRectInLayout(drag.zoneId);
      if (rect) setFloating(dashboardId, drag.zoneId, true, { ...rect, x, y });
    }
  }

  function onDragEnd(event: DragEndEvent) {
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
    if (drag.kind === "add") addToDashboard(dashboardId, drag.sheetId, { kind: "tiled", target });
    if (drag.kind === "object") addObject(dashboardId, drag.object, { kind: "tiled", target });
    if (drag.kind === "move") moveZone(dashboardId, drag.zoneId, target);
  }

  function onDragCancel() {
    setDragging(null);
    setHover(null);
  }

  return {
    dragging,
    hover,
    newFloating,
    setNewFloating,
    handlers: { onDragStart, onDragMove, onDragEnd, onDragCancel },
  };
}
