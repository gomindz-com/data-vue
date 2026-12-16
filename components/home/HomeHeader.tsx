import { IconLock } from "@tabler/icons-react";
import Logo from "@/components/app/Logo";
import ThemeToggle from "@/components/app/ThemeToggle";

export default function HomeHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b px-4 sm:px-6">
      <Logo />
      <div className="flex items-center gap-3">
        <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
          <IconLock className="size-3.5" />
          Your data stays in your browser
        </span>
        <ThemeToggle />
      </div>
    </header>
  );
}
