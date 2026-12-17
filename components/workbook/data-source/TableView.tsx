"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IconLayoutSidebarLeftExpand } from "@tabler/icons-react";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";
import { previewOptions } from "@/lib/query/queries";
import { type DataSource, type SourceTable, viewColumns } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import DataGrid from "./DataGrid";
import FieldsTable from "./FieldsTable";
import GridToolbar from "./GridToolbar";

type Props = {
  source: DataSource;
  table: SourceTable;
  version: number;
  isRelated: boolean; // the main table counts as related
  onOpenSheet: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
};

// One table as it is in its own file, as Tableau shows a table of the data model: its fields
// beside a page of its rows. Fields are edited here, in their own table.
export default function TableView(props: Props) {
  const { source, table, version, isRelated, onOpenSheet, collapsed, onToggleCollapsed } = props;
  const [limit, setLimit] = useState(100);
  const [page, setPage] = useState(0);
  const [showMeta, setShowMeta] = useState(true);
  const metaPane = usePaneSize("ds-fields", { initial: 380, min: 260, max: 640 });
  // The preview reads one page at a time from DuckDB, never the whole table
  const pageCount = Math.max(1, Math.ceil(table.rowCount / limit));
  const current = Math.min(page, pageCount - 1);
  const preview = useQuery(previewOptions(version, table.fields, limit, current * limit, table.id));
  // Formats belong to the names charts use; a column charts can't use has none
  const chartNames = new Map<string, string>();
  for (const column of viewColumns(source)) {
    if (column.tableId === table.id && column.column !== null) {
      chartNames.set(column.column, column.name);
    }
  }

  return (
    <>
      <GridToolbar
        table={table}
        isRelated={isRelated}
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
            table={table}
            chartNames={chartNames}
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

        <DataGrid table={table} chartNames={chartNames} rows={preview.data ?? []} />
      </div>
    </>
  );
}
