"use client";

// The Data Source page: the files on the left, the data model on top, then the data itself.
// The files sit in a full-height sidebar; the model and the data are panels on a soft background.

import { useState } from "react";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";
import { openWorkbookSheets } from "@/lib/loaders/excel";
import { useWorkspace } from "@/store/useWorkspace";
import ConnectionsPane from "./data-source/ConnectionsPane";
import MainTableView from "./data-source/MainTableView";
import ModelCanvas from "./data-source/ModelCanvas";
import RelationshipPanel from "./data-source/RelationshipPanel";
import TablePreview from "./data-source/TablePreview";

const PANEL = "overflow-hidden rounded-xl border bg-background shadow-xs";

export default function DataSourceTab({ onOpenSheet }: { onOpenSheet: () => void }) {
  const dataset = useWorkspace((s) => s.dataset);
  const source = useWorkspace((s) => s.dataSource);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The table whose relationship dialog is open
  const [editingId, setEditingId] = useState<string | null>(null);
  // The card a table was dropped on, or the line clicked: its parent in the relationship dialog
  const [editingParent, setEditingParent] = useState<string | undefined>(undefined);
  const connPane = usePaneSize("ds-connections", { initial: 240, min: 180, max: 400 });
  const canvasPane = usePaneSize("ds-canvas", { initial: 272, min: 120, max: 520 });
  if (!dataset || !source) return null;

  const main = source.tables[0];
  // A removed table, or one from a data source that was replaced, falls back to the main table
  const selected = source.tables.find((t) => t.id === selectedId) ?? main;
  function editRelationship(tableId: string, parentId?: string) {
    setEditingId(tableId);
    setEditingParent(parentId);
  }
  const editing = source.tables.find((t) => t.id === editingId && t.id !== main.id);
  // Not React state: read on each render, and every add or replace re-renders this tab
  const workbooks = openWorkbookSheets();

  return (
    <div className="flex h-full bg-pane">
      <ConnectionsPane
        source={source}
        workbooks={workbooks}
        onAdded={(tableId) => editRelationship(tableId)}
        paneKey={connPane.key}
        className="rounded-r-xl border-r bg-background"
        style={{ width: connPane.size }}
      />
      <ResizeHandle pane={connPane} label="Resize Connections" className="hidden md:block" />

      <div className="flex min-w-0 flex-1 flex-col p-2.5">
        <ModelCanvas
          source={source}
          selectedId={selected.id}
          onSelect={(id) => {
            setSelectedId(id);
            setEditingId(null);
          }}
          onEditRelationship={editRelationship}
          paneKey={canvasPane.key}
          className={PANEL}
          style={{ height: canvasPane.size }}
        />

        <ResizeHandle
          pane={canvasPane}
          label="Resize canvas"
          orientation="horizontal"
          className="my-1"
        />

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

        <div className={`${PANEL} flex min-h-0 flex-1 flex-col`}>
          {selected.id !== main.id && (
            <TablePreview
              key={selected.id}
              table={selected}
              version={dataset.version}
              isRelated={source.relationships.some((r) => r.tableId === selected.id)}
            />
          )}
          {selected.id === main.id && (
            <MainTableView dataset={dataset} tableName={main.name} onOpenSheet={onOpenSheet} />
          )}
        </div>
      </div>
    </div>
  );
}
