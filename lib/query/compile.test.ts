// The compiler against real DuckDB. Expected numbers come from the CSV files themselves
// (summed independently), never from the code under test.

import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, fieldOf } from "@/test/duckdb";
import type { Field } from "@/lib/types";
import type { DateGrain, Filter, Wildcard } from "@/lib/spec";
import { OTHER } from "@/lib/charts/palette";
import * as compile from "./compile";
import { oneTableModel, type Model } from "./model";
import { alignedOrder, shapePanes, shapeSeries, sortLabels } from "./shape";
import type { CellRow, ScatterRow } from "./types";

let db: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  db = await createTestDb();
});

const byLabel = (rows: CellRow[]) => Object.fromEntries(rows.map((r) => [r.label, r.value]));
const round = (n: number | null) => (n === null ? null : Math.round(n * 100) / 100);
// A scatter with Aggregate Measures off: one dot per row
const rowLevel = {
  xAgg: "sum" as const,
  yAgg: "sum" as const,
  keep: null,
  aggregate: false,
  detail: [],
};

describe("Superstore", () => {
  let fields: Field[];
  let model: Model;
  const f = (name: string) => fieldOf(fields, name);
  beforeAll(async () => {
    fields = await db.loadCsv("public/samples/superstore-gm.csv");
    model = oneTableModel(fields, "data");
  });

  it("sums a measure by a dimension", () => {
    const rows = db.run<CellRow>(
      compile.compileSeries({
        dimension: f("Segment"),
        measure: f("Sales"),
        agg: "sum",
        grain: "month",
        keep: null,
        filters: [],
        fields,
        model,
      }),
    );
    const sums = byLabel(rows);
    expect(round(sums["Consumer"])).toBe(5455449.56);
    expect(round(sums["Corporate"])).toBe(3098050.11);
    expect(round(sums["Home Office"])).toBe(1931995.18);
  });

  it("a mark total with a measure filter equals the marks that pass, added up", () => {
    const input = {
      dimension: f("Region"),
      measure: f("Sales"),
      agg: "sum" as const,
      grain: "month" as const,
      keep: null,
      filters: [
        { kind: "measure", field: "Sales", agg: "sum", min: 1500000, max: null },
      ] as Filter[],
      fields,
      model,
    };
    let drawn = 0;
    for (const row of db.run<CellRow>(compile.compileSeries(input))) drawn += row.value ?? 0;
    const total = db.run<{ value: number }>(
      compile.compileMarkTotal({ ...input, total: { field: f("Sales"), agg: "sum" } }),
    )[0].value;
    expect(drawn).toBeGreaterThan(0);
    expect(round(total)).toBe(round(drawn));
  });

  it("wildcards match regions case-insensitively; % and _ in a pattern match only themselves", () => {
    const regions = (wildcard: Wildcard) => {
      const filters: Filter[] = [
        { kind: "values", field: "Region", mode: "exclude", values: [], wildcard },
      ];
      const rows = db.run<CellRow>(
        compile.compileSeries({
          dimension: f("Region"),
          measure: f("Sales"),
          agg: "sum",
          grain: "month",
          keep: null,
          filters,
          fields,
          model,
        }),
      );
      return rows.map((r) => r.label).sort();
    };
    const river = ["Central River", "Lower River", "Upper River"];
    expect(regions({ match: "contains", pattern: "RIVER", exclude: false })).toEqual(river);
    expect(regions({ match: "starts", pattern: "west", exclude: false })).toEqual(["West Coast"]);
    expect(regions({ match: "ends", pattern: "bank", exclude: false })).toEqual(["North Bank"]);
    expect(regions({ match: "exact", pattern: "banjul", exclude: false })).toEqual(["Banjul"]);
    expect(regions({ match: "contains", pattern: "river", exclude: true })).toEqual([
      "Banjul",
      "Kanifing",
      "North Bank",
      "West Coast",
    ]);
    expect(regions({ match: "exact", pattern: "_anjul", exclude: false })).toEqual([]);
    expect(regions({ match: "contains", pattern: "%", exclude: false })).toEqual([]);
    // An empty pattern keeps everything
    expect(regions({ match: "contains", pattern: "", exclude: false })).toHaveLength(7);
  });

  it("a condition keeps the sub-categories with SUM(Profit) below 0", () => {
    // From the CSV: Machines (-17,267.16) and Tables (-68,425.76) lose money overall
    const filters: Filter[] = [
      {
        kind: "values",
        field: "Sub-Category",
        mode: "exclude",
        values: [],
        condition: { by: "Profit", agg: "sum", op: "<", value: 0 },
      },
    ];
    const rows = db.run<CellRow>(
      compile.compileSeries({
        dimension: f("Sub-Category"),
        measure: f("Profit"),
        agg: "sum",
        grain: "month",
        keep: null,
        filters,
        fields,
        model,
      }),
    );
    expect(rows.map((r) => r.label).sort()).toEqual(["Machines", "Tables"]);
    expect(round(byLabel(rows)["Tables"])).toBe(-68425.76);
  });

  it("counts and averages", () => {
    const counts = byLabel(
      db.run<CellRow>(
        compile.compileSeries({
          dimension: f("Segment"),
          measure: f("Sales"),
          agg: "count",
          grain: "month",
          keep: null,
          filters: [],
          fields,
          model,
        }),
      ),
    );
    expect(counts).toEqual({ Consumer: 536, Corporate: 274, "Home Office": 190 });
    const avgs = byLabel(
      db.run<CellRow>(
        compile.compileSeries({
          dimension: f("Segment"),
          measure: f("Sales"),
          agg: "avg",
          grain: "month",
          keep: null,
          filters: [],
          fields,
          model,
        }),
      ),
    );
    expect(avgs["Consumer"]).toBeCloseTo(5455449.56 / 536, 6);
  });

  it("buckets dates by year and month", () => {
    const years = byLabel(
      db.run<CellRow>(
        compile.compileSeries({
          dimension: f("Order Date"),
          measure: f("Sales"),
          agg: "sum",
          grain: "year",
          keep: null,
          filters: [],
          fields,
          model,
        }),
      ),
    );
    expect(Object.keys(years).sort()).toEqual(["2025", "2026"]);
    expect(round(years["2025"])).toBe(4628036.11);
    const months = db.run<CellRow>(
      compile.compileSeries({
        dimension: f("Order Date"),
        measure: f("Sales"),
        agg: "sum",
        grain: "month",
        keep: null,
        filters: [],
        fields,
        model,
      }),
    );
    expect(months).toHaveLength(24);
    expect(months.every((r) => /^\d{4}-\d{2}$/.test(r.label))).toBe(true);
  });

  it("date parts merge years; a quarter value is keyed by its first month", () => {
    // Expected from the CSV directly: Sales of every September, both years together
    const lines = readFileSync("public/samples/superstore-gm.csv", "utf8")
      .trim()
      .split("\n")
      .slice(1);
    let september = 0;
    for (const line of lines) {
      const cells = line.split(",");
      if (cells[1].slice(5, 7) === "09") september += Number(cells[6]);
    }
    const series = (grain: DateGrain) =>
      byLabel(
        db.run<CellRow>(
          compile.compileSeries({
            dimension: f("Order Date"),
            measure: f("Sales"),
            agg: "sum",
            grain,
            keep: null,
            filters: [],
            fields,
            model,
          }),
        ),
      );

    const monthParts = series("month-part");
    expect(Object.keys(monthParts).sort()).toEqual([
      "01",
      "02",
      "03",
      "04",
      "05",
      "06",
      "07",
      "08",
      "09",
      "10",
      "11",
      "12",
    ]);
    expect(round(monthParts["09"])).toBe(round(september));

    expect(Object.keys(series("quarter-part")).sort()).toEqual(["1", "2", "3", "4"]);
    expect(Object.keys(series("day-part"))).toHaveLength(31);
    const quarters = series("quarter");
    expect(Object.keys(quarters).sort()).toEqual([
      "2025-01",
      "2025-04",
      "2025-07",
      "2025-10",
      "2026-01",
      "2026-04",
      "2026-07",
      "2026-10",
    ]);
    const total = Object.values(quarters).reduce((sum: number, v) => sum + (v ?? 0), 0);
    expect(round(total)).toBe(10485494.85);

    // ISO weeks and weekdays; every row lands in one, so each level adds up to all Sales.
    // Expected from the CSV directly: Sales on Mondays.
    let mondays = 0;
    for (const line of lines) {
      const cells = line.split(",");
      if (new Date(`${cells[1]}T00:00:00Z`).getUTCDay() === 1) mondays += Number(cells[6]);
    }
    const weekdays = series("weekday-part");
    expect(Object.keys(weekdays).sort()).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
    expect(round(weekdays["1"])).toBe(round(mondays));
    const weekNumbers = Object.keys(series("week-part"));
    expect(weekNumbers.every((k) => /^\d\d$/.test(k) && Number(k) >= 1 && Number(k) <= 53)).toBe(
      true,
    );
    const weeks = series("week");
    for (const key of Object.keys(weeks)) {
      expect(new Date(`${key}T00:00:00Z`).getUTCDay()).toBe(1); // keyed by its Monday
    }
    const weekTotal = Object.values(weeks).reduce((sum: number, v) => sum + (v ?? 0), 0);
    expect(round(weekTotal)).toBe(10485494.85);
  });

  it("filters with AND across fields", () => {
    const filters = [
      {
        kind: "values" as const,
        field: "Region",
        mode: "include" as const,
        values: ["West Coast"],
      },
      { kind: "values" as const, field: "Segment", mode: "include" as const, values: ["Consumer"] },
    ];
    const [total] = db.run<{ value: number }>(
      compile.compileTotal({ measure: f("Sales"), agg: "sum", filters, fields, model }),
    );
    expect(round(total.value)).toBe(1325255.36);
  });

  it("a range of dates keeps both end days; an open end keeps everything past the other", () => {
    // Expected from the CSV directly: Sales dated 1 Mar 2025 to 30 Jun 2025, and from 1 Jul 2026
    const lines = readFileSync("public/samples/superstore-gm.csv", "utf8")
      .trim()
      .split("\n")
      .slice(1);
    let spring = 0;
    let lateSales = 0;
    for (const line of lines) {
      const cells = line.split(",");
      if (cells[1] >= "2025-03-01" && cells[1] <= "2025-06-30") spring += Number(cells[6]);
      if (cells[1] >= "2026-07-01") lateSales += Number(cells[6]);
    }
    const total = (filters: Filter[]) =>
      db.run<{ value: number }>(
        compile.compileTotal({ measure: f("Sales"), agg: "sum", filters, fields, model }),
      )[0].value;
    const range = (from: string | null, to: string | null): Filter[] => [
      { kind: "dates", field: "Order Date", from, to },
    ];
    expect(round(total(range("2025-03-01", "2025-06-30")))).toBe(round(spring));
    expect(round(total(range("2026-07-01", null)))).toBe(round(lateSales));
    expect(round(total(range(null, null)))).toBe(10485494.85);
  });

  it("Median, Count (distinct), Minimum and Maximum per mark match the CSV", () => {
    // Expected from the CSV directly: Banjul's Sales values
    const lines = readFileSync("public/samples/superstore-gm.csv", "utf8")
      .trim()
      .split("\n")
      .slice(1);
    const banjul = lines
      .map((l) => l.split(","))
      .filter((c) => c[2] === "Banjul")
      .map((c) => Number(c[6]));
    const sorted = [...banjul].sort((x, y) => x - y);
    const middle = Math.floor(sorted.length / 2);
    let median = sorted[middle];
    if (sorted.length % 2 === 0) median = (sorted[middle - 1] + sorted[middle]) / 2;
    const byRegion = (agg: "min" | "max" | "median" | "countd") =>
      byLabel(
        db.run<CellRow>(
          compile.compileSeries({
            dimension: f("Region"),
            measure: f("Sales"),
            agg,
            grain: "month",
            keep: null,
            filters: [],
            fields,
            model,
          }),
        ),
      );
    expect(round(byRegion("min")["Banjul"])).toBe(round(sorted[0]));
    expect(round(byRegion("max")["Banjul"])).toBe(round(sorted[sorted.length - 1]));
    expect(round(byRegion("median")["Banjul"])).toBe(round(median));
    expect(byRegion("countd")["Banjul"]).toBe(new Set(banjul).size);
  });

  it("Tooltip fields: a measure per mark, a dimension's one value or *, never more marks", () => {
    const tooltip = [
      { field: f("Profit"), agg: "sum" as const, grain: "month" as const },
      { field: f("Category"), agg: "sum" as const, grain: "month" as const },
      { field: f("Segment"), agg: "sum" as const, grain: "month" as const },
    ];
    const rows = db.run<CellRow>(
      compile.compileSeries({
        dimension: f("Sub-Category"),
        measure: f("Sales"),
        agg: "sum",
        grain: "month",
        keep: null,
        tooltip,
        filters: [],
        fields,
        model,
      }),
    );
    expect(rows).toHaveLength(11);
    const { tooltips } = shapeSeries(rows, {
      isDate: false,
      measureName: "Sales",
      seriesOrder: [],
      tooltip,
    });
    // From the CSV: Tables' profit; every sub-category sits in one category and sells to all segments
    const [profit, category, segment] = tooltips!["Tables\u001fSales"];
    expect(profit).toMatchObject({
      kind: "measure",
      name: "SUM(Profit)",
      field: "Profit",
      agg: "sum",
    });
    expect(round(profit.kind === "measure" ? profit.value : 0)).toBe(-68425.76);
    expect(category).toEqual({ kind: "text", name: "Category", text: "Furniture" });
    expect(segment).toEqual({ kind: "text", name: "Segment", text: "*" });
  });

  it("a measure on Color comes back per cell as its shade", () => {
    const rows = db.run<CellRow>(
      compile.compileSeries({
        dimension: f("Sub-Category"),
        measure: f("Sales"),
        agg: "sum",
        grain: "month",
        keep: null,
        shade: { field: f("Profit"), agg: "sum" },
        filters: [],
        fields,
        model,
      }),
    );
    const { shades } = shapeSeries(rows, { isDate: false, measureName: "Sales", seriesOrder: [] });
    // From the CSV: the two loss-making sub-categories, and total Profit
    expect(round(shades!["Tables"])).toBe(-68425.76);
    expect(round(shades!["Machines"])).toBe(-17267.16);
    const total = Object.values(shades!).reduce((sum, v) => sum + v, 0);
    expect(round(total)).toBe(773718.18);
  });

  it("sorted by total, labelled with the Label measure (view 7)", () => {
    const rows = db.run<CellRow>(
      compile.compileSeries({
        dimension: f("Region"),
        measure: f("Sales"),
        agg: "sum",
        grain: "month",
        keep: null,
        markLabel: { field: f("Sales"), agg: "sum" },
        filters: [],
        fields,
        model,
      }),
    );
    const opts = { isDate: false, measureName: "Sales", seriesOrder: [] };
    const desc = shapeSeries(rows, { ...opts, sort: "desc" });
    expect(desc.labels).toEqual([
      "Kanifing",
      "West Coast",
      "Banjul",
      "Central River",
      "Upper River",
      "Lower River",
      "North Bank",
    ]);
    expect(round(desc.markLabels!["Kanifing"])).toBe(2918291.85);
    const asc = shapeSeries(rows, { ...opts, sort: "asc" });
    expect(asc.labels[0]).toBe("North Bank");
    // No sort keeps the natural order
    expect(shapeSeries(rows, opts).labels[0]).toBe("Banjul");
  });

  it("Top N ranks after the other filters: top 6 in West Coast, not top 6 overall (view 9)", () => {
    const series = (filters: Filter[]) =>
      byLabel(
        db.run<CellRow>(
          compile.compileSeries({
            dimension: f("Sub-Category"),
            measure: f("Sales"),
            agg: "sum",
            grain: "month",
            keep: null,
            filters,
            fields,
            model,
          }),
        ),
      );
    const westCoast: Filter = {
      kind: "values",
      field: "Region",
      mode: "include",
      values: ["West Coast"],
    };
    const top = (n: number, direction: "top" | "bottom"): Filter => ({
      kind: "values",
      field: "Sub-Category",
      mode: "exclude",
      values: [],
      top: { direction, n, by: "Sales", agg: "sum" },
    });
    // From the CSV: within West Coast the 6th is Storage; overall it would be Bookcases
    const sixth = series([westCoast, top(6, "top")]);
    expect(Object.keys(sixth).sort()).toEqual([
      "Accessories",
      "Chairs",
      "Machines",
      "Phones",
      "Storage",
      "Tables",
    ]);
    expect(round(sixth["Phones"])).toBe(1089881.87);
    const five = series([westCoast, top(5, "top")]);
    let total = 0;
    for (const value of Object.values(five)) total += value ?? 0;
    expect(round(total)).toBe(2366812.3);
    expect(Object.keys(series([top(2, "bottom")]))).toHaveLength(2);
  });

  it("charts stacked per measure share every category, in the first chart's sorted order", () => {
    expect(alignedOrder([["2025-02", "2025-01"], ["2025-03"]], true, false)).toEqual([
      "2025-01",
      "2025-02",
      "2025-03",
    ]);
    expect(
      alignedOrder(
        [
          ["B", "A"],
          ["C", "A"],
        ],
        false,
        true,
      ),
    ).toEqual(["B", "A", "C"]);
  });

  it("exclude drops the listed values; excluding nothing keeps every row", () => {
    const run = (values: string[]) => {
      const filters = [
        { kind: "values" as const, field: "Region", mode: "exclude" as const, values },
      ];
      return db.run<{ value: number }>(
        compile.compileTotal({ measure: f("Sales"), agg: "sum", filters, fields, model }),
      )[0];
    };
    expect(round(run(["Banjul"]).value)).toBe(8856519.88);
    expect(round(run([]).value)).toBe(10485494.85);
  });

  it("a date filters by year; a measure filter tests each mark's aggregate (view 6)", () => {
    const years = db.run<{ label: string }>(
      compile.compileDistinct(model, f("Order Date"), "year"),
    );
    expect(years.map((r) => r.label).sort()).toEqual(["2025", "2026"]);

    const filters = [
      {
        kind: "values" as const,
        field: "Order Date",
        mode: "include" as const,
        values: ["2025"],
        grain: "year" as const,
      },
      { kind: "measure" as const, field: "Profit", agg: "sum" as const, min: null, max: 10000 },
    ];
    const rows = db.run<CellRow>(
      compile.compileSeries({
        dimension: f("Sub-Category"),
        measure: f("Sales"),
        agg: "sum",
        grain: "month",
        keep: null,
        filters,
        fields,
        model,
      }),
    );
    // From the CSV: 2025 sub-categories with SUM(Profit) at most 10,000, and their Sales
    expect(rows.map((r) => r.label).sort()).toEqual(["Bookcases", "Machines", "Storage", "Tables"]);
    const sales = rows.reduce((sum, r) => sum + (r.value ?? 0), 0);
    expect(round(sales)).toBe(2184130.21);
  });

  it("scatter dots aggregate by Color and Detail, sized by a measure (view 8)", () => {
    const rows = db.run<ScatterRow>(
      compile.compileScatter({
        x: f("Sales"),
        y: f("Profit"),
        xAgg: "sum",
        yAgg: "sum",
        color: f("Segment"),
        keep: null,
        aggregate: true,
        detail: [{ field: f("Sub-Category"), grain: "month" }],
        size: { field: f("Quantity"), agg: "sum" },
        filters: [],
        fields,
        model,
      }),
    );
    // From the CSV: 11 sub-categories x 3 segments all occur
    expect(rows).toHaveLength(33);
    expect(rows[0].total).toBe(33);
    const phones = rows.find((r) => r.d0 === "Phones" && r.series === "Consumer")!;
    expect(round(phones.x)).toBe(2068395.16);
    expect(round(phones.y)).toBe(263312.52);
    expect(phones.size).toBe(177);
  });

  it("an aggregated scatter with no dimension is one dot; a measure filter tests the dot", () => {
    const one = { ...rowLevel, aggregate: true, x: f("Sales"), y: f("Profit"), fields, model };
    const rows = db.run<ScatterRow>(compile.compileScatter({ ...one, filters: [] }));
    expect(rows).toHaveLength(1);
    expect(round(rows[0].x)).toBe(10485494.85);
    const tooHigh = [
      { kind: "measure" as const, field: "Sales", agg: "sum" as const, min: 1e12, max: null },
    ];
    expect(db.run<ScatterRow>(compile.compileScatter({ ...one, filters: tooHigh }))).toHaveLength(
      0,
    );
  });

  it("a measure filter on a scatter tests each row; on a card, the one total", () => {
    const filters = [
      { kind: "measure" as const, field: "Profit", agg: "sum" as const, min: 0, max: null },
    ];
    const points = db.run<{ y: number }>(
      compile.compileScatter({
        ...rowLevel,
        x: f("Sales"),
        y: f("Profit"),
        filters,
        fields,
        model,
      }),
    );
    expect(points.length).toBeGreaterThan(0);
    expect(points.every((p) => p.y >= 0)).toBe(true);
    const tooHigh = [
      { kind: "measure" as const, field: "Sales", agg: "sum" as const, min: 1e12, max: null },
    ];
    const card = db.run<{ value: number }>(
      compile.compileTotal({ measure: f("Sales"), agg: "sum", filters: tooHigh, fields, model }),
    );
    expect(card).toHaveLength(0);
  });

  it("an empty include list matches nothing; a card over nothing is 0", () => {
    const filters = [
      { kind: "values" as const, field: "Region", mode: "include" as const, values: [] },
    ];
    const [count] = db.run<{ n: number }>(compile.compileRowCount({ filters, fields, model }));
    expect(count.n).toBe(0);
    const [total] = db.run<{ value: number }>(
      compile.compileTotal({ measure: f("Sales"), agg: "sum", filters, fields, model }),
    );
    expect(total.value).toBe(0);
  });

  it("folds colors past 8 values into Other", () => {
    const distinct = db.run<{ label: string; total: number }>(
      compile.compileDistinct(model, f("Sub-Category")),
    );
    expect(distinct[0].total).toBe(11);
    const all = sortLabels(
      distinct.map((d) => d.label),
      false,
    );
    const keep = all.slice(0, 7);
    const rows = db.run<CellRow>(
      compile.compileSeries({
        dimension: f("Region"),
        measure: f("Sales"),
        agg: "sum",
        grain: "month",
        color: f("Sub-Category"),
        keep,
        filters: [],
        fields,
        model,
      }),
    );
    const names = new Set(rows.map((r) => r.series));
    expect(names.size).toBe(8);
    expect(names.has(OTHER)).toBe(true);
    // Folding regroups values; it never loses any
    const sum = rows.reduce((s, r) => s + (r.value ?? 0), 0);
    expect(round(sum)).toBe(10485494.85);
  });

  it("panes: names with their total, then cells for the chosen names only", () => {
    const names = db.run<{ name: string; total: number }>(
      compile.compilePaneNames({
        pane: f("Region"),
        paneGrain: "month",
        filters: [],
        fields,
        model,
      }),
    );
    expect(names[0].total).toBe(7);
    const cells = db.run<CellRow & { pane: string }>(
      compile.compilePanes({
        dimension: f("Segment"),
        measure: f("Sales"),
        agg: "sum",
        grain: "month",
        keep: null,
        pane: f("Region"),
        paneGrain: "month",
        names: ["Banjul", "Kanifing"],
        filters: [],
        fields,
        model,
      }),
    );
    expect(new Set(cells.map((c) => c.pane))).toEqual(new Set(["Banjul", "Kanifing"]));
    expect(cells).toHaveLength(6);
  });

  it("nested panes list only their own categories; small multiples share every category", () => {
    const names = ["Furniture", "Office Supplies", "Technology"];
    const cells = db.run<CellRow & { pane: string }>(
      compile.compilePanes({
        dimension: f("Sub-Category"),
        measure: f("Sales"),
        agg: "sum",
        grain: "month",
        keep: null,
        pane: f("Category"),
        paneGrain: "month",
        names,
        filters: [],
        fields,
        model,
      }),
    );
    const shape = { isDate: false, measureName: "Sales", seriesOrder: [] };

    const nested = shapePanes(cells, names, { ...shape, nested: true });
    expect(nested.map((p) => p.data.labels)).toEqual([
      ["Bookcases", "Chairs", "Furnishings", "Tables"],
      ["Art", "Binders", "Paper", "Storage"],
      ["Accessories", "Machines", "Phones"],
    ]);

    const shared = shapePanes(cells, names, { ...shape, nested: false });
    for (const p of shared) expect(p.data.labels).toHaveLength(11);
  });

  it("scatter: plain numbers (never BigInt), capped, with the full count", () => {
    const rows = db.run<{ x: number; y: number; total: number }>(
      compile.compileScatter({
        ...rowLevel,
        x: f("Quantity"),
        y: f("Sales"),
        filters: [],
        fields,
        model,
      }),
    );
    expect(rows).toHaveLength(1000);
    expect(rows[0].total).toBe(1000);
    expect(typeof rows[0].x).toBe("number");
    expect(compile.MAX_POINTS).toBe(5000);
  });

  it("preview pages with LIMIT and OFFSET", () => {
    const page = db.run<Record<string, unknown>>(
      compile.compileRows("data", fields, { limit: 100, offset: 100 }),
    );
    expect(page).toHaveLength(100);
    expect(page[0]["Order ID"]).toBe("GM-2025-0101");
    expect(page[0]["Order Date"]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("labels, missing values and awkward input (probe.csv)", () => {
  let fields: Field[];
  let model: Model;
  const f = (name: string) => fieldOf(fields, name);
  beforeAll(async () => {
    fields = await db.loadCsv("test/fixtures/probe.csv");
    model = oneTableModel(fields, "data");
  });

  it("number labels print the way JS does", () => {
    const labels = db
      .run<{ label: string }>(compile.compileDistinct(model, f("Ratio")))
      .map((r) => r.label);
    expect(sortLabels(labels, false)).toEqual([
      "-3.25",
      "0.1",
      "0.30000000000000004",
      "1",
      "1e-7",
      "2",
      "100",
    ]);
  });

  it("a missing dimension value is (empty); a missing date is left out", () => {
    const items = db
      .run<{ label: string }>(compile.compileDistinct(model, f("Item")))
      .map((r) => r.label);
    expect(items).toContain("(empty)");
    const months = db.run<CellRow>(
      compile.compileSeries({
        dimension: f("When"),
        measure: f("Score"),
        agg: "count",
        grain: "month",
        keep: null,
        filters: [],
        fields,
        model,
      }),
    );
    expect(months.map((r) => r.label)).not.toContain(null);
  });

  it("missing measure values are skipped by COUNT and AVG, not counted as 0", () => {
    // Item 1's only row has no Score
    const count = byLabel(
      db.run<CellRow>(
        compile.compileSeries({
          dimension: f("Item"),
          measure: f("Score"),
          agg: "count",
          grain: "month",
          keep: null,
          filters: [],
          fields,
          model,
        }),
      ),
    );
    expect(count["Item 1"]).toBe(0);
    // Group B: scores 2.5 and 5 (no missing) -> 3.75; Group A: 1, 4, -7 -> -0.67
    const avg = byLabel(
      db.run<CellRow>(
        compile.compileSeries({
          dimension: f("Group"),
          measure: f("Score"),
          agg: "avg",
          grain: "month",
          keep: null,
          filters: [],
          fields,
          model,
        }),
      ),
    );
    expect(avg["B"]).toBe(3.75);
    expect(round(avg["A"])).toBe(-0.67);
  });

  it("filter values with quotes and commas match exactly", () => {
    const filters = [
      { kind: "values" as const, field: "Item", mode: "include" as const, values: ["It's"] },
      {
        kind: "values" as const,
        field: "Group",
        mode: "include" as const,
        values: ["Comma, inside"],
      },
    ];
    const [count] = db.run<{ n: number }>(compile.compileRowCount({ filters, fields, model }));
    expect(count.n).toBe(1);
  });

  it("labels sort naturally: Item 2 before Item 10", () => {
    const rows = db.run<CellRow>(
      compile.compileSeries({
        dimension: f("Item"),
        measure: f("Score"),
        agg: "sum",
        grain: "month",
        keep: null,
        filters: [],
        fields,
        model,
      }),
    );
    const grouped = shapeSeries(rows, { isDate: false, measureName: "Score", seriesOrder: [] });
    expect(grouped.labels).toEqual(["(empty)", "It's", "Item 1", "Item 2", "Item 10"]);
    // Item 1 has a mark even though its only value is missing
    expect(grouped.series[0].values["Item 1"]).toBe(0);
  });
});

describe("a header written to break SQL (inject.csv)", () => {
  it("is quoted everywhere it's used", async () => {
    const fields = await db.loadCsv("test/fixtures/inject.csv");
    const model = oneTableModel(fields, "data");
    const nasty = fieldOf(fields, 'x"; DROP TABLE data; --');
    const rows = db.run<CellRow>(
      compile.compileSeries({
        dimension: nasty,
        measure: fieldOf(fields, "v"),
        agg: "sum",
        grain: "month",
        keep: null,
        filters: [
          {
            kind: "values" as const,
            field: nasty.name,
            mode: "include" as const,
            values: ["it's"],
          },
        ],
        fields,
        model,
      }),
    );
    expect(rows).toEqual([
      { label: "it's", series: null, value: 1, shade: null, mark_label: null },
    ]);
    // The table is still there
    const [count] = db.run<{ n: number }>(compile.compileRowCount({ filters: [], fields, model }));
    expect(count.n).toBe(1);
  });
});
