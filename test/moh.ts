// MOH-shaped tables for the multi-table query tests. Staff is the main table, and PS0004 repeats in
// it as real exports do; Movements has several rows per staff member, so joining it repeats Staff.

import type { DataSource, Relationship } from "@/lib/dataSource";
import { modelOf, type Model } from "@/lib/query/model";
import type { Field } from "@/lib/types";
import { createTestDb, fieldOf } from "./duckdb";

const STAFF = `Staff_ID,Facility_ID,Cadre,Region,Monthly_Salary
PS0001,PF001,Nurse,North,12000
PS0002,PF001,Doctor,North,30000
PS0003,PF002,Midwife,South,14000
PS0004,PF002,Nurse,South,12500
PS0004,PF002,Nurse,South,12500
`;
const FACILITIES = `Facility_ID,Facility_Name,Region,Beds
PF001,Demo Hospital,Western,120
PF002,Demo Centre,Central,30
`;
const CADRES = `Cadre_Name,Cadre_Group
Nurse,Nursing
Midwife,Nursing
Doctor,Medical
`;
// PM01 and PM02 fall in the same month: a month bucket must still count PS0001 once
const MOVEMENTS = `Movement_ID,Staff_ID,Movement_Type,Movement_Date,Days
PM01,PS0001,Transfer In,2026-01-05,3
PM02,PS0001,Transfer Out,2026-01-20,2
PM03,PS0003,Transfer In,2026-02-01,5
PM04,PS0004,Exit,2026-03-10,1
`;

const related = (
  tableId: string,
  parent: string,
  child: string,
  unique: { parentUnique: boolean; childUnique: boolean },
): Relationship => ({ parentId: "t_1", tableId, keys: [{ parent, child }], ...unique });

export async function createMohDb() {
  const db = await createTestDb();
  const source: DataSource = {
    name: "MOH",
    tables: [
      await db.loadTable("t_1", "Staff", STAFF),
      await db.loadTable("t_2", "Facilities", FACILITIES),
      await db.loadTable("t_3", "Cadres", CADRES),
      await db.loadTable("t_4", "Movements", MOVEMENTS),
    ],
    relationships: [
      related("t_2", "Facility_ID", "Facility_ID", { parentUnique: false, childUnique: true }),
      related("t_3", "Cadre", "Cadre_Name", { parentUnique: false, childUnique: true }),
      related("t_4", "Staff_ID", "Staff_ID", { parentUnique: false, childUnique: false }),
    ],
  };
  const model: Model = modelOf(source);
  // Fields as the charts see them: by view name ("Region (Facilities)")
  const fields: Field[] = model.columns.map((c) => ({ ...c.field, name: c.name }));
  const field = (name: string) => fieldOf(fields, name);
  return { db, model, fields, field };
}
