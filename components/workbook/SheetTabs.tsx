"use client"

// The worksheet tabs in the bottom bar: one per sheet, right-click for Rename,
// Duplicate and Delete, double-click to rename in place.

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { IconChartBar } from "@tabler/icons-react"
import { TabsTrigger } from "@/components/ui/tabs"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import { useWorkspace } from "@/store/useWorkspace"

// In-place rename for sheet and dashboard tabs. `rename` returns false for a blank or taken name.
export function RenameInput({
  name,
  rename,
  onDone,
}: {
  name: string
  rename: (value: string) => boolean
  onDone: () => void
}) {
  const cancelled = useRef(false)

  function save(value: string) {
    if (cancelled.current) return
    if (!rename(value)) {
      toast.error(
        value.trim() === ""
          ? "A name can't be empty."
          : `A sheet or dashboard named "${value.trim()}" already exists.`
      )
    }
    onDone()
  }

  return (
    <input
      autoFocus
      defaultValue={name}
      aria-label={`Rename ${name}`}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => save(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur()
        if (e.key === "Escape") {
          cancelled.current = true
          onDone()
        }
      }}
      className="h-full w-32 border-r bg-background px-3 text-[13px] ring-2 ring-brand outline-none ring-inset"
    />
  )
}

export default function SheetTabs({
  tabClass,
  onOpenSheet,
}: {
  tabClass: string
  onOpenSheet: () => void // leave the Data Source page
}) {
  const sheets = useWorkspace((s) => s.sheets)
  const activeSheetId = useWorkspace((s) => s.activeSheetId)
  const activeDashboardId = useWorkspace((s) => s.activeDashboardId)
  const dashboardCount = useWorkspace((s) => s.dashboards.length)
  const duplicateSheet = useWorkspace((s) => s.duplicateSheet)
  const deleteSheet = useWorkspace((s) => s.deleteSheet)
  const renameSheet = useWorkspace((s) => s.renameSheet)
  const [editingId, setEditingId] = useState<string | null>(null)

  // A new or reopened tab (sheet or dashboard) may sit past the edge of a long strip: bring it into view
  useEffect(() => {
    document
      .querySelector("[role=tab][aria-selected=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [activeSheetId, activeDashboardId, sheets.length, dashboardCount])

  return (
    <>
      {sheets.map((sheet) =>
        editingId === sheet.id ? (
          <RenameInput
            key={sheet.id}
            name={sheet.name}
            rename={(value) => renameSheet(sheet.id, value)}
            onDone={() => setEditingId(null)}
          />
        ) : (
          <ContextMenu key={sheet.id}>
            <ContextMenuTrigger className="flex h-full shrink-0">
              <TabsTrigger
                value={sheet.id}
                className={tabClass}
                onDoubleClick={() => setEditingId(sheet.id)}
                title="Double-click to rename. Right-click for more."
              >
                <IconChartBar />
                <span className="max-w-40 truncate">{sheet.name}</span>
              </TabsTrigger>
            </ContextMenuTrigger>
            {/* finalFocus off: returning focus to the last-focused tab would steal it from the
                rename box (closing it) and could switch sheets */}
            <ContextMenuContent className="w-44" finalFocus={false}>
              <ContextMenuItem onClick={() => setEditingId(sheet.id)}>
                Rename
              </ContextMenuItem>
              <ContextMenuItem
                onClick={() => {
                  duplicateSheet(sheet.id)
                  onOpenSheet()
                }}
              >
                Duplicate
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
      )}
    </>
  )
}
