// Ids after a restore: the counters move past what the workbook already holds
import { describe, expect, it } from "vitest";
import { makeZone } from "./dashboard/zones";
import { continueIdsAfter, newDashboard, newSheet } from "./spec";

describe("continueIdsAfter", () => {
  it("new sheets, dashboards and zones never reuse a restored id", () => {
    const restoredSheets = [{ ...newSheet("A"), id: "sheet-40" }];
    const restoredDashboards = [
      {
        ...newDashboard("D"),
        id: "dash-7",
        layouts: { default: { ...makeZone("vertical"), id: "zone-120" } },
      },
    ];
    continueIdsAfter(restoredSheets, restoredDashboards);
    expect(Number(newSheet("B").id.split("-")[1])).toBeGreaterThan(40);
    expect(Number(newDashboard("E").id.split("-")[1])).toBeGreaterThan(7);
    expect(Number(makeZone("blank").id.split("-")[1])).toBeGreaterThan(120);
  });
});
