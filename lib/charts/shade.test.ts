import { describe, expect, it } from "vitest";
import { shadeScale } from "./shade";

describe("shadeScale", () => {
  it("diverges around 0 on one scale both ways", () => {
    const scale = shadeScale([-50, 0, 100])!;
    expect(scale.diverging).toBe(true);
    expect(scale.colorOf(100)).toBe("color-mix(in oklab, var(--div-pos) 100%, var(--div-mid))");
    // -50 is half as far from 0 as the furthest value: halfway between the 30% floor and full
    expect(scale.colorOf(-50)).toBe("color-mix(in oklab, var(--div-neg) 65%, var(--div-mid))");
    expect(scale.colorOf(-1)).toBe("color-mix(in oklab, var(--div-neg) 31%, var(--div-mid))");
    expect(scale.colorOf(0)).toBe("var(--div-mid)");
    // Text ink follows strength: equal amounts either side of 0 are equally strong
    expect(scale.strengthOf(-50)).toBeCloseTo(scale.strengthOf(50));
    expect(scale.strengthOf(0)).toBe(0);
  });

  it("runs one blue from lowest to highest when nothing is below 0", () => {
    const scale = shadeScale([10, 20, 30])!;
    expect(scale.diverging).toBe(false);
    expect(scale.colorOf(10)).toBe("color-mix(in oklab, var(--seq-high) 0%, var(--seq-low))");
    expect(scale.colorOf(30)).toBe("color-mix(in oklab, var(--seq-high) 100%, var(--seq-low))");
  });

  it("deepens red away from 0 when everything is a loss", () => {
    const scale = shadeScale([-10, -40])!;
    expect(scale.colorOf(-40)).toBe("color-mix(in oklab, var(--div-neg) 100%, var(--div-mid))");
    expect(scale.colorOf(-10)).toBe("color-mix(in oklab, var(--div-neg) 48%, var(--div-mid))");
  });

  it("has nothing to scale without values", () => {
    expect(shadeScale([])).toBeNull();
  });
});
