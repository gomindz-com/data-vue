"use client";

import { IconChevronLeft } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import type { Dataset } from "@/lib/types";
import FieldMenu from "../FieldMenu";
import FieldName from "./FieldName";
import FormatPopover from "./FormatPopover";

type Props = {
  dataset: Dataset;
  tableName: string;
  style: React.CSSProperties;
  paneKey: string;
  onHide: () => void;
};

// Type, name and role of every field; the type icon opens the retype menu
export default function FieldsTable({ dataset, tableName, style, paneKey, onHide }: Props) {
  return (
    <section
      data-pane={paneKey}
      className="hidden shrink-0 flex-col border-r lg:flex"
      style={style}
    >
      <div className="flex items-center justify-between px-4 pt-3">
        <p className="text-sm">
          <span className="text-muted-foreground">Name</span>{" "}
          <span className="font-medium">{tableName}</span>
        </p>
        <Button variant="ghost" size="icon-xs" aria-label="Hide fields" onClick={onHide}>
          <IconChevronLeft />
        </Button>
      </div>
      <p className="px-4 pt-3 pb-2 text-sm font-medium">Fields</p>
      <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">
        <table data-fields-table className="w-full border text-sm">
          <thead className="bg-pane text-left">
            <tr className="[&>th]:border-b [&>th]:px-2 [&>th]:py-1.5 [&>th]:font-medium">
              <th className="w-14">Type</th>
              <th>Field Name</th>
              <th>Role</th>
              <th>Format</th>
            </tr>
          </thead>
          <tbody>
            {dataset.fields.map((f) => (
              <tr key={f.name} className="border-b last:border-0 [&>td]:px-2 [&>td]:py-1">
                <td>
                  <FieldMenu field={f} variant="icon" />
                </td>
                <td className="max-w-40">
                  <FieldName name={f.name} />
                </td>
                <td className="text-muted-foreground capitalize">{f.role}</td>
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
