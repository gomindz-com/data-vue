"use client";

// The Data Source page: connections on the left, the table canvas on top,
// then the fields grid and a preview of the data.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconDatabase,
  IconPlus,
  IconTable,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatCell } from "@/lib/data/format";
import { previewOptions } from "@/lib/query/queries";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/store/useWorkspace";
import FieldMenu from "./FieldMenu";
import { ResizeHandle, usePaneSize } from "@/components/app/ResizeHandle";

const SOURCE_LABEL: Record<string, string> = {
  csv: "Text file",
  json: "JSON file",
  xlsx: "Microsoft Excel",
  xls: "Microsoft Excel",
};

const ROW_OPTIONS = ["20", "50", "100"];

function PaneHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-3 pt-3 pb-2">
      <h2 className="text-sm font-semibold">{children}</h2>
      {action}
    </div>
  );
}

export default function DataSourceTab({ onOpenSheet }: { onOpenSheet: () => void }) {
  const dataset = useWorkspace((s) => s.dataset);
  const [limit, setLimit] = useState("100");
  const [page, setPage] = useState(0);
  const [showMeta, setShowMeta] = useState(true);
  const connPane = usePaneSize("ds-connections", { initial: 240, min: 180, max: 400 });
  const canvasPane = usePaneSize("ds-canvas", { initial: 176, min: 120, max: 420 });
  const metaPane = usePaneSize("ds-fields", { initial: 380, min: 260, max: 640 });
  // The preview reads one page at a time from DuckDB, never the whole table
  const size = Number(limit);
  const pageCount = Math.max(1, Math.ceil((dataset?.rowCount ?? 0) / size));
  const current = Math.min(page, pageCount - 1);
  const preview = useQuery({
    ...previewOptions(dataset?.version ?? 0, dataset?.fields ?? [], size, current * size),
    enabled: !!dataset,
  });
  if (!dataset) return null;

  const ext = dataset.name.split(".").pop()?.toLowerCase() ?? "";
  const baseName = dataset.name.replace(/\.[^.]+$/, "");
  const visible = preview.data ?? [];

  return (
    <div className="flex h-full">
      {/* connections */}
      <aside
        data-pane={connPane.key}
        className="hidden shrink-0 flex-col border-r bg-pane md:flex"
        style={{ width: connPane.size }}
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
          <div className="px-2">
            <div className="flex items-center gap-2 rounded-md bg-muted px-2 py-1.5 text-sm">
              <IconTable className="size-4 text-muted-foreground" />
              <span className="truncate">{dataset.name}</span>
            </div>
          </div>
        </div>
      </aside>
      <ResizeHandle pane={connPane} label="Resize Connections" className="hidden md:block" />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* canvas */}
        <section
          data-pane={canvasPane.key}
          className="shrink-0 overflow-hidden border-b px-6 py-4"
          style={{ height: canvasPane.size }}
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
          <div className="mt-7 inline-flex items-center gap-2 rounded-sm border border-dimension/50 bg-dimension-muted px-3 py-1.5 text-sm font-medium shadow-xs">
            <IconTable className="size-4 text-dimension" />
            {dataset.name}
          </div>
        </section>

        <ResizeHandle pane={canvasPane} label="Resize canvas" orientation="horizontal" />

        {/* grid toolbar */}
        <div className="flex h-11 shrink-0 items-center gap-4 border-b bg-pane px-4 text-sm">
          <span className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1">
            <IconTable className="size-4 text-muted-foreground" />
            <span className="max-w-48 truncate">{dataset.name}</span>
          </span>
          <span className="text-muted-foreground tabular-nums">
            {dataset.fields.length} fields {dataset.rowCount.toLocaleString()} rows
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Previous page"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              <IconChevronLeft />
            </Button>
            <span className="text-muted-foreground tabular-nums">
              Page {current + 1} of {pageCount.toLocaleString()}
            </span>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Next page"
              disabled={current >= pageCount - 1}
              onClick={() => setPage(current + 1)}
            >
              <IconChevronRight />
            </Button>
            <Select
              value={limit}
              onValueChange={(v) => {
                if (!v) return;
                setLimit(v);
                setPage(0);
              }}
            >
              <SelectTrigger size="sm" className="w-20 bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROW_OPTIONS.map((o) => (
                  <SelectItem key={o} value={o}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-muted-foreground">rows per page</span>
            <Button size="sm" onClick={onOpenSheet} className="ml-3">
              Go to worksheet
              <IconArrowRight />
            </Button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          {/* fields metadata */}
          {showMeta && (
            <section
              data-pane={metaPane.key}
              className="hidden shrink-0 flex-col border-r lg:flex"
              style={{ width: metaPane.size }}
            >
              <div className="flex items-center justify-between px-4 pt-3">
                <p className="text-sm">
                  <span className="text-muted-foreground">Name</span>{" "}
                  <span className="font-medium">{dataset.name}</span>
                </p>
                <Button variant="ghost" size="icon-xs" aria-label="Hide fields" onClick={() => setShowMeta(false)}>
                  <IconChevronLeft />
                </Button>
              </div>
              <p className="px-4 pt-3 pb-2 text-sm font-medium">Fields</p>
              <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">
                <table className="w-full border text-sm">
                  <thead className="bg-pane text-left">
                    <tr className="[&>th]:border-b [&>th]:px-2 [&>th]:py-1.5 [&>th]:font-medium">
                      <th className="w-14">Type</th>
                      <th>Field Name</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dataset.fields.map((f) => (
                      <tr key={f.name} className="border-b last:border-0 [&>td]:px-2 [&>td]:py-1">
                        <td>
                          <FieldMenu field={f} variant="icon" />
                        </td>
                        <td className="max-w-40 truncate">{f.name}</td>
                        <td className="text-muted-foreground capitalize">{f.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {showMeta && (
            <ResizeHandle pane={metaPane} label="Resize Fields" className="hidden lg:block" />
          )}
          {!showMeta && (
            <button
              type="button"
              onClick={() => setShowMeta(true)}
              aria-label="Show fields"
              className="hidden w-6 shrink-0 place-items-center border-r text-muted-foreground hover:bg-muted lg:grid"
            >
              <IconChevronRight className="size-4" />
            </button>
          )}

          {/* data grid */}
          <section className="min-w-0 flex-1 overflow-auto">
            <table className="text-sm">
              <thead className="sticky top-0 z-10 bg-background">
                <tr>
                  {dataset.fields.map((f) => (
                    <th
                      key={f.name}
                      className={cn(
                        "min-w-32 border-r border-b p-0 text-left align-bottom font-normal",
                        "border-t-2",
                        f.role === "measure" ? "border-t-measure" : "border-t-dimension"
                      )}
                    >
                      <div className="w-14 px-2 pt-1.5">
                        <FieldMenu field={f} variant="icon" />
                      </div>
                      <p className="truncate px-3 text-[11px] text-muted-foreground">{dataset.name}</p>
                      <p className="truncate px-3 pb-2 font-semibold">{f.name}</p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((row, i) => (
                  <tr key={i} className="odd:bg-pane hover:bg-muted">
                    {dataset.fields.map((f) => {
                      const text = formatCell(row[f.name], f.type);
                      return (
                        <td
                          key={f.name}
                          className={cn(
                            "max-w-64 truncate border-r px-3 py-1.5 whitespace-nowrap",
                            f.type === "number" && "text-right tabular-nums"
                          )}
                        >
                          {text === "" ? (
                            <span className="text-xs text-muted-foreground italic">null</span>
                          ) : (
                            text
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </div>
  );
}
