"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MOBILE_TABS, NAV_ITEMS, SETTINGS_ITEM } from "@/lib/nav";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-1 flex-col gap-1">
      {[...NAV_ITEMS, SETTINGS_ITEM].map(({ href, label, icon: Icon }, i) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={[
              "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
              i === NAV_ITEMS.length ? "mt-auto" : "",
              active
                ? "bg-brand-soft font-medium text-brand"
                : "text-muted hover:bg-surface-2 hover:text-fg",
            ].join(" ")}
          >
            <Icon aria-hidden size={18} strokeWidth={active ? 2.2 : 1.8} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomTabs() {
  const pathname = usePathname();
  const moreActive =
    pathname === "/mais" ||
    ![...MOBILE_TABS.slice(0, 4)].some((t) => isActive(pathname, t.href));

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 backdrop-blur md:hidden"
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
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]",
                  active ? "font-medium text-brand" : "text-muted",
                ].join(" ")}
              >
                <Icon aria-hidden size={22} strokeWidth={active ? 2.2 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
