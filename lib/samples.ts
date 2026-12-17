export type Sample = {
  title: string;
  description: string;
  file: string;
  kind: "bars" | "lines" | "table";
};

export const SAMPLES: Sample[] = [
  {
    title: "MOH Training",
    description: "181 staff in 15 facilities, with establishment, movements and cadres to relate",
    file: "MOH Training Dataset.xlsx",
    kind: "table",
  },
  {
    title: "Superstore (Gambia)",
    description: "1,000 orders over two years by region, segment and category",
    file: "superstore-gm.csv",
    kind: "lines",
  },
  {
    title: "Orders",
    description: "Orders with nested customer details",
    file: "orders.json",
    kind: "table",
  },
];