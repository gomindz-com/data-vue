import { describe, expect, it } from "vitest";
import type { FieldFormat } from "../types";
import { AUTO_VALUE, chartFormats, tooltipText } from "./fieldFormats";
import { formatBucket } from "../data/dates";

const dalasi: FieldFormat = {
  kind: "number",
  decimals: 2,
  units: "none",
  prefix: "D",
  suffix: "",
  negative: "minus",
};
const formats = chartFormats({
  Sales: dalasi,
  Discount: { kind: "percent", decimals: 0 },
  "Order Date": { kind: "date", pattern: "dd/MM/yyyy" },
});

describe("chartFormats", () => {
  it("a field without a format prints exactly as before", () => {
    expect(formats.measure("Profit", "sum")).toBe(AUTO_VALUE);
    expect(formats.bucket("Ship Date", "2026-01-05", "day")).toBe(
      formatBucket("2026-01-05", "day"),
    );
  });

  it("a measure's format applies to its amounts, not to its counts", () => {
    for (const agg of ["sum", "avg", "median", "min", "max"] as const) {
      expect(formats.measure("Sales", agg).full(1234.5)).toBe("D1,234.50");
    }
    expect(formats.measure("Sales", "count")).toBe(AUTO_VALUE);
    expect(formats.measure("Sales", "countd")).toBe(AUTO_VALUE);
    expect(formats.measure("Sales", null).full(-3)).toBe("-D3.00");
    expect(formats.measure("Discount", "avg").ticks([0, 0.5])(0.25)).toBe("25%");
  });

  it("a date format applies to day values only", () => {
    expect(formats.bucket("Order Date", "2026-01-05", "day")).toBe("05/01/2026");
    expect(formats.bucket("Order Date", "2026-01", "month")).toBe(formatBucket("2026-01", "month"));
    expect(formats.bucket("Order Date", "3", "weekday-part")).toBe(
      formatBucket("3", "weekday-part"),
    );
  });

  it("prints Tooltip shelf values in their field's format", () => {
    const measure = {
      kind: "measure",
      name: "SUM(Sales)",
      field: "Sales",
      agg: "sum",
      value: 5,
    } as const;
    expect(tooltipText(measure, formats)).toBe("D5.00");
    const day = {
      kind: "date",
      name: "DAY(Order Date)",
      field: "Order Date",
      grain: "day",
      label: "2026-01-05",
    } as const;
    expect(tooltipText(day, formats)).toBe("05/01/2026");
    expect(tooltipText({ kind: "text", name: "Segment", text: "*" }, formats)).toBe("*");
  });
});
