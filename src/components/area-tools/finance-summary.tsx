import Link from "next/link";
import { monthTransactions, summarize } from "@/lib/data/finance";
import { monthInfo, todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/form";
import { LEDGERS } from "@/lib/options";
import { Card } from "../ui";
import { Stat } from "./study";

/** Resumo do mês de um ou mais livros, com link para a tela de Finanças. */
export async function FinanceSummary({ ledgers }: { ledgers: (keyof typeof LEDGERS)[] }) {
  const ym = todayISO().slice(0, 7);
  const { first, last, label } = monthInfo(ym);
  const rows = await monthTransactions(first, last, ledgers);

  return (
    <div className="grid gap-3">
      {ledgers.map((l) => {
        const s = summarize(rows.filter((r) => r.ledger === l));
        return (
          <Card
            key={l}
            title={`${LEDGERS[l]} · ${label}`}
            action={
              <Link href={`/financas?livro=${l}`} className="text-sm text-brand">
                Abrir →
              </Link>
            }
          >
            <div className="grid grid-cols-3 gap-2">
              <Stat label="Receitas" value={formatMoney(s.income)} />
              <Stat label="Despesas" value={formatMoney(s.expense)} />
              <Stat label="Resultado" value={formatMoney(s.result)} tone={s.result >= 0 ? "ok" : "danger"} />
            </div>
            {(s.pendingIn > 0 || s.pendingOut > 0) && (
              <p className="mt-2 text-xs text-muted">
                A receber: {formatMoney(s.pendingIn)} · A pagar: {formatMoney(s.pendingOut)}
              </p>
            )}
          </Card>
        );
      })}
    </div>
  );
}
