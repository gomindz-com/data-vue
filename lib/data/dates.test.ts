import { describe, expect, it } from "vitest";
import { formatBucket } from "./dates";

describe("formatBucket", () => {
  it("names date values with their year", () => {
    expect(formatBucket("2026", "year")).toBe("2026");
    expect(formatBucket("2026-04", "quarter")).toBe("Q2 2026");
    expect(formatBucket("2026-09", "month")).toBe("Sep 2026");
    expect(formatBucket("2026-09-05", "day")).toBe("5 Sep 2026");
    expect(formatBucket("2026-01-05", "week")).toBe("Week of 5 Jan 2026");
  });

  it("names date parts without one", () => {
    expect(formatBucket("3", "quarter-part")).toBe("Q3");
    expect(formatBucket("09", "month-part")).toBe("September");
    expect(formatBucket("05", "day-part")).toBe("5");
    expect(formatBucket("07", "week-part")).toBe("Week 7");
    expect(formatBucket("1", "weekday-part")).toBe("Monday");
    expect(formatBucket("7", "weekday-part")).toBe("Sunday");
  });
});
