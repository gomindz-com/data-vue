"use client";

// The Sheets list on a dashboard. Each sheet can be dragged onto the canvas, double-clicked,
// or added with its + button. Sheets that can't be added say why, in the row itself.

import { useDraggable } from "@dnd-kit/core";
import {
  IconChartBar,
  IconChartBarOff,
  IconChartDots,
  IconChartLine,
  IconChartScatter,
  IconCircleCheckFilled,
  IconPlus,
} from "@tabler/icons-react";
import { useWorkspace } from "@/store/useWorkspace";
import { pickChart, type ChartPlan } from "@/lib/charts/pickChart";
import { DASHBOARD_LIMIT, type Dashboard, type Sheet } from "@/lib/spec";
import { cn } from "@/lib/utils";

type RowState = "addable" | "placed" | "empty" | "full";

const REASON: Record<Exclude<RowState, "addable">, string> = {
  placed: "On dashboard",
  empty: "No chart yet",
  full: `Holds ${DASHBOARD_LIMIT}`,
};

// The sheet's chart type at a glance; horizontal bars are the bar icon turned sideways
function ChartIcon({ plan, className }: { plan: ChartPlan | null; className: string }) {
  if (!plan) return <IconChartBarOff className={className} />;
  if (plan.type === "scatter") return <IconChartScatter className={className} />;
  if (plan.mark === "line") return <IconChartLine className={className} />;
  if (plan.mark === "circle") return <IconChartDots className={className} />;
  return <IconChartBar className={cn(className, plan.horizontal && "rotate-90")} />;
}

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
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: sheet.id,
    data: { sheetName: sheet.name },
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
        "group flex h-8 items-center gap-2 px-3 text-sm outline-none select-none",
        addable && "cursor-grab hover:bg-muted focus-visible:bg-muted",
        !addable && "text-muted-foreground",
        isDragging && "opacity-40"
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
          className="grid size-6 place-items-center opacity-0 group-hover:opacity-100 hover:bg-background focus-visible:opacity-100"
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

export default function SheetsPane({ dashboard }: { dashboard: Dashboard }) {
  const dataset = useWorkspace((s) => s.dataset);
  const sheets = useWorkspace((s) => s.sheets);
  const addToDashboard = useWorkspace((s) => s.addToDashboard);
  if (!dataset) return null;
  const isFull = dashboard.sheetIds.length >= DASHBOARD_LIMIT;

  return (
    <div className="flex h-full flex-col">
      <h2 className="px-3 pt-3 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Sheets
      </h2>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {sheets.map((sheet) => {
          const plan = pickChart(sheet.spec, dataset.fields).plan;
          // Order matters: a placed sheet says so even when the dashboard is full
          let state: RowState = "addable";
          if (dashboard.sheetIds.includes(sheet.id)) state = "placed";
          else if (!plan) state = "empty";
          else if (isFull) state = "full";
          return (
            <SheetRow
              key={sheet.id}
              sheet={sheet}
              state={state}
              plan={plan}
              onAdd={() => addToDashboard(dashboard.id, sheet.id)}
            />
          );
        })}
      </ul>
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">
        Drag a sheet onto the dashboard, double-click it, or use its +.
      </p>
    </div>
  );
}
