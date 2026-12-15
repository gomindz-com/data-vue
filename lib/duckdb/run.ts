"use client";

// Runs a compiled query and returns plain rows. Values arrive as `?` parameters through a
// prepared statement, never pasted into the SQL text.

import type { AsyncDuckDBConnection } from "@duckdb/duckdb-wasm";
import type { Query } from "../query/types";
import { getDb } from "./db";

// One connection for all chart queries; DuckDB runs them one after another in its worker
let connecting: Promise<AsyncDuckDBConnection> | null = null;

function connection(): Promise<AsyncDuckDBConnection> {
  if (!connecting) {
    connecting = getDb().then((db) => db.connect());
    connecting.catch(() => {
      connecting = null;
    });
  }
  return connecting;
}

export async function runQuery<T>(query: Query): Promise<T[]> {
  const conn = await connection();
  if (query.params.length === 0) {
    const result = await conn.query(query.sql);
    return result.toArray().map((row) => row.toJSON() as T);
  }
  const statement = await conn.prepare(query.sql);
  try {
    const result = await statement.query(...query.params);
    return result.toArray().map((row) => row.toJSON() as T);
  } finally {
    await statement.close();
  }
}
