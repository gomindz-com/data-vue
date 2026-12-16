"use client";

// Toolbar pieces. Disabled buttons don't fire mouse events, so the tooltip lives on a
// wrapper span: "coming soon" buttons still explain themselves on hover.

import type { Icon } from "@tabler/icons-react";
import { IconChevronDown } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function ToolButton({
  icon: Icon,
  label,
  onClick,
  disabled = false,
  soon = false,
  pressed,
  shortcut,
}: {
  icon: Icon;
  label: string;
  onClick?: () => void;
  disabled?: boolean; // not available right now (e.g. a sheet action on the Data Source page)
  soon?: boolean; // not built yet
  pressed?: boolean;
  shortcut?: string; // shown in the tooltip, e.g. "Ctrl+Z"
}) {
  const off = disabled || soon;
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" tabIndex={off ? 0 : -1} />}>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-pressed={pressed}
          disabled={off}
          onClick={onClick}
          className={cn(pressed && "bg-muted text-foreground")}
        >
          <Icon />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {soon ? `${label}: coming soon` : label}
        {shortcut && !soon && <Kbd>{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

// Looks like Tableau's "Standard" fit picker; not built yet
export function SoonSelect({ label, value }: { label: string; value: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            aria-label={`${label}: coming soon`}
            className="flex h-7 w-28 cursor-not-allowed items-center justify-between border px-2 text-xs text-muted-foreground opacity-60"
          />
        }
      >
        {value}
        <IconChevronDown className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent>{label}: coming soon</TooltipContent>
    </Tooltip>
  );
}

export const Divider = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />;
