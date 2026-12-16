"use client";

import { useRef } from "react";
import Link from "next/link";
import { IconFilePlus, IconPlus } from "@tabler/icons-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { DataSource } from "@/lib/dataSource";
import ExcelSheetList from "./ExcelSheetList";
import { useAddTable } from "./useAddTable";

const SOURCE_LABEL: Record<string, string> = {
  csv: "Text file",
  json: "JSON file",
  xlsx: "Microsoft Excel",
  xls: "Microsoft Excel",
};

function PaneHeading({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between px-3 pt-3 pb-2">
      <h2 className="text-sm font-semibold">{children}</h2>
      {action}
    </div>
  );
}

type Props = {
  source: DataSource;
  workbook: { fileName: string; names: string[] } | null;
  style: React.CSSProperties;
  paneKey: string;
  onAdded: (tableId: string) => void;
};

// The left pane: the connection, the open Excel file's sheets, and a way to add another file
export default function ConnectionsPane({ source, workbook, style, paneKey, onAdded }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const { adding, addFile } = useAddTable(onAdded);
  const ext = source.name.split(".").pop()?.toLowerCase() ?? "";
  const onCanvas = new Set(source.tables.map((t) => t.name));

  return (
    <aside
      data-pane={paneKey}
      className="hidden shrink-0 flex-col border-r bg-pane md:flex"
      style={style}
    >
      <PaneHeading
        action={
          <Tooltip>
            <TooltipTrigger
              render={
                <Link
                  href="/"
                  aria-label="Add a connection"
                  className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                />
              }
            >
              <IconPlus className="size-4" />
            </TooltipTrigger>
            <TooltipContent>Add a connection</TooltipContent>
          </Tooltip>
        }
      >
        Connections
      </PaneHeading>
      <div className="px-3">
        <div className="rounded-md border bg-background px-3 py-2">
          <p className="truncate text-sm font-medium">{source.name.replace(/\.[^.]+$/, "")}</p>
          <p className="text-xs text-muted-foreground">{SOURCE_LABEL[ext] ?? "File"}</p>
        </div>
      </div>

      {workbook && (
        <div className="mt-4 border-t">
          <PaneHeading>Sheets</PaneHeading>
          <ExcelSheetList
            fileName={workbook.fileName}
            names={workbook.names}
            onCanvas={onCanvas}
            onAdded={onAdded}
          />
        </div>
      )}

      <div className="mt-4 border-t px-3 pt-3">
        <input
          ref={fileInput}
          type="file"
          accept=".csv,.json,.xlsx,.xls"
          className="hidden"
          aria-label="Add a file to this data source"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) addFile(file);
          }}
        />
        <button
          type="button"
          disabled={adding !== null}
          onClick={() => fileInput.current?.click()}
          className="flex w-full items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <IconFilePlus className="size-4" />
          {adding ? `Adding ${adding}…` : "Add a file"}
        </button>
        <p className="pt-2 text-xs text-muted-foreground">
          CSV, JSON or Excel. Drag a sheet or file onto the canvas to add it too.
        </p>
      </div>
    </aside>
  );
}
