// It reads the first sheet. cellDates: true makes Excel dates come in as real dates.

import * as XLSX from "xlsx";
import type { Dataset, Row } from "../types";
import { buildDataset } from "../data/buildDataset";

export async function loadExcel(file: File): Promise<Dataset> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });

  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Row>(firstSheet, { defval: null });

  return buildDataset(file.name, rows);
}