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
      <ul className="grid gap-px overflow-hidden rounded-3xl bg-line lg:grid-cols-2">
        {[...NAV_ITEMS, SETTINGS_ITEM].map(({ href, label, description, icon: Icon }) => (
          <li key={href} className="min-w-0 bg-surface lg:last:odd:col-span-2">
            <Link href={href} className="flex min-h-16 items-center gap-3.5 px-4 py-3 transition-colors -outline-offset-2 hover:bg-brand-soft sm:px-5">
              <Icon aria-hidden size={21} strokeWidth={1.9} className="shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{label}</p>
                <p className="text-sm text-pretty text-muted">{description}</p>
              </div>
              <ChevronRight aria-hidden size={18} className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-3xl bg-surface p-4 sm:px-5">
        <UserMenu user={user} />
      </div>
    </>
  );
}
