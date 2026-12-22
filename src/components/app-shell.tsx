import { Link, useMatchRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";
import { UserButton } from "@/lib/auth/gates";
import { cn } from "@/lib/cn";

const LINKS = [
  { to: "/app", label: "Dashboard", exact: true },
  { to: "/app/profile", label: "Profile", exact: false },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const match = useMatchRoute();
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <Link to="/app" className="rounded-full" aria-label="TaskFlow dashboard">
            <Wordmark />
          </Link>
          <nav className="ml-2 flex items-center gap-1" aria-label="Workspace">
            {LINKS.map((link) => {
              const active = Boolean(match({ to: link.to, fuzzy: !link.exact }));
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={cn(
                    "inline-flex h-10 items-center rounded-full px-3 text-sm",
                    active ? "bg-pine-soft text-fg" : "text-muted hover:text-fg",
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <div className="hidden max-w-56 sm:block">
              <UserButton />
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-8 w-48 animate-pulse rounded-full bg-bg-2" />
      <div className="grid gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-3xl bg-bg-2" />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded-3xl bg-bg-2" />
    </div>
  );
}
