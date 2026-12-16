"use client";

// The Marks card's encoding buttons and the pills on them. Size, Label and Detail are drop
// targets of their own inside the card (which takes Color drops as a whole); Tooltip is on the roadmap.

import { useDroppable } from "@dnd-kit/core";
import type { Icon } from "@tabler/icons-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Pill as PillType, ShelfId } from "@/lib/spec";
import type { Field } from "@/lib/types";
import { cn } from "@/lib/utils";
import Pill from "./Pill";
import { ColorDotsIcon } from "./ColorPopover";

const BUTTON = "flex h-12 flex-col items-center justify-center gap-1 border text-[11px]";

// Shown like Tableau, disabled with a tooltip
export function SoonEncoding({ icon: Icon, label }: { icon: Icon; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span tabIndex={0} aria-label={`${label}: coming soon`} />}>
        <span className={cn(BUTTON, "cursor-not-allowed text-muted-foreground/60")}>
          <Icon className="size-4" />
          {label}
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}: coming soon</TooltipContent>
    </Tooltip>
  );
}

export function DropEncoding({
  id,
  icon: Icon,
  label,
  hint,
  active,
}: {
  id: "size" | "label" | "detail";
  icon: Icon;
  label: string;
  hint: string;
  active: boolean; // a field is on it
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <Tooltip>
      <TooltipTrigger
        render={<div ref={setNodeRef} data-shelf={label} tabIndex={0} aria-label={label} />}
      >
        <span
          className={cn(
            BUTTON,
            "bg-background",
            (active || isOver) && "border-brand bg-brand/10",
            isOver && "outline-2 outline-brand",
          )}
        >
          <Icon className="size-4" />
          {label}
        </span>
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}

// A pill under the encoding buttons, with the icon of the button it sits on
export function EncodedPill({
  shelf,
  index,
  pill,
  fields,
  icon: Icon,
  name,
}: {
  shelf: ShelfId;
  index: number;
  pill: PillType;
  fields: Field[];
  icon: Icon | null; // null: Color's dots
  name: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      {Icon ? (
        <Icon role="img" aria-label={name} className="size-4 shrink-0 text-muted-foreground" />
      ) : (
        <span role="img" aria-label={name}>
          <ColorDotsIcon />
        </span>
      )}
      <Pill
        shelf={shelf}
        index={index}
        pill={pill}
        field={fields.find((f) => f.name === pill.field)}
        block
      />
    </div>
  );
}
