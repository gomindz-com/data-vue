"use client";

import Link from "next/link";
import { IconPlus, IconTable } from "@tabler/icons-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Dataset } from "@/lib/types";
import ExcelSheetList from "./ExcelSheetList";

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
  dataset: Dataset;
  ext: string;
  baseName: string;
  sheets: { names: string[]; active: string } | null;
  style: React.CSSProperties;
  paneKey: string;
};

// The left pane: the connection, then the tables it offers
export default function ConnectionsPane({ dataset, ext, baseName, sheets, style, paneKey }: Props) {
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
          <p className="truncate text-sm font-medium">{baseName}</p>
          <p className="text-xs text-muted-foreground">{SOURCE_LABEL[ext] ?? "File"}</p>
        </div>
      </div>

      <div className="mt-4 border-t">
        <PaneHeading>{ext.startsWith("xls") ? "Sheets" : "Files"}</PaneHeading>
        {sheets ? (
          <ExcelSheetList fileName={dataset.name} sheets={sheets} />
        ) : (
          <div className="px-2">
            <div className="flex items-center gap-2 rounded-md bg-muted px-2 py-1.5 text-sm">
              <IconTable className="size-4 text-muted-foreground" />
              <span className="truncate">{dataset.name}</span>
            </div>
            {ext.startsWith("xls") && (
              <p className="px-2 pt-2 text-xs text-muted-foreground">
                Open the file again to see its other sheets.
              </p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
