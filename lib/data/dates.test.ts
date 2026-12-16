import { describe, expect, it } from "vitest";
import { formatBucket } from "./dates";

describe("formatBucket", () => {
  it("names date values with their year", () => {
    expect(formatBucket("2026", "year")).toBe("2026");
    expect(formatBucket("2026-04", "quarter")).toBe("Q2 2026");
    expect(formatBucket("2026-09", "month")).toBe("Sep 2026");
    expect(formatBucket("2026-09-05", "day")).toBe("5 Sep 2026");
  });

  it("names date parts without one", () => {
    expect(formatBucket("3", "quarter-part")).toBe("Q3");
    expect(formatBucket("09", "month-part")).toBe("September");
    expect(formatBucket("05", "day-part")).toBe("5");
  });
});
