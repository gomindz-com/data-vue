"use client";

// The open dashboard: the left pane (Dashboard and Layout tabs) | canvas. Drops are worked out in
// useDashboardDrop; the zone selected for the Layout pane is shared through the layout context.

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";
import { useWorkspace } from "@/store/useWorkspace";
import type { Dashboard } from "@/lib/spec";
import DashboardCanvas from "./DashboardCanvas";
import DashboardPane from "./DashboardPane";
import { LayoutContext, type LayoutInfo } from "./layoutContext";
import { useDashboardDrop } from "./useDashboardDrop";

export default function DashboardView({ dashboard }: { dashboard: Dashboard }) {
  const sheets = useWorkspace((s) => s.sheets);
  const drop = useDashboardDrop(dashboard.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const sheetsPane = usePaneSize("dash-sheets", { initial: 224, min: 170, max: 380 });

  // A small move starts a drag, so double-clicking a sheet doesn't
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor),
  );

  const layout: LayoutInfo = {
    dashboardId: dashboard.id,
    rootId: dashboard.layouts.default.id,
    sheets,
    dragging: drop.dragging !== null,
    hover: drop.hover,
    selectedId,
    select: setSelectedId,
  };

  return (
    <LayoutContext.Provider value={layout}>
      <DndContext
        id="dashboard"
        sensors={sensors}
        collisionDetection={pointerWithin}
        {...drop.handlers}
      >
        <div className="flex h-full bg-pane">
          <aside
            data-pane={sheetsPane.key}
            className="shrink-0 overflow-hidden rounded-r-xl border-r bg-background"
            style={{ width: sheetsPane.size }}
          >
            <DashboardPane
              dashboard={dashboard}
              newFloating={drop.newFloating}
              onNewFloatingChange={drop.setNewFloating}
            />
          </aside>
          <ResizeHandle pane={sheetsPane} label="Resize Sheets pane" />
          <main className="min-w-0 flex-1">
            <DashboardCanvas dashboard={dashboard} />
          </main>
        </div>

        <DragOverlay dropAnimation={null}>
          {drop.dragging && (
            <div className="w-fit rounded-lg border bg-background px-3 py-1.5 text-sm font-medium shadow-lg">
              {drop.dragging.sheetName}
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </LayoutContext.Provider>
  );
}
