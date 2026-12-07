"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isPublicPath } from "@/lib/supabase/proxy";

const NAV_ITEMS = [
  { href: "/today", label: "오늘" },
  { href: "/ingest", label: "새 글" },
  { href: "/review", label: "복습" },
  { href: "/archive", label: "기록" },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  if (!pathname || isPublicPath(pathname)) return null;

  return (
    <nav
      aria-label="주요 메뉴"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-2xl grid-cols-4 px-2">
        {NAV_ITEMS.map((item) => {
          const active =
            pathname === item.href ||
            (item.href === "/today" && pathname.startsWith("/articles/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className={`flex min-h-13 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors ${
                active ? "text-accent font-semibold" : "text-muted hover:text-foreground"
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`h-1 w-1 rounded-full transition-opacity ${
                  active ? "bg-accent opacity-100" : "opacity-0"
                }`}
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
