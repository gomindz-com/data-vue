export type FieldType = "number" | "text" | "date" | "boolean";

export type Field = {
  name: string;
  type: FieldType;
  role: "dimension" | "measure";
};

export type Row = Record<string, unknown>;

// The data itself lives in DuckDB's "data" table
export type Dataset = {
  name: string;
  fields: Field[];
  rowCount: number;
  // Goes up whenever the table changes (new file, retyped column), so cached query results expire
  version: number;
  // TEMPORARY: a JS copy for the charts until they query DuckDB (DuckDB plan Step 4)
  rows: Row[];
};