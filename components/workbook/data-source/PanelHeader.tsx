import { IconChevronDown, IconTable } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  name: string;
  fields: number;
  rows: number;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  children?: React.ReactNode;
};

// The bar on top of a table's data: which table, how big, the panel's own controls, and a
// chevron that folds the data away so the canvas gets the room
export default function PanelHeader(props: Props) {
  const { name, fields, rows, collapsed, onToggleCollapsed, children } = props;
  return (
    <div
      className={cn(
        "flex min-h-14 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm",
        !collapsed && "border-b",
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
          <IconTable className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{name}</p>
          <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {fields} fields · {rows.toLocaleString()} rows
          </p>
        </div>
      </div>
      {children}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Show data" : "Hide data"}
        onClick={onToggleCollapsed}
        className="shrink-0 text-muted-foreground"
      >
        <IconChevronDown className={cn("transition-transform", collapsed && "rotate-180")} />
      </Button>
    </div>
  );
}
