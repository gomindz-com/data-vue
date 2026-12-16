"use client";

// The Marks card: the mark type, the encoding buttons, and the pills on them.

import { IconCircles, IconLetterT, IconMessage, IconTag } from "@tabler/icons-react";
import { selectSpec, useWorkspace } from "@/store/useWorkspace";
import { pickChart } from "@/lib/charts/pickChart";
import { cn } from "@/lib/utils";
import { Card, useDropZone } from "./Shelf";
import MarkTypeMenu from "./MarkTypeMenu";
import ColorPopover from "./ColorPopover";
import { DropEncoding, EncodedPill } from "./MarkEncodings";

export default function MarksCard() {
  const spec = useWorkspace(selectSpec);
  const dataset = useWorkspace((s) => s.dataset);
  const setAggregate = useWorkspace((s) => s.setAggregate);
  // The whole card accepts drops onto Color, except the Size, Label and Detail buttons
  const { setNodeRef, isOver, zoneClass } = useDropZone("color");
  const fields = dataset?.fields ?? [];
  const isScatter = dataset ? pickChart(spec, fields).plan?.type === "scatter" : false;
  const listed = [
    ...spec.detail.map((pill, index) => ({ pill, index, shelf: "detail" as const })),
    ...spec.tooltip.map((pill, index) => ({ pill, index, shelf: "tooltip" as const })),
  ];
  const empty = !spec.color && !spec.label && !spec.size && listed.length === 0;

  return (
    <Card title="Marks">
      <div ref={setNodeRef} data-shelf="Color" className={cn("space-y-2 px-2 pb-2", zoneClass)}>
        <MarkTypeMenu />
        {isScatter && (
          <label className="flex items-center gap-1.5 px-0.5 text-[11px]">
            <input
              type="checkbox"
              checked={spec.aggregate}
              onChange={(e) => setAggregate(e.target.checked)}
            />
            Aggregate measures
          </label>
        )}

        <div className="grid grid-cols-3 gap-1">
          <ColorPopover active={isOver || !!spec.color} />
          <DropEncoding
            id="size"
            icon={IconCircles}
            label="Size"
            hint="Drop a measure here to size scatter dots"
            active={!!spec.size}
          />
          <DropEncoding
            id="label"
            icon={IconLetterT}
            label="Label"
            hint="Drop a measure here to show it as a number"
            active={!!spec.label}
          />
          <DropEncoding
            id="detail"
            icon={IconTag}
            label="Detail"
            hint="Drop dimensions here to split scatter dots"
            active={spec.detail.length > 0}
          />
          <DropEncoding
            id="tooltip"
            icon={IconMessage}
            label="Tooltip"
            hint="Drop fields here to show them when hovering a mark"
            active={spec.tooltip.length > 0}
          />
        </div>

        {spec.color && (
          <EncodedPill
            shelf="color"
            index={0}
            pill={spec.color}
            fields={fields}
            icon={null}
            name="Color"
          />
        )}
        {spec.size && (
          <EncodedPill
            shelf="size"
            index={0}
            pill={spec.size}
            fields={fields}
            icon={IconCircles}
            name="Size"
          />
        )}
        {spec.label && (
          <EncodedPill
            shelf="label"
            index={0}
            pill={spec.label}
            fields={fields}
            icon={IconLetterT}
            name="Label"
          />
        )}
        {listed.map(({ pill, index, shelf }) => (
          <EncodedPill
            key={`${shelf}-${pill.field}-${index}`}
            shelf={shelf}
            index={index}
            pill={pill}
            fields={fields}
            icon={shelf === "detail" ? IconTag : IconMessage}
            name={shelf === "detail" ? "Detail" : "Tooltip"}
          />
        ))}
        {empty && (
          <p className="px-0.5 text-[11px] leading-snug text-muted-foreground">
            Drop a field here to color the marks, or a measure on Label for a card.
          </p>
        )}
      </div>
    </Card>
  );
}
