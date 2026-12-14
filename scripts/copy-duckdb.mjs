// Copies DuckDB's browser bundle into public/duckdb/<version>/ so the app serves it itself (no CDN).
// The version in the path lets browsers cache it forever; an upgrade gets a new path.
// Runs on postinstall; public/duckdb/ is gitignored because the WASM is ~34 MB.

import { copyFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";

const FROM = "node_modules/@duckdb/duckdb-wasm";
const FILES = ["duckdb-eh.wasm", "duckdb-browser-eh.worker.js"];

const { version } = JSON.parse(readFileSync(`${FROM}/package.json`, "utf8"));
const to = `public/duckdb/${version}`;

// Old versions would otherwise pile up, 34 MB each
rmSync("public/duckdb", { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const file of FILES) {
  copyFileSync(`${FROM}/dist/${file}`, `${to}/${file}`);
}
console.log(`Copied DuckDB ${version} bundle to ${to}`);
