"use client";

// The Data pane: data source name, field search, dimensions above the line, measures below.

import { useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { IconDatabase, IconSearch } from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useWorkspace } from "@/store/useWorkspace";
import type { Field } from "@/lib/types";
import { cn } from "@/lib/utils";
import FieldTypeIcon from "./FieldTypeIcon";

function FieldItem({ field }: { field: Field }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `field-${field.name}`,
    data: { field },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn(
        "flex cursor-grab items-center gap-2 rounded-sm px-2 py-[3px] text-[13px] outline-none select-none",
        "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 active:cursor-grabbing",
        isDragging && "opacity-40"
      )}
    >
      <FieldTypeIcon field={field} className="size-3.5" />
      <span className="min-w-0 flex-1 truncate">{field.name}</span>
    </div>
  );
}

export default function FieldList() {
  const dataset = useWorkspace((s) => s.dataset);
  const [query, setQuery] = useState("");
  if (!dataset) return null;

  const q = query.trim().toLowerCase();
  const matches = dataset.fields.filter((f) => f.name.toLowerCase().includes(q));
  const dimensions = matches.filter((f) => f.role === "dimension");
  const measures = matches.filter((f) => f.role === "measure");

  return (
    <div className="flex h-full flex-col">
      {/* Data | Analytics */}
      <div className="flex h-9 shrink-0 items-stretch border-b text-sm">
        <span className="flex items-center border-r bg-background px-3 font-medium">Data</span>
        <Tooltip>
          <TooltipTrigger
            render={<span tabIndex={0} className="flex cursor-not-allowed items-center px-3 text-muted-foreground/70" />}
          >
            Analytics
          </TooltipTrigger>
          <TooltipContent>Analytics: coming soon</TooltipContent>
        </Tooltip>
      </div>

      <div className="space-y-2 border-b p-2">
        <div className="flex items-center gap-2 px-1 text-[13px]">
          <IconDatabase className="size-4 text-muted-foreground" />
          <span className="truncate">{dataset.name.replace(/\.[^.]+$/, "")}</span>
        </div>
        <div className="relative">
          <IconSearch className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="h-7 pl-7 text-[13px]"
            aria-label="Search fields"
          />
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="p-1.5">
          <p className="px-2 pt-1 pb-1 text-[13px] font-semibold">Tables</p>
          {dimensions.map((f) => (
            <FieldItem key={f.name} field={f} />
          ))}
          {dimensions.length > 0 && measures.length > 0 && <div className="mx-2 my-1.5 border-t" />}
          {measures.map((f) => (
            <FieldItem key={f.name} field={f} />
          ))}
          {matches.length === 0 && (
            <p className="px-2 py-2 text-xs text-muted-foreground">No fields match “{query}”</p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
