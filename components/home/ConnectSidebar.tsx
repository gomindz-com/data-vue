"use client";

// The Connect pane on the start page: files, servers (coming soon) and saved samples.

import { useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import Logo from "@/components/app/Logo";
import ThemeToggle from "@/components/app/ThemeToggle";
import { SAMPLES } from "@/lib/samples";
import { useImportFile } from "@/lib/useImportFile";
import { cn } from "@/lib/utils";

const FILES = [
  { label: "Microsoft Excel", accept: ".xlsx,.xls" },
  { label: "Text file", accept: ".csv" },
  { label: "JSON file", accept: ".json" },
];

const SERVERS = ["PostgreSQL", "MySQL", "Microsoft SQL Server", "Google BigQuery"];

const itemClass =
  "flex w-full items-center justify-between rounded-md px-3 py-1.5 text-left text-sm outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/40 disabled:pointer-events-none";

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <h3 className="px-1 pb-1 text-base font-light text-connect-foreground/60">{title}</h3>
      {children}
    </div>
  );
}

function FileItem({ label, accept }: { label: string; accept: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { importFile, loading } = useImportFile();
  return (
    <>
      <button type="button" className={itemClass} disabled={loading} onClick={() => inputRef.current?.click()}>
        {label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) importFile(file);
          e.target.value = "";
        }}
      />
    </>
  );
}

export default function ConnectSidebar() {
  const { importSample, loading } = useImportFile();

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col bg-connect text-connect-foreground">
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-7 px-4 py-5">
          <div className="px-1">
            <Logo />
          </div>

          <h2 className="px-1 text-3xl font-light">Connect</h2>

          <Group title="To a File">
            {FILES.map((f) => (
              <FileItem key={f.label} {...f} />
            ))}
          </Group>

          <Group title="To a Server">
            {SERVERS.map((name) => (
              <button key={name} type="button" disabled className={cn(itemClass, "opacity-55")}>
                <span className="truncate">{name}</span>
                <Badge variant="outline" className="border-white/25 text-[10px] text-connect-foreground/80">
                  Soon
                </Badge>
              </button>
            ))}
          </Group>

          <Group title="Saved Data Sources">
            {SAMPLES.map((s) => (
              <button
                key={s.file}
                type="button"
                className={itemClass}
                disabled={loading}
                onClick={() => importSample(s.file)}
              >
                Sample - {s.title}
              </button>
            ))}
          </Group>
        </div>
      </ScrollArea>
      <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-xs text-connect-foreground/60">
        Theme
        <span className="text-connect-foreground [&_button:hover]:bg-white/10 [&_button:hover]:text-connect-foreground">
          <ThemeToggle />
        </span>
      </div>
    </aside>
  );
}
