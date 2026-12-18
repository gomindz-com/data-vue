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
            className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        }
      >
        <IconHome className="size-4" />
      </TooltipTrigger>
      <TooltipContent>Start page</TooltipContent>
    </Tooltip>
  );
}
