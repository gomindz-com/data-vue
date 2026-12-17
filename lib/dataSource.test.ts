// The fields charts see across a data source's tables, and how they follow changes

import { describe, expect, it } from "vitest";
import {
  type DataSource,
  type SourceTable,
  viewChanges,
  viewFields,
  viewNameOf,
} from "./dataSource";
import type { Field } from "./types";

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

const names = (source: DataSource) => viewFields(source).map((f) => f.name);

describe("one table", () => {
  it("is the table's fields, unchanged, then its Count", () => {
    const source: DataSource = { name: "Staff", tables: [staff], relationships: [] };
    expect(viewFields(source)).toEqual([
      ...staff.fields,
      { name: "Staff (Count)", type: "number", role: "measure", isCount: true },
    ]);
  });
});

describe("a star of lookups", () => {
  it("adds lookup fields without their keys, renames clashes, and ends with one Count per table", () => {
    expect(names(star)).toEqual([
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
  });

  it("keeps every key of a composite key out, so there's no clash to rename", () => {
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
    expect(names(source)).not.toContain("Region (Facilities)");
  });

  it("says which table each field came from, and names a table's column as charts know it", () => {
    const fields = viewFields(star);
    expect(fields.find((f) => f.name === "Beds")?.table).toBe("Facilities");
    expect(fields.find((f) => f.name === "Salary")?.table).toBe("Staff");
    expect(fields.find((f) => f.name === "Facilities (Count)")).toMatchObject({
      table: "Facilities",
      isCount: true,
    });
    expect(viewNameOf(star, { tableId: "t_2", column: "Region" })).toBe("Region (Facilities)");
    // A child's key isn't a field of its own: the parent already has it
    expect(viewNameOf(star, { tableId: "t_2", column: "Facility_ID" })).toBeNull();
  });

  it("leaves unrelated tables out", () => {
    const source: DataSource = { ...star, relationships: [star.relationships[0]] };
    expect(names(source)).not.toContain("Cadre_Group");
    expect(names(source)).not.toContain("Cadres (Count)");
    expect(viewNameOf(source, { tableId: "t_3", column: "Cadre_Group" })).toBeNull();
  });

  it("gives a Count a free name when a real column already has it", () => {
    const clashing: SourceTable = {
      ...cadres,
      fields: [...cadres.fields, number("Staff (Count)")],
    };
    const source: DataSource = { ...star, tables: [staff, facilities, clashing] };
    expect(names(source)).toContain("Staff (Count)");
    expect(names(source)).toContain("Staff (Count) 2");
    expect(viewNameOf(source, { tableId: "t_3", column: "Staff (Count)" })).toBe("Staff (Count)");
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
