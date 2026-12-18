"use client"

// The dashboard tabs, after the sheet tabs: right-click for Rename, Hide/Unhide all sheets and
// Delete, double-click to rename in place, drag to reorder. Same look and behaviour as SheetTabs.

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
import { sheetIdsOf } from "@/lib/spec"
import { cn } from "@/lib/utils"
import { useWorkspace } from "@/store/useWorkspace"
import RenameInput from "./RenameInput"
import { useTabDrag } from "./useTabDrag"

export default function DashboardTabs({ tabClass }: { tabClass: string }) {
  const dashboards = useWorkspace((s) => s.dashboards)
  const sheets = useWorkspace((s) => s.sheets)
  const renameDashboard = useWorkspace((s) => s.renameDashboard)
  const deleteDashboard = useWorkspace((s) => s.deleteDashboard)
  const moveDashboard = useWorkspace((s) => s.moveDashboard)
  const setSheetsHidden = useWorkspace((s) => s.setSheetsHidden)
  const [editingId, setEditingId] = useState<string | null>(null)
  const { overId, dragProps } = useTabDrag("dashboard", moveDashboard)

  return (
    <>
      {dashboards.map((dashboard, index) => {
        if (editingId === dashboard.id) {
          return (
            <RenameInput
              key={dashboard.id}
              name={dashboard.name}
              rename={(value) => renameDashboard(dashboard.id, value)}
              onDone={() => setEditingId(null)}
            />
          )
        }

        const sheetIds = sheetIdsOf(dashboard)
        const hiddenCount = sheets.filter((s) => s.hidden && sheetIds.includes(s.id)).length

        return (
          <ContextMenu key={dashboard.id}>
            <ContextMenuTrigger
              {...dragProps(dashboard.id, index)}
              className={cn(
                "flex h-full shrink-0 items-center",
                overId === dashboard.id && "shadow-[inset_2px_0_0_var(--brand)]"
              )}
            >
              <TabsTrigger
                value={dashboard.id}
                className={tabClass}
                onDoubleClick={() => setEditingId(dashboard.id)}
                title="Double-click to rename. Drag to move. Right-click for more."
              >
                <IconLayoutDashboard />
                <span className="max-w-40 truncate">{dashboard.name}</span>
              </TabsTrigger>
            </ContextMenuTrigger>
            {/* finalFocus off: see SheetTabs, focus return would close the rename box */}
            <ContextMenuContent className="w-48" finalFocus={false}>
              <ContextMenuItem onClick={() => setEditingId(dashboard.id)}>Rename</ContextMenuItem>
              <ContextMenuItem
                disabled={sheetIds.length === hiddenCount}
                onClick={() => setSheetsHidden(sheetIds, true)}
              >
                Hide all sheets
              </ContextMenuItem>
              <ContextMenuItem
                disabled={hiddenCount === 0}
                onClick={() => setSheetsHidden(sheetIds, false)}
              >
                Unhide all sheets
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem variant="destructive" onClick={() => deleteDashboard(dashboard.id)}>
                Delete
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        )
      })}
    </>
  )
}
