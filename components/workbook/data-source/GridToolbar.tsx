"use client";

import { IconArrowRight, IconChevronLeft, IconChevronRight, IconTable } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Dataset } from "@/lib/types";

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
    <div className="flex h-11 shrink-0 items-center gap-4 border-b bg-pane px-4 text-sm">
      <span className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1">
        <IconTable className="size-4 text-muted-foreground" />
        <span className="max-w-48 truncate">{tableName}</span>
      </span>
      <span className="text-muted-foreground tabular-nums">
        {dataset.fields.length} fields {dataset.rowCount.toLocaleString()} rows
      </span>
      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Previous page"
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
        >
          <IconChevronLeft />
        </Button>
        <span className="text-muted-foreground tabular-nums">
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
        <Select
          value={limit}
          onValueChange={(v) => {
            if (v) onLimit(v);
          }}
        >
          <SelectTrigger size="sm" className="w-20 bg-background">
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
        <span className="text-muted-foreground">rows per page</span>
        <Button size="sm" onClick={onOpenSheet} className="ml-3">
          Go to worksheet
          <IconArrowRight />
        </Button>
      </div>
    </div>
  );
}
