"use client";

import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { formatWith } from "@/lib/data/fieldFormat";
import type { Field } from "@/lib/types";
import { useWorkspace } from "@/store/useWorkspace";
import { DateFormatForm, NumberFormatForm } from "./FormatForms";

// What each kind of format looks like on a sample value, so the cell previews the choice
const SAMPLE_NUMBER = -1234567.891;
const SAMPLE_SHARE = 0.256;
const SAMPLE_DATE = "2025-03-01";

type Props = { field: Field; chartName: string | null }; // null: not a field charts can use

// The Format cell of the Fields table: shows the field's format, opens the editor. Formats belong
// to the field charts use, so a table has to be related before its fields can have one.
export default function FormatPopover({ field, chartName }: Props) {
  const format = useWorkspace((s) => (chartName ? s.fieldFormats[chartName] : undefined));
  const canFormat = field.type === "number" || field.type === "date";
  if (!canFormat || chartName === null) {
    const why = chartName === null ? "Relate this table to format its fields" : undefined;
    return (
      <span title={why} className="text-muted-foreground">
        —
      </span>
    );
  }

  let preview = "Automatic";
  if (format?.kind === "date") preview = formatWith(SAMPLE_DATE, format) ?? preview;
  if (format?.kind === "percent") preview = formatWith(SAMPLE_SHARE, format) ?? preview;
  if (format?.kind === "number") preview = formatWith(SAMPLE_NUMBER, format) ?? preview;

  return (
    <Popover>
      <PopoverTrigger
        aria-label={`${field.name}: format`}
        className="w-full truncate rounded px-1 py-0.5 text-left text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        {preview}
      </PopoverTrigger>
      <PopoverContent side="right" className="w-64 space-y-3">
        <PopoverTitle>Format {field.name}</PopoverTitle>
        {field.type === "date" ? (
          <DateFormatForm name={chartName} />
        ) : (
          <NumberFormatForm name={chartName} />
        )}
      </PopoverContent>
    </Popover>
  );
}
