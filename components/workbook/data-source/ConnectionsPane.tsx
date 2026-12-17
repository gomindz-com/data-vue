"use client";

import { useRef } from "react";
import { IconPlus } from "@tabler/icons-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { DataSource } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import ConnectionRow, { isExcel } from "./ConnectionRow";
import ExcelSheetList from "./ExcelSheetList";
import { useAddTable } from "./useAddTable";

type Props = {
  source: DataSource;
  workbooks: Map<string, string[]>; // each Excel file in memory, and its sheets
  style: React.CSSProperties;
  paneKey: string;
  className?: string;
  onAdded: (tableId: string) => void;
};

// The left pane, as Tableau's: every file in the data source as a connection, with each Excel
// file's sheets under it, and an Add link to bring in another file
export default function ConnectionsPane(props: Props) {
  const { source, workbooks, style, paneKey, className, onAdded } = props;
  const fileInput = useRef<HTMLInputElement>(null);
  const { adding, failed, dismissFailed, addFile } = useAddTable(onAdded, { inlineErrors: true });
  // One row per file, in the order the files were added; the main table's file first
  const files: string[] = [];
  for (const table of source.tables) {
    const file = table.file ?? source.name;
    if (!files.includes(file)) files.push(file);
  }

  return (
    <aside
      data-pane={paneKey}
      className={cn("hidden shrink-0 flex-col overflow-y-auto md:flex", className)}
      style={style}
    >
      <div className="flex items-center justify-between px-3 pt-4 pb-2.5">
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
            if (file) addFile(file);
          }}
        />
      </div>

      <ul className="space-y-2 px-3 pb-3">
        {files.map((file) => {
          const sheets = workbooks.get(file);
          const onCanvas = new Set(
            source.tables.filter((t) => (t.file ?? source.name) === file).map((t) => t.name),
          );
          return (
            <ConnectionRow key={file} fileName={file}>
              {isExcel(file) && sheets && (
                <ExcelSheetList
                  fileName={file}
                  names={sheets}
                  onCanvas={onCanvas}
                  onAdded={onAdded}
                />
              )}
            </ConnectionRow>
          );
        })}
        {adding && <ConnectionRow fileName={adding} state="adding" />}
        {failed && (
          <ConnectionRow
            fileName={failed.name}
            state={{ error: failed.message, onDismiss: dismissFailed }}
          />
        )}
      </ul>
    </aside>
  );
}
