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
                className={cn(
                  "min-w-32 border-r border-b p-0 text-left align-bottom font-normal",
                  "border-t-2",
                  f.role === "measure" ? "border-t-measure" : "border-t-dimension",
                )}
              >
                <div className="w-14 px-2 pt-1.5">
                  <FieldMenu field={f} variant="icon" />
                </div>
                <p className="truncate px-3 text-[11px] text-muted-foreground">{tableName}</p>
                <div className="px-3 pb-2 font-semibold">
                  <FieldName name={f.name} />
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="odd:bg-pane hover:bg-muted">
              {dataset.fields.map((f) => {
                const value = row[f.name];
                const format = fieldFormats[f.name];
                let text = formatCell(value, f.type);
                if (format && text !== "") text = formatWith(value, format) ?? text;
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
  );
}
