"use client";

import { useQuery } from "@tanstack/react-query";
import { IconTable } from "@tabler/icons-react";
import FieldTypeIcon from "@/components/data/FieldTypeIcon";
import type { SourceTable } from "@/lib/dataSource";
import { formatCell } from "@/lib/data/format";
import { previewOptions } from "@/lib/query/queries";
import { cn } from "@/lib/utils";

const PREVIEW_ROWS = 100;

type Props = { table: SourceTable; version: number; isRelated: boolean };

// A table that isn't the main one, as it is in its own file. Its fields are edited through the
// view once it's related, so this grid only shows them.
export default function TablePreview({ table, version, isRelated }: Props) {
  const preview = useQuery(previewOptions(version, table.fields, PREVIEW_ROWS, 0, table.id));
  const rows = preview.data ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-4 border-b bg-pane px-4 text-sm">
        <span className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1">
          <IconTable className="size-4 text-muted-foreground" />
          <span className="max-w-48 truncate">{table.name}</span>
        </span>
        <span className="text-muted-foreground tabular-nums">
          {table.fields.length} fields {table.rowCount.toLocaleString()} rows
        </span>
        <span className="ml-auto text-xs text-muted-foreground">
          {isRelated
            ? "Its fields are in the worksheet's Data pane."
            : "Not related yet: its fields can't be used in a worksheet."}
        </span>
      </div>

      <section className="min-h-0 flex-1 overflow-auto">
        <table className="text-sm" aria-label={`${table.name} rows`}>
          <thead className="sticky top-0 z-10 bg-background">
            <tr>
              {table.fields.map((f) => (
                <th
                  key={f.name}
                  className="min-w-32 border-r border-b px-3 py-2 text-left font-semibold"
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
              <tr key={i} className="odd:bg-pane">
                {table.fields.map((f) => {
                  const text = formatCell(row[f.name], f.type);
                  return (
                    <td
                      key={f.name}
                      className={cn(
                        "max-w-64 truncate border-r px-3 py-1.5 whitespace-nowrap",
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
