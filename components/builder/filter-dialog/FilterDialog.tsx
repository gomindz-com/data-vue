"use client";

// Tableau's filter dialog for a dimension: General, Wildcard, Condition and Top tabs, all
// editing a draft. OK applies and closes, Apply applies, Cancel (or Esc) keeps the filter as it was.

import { useState } from "react";
import { useWorkspace } from "@/store/useWorkspace";
import type { DateRangeFilter, ValuesFilter } from "@/lib/spec";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import GeneralTab from "./GeneralTab";
import WildcardTab from "./WildcardTab";
import ConditionTab from "./ConditionTab";
import TopTab from "./TopTab";

export default function FilterDialog({
  filter,
  open,
  onOpenChange,
}: {
  filter: ValuesFilter;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]" showCloseButton={false}>
        {/* Mounted only while open, so every opening starts a fresh draft */}
        <DraftEditor filter={filter} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function DraftEditor({ filter, onClose }: { filter: ValuesFilter; onClose: () => void }) {
  const replaceFilter = useWorkspace((s) => s.replaceFilter);
  const [draft, setDraft] = useState<ValuesFilter>(filter);

  // A range of dates is a different kind of filter with its own card, so it applies at once
  function pickLevel(next: ValuesFilter | DateRangeFilter) {
    if (next.kind === "dates") {
      replaceFilter(next);
      return;
    }
    setDraft(next);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Filter {filter.field}</DialogTitle>
      </DialogHeader>
      <Tabs defaultValue="general">
        <TabsList className="w-full">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="wildcard">Wildcard</TabsTrigger>
          <TabsTrigger value="condition">Condition</TabsTrigger>
          <TabsTrigger value="top">Top</TabsTrigger>
        </TabsList>
        <div className="min-h-80 pt-2">
          <TabsContent value="general">
            <GeneralTab draft={draft} onChange={setDraft} onPickLevel={pickLevel} />
          </TabsContent>
          <TabsContent value="wildcard">
            <WildcardTab draft={draft} onChange={setDraft} />
          </TabsContent>
          <TabsContent value="condition">
            <ConditionTab draft={draft} onChange={setDraft} />
          </TabsContent>
          <TabsContent value="top">
            <TopTab draft={draft} onChange={setDraft} />
          </TabsContent>
        </div>
      </Tabs>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="outline" onClick={() => replaceFilter(draft)}>
          Apply
        </Button>
        <Button
          onClick={() => {
            replaceFilter(draft);
            onClose();
          }}
        >
          OK
        </Button>
      </DialogFooter>
    </>
  );
}
