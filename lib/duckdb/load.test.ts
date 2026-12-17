// The data source's tables and the "data" view, against real DuckDB

import { beforeAll, describe, expect, it, vi } from "vitest";
import type { AsyncDuckDB } from "@duckdb/duckdb-wasm";
import { createTestDb } from "@/test/duckdb";
import { type DataSource, parentOf } from "@/lib/dataSource";
import {
  type Opened,
  addRows,
  changeField,
  checkRelationship,
  exportTable,
  openRows,
  placeTable,
  relateTable,
  removeTable,
  renameColumn,
  restoreSource,
  unrelateTable,
} from "./load";

const holder = vi.hoisted(() => ({ db: null as AsyncDuckDB | null }));
vi.mock("./db", () => ({ getDb: async () => holder.db }));

let db: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  db = await createTestDb();
  holder.db = db.appDb;
});

const staff = [
  { Staff_ID: "S1", Facility_ID: "F1", Salary: 100 },
  { Staff_ID: "S2", Facility_ID: "F2", Salary: 300 },
];
const facilities = [
  { Facility_ID: "F1", Region: "Banjul" },
  { Facility_ID: "F2", Region: "CRR" },
];
const cadres = [{ Cadre_Name: "Nurse" }];

async function tablesInDb() {
  const result = await db.connection.query(
    "SELECT table_name, table_type FROM information_schema.tables ORDER BY table_name",
  );
  return result.toArray().map((row) => `${row.table_name}:${row.table_type}`);
}

describe("opening and adding", () => {
  it("opens a file as one table, with no view over it", async () => {
    const opened = await openRows("moh.xlsx", "Staff", staff);
    expect(opened.source.tables.map((t) => t.name)).toEqual(["Staff"]);
    expect(opened.dataset).toMatchObject({ name: "moh.xlsx", rowCount: 2 });
    expect(opened.dataset.fields.map((f) => f.name)).toEqual([
      "Staff_ID",
      "Facility_ID",
      "Salary",
      "Staff (Count)",
    ]);
    // Charts and the Data Source grid read the tables themselves
    const views = (await tablesInDb()).filter((t) => t.endsWith(":VIEW"));
    expect(views).toEqual([]);
  });

  it("keeps both tables when two are added at once, and the fields stay the main table's", async () => {
    await openRows("moh.xlsx", "Staff", staff);
    const [first, second] = await Promise.all([
      addRows("Facilities", facilities),
      addRows("Cadres", cadres),
    ]);
    expect(first.source.tables.map((t) => t.name)).toEqual(["Staff", "Facilities"]);
    expect(second.source.tables.map((t) => t.name)).toEqual(["Staff", "Facilities", "Cadres"]);
    expect(second.dataset.fields.map((f) => f.name)).toEqual([
      "Staff_ID",
      "Facility_ID",
      "Salary",
      "Staff (Count)",
    ]);
    expect(second.dataset.version).toBeGreaterThan(first.dataset.version);
  });

  it("drops the old data source's tables when another file opens", async () => {
    await openRows("moh.xlsx", "Staff", staff);
    await addRows("Facilities", facilities);
    const opened = await openRows("other.json", "other.json", cadres);
    const ids = opened.source.tables.map((t) => `${t.id}:BASE TABLE`);
    expect(await tablesInDb()).toEqual(ids);
  });

  it("refuses an empty file and leaves the open data source as it was", async () => {
    const before = await openRows("moh.xlsx", "Staff", staff);
    await expect(addRows("Empty", [])).rejects.toThrow(/no rows/);
    const salary = { tableId: before.source.tables[0].id, column: "Salary" };
    const after = await changeField(salary, { type: "number", role: "measure" });
    expect(after.source.tables).toHaveLength(before.source.tables.length);
  });
});

describe("removing", () => {
  it("removes a lookup table, but not the main table while others remain", async () => {
    const opened = await openRows("moh.xlsx", "Staff", staff);
    const added = await addRows("Facilities", facilities);
    await expect(removeTable(opened.source.tables[0].id)).rejects.toThrow(/main table/);

    const lookupId = added.source.tables[1].id;
    const removed = await removeTable(lookupId);
    expect(removed.source.tables.map((t) => t.name)).toEqual(["Staff"]);
    expect(await tablesInDb()).not.toContain(`${lookupId}:BASE TABLE`);
  });
});

