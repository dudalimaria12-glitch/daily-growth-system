import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarClock, ChevronRight, Landmark, PiggyBank, Plus, Sparkles, TrendingUp, type LucideIcon } from "lucide-react";
import { MonthlyBars, RankBars, SplitBar } from "@/components/charts";
import { FinanceHeader } from "@/components/finance-header";
import { Badge, btnCls, Card, Empty, linkCls, Progress, Stat, Stats } from "@/components/ui";
import { shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { openBills, openInstallments } from "@/lib/finance/bills";
import { getFinanceProfile } from "@/lib/finance/profile";
import { REGIMES, pct } from "@/lib/finance/tax";
import { estimateTax, financeParams, monthlySeries, shortMonth, summarize, workIncome } from "@/lib/finance/view";
import { formatMoney } from "@/lib/form";
import { LEDGERS } from "@/lib/options";

export const metadata: Metadata = { title: "Finanças" };

type InsightTone = "brand" | "danger" | "warn" | "ok" | "muted";
type Insight = { tone: InsightTone; icon: LucideIcon; title: string; text: string; href?: string };

const INK: Record<InsightTone, string> = {
  brand: "text-brand",
  danger: "text-danger",
  warn: "text-warn",
  ok: "text-ok",
  muted: "text-muted",
};

export default async function FinancasPage({ searchParams }: PageProps<"/financas">) {
  const { ledger, ym, today, info } = financeParams(await searchParams);
  const { label, prev, next } = info;
  const { supabase } = await getDb();
  const isPersonal = ledger === "pessoal";

  const [{ months, byMonth }, budgets, profile, billsRes, debtsRes] = await Promise.all([
    monthlySeries(ym, 6, [ledger]),
    supabase.from("budgets").select("category, amount").eq("ledger", ledger).is("deleted_at", null),
    getFinanceProfile(),
    supabase.from("fixed_bills").select("id, title, amount, due_day, category, active, starts_on, created_at").eq("ledger", ledger).eq("active", true).is("deleted_at", null),
    supabase.from("debts").select("id, title, balance, installment_amount, installments_total, installments_paid, due_day").eq("ledger", ledger).is("settled_at", null).is("deleted_at", null),
  ]);
  const rows = byMonth.get(ym) ?? [];
  const s = summarize(rows);

  // Todos os gastos do mês: o que foi lançado, mais os fixos e as parcelas que ainda faltam.
  const fixedOpen = openBills(((billsRes.data ?? []) as Parameters<typeof openBills>[0]).map((b) => ({ ...b, amount: Number(b.amount) })), ym, rows);
  const debtsOpen = openInstallments(
    ((debtsRes.data ?? []) as Parameters<typeof openInstallments>[0]).map((d) => ({ ...d, balance: Number(d.balance), installment_amount: d.installment_amount === null ? null : Number(d.installment_amount) })),
    ym,
    today.slice(0, 7),
    rows,
  );
  const spending = [
    ...rows
      .filter((r) => r.kind === "despesa")
      .map((r) => ({ id: r.id, title: r.description ?? r.category ?? "Despesa", category: r.category, amount: r.amount, date: r.occurred_on, paid: r.status === "pago", fixed: r.is_recurring || !!r.bill_id })),
    ...fixedOpen.map((b) => ({ id: b.id, title: b.title, category: b.category ?? "Contas fixas", amount: b.amount, date: b.due, paid: false, fixed: true })),
    ...debtsOpen.map((d) => ({ id: d.id, title: d.title, category: "Dívidas e parcelas", amount: d.amount, date: d.due, paid: false, fixed: false })),
  ].sort((a, b) => Number(a.paid) - Number(b.paid) || (a.paid ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  const add = (list: typeof spending) => list.reduce((t, x) => t + x.amount, 0);
  const spent = add(spending);
  const toPay = add(spending.filter((x) => !x.paid));
  const fixedSpent = add(spending.filter((x) => x.fixed));
  const q = (path: string) => `${path}?${new URLSearchParams({ livro: ledger, mes: ym }).toString()}`;

  // Série mensal (pago + pendente para mostrar o mês inteiro).
  const series = months.map((m) => {
    const list = byMonth.get(m) ?? [];
    return {
      key: m,
      label: shortMonth(m),
      income: list.filter((r) => r.kind === "receita").reduce((t, r) => t + r.amount, 0),
      expense: m === ym ? spent : list.filter((r) => r.kind === "despesa").reduce((t, r) => t + r.amount, 0),
    };
  });
  const previous = series.slice(0, -1).filter((m) => m.income || m.expense);
  const avgExpense = previous.length ? previous.slice(-3).reduce((t, m) => t + m.expense, 0) / Math.min(3, previous.length) : 0;
  const current = series[series.length - 1];

  // Categorias x orçamento.
  const byCat = new Map<string, number>();
  for (const x of spending) byCat.set(x.category ?? "Sem categoria", (byCat.get(x.category ?? "Sem categoria") ?? 0) + x.amount);
  const budgetList = ((budgets.data ?? []) as { category: string; amount: number }[]).map((b) => ({ ...b, amount: Number(b.amount) }));
  const catItems = [...byCat.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([c, v]) => ({ label: c, value: v, limit: budgetList.find((b) => b.category.toLowerCase() === c.toLowerCase())?.amount }));
  const overBudget = catItems.filter((c) => c.limit && c.value > c.limit);

  // Impostos do mês (livro pessoal) a partir da receita do trabalho médico.
  const work = isPersonal ? workIncome(rows, profile) : 0;
  const tax = isPersonal ? estimateTax(work, profile) : null;
  const taxReserve = tax?.total ?? 0;

  // Reserva de emergência.
  const monthlyCost = Math.max(avgExpense, current.expense);
  const reserveGoal = monthlyCost * profile.reservaMeses;
  const reserveMonths = monthlyCost > 0 ? profile.reservaAtual / monthlyCost : 0;
  const reserveShare = reserveGoal > 0 ? profile.reservaAtual / reserveGoal : 0;

  const receivable = rows.filter((r) => r.kind === "receita" && r.status === "pendente").sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  const pendingCount = receivable.length + spending.filter((x) => !x.paid).length;
  const income = current.income;
  const leftover = income - current.expense - taxReserve;
  const savingsRate = income > 0 ? leftover / income : 0;

  // O "assistente": observações automáticas sobre o mês.
  const insights: Insight[] = [];
  if (tax && work > 0)
    insights.push({
      tone: "brand",
      icon: Landmark,
      title: `Separe ${formatMoney(tax.total)} para impostos`,
      text: `Sobre ${formatMoney(work)} de trabalho médico neste mês, no regime ${REGIMES[profile.regime].toLowerCase()} (${pct(tax.aliquotaEfetiva)} da receita).`,
      href: q("/financas/impostos"),
    });
  if (isPersonal && work === 0 && income > 0)
    insights.push({
      tone: "muted",
      icon: Sparkles,
      title: "Marque suas receitas de trabalho",
      text: `Use categorias como ${profile.categoriasTrabalho.slice(0, 3).join(", ")} para eu calcular os impostos do mês.`,
      href: q("/financas/impostos"),
    });
  if (overBudget.length)
    insights.push({
      tone: "danger",
      icon: AlertTriangle,
      title: `${overBudget.length === 1 ? "1 categoria passou" : `${overBudget.length} categorias passaram`} do limite`,
      text: overBudget.map((c) => `${c.label} (${formatMoney(c.value - (c.limit ?? 0))} acima)`).join(", "),
      href: q("/financas/lancamentos"),
    });
  if (avgExpense > 0 && current.expense > avgExpense * 1.2)
    insights.push({
      tone: "warn",
      icon: TrendingUp,
      title: "Gastos acima da média",
      text: `${formatMoney(current.expense)} neste mês contra ${formatMoney(avgExpense)} de média nos últimos meses.`,
    });
  if (pendingCount)
    insights.push({
      tone: "warn",
      icon: CalendarClock,
      title: `${pendingCount} ${pendingCount === 1 ? "conta em aberto" : "contas em aberto"}`,
      text: `A receber ${formatMoney(s.pendingIn)} · a pagar ${formatMoney(toPay)}.`,
      href: q("/financas/contas"),
    });
  if (isPersonal && monthlyCost > 0 && reserveMonths < profile.reservaMeses)
    insights.push({
      tone: "muted",
      icon: PiggyBank,
      title: `Reserva cobre ${reserveMonths.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} de ${profile.reservaMeses} meses`,
      text: `Faltam ${formatMoney(Math.max(0, reserveGoal - profile.reservaAtual))}. Para quem vive de plantão, a reserva é o que segura um mês fraco.`,
      href: q("/financas/impostos"),
    });
  if (income > 0 && savingsRate >= 0.2)
    insights.push({ tone: "ok", icon: Sparkles, title: `Você guardou ${pct(savingsRate, 0)} da receita`, text: "Acima de 20% já é um ótimo ritmo." });

  return (
    <>
      <FinanceHeader section="/financas" ledger={ledger} ym={ym} label={label} prev={prev} next={next} />

      <Stats className="mb-5">
        <Stat label="Receitas" value={formatMoney(s.income)} hint={s.pendingIn ? `${formatMoney(s.pendingIn)} a receber` : "no mês"} />
        <Stat label="Gastos do mês" value={formatMoney(spent)} hint={toPay ? `${formatMoney(toPay)} ainda a pagar` : spent ? "tudo pago" : "nenhum gasto"} />
        {isPersonal ? (
          <Stat
            label="Impostos a separar"
            value={formatMoney(taxReserve)}
            tone="brand"
            hint={work ? `${pct(tax?.aliquotaEfetiva ?? 0)} do trabalho` : "sem receita de trabalho"}
            href={q("/financas/impostos")}
          />
        ) : (
          <Stat label="Resultado" value={formatMoney(current.income - current.expense)} tone={current.income >= current.expense ? "ok" : "danger"} hint="receitas − despesas" />
        )}
        <Stat
          label={isPersonal ? "Sobra prevista" : "Margem"}
          value={isPersonal ? formatMoney(leftover) : income > 0 ? pct((income - current.expense) / income, 0) : "—"}
          tone={(isPersonal ? leftover : income - current.expense) >= 0 ? "ok" : "danger"}
          icon={PiggyBank}
          hint={isPersonal ? "mês todo, após gastos e impostos" : "do faturamento"}
        />
      </Stats>

      {/* No celular as colunas somem (contents) e a ordem prioriza o assistente. */}
      <div className="grid gap-4 xl:gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:items-start">
        <div className="contents xl:grid xl:gap-5">
          <Card
            className="order-2 xl:order-none"
            title={`Gastos de ${label}`}
            eyebrow={spending.length ? `${formatMoney(spent - toPay)} pagos, ${formatMoney(toPay)} a pagar` : undefined}
            action={
              <Link href={q("/financas/lancamentos")} className={`-my-2 inline-flex min-h-10 items-center text-sm ${linkCls}`}>
                Lançar gasto
              </Link>
            }
          >
            {spending.length === 0 ? (
              <Empty>Nenhum gasto neste mês. Os gastos fixos cadastrados aparecem aqui sozinhos.</Empty>
            ) : (
              <>
                <dl className="mb-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                  <div className="flex gap-1.5">
                    <dt className="text-muted">Fixos</dt>
                    <dd className="font-semibold tabular-nums">{formatMoney(fixedSpent)}</dd>
                  </div>
                  <div className="flex gap-1.5">
                    <dt className="text-muted">Outros</dt>
                    <dd className="font-semibold tabular-nums">{formatMoney(spent - fixedSpent)}</dd>
                  </div>
                </dl>
                <SpendingList items={spending.slice(0, 8)} today={today} />
                {spending.length > 8 && (
                  <details className="group border-t border-line">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-brand">
                      <ChevronRight size={18} aria-hidden className="transition-transform group-open:rotate-90" />
                      Mais {spending.length - 8} {spending.length === 9 ? "gasto" : "gastos"} ({formatMoney(add(spending.slice(8)))})
                    </summary>
                    <SpendingList items={spending.slice(8)} today={today} />
                  </details>
                )}
              </>
            )}
          </Card>

          <Card className="order-3 xl:order-none" eyebrow="Últimos 6 meses" title={`Receitas e despesas · ${LEDGERS[ledger]}`}>
            {series.some((m) => m.income || m.expense) ? (
              <MonthlyBars data={series} highlight={ym} />
            ) : (
              <EmptyFinance href={q("/financas/lancamentos")} />
            )}
          </Card>

          {income > 0 && (
            <Card className="order-4 xl:order-none" title="Para onde foi a receita" eyebrow="Cada real que entrou neste mês">
              <SplitBar
                total={Math.max(income, current.expense + taxReserve)}
                parts={[
                  { label: "Despesas", value: current.expense, color: "var(--expense)" },
                  ...(isPersonal ? [{ label: "Impostos (estimativa)", value: taxReserve, color: "var(--field)" }] : []),
                  { label: leftover >= 0 ? "Sobra" : "Faltou", value: Math.abs(leftover), color: leftover >= 0 ? "var(--income)" : "var(--danger)" },
                ]}
              />
            </Card>
          )}

          <Card className="order-5 xl:order-none" eyebrow="Despesas do mês" title="Maiores categorias" action={<Link href={q("/financas/lancamentos")} className={`text-sm ${linkCls}`}>Orçamentos</Link>}>
            <RankBars items={catItems} empty="Sem despesas neste mês." />
          </Card>
        </div>

        <div className="contents xl:grid xl:gap-5">
          <Card className="order-1 xl:order-none" title="O que merece sua atenção">
            {insights.length === 0 ? (
              <Empty>Tudo em ordem por aqui. Lance receitas e despesas para eu acompanhar o mês com você.</Empty>
            ) : (
              <ul className="-my-1 divide-y divide-line">
                {insights.map((i) => {
                  const body = (
                    <>
                      <i.icon size={20} aria-hidden className={`mt-0.5 shrink-0 ${INK[i.tone]}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{i.title}</span>
                        <span className="mt-0.5 block text-sm text-pretty text-muted">{i.text}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={i.title} className="py-1">
                      {i.href ? (
                        <Link href={i.href} className="group flex gap-3 rounded-lg py-2">
                          {body}
                          <ChevronRight size={18} aria-hidden className="mt-0.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      ) : (
                        <div className="flex gap-3 py-2">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {isPersonal && (
            <Card className="order-6 xl:order-none" title="Reserva de emergência" eyebrow={`Meta: ${profile.reservaMeses} meses de custo de vida`}>
              <p className="font-display text-4xl leading-none font-extrabold tracking-tight">{reserveGoal > 0 ? pct(Math.min(1, reserveShare), 0) : "—"}</p>
              <div className="mt-3">
                <Progress value={reserveShare * 100} tone={reserveShare >= 1 ? "ok" : "brand"} label={false} />
              </div>
              <dl className="mt-4 grid grid-cols-1 gap-1.5 text-sm">
                <div className="flex flex-wrap justify-between gap-x-2">
                  <dt className="text-muted">Guardado</dt>
                  <dd className="ml-auto font-semibold tabular-nums">{formatMoney(profile.reservaAtual)}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-2">
                  <dt className="text-muted">Meta</dt>
                  <dd className="ml-auto font-semibold tabular-nums">{reserveGoal ? formatMoney(reserveGoal) : "—"}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-2">
                  <dt className="text-muted">Custo mensal</dt>
                  <dd className="ml-auto tabular-nums">{monthlyCost ? formatMoney(monthlyCost) : "—"}</dd>
                </div>
              </dl>
              <Link href={`${q("/financas/impostos")}#perfil`} className={`mt-2 inline-flex min-h-10 items-center text-sm ${linkCls}`}>
                Atualizar valor guardado
              </Link>
            </Card>
          )}

          <Card className="order-7 xl:order-none" title="A receber">
            {receivable.length === 0 ? (
              <Empty>Nada a receber neste mês.</Empty>
            ) : (
              <ul className="-my-1 divide-y divide-line text-sm">
                {receivable.slice(0, 8).map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate">{r.description ?? r.category ?? "Lançamento"}</span>
                      <span className="text-xs text-muted">{shortDate(r.occurred_on)}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-income tabular-nums">+{formatMoney(r.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

type Spending = { id: string; title: string; category: string | null; amount: number; date: string; paid: boolean; fixed: boolean };

/** Um gasto por linha: primeiro o que falta pagar, depois o que já foi pago. */
function SpendingList({ items, today }: { items: Spending[]; today: string }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((x) => {
        const late = !x.paid && x.date < today;
        return (
          <li key={x.id} className="flex items-center gap-3 py-2 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block leading-snug font-medium break-words">{x.title}</span>
              <span className="text-xs text-muted">{[shortDate(x.date), x.category, x.fixed ? "fixo" : null].filter(Boolean).join(" · ")}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row-reverse sm:items-center sm:gap-3">
              <span className="font-semibold tabular-nums sm:w-24 sm:text-right">{formatMoney(x.amount)}</span>
              <Badge tone={x.paid ? "muted" : late ? "danger" : "warn"}>{x.paid ? "pago" : late ? "atrasado" : "a pagar"}</Badge>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function EmptyFinance({ href }: { href: string }) {
  return (
    <div className="grid place-items-center gap-3 py-8 text-center">
      <p className="max-w-xs text-sm text-muted">Ainda não há lançamentos. Comece pelos plantões e pelas contas fixas do mês.</p>
      <Link href={href} className={btnCls}>
        <Plus size={16} aria-hidden /> Primeiro lançamento
      </Link>
    </div>
  );
}
