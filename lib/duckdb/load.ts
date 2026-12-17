// Puts uploaded files into DuckDB as tables t_<n> and describes the data source as a Dataset.
// Charts and the Data Source grid read the tables themselves. This module owns the data source;
// the store keeps a copy for the UI.

import type { AsyncDuckDBConnection } from "@duckdb/duckdb-wasm";
import type { Dataset, Field, Row } from "../types";
import {
  type DataSource,
  type FieldRef,
  parentOf,
  type Relationship,
  type RelationshipDraft,
  type SourceTable,
  subtreeIds,
  viewFields,
} from "../dataSource";
import { quoteIdent } from "../query/sql";
import { getDb } from "./db";
import { changeColumnType, convertGroupedNumbers, readFields } from "./schema";

// What every change to the data source returns
export type Opened = { source: DataSource; dataset: Dataset };

// A file DuckDB can read, under one of our own registered names
type Input = { select: string; release: () => Promise<unknown> };

// Our own names for registered files, never the user's file name, so nothing user-typed reaches SQL
const CSV_FILE = "upload.csv";
const ROWS_FILE = "upload.json";

// The data source DuckDB holds now; its tables are DuckDB tables named by their ids
let source: DataSource | null = null;
// Numbers t_1, t_2, ... so a new table never reuses a dropped one's name
let tableCount = 0;
// Counts every change to the tables or how they relate; see Dataset.version
let tableVersion = 0;
// Changes run one at a time: each builds on the source the one before it left
let queue: Promise<unknown> = Promise.resolve();

function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work);
  // A failed change must not block the next one
  queue = run.catch(() => undefined);
  return run;
}

// CSV goes straight from disk into DuckDB, without loading the whole file into JS
async function csvInput(file: File): Promise<Input> {
  const duckdb = await import("@duckdb/duckdb-wasm");
  const db = await getDb();
  await db.dropFile(CSV_FILE);
  await db.registerFileHandle(CSV_FILE, file, duckdb.DuckDBDataProtocol.BROWSER_FILEREADER, true);
  // header=true: the first line is always the header, even when every column is text.
  // null_padding: a row with too many or too few cells would otherwise derail type detection.
  return {
    select: `SELECT * FROM read_csv('${CSV_FILE}', header = true, null_padding = true)`,
    release: () => db.dropFile(CSV_FILE),
  };
}

// JSON and Excel are parsed in JS (nesting and sheets need our rules), then handed over as JSON text
async function rowsInput(name: string, rows: Row[]): Promise<Input> {
  if (rows.length === 0) throw new Error(`${name} has no rows of data to chart.`);
  const db = await getDb();
  await db.dropFile(ROWS_FILE);
  await db.registerFileText(ROWS_FILE, JSON.stringify(rows));
  // sample_size = -1: look at every row, so a key that first appears late still becomes a column
  return {
    select: `SELECT * FROM read_json('${ROWS_FILE}', format = 'array', sample_size = -1)`,
    release: () => db.dropFile(ROWS_FILE),
  };
}

// Opening a file starts a new data source with it as the only table
export function openCsv(file: File): Promise<Opened> {
  return oneAtATime(async () => openSource(file.name, file.name, await csvInput(file)));
}

// An Excel sheet's table is named after the sheet; the data source keeps the file's name
export function openRows(sourceName: string, tableName: string, rows: Row[]): Promise<Opened> {
  return oneAtATime(async () =>
    openSource(sourceName, tableName, await rowsInput(tableName, rows)),
  );
}

// Adding a file puts it in the data source as a table that isn't related to anything yet
export function addCsv(file: File): Promise<Opened> {
  return oneAtATime(async () => addTable(file.name, file.name, await csvInput(file)));
}

// fileName: the file the rows came from, when the table is named otherwise (an Excel sheet)
export function addRows(name: string, rows: Row[], fileName = name): Promise<Opened> {
  return oneAtATime(async () => addTable(name, fileName, await rowsInput(name, rows)));
}