describe("changing a field", () => {
  it("a new role keeps the version; a new type rewrites the column and bumps it", async () => {
    const opened = await openRows("moh.xlsx", "Staff", staff);
    const staffId = opened.source.tables[0].id;
    const salaryRef = { tableId: staffId, column: "Salary" };
    const asDimension = await changeField(salaryRef, { type: "number", role: "dimension" });
    expect(asDimension.dataset.version).toBe(opened.dataset.version);
    expect(asDimension.dataset.fields[2].role).toBe("dimension");

    const asText = await changeField(salaryRef, { type: "text", role: "dimension" });
    expect(asText.dataset.version).toBeGreaterThan(opened.dataset.version);
    const described = await db.connection.query(`DESCRIBE ${staffId}`);
    const salary = described.toArray().find((row) => row.column_name === "Salary");
    expect(salary?.column_type).toBe("VARCHAR");
  });

  it("a rename reaches the table, and the role set before it survives", async () => {
    const opened = await openRows("moh.xlsx", "Staff", staff);
    const staffId = opened.source.tables[0].id;
    await changeField(
      { tableId: staffId, column: "Salary" },
      { type: "number", role: "dimension" },
    );
    const renamed = await renameColumn({ tableId: staffId, column: "Salary" }, "Monthly Pay");
    const pay = renamed.dataset.fields.find((f) => f.name === "Monthly Pay");
    expect(pay?.role).toBe("dimension");
    const rows = await db.connection.query(`SELECT sum("Monthly Pay") AS total FROM ${staffId}`);
    expect(Number(rows.toArray()[0].total)).toBe(400);
  });
});

describe("relating", () => {
  const facilitiesWithBeds = [
    { Facility_ID: "F1", Region: "Banjul", Beds: 40 },
    { Facility_ID: "F2", Region: "CRR", Beds: 10 },
  ];
  // The table just added, related to the main table on Facility_ID
  const onFacility = (added: Opened) => {
    const tables = added.source.tables;
    return {
      parentId: tables[0].id,
      tableId: tables[tables.length - 1].id,
      keys: [{ parent: "Facility_ID", child: "Facility_ID" }],
    };
  };

  it("adds the lookup's fields without its key, keeps the rows, and keeps its numbers measures", async () => {
    await openRows("moh.xlsx", "Staff", [
      ...staff,
      { Staff_ID: "S3", Facility_ID: "F9", Salary: 50 },
    ]);
    const added = await addRows("Facilities", facilitiesWithBeds);
    const id = added.source.tables[1].id;

    expect(await checkRelationship(onFacility(added))).toEqual({
      problem: null,
      unmatched: 1,
      parentUnique: true,
      childUnique: true,
      repeats: [],
    });
    const related = await relateTable(onFacility(added));
    expect(related.dataset.rowCount).toBe(3);
    const names = related.dataset.fields.map((f) => f.name);
    expect(names).toEqual([
      "Staff_ID",
      "Facility_ID",
      "Salary",
      "Region",
      "Beds",
      "Staff (Count)",
      "Facilities (Count)",
    ]);
    expect(related.dataset.fields.find((f) => f.name === "Beds")).toMatchObject({
      role: "measure",
      table: "Facilities",
    });

    const unrelated = await unrelateTable(id);
    expect(unrelated.dataset.fields.map((f) => f.name)).toEqual([
      "Staff_ID",
      "Facility_ID",
      "Salary",
      "Staff (Count)",
    ]);
  });

  it("relates a table with several rows per key, and names the repeats", async () => {
    await openRows("moh.xlsx", "Staff", staff);
    const added = await addRows("Facilities", [...facilitiesWithBeds, facilitiesWithBeds[0]]);

    const result = await checkRelationship(onFacility(added));
    expect(result.problem).toBeNull();
    expect(result.childUnique).toBe(false);
    expect(result.repeats).toEqual(["F1 (2 rows)"]);
    const related = await relateTable(onFacility(added));
    expect(related.source.relationships[0].childUnique).toBe(false);
  });

  it("refuses keys of different types", async () => {
    await openRows("moh.xlsx", "Staff", staff);
    const added = await addRows("Numbers", [{ Facility_ID: 1 }]);
    const result = await checkRelationship(onFacility(added));
    expect(result.problem).toMatch(/Facility_ID is text in Staff but number in Numbers/);
  });
});

