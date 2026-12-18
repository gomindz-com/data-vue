"use client";

// A text object. Double-click to edit; a small bar sets the size and bold, and Done (or
// clicking outside the editor) saves it as one undo step.

import { useState } from "react";
import { IconBold } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/store/useWorkspace";
import type { Zone } from "@/lib/dashboard/zones";
import { cn } from "@/lib/utils";

const SIZES = [12, 14, 18, 24, 32];
const DEFAULT_STYLE = { size: 14, bold: false };

export default function TextZone({ zone, dashboardId }: { zone: Zone; dashboardId: string }) {
  const editZone = useWorkspace((s) => s.editZone);
  const saved = zone.textStyle ?? DEFAULT_STYLE;
  const [draft, setDraft] = useState<{ text: string; size: number; bold: boolean } | null>(null);

  function save() {
    if (!draft) return;
    editZone(dashboardId, zone.id, {
      text: draft.text,
      textStyle: { size: draft.size, bold: draft.bold },
    });
    setDraft(null);
  }

  if (draft) {
    return (
      <div
        className="flex h-full flex-col gap-1 bg-card p-1"
        // Moving between the size, Bold and the text stays in the editor; leaving it saves
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) save();
        }}
      >
        <div className="flex items-center gap-1">
          <select
            aria-label="Text size"
            value={draft.size}
            onChange={(e) => setDraft({ ...draft, size: Number(e.target.value) })}
            className="h-6 rounded-sm border bg-background px-1 text-xs"
          >
            {SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <Button
            size="icon-xs"
            variant={draft.bold ? "secondary" : "ghost"}
            aria-label="Bold"
            aria-pressed={draft.bold}
            onClick={() => setDraft({ ...draft, bold: !draft.bold })}
          >
            <IconBold />
          </Button>
          {/* Left-aligned: the zone's grip and menu sit at the top right */}
          <Button size="xs" onClick={save}>
            Done
          </Button>
        </div>
        <textarea
          aria-label="Text"
          autoFocus
          value={draft.text}
          onChange={(e) => setDraft({ ...draft, text: e.target.value })}
          className={cn("min-h-0 flex-1 resize-none border bg-background p-1", draft.bold && "font-semibold")}
          style={{ fontSize: draft.size }}
        />
      </div>
    );
  }

  const text = zone.text ?? "";
  return (
    <div
      data-text-zone
      onDoubleClick={() => setDraft({ text, size: saved.size, bold: saved.bold })}
      className={cn(
        "h-full overflow-hidden px-2 py-1 whitespace-pre-wrap",
        saved.bold && "font-semibold",
        text === "" && "text-muted-foreground italic",
      )}
      style={{ fontSize: saved.size }}
    >
      {text === "" ? "Double-click to edit text" : text}
    </div>
  );
}
