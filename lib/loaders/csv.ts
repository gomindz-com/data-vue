import Papa from "papaparse";
import type { Dataset, Row } from "../types";
import { buildDataset } from "../data/buildDataset";

export function loadCsv(file: File): Promise<Dataset> {
  return new Promise((resolve, reject) => {
    Papa.parse<Row>(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      // A throw inside Papa's callback wouldn't reach the promise, so route it to reject
      complete: (result) => {
        try {
          resolve(buildDataset(file.name, result.data));
        } catch (err) {
          reject(err);
        }
      },
      error: (err) => reject(err),
    });
  });
}