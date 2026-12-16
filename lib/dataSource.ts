// A data source: one main table plus lookup tables related to it. Charts read the view "data",
// which LEFT JOINs each related lookup onto the main table (docs/MULTI_TABLE_IMPL_PLAN.md).

import type { Field } from "./types";
import { quoteIdent } from "./query/sql";

// id is also the DuckDB table name (t_1, t_2, ...); name is what the user sees
export type SourceTable = { id: string; name: string; fields: Field[]; rowCount: number };

// Joins a lookup table to the main table; keys name the columns on each side
export type Relationship = { tableId: string; keys: { main: string; lookup: string }[] };

// tables[0] is the main table: its rows are the view's rows
export type DataSource = { name: string; tables: SourceTable[]; relationships: Relationship[] };

// One column of the view: its name there, and the table column it comes from
export type ViewColumn = { name: string; tableId: string; column: string; field: Field };

// Main-table columns, then each related lookup's columns except its keys (the main side already
// has them). A name already taken, ignoring case as DuckDB does, becomes "<name> (<table>)".
export function viewColumns(source: DataSource): ViewColumn[] {
  const columns: ViewColumn[] = [];
  const taken = new Set<string>();

  const addColumn = (table: SourceTable, field: Field, isLookup: boolean) => {
    let name = field.name;
    if (isLookup && taken.has(name.toLowerCase())) name = `${field.name} (${table.name})`;
    let copy = 2;
    while (taken.has(name.toLowerCase())) {
      name = `${field.name} (${table.name}) ${copy}`;
      copy += 1;
    }
    taken.add(name.toLowerCase());
    columns.push({ name, tableId: table.id, column: field.name, field });
  };

  const main = source.tables[0];
  for (const field of main.fields) addColumn(main, field, false);

  for (const relationship of source.relationships) {
    const lookup = source.tables.find((t) => t.id === relationship.tableId);
    if (!lookup) throw new Error(`Relationship to a missing table ${relationship.tableId}`);
    const keys = new Set(relationship.keys.map((k) => k.lookup));
    for (const field of lookup.fields) {
      if (!keys.has(field.name)) addColumn(lookup, field, true);
    }
  }
  return columns;
}

// The SELECT behind the view. Columns are listed by name, never *, so a view rebuilt after a
// rename or type change can't keep columns bound from before.
export function buildViewSql(source: DataSource): string {
  const main = source.tables[0];
  const select = viewColumns(source)
    .map((c) => `${quoteIdent(c.tableId)}.${quoteIdent(c.column)} AS ${quoteIdent(c.name)}`)
    .join(", ");

  let sql = `SELECT ${select} FROM ${quoteIdent(main.id)}`;
  for (const relationship of source.relationships) {
    const lookup = quoteIdent(relationship.tableId);
    const on = relationship.keys
      .map(
        (k) => `${quoteIdent(main.id)}.${quoteIdent(k.main)} = ${lookup}.${quoteIdent(k.lookup)}`,
      )
      .join(" AND ");
    sql += ` LEFT JOIN ${lookup} ON ${on}`;
  }
  return sql;
}

// The fields the charts see. With several tables each says which table it came from.
export function viewFields(source: DataSource): Field[] {
  const severalTables = source.tables.length > 1;
  return viewColumns(source).map((c) => {
    const field: Field = { ...c.field, name: c.name };
    if (severalTables) {
      const table = source.tables.find((t) => t.id === c.tableId);
      if (table) field.table = table.name;
    }
    return field;
  });
}

// The view column behind a field name, failing loudly when the field isn't in the view
export function columnOf(source: DataSource, fieldName: string): ViewColumn {
  const column = viewColumns(source).find((c) => c.name === fieldName);
  if (!column) throw new Error(`No field called "${fieldName}" in this data source.`);
  return column;
}

// How field names moved between two versions of a source: a column is the same field while it
// stays at its place in its table, whatever it's called. Fields that left the view are gone.
export function viewChanges(
  before: DataSource,
  after: DataSource,
): { renamed: Map<string, string>; gone: Set<string> } {
  const identity = (source: DataSource, c: ViewColumn) => {
    const table = source.tables.find((t) => t.id === c.tableId);
    const place = table ? table.fields.findIndex((f) => f.name === c.column) : -1;
    return `${c.tableId}#${place}`;
  };

  const nameAfter = new Map<string, string>();
  for (const column of viewColumns(after)) nameAfter.set(identity(after, column), column.name);

  const renamed = new Map<string, string>();
  const gone = new Set<string>();
  for (const column of viewColumns(before)) {
    const next = nameAfter.get(identity(before, column));
    if (next === undefined) gone.add(column.name);
    else if (next !== column.name) renamed.set(column.name, next);
  }
  return { renamed, gone };
}
