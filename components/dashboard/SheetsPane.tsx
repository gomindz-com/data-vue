"use client";

// The Dashboard pane: the Sheets list, then Objects. Each sheet can be dragged onto the canvas,
// double-clicked, or added with its + button. Sheets that can't be added say why, in the row.

import { useDraggable } from "@dnd-kit/core";
import { IconCircleCheckFilled, IconPlus } from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import { pickChart, type ChartPlan } from "@/lib/charts/pickChart";
import { sheetIdsOf, type Dashboard, type Sheet } from "@/lib/spec";
import type { Placement } from "@/lib/dashboard/zones";
import { cn } from "@/lib/utils";
import ChartIcon from "./ChartIcon";
import ObjectsList from "./ObjectsList";
import type { DashboardDrag } from "./drag";

type RowState = "addable" | "placed" | "empty";

const REASON: Record<Exclude<RowState, "addable">, string> = {
  placed: "On dashboard",
  empty: "No chart yet",
};

function SheetRow({
  sheet,
  state,
  plan,
  onAdd,
}: {
  sheet: Sheet;
  state: RowState;
  plan: ChartPlan | null;
  onAdd: () => void;
}) {
  const addable = state === "addable";
  const drag: DashboardDrag = { kind: "add", sheetId: sheet.id, sheetName: sheet.name };
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `add:${sheet.id}`,
    data: drag,
    disabled: !addable,
  });

  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onDoubleClick={addable ? onAdd : undefined}
      aria-label={addable ? `${sheet.name}: drag onto the dashboard` : sheet.name}
      className={cn(
        "group mx-2 flex h-8 items-center gap-2 rounded-lg px-2 text-sm outline-none select-none",
        addable && "cursor-grab hover:bg-muted focus-visible:bg-muted",
        !addable && "text-muted-foreground",
        isDragging && "opacity-40",
      )}
    >
      <ChartIcon plan={plan} className={cn("size-4 shrink-0", addable && "text-brand")} />
      <span className="min-w-0 flex-1 truncate">{sheet.name}</span>
      {addable ? (
        <button
          type="button"
          aria-label={`Add ${sheet.name} to the dashboard`}
          onClick={onAdd}
          onPointerDown={(e) => e.stopPropagation()} // a click on + must not start a drag
          className="grid size-6 place-items-center rounded-md text-brand opacity-0 group-hover:opacity-100 hover:bg-brand/10 focus-visible:opacity-100"
        >
          <IconPlus className="size-3.5" />
        </button>
      ) : (
        <span className="flex shrink-0 items-center gap-1 text-xs">
          {state === "placed" && <IconCircleCheckFilled className="size-3.5 text-brand" />}
          {REASON[state]}
        </span>
      )}
    </li>
  );
}

export default function SheetsPane({
  dashboard,
  newFloating,
  onNewFloatingChange,
}: {
  dashboard: Dashboard;
  newFloating: boolean; // the Tiled / Floating toggle under Objects
  onNewFloatingChange: (floating: boolean) => void;
}) {
  const dataset = useWorkspace((s) => s.dataset);
  const sheets = useWorkspace((s) => s.sheets);
  const addToDashboard = useWorkspace((s) => s.addToDashboard);
  if (!dataset) return null;
  const placedIds = sheetIdsOf(dashboard);
  let placement: Placement = { kind: "tiled", target: null };
  if (newFloating) placement = { kind: "floating", x: 24, y: 24 };

  return (
    <div className="flex h-full flex-col">
      <h2 className="px-3 pt-3 pb-2 font-mono text-[11px] tracking-widest text-brand uppercase">
        Sheets
      </h2>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {sheets.map((sheet) => {
          const plan = pickChart(sheet.spec, dataset.fields).plan;
          let state: RowState = "addable";
          if (placedIds.includes(sheet.id)) state = "placed";
          else if (!plan) state = "empty";
          return (
            <SheetRow
              key={sheet.id}
              sheet={sheet}
              state={state}
              plan={plan}
              onAdd={() => addToDashboard(dashboard.id, sheet.id, placement)}
            />
          );
        })}
      </ul>
      <ObjectsList
        dashboardId={dashboard.id}
        newFloating={newFloating}
        onNewFloatingChange={onNewFloatingChange}
      />
      <p className="mx-3 mb-3 rounded-lg bg-pane px-2.5 py-2 text-[11px] leading-snug text-muted-foreground">
        Hold Shift while dragging to switch between tiled and floating.
      </p>
    </div>
  );
}
