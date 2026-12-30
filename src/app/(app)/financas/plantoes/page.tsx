import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { RankBars } from "@/components/charts";
import { FinanceHeader } from "@/components/finance-header";
import { doneBtnCls } from "@/components/sheet";
import { ShiftImport } from "@/components/shift-import";
import { SubmitButton } from "@/components/submit-button";
import { Badge, Card, Empty, linkCls, Stat, Stats } from "@/components/ui";
import { toggleTransactionStatus } from "@/lib/actions/finance";
import { monthTransactions } from "@/lib/data/finance";
import { shortDate } from "@/lib/dates";
import { getFinanceProfile } from "@/lib/finance/profile";
import { SHIFT_CATEGORY, shiftPlace } from "@/lib/finance/shifts";
import { pct } from "@/lib/finance/tax";
import { estimateTax, financeParams, workIncome } from "@/lib/finance/view";
import { formatMoney } from "@/lib/form";

export const metadata: Metadata = { title: "Plantões · Finanças" };

export default async function PlantoesPage({ searchParams }: PageProps<"/financas/plantoes">) {
  const { ym, today, info } = financeParams(await searchParams);
  const { first, last, label, prev, next } = info;
  const [rows, profile] = await Promise.all([monthTransactions(first, last, ["pessoal"]), getFinanceProfile()]);

  const shifts = rows
    .filter((r) => r.kind === "receita" && (r.category ?? "").toLowerCase() === SHIFT_CATEGORY.toLowerCase())
    .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  const sum = (list: typeof shifts) => list.reduce((s, r) => s + r.amount, 0);
  const received = shifts.filter((r) => r.status === "pago");
  const open = shifts.filter((r) => r.status === "pendente");
  const late = open.filter((r) => r.occurred_on < today);
  const tax = estimateTax(workIncome(rows, profile), profile);
  const q = new URLSearchParams({ livro: "pessoal", mes: ym }).toString();

  const byPlace = new Map<string, number>();
  for (const s of shifts) byPlace.set(shiftPlace(s.description), (byPlace.get(shiftPlace(s.description)) ?? 0) + s.amount);
  const places = [...byPlace.entries()].sort((a, b) => b[1] - a[1]).map(([place, value]) => ({ label: place, value }));

  return (
    <>
      <FinanceHeader section="/financas/plantoes" title="Plantões" ledger="pessoal" ym={ym} label={label} prev={prev} next={next} showLedgers={false} />

      <Stats className="mb-5">
        <Stat label="Recebido" value={formatMoney(sum(received))} hint={`${received.length} ${received.length === 1 ? "plantão" : "plantões"}`} />
        <Stat
          label="A receber"
          value={formatMoney(sum(open))}
          tone={late.length ? "warn" : undefined}
          hint={late.length ? `${formatMoney(sum(late))} com a data vencida` : `${open.length} ${open.length === 1 ? "plantão" : "plantões"}`}
        />
        <Stat label="Média por plantão" value={shifts.length ? formatMoney(sum(shifts) / shifts.length) : "—"} hint={label} />
        <Stat
          label="Separar para impostos"
          value={formatMoney(tax?.total ?? 0)}
          tone="brand"
          hint={tax ? `${pct(tax.aliquotaEfetiva)} da renda de trabalho` : "sem renda de trabalho"}
          href={`/financas/impostos?${q}`}
        />
      </Stats>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] xl:items-start xl:gap-5">
        <Card title="Trazer do Meu Plantão" eyebrow="Cada plantão vira uma entrada em Finanças">
          <ShiftImport />
        </Card>

        <div className="grid min-w-0 gap-4 xl:gap-5">
          <Card
            title="Entradas do mês"
            eyebrow="Pela data do pagamento"
            action={
              <Link href={`/financas/lancamentos?${q}`} className={`-my-2 inline-flex min-h-10 items-center text-sm ${linkCls}`}>
                Lançar à mão
              </Link>
            }
          >
            {shifts.length === 0 ? (
              <Empty>Nenhum plantão com pagamento neste mês.</Empty>
            ) : (
              <ul className="-my-1 divide-y divide-line">
                {shifts.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block leading-snug font-medium break-words">{s.description ?? SHIFT_CATEGORY}</span>
                      <span className={`text-xs ${s.status === "pendente" && s.occurred_on < today ? "font-semibold text-warn" : "text-muted"}`}>
                        {shortDate(s.occurred_on)}
                        {s.status === "pendente" && s.occurred_on < today && ", ainda não recebido"}
                      </span>
                    </span>
                    <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
                      <span className="font-semibold text-income tabular-nums">{formatMoney(s.amount)}</span>
                      {s.status === "pago" ? (
                        <Badge tone="ok">recebido</Badge>
                      ) : (
                        <form action={toggleTransactionStatus}>
                          <input type="hidden" name="id" value={s.id} />
                          <input type="hidden" name="status" value="pendente" />
                          <SubmitButton pendingText="…" title={`Recebi: ${s.description ?? SHIFT_CATEGORY}`} className={doneBtnCls}>
                            <Check size={14} aria-hidden /> Recebi
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {places.length > 1 && (
            <Card title="Por local" eyebrow="Recebido e a receber">
              <RankBars items={places} color="var(--income)" />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