async function createTable(
  conn: AsyncDuckDBConnection,
  name: string,
  file: string,
  input: Input,
): Promise<SourceTable> {
  tableCount += 1;
  const id = `t_${tableCount}`;
  try {
    await conn.query(`CREATE TABLE ${quoteIdent(id)} AS ${input.select}`);
  } finally {
    // The table holds its own copy now (or failed); the file registration is no longer needed
    await input.release();
  }

  const count = await conn.query(`SELECT count(*) AS n FROM ${quoteIdent(id)}`);
  const rowCount = Number(count.toArray()[0].n);
  if (rowCount === 0) {
    await conn.query(`DROP TABLE ${quoteIdent(id)}`);
    throw new Error(`${name} has no rows of data to chart.`);
  }

  // Rewrites columns in place with ALTER, so it runs on the table, never on the view
  await convertGroupedNumbers(conn, id, await readFields(conn, id));
  const fields = await readFields(conn, id);
  return { id, name, fields, rowCount, file };
}

// Only once the new table loaded and its view is built are the old data source's tables dropped
async function openSource(sourceName: string, tableName: string, input: Input): Promise<Opened> {
  const conn = await (await getDb()).connect();
  try {
    const table = await createTable(conn, tableName, sourceName, input);
    const previous = source;
    const next: DataSource = { name: sourceName, tables: [table], relationships: [] };
    const opened = commitSource(next);
    if (previous) {
      for (const old of previous.tables) await conn.query(`DROP TABLE ${quoteIdent(old.id)}`);
    }
    return opened;
  } finally {
    await conn.close();
  }
}

async function addTable(name: string, file: string, input: Input): Promise<Opened> {
  if (!source) throw new Error("Open a file before adding another table.");
  const conn = await (await getDb()).connect();
  try {
    const table = await createTable(conn, name, file, input);
    return commitSource({ ...source, tables: [...source.tables, table] });
  } finally {
    await conn.close();
  }
}

// The main table goes last: its rows are the view's rows, so it can't go while others depend on it
export function removeTable(id: string): Promise<Opened> {
  return oneAtATime(async () => {
    if (!source) throw new Error("No data source is open.");
    const current = source;
    if (current.tables[0].id === id) {
      throw new Error(
        `${current.tables[0].name} is the main table: remove the other tables first.`,
      );
    }
    // Tables hanging from it move up to its own parent, unrelated; the rest keep their place
    const removed = current.tables.find((t) => t.id === id);
    const newParent = removed ? parentOf(current, removed) : undefined;
    const tables = current.tables
      .filter((t) => t.id !== id)
      .map((t) => (parentOf(current, t) === id ? { ...t, parentId: newParent } : t));
    const conn = await (await getDb()).connect();
    try {
      const opened = commitSource({
        ...current,
        tables,
        relationships: current.relationships.filter((r) => r.tableId !== id && r.parentId !== id),
      });
      await conn.query(`DROP TABLE ${quoteIdent(id)}`);
      return opened;
    } finally {
      await conn.close();
    }
  });
}

// The table a field belongs to and the field itself, failing loudly when either is gone
function fieldAt(current: DataSource, { tableId, column }: FieldRef) {
  const table = current.tables.find((t) => t.id === tableId);
  const field = table?.fields.find((f) => f.name === column);
  if (!table || !field) throw new Error(`No column "${column}" in this data source.`);
  return { table, field };
}

// Renames a column in its table. DuckDB names ignore case, so another column of the same table
// that differs only in case is taken; other tables may have it.
export function renameColumn(ref: FieldRef, to: string): Promise<Opened> {
  return oneAtATime(async () => {
    if (!source) throw new Error("No data source is open.");
    const current = source;
    const { tableId, column } = ref;
    const { table: owner } = fieldAt(current, ref);
    const taken = owner.fields.some(
      (f) => f.name !== column && f.name.toLowerCase() === to.toLowerCase(),
    );
    if (taken) throw new Error(`${owner.name} already has a column called "${to}".`);
    const conn = await (await getDb()).connect();
    try {
      await conn.query(
        `ALTER TABLE ${quoteIdent(tableId)} RENAME COLUMN ${quoteIdent(column)} TO ${quoteIdent(to)}`,
      );
      const tables = current.tables.map((table) => {
        if (table.id !== tableId) return table;
        const fields = table.fields.map((f) => (f.name === column ? { ...f, name: to } : f));
        return { ...table, fields };
      });
      // The column may be a key on either side of a relationship: as a parent, or as a child
      const relationships = current.relationships.map((relationship) => {
        const keys = relationship.keys.map((k) => {
          let key = k;
          if (relationship.parentId === tableId && key.parent === column) {
            key = { ...key, parent: to };
          }
          if (relationship.tableId === tableId && key.child === column) {
            key = { ...key, child: to };
          }
          return key;
        });
        return { ...relationship, keys };
      });
      return commitSource({ ...current, tables, relationships });
    } finally {
      await conn.close();
    }
  });
}

