"use client"

// The + button after the sheet tabs. It sits outside the scrolling tab strip, so it
// stays visible however many sheets there are.

import { IconTablePlus } from "@tabler/icons-react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useWorkspace } from "@/store/useWorkspace"

export default function NewSheetButton({ onOpenSheet }: { onOpenSheet: () => void }) {
  const addSheet = useWorkspace((s) => s.addSheet)
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label="New worksheet"
            onClick={() => {
              addSheet()
              onOpenSheet()
            }}
            className="grid h-full w-9 shrink-0 place-items-center border-r text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
          />
        }
      >
        <IconTablePlus className="size-4" />
      </TooltipTrigger>
      <TooltipContent>New worksheet</TooltipContent>
    </Tooltip>
  )
}
