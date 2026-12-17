"use client";

import { useRouter } from "next/navigation";
import { IconHome } from "@tabler/icons-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export default function HomeTabButton() {
  const router = useRouter();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label="Start page"
            onClick={() => router.push("/")}
            className="grid h-full w-9 shrink-0 place-items-center border-r text-muted-foreground hover:bg-muted hover:text-foreground"
          />
        }
      >
        <IconHome className="size-4" />
      </TooltipTrigger>
      <TooltipContent>Start page</TooltipContent>
    </Tooltip>
  );
}
