"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { IconArrowRight, IconHistory } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { discardSaved, savedSummary, type SavedSummary } from "@/lib/persist/restore";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function savedAgo(savedAt: number): string {
  const elapsed = Date.now() - savedAt;
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (elapsed < MINUTE) return "saved just now";
  if (elapsed < HOUR) return `saved ${format.format(-Math.round(elapsed / MINUTE), "minute")}`;
  if (elapsed < DAY) return `saved ${format.format(-Math.round(elapsed / HOUR), "hour")}`;
  return `saved ${format.format(-Math.round(elapsed / DAY), "day")}`;
}

// The workbook autosave kept in this browser, if any: continue it, or throw it away
export default function ContinueCard() {
  const [summary, setSummary] = useState<SavedSummary | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    // No storage (private window, blocked): there's simply nothing to continue
    savedSummary()
      .then(setSummary)
      .catch(() => setSummary(null));
  }, []);

  if (!summary) return null;

  async function discard() {
    await discardSaved();
    setSummary(null);
  }

  return (
    <section aria-label="Continue where you left off" className="rounded-xl border bg-card p-3">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
          <IconHistory className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{summary.name}</p>
          <p className="text-xs text-muted-foreground">{savedAgo(summary.savedAt)}</p>
        </div>
        <Button size="sm" render={<Link href="/workbook" />} nativeButton={false}>
          Continue
          <IconArrowRight />
        </Button>
      </div>

      {confirming ? (
        <div className="mt-3 flex items-center gap-2 border-t pt-3 text-xs">
          <span className="flex-1 text-muted-foreground">Delete it from this browser?</span>
          <Button variant="destructive" size="sm" onClick={discard}>
            Discard
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
            Keep
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-2 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          Discard saved workbook
        </button>
      )}
    </section>
  );
}
