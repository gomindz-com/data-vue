import { describe, expect, it } from "vitest";
import { colorScale } from "./palette";

describe("colorScale", () => {
  it("lists every value and repeats the 8 slots past the eighth", () => {
    const values = Array.from({ length: 10 }, (_, i) => `v${i}`);
    const scale = colorScale(values);
    expect(scale.names).toEqual(values);
    expect(scale.colorOf("v0")).toBe("var(--series-1)");
    expect(scale.colorOf("v7")).toBe("var(--series-8)");
    expect(scale.colorOf("v8")).toBe("var(--series-1)");
  });

  it("gives a value missing from the list the neutral grey", () => {
    expect(colorScale(["a"]).colorOf("b")).toBe("var(--chart-other)");
  });
});
