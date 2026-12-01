"use client";

// The Marks card: the mark type, the encoding buttons, and the pills on them.
// Color works today; Size, Label, Detail and Tooltip are on the roadmap (weeks 2 to 3).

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

export default function MarksCard() {
  const spec = useWorkspace(selectSpec);
  const dataset = useWorkspace((s) => s.dataset);
  // The whole card accepts drops onto Color (the only encoding so far)
  const { setNodeRef, isOver, zoneClass } = useDropZone("color");

  const colorField = spec.color && dataset?.fields.find((f) => f.name === spec.color!.field);

  return (
    <Card title="Marks">
      <div ref={setNodeRef} data-shelf="Color" className={cn("space-y-2 px-2 pb-2", zoneClass)}>
        <MarkTypeMenu />

        <div className="grid grid-cols-3 gap-1">
          <ColorPopover active={isOver || !!spec.color} />
          <SoonEncoding icon={IconCircles} label="Size" />
          <SoonEncoding icon={IconLetterT} label="Label" />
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
        {!spec.color && (
          <p className="px-0.5 text-[11px] leading-snug text-muted-foreground">
            Drop a dimension here to color the marks.
          </p>
        )}
      </div>
    </Card>
  );
}
