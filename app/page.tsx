import ConnectSidebar from "@/components/home/ConnectSidebar";
import DropZone from "@/components/home/DropZone";
import SampleCards from "@/components/home/SampleCards";

export default function StartPage() {
  return (
    <div className="flex min-h-screen">
      <ConnectSidebar />

      <main className="min-w-0 flex-1 bg-pane">
        <div className="mx-auto max-w-7xl space-y-12 p-6">
          <section className="space-y-4">
            <div className="flex items-end justify-between border-b pb-2">
              <h2 className="text-2xl font-light">Open</h2>
              <span className="text-sm text-muted-foreground">
                Your data stays in your browser
              </span>
            </div>
            <DropZone />
          </section>

          <section className="space-y-4">
            <div className="border-b pb-2">
              <h2 className="text-2xl font-light">Quick Start</h2>
            </div>
            <SampleCards />
          </section>
        </div>
      </main>
    </div>
  );
}
