"use client";

// The workbook toolbar: undo/redo, sheet actions, Show Me, theme.

import Link from "next/link";
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowsExchange,
  IconEraser,
  IconHome,
  type Icon,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import ThemeToggle from "@/components/app/ThemeToggle";
import { APP_NAME } from "@/lib/config";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { cn } from "@/lib/utils";

function ToolButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  pressed,
}: {
  icon: Icon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-pressed={pressed}
            disabled={disabled}
            onClick={onClick}
            className={cn(pressed && "bg-muted text-foreground")}
          />
        }
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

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

const Divider = () => <span aria-hidden className="mx-1 h-5 w-px bg-border" />;

export default function Toolbar({ onSheet }: { onSheet: boolean }) {
  const dataset = useWorkspace((s) => s.dataset);
  const canUndo = useWorkspace((s) => s.past.length > 0);
  const canRedo = useWorkspace((s) => s.future.length > 0);
  const spec = useWorkspace(selectSpec);
  const hasPills =
    spec.columns.length + spec.rows.length + spec.filters.length > 0 || spec.color !== null;
  const showMeOpen = useWorkspace((s) => s.showMeOpen);
  const { undo, redo, swapShelves, clearSheet, toggleShowMe } = useWorkspace.getState();

  return (
    <header className="flex h-11 shrink-0 items-center gap-0.5 border-b bg-background px-2">
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              href="/"
              aria-label="Start page"
              className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            />
          }
        >
          <IconHome className="size-4" />
        </TooltipTrigger>
        <TooltipContent>Start page</TooltipContent>
      </Tooltip>
      <Divider />
      <ToolButton icon={IconArrowBackUp} label="Undo" onClick={undo} disabled={!canUndo} />
      <ToolButton icon={IconArrowForwardUp} label="Redo" onClick={redo} disabled={!canRedo} />
      {onSheet && (
        <>
          <Divider />
          <ToolButton
            icon={IconArrowsExchange}
            label="Swap Rows and Columns"
            onClick={swapShelves}
            disabled={!hasPills}
          />
          <ToolButton icon={IconEraser} label="Clear sheet" onClick={clearSheet} disabled={!hasPills} />
        </>
      )}

      <div className="mx-auto flex min-w-0 items-center gap-2 px-3 text-sm">
        <span className="font-semibold">{APP_NAME}</span>
        <span className="text-muted-foreground">–</span>
        <span className="truncate text-muted-foreground">{dataset?.name}</span>
      </div>

      {onSheet && (
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={showMeOpen}
          onClick={toggleShowMe}
          className={cn(showMeOpen && "bg-muted")}
        >
          <ShowMeIcon />
          Show Me
        </Button>
      )}
      <ThemeToggle />
    </header>
  );
}
