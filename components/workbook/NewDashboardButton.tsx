"use client"

// The new-dashboard button after the sheet + button, outside the scrolling tab strip

import { IconLayoutDashboard } from "@tabler/icons-react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useWorkspace } from "@/store/useWorkspace"

export default function NewDashboardButton({ onOpen }: { onOpen: () => void }) {
  const addDashboard = useWorkspace((s) => s.addDashboard)
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label="New dashboard"
            onClick={() => {
              addDashboard()
              onOpen()
            }}
            className="grid h-full w-9 shrink-0 place-items-center border-r text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
          />
        }
      >
        <IconLayoutDashboard className="size-4" />
      </TooltipTrigger>
      <TooltipContent>New dashboard</TooltipContent>
    </Tooltip>
  )
}
