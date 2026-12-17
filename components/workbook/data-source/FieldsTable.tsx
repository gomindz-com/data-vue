"use client";

import { useState } from "react";
import { IconLayoutSidebarLeftCollapse, IconSearch } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import type { SourceTable } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import FieldMenu from "../FieldMenu";
import FieldName from "./FieldName";
import FormatPopover from "./FormatPopover";

type Props = {
  table: SourceTable;
  chartNames: Map<string, string>; // column → the name charts use, for its format
  style: React.CSSProperties;
  paneKey: string;
  onHide: () => void;
};

// The table's own fields: type (its icon opens the retype menu), name, role and format
export default function FieldsTable({ table, chartNames, style, paneKey, onHide }: Props) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  // Matches the name, the role ("dimension", "measure") or the type ("number", "date"…)
  const fields = table.fields.filter((f) =>
    [f.name, f.role, f.type].some((text) => text.toLowerCase().includes(query)),
  );
  const total = table.fields.length;

  return (
    <section
      data-pane={paneKey}
      className="hidden shrink-0 flex-col border-r lg:flex"
      style={style}
    >
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <p className="shrink-0 font-mono text-[11px] tracking-widest text-muted-foreground uppercase tabular-nums">
          Fields · {query ? `${fields.length} of ${total}` : total}
        </p>
        <label className="relative ml-auto min-w-0 flex-1 max-w-48">
          <IconSearch className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, role or type"
            aria-label="Search fields"
            className="h-7 w-full rounded-md border bg-pane pr-2 pl-7 text-xs outline-none placeholder:text-muted-foreground focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/20"
          />
        </label>
        <Button variant="ghost" size="icon-xs" aria-label="Hide fields" onClick={onHide}>
          <IconLayoutSidebarLeftCollapse />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-2 pb-3">
        <table data-fields-table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-background text-left text-[11px] text-muted-foreground">
            <tr className="[&>th]:px-2 [&>th]:py-1.5 [&>th]:font-medium">
              <th className="w-12">Type</th>
              <th>Name</th>
              <th>Role</th>
              <th>Format</th>
            </tr>
          </thead>
          <tbody>
            {fields.map((f) => (
              <tr
                key={f.name}
                className="group rounded-md hover:bg-muted/60 [&>td]:px-2 [&>td]:py-1 [&>td:first-child]:rounded-l-md [&>td:last-child]:rounded-r-md"
              >
                <td>
                  <FieldMenu
                    field={f}
                    fieldRef={{ tableId: table.id, column: f.name }}
                    variant="icon"
                  />
                </td>
                <td className="max-w-40">
                  <FieldName fieldRef={{ tableId: table.id, column: f.name }} />
                </td>
                <td>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs capitalize",
                      f.role === "measure"
                        ? "bg-measure-muted text-measure"
                        : "bg-dimension-muted text-dimension",
                    )}
                  >
                    {f.role}
                  </span>
                </td>
                <td className="max-w-32">
                  <FormatPopover field={f} chartName={chartNames.get(f.name) ?? null} />
                </td>
              </tr>
            ))}
            {fields.length === 0 && (
              <tr>
                <td colSpan={4} className="px-2 py-6 text-center text-xs text-muted-foreground">
                  No field matches &ldquo;{search.trim()}&rdquo;
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
