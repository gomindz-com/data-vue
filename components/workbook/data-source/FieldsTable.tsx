"use client";

import { IconLayoutSidebarLeftCollapse } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import type { Dataset } from "@/lib/types";
import { cn } from "@/lib/utils";
import FieldMenu from "../FieldMenu";
import FieldName from "./FieldName";
import FormatPopover from "./FormatPopover";

type Props = {
  dataset: Dataset;
  style: React.CSSProperties;
  paneKey: string;
  onHide: () => void;
};

// Every field the worksheets see: type (its icon opens the retype menu), name, role and format
export default function FieldsTable({ dataset, style, paneKey, onHide }: Props) {
  return (
    <section
      data-pane={paneKey}
      className="hidden shrink-0 flex-col border-r lg:flex"
      style={style}
    >
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <p className="font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
          Fields · {dataset.fields.length}
        </p>
        <Button variant="ghost" size="icon-xs" aria-label="Hide fields" onClick={onHide}>
          <IconLayoutSidebarLeftCollapse />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-2 pb-3">
        <table data-fields-table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-background text-left text-[11px] text-muted-foreground">
            <tr className="[&>th]:px-2 [&>th]:py-1.5 [&>th]:font-medium">
              <th className="w-12">Type</th>
              <th>Name</th>
              <th>Role</th>
              <th>Format</th>
            </tr>
          </thead>
          <tbody>
            {dataset.fields.map((f) => (
              <tr
                key={f.name}
                className="group rounded-md hover:bg-muted/60 [&>td]:px-2 [&>td]:py-1 [&>td:first-child]:rounded-l-md [&>td:last-child]:rounded-r-md"
              >
                <td>
                  <FieldMenu field={f} variant="icon" />
                </td>
                <td className="max-w-40">
                  <FieldName name={f.name} />
                </td>
                <td>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs capitalize",
                      f.role === "measure"
                        ? "bg-measure-muted text-measure"
                        : "bg-dimension-muted text-dimension",
                    )}
                  >
                    {f.role}
                  </span>
                </td>
                <td className="max-w-32">
                  <FormatPopover field={f} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
