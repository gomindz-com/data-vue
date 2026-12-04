import {
  IconChartArea,
  IconChartBar,
  IconChartBarOff,
  IconChartDots,
  IconChartGridDots,
  IconChartLine,
  IconChartPie,
  IconChartTreemap,
  IconChartScatter,
  IconNumber123,
  IconTable,
} from "@tabler/icons-react";
import type { ChartPlan } from "@/lib/charts/pickChart";
import { cn } from "@/lib/utils";

// The sheet's chart type at a glance; horizontal bars are the bar icon turned sideways
export default function ChartIcon({ plan, className }: { plan: ChartPlan | null; className: string }) {
  if (!plan) return <IconChartBarOff className={className} />;
  if (plan.type === "scatter") return <IconChartScatter className={className} />;
  if (plan.type === "card") return <IconNumber123 className={className} />;
  if (plan.mark === "line") return <IconChartLine className={className} />;
  if (plan.mark === "circle") return <IconChartDots className={className} />;
  if (plan.mark === "area") return <IconChartArea className={className} />;
  if (plan.mark === "text") return <IconTable className={className} />;
  if (plan.mark === "pie") return <IconChartPie className={className} />;
  if (plan.mark === "treemap") return <IconChartTreemap className={className} />;
  if (plan.mark === "heatmap") return <IconChartGridDots className={className} />;
  return <IconChartBar className={cn(className, plan.horizontal && "rotate-90")} />;
}
