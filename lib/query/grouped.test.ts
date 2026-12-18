// The grouped query builder against real DuckDB. Expected numbers are worked out by hand from the
// fixture rows in test/moh.ts, never from the code under test.

import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, fieldOf } from "@/test/duckdb";
import { createMohDb } from "@/test/moh";
import type { Filter } from "../spec";
import type { Field } from "../types";
import * as compile from "./compile";
import { groupedQuery, type Group } from "./grouped";
import { oneTableModel, relationFor, type Model } from "./model";
import { groupExpr, labelExpr } from "./sql";
import type { CellRow } from "./types";

type Row = Record<string, string | number | null>;

let db: Awaited<ReturnType<typeof createMohDb>>["db"];
let model: Model;
let fields: Field[];
let field: (name: string) => Field;
beforeAll(async () => {
  ({ db, model, fields, field } = await createMohDb());
});

// A group on one field, as the charts group it (dates by bucket, the rest by label)
const groupOn = (name: string, alias = "label"): Group => {
  const f = field(name);
  return {
    alias,
    expr: { sql: groupExpr(f, "month"), params: [] },
    fields: [f],
    notNull: f.type === "date",
  };
};
const keyed = (rows: Row[], key: string) => Object.fromEntries(rows.map((r) => [r[key], r]));
const movements: Filter = {
  kind: "values",
  field: "Movement_Type",
  mode: "include",
  values: ["Transfer In", "Transfer Out", "Exit"],
};

