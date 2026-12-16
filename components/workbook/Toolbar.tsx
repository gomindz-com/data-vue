"use client";

// The workbook toolbar, in Tableau Desktop's order. Buttons for features we have work;
// the rest are shown greyed out as "coming soon". Sheet actions are off on the Data Source page.

import { useRouter } from "next/navigation";
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowsExchange,
  IconArrowsMaximize,
  IconCopy,
  IconDatabasePlus,
  IconDeviceFloppy,
  IconEraser,
  IconHighlight,
  IconHome,
  IconLayoutSidebar,
  IconPaperclip,
  IconPin,
  IconRefresh,
  IconShare,
  IconSortAscending,
  IconSortDescending,
  IconTablePlus,
  IconTag,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/app/ThemeToggle";
import { APP_NAME } from "@/lib/config";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { cn } from "@/lib/utils";
import { Divider, SoonSelect, ToolButton } from "./ToolButton";
import { useUndoShortcuts } from "./useUndoShortcuts";
import type { WorkbookView } from "./WorkbookShell";

// Show Me's icon: a tiny bar chart in the chart palette
function ShowMeIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden>
      <rect x="1.5" y="8" width="3.5" height="6.5" rx="0.75" fill="var(--series-1)" />
      <rect x="6.25" y="3" width="3.5" height="11.5" rx="0.75" fill="var(--series-2)" />
      <rect x="11" y="6" width="3.5" height="8.5" rx="0.75" fill="var(--series-3)" />
    </svg>
  );
}

export default function Toolbar({
  view,
  onOpenSheet,
}: {
  view: WorkbookView;
  onOpenSheet: () => void; // leave the Data Source page for the active sheet
}) {
  const onSheet = view === "sheet"; // sheet actions are off on the Data Source page and dashboards
  const router = useRouter();
  const dataset = useWorkspace((s) => s.dataset);
  const activeSheetId = useWorkspace((s) => s.activeSheetId);
  const canUndo = useWorkspace((s) => s.past.length > 0);
  const canRedo = useWorkspace((s) => s.future.length > 0);
  const spec = useWorkspace(selectSpec);
  const showMeOpen = useWorkspace((s) => s.showMeOpen);
  const { undo, redo, swapShelves, clearSheet, toggleShowMe, addSheet, duplicateSheet } =
    useWorkspace.getState();
  const onShelves = spec.columns.length + spec.rows.length + spec.filters.length;
  const onMarks = [spec.color, spec.label, spec.size].filter((p) => p !== null).length;
  useUndoShortcuts();
  const hasPills = onShelves > 0 || onMarks > 0 || spec.detail.length > 0 || spec.tooltip.length > 0;

  return (
    <header className="flex h-11 shrink-0 items-center gap-0.5 overflow-hidden border-b bg-background px-2">
      <ToolButton icon={IconHome} label="Start page" onClick={() => router.push("/")} />
      <Divider />

      <ToolButton icon={IconArrowBackUp} label="Undo" shortcut="Ctrl+Z" onClick={undo} disabled={!canUndo} />
      <ToolButton icon={IconArrowForwardUp} label="Redo" shortcut="Ctrl+Y" onClick={redo} disabled={!canRedo} />
      <ToolButton icon={IconDeviceFloppy} label="Save" soon />
      <ToolButton icon={IconDatabasePlus} label="New Data Source" onClick={() => router.push("/")} />
      <ToolButton icon={IconRefresh} label="Refresh data source" soon />
      <Divider />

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
      <ToolButton icon={IconEraser} label="Clear sheet" onClick={clearSheet} disabled={!onSheet || !hasPills} />
      <Divider />

      <ToolButton
        icon={IconArrowsExchange}
        label="Swap Rows and Columns"
        onClick={swapShelves}
        disabled={!onSheet || !hasPills}
      />
      <ToolButton icon={IconSortAscending} label="Sort ascending" soon />
      <ToolButton icon={IconSortDescending} label="Sort descending" soon />
      <Divider />

      <ToolButton icon={IconHighlight} label="Highlight" soon />
      <ToolButton icon={IconPaperclip} label="Group members" soon />
      <ToolButton icon={IconTag} label="Show mark labels" soon />
      <ToolButton icon={IconPin} label="Fix axes" soon />
      <Divider />

      <SoonSelect label="Fit" value="Standard" />
      <Divider />

      <ToolButton icon={IconLayoutSidebar} label="Show/Hide Cards" soon />
      <ToolButton icon={IconArrowsMaximize} label="Presentation mode" soon />
      <Divider />
      <ToolButton icon={IconShare} label="Share workbook" soon />

      <div className="mx-auto hidden min-w-0 items-center gap-2 px-3 text-sm xl:flex">
        <span className="font-semibold">{APP_NAME}</span>
        <span className="text-muted-foreground">–</span>
        <span className="truncate text-muted-foreground">{dataset?.name}</span>
      </div>

      <Button
        variant="ghost"
        size="sm"
        aria-pressed={onSheet && showMeOpen}
        disabled={!onSheet}
        onClick={toggleShowMe}
        className={cn("ml-auto shrink-0 xl:ml-0", onSheet && showMeOpen && "bg-muted")}
      >
        <ShowMeIcon />
        Show Me
      </Button>
      <ThemeToggle />
    </header>
  );
}
