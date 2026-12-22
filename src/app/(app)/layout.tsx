import Link from "next/link";
import { ListChecks, Mic, Plus, Search } from "lucide-react";
import { Logo } from "@/components/kite";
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
    <div className="min-h-dvh md:grid md:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a
        href="#conteudo"
        className="fixed top-2 left-2 z-50 -translate-y-24 rounded-xl bg-sun px-4 py-3 font-semibold text-on-sun transition-transform focus:translate-y-0"
      >
        Pular para o conteúdo
      </a>
      <aside className="side-menu on-sea sticky top-0 hidden h-dvh flex-col gap-[calc(0.625rem+var(--slack)*0.625)] bg-sea px-3 pt-[calc(0.75rem+var(--slack)*0.75)] pb-[calc(0.5rem+var(--slack)*0.5)] text-on-sea md:flex">
        <div className="mx-1 flex items-center justify-between gap-2">
          <Link href="/hoje" className="w-fit rounded-lg px-2">
            <Logo />
          </Link>
          <Link href="/buscar" className="grid size-10 place-items-center rounded-lg text-on-sea-muted transition-colors hover:bg-sea-2 hover:text-on-sea" aria-label="Buscar em tudo" title="Buscar em tudo">
            <Search size={19} aria-hidden />
          </Link>
        </div>
        <Link
          href="/inbox"
          className="mx-1 flex min-h-[calc(2.375rem+var(--slack)*0.375)] shrink-0 items-center justify-center gap-2 rounded-xl bg-kite-air px-3 text-sm font-bold text-on-kite-air transition-colors hover:bg-kite-air-strong"
        >
          <Plus size={18} aria-hidden /> Capturar
        </Link>
        <SidebarNav inboxCount={inboxCount} />
        <div className="border-t border-sea-2 px-2 pt-[calc(0.5rem+var(--slack)*0.5)]">
          <UserMenu user={user} onSea />
        </div>
      </aside>

      <div className="min-w-0">
        <header
          className="on-sea sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-2 bg-sea px-4 pb-2 text-on-sea max-[379px]:px-3 md:hidden"
          style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}
        >
          <Link href="/hoje" className="rounded-lg py-2" aria-label="Duda OS, ir para Hoje">
            <Logo className="max-[345px]:[&>span]:hidden" />
          </Link>
          <div className="flex items-center gap-1 max-[379px]:gap-0">
            <Link href="/afazeres?gravar=1" className="grid size-[44px] place-items-center rounded-xl transition-colors hover:bg-sea-2" aria-label="Falar afazeres" title="Falar afazeres">
              <ListChecks size={21} aria-hidden />
            </Link>
            <Link href="/ideias?gravar=1" className="grid size-[44px] place-items-center rounded-xl transition-colors hover:bg-sea-2" aria-label="Gravar uma ideia" title="Gravar uma ideia">
              <Mic size={21} aria-hidden />
            </Link>
            <Link
              href="/inbox"
              className="ml-1 flex min-h-11 items-center gap-1.5 rounded-xl bg-kite-air px-3 text-sm font-bold text-on-kite-air"
              aria-label={`Capturar na Inbox (${inboxCount} ${inboxCount === 1 ? "item" : "itens"})`}
            >
              <Plus size={17} aria-hidden /> Inbox
              {inboxCount > 0 && <span>{inboxCount}</span>}
            </Link>
          </div>
        </header>
        <main id="conteudo" className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 md:px-8 md:pt-8 md:pb-14 lg:px-10">
          {children}
        </main>
      </div>

      <BottomTabs />
    </div>
  );
}
