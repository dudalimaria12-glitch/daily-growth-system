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
          "flex min-h-(--row) shrink-0 items-center gap-3 rounded-lg px-3 text-sm transition-colors -outline-offset-2",
          active ? "bg-on-sea font-semibold text-[#05403e]" : "text-on-sea hover:bg-sea-2",
        ].join(" ")}
      >
        <Icon aria-hidden size={18} strokeWidth={active ? 2.2 : 1.8} />
        <span className="flex-1">{label}</span>
        {href === "/inbox" && inboxCount > 0 && (
          <span className="rounded-md bg-kite-air px-1.5 text-xs leading-5 font-bold text-on-kite-air">{inboxCount}</span>
        )}
      </Link>
    );
  };
  return (
    <nav aria-label="Principal" className="-mx-1 flex min-h-0 flex-1 flex-col gap-[calc(0.5rem+var(--slack)*0.5)] px-1 [@media(max-height:42.9rem)_and_(pointer:fine)]:gap-1">
      {/* Só os grupos rolam: Configurações fica sempre à vista, mesmo em janela muito baixa. */}
      <div className="side-menu-scroll -mx-1 flex min-h-0 flex-1 flex-col gap-[inherit] overflow-y-auto px-1">
        {NAV_GROUPS.map((g) => (
          <div key={g.label} role="group" aria-label={g.label} className="grid gap-[calc(var(--slack)*0.125)]">
            <p aria-hidden className="px-3 pb-[calc(var(--slack)*0.25)] text-sm text-on-sea-muted [@media(max-height:42.9rem)_and_(pointer:fine)]:hidden">
              {g.label}
            </p>
            {g.items.map(link)}
          </div>
        ))}
      </div>
      {link(SETTINGS_ITEM)}
    </nav>
  );
}

export function BottomTabs() {
  const pathname = usePathname();
  const moreActive = pathname === "/mais" || !MOBILE_TABS.slice(0, 4).some((t) => isActive(pathname, t.href));

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {MOBILE_TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/mais" ? moreActive : isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex min-h-16 flex-col items-center justify-center gap-1 text-[min(0.75rem,3.75vw,17px)] leading-[1.35] whitespace-nowrap transition-colors -outline-offset-4",
                  active ? "font-bold text-brand" : "text-muted",
                ].join(" ")}
              >
                <span className={`grid h-[28px] w-[48px] place-items-center rounded-lg transition-colors ${active ? "bg-brand-soft" : ""}`}>
                  <Icon aria-hidden size={21} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
