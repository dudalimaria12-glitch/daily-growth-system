import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { UserMenu } from "@/components/user-menu";
import { requireUser } from "@/lib/auth";
import { NAV_ITEMS, SETTINGS_ITEM } from "@/lib/nav";

export const metadata: Metadata = { title: "Mais" };

export default async function MaisPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader eyebrow="Menu" title="Todas as telas" />
      <ul className="grid gap-2 sm:grid-cols-2">
        {[...NAV_ITEMS, SETTINGS_ITEM].map(({ href, label, description, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-card transition hover:border-brand/40">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                <Icon aria-hidden size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{label}</p>
                <p className="truncate text-xs text-muted">{description}</p>
              </div>
              <ChevronRight aria-hidden size={16} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 rounded-2xl border border-line bg-surface p-4 shadow-card">
        <UserMenu user={user} />
      </div>
    </>
  );
}
