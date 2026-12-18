"use client";

// Mark type dropdown on the Marks card: Automatic, or force a mark (Bar, Line, Area, ...).

import {
  IconChartArea,
  IconChartBar,
  IconChartDots,
  IconChartGridDots,
  IconChartLine,
  IconChartPie,
  IconChartTreemap,
  IconChevronDown,
  IconSelector,
  IconTable,
  type Icon,
} from "@tabler/icons-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { MARK_NAME, marksFor, pickChart, type DrawnMark } from "@/lib/charts/pickChart";
import type { MarkType } from "@/lib/spec";

const MARK_ICON: Record<DrawnMark, Icon> = {
  bar: IconChartBar,
  line: IconChartLine,
  area: IconChartArea,
  circle: IconChartDots,
  text: IconTable,
  pie: IconChartPie,
  treemap: IconChartTreemap,
  heatmap: IconChartGridDots,
};

// Treemap and heatmap are Show Me charts, as in Tableau; the trigger still names them when Show Me picked one
const MENU_MARKS: DrawnMark[] = ["bar", "line", "area", "circle", "text", "pie"];

export default function MarkTypeMenu() {
  const spec = useWorkspace(selectSpec);
  const dataset = useWorkspace((s) => s.dataset);
  const setMark = useWorkspace((s) => s.setMark);

  const plan = dataset ? pickChart(spec, dataset.fields).plan : null;
  // A card draws no marks to choose between, so it stays "Automatic"
  let automatic: DrawnMark | null = null;
  let drawn: DrawnMark | null = null;
  if (plan?.type === "scatter") {
    automatic = "circle";
    drawn = "circle";
  } else if (plan && plan.type !== "card") {
    automatic = plan.type;
    drawn = plan.mark;
  }
  const allowed = marksFor(plan);

  const shown = spec.mark === "auto" ? automatic : (drawn ?? spec.mark);
  const ShownIcon = shown ? MARK_ICON[shown] : IconSelector;
  const text =
    spec.mark === "auto"
      ? `Automatic${automatic ? ` (${MARK_NAME[automatic]})` : ""}`
      : MARK_NAME[shown ?? spec.mark];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Mark type"
        className="flex h-8 w-full items-center gap-2 rounded-lg border bg-background px-2.5 text-[13px] outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 aria-expanded:bg-muted"
      >
        <ShownIcon className="size-4 text-muted-foreground" />
        <span className="truncate">{text}</span>
        <IconChevronDown className="ml-auto size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44">
        <DropdownMenuRadioGroup value={spec.mark} onValueChange={(v) => setMark(v as MarkType)}>
          <DropdownMenuRadioItem value="auto" closeOnClick>
            <IconSelector />
            Automatic
          </DropdownMenuRadioItem>
          <DropdownMenuSeparator />
          {MENU_MARKS.map((m) => {
            const MarkIcon = MARK_ICON[m];
            const label = MARK_NAME[m];
            return (
              // With no chart yet, any choice is kept for when one appears
              <DropdownMenuRadioItem
                key={m}
                value={m}
                disabled={!!plan && !allowed.includes(m)}
                closeOnClick
              >
                <MarkIcon />
                {label}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
