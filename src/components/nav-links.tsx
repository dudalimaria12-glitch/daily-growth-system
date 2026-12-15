"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MOBILE_TABS, NAV_GROUPS, SETTINGS_ITEM } from "@/lib/nav";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav({ inboxCount = 0 }: { inboxCount?: number }) {
  const pathname = usePathname();
  const link = ({ href, label, icon: Icon }: (typeof NAV_GROUPS)[number]["items"][number]) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={[
          "group flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm transition",
          active ? "bg-fg text-bg font-semibold shadow-card" : "text-muted hover:bg-surface-2 hover:text-fg",
        ].join(" ")}
      >
        <Icon aria-hidden size={18} strokeWidth={active ? 2.2 : 1.8} />
        <span className="flex-1">{label}</span>
        {href === "/inbox" && inboxCount > 0 && (
          <span className={`rounded-full px-1.5 text-[11px] font-bold tabular-nums ${active ? "bg-bg/20" : "bg-brand-soft text-brand"}`}>{inboxCount}</span>
        )}
      </Link>
    );
  };
  return (
    <nav aria-label="Principal" className="flex flex-1 flex-col gap-5 overflow-y-auto">
      {NAV_GROUPS.map((g) => (
        <div key={g.label} className="grid gap-0.5">
          <p className="px-3 pb-1 text-[10px] font-bold tracking-[0.16em] text-muted/80 uppercase">{g.label}</p>
          {g.items.map(link)}
        </div>
      ))}
      <div className="mt-auto grid">{link(SETTINGS_ITEM)}</div>
    </nav>
  );
}

export function BottomTabs() {
  const pathname = usePathname();
  const moreActive = pathname === "/mais" || !MOBILE_TABS.slice(0, 4).some((t) => isActive(pathname, t.href));

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-3 bottom-3 z-20 rounded-3xl border border-line bg-surface/90 shadow-[0_10px_30px_-10px_rgb(0_0_0/0.25)] backdrop-blur-xl md:hidden"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 p-1">
        {MOBILE_TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/mais" ? moreActive : isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] transition",
                  active ? "bg-brand-soft font-semibold text-brand" : "text-muted",
                ].join(" ")}
              >
                <Icon aria-hidden size={21} strokeWidth={active ? 2.2 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
