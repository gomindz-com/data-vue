"use client";

// Pies and treemaps in panes: one small chart per pane value, laid out in a wrapping grid.
// Pie slice colors are ranked on all the data, so a value has one color in every pane.

import type { Pane, SeriesPlan } from "@/lib/charts/pickChart";
import type { PaneData } from "@/lib/query/types";
import PieChart from "./PieChart";
import TreemapChart from "./TreemapChart";
import { useFormats } from "./formats";

const MIN_CARD_WIDTH = 300;
const CARD_GAP = 12;
const HEADER_HEIGHT = 24;
const SHEET_CARD_HEIGHT = 260; // on a worksheet; a dashboard tile fits its height instead

export default function PaneCards({
  plan,
  pane,
  panes,
  width,
  height,
  fill,
  dimLabel,
  measureLabel,
  colorOf,
}: {
  plan: SeriesPlan;
  pane: Pane;
  panes: PaneData[];
  width: number;
  height: number;
  fill: boolean;
  dimLabel: string;
  measureLabel: string;
  colorOf: (series: string) => string;
}) {
  const columns = Math.max(1, Math.min(panes.length, Math.floor(width / MIN_CARD_WIDTH)));
  const cardWidth = Math.floor((width - CARD_GAP * (columns - 1)) / columns);
  const rows = Math.ceil(panes.length / columns);
  let chartHeight = SHEET_CARD_HEIGHT;
  if (fill) chartHeight = Math.max((height - CARD_GAP * (rows - 1)) / rows - HEADER_HEIGHT, 120);

  const { formats } = useFormats();
  const paneName = (name: string) => {
    if (pane.field.type === "date") return formats.bucket(pane.field.name, name, pane.grain);
    return name;
  };

  return (
    <div
      className="grid"
      style={{ gridTemplateColumns: `repeat(${columns}, ${cardWidth}px)`, gap: CARD_GAP }}
      aria-label={`Panes by ${pane.field.name}`}
    >
      {panes.map((p) => (
        <div key={p.name} data-pane={p.name} className="relative min-w-0">
          <p
            className="truncate border-b text-xs font-medium"
            style={{ height: HEADER_HEIGHT }}
            title={paneName(p.name)}
          >
            {paneName(p.name)}
          </p>
          {plan.mark === "pie" ? (
            <PieChart
              plan={plan}
              data={p.data}
              width={cardWidth}
              height={Math.floor(chartHeight)}
              measureLabel={measureLabel}
            />
          ) : (
            <TreemapChart
              data={p.data}
              colorOf={colorOf}
              width={cardWidth}
              height={Math.floor(chartHeight)}
              measureLabel={measureLabel}
              dimLabel={dimLabel}
            />
          )}
        </div>
      ))}
    </div>
  );
}
