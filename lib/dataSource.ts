// A data source: one main table plus tables related to it in a tree, as on Tableau's canvas.
// Charts total each table on its own and join the results (lib/query, MULTI_TABLE_PHASE2_PLAN.md).
// The view "data" LEFT JOINs each table onto its parent down the tree for the Data Source preview.

import type { Field } from "./types";
import { quoteIdent } from "./query/sql";

// id is also the DuckDB table name (t_1, t_2, ...); name is what the user sees. parentId is the
// card it hangs from on the canvas, kept while it has no relationship, as Tableau keeps it. file
// is the file it came from, listed as a connection.
export type SourceTable = {
  id: string;
  name: string;
  fields: Field[];
  rowCount: number;
  parentId?: string;
  file?: string;
};

// Joins a table (the child) to one already in the tree (its parent); keys name a column on each
// side. A table has at most one parent, so the relationships form a tree under the main table.
export type RelationshipDraft = {
  parentId: string;
  tableId: string;
  keys: { parent: string; child: string }[];
};

// A saved relationship also records, measured when it was saved, whether each side has at most
// one row per key (empty keys ignored). The query planner reads both to know which joins repeat
// rows.
export type Relationship = RelationshipDraft & { parentUnique: boolean; childUnique: boolean };

// tables[0] is the main table: its rows are the view's rows
export type DataSource = { name: string; tables: SourceTable[]; relationships: Relationship[] };

// Relationships parent before child, walking down from the main table, so every join's parent
// is already in the query. Siblings keep the order they were related in. A relationship below
// a table that isn't related isn't reached, so it stays saved but out of the view.
export function treeOrder(source: DataSource): Relationship[] {
  const ordered: Relationship[] = [];
  const queue = [source.tables[0].id];
  while (queue.length > 0) {
    const parentId = queue.shift();
    for (const relationship of source.relationships) {
      if (relationship.parentId !== parentId) continue;
      ordered.push(relationship);
      queue.push(relationship.tableId);
    }
  }
  return ordered;
}

// The card a table hangs from on the canvas, related or not. The main table hangs from nothing.
export function parentOf(source: DataSource, table: SourceTable): string | undefined {
  const main = source.tables[0];
  if (table.id === main.id) return undefined;
  const relationship = source.relationships.find((r) => r.tableId === table.id);
  const parentId = relationship?.parentId ?? table.parentId;
  if (parentId && source.tables.some((t) => t.id === parentId)) return parentId;
  return main.id;
}

// A table and every table hanging below it on the canvas, related or not
export function subtreeIds(source: DataSource, tableId: string): Set<string> {
  const ids = new Set([tableId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const table of source.tables) {
      const parentId = parentOf(source, table);
      if (ids.has(table.id) || !parentId || !ids.has(parentId)) continue;
      ids.add(table.id);
      grew = true;
    }
  }
  return ids;
}

// A field with the same name on both sides (case aside) is the likely key, as in Tableau
export function suggestKey(
  parent: SourceTable,
  child: SourceTable,
): { parent: string; child: string } | null {
  for (const field of child.fields) {
    const match = parent.fields.find((f) => f.name.toLowerCase() === field.name.toLowerCase());
    if (match) return { parent: match.name, child: field.name };
  }
  return null;
}

// One column of the view: its name there, and the table column it comes from. column is null for
// a table's Count measure, which has no column behind it.
export type ViewColumn = { name: string; tableId: string; column: string | null; field: Field };

// Main-table columns, then each related table's columns except its keys (the parent side already
// has them), then one "<table> (Count)" per table. A name already taken, ignoring case as DuckDB
// does, becomes "<name> (<table>)". Counts come last so they never push a real column's name.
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

  const inView = [main];
  for (const relationship of treeOrder(source)) {
    const child = source.tables.find((t) => t.id === relationship.tableId);
    if (!child) throw new Error(`Relationship to a missing table ${relationship.tableId}`);
    inView.push(child);
    const keys = new Set(relationship.keys.map((k) => k.child));
    for (const field of child.fields) {
      if (!keys.has(field.name)) addColumn(child, field, true);
    }
  }

  for (const table of inView) {
    const base = `${table.name} (Count)`;
    let name = base;
    let copy = 2;
    while (taken.has(name.toLowerCase())) {
      name = `${base} ${copy}`;
      copy += 1;
    }
    taken.add(name.toLowerCase());
    const field: Field = { name, type: "number", role: "measure", isCount: true };
    columns.push({ name, tableId: table.id, column: null, field });
  }
  return columns;
}

// The SELECT behind the view. Columns are listed by name, never *, so a view rebuilt after a
// rename or type change can't keep columns bound from before.
export function buildViewSql(source: DataSource): string {
  const main = source.tables[0];
  // A Count column is 1 on every row, so summing it counts the rows
  const select = viewColumns(source)
    .map((c) => {
      if (c.column === null) return `1 AS ${quoteIdent(c.name)}`;
      return `${quoteIdent(c.tableId)}.${quoteIdent(c.column)} AS ${quoteIdent(c.name)}`;
    })
    .join(", ");

  let sql = `SELECT ${select} FROM ${quoteIdent(main.id)}`;
  for (const relationship of treeOrder(source)) {
    const parent = quoteIdent(relationship.parentId);
    const child = quoteIdent(relationship.tableId);
    const on = relationship.keys
      .map((k) => `${parent}.${quoteIdent(k.parent)} = ${child}.${quoteIdent(k.child)}`)
      .join(" AND ");
    // The view is a preview with the main table's rows: a table with several rows per key joins
    // its first one. Charts don't read the view; they total each table on its own.
    let joined = child;
    if (!relationship.childUnique) {
      const keys = relationship.keys.map((k) => quoteIdent(k.child)).join(", ");
      joined = `(SELECT DISTINCT ON (${keys}) * FROM ${child} ORDER BY ${keys}) AS ${child}`;
    }
    sql += ` LEFT JOIN ${joined} ON ${on}`;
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

// The table column behind a field name, failing loudly when the field isn't in the view or is a
// Count, which has no column to rename or retype
export function columnOf(source: DataSource, fieldName: string): ViewColumn & { column: string } {
  const found = viewColumns(source).find((c) => c.name === fieldName);
  if (!found) throw new Error(`No field called "${fieldName}" in this data source.`);
  const { column } = found;
  if (column === null) throw new Error(`${fieldName} counts rows; it can't be renamed or changed.`);
  return { ...found, column };
}

// How field names moved between two versions of a source: a column is the same field while it
// stays at its place in its table, whatever it's called. A Count follows its table, so renaming
// the table renames it. Fields that left the view are gone.
export function viewChanges(
  before: DataSource,
  after: DataSource,
): { renamed: Map<string, string>; gone: Set<string> } {
  const identity = (source: DataSource, c: ViewColumn) => {
    if (c.column === null) return `${c.tableId}#count`;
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
