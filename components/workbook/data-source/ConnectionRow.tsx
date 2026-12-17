"use client";

import { useState } from "react";
import {
  IconAlertTriangle,
  IconChevronRight,
  IconFileSpreadsheet,
  IconFileText,
  IconJson,
  IconLoader2,
  IconX,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";

// Each kind of file keeps one colour, so a source is recognisable at a glance
const KINDS: Record<string, { label: string; icon: typeof IconFileText; color: string }> = {
  csv: { label: "Text file", icon: IconFileText, color: "text-sky-600" },
  json: { label: "JSON file", icon: IconJson, color: "text-amber-600" },
  xlsx: {
    label: "Microsoft Excel",
    icon: IconFileSpreadsheet,
    color: "text-emerald-600",
  },
  xls: {
    label: "Microsoft Excel",
    icon: IconFileSpreadsheet,
    color: "text-emerald-600",
  },
};
const OTHER = { label: "File", icon: IconFileText, color: "text-muted-foreground" };

type Props = {
  fileName: string;
  state?: "adding" | { error: string; onDismiss: () => void };
  children?: React.ReactNode; // the file's tables
};

// One file in the data source, as Tableau lists connections: name and type, its tables below,
// folded away with the chevron on the right. While a file is being added its row shows a spinner, and if adding
// fails the reason shows in the row.
export default function ConnectionRow({ fileName, state, children }: Props) {
  const [open, setOpen] = useState(true);
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const kind = KINDS[ext] ?? OTHER;
  const failed = typeof state === "object" ? state : null;
  let Icon = kind.icon;
  if (state === "adding") Icon = IconLoader2;
  if (failed) Icon = IconAlertTriangle;
  const canFold = Boolean(children);

  return (
    <li aria-label={`${fileName} connection`}>
      <div className="flex items-center gap-1 rounded-md pr-1 hover:bg-muted/60">
        <button
          type="button"
          disabled={!canFold}
          aria-expanded={canFold ? open : undefined}
          aria-label={open ? "Collapse tables" : "Expand tables"}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pr-1 pl-2 text-left disabled:cursor-default"
        >
          <Icon
            className={cn(
              "size-4 shrink-0",
              failed ? "text-destructive" : kind.color,
              state === "adding" && "animate-spin",
            )}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">
              {fileName.replace(/\.[^.]+$/, "")}
            </span>
            {!failed && (
              <span className="block text-[11px] text-muted-foreground">
                {state === "adding" ? "Adding…" : kind.label}
              </span>
            )}
          </span>
          <IconChevronRight
            className={cn(
              "ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-90",
              !canFold && "invisible",
            )}
          />
        </button>
        {failed && (
          <button
            type="button"
            aria-label={`Dismiss ${fileName}`}
            onClick={failed.onDismiss}
            className="grid size-5 shrink-0 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <IconX className="size-3.5" />
          </button>
        )}
      </div>
      {failed && (
        <p role="alert" className="pb-1 pl-8 text-xs text-destructive">
          {failed.error}
        </p>
      )}
      {children && open && <div className="ml-4 border-l pl-1">{children}</div>}
    </li>
  );
}
