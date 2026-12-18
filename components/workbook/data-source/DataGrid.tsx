"use client";

import { useState } from "react";
import { formatCell } from "@/lib/data/format";
import { formatWith } from "@/lib/data/fieldFormat";
import { useWorkspace } from "@/store/useWorkspace";
import type { SourceTable } from "@/lib/dataSource";
import type { Row } from "@/lib/types";
import { cn } from "@/lib/utils";
import FieldMenu from "../FieldMenu";
import FieldName from "./FieldName";
import FormatDialog from "./FormatDialog";

type Props = {
  table: SourceTable;
  chartNames: Map<string, string>; // column → the name charts use, for its format
  rows: Row[];
};

// One page of the table, as DuckDB returned it
export default function DataGrid({ table, chartNames, rows }: Props) {
  const fieldFormats = useWorkspace((s) => s.fieldFormats);
  // The column whose Format dialog is open
  const [formatting, setFormatting] = useState<string | null>(null);
  const formattingField = table.fields.find((f) => f.name === formatting);
  const formattingName = formatting ? chartNames.get(formatting) : undefined;
  return (
    <section className="min-w-0 flex-1 overflow-auto">
      <table className="text-sm" aria-label={`${table.name} rows`}>
        <thead className="sticky top-0 z-10 bg-background">
          <tr>
            {table.fields.map((f) => (
              <th
                key={f.name}
                className="min-w-36 border-b p-0 text-left align-bottom font-normal shadow-[inset_-1px_0_0_var(--border)]"
              >
                <div className="flex items-center gap-1.5 px-2 pt-2">
                  <FieldMenu
                    field={f}
                    fieldRef={{ tableId: table.id, column: f.name }}
                    variant="icon"
                    onFormat={
                      // Formats belong to the names charts use; text and true/false have none
                      (f.type === "number" || f.type === "date") && chartNames.has(f.name)
                        ? () => setFormatting(f.name)
                        : undefined
                    }
                  />
                  <span
                    aria-hidden
                    title={f.role}
                    className={cn(
                      "size-1.5 rounded-full",
                      f.role === "measure" ? "bg-measure" : "bg-dimension",
                    )}
                  />
                </div>
                <div className="px-3 pt-1 pb-2 font-semibold">
                  <FieldName fieldRef={{ tableId: table.id, column: f.name }} />
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border/60 hover:bg-brand/5">
              {table.fields.map((f) => {
                const value = row[f.name];
                const chartName = chartNames.get(f.name);
                const format = chartName ? fieldFormats[chartName] : undefined;
                let text = formatCell(value, f.type);
                if (format && text !== "") text = formatWith(value, format) ?? text;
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
      {formattingField && formattingName && (
        <FormatDialog
          field={formattingField}
          chartName={formattingName}
          onClose={() => setFormatting(null)}
        />
      )}
    </section>
  );
}
