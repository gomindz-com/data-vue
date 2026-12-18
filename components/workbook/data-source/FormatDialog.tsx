"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Field } from "@/lib/types";
import { DateFormatForm, NumberFormatForm } from "./FormatForms";

type Props = { field: Field; chartName: string; onClose: () => void };

// A column's Format, opened from its menu in the data grid. Each choice applies at once, as the
// Fields table's Format cell does, so there's nothing to confirm.
export default function FormatDialog({ field, chartName, onClose }: Props) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogTitle>Format {field.name}</DialogTitle>
        <DialogDescription>
          The default wherever {chartName} shows: charts, tooltips and this grid.
        </DialogDescription>
        {field.type === "date" ? (
          <DateFormatForm name={chartName} />
        ) : (
          <NumberFormatForm name={chartName} />
        )}
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
