"use client";

import { BookOpen, Database, Plus, SearchCode } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Ask", icon: SearchCode },
  { href: "/bugs", label: "Index", icon: Database },
  { href: "/bugs/new", label: "Log Bug", icon: Plus },
  { href: "/relearn", label: "Relearn", icon: BookOpen },
];

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[220px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <div className="flex h-14 items-center border-b border-sidebar-border px-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-foreground"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] border border-primary/50 bg-primary/15 font-mono text-xs font-bold text-primary">
              d
            </span>
            <span>DejaBug</span>
          </Link>
        </div>

        <nav className="flex-1 space-y-0.5 p-2.5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/"
                ? pathname === "/"
                : href === "/bugs"
                  ? pathname === "/bugs" ||
                    (pathname.startsWith("/bugs/") && pathname !== "/bugs/new")
                  : pathname === href;

            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "group relative flex items-center gap-2.5 rounded-[4px] px-3 py-2 text-[13px] transition-colors",
                  active
                    ? "bg-sidebar-accent font-medium text-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                )}
              >
                {active ? (
                  <span className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-r bg-primary" />
                ) : null}
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-primary" : "text-muted-foreground/80",
                  )}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-verified" />
            <span>Local Workspace</span>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 border-b border-sidebar-border bg-sidebar/95 backdrop-blur md:hidden">
        <div className="flex h-12 items-center justify-between px-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold text-foreground"
          >
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] border border-primary/50 bg-primary/15 font-mono text-[11px] font-bold text-primary">
              d
            </span>
            DejaBug
          </Link>
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active =
                href === "/"
                  ? pathname === "/"
                  : href === "/bugs"
                    ? pathname === "/bugs" ||
                      (pathname.startsWith("/bugs/") &&
                        pathname !== "/bugs/new")
                    : pathname === href;

              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-xs",
                    active
                      ? "bg-sidebar-accent font-medium text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
    </>
  );
}
