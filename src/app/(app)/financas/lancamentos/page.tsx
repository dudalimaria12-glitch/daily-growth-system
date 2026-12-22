import type { Metadata } from "next";
import { ArrowDownLeft, ArrowUpRight, Download, Repeat, Trash2, X } from "lucide-react";
import { RankBars } from "@/components/charts";
import { FinanceHeader } from "@/components/finance-header";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, btnGhostCls, Card, Disclosure, Empty, Field, iconBtnCls, inputCls, linkCls, Stat, Stats } from "@/components/ui";
import { copyRecurring, createTransaction, deleteBudget, deleteTransaction, saveBudget, toggleTransactionStatus } from "@/lib/actions/finance";
import { monthTransactions, summarize } from "@/lib/data/finance";
import { monthInfo, shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { CATEGORIES } from "@/lib/finance/categories";
import { financeParams } from "@/lib/finance/view";
import { formatMoney } from "@/lib/form";
import { LEDGERS } from "@/lib/options";

export const metadata: Metadata = { title: "Lançamentos · Finanças" };

const METHODS = ["Pix", "Cartão de crédito", "Cartão de débito", "Dinheiro", "Boleto", "Transferência"];

export default async function LancamentosPage({ searchParams }: PageProps<"/financas/lancamentos">) {
  const { ledger, ym, today, info } = financeParams(await searchParams);
  const { first, last, label, prev, next } = info;
  const prevInfo = monthInfo(prev);
  const { supabase } = await getDb();

  const [rows, budgets] = await Promise.all([
    monthTransactions(first, last, [ledger]),
    supabase.from("budgets").select("id, category, amount").eq("ledger", ledger).is("deleted_at", null).order("category"),
  ]);
  const s = summarize(rows);
  const back = `/financas/lancamentos?${new URLSearchParams({ livro: ledger, mes: ym }).toString()}`;

  const byCat = new Map<string, number>();
  for (const r of rows) if (r.kind === "despesa") byCat.set(r.category ?? "Sem categoria", (byCat.get(r.category ?? "Sem categoria") ?? 0) + r.amount);
  const budgetList = ((budgets.data ?? []) as { id: string; category: string; amount: number }[]).map((b) => ({ ...b, amount: Number(b.amount) }));
  const cats = [...new Set([...byCat.keys(), ...budgetList.map((b) => b.category)])].sort((a, b) => (byCat.get(b) ?? 0) - (byCat.get(a) ?? 0));
  const cat = CATEGORIES[ledger];

  return (
    <>
      <FinanceHeader section="/financas/lancamentos" title="Lançamentos" ledger={ledger} ym={ym} label={label} prev={prev} next={next} />

      <Stats className="mb-5">
        <Stat label="Receitas" value={formatMoney(s.income)} hint={s.pendingIn ? `+ ${formatMoney(s.pendingIn)} a receber` : "recebidas"} />
        <Stat label="Despesas" value={formatMoney(s.expense)} hint={s.pendingOut ? `+ ${formatMoney(s.pendingOut)} a pagar` : "pagas"} />
        <Stat label="Resultado" value={formatMoney(s.result)} tone={s.result >= 0 ? "ok" : "danger"} hint="receitas − despesas" />
        <Stat label="Saldo previsto" value={formatMoney(s.result + s.pendingIn - s.pendingOut)} hint="contando pendentes" />
      </Stats>

      <div className="grid gap-4 xl:gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] xl:items-start">
        <div className="grid min-w-0 gap-4 xl:gap-5">
          <Card eyebrow={`Livro ${LEDGERS[ledger]}`} title="Novo lançamento">
            <form action={createTransaction} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="ledger" value={ledger} />
              <input type="hidden" name="back" value={back} />
              <fieldset className="grid grid-cols-2 gap-2 sm:col-span-2">
                <legend className="sr-only">Tipo</legend>
                <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-field text-sm font-semibold transition-colors has-checked:border-fg has-checked:bg-surface-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
                  <input type="radio" name="kind" value="despesa" defaultChecked className="sr-only" />
                  <ArrowUpRight size={16} aria-hidden /> Despesa
                </label>
                <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-field text-sm font-semibold transition-colors has-checked:border-income has-checked:bg-income/15 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
                  <input type="radio" name="kind" value="receita" className="sr-only" />
                  <ArrowDownLeft size={16} aria-hidden /> Receita
                </label>
              </fieldset>
              <Field label="Valor (R$)">
                <input name="amount" required inputMode="decimal" placeholder="0,00" className={`${inputCls} text-base font-semibold`} />
              </Field>
              <Field label="Data">
                <input type="date" name="occurred_on" defaultValue={ym === today.slice(0, 7) ? today : first} className={inputCls} />
              </Field>
              <Field label="Descrição" className="sm:col-span-2">
                <input name="description" className={inputCls} placeholder="Ex.: Plantão UPA, mercado…" />
              </Field>
              <Field label="Categoria">
                <input name="category" list={`cats-${ledger}`} className={inputCls} placeholder="Escolha ou digite" />
                <datalist id={`cats-${ledger}`}>
                  {[...new Set([...cat.receita, ...cat.despesa])].map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
              <Field label="Conta / meio">
                <input name="method" list="methods" className={inputCls} placeholder="Pix, cartão…" />
                <datalist id="methods">
                  {METHODS.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </Field>
              <Field label="Situação">
                <select name="status" defaultValue="pago" className={inputCls}>
                  <option value="pago">Pago / recebido</option>
                  <option value="pendente">Pendente</option>
                </select>
              </Field>
              <label className="flex min-h-10 items-center gap-2 self-end text-sm">
                <input type="checkbox" name="is_recurring" className="size-4 accent-[var(--brand)]" /> Fixo todo mês
              </label>
              <div className="sm:col-span-2">
                <SubmitButton className={`${btnCls} w-full`}>Lançar</SubmitButton>
              </div>
            </form>
          </Card>

          <Card title="Orçamento por categoria" eyebrow="Despesas do mês">
            <RankBars
              empty="Sem despesas neste mês."
              items={cats.map((c) => {
                const b = budgetList.find((x) => x.category.toLowerCase() === c.toLowerCase());
                const spent = byCat.get(c) ?? 0;
                return {
                  label: c,
                  value: spent,
                  limit: b?.amount,
                  extra: b ? (
                    <>
                      {spent > b.amount && <Badge tone="danger">estourou</Badge>}
                      <form action={deleteBudget} className="-my-2 -mr-2">
                        <input type="hidden" name="id" value={b.id} />
                        <SubmitButton pendingText="" title={`Remover orçamento de ${c}`} className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted hover:text-danger">
                          <X size={14} aria-hidden />
                        </SubmitButton>
                      </form>
                    </>
                  ) : undefined,
                };
              })}
            />
            <form action={saveBudget} className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
              <input type="hidden" name="ledger" value={ledger} />
              <input name="category" required list={`cats-${ledger}`} placeholder="Categoria" className={`${inputCls} flex-1 basis-32`} aria-label="Categoria do orçamento" />
              <input name="amount" required inputMode="decimal" placeholder="Limite R$" className={`${inputCls} w-28!`} aria-label="Limite mensal" />
              <SubmitButton className={btnGhostCls}>Definir limite</SubmitButton>
            </form>
          </Card>
        </div>

        <div className="grid min-w-0 gap-4 xl:gap-5">
          <Card
            title={`Lançamentos de ${label}`}
            eyebrow={`${rows.length} ${rows.length === 1 ? "registro" : "registros"}`}
            action={
              <a href={`/financas/exportar?livro=${ledger}&mes=${ym}`} className={`-my-2 inline-flex min-h-10 items-center gap-1.5 text-sm ${linkCls}`}>
                <Download size={16} aria-hidden /> Baixar CSV
              </a>
            }
          >
            {rows.length === 0 ? (
              <Empty>Nenhum lançamento neste mês.</Empty>
            ) : (
              <ul className="@container -my-1 divide-y divide-line">
                {rows.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                    <span
                      aria-hidden
                      className={`hidden size-9 shrink-0 place-items-center rounded-lg @sm:grid ${r.kind === "receita" ? "bg-income/15 text-income" : "bg-surface-2 text-muted"}`}
                    >
                      {r.kind === "receita" ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 leading-snug font-medium">
                        {r.description ?? r.category ?? (r.kind === "receita" ? "Receita" : "Despesa")}
                        {r.is_recurring && <Repeat size={12} className="ml-1 inline text-muted" aria-label="recorrente" />}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted">{[shortDate(r.occurred_on), r.category, r.method].filter(Boolean).join(" · ")}</p>
                    </div>
                    {/* Em telas estreitas a situação fica sob o valor. */}
                    <div className="flex shrink-0 flex-col items-end @lg:flex-row-reverse @lg:items-center @lg:gap-2">
                      <span className={`text-right font-semibold tabular-nums @lg:w-24 ${r.kind === "receita" ? "text-income" : ""}`}>
                        {r.kind === "receita" ? "+" : "−"}
                        {formatMoney(r.amount)}
                      </span>
                      <form action={toggleTransactionStatus}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="status" value={r.status} />
                        <SubmitButton pendingText="" title="Alternar pago/pendente" className="-mr-1 grid min-h-8 cursor-pointer place-items-center rounded-lg px-1 @lg:mr-0 @lg:min-h-10">
                          <Badge tone={r.status === "pago" ? "muted" : "warn"}>{r.status === "pago" ? (r.kind === "receita" ? "recebido" : "pago") : "pendente"}</Badge>
                        </SubmitButton>
                      </form>
                    </div>
                    <form action={deleteTransaction}>
                      <input type="hidden" name="id" value={r.id} />
                      <SubmitButton pendingText="" title="Apagar lançamento" className={`${iconBtnCls} -mr-2.5`}>
                        <Trash2 size={15} aria-hidden />
                      </SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Disclosure reveal summary="Fixos e recorrentes">
            <p className="mb-3 text-sm text-muted">
              Copia para {label} os lançamentos marcados como fixos em {prevInfo.label}, como pendentes, para você confirmar quando pagar. Para
              organizar contas fixas com dia de vencimento, pendências e dívidas, use{" "}
              <a href={`/financas/contas?livro=${ledger}&mes=${ym}`} className={linkCls}>
                Contas e dívidas
              </a>
              .
            </p>
            <form action={copyRecurring}>
              <input type="hidden" name="ledger" value={ledger} />
              <input type="hidden" name="from_first" value={prevInfo.first} />
              <input type="hidden" name="from_last" value={prevInfo.last} />
              <input type="hidden" name="target_month" value={ym} />
              <SubmitButton className={btnGhostCls}>Copiar fixos do mês anterior</SubmitButton>
            </form>
          </Disclosure>
        </div>
      </div>
    </>
  );
}
