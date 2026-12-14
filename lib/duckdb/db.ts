"use client";

// One DuckDB instance per tab, started on first use so pages that never open a file
// never download the WASM. DuckDB runs in its own worker; calls here are async messages.

import type { AsyncDuckDB } from "@duckdb/duckdb-wasm";

let starting: Promise<AsyncDuckDB> | null = null;

async function start(): Promise<AsyncDuckDB> {
  // Imported here, not at the top, so the server bundle never loads DuckDB
  const duckdb = await import("@duckdb/duckdb-wasm");
  // Served from public/duckdb/<version>/ (copied by scripts/copy-duckdb.mjs), cached forever
  const base = `/duckdb/${duckdb.PACKAGE_VERSION}`;
  const worker = new Worker(`${base}/duckdb-browser-eh.worker.js`);
  const db = new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING), worker);
  await db.instantiate(`${base}/duckdb-eh.wasm`);
  return db;
}

export function getDb(): Promise<AsyncDuckDB> {
  if (!starting) {
    starting = start();
    // A failed start (e.g. network) shouldn't stick: the next call tries again
    starting.catch(() => {
      starting = null;
    });
  }
  return starting;
}
