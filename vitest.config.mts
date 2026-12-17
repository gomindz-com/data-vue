import path from "node:path";
import { defineConfig } from "vitest/config";

// Unit tests run in Node against DuckDB's Node build; the browser suites live in e2e/
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  test: {
    include: ["lib/**/*.test.ts"],
    environment: "node",
    // Each test file starts its own DuckDB; started side by side on a 4-core machine that takes
    // well past the 10 s default, which failed whichever files happened to start last
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
});
