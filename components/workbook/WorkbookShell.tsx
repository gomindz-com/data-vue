"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconChartBar,
  IconDatabase,
  IconLayoutDashboard,
  IconPresentation,
  IconTablePlus,
  type Icon,
} from "@tabler/icons-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import Workspace from "@/components/builder/Workspace";
import { useWorkspace } from "@/store/useWorkspace";
import DataSourceTab from "./DataSourceTab";
import StatusBar from "./StatusBar";
import Toolbar from "./Toolbar";

const tabClass =
  "h-full flex-none rounded-none border-0 border-r px-4 text-[13px] font-normal text-muted-foreground shadow-none data-active:bg-background data-active:font-medium data-active:text-foreground data-active:shadow-none dark:data-active:bg-background dark:data-active:border-transparent";

function NewTabButton({ icon: Icon, label }: { icon: Icon; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            aria-label={`${label} (coming soon)`}
            className="grid h-full w-9 cursor-not-allowed place-items-center border-r text-muted-foreground/60"
          />
        }
      >
        <Icon className="size-4" />
      </TooltipTrigger>
      <TooltipContent>{label}: coming soon</TooltipContent>
    </Tooltip>
  );
}

export default function WorkbookShell() {
  const router = useRouter();
  const dataset = useWorkspace((s) => s.dataset);
  const [tab, setTab] = useState("data");

  useEffect(() => {
    if (!dataset) router.replace("/");
  }, [dataset, router]);

  if (!dataset) return null;
  const onSheet = tab === "sheet-1";

  return (
    <div className="flex h-screen flex-col bg-background">
      <Toolbar onSheet={onSheet} />

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(String(v))}
        className="min-h-0 flex-1 gap-0"
      >
        <TabsContent value="data" className="min-h-0 flex-1 overflow-hidden">
          <DataSourceTab onOpenSheet={() => setTab("sheet-1")} />
        </TabsContent>

        <TabsContent value="sheet-1" className="min-h-0 flex-1 overflow-hidden">
          <Workspace />
        </TabsContent>

        {/* Sheet tabs along the bottom, like Tableau */}
        <div className="flex h-8 shrink-0 items-stretch border-t bg-pane">
          <TabsList className="h-full rounded-none bg-transparent p-0">
            <TabsTrigger value="data" className={tabClass}>
              <IconDatabase />
              Data Source
            </TabsTrigger>
            <TabsTrigger value="sheet-1" className={tabClass}>
              <IconChartBar />
              Sheet 1
            </TabsTrigger>
          </TabsList>
          <NewTabButton icon={IconTablePlus} label="New worksheet" />
          <NewTabButton icon={IconLayoutDashboard} label="New dashboard" />
          <NewTabButton icon={IconPresentation} label="New story" />
        </div>
      </Tabs>

      <StatusBar onSheet={onSheet} />
    </div>
  );
}
