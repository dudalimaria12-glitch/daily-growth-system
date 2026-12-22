import Link from "next/link";
import { monthTransactions, summarize } from "@/lib/data/finance";
import { monthInfo, todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/form";
import { LEDGERS } from "@/lib/options";
import { Card, linkCls } from "../ui";

/** Resumo do mês de um ou mais livros, com link para a tela de Finanças. */
export async function FinanceSummary({ ledgers }: { ledgers: (keyof typeof LEDGERS)[] }) {
  const ym = todayISO().slice(0, 7);
  const { first, last, label } = monthInfo(ym);
  const rows = await monthTransactions(first, last, ledgers);

  return (
    <>
      {ledgers.map((l) => {
        const s = summarize(rows.filter((r) => r.ledger === l));
        return (
          <Card
            key={l}
            title={`Finanças: ${LEDGERS[l]}`}
            eyebrow={label.charAt(0).toUpperCase() + label.slice(1)}
            action={
              <Link href={`/financas?livro=${l}`} className={`text-sm ${linkCls}`}>
                Abrir
              </Link>
            }
          >
            <div className="@container">
              <dl className="grid gap-2 text-sm @lg:grid-cols-3 @lg:gap-4">
                <Figure label="Receitas">{formatMoney(s.income)}</Figure>
                <Figure label="Despesas">{formatMoney(s.expense)}</Figure>
                <Figure label="Resultado" tone={s.result >= 0 ? "text-ok" : "text-danger"}>
                  {formatMoney(s.result)}
                </Figure>
              </dl>
            </div>
            {(s.pendingIn > 0 || s.pendingOut > 0) && (
              <p className="mt-3 text-note text-muted">
                A receber: {formatMoney(s.pendingIn)} · A pagar: {formatMoney(s.pendingOut)}
              </p>
            )}
          </Card>
        );
      })}
    </>
  );
}

function Figure({ label, tone = "", children }: { label: string; tone?: string; children: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 @lg:block">
      <dt className="text-muted">{label}</dt>
      <dd className={`text-lg font-bold tracking-tight ${tone}`}>{children}</dd>
    </div>
  );
}
