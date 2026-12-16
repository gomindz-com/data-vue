"use client";

import { useState } from "react";
import { IconDatabase, IconLoader2 } from "@tabler/icons-react";
import type { DataSource } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import TableCard from "./TableCard";
import { SHEET_DRAG_TYPE, useAddTable } from "./useAddTable";

type Props = {
  source: DataSource;
  selectedId: string;
  onSelect: (id: string) => void;
  onEditRelationship: (tableId: string) => void;
  style: React.CSSProperties;
  paneKey: string;
};

// Tableau's canvas: the main table on the left, every other table joined to it by a line
// (solid when related, dashed when not). Sheets and files dropped here become tables.
export default function ModelCanvas(props: Props) {
  const { source, selectedId, onSelect, onEditRelationship, style, paneKey } = props;
  const { adding, addSheet, addFile } = useAddTable(onEditRelationship);
  const [dragOver, setDragOver] = useState(false);
  const [main, ...others] = source.tables;
  const relatedIds = new Set(source.relationships.map((r) => r.tableId));
  const baseName = source.name.replace(/\.[^.]+$/, "");

  function acceptsDrag(e: React.DragEvent) {
    const types = e.dataTransfer.types;
    return types.includes(SHEET_DRAG_TYPE) || types.includes("Files");
  }

  function drop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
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

      <div className="mt-6 flex items-center">
        <TableCard
          table={main}
          isMain
          isRelated
          selected={selectedId === main.id}
          onSelect={() => onSelect(main.id)}
        />

        {others.length > 0 && (
          <>
            <span className="h-px w-6 bg-muted-foreground/50" />
            <ul className="flex flex-col gap-2 border-l border-muted-foreground/50 py-1">
              {others.map((table) => {
                const isRelated = relatedIds.has(table.id);
                return (
                  <li key={table.id} className="flex items-center">
                    <button
                      type="button"
                      aria-label={`Relationship: ${main.name} and ${table.name}`}
                      title={isRelated ? "Edit relationship" : "Relate"}
                      onClick={() => onEditRelationship(table.id)}
                      className="group flex h-5 w-8 items-center"
                    >
                      <span
                        className={cn(
                          "w-full border-t-2 border-muted-foreground/50 group-hover:border-dimension",
                          !isRelated && "border-dashed",
                        )}
                      />
                    </button>
                    <TableCard
                      table={table}
                      isMain={false}
                      isRelated={isRelated}
                      selected={selectedId === table.id}
                      onSelect={() => onSelect(table.id)}
                      onEditRelationship={() => onEditRelationship(table.id)}
                    />
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <p
          className={cn(
            "ml-6 flex items-center gap-2 rounded-sm border border-dashed px-3 py-2 text-xs text-muted-foreground",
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
