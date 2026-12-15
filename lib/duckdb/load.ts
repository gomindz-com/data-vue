// Puts an uploaded file into DuckDB as the table "data" and describes it as a Dataset.
// Only one data source is open at a time, so each load replaces the table.

import type { AsyncDuckDBConnection } from "@duckdb/duckdb-wasm";
import type { Dataset, Field, Row } from "../types";
import { TABLE } from "../query/sql";
import { compileRows } from "../query/compile";
import { getDb } from "./db";
import { changeColumnType, convertGroupedNumbers, readFields } from "./schema";

// Our own names for registered files, never the user's file name, so nothing user-typed reaches SQL
const CSV_FILE = "upload.csv";
const ROWS_FILE = "upload.json";

// Counts every change to the table; see Dataset.version
let tableVersion = 0;

// CSV goes straight from disk into DuckDB, without loading the whole file into JS
export async function loadCsvTable(file: File): Promise<Dataset> {
  const duckdb = await import("@duckdb/duckdb-wasm");
  const db = await getDb();
  await db.dropFile(CSV_FILE);
  await db.registerFileHandle(CSV_FILE, file, duckdb.DuckDBDataProtocol.BROWSER_FILEREADER, true);
  // header=true: the first line is always the header, even when every column is text.
  // null_padding: a row with too many or too few cells would otherwise derail type detection.
  return createTable(
    file.name,
    `SELECT * FROM read_csv('${CSV_FILE}', header = true, null_padding = true)`,
    () => db.dropFile(CSV_FILE)
  );
}

// JSON and Excel are parsed in JS (nesting and sheets need our rules), then handed over as JSON text
export async function loadRowsTable(name: string, rows: Row[]): Promise<Dataset> {
  if (rows.length === 0) throw new Error(`${name} has no rows of data to chart.`);
  const db = await getDb();
  await db.dropFile(ROWS_FILE);
  await db.registerFileText(ROWS_FILE, JSON.stringify(rows));
  // sample_size = -1: look at every row, so a key that first appears late still becomes a column
  return createTable(
    name,
    `SELECT * FROM read_json('${ROWS_FILE}', format = 'array', sample_size = -1)`,
    () => db.dropFile(ROWS_FILE)
  );
}

async function createTable(
  name: string,
  select: string,
  releaseFile: () => Promise<unknown>
): Promise<Dataset> {
  const db = await getDb();
  const conn = await db.connect();
  try {
    await conn.query(`CREATE OR REPLACE TABLE ${TABLE} AS ${select}`);
    // The table holds its own copy now; the file registration is no longer needed
    await releaseFile();

    const count = await conn.query(`SELECT count(*) AS n FROM ${TABLE}`);
    const rowCount = Number(count.toArray()[0].n);
    if (rowCount === 0) throw new Error(`${name} has no rows of data to chart.`);

    await convertGroupedNumbers(conn, await readFields(conn));
    const fields = await readFields(conn);
    tableVersion += 1;
    return { name, fields, rowCount, version: tableVersion, rows: await readRows(conn, fields) };
  } finally {
    await conn.close();
  }
}

// Changing a field's type rewrites the column in DuckDB, then the JS copy of the rows is re-read
export async function retypeField(
  field: Field,
  to: Field["type"]
): Promise<{ rows: Row[]; version: number }> {
  const db = await getDb();
  const conn = await db.connect();
  try {
    await changeColumnType(conn, field, to);
    tableVersion += 1;
    // Types straight from the table, so a type change that finished meanwhile is included
    const rows = await readRows(conn, await readFields(conn));
    return { rows, version: tableVersion };
  } finally {
    await conn.close();
  }
}

// TEMPORARY (DuckDB plan Step 5 deletes it): charts still aggregate a JS copy of the rows
async function readRows(conn: AsyncDuckDBConnection, fields: Field[]): Promise<Row[]> {
  const result = await conn.query(compileRows(fields).sql);
  return result.toArray().map((row) => row.toJSON() as Row);
}
