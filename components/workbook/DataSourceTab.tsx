"use client";

// The Data Source page: connections on the left, the table canvas on top,
// then the fields grid and a preview of the data.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IconChevronRight } from "@tabler/icons-react";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";
import { openWorkbookSheets } from "@/lib/loaders/excel";
import { previewOptions } from "@/lib/query/queries";
import { useWorkspace } from "@/store/useWorkspace";
import ConnectionsPane from "./data-source/ConnectionsPane";
import DataGrid from "./data-source/DataGrid";
import FieldsTable from "./data-source/FieldsTable";
import GridToolbar from "./data-source/GridToolbar";
import ModelCanvas from "./data-source/ModelCanvas";
import RelationshipPanel from "./data-source/RelationshipPanel";
import TablePreview from "./data-source/TablePreview";

export default function DataSourceTab({ onOpenSheet }: { onOpenSheet: () => void }) {
  const dataset = useWorkspace((s) => s.dataset);
  const source = useWorkspace((s) => s.dataSource);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The table whose relationship is open in the lower half, as in Tableau
  const [editingId, setEditingId] = useState<string | null>(null);
  // The card a table was dropped on, or the line clicked: its parent in the relationship panel
  const [editingParent, setEditingParent] = useState<string | undefined>(undefined);
  const [limit, setLimit] = useState("100");
  const [page, setPage] = useState(0);
  const [showMeta, setShowMeta] = useState(true);
  const connPane = usePaneSize("ds-connections", { initial: 240, min: 180, max: 400 });
  const canvasPane = usePaneSize("ds-canvas", { initial: 272, min: 120, max: 520 });
  const metaPane = usePaneSize("ds-fields", { initial: 380, min: 260, max: 640 });
  // The preview reads one page at a time from DuckDB, never the whole table
  const size = Number(limit);
  const pageCount = Math.max(1, Math.ceil((dataset?.rowCount ?? 0) / size));
  const current = Math.min(page, pageCount - 1);
  const preview = useQuery({
    ...previewOptions(dataset?.version ?? 0, dataset?.fields ?? [], size, current * size),
    enabled: !!dataset,
  });
  if (!dataset || !source) return null;

  const main = source.tables[0];
  // A removed table, or one from a data source that was replaced, falls back to the main table
  const selected = source.tables.find((t) => t.id === selectedId) ?? main;
  const tableName = main.name;
  function editRelationship(tableId: string, parentId?: string) {
    setEditingId(tableId);
    setEditingParent(parentId);
  }
  const editing = source.tables.find((t) => t.id === editingId && t.id !== main.id);
  // Not React state: read on each render, and every add or replace re-renders this tab
  const workbook = openWorkbookSheets();

  return (
    <div className="flex h-full">
      <ConnectionsPane
        source={source}
        workbook={workbook}
        onAdded={(tableId) => editRelationship(tableId)}
        paneKey={connPane.key}
        style={{ width: connPane.size }}
      />
      <ResizeHandle pane={connPane} label="Resize Connections" className="hidden md:block" />

      <div className="flex min-w-0 flex-1 flex-col">
        <ModelCanvas
          source={source}
          selectedId={selected.id}
          onSelect={(id) => {
            setSelectedId(id);
            setEditingId(null);
          }}
          onEditRelationship={editRelationship}
          paneKey={canvasPane.key}
          style={{ height: canvasPane.size }}
        />

        <ResizeHandle pane={canvasPane} label="Resize canvas" orientation="horizontal" />

        {editing && (
          <RelationshipPanel
            key={editing.id}
            source={source}
            tableId={editing.id}
            parentId={editingParent}
            version={dataset.version}
            onClose={() => setEditingId(null)}
          />
        )}

        {!editing && selected.id !== main.id && (
          <TablePreview
            key={selected.id}
            table={selected}
            version={dataset.version}
            isRelated={source.relationships.some((r) => r.tableId === selected.id)}
          />
        )}

        {!editing && selected.id === main.id && (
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
          </>
        )}
      </div>
    </div>
  );
}
