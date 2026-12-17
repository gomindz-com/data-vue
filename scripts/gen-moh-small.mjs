// A small health-workforce workbook for the relationships tests, in the shape of a ministry
// staffing file. Every name is made up. Fixed data, no randomness: every run gives the same file.
//   Staff       8 rows: one per staff member (PS0004 repeats, as real exports do), a Region of its own
//   Facilities  3 rows: Facility_ID -> name, Region, Beds
//   Cadres      3 rows: Cadre_Name -> group; two staff spell their cadre differently ("NURSE", "Mid wife")
//   Movements   4 rows: several per staff member, so it can't be a lookup on Staff_ID
//   Regions     2 rows: Region -> director, one per region, so it can hang from Facilities
//   Establishment 3 rows: approved posts per facility and cadre, several per facility
// Run: node scripts/gen-moh-small.mjs

import * as XLSX from "xlsx";

const staff = [
  ["PS0001", "Awa Demo", "Nurse", "PF001", "North", 12000],
  ["PS0002", "Lamin Demo", "Doctor", "PF001", "North", 30000],
  ["PS0003", "Binta Demo", "Midwife", "PF002", "South", 14000],
  ["PS0004", "Ebrima Demo", "Nurse", "PF002", "South", 12500],
  ["PS0004", "Ebrima Demo", "Nurse", "PF002", "South", 12500],
  ["PS0005", "Fatou Demo", "NURSE", "PF003", "East", 11000],
  ["PS0006", "Modou Demo", "Mid wife", "PF003", "East", 13000],
  ["PS0007", "Isatou Demo", "Doctor", "PF001", "North", 31000],
].map(([Staff_ID, Staff_Name, Cadre, Facility_ID, Region, Monthly_Salary]) => ({
  Staff_ID,
  Staff_Name,
  Cadre,
  Facility_ID,
  Region,
  Monthly_Salary,
}));

const facilities = [
  { Facility_ID: "PF001", Facility_Name: "Demo Hospital", Region: "Western", Beds: 120 },
  { Facility_ID: "PF002", Facility_Name: "Demo Health Centre", Region: "Central River", Beds: 30 },
  { Facility_ID: "PF003", Facility_Name: "Demo Health Post", Region: "Western", Beds: 8 },
];

const cadres = [
  { Cadre_Name: "Nurse", Cadre_Group: "Nursing" },
  { Cadre_Name: "Midwife", Cadre_Group: "Nursing" },
  { Cadre_Name: "Doctor", Cadre_Group: "Medical" },
];

const movements = [
  { Movement_ID: "PM01", Staff_ID: "PS0001", Movement_Type: "Transfer In" },
  { Movement_ID: "PM02", Staff_ID: "PS0001", Movement_Type: "Transfer Out" },
  { Movement_ID: "PM03", Staff_ID: "PS0003", Movement_Type: "Transfer In" },
  { Movement_ID: "PM04", Staff_ID: "PS0005", Movement_Type: "Exit" },
];

const regions = [
  { Region: "Western", Director: "Demo Director West" },
  { Region: "Central River", Director: "Demo Director Central" },
];

const establishment = [
  { Facility_ID: "PF001", Cadre: "Nurse", Approved_Posts: 5 },
  { Facility_ID: "PF001", Cadre: "Doctor", Approved_Posts: 2 },
  { Facility_ID: "PF002", Cadre: "Nurse", Approved_Posts: 3 },
];

const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(staff), "Staff");
XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(facilities), "Facilities");
XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(cadres), "Cadres");
XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(movements), "Movements");
XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(regions), "Regions");
XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(establishment), "Establishment");
XLSX.writeFile(workbook, "e2e/fixtures/moh-small.xlsx");
