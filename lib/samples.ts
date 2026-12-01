export type Sample = {
  title: string;
  description: string;
  file: string;
  kind: "bars" | "lines" | "table";
};

export const SAMPLES: Sample[] = [
  {
    title: "Superstore (Gambia)",
    description: "1,000 orders over two years by region, segment and category",
    file: "superstore-gm.csv",
    kind: "lines",
  },
  {
    title: "Sales",
    description: "20 sales records by region, category and product",
    file: "sales.csv",
    kind: "bars",
  },
  {
    title: "Orders",
    description: "Orders with nested customer details",
    file: "orders.json",
    kind: "table",
  },
];