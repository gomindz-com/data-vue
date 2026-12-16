import { describe, expect, it } from "vitest";
import { formatDate, formatNumber } from "./fieldFormat";
import type { NumberFormat } from "../types";

const dalasi: NumberFormat = {
  kind: "number",
  decimals: 0,
  units: "K",
  prefix: "D ",
  suffix: "",
  negative: "parens",
};

describe("formatNumber", () => {
  it("scales to units and adds the currency", () => {
    expect(formatNumber(1_234_567, dalasi)).toBe("D 1,235K");
  });
  it("puts losses in parentheses or behind a minus", () => {
    expect(formatNumber(-2_500, dalasi)).toBe("(D 3K)");
    expect(formatNumber(-2_500, { ...dalasi, negative: "minus" })).toBe("-D 3K");
  });
  it("never shows a sign on a value that rounds to zero", () => {
    expect(formatNumber(-0.4, { ...dalasi, units: "none" })).toBe("D 0");
  });
  it("keeps the chosen decimals", () => {
    expect(formatNumber(3.1, { ...dalasi, units: "none", prefix: "", decimals: 2 })).toBe("3.10");
  });
  it("shows a share as a percentage", () => {
    expect(formatNumber(0.256, { kind: "percent", decimals: 1 })).toBe("25.6%");
  });
});

describe("formatDate", () => {
  it("follows each pattern without shifting the day", () => {
    expect(formatDate("2025-03-01", { kind: "date", pattern: "dd/MM/yyyy" })).toBe("01/03/2025");
    expect(formatDate("2025-03-01", { kind: "date", pattern: "MM/dd/yyyy" })).toBe("03/01/2025");
    expect(formatDate("2025-03-01", { kind: "date", pattern: "d MMM yyyy" })).toBe("1 Mar 2025");
    expect(formatDate("2025-03-01", { kind: "date", pattern: "MMM yyyy" })).toBe("Mar 2025");
  });
});
