"use client";

// The workbook toolbar: only actions that work, in small groups. Sheet actions are off on the
// Data Source page and on dashboards.

import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowsExchange,
  IconCopy,
  IconDatabase,
  IconEraser,
  IconPresentation,
  IconSortAscending,
  IconSortDescending,
  IconTablePlus,
} from "@tabler/icons-react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { ToolGroup, ToolButton } from "./ToolButton";
import ShowMeButton from "./ShowMeButton";
import { useHeaderSort } from "./useHeaderSort";
import type { WorkbookView } from "./WorkbookShell";

// Present fullscreens this element: the worksheet's chart
export const SHEET_VIEW_ID = "sheet-view";

export default function Toolbar({
  view,
  onOpenSheet,
}: {
  view: WorkbookView;
  onOpenSheet: () => void; // leave the Data Source page for the active sheet
}) {
  const onSheet = view === "sheet";
  const dataset = useWorkspace((s) => s.dataset);
  const activeSheetId = useWorkspace((s) => s.activeSheetId);
  const canUndo = useWorkspace((s) => s.past.length > 0);
  const canRedo = useWorkspace((s) => s.future.length > 0);
  const spec = useWorkspace(selectSpec);
  const { undo, redo, swapShelves, clearSheet, addSheet, duplicateSheet } = useWorkspace.getState();
  const onShelves = spec.columns.length + spec.rows.length + spec.filters.length;
  const onMarks = [spec.color, spec.label, spec.size].filter((p) => p !== null).length;
  const hasPills =
    onShelves > 0 || onMarks > 0 || spec.detail.length > 0 || spec.tooltip.length > 0;

  const sort = useHeaderSort();

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 overflow-hidden border-b bg-background px-2.5">
      <ToolGroup>
        <ToolButton
          icon={IconArrowBackUp}
          label="Undo"
          shortcut="Ctrl+Z"
          onClick={undo}
          disabled={!canUndo}
        />
        <ToolButton
          icon={IconArrowForwardUp}
          label="Redo"
          shortcut="Ctrl+Y"
          onClick={redo}
          disabled={!canRedo}
        />
      </ToolGroup>

      <ToolGroup>
        <ToolButton
          icon={IconTablePlus}
          label="New Worksheet"
          onClick={() => {
            addSheet();
            onOpenSheet();
          }}
        />
        <ToolButton
          icon={IconCopy}
          label="Duplicate Sheet"
          disabled={!onSheet}
          onClick={() => duplicateSheet(activeSheetId)}
        />
        <ToolButton
          icon={IconEraser}
          label="Clear sheet"
          onClick={clearSheet}
          disabled={!onSheet || !hasPills}
        />
      </ToolGroup>

      <ToolGroup>
        <ToolButton
          icon={IconArrowsExchange}
          label="Swap Rows and Columns"
          onClick={swapShelves}
          disabled={!onSheet || !hasPills}
        />
        <ToolButton
          icon={IconSortAscending}
          label="Sort ascending"
          pressed={sort.sortedAs === "asc"}
          onClick={() => sort.sortBy("asc")}
          disabled={!onSheet || !sort.canSort}
        />
        <ToolButton
          icon={IconSortDescending}
          label="Sort descending"
          pressed={sort.sortedAs === "desc"}
          onClick={() => sort.sortBy("desc")}
          disabled={!onSheet || !sort.canSort}
        />
      </ToolGroup>

      <ToolGroup>
        <ToolButton
          icon={IconPresentation}
          label="Present"
          disabled={!onSheet}
          onClick={() => document.getElementById(SHEET_VIEW_ID)?.requestFullscreen()}
        />
      </ToolGroup>

      <div className="mx-auto hidden min-w-0 items-center gap-2 rounded-lg px-3 text-sm xl:flex">
        <span className="grid size-6 shrink-0 place-items-center rounded-md bg-brand/10 text-brand">
          <IconDatabase className="size-3.5" />
        </span>
        <span className="truncate font-medium">{dataset?.name}</span>
      </div>

      <ShowMeButton onSheet={onSheet} />
    </header>
  );
}
