"use client";

// The Wildcard tab: keep the values whose text matches a pattern, ignoring case (or drop them
// with Exclude). An empty pattern keeps everything, as in Tableau.

import type { ValuesFilter, Wildcard } from "@/lib/spec";
import { Input } from "@/components/ui/input";

const MATCHES: { value: Wildcard["match"]; label: string }[] = [
  { value: "contains", label: "Contains" },
  { value: "starts", label: "Starts with" },
  { value: "ends", label: "Ends with" },
  { value: "exact", label: "Exactly matches" },
];

export default function WildcardTab({
  draft,
  onChange,
}: {
  draft: ValuesFilter;
  onChange: (next: ValuesFilter) => void;
}) {
  const wildcard: Wildcard = draft.wildcard ?? { match: "contains", pattern: "", exclude: false };

  function change(patch: Partial<Wildcard>) {
    const next = { ...wildcard, ...patch };
    // An empty pattern matches everything, so the filter doesn't keep one
    if (next.pattern === "") {
      onChange({ ...draft, wildcard: undefined });
      return;
    }
    onChange({ ...draft, wildcard: next });
  }

  return (
    <div className="space-y-4">
      <label className="block space-y-1.5 text-sm">
        <span className="text-muted-foreground">Match value</span>
        <Input
          aria-label="Match value"
          value={wildcard.pattern}
          onChange={(e) => change({ pattern: e.target.value })}
          placeholder="Enter text to search for"
        />
      </label>
      <fieldset className="space-y-1.5">
        <legend className="sr-only">How the value matches</legend>
        {MATCHES.map((m) => (
          <label key={m.value} className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="radio"
              name="wildcard-match"
              className="size-4 accent-brand"
              checked={wildcard.match === m.value}
              onChange={() => change({ match: m.value })}
            />
            {m.label}
          </label>
        ))}
      </fieldset>
      <label className="flex cursor-pointer items-center gap-2 border-t pt-3 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-brand"
          checked={wildcard.exclude}
          onChange={(e) => change({ exclude: e.target.checked })}
        />
        Exclude
      </label>
    </div>
  );
}
