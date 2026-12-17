"use client";

import { IconArrowRight, IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import type { SourceTable } from "@/lib/dataSource";
import DataViewTabs from "./DataViewTabs";
import PanelHeader from "./PanelHeader";

// Every row on a page is drawn, so a page stops at this many
const MAX_ROWS = 1000;

type Props = {
  table: SourceTable;
  isRelated: boolean;
  page: number;
  pageCount: number;
  limit: number;
  onPage: (page: number) => void;
  onLimit: (limit: number) => void;
  onOpenSheet: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
};

// The bar above the grids: table name, counts, paging and the way into a worksheet
export default function GridToolbar(props: Props) {
  const { table, isRelated, page, pageCount, limit, onPage, onLimit, onOpenSheet } = props;

  // Typed rows apply on Enter or leaving the box; anything that isn't a count goes back
  function applyLimit(input: HTMLInputElement) {
    const typed = Math.round(Number(input.value));
    if (!Number.isFinite(typed) || typed < 1) {
      input.value = String(limit);
      return;
    }
    const next = Math.min(typed, MAX_ROWS);
    input.value = String(next);
    if (next !== limit) onLimit(next);
  }

  return (
    <PanelHeader
      name={table.name}
      fields={table.fields.length}
      rows={table.rowCount}
      collapsed={props.collapsed}
      onToggleCollapsed={props.onToggleCollapsed}
    >
      <DataViewTabs />
      {!isRelated && (
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
          Not related yet: its fields can&apos;t be used in a worksheet.
        </span>
      )}
      <div className="ml-auto flex items-center gap-3">
        <div className="flex items-center gap-1 rounded-lg border bg-pane p-0.5">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Previous page"
            disabled={page === 0}
            onClick={() => onPage(page - 1)}
          >
            <IconChevronLeft />
          </Button>
          <span className="px-1 font-mono text-xs text-muted-foreground tabular-nums">
            Page {page + 1} of {pageCount.toLocaleString()}
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Next page"
            disabled={page >= pageCount - 1}
            onClick={() => onPage(page + 1)}
          >
            <IconChevronRight />
          </Button>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="number"
            min={1}
            max={MAX_ROWS}
            defaultValue={limit}
            aria-label="Rows per page"
            onBlur={(e) => applyLimit(e.currentTarget)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applyLimit(e.currentTarget);
            }}
            className="h-7 w-20 rounded-md border bg-background px-2 text-xs text-foreground tabular-nums outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/20"
          />
          rows per page
        </label>
        <Button size="sm" onClick={onOpenSheet}>
          Go to worksheet
          <IconArrowRight />
        </Button>
      </div>
    </PanelHeader>
  );
}
