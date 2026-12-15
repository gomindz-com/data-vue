import path from "node:path";
import { defineConfig } from "vitest/config";

// Unit tests run in Node against DuckDB's Node build; the browser suites live in e2e/
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  test: {
    include: ["lib/**/*.test.ts"],
    environment: "node",
  },
});
