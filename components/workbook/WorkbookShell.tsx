"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconDatabase,
  IconLayoutDashboard,
  IconPresentation,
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
import NewSheetButton from "./NewSheetButton";
import SheetTabs from "./SheetTabs";
import StatusBar from "./StatusBar";
import Toolbar from "./Toolbar";

const DATA_TAB = "data";

const tabClass =
  "h-full flex-none rounded-none border-0 border-r px-4 text-[13px] font-normal text-muted-foreground shadow-none data-active:bg-background data-active:font-medium data-active:text-foreground data-active:shadow-none dark:data-active:bg-background dark:data-active:border-transparent";

function SoonTabButton({ icon: Icon, label }: { icon: Icon; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            aria-label={`${label} (coming soon)`}
            className="grid h-full w-9 shrink-0 cursor-not-allowed place-items-center border-r text-muted-foreground/60"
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
  const activeSheetId = useWorkspace((s) => s.activeSheetId);
  const setActiveSheet = useWorkspace((s) => s.setActiveSheet);
  // Which sheet is open lives in the store; this only says whether the Data Source page covers it
  const [onDataSource, setOnDataSource] = useState(true);

  useEffect(() => {
    if (!dataset) router.replace("/");
  }, [dataset, router]);

  if (!dataset) return null;
  const onSheet = !onDataSource;

  function selectTab(value: string) {
    if (value === DATA_TAB) {
      setOnDataSource(true);
      return;
    }
    setActiveSheet(value);
    setOnDataSource(false);
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      <Toolbar onSheet={onSheet} onOpenSheet={() => setOnDataSource(false)} />

      <Tabs
        value={onDataSource ? DATA_TAB : activeSheetId}
        onValueChange={(v) => selectTab(String(v))}
        className="min-h-0 flex-1 gap-0"
      >
        <TabsContent value={DATA_TAB} className="min-h-0 flex-1 overflow-hidden">
          <DataSourceTab onOpenSheet={() => setOnDataSource(false)} />
        </TabsContent>

        {/* Keyed by sheet so drags, popovers and the status bar start fresh on each sheet */}
        <TabsContent value={activeSheetId} className="min-h-0 flex-1 overflow-hidden">
          <Workspace key={activeSheetId} />
        </TabsContent>

        {/* Sheet tabs along the bottom, like Tableau. The strip scrolls when there are many. */}
        <div className="flex h-8 shrink-0 items-stretch border-t bg-pane">
          <TabsList className="h-full min-w-0 justify-start overflow-x-auto overflow-y-hidden rounded-none bg-transparent p-0">
            <TabsTrigger value={DATA_TAB} className={tabClass}>
              <IconDatabase />
              Data Source
            </TabsTrigger>
            <SheetTabs tabClass={tabClass} onOpenSheet={() => setOnDataSource(false)} />
          </TabsList>
          <NewSheetButton onOpenSheet={() => setOnDataSource(false)} />
          <SoonTabButton icon={IconLayoutDashboard} label="New dashboard" />
          <SoonTabButton icon={IconPresentation} label="New story" />
        </div>
      </Tabs>

      <StatusBar onSheet={onSheet} />
    </div>
  );
}
