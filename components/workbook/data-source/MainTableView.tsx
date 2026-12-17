"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IconLayoutSidebarLeftExpand } from "@tabler/icons-react";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";
import { previewOptions } from "@/lib/query/queries";
import type { Dataset } from "@/lib/types";
import { cn } from "@/lib/utils";
import DataGrid from "./DataGrid";
import FieldsTable from "./FieldsTable";
import GridToolbar from "./GridToolbar";

type Props = {
  dataset: Dataset;
  tableName: string;
  onOpenSheet: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
};

// The data source as the worksheets see it: its fields beside a page of its rows
export default function MainTableView(props: Props) {
  const { dataset: source, tableName, onOpenSheet, collapsed, onToggleCollapsed } = props;
  // Count fields are a 1 on every row: worth nothing in a preview, and they can't be renamed
  const dataset = { ...source, fields: source.fields.filter((f) => !f.isCount) };
  const [limit, setLimit] = useState(100);
  const [page, setPage] = useState(0);
  const [showMeta, setShowMeta] = useState(true);
  const metaPane = usePaneSize("ds-fields", { initial: 380, min: 260, max: 640 });
  // The preview reads one page at a time from DuckDB, never the whole table
  const size = limit;
  const pageCount = Math.max(1, Math.ceil(dataset.rowCount / size));
  const current = Math.min(page, pageCount - 1);
  const preview = useQuery(previewOptions(dataset.version, dataset.fields, size, current * size));

  return (
    <>
      <GridToolbar
        dataset={dataset}
        tableName={tableName}
        page={current}
        pageCount={pageCount}
        limit={limit}
        onPage={setPage}
        onLimit={(next) => {
          setLimit(next);
          setPage(0);
        }}
        onOpenSheet={onOpenSheet}
        collapsed={collapsed}
        onToggleCollapsed={onToggleCollapsed}
      />

      <div className={cn("flex min-h-0 flex-1", collapsed && "hidden")}>
        {showMeta && (
          <FieldsTable
            dataset={dataset}
            paneKey={metaPane.key}
            style={{ width: metaPane.size }}
            onHide={() => setShowMeta(false)}
          />
        )}
        {showMeta && (
          <ResizeHandle pane={metaPane} label="Resize Fields" className="hidden lg:block" />
        )}
        {!showMeta && (
          <button
            type="button"
            onClick={() => setShowMeta(true)}
            aria-label="Show fields"
            className="hidden w-9 shrink-0 place-items-start justify-center border-r pt-3 text-muted-foreground hover:bg-muted/50 hover:text-foreground lg:grid"
          >
            <IconLayoutSidebarLeftExpand className="size-4" />
          </button>
        )}

        <DataGrid dataset={dataset} tableName={tableName} rows={preview.data ?? []} />
      </div>
    </>
  );
}
