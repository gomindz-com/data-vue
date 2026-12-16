"use client";

import { useRef, useState } from "react";
import { IconFileSpreadsheet, IconFileText, IconJson, IconUpload } from "@tabler/icons-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ACCEPT_ALL = ".csv,.json,.xlsx,.xls";

const FORMATS = [
  { label: "Excel", accept: ".xlsx,.xls", Icon: IconFileSpreadsheet },
  { label: "CSV", accept: ".csv", Icon: IconFileText },
  { label: "JSON", accept: ".json", Icon: IconJson },
];

export default function DropZone({ onFile }: { onFile: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  // One input serves every button; each format narrows the picker before opening it
  function openPicker(accept: string) {
    const input = inputRef.current;
    if (!input) return;
    input.accept = accept;
    input.click();
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFile(file);
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className="flex flex-1 flex-col gap-6 rounded-2xl border bg-card p-6 sm:p-10"
    >
      <div className="space-y-2">
        <p className="font-mono text-xs tracking-widest text-brand uppercase">New workbook</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Upload a file to start
        </h1>
        <p className="text-muted-foreground">
          Files are read on your machine with DuckDB; nothing leaves your browser.
        </p>
      </div>

      {/* The upload target: clicking anywhere in it opens the picker; drops land on the whole panel */}
      <button
        type="button"
        onClick={() => openPicker(ACCEPT_ALL)}
        className={cn(
          "group flex min-h-72 flex-1 flex-col items-center justify-center gap-5 rounded-2xl border-2 border-dashed p-8 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          dragging
            ? "border-brand bg-brand/10"
            : "border-brand/40 bg-brand/[0.03] hover:border-brand hover:bg-brand/5",
        )}
      >
        <span
          className={cn(
            "grid size-20 place-items-center rounded-3xl bg-brand text-brand-foreground shadow-xl shadow-brand/30 transition-transform duration-300 group-hover:-translate-y-1",
            dragging && "scale-110 -rotate-6",
          )}
        >
          <IconUpload className="size-9" />
        </span>
        <span className="space-y-1">
          <span className="block text-xl font-semibold">
            {dragging ? "Let go to upload" : "Drag and drop your file here"}
          </span>
          <span className="block text-sm text-muted-foreground">
            or{" "}
            <span className="font-medium text-brand underline-offset-4 group-hover:underline">
              click to browse
            </span>{" "}
            · Excel, CSV or JSON
          </span>
        </span>
        <span className={cn(buttonVariants({ size: "lg" }), "pointer-events-none")}>
          Choose a file
        </span>
      </button>

      <div className="flex flex-wrap items-center gap-2">
        <span className="pr-1 text-sm text-muted-foreground">Only want one type?</span>
        {FORMATS.map(({ label, accept, Icon }) => (
          <Button key={label} variant="outline" onClick={() => openPicker(accept)}>
            <Icon className="text-brand" />
            {label}
          </Button>
        ))}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ALL}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}
