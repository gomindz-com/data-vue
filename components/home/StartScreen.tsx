"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getDb } from "@/lib/duckdb/db";
import { useImportFile } from "@/lib/useImportFile";
import ContinueCard from "./ContinueCard";
import DropZone from "./DropZone";
import HomeHeader from "./HomeHeader";
import OpenProgress from "./OpenProgress";
import SampleList from "./SampleList";
import ServerList from "./ServerList";

// One import hook for the whole page, so a sample click and a dropped file share one progress view
export default function StartScreen() {
  const router = useRouter();
  const { importFile, importSample, progress, loading } = useImportFile();

  // Warm both slow parts while the user decides: DuckDB's WASM (~3 s cold) and the
  // workbook route's code. A failed DuckDB start is reported by the import instead.
  useEffect(() => {
    getDb().catch(() => {});
    router.prefetch("/workbook");
  }, [router]);

  return (
    <div className="flex min-h-dvh flex-col bg-background lg:h-dvh">
      <HomeHeader />

      <main className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)]">
        <section className="flex min-h-[520px] p-4 sm:p-6">
          {progress ? (
            <div className="flex flex-1 items-center justify-center rounded-2xl border bg-card p-8">
              <OpenProgress progress={progress} />
            </div>
          ) : (
            <DropZone onFile={importFile} />
          )}
        </section>

        <aside className="flex min-h-0 flex-col gap-6 border-t bg-muted/40 p-4 sm:p-6 lg:border-t-0 lg:border-l">
          {!loading && <ContinueCard />}
          <SampleList onPick={importSample} disabled={loading} />
          <ServerList />
        </aside>
      </main>
    </div>
  );
}
