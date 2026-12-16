"use client";

// Field formats for the chart being drawn, resolved once in ChartRenderer (useChartFormats) so
// chart parts never read the store. `value` is the measure the current chart draws (MeasureStack
// sets it per chart); `label` is the measure on Label.

import { createContext, useContext, useMemo } from "react";
import { useWorkspace } from "@/store/useWorkspace";
import {
  AUTO_FORMATS,
  AUTO_VALUE,
  chartFormats,
  type ChartFormats,
  type ValueFormat,
} from "@/lib/charts/fieldFormats";
import type { ChartPlan } from "@/lib/charts/pickChart";

export type Formats = { formats: ChartFormats; value: ValueFormat; label: ValueFormat };

const FormatsContext = createContext<Formats>({
  formats: AUTO_FORMATS,
  value: AUTO_VALUE,
  label: AUTO_VALUE,
});

export const FormatsProvider = FormatsContext.Provider;

export const useFormats = () => useContext(FormatsContext);

export const useValueFormat = () => useContext(FormatsContext).value;

// The formats for one plan, from the workbook's field formats
export function useChartFormats(plan: ChartPlan | null | undefined): Formats {
  const fieldFormats = useWorkspace((s) => s.fieldFormats);
  return useMemo(() => {
    const formats = chartFormats(fieldFormats);
    let value = AUTO_VALUE;
    let label = AUTO_VALUE;
    if (plan && plan.type !== "scatter") value = formats.measure(plan.measure.name, plan.agg);
    if (plan && plan.type !== "scatter" && plan.type !== "card" && plan.markLabel) {
      label = formats.measure(plan.markLabel.field.name, plan.markLabel.agg);
    }
    return { formats, value, label };
  }, [fieldFormats, plan]);
}
