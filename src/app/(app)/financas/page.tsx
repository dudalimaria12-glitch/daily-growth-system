import type { Metadata } from "next";
import Link from "next/link";
import { Repeat, Trash2 } from "lucide-react";
import { Stat } from "@/components/area-tools/study";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, btnGhostCls, Card, Disclosure, Empty, Field, iconBtnCls, inputCls, Progress, Tabs } from "@/components/ui";
import { copyRecurring, createTransaction, deleteBudget, deleteTransaction, saveBudget, toggleTransactionStatus } from "@/lib/actions/finance";
import { monthTransactions, summarize } from "@/lib/data/finance";
import { isValidMonth, monthInfo, shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { formatMoney } from "@/lib/form";
import { LEDGERS } from "@/lib/options";

export const metadata: Metadata = { title: "Finanças" };

const CATEGORIES: Record<keyof typeof LEDGERS, { receita: string[]; despesa: string[] }> = {
  pessoal: {
    receita: ["Salário", "Plantão", "Bolsa", "Outros"],
    despesa: ["Moradia", "Alimentação", "Transporte", "Saúde", "Estudos", "Lazer", "Roupas", "Assinaturas", "Dízimo/doações", "Dívidas", "Outros"],
  },
  glow: {
    receita: ["Ingressos", "Patrocínio", "Produtos", "Desafio", "Parceria"],
    despesa: ["Local", "Buffet", "Brindes", "Decoração", "Fotografia", "Marketing", "Taxas", "Outros"],
  },
  agencia: {
    receita: ["Mensalidade", "Projeto avulso", "Consultoria"],
    despesa: ["Ferramentas", "Freelancers", "Impostos", "Tráfego", "Equipamento", "Outros"],
  },
  daily: {
    receita: ["Publi", "Afiliados", "Produto digital", "UGC"],
    despesa: ["Equipamento", "Edição", "Ferramentas", "Cenário", "Outros"],
  },
};

export default async function FinancasPage({ searchParams }: PageProps<"/financas">) {
  const sp = await searchParams;
  const ledger = (typeof sp.livro === "string" && sp.livro in LEDGERS ? sp.livro : "pessoal") as keyof typeof LEDGERS;
  const today = todayISO();
  const ym = isValidMonth(sp.mes) ? sp.mes : today.slice(0, 7);
  const { first, last, label, prev, next } = monthInfo(ym);
  const prevInfo = monthInfo(prev);
  const { supabase } = await getDb();

  const [rows, budgets] = await Promise.all([
    monthTransactions(first, last, [ledger]),
    supabase.from("budgets").select("id, category, amount").eq("ledger", ledger).is("deleted_at", null).order("category"),
  ]);
  const s = summarize(rows);
  const q = (extra: Record<string, string>) => `/financas?${new URLSearchParams({ livro: ledger, mes: ym, ...extra }).toString()}`;

  // Despesas por categoria x orçamento.
  const byCat = new Map<string, number>();
  for (const r of rows) if (r.kind === "despesa") byCat.set(r.category ?? "Sem categoria", (byCat.get(r.category ?? "Sem categoria") ?? 0) + r.amount);
  const budgetList = ((budgets.data ?? []) as { id: string; category: string; amount: number }[]).map((b) => ({ ...b, amount: Number(b.amount) }));
  const cats = new Set([...byCat.keys(), ...budgetList.map((b) => b.category)]);
  const cat = CATEGORIES[ledger];

  return (
    <>
      <PageHeader
        title="Finanças"
        subtitle={label.charAt(0).toUpperCase() + label.slice(1)}
        action={
          <div className="flex gap-1 text-sm">
            <Link href={`/financas?livro=${ledger}&mes=${prev}`} className="rounded-lg px-2 py-1 hover:bg-surface-2" aria-label="Mês anterior">←</Link>
            <Link href={`/financas?livro=${ledger}`} className="rounded-lg px-2 py-1 hover:bg-surface-2">Hoje</Link>
            <Link href={`/financas?livro=${ledger}&mes=${next}`} className="rounded-lg px-2 py-1 hover:bg-surface-2" aria-label="Próximo mês">→</Link>
          </div>
        }
      />
      <Tabs
        current={ledger}
        items={(Object.keys(LEDGERS) as (keyof typeof LEDGERS)[]).map((l) => ({ value: l, label: LEDGERS[l], href: `/financas?livro=${l}&mes=${ym}` }))}
      />
      <div className="grid gap-4">
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Receitas" value={formatMoney(s.income)} />
          <Stat label="Despesas" value={formatMoney(s.expense)} />
          <Stat label="Resultado" value={formatMoney(s.result)} tone={s.result >= 0 ? "ok" : "danger"} />
        </div>
        {(s.pendingIn > 0 || s.pendingOut > 0) && (
          <p className="-mt-2 text-xs text-muted">
            Pendente: a receber {formatMoney(s.pendingIn)} · a pagar {formatMoney(s.pendingOut)} · saldo previsto {formatMoney(s.result + s.pendingIn - s.pendingOut)}
          </p>
        )}

        <Card title={`Novo lançamento · ${LEDGERS[ledger]}`}>
          <form action={createTransaction} className="grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="ledger" value={ledger} />
            <input type="hidden" name="back" value={q({})} />
            <div className="flex gap-2 sm:col-span-2">
              <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line p-2 text-sm has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand">
                <input type="radio" name="kind" value="despesa" defaultChecked className="sr-only" /> Despesa
              </label>
              <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line p-2 text-sm has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand">
                <input type="radio" name="kind" value="receita" className="sr-only" /> Receita
              </label>
            </div>
            <Field label="Valor (R$)">
              <input name="amount" required inputMode="decimal" placeholder="0,00" className={inputCls} />
            </Field>
            <Field label="Data">
              <input type="date" name="occurred_on" defaultValue={ym === today.slice(0, 7) ? today : first} className={inputCls} />
            </Field>
            <Field label="Descrição">
              <input name="description" className={inputCls} placeholder="Ex.: Mercado" />
            </Field>
            <Field label="Categoria">
              <input name="category" list={`cats-${ledger}`} className={inputCls} />
              <datalist id={`cats-${ledger}`}>
                {[...cat.despesa, ...cat.receita].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field label="Conta / meio">
              <input name="method" list="methods" className={inputCls} placeholder="Pix, cartão, dinheiro…" />
              <datalist id="methods">
                {["Pix", "Cartão de crédito", "Cartão de débito", "Dinheiro", "Boleto", "Transferência"].map((m) => (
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
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="is_recurring" /> Fixo / recorrente todo mês
            </label>
            <div className="sm:col-span-2">
              <SubmitButton className={btnCls}>Lançar</SubmitButton>
            </div>
          </form>
        </Card>

        <Card title="Despesas por categoria e orçamento">
          {cats.size === 0 ? (
            <Empty>Sem despesas neste mês.</Empty>
          ) : (
            <ul className="grid gap-3">
              {[...cats]
                .sort((a, b) => (byCat.get(b) ?? 0) - (byCat.get(a) ?? 0))
                .map((c) => {
                  const spent = byCat.get(c) ?? 0;
                  const b = budgetList.find((x) => x.category.toLowerCase() === c.toLowerCase());
                  return (
                    <li key={c}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                        <span>{c}</span>
                        <span className="flex items-center gap-1 text-xs text-muted">
                          {formatMoney(spent)}
                          {b && ` de ${formatMoney(b.amount)}`}
                          {b && spent > b.amount && <Badge tone="danger">estourou</Badge>}
                          {b && (
                            <form action={deleteBudget}>
                              <input type="hidden" name="id" value={b.id} />
                              <SubmitButton pendingText="" title="Remover orçamento" className="ml-1 text-muted hover:text-danger">×</SubmitButton>
                            </form>
                          )}
                        </span>
                      </div>
                      {b && <Progress value={(spent / b.amount) * 100} />}
                    </li>
                  );
                })}
            </ul>
          )}
          <form action={saveBudget} className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
            <input type="hidden" name="ledger" value={ledger} />
            <input name="category" required list={`cats-${ledger}`} placeholder="Categoria" className={`${inputCls} min-w-32 flex-1`} aria-label="Categoria do orçamento" />
            <input name="amount" required inputMode="decimal" placeholder="Limite R$" className={`${inputCls} w-28!`} aria-label="Limite mensal" />
            <SubmitButton className={btnGhostCls}>Definir orçamento</SubmitButton>
          </form>
        </Card>

        <Card
          title={`Lançamentos (${rows.length})`}
          action={
            <a href={`/financas/exportar?livro=${ledger}&mes=${ym}`} className="text-xs text-brand">
              Exportar CSV
            </a>
          }
        >
          {rows.length === 0 ? (
            <Empty>Nenhum lançamento neste mês.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-2 py-2 text-sm">
                  <span className="w-12 shrink-0 text-xs text-muted">{shortDate(r.occurred_on)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      {r.description ?? r.category ?? (r.kind === "receita" ? "Receita" : "Despesa")}
                      {r.is_recurring && <Repeat size={12} className="ml-1 inline text-muted" aria-label="recorrente" />}
                    </p>
                    <p className="truncate text-xs text-muted">{[r.category, r.method].filter(Boolean).join(" · ")}</p>
                  </div>
                  <form action={toggleTransactionStatus}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value={r.status} />
                    <SubmitButton pendingText="" title="Alternar pago/pendente">
                      <Badge tone={r.status === "pago" ? "muted" : "danger"}>{r.status === "pago" ? (r.kind === "receita" ? "recebido" : "pago") : "pendente"}</Badge>
                    </SubmitButton>
                  </form>
                  <span className={`w-24 text-right font-medium tabular-nums ${r.kind === "receita" ? "text-emerald-700 dark:text-emerald-400" : ""}`}>
                    {r.kind === "receita" ? "+" : "−"}
                    {formatMoney(r.amount)}
                  </span>
                  <form action={deleteTransaction}>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton pendingText="" title="Apagar lançamento" className={iconBtnCls}>
                      <Trash2 size={14} aria-hidden />
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Disclosure summary="Fixos e recorrentes">
          <p className="mb-2 text-sm text-muted">
            Copia para {label} os lançamentos marcados como recorrentes em {prevInfo.label}, como pendentes, para você confirmar quando pagar.
          </p>
          <form action={copyRecurring}>
            <input type="hidden" name="ledger" value={ledger} />
            <input type="hidden" name="from_first" value={prevInfo.first} />
            <input type="hidden" name="from_last" value={prevInfo.last} />
            <input type="hidden" name="target_month" value={ym} />
            <SubmitButton className={btnGhostCls}>Copiar recorrentes do mês anterior</SubmitButton>
          </form>
        </Disclosure>
      </div>
    </>
  );
}
