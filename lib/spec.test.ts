// Ids after a restore: the counters move past what the workbook already holds
import { describe, expect, it } from "vitest";
import { continueIdsAfter, newDashboard, newRowId, newSheet } from "./spec";

describe("continueIdsAfter", () => {
  it("new sheets, dashboards and rows never reuse a restored id", () => {
    const restoredSheets = [{ ...newSheet("A"), id: "sheet-40" }];
    const restoredDashboards = [
      { id: "dash-7", name: "D", rows: [{ id: "row-12", height: 100, tiles: [] }] },
    ];
    continueIdsAfter(restoredSheets, restoredDashboards);
    expect(Number(newSheet("B").id.split("-")[1])).toBeGreaterThan(40);
    expect(Number(newDashboard("E").id.split("-")[1])).toBeGreaterThan(7);
    expect(Number(newRowId().split("-")[1])).toBeGreaterThan(12);
  });
});
