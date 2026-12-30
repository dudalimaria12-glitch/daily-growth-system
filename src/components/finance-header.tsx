import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { TabStrip } from "@/components/tab-strip";
import { PeriodNav } from "@/components/ui";
import { LEDGERS } from "@/lib/options";
import type { Ledger } from "@/lib/finance/view";

const SECTIONS = [
  { path: "/financas", label: "Visão geral" },
  { path: "/financas/lancamentos", label: "Lançamentos" },
  { path: "/financas/plantoes", label: "Plantões" },
  { path: "/financas/fixos", label: "Gastos fixos" },
  { path: "/financas/contas", label: "Contas e dívidas" },
  { path: "/financas/impostos", label: "Impostos" },
  { path: "/financas/wishlist", label: "Wishlist" },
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
  title = "Finanças",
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

  return (
    <>
      <PageHeader
        title={title}
        subtitle={
          <>
            {showMonth && <strong className="font-semibold text-fg">{label.charAt(0).toUpperCase() + label.slice(1)}. </strong>}
            Seu dinheiro, seus impostos e seus negócios, cada um no seu livro.
          </>
        }
        action={
          showMonth ? (
            <PeriodNav
              prev={url(section, { mes: prev })}
              current={`${section}?livro=${ledger}`}
              next={url(section, { mes: next })}
              unit={["Mês anterior", "Próximo mês"]}
            />
          ) : undefined
        }
      />
      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <TabStrip aria-label="Seções de Finanças" current={section} className="gap-1 border-b border-line">
          {SECTIONS.map((s) => {
            const on = s.path === section;
            return (
              <Link
                key={s.path}
                href={url(s.path)}
                aria-current={on ? "page" : undefined}
                className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm transition-colors -outline-offset-2 ${on ? "border-brand font-bold text-brand" : "border-transparent text-muted hover:text-fg"}`}
              >
                {s.label}
              </Link>
            );
          })}
        </TabStrip>
        {showLedgers && (
          <TabStrip aria-label="Livro" current={ledger} className="gap-1">
            {(Object.keys(LEDGERS) as Ledger[]).map((l) => (
              <Link
                key={l}
                href={url(section, { livro: l })}
                aria-current={l === ledger ? "page" : undefined}
                className={`whitespace-nowrap inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold transition-colors -outline-offset-2 ${l === ledger ? "bg-brand text-on-brand" : "bg-surface text-muted hover:text-brand"}`}
              >
                {LEDGERS[l]}
              </Link>
            ))}
          </TabStrip>
        )}
      </div>
    </>
  );
}
