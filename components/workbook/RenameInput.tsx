"use client"

import { useRef } from "react"
import { toast } from "sonner"

// In-place rename for sheet and dashboard tabs. `rename` returns false for a blank or taken name.
export default function RenameInput({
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
