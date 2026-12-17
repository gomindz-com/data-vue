"use client";

import { useQuery } from "@tanstack/react-query";
import FieldTypeIcon from "@/components/data/FieldTypeIcon";
import type { SourceTable } from "@/lib/dataSource";
import { formatCell } from "@/lib/data/format";
import { previewOptions } from "@/lib/query/queries";
import { cn } from "@/lib/utils";
import PanelHeader from "./PanelHeader";

const PREVIEW_ROWS = 100;

type Props = {
  table: SourceTable;
  version: number;
  isRelated: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
};

// A table that isn't the main one, as it is in its own file. Its fields are edited through the
// view once it's related, so this grid only shows them.
export default function TablePreview(props: Props) {
  const { table, version, isRelated, collapsed, onToggleCollapsed } = props;
  const preview = useQuery(previewOptions(version, table.fields, PREVIEW_ROWS, 0, table.id));
  const rows = preview.data ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PanelHeader
        name={table.name}
        fields={table.fields.length}
        rows={table.rowCount}
        collapsed={collapsed}
        onToggleCollapsed={onToggleCollapsed}
      >
        <span
          className={cn(
            "ml-auto rounded-full px-2.5 py-1 text-xs",
            isRelated ? "bg-dimension-muted text-dimension" : "bg-muted text-muted-foreground",
          )}
        >
          {isRelated
            ? "Its fields are in the worksheet's Data pane."
            : "Not related yet: its fields can't be used in a worksheet."}
        </span>
      </PanelHeader>

      <section className={cn("min-h-0 flex-1 overflow-auto", collapsed && "hidden")}>
        <table className="text-sm" aria-label={`${table.name} rows`}>
          <thead className="sticky top-0 z-10 bg-background">
            <tr>
              {table.fields.map((f) => (
                <th
                  key={f.name}
                  className="min-w-36 border-b px-3 py-2.5 text-left font-semibold shadow-[inset_-1px_0_0_var(--border)]"
                >
                  <span className="flex items-center gap-1.5">
                    <FieldTypeIcon field={f} />
                    {f.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-b border-border/60 hover:bg-brand/5">
                {table.fields.map((f) => {
                  const text = formatCell(row[f.name], f.type);
                  return (
                    <td
                      key={f.name}
                      className={cn(
                        "max-w-64 truncate px-3 py-2 whitespace-nowrap shadow-[inset_-1px_0_0_var(--border)]",
                        f.type === "number" && "text-right tabular-nums",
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
  );
}
