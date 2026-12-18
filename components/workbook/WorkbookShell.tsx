"use client";

import { useEffect, useState } from "react";
import { IconDatabase, IconPresentation, type Icon } from "@tabler/icons-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import ThemeToggle from "@/components/app/ThemeToggle";
import Workspace from "@/components/builder/Workspace";
import DashboardView from "@/components/dashboard/DashboardView";
import { useWorkspace } from "@/store/useWorkspace";
import DashboardTabs from "./DashboardTabs";
import DataSourceTab from "./DataSourceTab";
import HomeTabButton from "./HomeTabButton";
import NewDashboardButton from "./NewDashboardButton";
import NewSheetButton from "./NewSheetButton";
import RestoreBar from "./RestoreBar";
import SheetTabs from "./SheetTabs";
import StatusBar from "./StatusBar";
import Toolbar from "./Toolbar";
import { useAutosave } from "./useAutosave";
import { useRestoreWorkbook } from "./useRestoreWorkbook";
import { useUndoShortcuts } from "./useUndoShortcuts";

const DATA_TAB = "data";
// Per tab, so a refresh reopens the Data Source page if that's where the user was
const ON_DATA_SOURCE_KEY = "datavue:onDataSource";

// What fills the workbook: the Data Source page, the active sheet, or the open dashboard
export type WorkbookView = "data" | "sheet" | "dashboard";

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
  const dataset = useWorkspace((s) => s.dataset);
  const activeSheetId = useWorkspace((s) => s.activeSheetId);
  const setActiveSheet = useWorkspace((s) => s.setActiveSheet);
  const setActiveDashboard = useWorkspace((s) => s.setActiveDashboard);
  const activeDashboard = useWorkspace(
    (s) => s.dashboards.find((d) => d.id === s.activeDashboardId) ?? null,
  );
  // Which sheet or dashboard is open lives in the store; this only says whether the Data Source page covers it
  const [onDataSource, setOnDataSource] = useState(true);
  // Here, not in the toolbar, so Ctrl+Z still works on the Data Source page where the toolbar is hidden
  useUndoShortcuts();
  useAutosave();

  const restoring = useRestoreWorkbook(!dataset, () =>
    setOnDataSource(sessionStorage.getItem(ON_DATA_SOURCE_KEY) === "true"),
  );

  useEffect(() => {
    if (dataset) sessionStorage.setItem(ON_DATA_SOURCE_KEY, String(onDataSource));
  }, [dataset, onDataSource]);

  if (!dataset) {
    if (!restoring) return null;
    return <RestoreBar stage={restoring} />;
  }

  let view: WorkbookView = "sheet";
  let tabValue = activeSheetId;
  if (onDataSource) {
    view = "data";
    tabValue = DATA_TAB;
  } else if (activeDashboard) {
    view = "dashboard";
    tabValue = activeDashboard.id;
  }

  function selectTab(value: string) {
    if (value === DATA_TAB) {
      setOnDataSource(true);
      return;
    }
    const isDashboard = useWorkspace.getState().dashboards.some((d) => d.id === value);
    if (isDashboard) setActiveDashboard(value);
    else setActiveSheet(value);
    setOnDataSource(false);
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* The Data Source page has no use for sheet tools; undo and redo stay on the keyboard */}
      {view !== "data" && <Toolbar view={view} onOpenSheet={() => setOnDataSource(false)} />}

      <Tabs
        value={tabValue}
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

        {activeDashboard && (
          <TabsContent value={activeDashboard.id} className="min-h-0 flex-1 overflow-hidden">
            <DashboardView key={activeDashboard.id} dashboard={activeDashboard} />
          </TabsContent>
        )}

        {/* Sheet tabs along the bottom, like Tableau. The strip scrolls when there are many. */}
        <div className="flex h-8 shrink-0 items-stretch border-t bg-pane">
          <HomeTabButton />
          <TabsList className="h-full min-w-0 justify-start overflow-x-auto overflow-y-hidden rounded-none bg-transparent p-0">
            <TabsTrigger value={DATA_TAB} className={tabClass}>
              <IconDatabase />
              Data Source
            </TabsTrigger>
            <SheetTabs tabClass={tabClass} onOpenSheet={() => setOnDataSource(false)} />
            <DashboardTabs tabClass={tabClass} />
          </TabsList>
          <NewSheetButton onOpenSheet={() => setOnDataSource(false)} />
          <NewDashboardButton onOpen={() => setOnDataSource(false)} />
          <SoonTabButton icon={IconPresentation} label="New story" />
          <div className="ml-auto flex shrink-0 items-center border-l">
            <ThemeToggle />
          </div>
        </div>
      </Tabs>

      <StatusBar view={view} />
    </div>
  );
}
