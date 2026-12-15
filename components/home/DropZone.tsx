"use client";

import { useEffect, useRef, useState } from "react";
import { IconLoader2, IconUpload } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/duckdb/db";
import { useImportFile } from "@/lib/useImportFile";
import { cn } from "@/lib/utils";

export const ACCEPT_ALL = ".csv,.json,.xlsx,.xls";

export default function DropZone() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const { importFile, loading } = useImportFile();

  // Start DuckDB (~3 s on a first visit) while the user picks a file. A failed start is
  // ignored here: the import calls getDb again and reports the error then.
  useEffect(() => {
    getDb().catch(() => {});
  }, []);

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) importFile(file);
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        "flex flex-col items-center gap-4 rounded-xl border-2 border-dashed bg-card px-6 py-12 text-center transition-colors",
        dragging
          ? "border-brand bg-brand/5"
          : "border-border hover:border-brand/40"
      )}
    >
      <div
        className={cn(
          "grid size-12 place-items-center rounded-full bg-brand/10 text-brand transition-transform",
          dragging && "scale-110"
        )}
      >
        {loading ? (
          <IconLoader2 className="size-6 animate-spin" />
        ) : (
          <IconUpload className="size-6" />
        )}
      </div>

      <div className="space-y-1">
        <p className="font-medium">
          {dragging ? "Drop to open" : "Drag a file here"}
        </p>
        <p className="text-sm text-muted-foreground">CSV, Excel or JSON</p>
      </div>

      <Button
        size="lg"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
      >
        {loading ? "Opening…" : "Browse files"}
      </Button>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ALL}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) importFile(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}
