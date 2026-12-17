// The view over a data source's tables, run against real DuckDB

import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/test/duckdb";
import {
  buildViewSql,
  columnOf,
  type DataSource,
  type SourceTable,
  viewChanges,
  viewFields,
} from "./dataSource";
import type { Field } from "./types";

let db: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  db = await createTestDb();
  const sql = [
    "CREATE TABLE t_1 (Staff_ID VARCHAR, Facility_ID VARCHAR, Cadre VARCHAR, Region VARCHAR, Salary DOUBLE)",
    "INSERT INTO t_1 VALUES ('S1','F1','Nurse','North',100), ('S2','F1','Doctor','North',300), ('S3','F2','Nurse','South',200), ('S4','F9','Clerk','South',50)",
    "CREATE TABLE t_2 (Facility_ID VARCHAR, Facility_Name VARCHAR, Region VARCHAR, Beds DOUBLE)",
    "INSERT INTO t_2 VALUES ('F1','Banjul Hospital','Banjul',40), ('F2','Bansang Clinic','CRR',10)",
    "CREATE TABLE t_3 (Cadre_Name VARCHAR, Cadre_Group VARCHAR)",
    "INSERT INTO t_3 VALUES ('Nurse','Nursing'), ('Doctor','Medical')",
  ];
  for (const statement of sql) await db.connection.query(statement);
});

const text = (name: string): Field => ({ name, type: "text", role: "dimension" });
const number = (name: string): Field => ({ name, type: "number", role: "measure" });

const staff: SourceTable = {
  id: "t_1",
  name: "Staff",
  fields: [text("Staff_ID"), text("Facility_ID"), text("Cadre"), text("Region"), number("Salary")],
  rowCount: 4,
};
const facilities: SourceTable = {
  id: "t_2",
  name: "Facilities",
  fields: [text("Facility_ID"), text("Facility_Name"), text("Region"), number("Beds")],
  rowCount: 2,
};
const cadres: SourceTable = {
  id: "t_3",
  name: "Cadres",
  fields: [text("Cadre_Name"), text("Cadre_Group")],
  rowCount: 2,
};

const star: DataSource = {
  name: "MOH",
  tables: [staff, facilities, cadres],
  relationships: [
    {
      parentId: "t_1",
      parentUnique: false,
      childUnique: true,
      tableId: "t_2",
      keys: [{ parent: "Facility_ID", child: "Facility_ID" }],
    },
    {
      parentId: "t_1",
      parentUnique: false,
      childUnique: true,
      tableId: "t_3",
      keys: [{ parent: "Cadre", child: "Cadre_Name" }],
    },
  ],
};

async function viewRows(source: DataSource) {
  const result = await db.connection.query(`${buildViewSql(source)} ORDER BY 1`);
  return result.toArray().map((row) => row.toJSON());
}

describe("one table", () => {
  it("is the table's columns, unchanged, with no table names on the fields", async () => {
    const source: DataSource = { name: "Staff", tables: [staff], relationships: [] };
    const rows = await viewRows(source);
    expect(rows).toHaveLength(4);
    expect(Object.keys(rows[0])).toEqual([
      "Staff_ID",
      "Facility_ID",
      "Cadre",
      "Region",
      "Salary",
      "Staff (Count)",
    ]);
    expect(viewFields(source)).toEqual([
      ...staff.fields,
      { name: "Staff (Count)", type: "number", role: "measure", isCount: true },
    ]);
    // Summing the Count column counts the rows
    const counted = await db.connection.query(
      `SELECT SUM("Staff (Count)") AS n FROM (${buildViewSql(source)})`,
    );
    expect(Number(counted.toArray()[0].n)).toBe(4);
  });
});

