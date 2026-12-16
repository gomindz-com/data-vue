"use client";

// The chart itself, drawn from one ChartView. It draws the view's own plan, so a previous
// result shown while a new one loads always matches its data.

import { IconFilter } from "@tabler/icons-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { ColorScale } from "@/lib/charts/palette";
import type { ShadeScale } from "@/lib/charts/shade";
import type { SizeScale } from "@/lib/charts/sizes";
import type { ChartView } from "@/lib/query/types";
import type { ViewSpec } from "@/lib/spec";
import CardChart from "./CardChart";
import GroupedChart from "./GroupedChart";
import ScatterChart from "./ScatterChart";
import { ChartFrame } from "./parts";

export default function ChartBody({
  view,
  scale,
  shade,
  size,
  spec,
  isTile,
}: {
  view: ChartView;
  scale: ColorScale;
  shade: ShadeScale | null; // a measure on Color
  size: SizeScale | null; // a measure on Size
  spec: ViewSpec;
  isTile: boolean;
}) {
  const { plan } = view;

  if (view.rowCount === 0 && isTile) {
    return (
      <p className="grid h-full place-items-center text-sm text-muted-foreground">
        No data matches the filter.
      </p>
    );
  }
  if (view.rowCount === 0) {
    return (
      <Empty className="py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconFilter />
          </EmptyMedia>
          <EmptyTitle>No data matches the filter</EmptyTitle>
          <EmptyDescription>Tick more values in the filter to see data.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (plan.type === "card") {
    return (
      <CardChart
        value={view.card ?? 0}
        caption={`${plan.agg.toUpperCase()}(${plan.measure.name})`}
        opacity={spec.opacity}
        color={spec.markColor}
        fill={isTile}
      />
    );
  }

  if (plan.type === "scatter") {
    const points = view.points ?? [];
    return (
      <ChartFrame opacity={spec.opacity} fill={isTile}>
        {(width, height) => (
          <ScatterChart
            plan={plan}
            points={points}
            width={width}
            height={height}
            colorOf={scale.colorOf}
            size={size}
          />
        )}
      </ChartFrame>
    );
  }

  if (!view.grouped) return null;
  return (
    <GroupedChart
      plan={plan}
      data={view.grouped}
      panes={view.panes?.panes ?? null}
      measureCharts={view.measureCharts}
      colorOf={scale.colorOf}
      shadeOf={shade?.colorOf}
      opacity={spec.opacity}
      fill={isTile}
    />
  );
}
