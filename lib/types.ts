export type FieldType = "number" | "text" | "date" | "boolean";

export type Field = {
  name: string;
  type: FieldType;
  role: "dimension" | "measure";
};

export type Row = Record<string, unknown>;

export type Dataset = {
  name: string;
  fields: Field[];
  rows: Row[];
};