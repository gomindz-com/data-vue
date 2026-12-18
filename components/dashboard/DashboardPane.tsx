"use client";

// The left pane of a dashboard, as Tableau's: a Dashboard tab (Sheets, Objects) and a Layout tab
// (the selected item's settings and the item hierarchy)

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Dashboard } from "@/lib/spec";
import SheetsPane from "./SheetsPane";
import SizeControl from "./SizeControl";
import LayoutPane from "./layout-pane/LayoutPane";

export default function DashboardPane({
  dashboard,
  newFloating,
  onNewFloatingChange,
}: {
  dashboard: Dashboard;
  newFloating: boolean;
  onNewFloatingChange: (floating: boolean) => void;
}) {
  return (
    <Tabs defaultValue="dashboard" className="flex h-full flex-col gap-0">
      <TabsList className="m-3 mb-1 grid w-auto grid-cols-2">
        <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
        <TabsTrigger value="layout">Layout</TabsTrigger>
      </TabsList>
      <TabsContent value="dashboard" className="flex min-h-0 flex-1 flex-col">
        <SizeControl dashboard={dashboard} />
        <div className="min-h-0 flex-1">
          <SheetsPane
            dashboard={dashboard}
            newFloating={newFloating}
            onNewFloatingChange={onNewFloatingChange}
          />
        </div>
      </TabsContent>
      <TabsContent value="layout" className="min-h-0 flex-1">
        <LayoutPane dashboard={dashboard} />
      </TabsContent>
    </Tabs>
  );
}
