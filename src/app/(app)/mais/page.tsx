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
      <PageHeader title="Todas as telas" />
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {[...NAV_ITEMS, SETTINGS_ITEM].map(({ href, label, description, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
              <Icon aria-hidden size={20} className="text-brand" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{label}</p>
                <p className="truncate text-xs text-muted">{description}</p>
              </div>
              <ChevronRight aria-hidden size={16} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 rounded-2xl border border-line bg-surface p-4">
        <UserMenu user={user} />
      </div>
    </>
  );
}