describe("a star of lookups", () => {
  it("keeps every main row, adds lookup columns without their keys, and renames clashes", async () => {
    const rows = await viewRows(star);
    expect(rows).toHaveLength(4);
    expect(Object.keys(rows[0])).toEqual([
      "Staff_ID",
      "Facility_ID",
      "Cadre",
      "Region",
      "Salary",
      "Facility_Name",
      "Region (Facilities)",
      "Beds",
      "Cadre_Group",
      "Staff (Count)",
      "Facilities (Count)",
      "Cadres (Count)",
    ]);
    // S4 has no facility and no cadre match: kept, with empty lookup columns
    expect(rows[3]).toMatchObject({ Staff_ID: "S4", Facility_Name: null, Cadre_Group: null });
    expect(rows[0]).toMatchObject({ Staff_ID: "S1", "Region (Facilities)": "Banjul" });
  });

  it("joins on every pair of a composite key", async () => {
    const source: DataSource = {
      ...star,
      relationships: [
        {
          parentId: "t_1",
          parentUnique: false,
          childUnique: true,
          tableId: "t_2",
          keys: [
            { parent: "Facility_ID", child: "Facility_ID" },
            { parent: "Region", child: "Region" },
          ],
        },
      ],
    };
    // No staff row's Region matches its facility's Region, so nothing joins
    const rows = await viewRows(source);
    expect(rows.every((r) => r.Facility_Name === null)).toBe(true);
    // Both key columns stay out of the view, so there's no clash to rename
    expect(viewFields(source).map((f) => f.name)).not.toContain("Region (Facilities)");
  });

  it("says which table each field came from, and maps view names back to columns", () => {
    const fields = viewFields(star);
    expect(fields.find((f) => f.name === "Beds")?.table).toBe("Facilities");
    expect(fields.find((f) => f.name === "Salary")?.table).toBe("Staff");
    expect(columnOf(star, "Region (Facilities)")).toMatchObject({
      tableId: "t_2",
      column: "Region",
    });
    expect(() => columnOf(star, "Nope")).toThrow(/No field called "Nope"/);
    expect(() => columnOf(star, "Facilities (Count)")).toThrow(/counts rows/);
    expect(fields.find((f) => f.name === "Facilities (Count)")).toMatchObject({
      table: "Facilities",
      isCount: true,
    });
  });

  it("leaves unrelated tables out of the view", () => {
    const source: DataSource = { ...star, relationships: [star.relationships[0]] };
    expect(viewFields(source).map((f) => f.name)).not.toContain("Cadre_Group");
    expect(viewFields(source).map((f) => f.name)).not.toContain("Cadres (Count)");
  });

  it("gives a Count a free name when a real column already has it", () => {
    const clashing: SourceTable = {
      ...cadres,
      fields: [...cadres.fields, number("Staff (Count)")],
    };
    const source: DataSource = { ...star, tables: [staff, facilities, clashing] };
    const names = viewFields(source).map((f) => f.name);
    expect(names).toContain("Staff (Count)");
    expect(names).toContain("Staff (Count) 2");
    expect(columnOf(source, "Staff (Count)")).toMatchObject({ tableId: "t_3" });
  });
});

describe("what a change does to field names", () => {
  it("follows a rename that frees a clash name: Region becomes Zone, Region (Facilities) becomes Region", () => {
    const renamedStaff: SourceTable = {
      ...staff,
      fields: staff.fields.map((f) => (f.name === "Region" ? { ...f, name: "Zone" } : f)),
    };
    const after: DataSource = { ...star, tables: [renamedStaff, facilities, cadres] };
    const { renamed, gone } = viewChanges(star, after);
    expect(Object.fromEntries(renamed)).toEqual({
      Region: "Zone",
      "Region (Facilities)": "Region",
    });
    expect(gone.size).toBe(0);
  });

  it("an unrelated table's fields are gone", () => {
    const after: DataSource = { ...star, relationships: [star.relationships[0]] };
    const { renamed, gone } = viewChanges(star, after);
    expect([...gone]).toEqual(["Cadre_Group", "Cadres (Count)"]);
    expect(renamed.size).toBe(0);
  });

  it("a Count follows its table: renaming the table renames it, removing the table drops it", () => {
    const sites: SourceTable = { ...facilities, name: "Sites" };
    const renamedTable: DataSource = { ...star, tables: [staff, sites, cadres] };
    const afterRename = viewChanges(star, renamedTable);
    expect(afterRename.renamed.get("Facilities (Count)")).toBe("Sites (Count)");
    expect(afterRename.renamed.get("Staff (Count)")).toBeUndefined();
    expect(afterRename.gone.size).toBe(0);

    const dropped: DataSource = {
      ...star,
      tables: [staff, cadres],
      relationships: [star.relationships[1]],
    };
    expect([...viewChanges(star, dropped).gone]).toContain("Facilities (Count)");
  });
});
