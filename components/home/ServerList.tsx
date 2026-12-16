import { IconDatabase } from "@tabler/icons-react";

const SERVERS = ["PostgreSQL", "MySQL", "SQL Server", "BigQuery"];

// Database connectors aren't built yet; listed so users know they're coming
export default function ServerList() {
  return (
    <div className="mt-auto space-y-3">
      <p className="flex items-center gap-2 text-sm font-medium">
        <IconDatabase className="size-4 text-muted-foreground" />
        Databases
        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
          Coming soon
        </span>
      </p>
      <ul className="flex flex-wrap gap-2">
        {SERVERS.map((name) => (
          <li
            key={name}
            className="rounded-md border border-dashed bg-background/70 px-2.5 py-1 text-xs text-muted-foreground"
          >
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
