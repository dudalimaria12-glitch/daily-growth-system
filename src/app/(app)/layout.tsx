import Link from "next/link";
import { BottomTabs, SidebarNav } from "@/components/nav-links";
import { UserMenu } from "@/components/user-menu";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-line bg-surface px-3 py-5 md:flex">
        <Link href="/hoje" className="flex items-center gap-2 px-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" width={28} height={28} className="rounded-lg" />
          <span className="font-semibold">Duda OS</span>
        </Link>
        <SidebarNav />
        <div className="border-t border-line px-1 pt-4">
          <UserMenu user={user} />
        </div>
      </aside>

      <div className="min-w-0">
        <main
          id="conteudo"
          className="mx-auto w-full max-w-3xl px-4 pt-6 pb-28 md:px-8 md:pt-10 md:pb-12"
          style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}
        >
          {children}
        </main>
      </div>

      <BottomTabs />
    </div>
  );
}
