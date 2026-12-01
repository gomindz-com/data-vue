import type { Dataset } from "../types";
import { loadCsv } from "./csv";
import { loadJson } from "./json";
import { loadExcel } from "./excel";

export async function loadFile(file: File): Promise<Dataset> {
  const ext = file.name.split(".").pop()?.toLowerCase();

  switch (ext) {
    case "csv":
      return loadCsv(file);
    case "json":
      return loadJson(file);
    case "xlsx":
    case "xls":
      return loadExcel(file);
    default:
      throw new Error(`Unsupported file type: .${ext}`);
  }
}