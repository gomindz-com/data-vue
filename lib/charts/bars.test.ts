import { describe, expect, it } from "vitest";
import type { Grouped } from "@/lib/query/types";
import { AUTO_VALUE } from "./fieldFormats";
import { barTicks, stackBar, valueLabelRoom } from "./bars";

const data: Grouped = {
  labels: ["A", "B"],
  series: [
    { name: "x", values: { A: 5, B: -2 } },
    { name: "y", values: { A: -3, B: -4 } },
    { name: "z", values: { A: 2 } },
  ],
};

describe("stackBar", () => {
  it("stacks positives up and negatives down; the last piece on each side is outer", () => {
    const { segments, pos, neg } = stackBar(data, "A");
    expect(segments).toEqual([
      { series: "x", from: 0, to: 5, outer: false },
      { series: "y", from: 0, to: -3, outer: true },
      { series: "z", from: 5, to: 7, outer: true },
    ]);
    expect(pos).toBe(7);
    expect(neg).toBe(-3);
  });

  it("skips series with no value", () => {
    expect(stackBar(data, "B").segments.map((s) => s.series)).toEqual(["x", "y"]);
  });
});

describe("barTicks", () => {
  it("covers the tallest stack on each side of 0", () => {
    const ticks = barTicks(data);
    expect(ticks[0]).toBeLessThanOrEqual(-6);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(7);
  });

  it("uses a shared pane domain when given", () => {
    const ticks = barTicks(data, [0, 100]);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(100);
  });
});

describe("valueLabelRoom", () => {
  it("is 0 without labels and fits the widest printed value otherwise", () => {
    expect(valueLabelRoom([], AUTO_VALUE)).toBe(0);
    // 5,742.86 prints in full and is wider than 76.2K
    expect(valueLabelRoom([76200, 5742.86], AUTO_VALUE)).toBeGreaterThan(
      valueLabelRoom([76200], AUTO_VALUE),
    );
  });
});
