// DuckDB for unit tests: the same engine the browser runs, in its Node build, loading files
// the way the app does (lib/duckdb/load.ts) so compiled queries see the same table.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { AsyncDuckDB, AsyncDuckDBConnection } from "@duckdb/duckdb-wasm";
import { convertGroupedNumbers, readFields } from "@/lib/duckdb/schema";
import type { Query } from "@/lib/query/types";
import type { Field } from "@/lib/types";
import type { SourceTable } from "@/lib/dataSource";

// The Node build ships without types; this is the part the tests use
type ArrowRow = { toJSON(): Record<string, unknown> };
type Result = { toArray(): ArrowRow[] };
type Statement = { query(...params: unknown[]): Result; close(): void };
type Connection = { query(sql: string): Result; prepare(sql: string): Statement };
type NodeDuckDB = {
  instantiate(): Promise<void>;
  connect(): Connection;
  registerFileText(name: string, text: string): void;
  registerFileBuffer(name: string, buffer: Uint8Array): void;
  copyFileToBuffer(name: string): Uint8Array;
  dropFile(name: string): void;
};

const DIST = path.join(process.cwd(), "node_modules/@duckdb/duckdb-wasm/dist");

export async function createTestDb() {
  const require = createRequire(import.meta.url);
  const duckdb = require(path.join(DIST, "duckdb-node-blocking.cjs"));
  const bundles = {
    mvp: { mainModule: path.join(DIST, "duckdb-mvp.wasm"), mainWorker: "" },
    eh: { mainModule: path.join(DIST, "duckdb-eh.wasm"), mainWorker: "" },
  };
  const db: NodeDuckDB = await duckdb.createDuckDB(bundles, new duckdb.VoidLogger(), duckdb.NODE_RUNTIME);
  await db.instantiate();
  const conn = db.connect();

  // schema.ts awaits conn.query(); the blocking connection answers synchronously, which await accepts
  const asAsync = conn as unknown as AsyncDuckDBConnection;

  // Loads a CSV as the "data" table with the app's read options; returns its fields
  async function loadCsv(file: string): Promise<Field[]> {
    conn.query("DROP TABLE IF EXISTS data");
    db.registerFileText("upload.csv", readFileSync(file, "utf8"));
    conn.query("CREATE TABLE data AS SELECT * FROM read_csv('upload.csv', header = true, null_padding = true)");
    await convertGroupedNumbers(asAsync, "data", await readFields(asAsync, "data"));
    return readFields(asAsync, "data");
  }

  // Loads CSV text as one table of a data source (t_1, t_2, ...), the way load.ts makes them
  async function loadTable(id: string, name: string, csv: string): Promise<SourceTable> {
    conn.query(`DROP TABLE IF EXISTS ${id}`);
    db.registerFileText(`${id}.csv`, csv);
    conn.query(`CREATE TABLE ${id} AS SELECT * FROM read_csv('${id}.csv', header = true)`);
    const fields = await readFields(asAsync, id);
    const count = conn.query(`SELECT count(*) AS n FROM ${id}`).toArray()[0].toJSON();
    return { id, name, fields, rowCount: Number(count.n) };
  }

  function run<T>(query: Query): T[] {
    const statement = conn.prepare(query.sql);
    try {
      return statement.query(...query.params).toArray().map((row) => row.toJSON() as T);
    } finally {
      statement.close();
    }
  }

  // Stands in for the app's getDb() (lib/duckdb/db.ts), for code that loads files itself
  const appDb = {
    connect: async () => ({ query: async (sql: string) => conn.query(sql), close: async () => {} }),
    registerFileText: async (name: string, text: string) => db.registerFileText(name, text),
    dropFile: async (name: string) => db.dropFile(name),
    registerFileBuffer: async (name: string, buffer: Uint8Array) =>
      db.registerFileBuffer(name, buffer),
    copyFileToBuffer: async (name: string) => db.copyFileToBuffer(name),
  } as unknown as AsyncDuckDB;

  return { loadCsv, loadTable, run, connection: asAsync, appDb };
}

// A field by name, failing loudly when a test names one that isn't there
export function fieldOf(fields: Field[], name: string): Field {
  const field = fields.find((f) => f.name === name);
  if (!field) throw new Error(`No field ${name}`);
  return field;
}
