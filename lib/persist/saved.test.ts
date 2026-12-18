// Restore only trusts a saved workbook that readSaved accepts

import { describe, expect, it } from "vitest";
import { readSaved, SAVE_VERSION, type SavedWorkbook } from "./saved";

const good: SavedWorkbook = {
  version: SAVE_VERSION,
  id: "wb_1",
  savedAt: 1_766_000_000_000,
  dataSource: {
    name: "moh.xlsx",
    tables: [
      {
        id: "t_1",
        name: "Staff",
        fields: [{ name: "Staff_ID", type: "text", role: "dimension" }],
        rowCount: 3,
      },
    ],
    relationships: [],
  },
  fieldFormats: {},
  sheets: [],
  dashboards: [],
  activeSheetId: "s_1",
  activeDashboardId: null,
  connections: ["moh.xlsx"],
  tables: { t_1: "Staff_ID:text|3" },
};

// A sheet needs a spec; the test only needs one to be there
const withSheet = { ...good, sheets: [{ id: "s_1", name: "Sheet 1", spec: {} }] };

describe("readSaved", () => {
  it("accepts a workbook at this version", () => {
    expect(readSaved(withSheet)).toEqual(withSheet);
  });

  it("refuses another version, so an old shape is never restored", () => {
    expect(readSaved({ ...withSheet, version: 0 })).toBeNull();
    expect(readSaved({ ...withSheet, version: SAVE_VERSION + 1 })).toBeNull();
  });

  it("refuses a workbook missing a part restore needs", () => {
    expect(readSaved({ ...withSheet, sheets: [] })).toBeNull();
    expect(readSaved({ ...withSheet, dataSource: { ...good.dataSource, tables: [] } })).toBeNull();
    expect(readSaved({ ...withSheet, connections: [1] })).toBeNull();
    expect(readSaved({ ...withSheet, activeDashboardId: 3 })).toBeNull();
    expect(readSaved({ ...withSheet, tables: undefined })).toBeNull();
  });

  it("refuses anything that isn't a saved workbook", () => {
    expect(readSaved(undefined)).toBeNull();
    expect(readSaved("workbook")).toBeNull();
    expect(readSaved([withSheet])).toBeNull();
  });

  it("upgrades a version 1 save: its row dashboards become zone layouts", () => {
    const rowDashboard = {
      id: "dash-1",
      name: "Dashboard 1",
      rows: [{ id: "row-1", height: 300, tiles: [{ sheetId: "s_1", width: 1 }] }],
    };
    const restored = readSaved({ ...withSheet, version: 1, dashboards: [rowDashboard] });
    expect(restored?.version).toBe(SAVE_VERSION);
    const dashboard = restored?.dashboards[0];
    expect(dashboard?.size).toEqual({ mode: "automatic" });
    expect(JSON.stringify(dashboard?.layouts.default)).toContain('"ref":"s_1"');
  });

  it("refuses a version 1 dashboard without rows", () => {
    const broken = { id: "dash-1", name: "Dashboard 1" };
    expect(readSaved({ ...withSheet, version: 1, dashboards: [broken] })).toBeNull();
  });
});