describe("groupedQuery", () => {
  it("counts a staff row once per month, even with two movements in that month", () => {
    const query = groupedQuery(model, {
      groups: [groupOn("Movement_Date")],
      measures: [{ alias: "value", field: field("Monthly_Salary"), agg: "sum" }],
      filters: [],
      fields,
    });
    const rows = keyed(db.run<Row>(query), "label");
    // PS0001 moved twice in January; PS0004's two Staff rows both exited in March
    expect(rows["2026-01"].value).toBe(12000);
    expect(rows["2026-02"].value).toBe(14000);
    expect(rows["2026-03"].value).toBe(25000);
    expect(Object.keys(rows)).toHaveLength(3);

    // The same grouping over a plain join counts PS0001 twice in January
    const naive = db.run<Row>({
      sql: `SELECT CAST(SUM(s."Monthly_Salary") AS DOUBLE) AS v FROM t_1 s JOIN t_4 m USING ("Staff_ID")
            WHERE strftime(m."Movement_Date", '%Y-%m') = '2026-01'`,
      params: [],
    });
    expect(naive[0].v).toBe(24000);
  });

  it("AVG and COUNT see each staff row once when a filter joins Movements", () => {
    const query = groupedQuery(model, {
      groups: [groupOn("Cadre_Group")],
      measures: [
        { alias: "avg", field: field("Monthly_Salary"), agg: "avg" },
        { alias: "count", field: field("Monthly_Salary"), agg: "count" },
        { alias: "median", field: field("Monthly_Salary"), agg: "median" },
      ],
      filters: [movements],
      fields,
    });
    const nursing = keyed(db.run<Row>(query), "label")["Nursing"];
    // Staff rows with a movement: 12000 (twice joined), 14000, 12500, 12500
    expect(nursing.avg).toBe(12750);
    expect(nursing.count).toBe(4);
    expect(nursing.median).toBe(12500);
  });

  it("measures from two tables, each totalled over its own rows", () => {
    const query = groupedQuery(model, {
      groups: [groupOn("Region")],
      measures: [
        { alias: "salary", field: field("Monthly_Salary"), agg: "sum" },
        { alias: "moves", field: field("Days"), agg: "count" },
      ],
      filters: [],
      fields,
    });
    const rows = keyed(db.run<Row>(query), "label");
    expect(rows["North"]).toMatchObject({ salary: 42000, moves: 2 });
    // PM04 belongs to PS0004, which has two Staff rows: still one movement
    expect(rows["South"]).toMatchObject({ salary: 39000, moves: 2 });
  });

  it("a measure filter on another table's measure drops marks", () => {
    const query = groupedQuery(model, {
      groups: [groupOn("Cadre_Group")],
      measures: [{ alias: "value", field: field("Monthly_Salary"), agg: "sum" }],
      filters: [{ kind: "measure", field: "Days", agg: "count", min: 2, max: null }],
      fields,
    });
    // Medical (PS0002) has no movements, so its count isn't at least 2
    expect(db.run<Row>(query)).toEqual([{ label: "Nursing", value: 51000 }]);
  });

  it("the first measure decides which marks exist", () => {
    const query = groupedQuery(model, {
      groups: [groupOn("Cadre_Group")],
      measures: [
        { alias: "moves", field: field("Days"), agg: "count" },
        { alias: "salary", field: field("Monthly_Salary"), agg: "sum" },
      ],
      filters: [],
      fields,
    });
    // Medical has salary but no movements: no mark
    expect(db.run<Row>(query)).toEqual([{ label: "Nursing", moves: 4, salary: 51000 }]);
  });

  it("no groups gives one row of totals, across tables", () => {
    const query = groupedQuery(model, {
      groups: [],
      measures: [
        { alias: "salary", field: field("Monthly_Salary"), agg: "sum" },
        { alias: "moves", field: field("Days"), agg: "count" },
      ],
      filters: [],
      fields,
    });
    expect(db.run<Row>(query)).toEqual([{ salary: 81000, moves: 4 }]);
  });

  it("keeps parameters in SQL order across parts: a Color fold and a filter in each", () => {
    const region = field("Region");
    const label = labelExpr(region);
    const fold: Group = {
      alias: "series",
      expr: {
        sql: `CASE WHEN ${label} IN (?) THEN ${label} ELSE ? END`,
        params: ["North", "Other"],
      },
      fields: [region],
    };
    const query = groupedQuery(model, {
      groups: [fold],
      measures: [
        { alias: "salary", field: field("Monthly_Salary"), agg: "sum" },
        { alias: "moves", field: field("Days"), agg: "count" },
      ],
      filters: [{ kind: "values", field: "Movement_Type", mode: "exclude", values: ["Exit"] }],
      fields,
    });
    const rows = keyed(db.run<Row>(query), "series");
    // PS0004 only exited, so its rows go; PS0002 has no movement and stays
    expect(rows["North"]).toMatchObject({ salary: 42000, moves: 2 });
    expect(rows["Other"]).toMatchObject({ salary: 14000, moves: 1 });
  });
});

describe("one table", () => {
  it("gives the same rows as today's series query", async () => {
    const single = await createTestDb();
    const superstore = await single.loadCsv("public/samples/superstore-gm.csv");
    const f = (name: string) => fieldOf(superstore, name);
    const today = single.run<CellRow>(
      compile.compileSeries({
        dimension: f("Region"),
        measure: f("Sales"),
        agg: "sum",
        grain: "month",
        keep: null,
        filters: [],
        fields: superstore,
        model: oneTableModel(superstore, "data"),
      }),
    );
    const grouped = single.run<Row>(
      groupedQuery(oneTableModel(superstore, "data"), {
        groups: [
          {
            alias: "label",
            expr: { sql: groupExpr(f("Region"), "month"), params: [] },
            fields: [f("Region")],
          },
        ],
        measures: [{ alias: "value", field: f("Sales"), agg: "sum" }],
        filters: [],
        fields: superstore,
      }),
    );
    const byLabel = (rows: { label: unknown; value: unknown }[]) =>
      Object.fromEntries(rows.map((r) => [String(r.label), r.value]));
    expect(byLabel(grouped as { label: unknown; value: unknown }[])).toEqual(byLabel(today));
  });
});

