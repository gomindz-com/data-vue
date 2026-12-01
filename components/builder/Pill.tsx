"use client";

import { IconChevronDown, IconX } from "@tabler/icons-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import FieldTypeIcon from "@/components/data/FieldTypeIcon";
import { useWorkspace } from "@/store/useWorkspace";
import {
  aggOf,
  grainOf,
  isDateDimension,
  pillLabel,
  type Pill as PillT,
  type ShelfId,
} from "@/lib/spec";
import type { Field } from "@/lib/types";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string };

const AGGS: Option[] = [
  { value: "sum", label: "Sum" },
  { value: "avg", label: "Average" },
  { value: "count", label: "Count" },
];

const GRAINS: Option[] = [
  { value: "year", label: "Year" },
  { value: "month", label: "Month" },
  { value: "day", label: "Day" },
];

// Shared pill styling: solid blue for dimensions, solid green for measures
export function pillClass(role: Field["role"] | undefined, block = false) {
  return cn(
    "inline-flex h-6 items-center rounded-full text-[13px] font-medium shadow-xs",
    block && "flex w-full",
    role === "measure"
      ? "bg-measure text-measure-foreground"
      : "bg-dimension text-dimension-foreground"
  );
}

export const pillButtonClass =
  "flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-l-full pr-1 pl-2.5 text-left outline-none hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-white/70 aria-expanded:bg-black/10";

export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-full w-6 shrink-0 place-items-center rounded-r-full opacity-70 outline-none hover:bg-black/10 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-white/70"
    >
      <IconX className="size-3.5" />
    </button>
  );
}

type Props = {
  shelf: ShelfId;
  pill: PillT;
  field: Field | undefined;
  block?: boolean;
  rowLevel?: boolean; // the chart draws one mark per row (scatter), so nothing is aggregated
};

export default function Pill({ shelf, pill, field, block = false, rowLevel = false }: Props) {
  const removePill = useWorkspace((s) => s.removePill);
  const updatePill = useWorkspace((s) => s.updatePill);

  const isMeasure = field?.role === "measure";
  const unaggregated = isMeasure && rowLevel;
  // On a row-level chart a measure is plotted as is, so "SUM(Sales)" would be wrong
  const label = unaggregated ? pill.field : pillLabel(pill, field);

  // Measures pick an aggregation; date dimensions pick a grain; others have no menu
  const menu = isMeasure && !unaggregated
    ? {
        title: "Aggregation",
        options: AGGS,
        value: aggOf(pill),
        onChange: (v: string) =>
          updatePill(shelf, pill.field, { agg: v as PillT["agg"] }),
      }
    : isDateDimension(field)
      ? {
          title: "Group dates by",
          options: GRAINS,
          value: grainOf(pill),
          onChange: (v: string) =>
            updatePill(shelf, pill.field, { grain: v as PillT["grain"] }),
        }
      : null;

  const content = (
    <>
      {field && <FieldTypeIcon field={field} className="size-3.5 text-current opacity-80" />}
      <span className="truncate">{label}</span>
    </>
  );

  return (
    <span className={pillClass(field?.role, block)}>
      {menu ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            className={pillButtonClass}
            aria-label={`${label}: ${menu.title.toLowerCase()}`}
          >
            {content}
            <IconChevronDown className="size-3.5 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{menu.title}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={menu.value}
                onValueChange={(v) => menu.onChange(String(v))}
              >
                {menu.options.map((o) => (
                  <DropdownMenuRadioItem key={o.value} value={o.value} closeOnClick>
                    {o.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span
          className="flex min-w-0 flex-1 items-center gap-1.5 pr-1 pl-2.5"
          title={unaggregated ? "One mark per row, so this measure isn't summed" : undefined}
        >
          {content}
        </span>
      )}
      <RemoveButton
        label={`Remove ${pill.field}`}
        onClick={() => removePill(shelf, pill.field)}
      />
    </span>
  );
}
