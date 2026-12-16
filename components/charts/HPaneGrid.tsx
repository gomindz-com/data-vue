"use client";

// Panes of horizontal bars, on one shared value axis.
// Down (two dimensions on Rows): stacked, a header on the left, the value axis under the last.
// Across (a dimension on Columns): side by side, the category labels once on the left.

import type { Pane } from "@/lib/charts/pickChart";
import type { PaneData } from "@/lib/query/types";
import { sharedDomain } from "@/lib/charts/panes";
import { valueLabelRoom } from "@/lib/charts/bars";
import { textWidth, truncate } from "@/lib/charts/format";
import HBarChart from "./HBarChart";
import type { PaneChartProps } from "./parts";
import { useFormats } from "./formats";

const HEADER_HEIGHT = 24;
const HEADER_WIDTH = 110;
const PANE_GAP = 8;

export default function HPaneGrid({
  pane,
  panes,
  width,
  dimLabel,
  measureLabel,
  common,
}: {
  pane: Pane;
  panes: PaneData[];
  width: number;
  dimLabel: string;
  measureLabel: string;
  common: PaneChartProps;
}) {
  const domain = sharedDomain(panes, true);
  // One label width for every pane, so bars start at the same x; nested panes differ in labels
  const labels = panes.flatMap((p) => p.data.labels);
  const labelText = (l: string) => truncate(common.formatLabel ? common.formatLabel(l) : l, 22);
  const labelWidth = Math.min(Math.max(...labels.map((l) => textWidth(labelText(l)))) + 16, 180);
  const { label, formats } = useFormats();
  const markValues = panes.flatMap((p) => Object.values(p.data.markLabels ?? {}));
  const valueRoom = valueLabelRoom(markValues, label);

  const paneName = (name: string) => {
    if (pane.field.type === "date") return formats.bucket(pane.field.name, name, pane.grain);
    return name;
  };

  if (pane.direction === "across") {
    const plotWidth = (width - labelWidth - PANE_GAP * (panes.length - 1)) / panes.length;
    return (
      <div className="flex" aria-label={`Panes by ${pane.field.name}`}>
        {panes.map((p, i) => {
          const first = i === 0;
          const paneWidth = first ? labelWidth + plotWidth : PANE_GAP + plotWidth;
          return (
            <div key={p.name} data-pane={p.name} className="relative" style={{ width: paneWidth }}>
              <p
                className="truncate border-b text-center text-xs font-medium"
                style={{ marginLeft: first ? labelWidth : PANE_GAP, height: HEADER_HEIGHT }}
                title={paneName(p.name)}
              >
                {paneName(p.name)}
              </p>
              <HBarChart
                {...common}
                data={p.data}
                width={Math.floor(paneWidth)}
                xLabel={measureLabel}
                yLabel={first ? dimLabel : ""}
                domain={domain}
                categoryAxis={first}
                labelWidth={labelWidth}
                valueRoom={valueRoom}
              />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div aria-label={`Panes by ${pane.field.name}`}>
      {panes.map((p, i) => (
        <div key={p.name} data-pane={p.name} className="relative flex border-b last:border-b-0">
          <p
            className="flex shrink-0 items-center border-r px-2 text-xs font-medium"
            style={{ width: HEADER_WIDTH }}
            title={paneName(p.name)}
          >
            {truncate(paneName(p.name), 16)}
          </p>
          <div className="relative">
            <HBarChart
              {...common}
              data={p.data}
              width={Math.floor(width - HEADER_WIDTH)}
              xLabel={measureLabel}
              yLabel={i === 0 ? dimLabel : ""}
              domain={domain}
              valueAxis={i === panes.length - 1}
              labelWidth={labelWidth}
              valueRoom={valueRoom}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