// A new type rewrites the column in its table; a new role only changes how the field is used, so
// the tables and their version stay as they are
export function changeField(
  ref: FieldRef,
  patch: { type: Field["type"]; role: Field["role"] },
): Promise<Opened> {
  return oneAtATime(async () => {
    if (!source) throw new Error("No data source is open.");
    const current = source;
    const { tableId, column } = ref;
    const { field } = fieldAt(current, ref);
    // A key's type must match the other side, and a converted key ("01" and "1" both become 1)
    // could match two rows and repeat the main table's rows
    const keyOf = current.relationships.find((r) => {
      const asParent = r.parentId === tableId && r.keys.some((k) => k.parent === column);
      const asChild = r.tableId === tableId && r.keys.some((k) => k.child === column);
      return asParent || asChild;
    });
    if (keyOf && patch.type !== field.type) {
      const parent = current.tables.find((t) => t.id === keyOf.parentId);
      const child = current.tables.find((t) => t.id === keyOf.tableId);
      throw new Error(
        `${column} relates ${parent?.name} to ${child?.name}. Remove or change the relationship first.`,
      );
    }
    const tables = current.tables.map((table) => {
      if (table.id !== tableId) return table;
      const fields = table.fields.map((f) => (f.name === column ? { ...f, ...patch } : f));
      return { ...table, fields };
    });
    const next = { ...current, tables };

    if (patch.type === field.type) {
      source = next;
      return { source: next, dataset: datasetOf(next) };
    }

    const conn = await (await getDb()).connect();
    try {
      await changeColumnType(conn, tableId, { ...field, name: column }, patch.type);
      return commitSource(next);
    } finally {
      await conn.close();
    }
  });
}

// What saving a relationship would do. problem: why it can't be saved; unmatched: parent rows
// that find no child row (they stay, with the child's fields empty); repeats: child keys with
// several rows, such as "PF001 (8 rows)". Charts total each table on its own, so repeats are fine.
export type RelationshipCheck = {
  problem: string | null;
  unmatched: number;
  parentUnique: boolean;
  childUnique: boolean;
  repeats: string[];
};

export function checkRelationship(relationship: RelationshipDraft): Promise<RelationshipCheck> {
  return oneAtATime(async () => {
    if (!source) throw new Error("No data source is open.");
    const conn = await (await getDb()).connect();
    try {
      return await check(conn, source, relationship);
    } finally {
      await conn.close();
    }
  });
}

