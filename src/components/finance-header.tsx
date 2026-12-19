import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { LEDGERS } from "@/lib/options";
import type { Ledger } from "@/lib/finance/view";

const SECTIONS = [
  { path: "/financas", label: "Visão geral" },
  { path: "/financas/lancamentos", label: "Lançamentos" },
  { path: "/financas/contas", label: "Contas e dívidas" },
  { path: "/financas/impostos", label: "Impostos" },
] as const;

/** Cabeçalho comum das telas de Finanças: mês, seção e livro. */
export function FinanceHeader({
  section,
  ledger,
  ym,
  label,
  prev,
  next,
  showLedgers = true,
  showMonth = true,
  title,
}: {
  title?: string;
  section: (typeof SECTIONS)[number]["path"];
  ledger: Ledger;
  ym: string;
  label: string;
  prev: string;
  next: string;
  showLedgers?: boolean;
  showMonth?: boolean;
}) {
  const url = (path: string, extra: Record<string, string> = {}) =>
    `${path}?${new URLSearchParams({ livro: ledger, mes: ym, ...extra }).toString()}`;
  const arrow = "grid size-9 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-fg";

  return (
    <>
      <PageHeader
        eyebrow="Finanças"
        title={title ?? label.charAt(0).toUpperCase() + label.slice(1)}
        subtitle="Seu dinheiro, seus impostos e seus negócios, cada um no seu livro."
        action={
          showMonth ? (
            <div className="flex items-center rounded-2xl border border-line bg-surface p-1 shadow-card">
              <Link href={url(section, { mes: prev })} className={arrow} aria-label="Mês anterior">
                <ChevronLeft size={18} aria-hidden />
              </Link>
              <Link href={`${section}?livro=${ledger}`} className="rounded-xl px-2.5 py-1.5 text-sm font-medium hover:bg-surface-2">
                Hoje
              </Link>
              <Link href={url(section, { mes: next })} className={arrow} aria-label="Próximo mês">
                <ChevronRight size={18} aria-hidden />
              </Link>
            </div>
          ) : undefined
        }
      />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Seções de Finanças" className="flex gap-1 overflow-x-auto border-b border-line">
          {SECTIONS.map((s) => {
            const on = s.path === section;
            return (
              <Link
                key={s.path}
                href={url(s.path)}
                aria-current={on ? "page" : undefined}
                className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition ${on ? "border-brand font-semibold text-fg" : "border-transparent text-muted hover:text-fg"}`}
              >
                {s.label}
              </Link>
            );
          })}
        </nav>
        {showLedgers && (
          <nav aria-label="Livro" className="flex gap-1 overflow-x-auto">
            {(Object.keys(LEDGERS) as Ledger[]).map((l) => (
              <Link
                key={l}
                href={url(section, { livro: l })}
                aria-current={l === ledger ? "page" : undefined}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${l === ledger ? "border-brand bg-brand text-on-brand" : "border-line bg-surface text-muted hover:text-fg"}`}
              >
                {LEDGERS[l]}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </>
  );
}
