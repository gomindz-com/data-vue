import { beforeAll, describe, expect, it } from "vitest";
import { createMohDb } from "@/test/moh";
import type { Field } from "../types";
import { oneTableModel, relationFor, tableOf, type Model } from "./model";

let db: Awaited<ReturnType<typeof createMohDb>>["db"];
let model: Model;
let field: (name: string) => Field;
const counts = (sql: string) =>
  db.run<{ n: number; rows: number }>({
    sql: `SELECT CAST(count(*) AS DOUBLE) AS n, CAST(count(DISTINCT __row) AS DOUBLE) AS rows FROM ${sql}`,
    params: [],
  })[0];

beforeAll(async () => {
  ({ db, model, field } = await createMohDb());
});

describe("relationFor", () => {
  it("joins only the tables the fields need, and a lookup doesn't repeat rows", () => {
    const relation = relationFor(model, { base: "t_1", fields: [field("Facility_Name")] });
    expect(relation.repeats).toBe(false);
    expect(relation.sql).toContain('LEFT JOIN "t_2"');
    expect(relation.sql).not.toContain('"t_3"');
    expect(relation.sql).not.toContain('"t_4"');
    const rows = db.run<{ n: number }>({
      sql: `SELECT CAST(count(*) AS DOUBLE) AS n FROM ${relation.sql}`,
      params: [],
    });
    expect(rows[0].n).toBe(5);
  });

  it("a child with several rows per key repeats base rows, and __row tells them apart", () => {
    const fields = [field("Cadre_Group"), field("Movement_Type")];
    const relation = relationFor(model, { base: "t_1", fields });
    expect(relation.repeats).toBe(true);
    // PS0001 has two movements; PS0002 none (kept, empty); each PS0004 row has one
    expect(counts(relation.sql)).toEqual({ n: 6, rows: 5 });
  });

  it("walking up to a parent that repeats per key repeats base rows too", () => {
    const relation = relationFor(model, { base: "t_2", fields: [field("Beds"), field("Cadre")] });
    expect(relation.repeats).toBe(true);
    // Two facilities, each joined to its staff rows: 2 + 3
    expect(counts(relation.sql)).toEqual({ n: 5, rows: 2 });
  });

  it("a column renamed in the view is projected under its view name", () => {
    const relation = relationFor(model, { base: "t_1", fields: [field("Region (Facilities)")] });
    expect(relation.sql).toContain('"t_2"."Region" AS "Region (Facilities)"');
  });

  it("without a base, starts at the lowest table above all the fields and projects no __row", () => {
    const fields = [field("Cadre_Group"), field("Region (Facilities)")];
    const relation = relationFor(model, { base: null, fields });
    expect(relation.sql).toContain('FROM "t_1" LEFT JOIN');
    expect(relation.sql).not.toContain("__row");
    expect(relation.repeats).toBe(false);
  });

  it("one table whose fields keep their names is read directly", () => {
    expect(relationFor(model, { base: "t_1", fields: [field("Monthly_Salary")] }).sql).toBe(
      '"t_1"',
    );
    const single = oneTableModel([field("Monthly_Salary")], "data");
    expect(relationFor(single, { base: "data", fields: single.source.tables[0].fields }).sql).toBe(
      '"data"',
    );
  });

  it("gives the same SQL every time and never reads the data view", () => {
    const input = { base: "t_2", fields: [field("Beds"), field("Movement_Type")] };
    const first = relationFor(model, input).sql;
    expect(relationFor(model, input).sql).toBe(first);
    expect(first).not.toMatch(/\bdata\b/);
  });

  it("fails loudly for a field the model doesn't have", () => {
    const stranger = { name: "Nope", type: "text" as const, role: "dimension" as const };
    expect(() => tableOf(model, stranger)).toThrow('No field called "Nope"');
    expect(() => relationFor(model, { base: "t_1", fields: [stranger] })).toThrow();
  });
});
