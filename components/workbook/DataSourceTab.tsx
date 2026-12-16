"use client";

// The Data Source page: connections on the left, the table canvas on top,
// then the fields grid and a preview of the data.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IconChevronRight, IconDatabase, IconTable } from "@tabler/icons-react";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";
import { openExcelSheets } from "@/lib/loaders/excel";
import { previewOptions } from "@/lib/query/queries";
import { useWorkspace } from "@/store/useWorkspace";
import ConnectionsPane from "./data-source/ConnectionsPane";
import DataGrid from "./data-source/DataGrid";
import FieldsTable from "./data-source/FieldsTable";
import GridToolbar from "./data-source/GridToolbar";

export default function DataSourceTab({ onOpenSheet }: { onOpenSheet: () => void }) {
  const dataset = useWorkspace((s) => s.dataset);
  const [limit, setLimit] = useState("100");
  const [page, setPage] = useState(0);
  const [showMeta, setShowMeta] = useState(true);
  const connPane = usePaneSize("ds-connections", { initial: 240, min: 180, max: 400 });
  const canvasPane = usePaneSize("ds-canvas", { initial: 176, min: 120, max: 420 });
  const metaPane = usePaneSize("ds-fields", { initial: 380, min: 260, max: 640 });
  // The preview reads one page at a time from DuckDB, never the whole table
  const size = Number(limit);
  const pageCount = Math.max(1, Math.ceil((dataset?.rowCount ?? 0) / size));
  const current = Math.min(page, pageCount - 1);
  const preview = useQuery({
    ...previewOptions(dataset?.version ?? 0, dataset?.fields ?? [], size, current * size),
    enabled: !!dataset,
  });
  if (!dataset) return null;

  const ext = dataset.name.split(".").pop()?.toLowerCase() ?? "";
  const baseName = dataset.name.replace(/\.[^.]+$/, "");
  // An Excel source names its table after the loaded sheet. Read on each render: switching a
  // sheet goes through setDataset, which re-renders this tab.
  const sheets = openExcelSheets(dataset.name);
  const tableName = sheets?.active ?? dataset.name;

  return (
    <div className="flex h-full">
      <ConnectionsPane
        dataset={dataset}
        ext={ext}
        baseName={baseName}
        sheets={sheets}
        paneKey={connPane.key}
        style={{ width: connPane.size }}
      />
      <ResizeHandle pane={connPane} label="Resize Connections" className="hidden md:block" />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* canvas */}
        <section
          data-pane={canvasPane.key}
          className="shrink-0 overflow-hidden border-b px-6 py-4"
          style={{ height: canvasPane.size }}
        >
          <div className="flex items-center gap-2">
            <IconDatabase className="size-5 text-muted-foreground" />
            <h1 className="truncate text-2xl font-light">{baseName}</h1>
            <div className="ml-auto hidden items-center gap-5 text-sm sm:flex">
              <span className="text-muted-foreground">Connection</span>
              <span className="flex items-center gap-1.5">
                <span className="grid size-3.5 place-items-center rounded-full border border-foreground/60">
                  <span className="size-1.5 rounded-full bg-foreground" />
                </span>
                In browser
              </span>
            </div>
          </div>
          <div className="mt-7 inline-flex items-center gap-2 rounded-sm border border-dimension/50 bg-dimension-muted px-3 py-1.5 text-sm font-medium shadow-xs">
            <IconTable className="size-4 text-dimension" />
            {tableName}
          </div>
        </section>

        <ResizeHandle pane={canvasPane} label="Resize canvas" orientation="horizontal" />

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
        />

        <div className="flex min-h-0 flex-1">
          {showMeta && (
            <FieldsTable
              dataset={dataset}
              tableName={tableName}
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
              className="hidden w-6 shrink-0 place-items-center border-r text-muted-foreground hover:bg-muted lg:grid"
            >
              <IconChevronRight className="size-4" />
            </button>
          )}

          <DataGrid dataset={dataset} tableName={tableName} rows={preview.data ?? []} />
        </div>
      </div>
    </div>
  );
}
