import type { FieldType } from "../types";

export const defaultRole = (type: FieldType) =>
  type === "number" ? ("measure" as const) : ("dimension" as const);