describe("a tree of relationships", () => {
  const staffWithKeys = [
    { Staff_ID: "S1", Facility_ID: "F1", Code: "01", Salary: 100 },
    { Staff_ID: "S2", Facility_ID: "F2", Code: "1", Salary: 300 },
    { Staff_ID: "S3", Facility_ID: "F1", Code: "X", Salary: 50 },
  ];
  const facilities = [
    { Facility_ID: "F1", District: "D1" },
    { Facility_ID: "F2", District: "D2" },
  ];
  const districts = [
    { District: "D1", Region: "Western" },
    { District: "D2", Region: "Central" },
  ];
  // "X" keeps Code text: a column of only number-like text is read as numbers on load
  const codes = [
    { Code: "01", Label: "A" },
    { Code: "1", Label: "B" },
    { Code: "X", Label: "C" },
  ];

  async function openChain() {
    await openRows("moh.xlsx", "Staff", staffWithKeys);
    await addRows("Facilities", facilities);
    const opened = await addRows("Districts", districts);
    const [staffId, facilitiesId, districtsId] = opened.source.tables.map((t) => t.id);
    await relateTable({
      parentId: staffId,
      tableId: facilitiesId,
      keys: [{ parent: "Facility_ID", child: "Facility_ID" }],
    });
    const chained = await relateTable({
      parentId: facilitiesId,
      tableId: districtsId,
      keys: [{ parent: "District", child: "District" }],
    });
    return { chained, staffId, facilitiesId, districtsId };
  }

  it("joins a table to a related table, not only to the main one, and keeps the rows", async () => {
    const { chained } = await openChain();
    expect(chained.dataset.rowCount).toBe(3);
    expect(chained.dataset.fields.map((f) => f.name)).toEqual([
      "Staff_ID",
      "Facility_ID",
      "Code",
      "Salary",
      "District",
      "Region",
      "Staff (Count)",
      "Facilities (Count)",
      "Districts (Count)",
    ]);
    expect(chained.source.relationships[0].parentUnique).toBe(false);
  });

  const parentIdOf = (source: DataSource, id: string) => {
    const table = source.tables.find((t) => t.id === id);
    return table ? parentOf(source, table) : undefined;
  };

  it("unrelating a table keeps it and the tables below it in place; they leave the view until it's related again", async () => {
    const { staffId, facilitiesId, districtsId } = await openChain();
    const unrelated = await unrelateTable(facilitiesId);
    expect(unrelated.source.relationships.map((r) => r.tableId)).toEqual([districtsId]);
    expect(parentIdOf(unrelated.source, facilitiesId)).toBe(staffId);
    expect(parentIdOf(unrelated.source, districtsId)).toBe(facilitiesId);
    expect(unrelated.dataset.fields.map((f) => f.name)).not.toContain("Region");

    const related = await relateTable({
      parentId: staffId,
      tableId: facilitiesId,
      keys: [{ parent: "Facility_ID", child: "Facility_ID" }],
    });
    expect(related.dataset.fields.map((f) => f.name)).toContain("Region");
  });

  it("relates to a parent that isn't related yet; it waits out of the view", async () => {
    await openRows("moh.xlsx", "Staff", staffWithKeys);
    await addRows("Facilities", facilities);
    const opened = await addRows("Districts", districts);
    const [staffId, facilitiesId, districtsId] = opened.source.tables.map((t) => t.id);
    const waiting = await relateTable({
      parentId: facilitiesId,
      tableId: districtsId,
      keys: [{ parent: "District", child: "District" }],
    });
    expect(waiting.dataset.fields.map((f) => f.name)).not.toContain("Region");
    const joined = await relateTable({
      parentId: staffId,
      tableId: facilitiesId,
      keys: [{ parent: "Facility_ID", child: "Facility_ID" }],
    });
    expect(joined.dataset.fields.map((f) => f.name)).toContain("Region");
    expect(joined.dataset.rowCount).toBe(3);
  });

  it("refuses a parent that hangs below the table", async () => {
    const { facilitiesId, districtsId } = await openChain();
    const result = await checkRelationship({
      parentId: districtsId,
      tableId: facilitiesId,
      keys: [{ parent: "District", child: "District" }],
    });
    expect(result.problem).toMatch(/Districts hangs below Facilities/);
  });

  it("a dropped table hangs from its card unrelated; removing that card moves it up a level", async () => {
    await openRows("moh.xlsx", "Staff", staffWithKeys);
    await addRows("Facilities", facilities);
    const opened = await addRows("Districts", districts);
    const [staffId, facilitiesId, districtsId] = opened.source.tables.map((t) => t.id);
    const placed = await placeTable(districtsId, facilitiesId);
    expect(parentIdOf(placed.source, districtsId)).toBe(facilitiesId);
    expect(placed.source.relationships).toHaveLength(0);

    const removed = await removeTable(facilitiesId);
    expect(parentIdOf(removed.source, districtsId)).toBe(staffId);
  });

  it("refuses a new type for a key: '01' and '1' would both become 1 and repeat rows", async () => {
    await openRows("moh.xlsx", "Staff", staffWithKeys);
    const opened = await addRows("Codes", codes);
    const staffId = opened.source.tables[0].id;
    await relateTable({
      parentId: opened.source.tables[0].id,
      tableId: opened.source.tables[1].id,
      keys: [{ parent: "Code", child: "Code" }],
    });
    const code = { tableId: staffId, column: "Code" };
    await expect(changeField(code, { type: "number", role: "measure" })).rejects.toThrow(
      /Code relates Staff to Codes/,
    );
    const described = await db.connection.query(`DESCRIBE ${staffId}`);
    const column = described.toArray().find((row) => row.column_name === "Code");
    expect(column?.column_type).toBe("VARCHAR");
  });

  it("refuses a rename to a name its own table has, even a key charts don't show", async () => {
    const { districtsId } = await openChain();
    // Districts' own District column is its key, so charts don't list it
    const region = { tableId: districtsId, column: "Region" };
    await expect(renameColumn(region, "District")).rejects.toThrow(
      /Districts already has a column called "District"/,
    );
  });
});

