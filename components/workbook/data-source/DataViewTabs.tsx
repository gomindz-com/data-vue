import { IconSparkles, IconTableShortcut } from "@tabler/icons-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// Views of the data panel. Only the preview exists today; Clean data holds its place until the
// cleaning tools are built.
export default function DataViewTabs() {
  return (
    <div
      role="tablist"
      aria-label="Data views"
      className="flex items-center gap-0.5 rounded-lg border bg-pane p-0.5 text-xs"
    >
      <span
        role="tab"
        aria-selected="true"
        className="flex items-center gap-1.5 rounded-md bg-background px-2.5 py-1 font-medium shadow-xs"
      >
        <IconTableShortcut className="size-3.5 text-brand" />
        Preview
      </span>
      <Tooltip>
        {/* A disabled button gets no pointer events, so the tooltip hangs on a wrapper */}
        <TooltipTrigger render={<span tabIndex={0} className="rounded-md" />}>
          <button
            type="button"
            role="tab"
            aria-selected="false"
            disabled
            className="flex cursor-not-allowed items-center gap-1.5 rounded-md px-2.5 py-1 text-muted-foreground opacity-60"
          >
            <IconSparkles className="size-3.5" />
            Clean data
            <span className="rounded bg-muted px-1 font-mono text-[9px] tracking-wide uppercase">
              Soon
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent>Cleaning tools are coming soon</TooltipContent>
      </Tooltip>
    </div>
  );
}
