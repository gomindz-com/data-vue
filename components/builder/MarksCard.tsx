"use client";

// The Marks card: the mark type, the encoding buttons, and the pills on them.
// Color and Label work today; Size, Detail and Tooltip are on the roadmap.

import { useDroppable } from "@dnd-kit/core";
import {
  IconCircles,
  IconLetterT,
  IconMessage,
  IconTag,
  type Icon,
} from "@tabler/icons-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { cn } from "@/lib/utils";
import { Card, useDropZone } from "./Shelf";
import Pill from "./Pill";
import MarkTypeMenu from "./MarkTypeMenu";
import ColorPopover, { ColorDotsIcon } from "./ColorPopover";

// Encodings on the roadmap: shown like Tableau, disabled with a tooltip
function SoonEncoding({ icon: Icon, label }: { icon: Icon; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span tabIndex={0} aria-label={`${label}: coming soon`} />}>
        <span className="flex h-12 cursor-not-allowed flex-col items-center justify-center gap-1 border text-[11px] text-muted-foreground/60">
          <Icon className="size-4" />
          {label}
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}: coming soon</TooltipContent>
    </Tooltip>
  );
}

// Label: its own drop target inside the card. A measure here with Columns and Rows empty is a card.
function LabelEncoding({ active }: { active: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: "label" });
  return (
    <Tooltip>
      <TooltipTrigger
        render={<div ref={setNodeRef} data-shelf="Label" tabIndex={0} aria-label="Label" />}
      >
        <span
          className={cn(
            "flex h-12 flex-col items-center justify-center gap-1 border bg-background text-[11px]",
            (active || isOver) && "border-brand bg-brand/10",
            isOver && "outline-2 outline-brand"
          )}
        >
          <IconLetterT className="size-4" />
          Label
        </span>
      </TooltipTrigger>
      <TooltipContent>Drop a measure here to show it as a number</TooltipContent>
    </Tooltip>
  );
}

export default function MarksCard() {
  const spec = useWorkspace(selectSpec);
  const dataset = useWorkspace((s) => s.dataset);
  // The whole card accepts drops onto Color, except the Label button
  const { setNodeRef, isOver, zoneClass } = useDropZone("color");

  const colorField = spec.color && dataset?.fields.find((f) => f.name === spec.color!.field);
  const labelField = spec.label && dataset?.fields.find((f) => f.name === spec.label!.field);

  return (
    <Card title="Marks">
      <div ref={setNodeRef} data-shelf="Color" className={cn("space-y-2 px-2 pb-2", zoneClass)}>
        <MarkTypeMenu />

        <div className="grid grid-cols-3 gap-1">
          <ColorPopover active={isOver || !!spec.color} />
          <SoonEncoding icon={IconCircles} label="Size" />
          <LabelEncoding active={!!spec.label} />
          <SoonEncoding icon={IconTag} label="Detail" />
          <SoonEncoding icon={IconMessage} label="Tooltip" />
        </div>

        {spec.color && (
          <div className="flex items-center gap-1.5">
            <span role="img" aria-label="Color">
              <ColorDotsIcon />
            </span>
            <Pill shelf="color" pill={spec.color} field={colorField || undefined} block />
          </div>
        )}
        {spec.label && (
          <div className="flex items-center gap-1.5">
            <IconLetterT role="img" aria-label="Label" className="size-4 shrink-0 text-muted-foreground" />
            <Pill shelf="label" pill={spec.label} field={labelField || undefined} block />
          </div>
        )}
        {!spec.color && !spec.label && (
          <p className="px-0.5 text-[11px] leading-snug text-muted-foreground">
            Drop a dimension here to color the marks, or a measure on Label for a card.
          </p>
        )}
      </div>
    </Card>
  );
}
