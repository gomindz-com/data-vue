"use client";

import { useState } from "react";
import { IconCheck, IconLoader2, IconTable } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { loadConnectedTable } from "@/lib/loaders";
import { useWorkspace } from "@/store/useWorkspace";
import { type SheetDrag, SHEET_DRAG_TYPE, useAddTable } from "./useAddTable";

type Props = {
  fileName: string;
  names: string[];
  onCanvas: Set<string>;
  onAdded: (tableId: string) => void;
};

// The tables of one connection: an Excel file's sheets, or a CSV or JSON file itself. Drag one
// onto the canvas, or click it to add it as a table or to start over from it (that clears the
// worksheets, so it says so first).
export default function ConnectionTables({ fileName, names, onCanvas, onAdded }: Props) {
  const openDataSource = useWorkspace((s) => s.openDataSource);
  const { adding, addSheet } = useAddTable(onAdded);
  const [open, setOpen] = useState<string | null>(null);
  const [replacing, setReplacing] = useState<string | null>(null);

  async function replaceWith(sheetName: string) {
    setOpen(null);
    setReplacing(sheetName);
    try {
      openDataSource(await loadConnectedTable(fileName, sheetName));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load that table");
    } finally {
      setReplacing(null);
    }
  }

  const busy = adding !== null || replacing !== null;

  return (
    <ul className="space-y-px py-0.5">
      {names.map((name) => {
        const isOnCanvas = onCanvas.has(name);
        let icon = <IconTable className="size-4 shrink-0 text-muted-foreground" />;
        if (adding === name || replacing === name) {
          icon = <IconLoader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />;
        }

        return (
          <li key={name}>
            <Popover open={open === name} onOpenChange={(next) => setOpen(next ? name : null)}>
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    draggable={!isOnCanvas}
                    onDragStart={(e) => {
                      const drag: SheetDrag = { file: fileName, sheet: name };
                      e.dataTransfer.setData(SHEET_DRAG_TYPE, JSON.stringify(drag));
                    }}
                    disabled={busy}
                    className="group flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-brand/5"
                  />
                }
              >
                {icon}
                <span className="truncate">{name}</span>
                {isOnCanvas && (
                  <IconCheck aria-label="on the canvas" className="ml-auto size-4 text-brand" />
                )}
              </PopoverTrigger>
              <PopoverContent side="right" className="w-72 space-y-3">
                <PopoverTitle>{name}</PopoverTitle>
                {isOnCanvas ? (
                  <p className="text-sm text-muted-foreground">This table is on the canvas.</p>
                ) : (
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setOpen(null);
                      addSheet(fileName, name);
                    }}
                  >
                    Add to data source
                  </Button>
                )}
                <div className="space-y-1.5 border-t pt-3">
                  <p className="text-xs text-muted-foreground">
                    Or start a new workbook from this table alone. Your worksheets and dashboards
                    are cleared.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => replaceWith(name)}
                  >
                    Replace data source
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </li>
        );
      })}
    </ul>
  );
}
