import Papa from "papaparse";
import type { Dataset, Row } from "../types";
import { buildDataset } from "../data/buildDataset";

export function loadCsv(file: File): Promise<Dataset> {
  return new Promise((resolve, reject) => {
    Papa.parse<Row>(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (result) => resolve(buildDataset(file.name, result.data)),
      error: (err) => reject(err),
    });
  });
}