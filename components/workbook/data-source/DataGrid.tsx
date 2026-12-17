"use client";

import { formatCell } from "@/lib/data/format";
import { formatWith } from "@/lib/data/fieldFormat";
import { useWorkspace } from "@/store/useWorkspace";
import type { Dataset, Row } from "@/lib/types";
import { cn } from "@/lib/utils";
import FieldMenu from "../FieldMenu";
import FieldName from "./FieldName";

type Props = { dataset: Dataset; tableName: string; rows: Row[] };

// One page of the table, as DuckDB returned it
export default function DataGrid({ dataset, tableName, rows }: Props) {
  const fieldFormats = useWorkspace((s) => s.fieldFormats);
  return (
    <section className="min-w-0 flex-1 overflow-auto">
      <table className="text-sm">
        <thead className="sticky top-0 z-10 bg-background">
          <tr>
            {dataset.fields.map((f) => (
              <th
                key={f.name}
                className="min-w-36 border-b p-0 text-left align-bottom font-normal shadow-[inset_-1px_0_0_var(--border)]"
              >
                <div className="flex items-center gap-1.5 px-2 pt-2">
                  <FieldMenu field={f} variant="icon" />
                  <span
                    aria-hidden
                    title={f.role}
                    className={cn(
                      "size-1.5 rounded-full",
                      f.role === "measure" ? "bg-measure" : "bg-dimension",
                    )}
                  />
                </div>
                <div className="px-3 pt-1 font-semibold">
                  <FieldName name={f.name} />
                </div>
                {/* The table the field comes from, so related fields read as theirs */}
                <p className="truncate px-3 pb-2 font-mono text-[10px] text-muted-foreground">
                  {f.table ?? tableName}
                </p>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border/60 hover:bg-brand/5">
              {dataset.fields.map((f) => {
                const value = row[f.name];
                const format = fieldFormats[f.name];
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
    </section>
  );
}