describe("filters across tables", () => {
  // Measure totals by one dimension, as { label: value }
  const totals = (
    groupName: string,
    filters: Filter[],
    measureName = "Monthly_Salary",
    agg: "sum" | "count" = "sum",
  ) => {
    const query = groupedQuery(model, {
      groups: [groupOn(groupName)],
      measures: [{ alias: "value", field: field(measureName), agg }],
      filters,
      fields,
    });
    return { query, values: Object.fromEntries(db.run<Row>(query).map((r) => [r.label, r.value])) };
  };
  const types = (mode: "include" | "exclude", values: string[]): Filter => ({
    kind: "values",
    field: "Movement_Type",
    mode,
    values,
  });

  it("a Movements filter keeps the staff with such a movement, once each", () => {
    // PS0001 has both transfers but counts once; PS0002 has none, PS0004 only an Exit
    const transfers = totals("Region", [types("include", ["Transfer In", "Transfer Out"])]);
    expect(transfers.values).toEqual({ North: 12000, South: 14000 });
    // PS0004's two Staff rows both reach PM04
    expect(totals("Region", [types("include", ["Exit"])]).values).toEqual({ South: 25000 });
  });

  it("a filter on a table not on the shelves joins that table and no other", () => {
    const { query } = totals("Region", [types("include", ["Exit"])]);
    expect(query.sql).toContain('"t_4"');
    expect(query.sql).not.toContain('"t_2"');
    expect(query.sql).not.toContain('"t_3"');
  });

  it("an exclude filter on a Movements field keeps staff with no movements", () => {
    // PS0002 has no movement (an empty type is not excluded); PS0004's only movement is the Exit
    expect(totals("Region", [types("exclude", ["Exit"])]).values).toEqual({
      North: 42000,
      South: 14000,
    });
  });

  it("a date range on a Movements date", () => {
    const january: Filter = {
      kind: "dates",
      field: "Movement_Date",
      from: "2026-01-01",
      to: "2026-01-31",
    };
    // PS0001 moved twice in January: one salary
    expect(totals("Region", [january]).values).toEqual({ North: 12000 });
  });

  const topFacility = (by: string, agg: "sum" | "count", others: Filter[] = []): Filter[] => [
    ...others,
    {
      kind: "values",
      field: "Facility_Name",
      mode: "include",
      values: ["Demo Hospital", "Demo Centre"],
      top: { direction: "top", n: 1, by, agg },
    },
  ];

  it("Top N on Facilities ranked by a Staff measure, inside the other filters", () => {
    // Hospital 12000 + 30000 = 42000; Centre 14000 + 12500 + 12500 = 39000
    expect(totals("Facility_Name", topFacility("Monthly_Salary", "sum")).values).toEqual({
      "Demo Hospital": 42000,
    });
    // Transfer In only: Hospital has PS0001 (12000), Centre PS0003 (14000)
    const transfersIn = topFacility("Monthly_Salary", "sum", [types("include", ["Transfer In"])]);
    expect(totals("Facility_Name", transfersIn).values).toEqual({ "Demo Centre": 14000 });
  });

  it("Top N by a Movements measure counts each movement once; ties go by label", () => {
    // Movements per facility: Hospital PM01, PM02; Centre PM03, PM04 (PM04 once, though
    // PS0004 has two Staff rows). A 2-2 tie keeps the first label, Demo Centre.
    const result = totals("Facility_Name", topFacility("Days", "count"), "Days", "count");
    expect(result.values).toEqual({ "Demo Centre": 2 });
  });
});