describe("saving and restoring", () => {
  const people = [
    { Staff_ID: "S1", Hired: "2025-01-05", Active: true, Salary: 100.5 },
    { Staff_ID: "S2", Hired: "2024-07-30", Active: false, Salary: 300 },
  ];

  // Every table of the current source as Parquet, as autosave keeps them
  async function exportAll(source: DataSource) {
    const saved = new Map<string, Uint8Array>();
    for (const table of source.tables) saved.set(table.id, await exportTable(table.id));
    return saved;
  }

  async function columnTypes(tableId: string) {
    const described = await db.connection.query(`DESCRIBE ${tableId}`);
    const types: Record<string, string> = {};
    for (const row of described.toArray()) types[String(row.column_name)] = String(row.column_type);
    return types;
  }

  it("brings tables back with their renamed columns, types and rows", async () => {
    const opened = await openRows("people.json", "People", people);
    const peopleId = opened.source.tables[0].id;
    const renamed = await renameColumn({ tableId: peopleId, column: "Salary" }, "Pay");
    const typesBefore = await columnTypes(peopleId);
    const saved = await exportAll(renamed.source);

    // Another workbook opens in between, as a fresh tab or a new file would leave DuckDB
    await openRows("other.json", "Other", cadres);
    const restored = await restoreSource(renamed.source, saved);

    expect(restored.dataset.fields).toEqual(renamed.dataset.fields);
    expect(await columnTypes(peopleId)).toEqual(typesBefore);
    expect(typesBefore.Hired).toBe("DATE");
    expect(typesBefore.Active).toBe("BOOLEAN");
    const rows = await db.connection.query(`SELECT sum("Pay") AS total FROM ${peopleId}`);
    expect(Number(rows.toArray()[0].total)).toBe(400.5);
    // Only the restored tables are left: the other workbook's are gone, no temporary ones stay
    const ids = restored.source.tables.map((t) => `${t.id}:BASE TABLE`);
    expect(await tablesInDb()).toEqual(ids);
  });

  it("refuses a table that doesn't come back whole, and keeps the open data source", async () => {
    const opened = await openRows("people.json", "People", people);
    const saved = await exportAll(opened.source);
    const tables = opened.source.tables.map((t) => ({ ...t, rowCount: t.rowCount + 1 }));

    await expect(restoreSource({ ...opened.source, tables }, saved)).rejects.toThrow(
      /didn't come back whole/,
    );
    const ids = opened.source.tables.map((t) => `${t.id}:BASE TABLE`);
    expect(await tablesInDb()).toEqual(ids);
    const salary = { tableId: opened.source.tables[0].id, column: "Salary" };
    const after = await changeField(salary, { type: "number", role: "measure" });
    expect(after.source.tables).toHaveLength(1);
  });

  it("refuses a table id that isn't ours before it names a file", async () => {
    const opened = await openRows("people.json", "People", people);
    const table = { ...opened.source.tables[0], id: "t_1'; DROP TABLE x; --" };
    const saved = new Map([[table.id, new Uint8Array()]]);
    await expect(restoreSource({ ...opened.source, tables: [table] }, saved)).rejects.toThrow(
      /bad table id/,
    );
  });

  it("numbers a table added after a restore past the restored ones", async () => {
    const opened = await openRows("people.json", "People", people);
    const added = await addRows("Facilities", facilities);
    const saved = await exportAll(added.source);
    const highest = Math.max(...added.source.tables.map((t) => Number(t.id.slice(2))));

    await restoreSource(added.source, saved);
    const more = await addRows("Cadres", cadres);
    expect(more.source.tables.at(-1)?.id).toBe(`t_${highest + 1}`);
    expect(opened.source.tables[0].id).toBe(more.source.tables[0].id);
  });
});
