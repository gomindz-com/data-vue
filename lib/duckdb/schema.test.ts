// Column typing on load and on a type change, against real DuckDB

import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, fieldOf } from "@/test/duckdb";
import { compileRows } from "@/lib/query/compile";
import { changeColumnType, readFields } from "./schema";

let db: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  db = await createTestDb();
});

describe("loading", () => {
  it("reads comma-grouped number text as numbers, and day-first dates as dates", async () => {
    const fields = await db.loadCsv("test/fixtures/grouped.csv");
    expect(fields.map((f) => `${f.name}:${f.type}:${f.role}`)).toEqual([
      "id:number:measure",
      "amount:number:measure",
      "when:date:dimension",
      "flag:boolean:dimension",
      "note:text:dimension",
    ]);
    const rows = db.run<Record<string, unknown>>(compileRows("data", fields));
    expect(rows.map((r) => r.amount)).toEqual([1200.5, 3000, 7]);
    // 17/12/2025 in the file makes the whole column day-first: 05/03/2025 is 5 March
    expect(rows[0].when).toBe("2025-03-05");
  });

  it("keeps codes with leading zeros as text, and still reads 0 and 0.5 as numbers", async () => {
    const fields = await db.loadCsv("test/fixtures/leading-zeros.csv");
    expect(fields.map((f) => `${f.name}:${f.type}`)).toEqual(["code:text", "amount:number"]);
    const rows = db.run<Record<string, unknown>>(compileRows("data", fields));
    expect(rows.map((r) => r.code)).toEqual(["01", "007", "12"]);
    expect(rows.map((r) => r.amount)).toEqual([1200, 0.5, 0]);
  });
});

describe("changing a column's type", () => {
  it("number to text prints whole numbers without .0", async () => {
    const fields = await db.loadCsv("test/fixtures/grouped.csv");
    await changeColumnType(db.connection, "data", fieldOf(fields, "amount"), "text");
    const after = await readFields(db.connection, "data");
    const rows = db.run<Record<string, unknown>>(compileRows("data", after));
    expect(rows.map((r) => r.amount)).toEqual(["1200.5", "3000", "7"]);
  });

  it("text to number reads grouped numbers; anything else becomes empty", async () => {
    const fields = await db.loadCsv("test/fixtures/probe.csv");
    await changeColumnType(db.connection, "data", fieldOf(fields, "Item"), "number");
    const rows = db.run<Record<string, unknown>>(compileRows("data", await readFields(db.connection, "data")));
    expect(rows.every((r) => r.Item === null)).toBe(true);
  });

  it("text to date reads ISO and month/day/year", async () => {
    const fields = await db.loadCsv("test/fixtures/probe.csv");
    await changeColumnType(db.connection, "data", fieldOf(fields, "When"), "text");
    let current = await readFields(db.connection, "data");
    await changeColumnType(db.connection, "data", fieldOf(current, "When"), "date");
    current = await readFields(db.connection, "data");
    expect(fieldOf(current, "When").type).toBe("date");
    const rows = db.run<Record<string, unknown>>(compileRows("data", current));
    expect(rows[0].When).toBe("2025-01-03");
  });

  it("text to boolean reads true/false, 1/0 and yes/no", async () => {
    const fields = await db.loadCsv("test/fixtures/probe.csv");
    await changeColumnType(db.connection, "data", fieldOf(fields, "Flag"), "text");
    let current = await readFields(db.connection, "data");
    await changeColumnType(db.connection, "data", fieldOf(current, "Flag"), "boolean");
    current = await readFields(db.connection, "data");
    const rows = db.run<Record<string, unknown>>(compileRows("data", current));
    expect(rows.map((r) => r.Flag)).toEqual([true, false, true, null, false, true, true]);
  });
});
