"use client";

import { IconArrowRight, IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Dataset } from "@/lib/types";
import DataViewTabs from "./DataViewTabs";
import PanelHeader from "./PanelHeader";

export const ROW_OPTIONS = ["20", "50", "100"];

type Props = {
  dataset: Dataset;
  tableName: string;
  page: number;
  pageCount: number;
  limit: string;
  onPage: (page: number) => void;
  onLimit: (limit: string) => void;
  onOpenSheet: () => void;
};

// The bar above the grids: table name, counts, paging and the way into a worksheet
export default function GridToolbar(props: Props) {
  const { dataset, tableName, page, pageCount, limit, onPage, onLimit, onOpenSheet } = props;

  return (
    <PanelHeader name={tableName} fields={dataset.fields.length} rows={dataset.rowCount}>
      <DataViewTabs />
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
          <Select
            value={limit}
            onValueChange={(v) => {
              if (v) onLimit(v);
            }}
          >
            <SelectTrigger size="sm" className="w-20 bg-background" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROW_OPTIONS.map((o) => (
                <SelectItem key={o} value={o}>
                  {o}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
