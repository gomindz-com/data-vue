// What a table's columns are (DESCRIBE -> our field types) and changing a column's type.

import type { AsyncDuckDBConnection } from "@duckdb/duckdb-wasm";
import type { Field, FieldType } from "../types";
import { defaultRole } from "../data/convert";
import { quoteIdent, textExpr } from "../query/sql";

const NUMBER_TYPES = ["TINYINT", "SMALLINT", "INTEGER", "BIGINT", "HUGEINT", "FLOAT", "DOUBLE", "DECIMAL"];

function fieldTypeOf(columnType: string): FieldType {
  // UBIGINT, DECIMAL(18,3) etc.: compare on the base name
  const base = columnType.replace(/^U/, "").replace(/\(.*$/, "");
  if (NUMBER_TYPES.includes(base)) return "number";
  if (columnType === "DATE" || columnType.startsWith("TIMESTAMP")) return "date";
  if (columnType === "BOOLEAN") return "boolean";
  return "text";
}

export async function readFields(conn: AsyncDuckDBConnection, table: string): Promise<Field[]> {
  const result = await conn.query(`DESCRIBE ${quoteIdent(table)}`);
  return result.toArray().map((row) => {
    const type = fieldTypeOf(String(row.column_type));
    return { name: String(row.column_name), type, role: defaultRole(type) };
  });
}

// Spreadsheet exports write "1,200.50"; DuckDB reads those columns as text. A text column whose
// every value is a plain or comma-grouped number becomes a number column. A leading zero
// ("01", "007") marks a code, not an amount, so that column stays text.
const NUMBER_TEXT = String.raw`-?(0|[1-9]\d{0,2}(,\d{3})+|[1-9]\d*)(\.\d+)?`;

export async function convertGroupedNumbers(
  conn: AsyncDuckDBConnection,
  table: string,
  fields: Field[]
) {
  for (const field of fields) {
    if (field.type !== "text") continue;
    const column = quoteIdent(field.name);
    const check = await conn.query(
      `SELECT bool_and(regexp_full_match(trim(${column}), '${NUMBER_TEXT}')) AS ok,
              count(${column}) AS filled
       FROM ${quoteIdent(table)}`
    );
    const { ok, filled } = check.toArray()[0];
    if (!ok || Number(filled) === 0) continue;
    await conn.query(
      `ALTER TABLE ${quoteIdent(table)} ALTER ${column} TYPE DOUBLE
       USING TRY_CAST(replace(trim(${column}), ',', '') AS DOUBLE)`
    );
  }
}

// Rewrites a table's column as another type (never the view: DuckDB can't ALTER one). Values that don't convert become empty (NULL), as before.
export async function changeColumnType(
  conn: AsyncDuckDBConnection,
  table: string,
  field: Field,
  to: FieldType
) {
  const column = quoteIdent(field.name);
  const text = textExpr(field);
  const conversions: Record<FieldType, { type: string; using: string }> = {
    number: { type: "DOUBLE", using: `TRY_CAST(replace(${text}, ',', '') AS DOUBLE)` },
    text: { type: "VARCHAR", using: text },
    // ISO first; then month/day/year, which is how JS read slashed dates before
    date: {
      type: "DATE",
      using: `COALESCE(TRY_CAST(${text} AS DATE), TRY_STRPTIME(${text}, '%m/%d/%Y')::DATE)`,
    },
    boolean: {
      type: "BOOLEAN",
      using: `CASE WHEN lower(${text}) IN ('true', '1', 'yes') THEN true
                   WHEN lower(${text}) IN ('false', '0', 'no') THEN false END`,
    },
  };
  const { type, using } = conversions[to];
  await conn.query(`ALTER TABLE ${quoteIdent(table)} ALTER ${column} TYPE ${type} USING ${using}`);
}
