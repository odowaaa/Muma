import { UserButton } from "@clerk/nextjs";
import { ThemeToggle } from "./theme-toggle";

export function Topbar({ title }: { title?: string }) {
  return (
    <header className="flex h-16 items-center justify-between border-b bg-background px-6">
      <h1 className="text-xl font-semibold">{title ?? ""}</h1>
      <div className="flex items-center gap-3">
        <ThemeToggle />
        <UserButton afterSignOutUrl="/sign-in" />
      </div>
    </header>
  );
}
