import Link from "next/link";
import { Mic, Plus, Search } from "lucide-react";
import { BottomTabs, SidebarNav } from "@/components/nav-links";
import { UserMenu } from "@/components/user-menu";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const supabase = await createClient();
  const { count } = await supabase
    .from("inbox_items")
    .select("id", { count: "exact", head: true })
    .is("processed_at", null)
    .is("deleted_at", null);
  const inboxCount = count ?? 0;

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[16.5rem_1fr]">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-3 focus:py-2">
        Pular para o conteúdo
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-5 border-r border-line bg-surface/60 px-3 py-5 md:flex">
        <Link href="/hoje" className="flex items-center gap-2.5 px-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" width={32} height={32} className="rounded-xl" />
          <span className="font-display text-xl font-medium tracking-tight">Duda OS</span>
        </Link>
        <Link
          href="/inbox"
          className="flex min-h-10 items-center gap-2 rounded-xl border border-dashed border-line px-3 text-sm text-muted transition hover:border-brand hover:text-brand"
        >
          <Plus size={16} aria-hidden /> Capturar algo…
        </Link>
        <form action="/buscar" role="search" className="relative -mt-2">
          <Search size={15} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input name="q" placeholder="Buscar…" aria-label="Buscar em tudo" className="min-h-10 w-full rounded-xl border border-line bg-bg/60 pr-3 pl-9 text-sm outline-none transition placeholder:text-muted/80 focus:border-brand focus:ring-4 focus:ring-brand/10" />
        </form>
        <SidebarNav inboxCount={inboxCount} />
        <div className="rounded-2xl border border-line bg-surface p-3">
          <UserMenu user={user} />
        </div>
      </aside>

      <div className="min-w-0">
        <header
          className="sticky top-0 z-10 flex items-center justify-between border-b border-line/70 bg-bg/85 px-4 py-2.5 backdrop-blur-xl md:hidden"
          style={{ paddingTop: "max(0.625rem, env(safe-area-inset-top))" }}
        >
          <Link href="/hoje" className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" width={28} height={28} className="rounded-lg" />
            <span className="font-display text-lg font-medium">Duda OS</span>
          </Link>
          <div className="flex items-center gap-2">
          <Link href="/buscar" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-fg" aria-label="Buscar">
            <Search size={18} aria-hidden />
          </Link>
          <Link href="/ideias?gravar=1" className="grid size-10 place-items-center rounded-full bg-brand text-on-brand shadow-sm" aria-label="Gravar uma ideia">
            <Mic size={18} aria-hidden />
          </Link>
          <Link href="/inbox" className="relative flex min-h-10 items-center gap-1.5 rounded-full bg-fg px-3.5 text-sm font-semibold text-bg" aria-label={`Capturar na Inbox (${inboxCount} itens)`}>
            <Plus size={16} aria-hidden /> Inbox
            {inboxCount > 0 && (
              <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-on-brand">{inboxCount}</span>
            )}
          </Link>
          </div>
        </header>
        <main id="conteudo" className="mx-auto w-full max-w-6xl px-4 pt-6 pb-32 md:px-10 md:pt-10 md:pb-14">
          {children}
        </main>
      </div>

      <BottomTabs />
    </div>
  );
}
