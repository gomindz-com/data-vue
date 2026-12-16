"use client";

import type { DateFormat, NumberFormat } from "@/lib/types";
import { useWorkspace } from "@/store/useWorkspace";
import Choice from "./FormatChoice";

// Dalasi first, as the brief asks; the prefix is what the number shows
const CURRENCIES: Record<string, string> = {
  "Dalasi (D)": "D ",
  "US dollar ($)": "$",
  "Euro (€)": "€",
  "Pound (£)": "£",
};
const DATE_PATTERNS: DateFormat["pattern"][] = [
  "dd/MM/yyyy",
  "MM/dd/yyyy",
  "yyyy-MM-dd",
  "d MMM yyyy",
  "MMM yyyy",
];

type Style = "auto" | "number" | "currency" | "percent";

export function NumberFormatForm({ name }: { name: string }) {
  const format = useWorkspace((s) => s.fieldFormats[name]);
  const setFieldFormat = useWorkspace((s) => s.setFieldFormat);

  let style: Style = "auto";
  if (format?.kind === "percent") style = "percent";
  if (format?.kind === "number") style = format.prefix ? "currency" : "number";
  // Every control edits a full number format; starting values when switching from another style
  const base: NumberFormat =
    format?.kind === "number"
      ? format
      : { kind: "number", decimals: 0, units: "none", prefix: "", suffix: "", negative: "minus" };
  const decimals = format && format.kind !== "date" ? format.decimals : 0;
  const decimalOptions: [string, string][] = ["0", "1", "2", "3", "4"].map((d) => [d, d]);

  function pickStyle(next: string) {
    if (next === "auto") setFieldFormat(name, null);
    if (next === "percent") setFieldFormat(name, { kind: "percent", decimals: 1 });
    if (next === "number") setFieldFormat(name, { ...base, prefix: "" });
    if (next === "currency")
      setFieldFormat(name, { ...base, prefix: base.prefix || "D ", decimals: 2 });
  }

  return (
    <div className="space-y-2">
      <Choice
        label="Style"
        value={style}
        options={[
          ["auto", "Automatic"],
          ["number", "Number"],
          ["currency", "Currency"],
          ["percent", "Percentage"],
        ]}
        onChange={pickStyle}
      />
      {style === "currency" && (
        <Choice
          label="Currency"
          value={base.prefix}
          options={Object.entries(CURRENCIES).map(([text, prefix]) => [prefix, text])}
          onChange={(prefix) => setFieldFormat(name, { ...base, prefix })}
        />
      )}
      {style === "percent" && (
        <Choice
          label="Decimals"
          value={String(decimals)}
          options={decimalOptions}
          onChange={(d) => setFieldFormat(name, { kind: "percent", decimals: Number(d) })}
        />
      )}
      {(style === "number" || style === "currency") && (
        <>
          <Choice
            label="Decimals"
            value={String(base.decimals)}
            options={decimalOptions}
            onChange={(d) => setFieldFormat(name, { ...base, decimals: Number(d) })}
          />
          <Choice
            label="Units"
            value={base.units}
            options={[
              ["none", "None"],
              ["K", "Thousands (K)"],
              ["M", "Millions (M)"],
            ]}
            onChange={(units) =>
              setFieldFormat(name, { ...base, units: units as NumberFormat["units"] })
            }
          />
          <Choice
            label="Negatives"
            value={base.negative}
            options={[
              ["minus", "-1,234"],
              ["parens", "(1,234)"],
            ]}
            onChange={(negative) =>
              setFieldFormat(name, { ...base, negative: negative as NumberFormat["negative"] })
            }
          />
        </>
      )}
    </div>
  );
}

export function DateFormatForm({ name }: { name: string }) {
  const format = useWorkspace((s) => s.fieldFormats[name]);
  const setFieldFormat = useWorkspace((s) => s.setFieldFormat);
  const value = format?.kind === "date" ? format.pattern : "auto";
  const options: [string, string][] = [
    ["auto", "Automatic"],
    ...DATE_PATTERNS.map((p): [string, string] => [p, p]),
  ];

  return (
    <Choice
      label="Pattern"
      value={value}
      options={options}
      onChange={(next) => {
        if (next === "auto") setFieldFormat(name, null);
        else setFieldFormat(name, { kind: "date", pattern: next as DateFormat["pattern"] });
      }}
    />
  );
}
