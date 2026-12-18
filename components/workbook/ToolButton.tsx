"use client";

// Toolbar pieces. Disabled buttons don't fire mouse events, so the tooltip lives on a
// wrapper span: a disabled button still names itself on hover.

import type { Icon } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function ToolButton({
  icon: Icon,
  label,
  onClick,
  disabled = false,
  pressed,
  shortcut,
}: {
  icon: Icon;
  label: string;
  onClick?: () => void;
  disabled?: boolean; // not available right now (e.g. a sheet action on the Data Source page)
  pressed?: boolean;
  shortcut?: string; // shown in the tooltip, e.g. "Ctrl+Z"
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" tabIndex={disabled ? 0 : -1} />}>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-pressed={pressed}
          disabled={disabled}
          onClick={onClick}
          className={cn("rounded-md", pressed && "bg-background text-brand shadow-xs")}
        >
          <Icon />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {shortcut && <Kbd>{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

// A few related buttons on one soft tray
export function ToolGroup({ children }: { children: React.ReactNode }) {
  return (
    <div role="group" className="flex shrink-0 items-center gap-0.5 rounded-lg bg-pane p-0.5">
      {children}
    </div>
  );
}
