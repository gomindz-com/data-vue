"use client"

// The dashboard tabs, after the sheet tabs: right-click for Rename and Delete,
// double-click to rename in place. Same look and behaviour as SheetTabs.

import { useState } from "react"
import { IconLayoutDashboard } from "@tabler/icons-react"
import { TabsTrigger } from "@/components/ui/tabs"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import { useWorkspace } from "@/store/useWorkspace"
import { RenameInput } from "./SheetTabs"

export default function DashboardTabs({ tabClass }: { tabClass: string }) {
  const dashboards = useWorkspace((s) => s.dashboards)
  const renameDashboard = useWorkspace((s) => s.renameDashboard)
  const deleteDashboard = useWorkspace((s) => s.deleteDashboard)
  const [editingId, setEditingId] = useState<string | null>(null)

  return (
    <>
      {dashboards.map((dashboard) =>
        editingId === dashboard.id ? (
          <RenameInput
            key={dashboard.id}
            name={dashboard.name}
            rename={(value) => renameDashboard(dashboard.id, value)}
            onDone={() => setEditingId(null)}
          />
        ) : (
          <ContextMenu key={dashboard.id}>
            <ContextMenuTrigger className="flex h-full shrink-0">
              <TabsTrigger
                value={dashboard.id}
                className={tabClass}
                onDoubleClick={() => setEditingId(dashboard.id)}
                title="Double-click to rename. Right-click for more."
              >
                <IconLayoutDashboard />
                <span className="max-w-40 truncate">{dashboard.name}</span>
              </TabsTrigger>
            </ContextMenuTrigger>
            {/* finalFocus off: see SheetTabs, focus return would close the rename box */}
            <ContextMenuContent className="w-44" finalFocus={false}>
              <ContextMenuItem onClick={() => setEditingId(dashboard.id)}>
                Rename
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem
                variant="destructive"
                onClick={() => deleteDashboard(dashboard.id)}
              >
                Delete
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        )
      )}
    </>
  )
}
