"use client";

import { useRef, useState } from "react";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { DataSource } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import { connectFile, connectionTables } from "@/lib/loaders";
import ConnectionRow from "./ConnectionRow";
import ConnectionTables from "./ConnectionTables";
import { CARD_DRAG_TYPE } from "./useDropTarget";

type Props = {
  source: DataSource;
  style: React.CSSProperties;
  paneKey: string;
  className?: string;
  onAdded: (tableId: string) => void;
  onRemoveTable: (tableId: string) => void; // a card dragged off the canvas onto this pane
};

// The left pane, as Tableau's: every file brought in as a connection, with its tables under it.
// Adding a file only lists it here; dragging one of its tables onto the canvas puts it in the data
// source. A card dragged back here leaves the canvas, but its file stays listed.
export default function ConnectionsPane(props: Props) {
  const { source, style, paneKey, className, onAdded, onRemoveTable } = props;
  const [cardOver, setCardOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // The file being read, and the last one that couldn't be, shown in their own rows
  const [adding, setAdding] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ name: string; message: string } | null>(null);
  // Read on each render: connecting a file sets state here, and every canvas change re-renders
  const connections = connectionTables();

  async function connect(file: File) {
    setAdding(file.name);
    setFailed(null);
    try {
      await connectFile(file);
    } catch (err) {
      const message = err instanceof Error ? err.message : `Could not add ${file.name}`;
      setFailed({ name: file.name, message });
    } finally {
      setAdding(null);
    }
  }

  return (
    <aside
      data-pane={paneKey}
      className={cn("relative hidden shrink-0 flex-col overflow-hidden md:flex", className)}
      style={style}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(CARD_DRAG_TYPE)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setCardOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setCardOver(false);
      }}
      onDrop={(e) => {
        const tableId = e.dataTransfer.getData(CARD_DRAG_TYPE);
        if (!tableId) return;
        e.preventDefault();
        setCardOver(false);
        onRemoveTable(tableId);
      }}
    >
      {cardOver && (
        <div className="pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-lg border-2 border-dashed border-destructive/60 bg-destructive/5 text-sm font-medium text-destructive">
          <span className="flex items-center gap-1.5">
            <IconTrash className="size-4" />
            Drop to remove
          </span>
        </div>
      )}
      <div className="flex shrink-0 items-center justify-between px-3 pt-4 pb-2.5">
        <h2 className="font-mono text-[11px] tracking-widest text-brand uppercase">Sources</h2>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                disabled={adding !== null}
                onClick={() => fileInput.current?.click()}
                className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-brand hover:bg-brand/10 disabled:opacity-50"
              />
            }
          >
            <IconPlus className="size-3.5" />
            Add
          </TooltipTrigger>
          <TooltipContent>Add a CSV, JSON or Excel file</TooltipContent>
        </Tooltip>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,.json,.xlsx,.xls"
          className="hidden"
          aria-label="Add a file to this data source"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) connect(file);
          }}
        />
      </div>

      <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {[...connections].map(([file, tables]) => {
          const onCanvas = new Set(
            source.tables.filter((t) => (t.file ?? source.name) === file).map((t) => t.name),
          );
          return (
            <ConnectionRow key={file} fileName={file}>
              <ConnectionTables
                fileName={file}
                names={tables}
                onCanvas={onCanvas}
                onAdded={onAdded}
              />
            </ConnectionRow>
          );
        })}
        {adding && <ConnectionRow fileName={adding} state="adding" />}
        {failed && (
          <ConnectionRow
            fileName={failed.name}
            state={{ error: failed.message, onDismiss: () => setFailed(null) }}
          />
        )}
      </ul>
    </aside>
  );
}