// The parent can't hang below the child, and keys must have the same type. A child with several
// rows per key is fine (many-to-many, as in Tableau): charts total each table on its own. A
// parent that isn't related yet is allowed: the relationship waits, out of the view, until it is.
async function check(
  conn: AsyncDuckDBConnection,
  current: DataSource,
  relationship: RelationshipDraft,
): Promise<RelationshipCheck> {
  const refused = { unmatched: 0, parentUnique: false, childUnique: false, repeats: [] };
  const pick = { ...refused, problem: "Pick a field on each side." };
  const parent = current.tables.find((t) => t.id === relationship.parentId);
  const child = current.tables.find((t) => t.id === relationship.tableId);
  if (!parent || !child) throw new Error("That table isn't in the data source any more.");
  if (child.id === current.tables[0].id) throw new Error("The main table can't hang from another.");

  if (subtreeIds(current, child.id).has(parent.id)) {
    const problem = `${parent.name} hangs below ${child.name}, so it can't be its parent.`;
    return { ...refused, problem };
  }
  if (relationship.keys.length === 0) return pick;

  for (const key of relationship.keys) {
    const parentField = parent.fields.find((f) => f.name === key.parent);
    const childField = child.fields.find((f) => f.name === key.child);
    if (!parentField || !childField) return pick;
    if (parentField.type !== childField.type) {
      const problem = `${key.parent} is ${parentField.type} in ${parent.name} but ${childField.type} in ${child.name}. Change one type so they match.`;
      return { ...refused, problem };
    }
  }

  const childTable = quoteIdent(child.id);
  const childKeys = relationship.keys.map((k) => `${childTable}.${quoteIdent(k.child)}`);
  const keyText = childKeys.map((k) => `CAST(${k} AS VARCHAR)`).join(" || ' / ' || ");
  const duplicates = await conn.query(
    `SELECT ${keyText} AS key, count(*) AS n FROM ${childTable}
     WHERE ${childKeys.map((k) => `${k} IS NOT NULL`).join(" AND ")}
     GROUP BY ALL HAVING count(*) > 1 ORDER BY n DESC, key LIMIT 3`,
  );
  const repeats = duplicates.toArray().map((row) => `${row.key} (${Number(row.n)} rows)`);

  const parentTable = quoteIdent(parent.id);
  const on = relationship.keys
    .map((k) => `${parentTable}.${quoteIdent(k.parent)} = ${childTable}.${quoteIdent(k.child)}`)
    .join(" AND ");
  const missing = await conn.query(
    `SELECT count(*) AS n FROM ${parentTable}
     WHERE NOT EXISTS (SELECT 1 FROM ${childTable} WHERE ${on})`,
  );
  const parentKeys = relationship.keys.map((k) => `${parentTable}.${quoteIdent(k.parent)}`);
  const parentRepeats = await conn.query(
    `SELECT count(*) AS n FROM (SELECT 1 FROM ${parentTable}
     WHERE ${parentKeys.map((k) => `${k} IS NOT NULL`).join(" AND ")}
     GROUP BY ${parentKeys.join(", ")} HAVING count(*) > 1)`,
  );
  return {
    problem: null,
    unmatched: Number(missing.toArray()[0].n),
    parentUnique: Number(parentRepeats.toArray()[0].n) === 0,
    childUnique: repeats.length === 0,
    repeats,
  };
}

// Relates a table to one in the tree, or changes how it's related. Its fields keep their roles,
// as in Tableau: charts total each table on its own, so a SUM of its numbers isn't repeated.
export function relateTable(draft: RelationshipDraft): Promise<Opened> {
  return oneAtATime(async () => {
    if (!source) throw new Error("No data source is open.");
    const current = source;
    const conn = await (await getDb()).connect();
    try {
      const result = await check(conn, current, draft);
      if (result.problem) throw new Error(result.problem);
      const relationship: Relationship = {
        ...draft,
        parentUnique: result.parentUnique,
        childUnique: result.childUnique,
      };

      const wasRelated = current.relationships.some((r) => r.tableId === relationship.tableId);
      const tables = current.tables.map((table) => {
        if (table.id !== relationship.tableId) return table;
        return { ...table, parentId: draft.parentId };
      });
      // Editing keeps the relationship's place, so the other tables' field names don't move
      let relationships = current.relationships.map((r) =>
        r.tableId === relationship.tableId ? relationship : r,
      );
      if (!wasRelated) relationships = [...relationships, relationship];
      return commitSource({ ...current, tables, relationships });
    } finally {
      await conn.close();
    }
  });
}

export function unrelateTable(tableId: string): Promise<Opened> {
  return oneAtATime(async () => {
    if (!source) throw new Error("No data source is open.");
    const current = source;
    const conn = await (await getDb()).connect();
    try {
      // The card stays where it hangs, and so do the tables below it with their relationships:
      // they leave the view until this one is related again, or the user removes them
      const relationship = current.relationships.find((r) => r.tableId === tableId);
      const tables = current.tables.map((t) =>
        t.id === tableId && relationship ? { ...t, parentId: relationship.parentId } : t,
      );
      const relationships = current.relationships.filter((r) => r.tableId !== tableId);
      return commitSource({ ...current, tables, relationships });
    } finally {
      await conn.close();
    }
  });
}

