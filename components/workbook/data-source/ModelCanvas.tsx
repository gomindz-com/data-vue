"use client";

import { useRef, useState } from "react";
import { IconDatabase, IconLoader2 } from "@tabler/icons-react";
import type { DataSource } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import RelationshipTree from "./RelationshipTree";
import { SHEET_DRAG_TYPE, useAddTable } from "./useAddTable";

type Props = {
  source: DataSource;
  selectedId: string;
  onSelect: (id: string) => void;
  onEditRelationship: (tableId: string, parentId?: string) => void;
  style: React.CSSProperties;
  paneKey: string;
};

// Tableau's canvas: tables in a tree under the main table. A sheet or file dropped here becomes
// a table, and its relationship opens straight away, to the card it was dropped on if any.
export default function ModelCanvas(props: Props) {
  const { source, selectedId, onSelect, onEditRelationship, style, paneKey } = props;
  // Read when the new table has loaded, so it's a ref, not state
  const dropParent = useRef<string | undefined>(undefined);
  const { adding, addSheet, addFile } = useAddTable((tableId) =>
    onEditRelationship(tableId, dropParent.current),
  );
  const [dragOver, setDragOver] = useState(false);
  const baseName = source.name.replace(/\.[^.]+$/, "");

  function acceptsDrag(e: React.DragEvent) {
    const types = e.dataTransfer.types;
    return types.includes(SHEET_DRAG_TYPE) || types.includes("Files");
  }

  function drop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const card = (e.target as HTMLElement).closest("[data-table-id]");
    dropParent.current = card?.getAttribute("data-table-id") ?? undefined;
    const sheetName = e.dataTransfer.getData(SHEET_DRAG_TYPE);
    if (sheetName) {
      addSheet(sheetName);
      return;
    }
    const file = e.dataTransfer.files[0];
    if (file) addFile(file);
  }

  return (
    <section
      data-pane={paneKey}
      aria-label="Data source canvas"
      onDragOver={(e) => {
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={drop}
      className={cn(
        "shrink-0 overflow-auto border-b px-6 py-4 transition-colors",
        dragOver && "bg-dimension-muted/40",
      )}
      style={style}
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

      <div className="mt-6 flex items-start gap-6">
        <RelationshipTree
          source={source}
          selectedId={selectedId}
          onSelect={onSelect}
          onEditRelationship={onEditRelationship}
        />

        <p
          className={cn(
            "flex items-center gap-2 rounded-sm border border-dashed px-3 py-2 text-xs text-muted-foreground",
            dragOver && "border-dimension text-foreground",
          )}
        >
          {adding && <IconLoader2 className="size-3.5 animate-spin" />}
          {adding ? `Adding ${adding}…` : "Drag sheets or files here to add tables"}
        </p>
      </div>
    </section>
  );
}
