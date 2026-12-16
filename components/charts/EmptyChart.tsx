// A worksheet with no chart yet: what to drop next, and the three rules that make a chart.

import { IconChartBar, IconChartDots, IconChartLine } from "@tabler/icons-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

const RULES = [
  { icon: IconChartBar, text: "A dimension and a measure make a bar chart" },
  { icon: IconChartLine, text: "A date and a measure make a line chart" },
  { icon: IconChartDots, text: "Two measures make a scatter plot" },
];

export default function EmptyChart({ started, hint }: { started: boolean; hint: string | null }) {
  return (
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconChartBar />
        </EmptyMedia>
        <EmptyTitle>{started ? "Almost there" : "Add data to visualize"}</EmptyTitle>
        <EmptyDescription>
          {hint ?? "Drag fields from the Data pane onto Columns and Rows."}
        </EmptyDescription>
      </EmptyHeader>
      <ul className="mx-auto grid gap-2 text-left text-sm text-muted-foreground">
        {RULES.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-2">
            <Icon className="size-4 text-brand" />
            {text}
          </li>
        ))}
      </ul>
    </Empty>
  );
}