// Hangs a table that has no relationship from another card, where it was dropped. Only the
// canvas changes: the view and its version stay as they are.
export function placeTable(tableId: string, parentId: string): Promise<Opened> {
  return oneAtATime(async () => {
    if (!source) throw new Error("No data source is open.");
    const current = source;
    const related = current.relationships.some((r) => r.tableId === tableId);
    const ownCard = subtreeIds(current, tableId).has(parentId);
    if (related || ownCard || tableId === current.tables[0].id) {
      return { source: current, dataset: datasetOf(current) };
    }
    const tables = current.tables.map((t) => (t.id === tableId ? { ...t, parentId } : t));
    const next = { ...current, tables };
    source = next;
    return { source: next, dataset: datasetOf(next) };
  });
}

// Table ids come back from browser storage, so they're checked before they name a file
const TABLE_ID = /^t_(\d+)$/;

// A table's rows as Parquet, for autosave. Queued like every change, so it never reads a table
// halfway through a rename or a type change.
export function exportTable(tableId: string): Promise<Uint8Array> {
  return oneAtATime(async () => {
    if (!source?.tables.some((t) => t.id === tableId)) {
      throw new Error(`No table ${tableId} to save.`);
    }
    const db = await getDb();
    const fileName = `export_${tableId}.parquet`;
    const conn = await db.connect();
    try {
      await conn.query(`COPY ${quoteIdent(tableId)} TO '${fileName}' (FORMAT parquet)`);
      return await db.copyFileToBuffer(fileName);
    } finally {
      await conn.close();
      await db.dropFile(fileName);
    }
  });
}

// Brings back a saved data source from its tables' Parquet. Each table loads under a temporary
// name first; only once all of them loaded with the saved row counts do they replace the
// current tables, so a failed restore leaves the open data source as it was.
export function restoreSource(next: DataSource, saved: Map<string, Uint8Array>): Promise<Opened> {
  return oneAtATime(async () => {
    let highest = 0;
    for (const table of next.tables) {
      const match = TABLE_ID.exec(table.id);
      if (!match) throw new Error(`The saved workbook has a bad table id "${table.id}".`);
      if (!saved.has(table.id)) throw new Error(`The saved workbook is missing ${table.name}.`);
      highest = Math.max(highest, Number(match[1]));
    }

    const db = await getDb();
    const conn = await db.connect();
    const loaded: string[] = [];
    try {
      for (const table of next.tables) {
        const bytes = saved.get(table.id);
        if (!bytes) continue;
        const fileName = `restore_${table.id}.parquet`;
        const temporary = quoteIdent(`restore_${table.id}`);
        await db.registerFileBuffer(fileName, bytes);
        try {
          await conn.query(
            `CREATE TABLE ${temporary} AS SELECT * FROM read_parquet('${fileName}')`,
          );
          loaded.push(table.id);
        } finally {
          await db.dropFile(fileName);
        }
        const count = await conn.query(`SELECT count(*) AS n FROM ${temporary}`);
        if (Number(count.toArray()[0].n) !== table.rowCount) {
          throw new Error(`${table.name} didn't come back whole from the saved workbook.`);
        }
      }

      for (const old of source?.tables ?? []) {
        await conn.query(`DROP TABLE IF EXISTS ${quoteIdent(old.id)}`);
      }
      for (const id of loaded) {
        await conn.query(`ALTER TABLE ${quoteIdent(`restore_${id}`)} RENAME TO ${quoteIdent(id)}`);
      }
      loaded.length = 0;
      // New tables continue after the restored ids, never reusing one
      tableCount = highest;
      return commitSource(next);
    } finally {
      // Anything still under a temporary name belongs to a restore that failed
      for (const id of loaded)
        await conn.query(`DROP TABLE IF EXISTS ${quoteIdent(`restore_${id}`)}`);
      await conn.close();
    }
  });
}

// Makes next the current source. A new version tells cached queries the tables changed.
function commitSource(next: DataSource): Opened {
  source = next;
  tableVersion += 1;
  return { source: next, dataset: datasetOf(next) };
}

// The fields charts see, and the main table's rows
function datasetOf(current: DataSource): Dataset {
  return {
    name: current.name,
    fields: viewFields(current),
    rowCount: current.tables[0].rowCount,
    version: tableVersion,
  };
}