describe("totals when marks share rows", () => {
  it("Salary by Movement_Type: the marks overlap, the data total doesn't", () => {
    const salary = field("Monthly_Salary");
    const byType = totals();
    // PS0001 sits in both Transfer In and Transfer Out; PS0002 has no movement (empty type)
    let marksSum = 0;
    for (const value of Object.values(byType)) marksSum += Number(value);
    expect(marksSum).toBe(93000);

    const total = db.run<Row>(
      compile.compileTotal({ filters: [], fields, model, measure: salary, agg: "sum" }),
    );
    // Every Staff row once: 12000 + 30000 + 14000 + 12500 + 12500
    expect(total[0].value).toBe(81000);
    expect(relationFor(model, { base: "t_1", fields: [field("Movement_Type")] }).repeats).toBe(
      true,
    );
    // A lookup to one row per staff member never splits a mark
    const facilities = relationFor(model, { base: "t_1", fields: [field("Facility_Name")] });
    expect(facilities.repeats).toBe(false);

    function totals() {
      const query = groupedQuery(model, {
        groups: [groupOn("Movement_Type")],
        measures: [{ alias: "value", field: salary, agg: "sum" }],
        filters: [],
        fields,
      });
      return Object.fromEntries(db.run<Row>(query).map((r) => [r.label, r.value]));
    }
  });
});

describe("Count measures", () => {
  it("Movements (Count) by Region (Facilities), against a hand count", () => {
    const query = groupedQuery(model, {
      groups: [groupOn("Region (Facilities)")],
      measures: [{ alias: "value", field: field("Movements (Count)"), agg: "sum" }],
      filters: [],
      fields,
    });
    const rows = Object.fromEntries(db.run<Row>(query).map((r) => [r.label, r.value]));
    // Western (PF001): PM01, PM02. Central (PF002): PM03, and PM04 once though PS0004 has two
    // Staff rows
    expect(rows).toEqual({ Western: 2, Central: 2 });
  });

  it("Staff (Count) counts every Staff row, with or without a related table on the shelves", () => {
    const count = (filters: Filter[]) =>
      db.run<Row>(
        compile.compileTotal({
          filters,
          fields,
          model,
          measure: field("Staff (Count)"),
          agg: "sum",
        }),
      )[0].value;
    expect(count([])).toBe(5);
    // Staff with a transfer: PS0001 (two transfers, one row) and PS0003
    const transfers: Filter = {
      kind: "values",
      field: "Movement_Type",
      mode: "include",
      values: ["Transfer In", "Transfer Out"],
    };
    expect(count([transfers])).toBe(2);
  });
});

describe("mark totals under a measure filter", () => {
  it("Salary by Movement_Type with COUNT(Days) >= 1: each staff row once", () => {
    const query = compile.compileMarkTotal({
      dimension: field("Movement_Type"),
      measure: field("Monthly_Salary"),
      agg: "sum",
      grain: "month",
      keep: null,
      filters: [{ kind: "measure", field: "Days", agg: "count", min: 1, max: null }],
      fields,
      model,
      total: { field: field("Monthly_Salary"), agg: "sum" },
    });
    // Transfer In, Transfer Out and Exit pass; the no-movement mark has no Days. Their staff:
    // PS0001 12000 (in two marks, once), PS0003 14000, PS0004's two rows 12500 each.
    // The marks themselves add up to 63,000.
    expect(db.run<Row>(query)[0].value).toBe(51000);
  });
});

describe("a condition by another table's measure", () => {
  it("keeps cadre groups with at least 3 movements, counting each movement once", () => {
    // Movements per Cadre_Group: Nursing PM01, PM02 (PS0001), PM03 (PS0003), PM04 (PS0004,
    // two Staff rows but one movement) = 4; Medical none
    const atLeast = (value: number): Filter[] => [
      {
        kind: "values",
        field: "Cadre_Group",
        mode: "exclude",
        values: [],
        condition: { by: "Days", agg: "count", op: ">=", value },
      },
    ];
    const salaryBy = (filters: Filter[]) => {
      const query = groupedQuery(model, {
        groups: [groupOn("Cadre_Group")],
        measures: [{ alias: "value", field: field("Monthly_Salary"), agg: "sum" }],
        filters,
        fields,
      });
      return Object.fromEntries(db.run<Row>(query).map((r) => [r.label, r.value]));
    };
    expect(salaryBy(atLeast(4))).toEqual({ Nursing: 51000 });
    // Counted twice, PM04 would make 5
    expect(salaryBy(atLeast(5))).toEqual({});
  });
});
