"use client"

// The worksheet tabs in the bottom bar: one per sheet, right-click for Rename, Duplicate,
// Hide and Delete, double-click to rename in place, drag to reorder.

import { useEffect, useState } from "react"
import { IconChartBar } from "@tabler/icons-react"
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

export default function SheetTabs({
  tabClass,
  onOpenSheet,
}: {
  tabClass: string
  onOpenSheet: () => void // leave the Data Source page
}) {
  const sheets = useWorkspace((s) => s.sheets)
  const dashboards = useWorkspace((s) => s.dashboards)
  const activeSheetId = useWorkspace((s) => s.activeSheetId)
  const activeDashboardId = useWorkspace((s) => s.activeDashboardId)
  const duplicateSheet = useWorkspace((s) => s.duplicateSheet)
  const deleteSheet = useWorkspace((s) => s.deleteSheet)
  const renameSheet = useWorkspace((s) => s.renameSheet)
  const moveSheet = useWorkspace((s) => s.moveSheet)
  const setSheetsHidden = useWorkspace((s) => s.setSheetsHidden)
  const [editingId, setEditingId] = useState<string | null>(null)
  const { overId, dragProps } = useTabDrag("sheet", moveSheet)

  // A new or reopened tab (sheet or dashboard) may sit past the edge of a long strip: bring it into view
  useEffect(() => {
    document
      .querySelector("[role=tab][aria-selected=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [activeSheetId, activeDashboardId, sheets.length, dashboards.length])

  const onDashboards = new Set(dashboards.flatMap((d) => sheetIdsOf(d)))

  return (
    <>
      {sheets.map((sheet, index) => {
        // A hidden sheet opened from a dashboard still shows its tab while it is on screen
        const isOnScreen = sheet.id === activeSheetId && activeDashboardId === null
        const isHidden = sheet.hidden && onDashboards.has(sheet.id) && !isOnScreen
        if (isHidden) return null

        if (editingId === sheet.id) {
          return (
            <RenameInput
              key={sheet.id}
              name={sheet.name}
              rename={(value) => renameSheet(sheet.id, value)}
              onDone={() => setEditingId(null)}
            />
          )
        }

        return (
          <ContextMenu key={sheet.id}>
            <ContextMenuTrigger
              {...dragProps(sheet.id, index)}
              className={cn(
                "flex h-full shrink-0 items-center",
                overId === sheet.id && "shadow-[inset_2px_0_0_var(--brand)]"
              )}
            >
              <TabsTrigger
                value={sheet.id}
                className={tabClass}
                onDoubleClick={() => setEditingId(sheet.id)}
                title="Double-click to rename. Drag to move. Right-click for more."
              >
                <IconChartBar />
                <span className="max-w-40 truncate">{sheet.name}</span>
              </TabsTrigger>
            </ContextMenuTrigger>
            {/* finalFocus off: returning focus to the last-focused tab would steal it from the
                rename box (closing it) and could switch sheets */}
            <ContextMenuContent className="w-52" finalFocus={false}>
              <ContextMenuItem onClick={() => setEditingId(sheet.id)}>Rename</ContextMenuItem>
              <ContextMenuItem
                onClick={() => {
                  duplicateSheet(sheet.id)
                  onOpenSheet()
                }}
              >
                Duplicate
              </ContextMenuItem>
              <ContextMenuItem
                disabled={!onDashboards.has(sheet.id)}
                onClick={() => setSheetsHidden([sheet.id], true)}
              >
                {onDashboards.has(sheet.id) ? "Hide sheet" : "Hide sheet (add it to a dashboard first)"}
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem
                variant="destructive"
                disabled={sheets.length === 1}
                onClick={() => deleteSheet(sheet.id)}
              >
                Delete
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        )
      })}
    </>
  )
}
