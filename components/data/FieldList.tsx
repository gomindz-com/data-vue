"use client";

// The Data pane: data source name, field search, dimensions above the line, measures below.
// With several tables the fields are grouped by table, and tables that aren't related are greyed.

import { useState } from "react";
import { IconDatabase, IconSearch } from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useWorkspace } from "@/store/useWorkspace";
import FieldItem from "./FieldItem";
import TableGroup from "./TableGroup";
import { treeOrder } from "@/lib/dataSource";

export default function FieldList() {
  const dataset = useWorkspace((s) => s.dataset);
  const source = useWorkspace((s) => s.dataSource);
  const [query, setQuery] = useState("");
  if (!dataset || !source) return null;

  const q = query.trim().toLowerCase();
  const matches = dataset.fields.filter((f) => f.name.toLowerCase().includes(q));
  const dimensions = matches.filter((f) => f.role === "dimension");
  const measures = matches.filter((f) => f.role === "measure");
  const main = source.tables[0];
  const relatedIds = new Set(source.relationships.map((r) => r.tableId));
  const unrelated = source.tables.filter((t) => t !== main && !relatedIds.has(t.id));
  // Parents before children, the way the canvas reads left to right
  const related = [main];
  for (const relationship of treeOrder(source)) {
    const table = source.tables.find((t) => t.id === relationship.tableId);
    if (table) related.push(table);
  }
  const fieldsOf = (tableName: string) => matches.filter((f) => f.table === tableName);

  return (
    <div className="flex h-full flex-col">
      {/* Data | Analytics */}
      <div className="flex shrink-0 items-center gap-0.5 rounded-lg border bg-pane p-0.5 text-xs mx-3 mt-3">
        <span className="flex flex-1 items-center justify-center rounded-md bg-background px-2.5 py-1 font-medium shadow-xs">
          Data
        </span>
        <Tooltip>
          <TooltipTrigger
            render={
              <span
                tabIndex={0}
                className="flex flex-1 cursor-not-allowed items-center justify-center rounded-md px-2.5 py-1 text-muted-foreground opacity-60"
              />
            }
          >
            Analytics
          </TooltipTrigger>
          <TooltipContent>Analytics: coming soon</TooltipContent>
        </Tooltip>
      </div>

      <div className="space-y-2.5 px-3 pt-3.5 pb-2.5">
        <div className="flex items-center gap-2 text-[13px] font-medium">
          <span className="grid size-6 shrink-0 place-items-center rounded-md bg-brand/10 text-brand">
            <IconDatabase className="size-3.5" />
          </span>
          <span className="truncate">{dataset.name.replace(/\.[^.]+$/, "")}</span>
        </div>
        <div className="relative">
          <IconSearch className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="h-8 rounded-lg bg-pane pl-7 text-[13px]"
            aria-label="Search fields"
          />
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="p-1.5">
          {source.tables.length === 1 && (
            <>
              <p className="px-2 pt-1 pb-1.5 font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
                Fields
              </p>
              {dimensions.map((f) => (
                <FieldItem key={f.name} field={f} />
              ))}
              {dimensions.length > 0 && measures.length > 0 && (
                <div className="mx-2 my-2 border-t border-dashed" />
              )}
              {measures.map((f) => (
                <FieldItem key={f.name} field={f} />
              ))}
            </>
          )}

          {source.tables.length > 1 &&
            related.map((t) => (
              <TableGroup
                key={t.id}
                name={t.name}
                fields={fieldsOf(t.name)}
                kind={t === main ? "main" : "lookup"}
              />
            ))}
          {source.tables.length > 1 &&
            unrelated.map((t) => (
              <TableGroup
                key={t.id}
                name={t.name}
                fields={t.fields.filter((f) => f.name.toLowerCase().includes(q))}
                kind="unrelated"
              />
            ))}
          {matches.length === 0 && (
            <p className="px-2 py-2 text-xs text-muted-foreground">No fields match “{query}”</p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
