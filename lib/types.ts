export type FieldType = "number" | "text" | "date" | "boolean";

export type Field = {
  name: string;
  type: FieldType;
  role: "dimension" | "measure";
  // The table it comes from, set only when the data source has several (lib/dataSource.ts)
  table?: string;
  // "<Table> (Count)": one per table, counting its rows. No column behind it to rename or retype.
  isCount?: boolean;
};

export type Row = Record<string, unknown>;

// The data itself is DuckDB's view "data" over the data source's tables (lib/dataSource.ts)
export type Dataset = {
  name: string;
  fields: Field[];
  rowCount: number;
  // Goes up whenever the table changes (new file, retyped column), so cached query results expire
  version: number;
};
// A field's default display format, set on the Data Source page. Unset: today's automatic format.
export type NumberFormat = {
  kind: "number";
  decimals: number;
  units: "none" | "K" | "M";
  prefix: string; // a currency symbol such as "D " for dalasi
  suffix: string;
  negative: "minus" | "parens";
};
export type PercentFormat = { kind: "percent"; decimals: number }; // 0.25 shows as 25%
export type DateFormat = {
  kind: "date";
  pattern: "dd/MM/yyyy" | "MM/dd/yyyy" | "yyyy-MM-dd" | "d MMM yyyy" | "MMM yyyy";
};
export type FieldFormat = NumberFormat | PercentFormat | DateFormat;
