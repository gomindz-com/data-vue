"use client";

import { useRef, useState } from "react";
import { IconDatabase, IconLoader2 } from "@tabler/icons-react";
import type { DataSource } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/store/useWorkspace";
import DropLine from "./DropLine";
import RelationshipTree from "./RelationshipTree";
import { SHEET_DRAG_TYPE, useAddTable } from "./useAddTable";
import { useDropTarget } from "./useDropTarget";

type Props = {
  source: DataSource;
  selectedId: string;
  onSelect: (id: string) => void;
  onEditRelationship: (tableId: string, parentId?: string) => void;
  style: React.CSSProperties;
  paneKey: string;
};

// Tableau's canvas: tables in a tree under the main table. A sheet or file dropped here becomes
// a table, and its relationship opens straight away, to the table the drag line points at.
export default function ModelCanvas(props: Props) {
  const { source, selectedId, onSelect, onEditRelationship, style, paneKey } = props;
  // Read when the new table has loaded, so it's a ref, not state
  const dropParent = useRef<string | undefined>(undefined);
  const placeTable = useWorkspace((s) => s.placeTable);
  // The new table hangs from the card it was dropped by, related or not, then its relationship opens
  const { adding, addSheet, addFile } = useAddTable(async (tableId) => {
    const parentId = dropParent.current;
    if (parentId) await placeTable(tableId, parentId);
    onEditRelationship(tableId, parentId);
  });
  const [dragOver, setDragOver] = useState(false);
  const { treeRef, target, track, clear } = useDropTarget();
  const baseName = source.name.replace(/\.[^.]+$/, "");

  function acceptsDrag(e: React.DragEvent) {
    const types = e.dataTransfer.types;
    return types.includes(SHEET_DRAG_TYPE) || types.includes("Files");
  }

  function drop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    dropParent.current = target?.tableId;
    clear();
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
        track(e);
      }}
      onDragLeave={(e) => {
        // Leaving a card for the canvas around it is still inside
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setDragOver(false);
        clear();
      }}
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
        <div ref={treeRef} className="relative">
          <RelationshipTree
            source={source}
            selectedId={selectedId}
            dropTargetId={target?.tableId}
            onSelect={onSelect}
            onEditRelationship={onEditRelationship}
          />
          {target && <DropLine target={target} />}
        </div>

        {/* The hint is for an empty canvas; once a table is added, only the loading note stays */}
        {(source.tables.length === 1 || adding) && (
          <p
            className={cn(
              "flex items-center gap-2 rounded-sm border border-dashed px-3 py-2 text-xs text-muted-foreground",
              dragOver && "border-dimension text-foreground",
            )}
          >
            {adding && <IconLoader2 className="size-3.5 animate-spin" />}
            {adding ? `Adding ${adding}…` : "Drag sheets or files here to add tables"}
          </p>
        )}
      </div>
    </section>
  );
}
