"use client";

// The Layout pane's inputs. Each commits once (on Enter, leaving the field, or closing the colour
// picker), so an edit is one undo step, not one per keystroke or colour dragged through.

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";

export function NumberField({
  label,
  value,
  min = 0,
  readOnly = false,
  onCommit,
}: {
  label: string;
  value: number;
  min?: number;
  readOnly?: boolean; // tiled items show their drawn size without editing it, as in Tableau
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    setDraft(null);
    const typed = Number(draft);
    if (draft.trim() === "" || !Number.isFinite(typed)) return;
    const next = Math.max(Math.round(typed), min);
    if (next !== value) onCommit(next);
  }

  return (
    <label className="grid min-w-0 gap-1 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <Input
        type="number"
        aria-label={label}
        value={draft ?? String(value)}
        readOnly={readOnly}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        className="h-8 rounded-lg bg-pane px-2 text-xs read-only:bg-muted read-only:text-muted-foreground"
      />
    </label>
  );
}

// React's onChange on a colour input fires on every step through the picker; the native change
// event fires once, when the picker closes
export function ColorField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: string;
  onCommit: (color: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    const handle = () => onCommit(input.value);
    input.addEventListener("change", handle);
    return () => input.removeEventListener("change", handle);
  }, [onCommit]);

  return (
    <label className="flex items-center justify-between gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <input
        ref={ref}
        key={value}
        type="color"
        aria-label={label}
        defaultValue={value}
        className="h-6 w-10 cursor-pointer rounded-sm border bg-background"
      />
    </label>
  );
}
