"use client";

import { IconTable } from "@tabler/icons-react";
import type { Field } from "@/lib/types";
import FieldItem, { UnavailableField } from "./FieldItem";

type Props = {
  name: string;
  fields: Field[]; // already filtered by the search
  // lookup: related to the main table; unrelated: its fields aren't in the view
  kind: "main" | "lookup" | "unrelated";
  mainName: string;
};

// One table's fields in the Data pane, dimensions above the line and measures below, as Tableau
// lists a data source with several tables
export default function TableGroup({ name, fields, kind, mainName }: Props) {
  const dimensions = fields.filter((f) => f.role === "dimension");
  const measures = fields.filter((f) => f.role === "measure");

  return (
    <section aria-label={`${name} fields`} className="pb-2">
      <h3 className="flex items-center gap-1.5 px-2 pt-1 pb-0.5 text-[13px] font-semibold">
        <IconTable className="size-3.5 text-muted-foreground" />
        <span className={kind === "unrelated" ? "truncate text-muted-foreground" : "truncate"}>
          {name}
        </span>
      </h3>
      {kind === "unrelated" && (
        <p className="px-2 pb-1 text-xs text-muted-foreground">
          Relate this table on the Data Source page to use its fields.
        </p>
      )}
      {kind === "lookup" && measures.length > 0 && (
        <p className="px-2 pb-1 text-xs text-muted-foreground">
          Its numbers repeat on every {mainName} row: use MIN, MAX or COUNTD, not SUM.
        </p>
      )}

      {dimensions.map((f) => {
        if (kind === "unrelated") return <UnavailableField key={f.name} field={f} />;
        return <FieldItem key={f.name} field={f} />;
      })}
      {dimensions.length > 0 && measures.length > 0 && <div className="mx-2 my-1 border-t" />}
      {measures.map((f) => {
        if (kind === "unrelated") return <UnavailableField key={f.name} field={f} />;
        return <FieldItem key={f.name} field={f} />;
      })}
    </section>
  );
}
