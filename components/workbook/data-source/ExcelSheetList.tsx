"use client";

import { useState } from "react";
import { IconLoader2, IconTable } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { loadExcelSheet } from "@/lib/loaders";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/store/useWorkspace";

type Props = { fileName: string; sheets: { names: string[]; active: string } };

// Every sheet of the workbook. Only one loads at a time, as the "data" table the charts read,
// and setDataset starts a fresh workbook, so switching asks first.
export default function ExcelSheetList({ fileName, sheets }: Props) {
  const setDataset = useWorkspace((s) => s.setDataset);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  async function switchTo(sheetName: string) {
    setConfirming(null);
    setLoading(sheetName);
    try {
      setDataset(await loadExcelSheet(fileName, sheetName));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load that sheet");
    } finally {
      setLoading(null);
    }
  }

  return (
    <ul className="space-y-0.5 px-2">
      {sheets.names.map((name) => {
        const isActive = name === sheets.active;
        const rowClass = cn(
          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
          isActive ? "bg-muted font-medium" : "hover:bg-muted/60",
        );
        const icon =
          loading === name ? (
            <IconLoader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
          ) : (
            <IconTable className="size-4 shrink-0 text-muted-foreground" />
          );

        if (isActive) {
          return (
            <li key={name} className={rowClass} aria-current="true">
              {icon}
              <span className="truncate">{name}</span>
            </li>
          );
        }

        return (
          <li key={name}>
            <Popover
              open={confirming === name}
              onOpenChange={(open) => setConfirming(open ? name : null)}
            >
              <PopoverTrigger
                render={<button type="button" className={rowClass} disabled={loading !== null} />}
              >
                {icon}
                <span className="truncate">{name}</span>
              </PopoverTrigger>
              <PopoverContent side="right" className="w-72 space-y-3">
                <PopoverTitle>Load the sheet “{name}”?</PopoverTitle>
                <p className="text-sm text-muted-foreground">
                  This starts a new workbook from that sheet. Your worksheets and dashboards are
                  cleared.
                </p>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setConfirming(null)}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={() => switchTo(name)}>
                    Load sheet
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
