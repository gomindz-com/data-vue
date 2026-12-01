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
import type { Sheet } from "@/lib/spec"

function RenameInput({ sheet, onDone }: { sheet: Sheet; onDone: () => void }) {
  const renameSheet = useWorkspace((s) => s.renameSheet)
  const cancelled = useRef(false)

  function save(value: string) {
    if (cancelled.current) return
    if (!renameSheet(sheet.id, value)) {
      toast.error(
        value.trim() === ""
          ? "A sheet name can't be empty."
          : `A sheet named "${value.trim()}" already exists.`
      )
    }
    onDone()
  }

  return (
    <input
      autoFocus
      defaultValue={sheet.name}
      aria-label={`Rename ${sheet.name}`}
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
  const duplicateSheet = useWorkspace((s) => s.duplicateSheet)
  const deleteSheet = useWorkspace((s) => s.deleteSheet)
  const [editingId, setEditingId] = useState<string | null>(null)

  // A new or reopened sheet may sit past the edge of a long strip: bring its tab into view
  useEffect(() => {
    document
      .querySelector("[role=tab][aria-selected=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [activeSheetId, sheets.length])

  return (
    <>
      {sheets.map((sheet) =>
        editingId === sheet.id ? (
          <RenameInput
            key={sheet.id}
            sheet={sheet}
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
