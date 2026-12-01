import Link from "next/link";
import { IconChartBar } from "@tabler/icons-react";
import { APP_NAME } from "@/lib/config";

export default function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <span className="grid size-7 place-items-center rounded-md bg-brand text-brand-foreground">
        <IconChartBar className="size-4" stroke={2.25} />
      </span>
      <span className="font-semibold tracking-tight">{APP_NAME}</span>
    </Link>
  );
}
