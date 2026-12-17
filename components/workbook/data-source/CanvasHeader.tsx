import { IconLock } from "@tabler/icons-react";
import type { DataSource } from "@/lib/dataSource";

// The data source's name and what it holds, over the model
export default function CanvasHeader({ source }: { source: DataSource }) {
  const related = source.relationships.length;
  const tables = source.tables.length;
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b px-5 py-2.5">
      <h1 className="min-w-0 truncate text-lg font-semibold tracking-tight">
        {source.name.replace(/\.[^.]+$/, "")}
      </h1>
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
        <span className="rounded-full border bg-background px-2 py-0.5 tabular-nums">
          {tables} {tables === 1 ? "table" : "tables"}
        </span>
        <span className="rounded-full border bg-background px-2 py-0.5 tabular-nums">
          {related} {related === 1 ? "relationship" : "relationships"}
        </span>
        <span className="rounded-full border bg-background px-2 py-0.5 tabular-nums">
          {source.tables[0].rowCount.toLocaleString()} rows in {source.tables[0].name}
        </span>
      </div>
      <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
        <IconLock className="size-3.5" />
        Runs in your browser
      </span>
    </header>
  );
}
