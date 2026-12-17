import {
  IconAlertTriangle,
  IconFileSpreadsheet,
  IconFileText,
  IconJson,
  IconLoader2,
  IconX,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";

// Each kind of file keeps one colour, so a source is recognisable at a glance
const KINDS: Record<string, { label: string; icon: typeof IconFileText; tile: string }> = {
  csv: { label: "Text file", icon: IconFileText, tile: "bg-sky-500/10 text-sky-600" },
  json: { label: "JSON file", icon: IconJson, tile: "bg-amber-500/10 text-amber-600" },
  xlsx: {
    label: "Microsoft Excel",
    icon: IconFileSpreadsheet,
    tile: "bg-emerald-500/10 text-emerald-600",
  },
  xls: {
    label: "Microsoft Excel",
    icon: IconFileSpreadsheet,
    tile: "bg-emerald-500/10 text-emerald-600",
  },
};
const OTHER = { label: "File", icon: IconFileText, tile: "bg-muted text-muted-foreground" };

export function isExcel(fileName: string) {
  return /\.xlsx?$/i.test(fileName);
}

type Props = {
  fileName: string;
  state?: "adding" | { error: string; onDismiss: () => void };
  children?: React.ReactNode; // an Excel file's sheets
};

// One file in the data source, as Tableau lists connections: icon, name, type. While a file is
// being added its row shows a spinner, and if adding fails the reason shows in the row.
export default function ConnectionRow({ fileName, state, children }: Props) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const kind = KINDS[ext] ?? OTHER;
  const failed = typeof state === "object" ? state : null;
  let Icon = kind.icon;
  if (state === "adding") Icon = IconLoader2;
  if (failed) Icon = IconAlertTriangle;

  return (
    <li
      aria-label={`${fileName} connection`}
      className={cn(
        "overflow-hidden rounded-lg border bg-pane/60",
        failed && "border-destructive/40",
      )}
    >
      <div className="flex items-center gap-2.5 px-2.5 py-2">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-md",
            failed ? "bg-destructive/10 text-destructive" : kind.tile,
          )}
        >
          <Icon className={cn("size-4", state === "adding" && "animate-spin")} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{fileName.replace(/\.[^.]+$/, "")}</p>
          {failed ? (
            <p role="alert" className="text-xs text-destructive">
              {failed.error}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {state === "adding" ? "Adding…" : kind.label}
            </p>
          )}
        </div>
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
      {children && <div className="border-t bg-background pt-1 pb-1.5">{children}</div>}
    </li>
  );
}
