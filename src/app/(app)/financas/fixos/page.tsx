import type { Metadata } from "next";
import { AlertTriangle, Check, Pause, Play, Trash2 } from "lucide-react";
import { RankBars } from "@/components/charts";
import { FinanceHeader } from "@/components/finance-header";
import { doneBtnCls, EditPanel, EditToggle, NewBlock, SheetFoot, SheetHead } from "@/components/sheet";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, Callout, Card, Empty, Field, iconBtnCls, inputCls, Stat, Stats, type Tone } from "@/components/ui";
import { deleteBill, launchMonthBills, payBill, saveBill, toggleBillActive } from "@/lib/actions/bills";
import { toggleTransactionStatus } from "@/lib/actions/finance";
import { monthTransactions } from "@/lib/data/finance";
import { monthInfo } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { billStatus, type Bill, type BillStatus, type LinkedTxn } from "@/lib/finance/bills";
import { CATEGORIES } from "@/lib/finance/categories";
import { financeParams, lastMonths, shortMonth } from "@/lib/finance/view";
import { formatMoney } from "@/lib/form";
import { LEDGERS } from "@/lib/options";

export const metadata: Metadata = { title: "Gastos fixos · Finanças" };

const METHODS = ["Pix", "Débito automático", "Boleto", "Cartão de crédito", "Cartão de débito", "Dinheiro", "Transferência"];

const BILL_STATE: Record<BillStatus["state"], { label: string; tone: Tone }> = {
  pago: { label: "pago", tone: "ok" },
  lancado: { label: "pendente", tone: "warn" },
  aberto: { label: "a pagar", tone: "warn" },
  pausado: { label: "pausado", tone: "muted" },
  futuro: { label: "ainda não", tone: "muted" },
};

export default async function FixosPage({ searchParams }: PageProps<"/financas/fixos">) {
  const { ledger, ym, today, info } = financeParams(await searchParams);
  const { first, last, label, prev, next } = info;
  const { supabase } = await getDb();
  const back = `/financas/fixos?${new URLSearchParams({ livro: ledger, mes: ym }).toString()}`;
  const months = lastMonths(prev, 3);

  const [billsRes, monthRes, history] = await Promise.all([
    supabase.from("fixed_bills").select("id, title, amount, due_day, category, method, notes, active, starts_on").eq("ledger", ledger).is("deleted_at", null).order("due_day").order("title"),
    supabase
      .from("transactions")
      .select("id, kind, amount, occurred_on, description, category, status, bill_id, debt_id")
      .eq("ledger", ledger)
      .not("bill_id", "is", null)
      .is("deleted_at", null)
      .gte("occurred_on", first)
      .lte("occurred_on", last),
    monthTransactions(`${months[0]}-01`, monthInfo(prev).last, [ledger]),
  ]);

  const failed = !!(billsRes.error || monthRes.error);
  const bills: Bill[] = ((billsRes.data ?? []) as Bill[]).map((b) => ({ ...b, amount: Number(b.amount) }));
  const monthTxns = ((monthRes.data ?? []) as LinkedTxn[]).map((t) => ({ ...t, amount: Number(t.amount) }));
  const activeBills = bills.filter((b) => b.active);
  const statuses = new Map(bills.map((b) => [b.id, billStatus(b, ym, monthTxns)]));
  const inMonth = activeBills.filter((b) => statuses.get(b.id)?.state !== "futuro");
  const unpaid = inMonth.filter((b) => statuses.get(b.id)?.state !== "pago");
  const late = unpaid.filter((b) => statuses.get(b.id)!.due < today).length;
  const fixedTotal = activeBills.reduce((s, b) => s + b.amount, 0);
  const toPay = unpaid.reduce((s, b) => s + (statuses.get(b.id)?.txn?.amount ?? b.amount), 0);
  const avgIncome = history.filter((t) => t.kind === "receita" && t.status === "pago").reduce((s, t) => s + t.amount, 0) / months.length;
  const share = avgIncome > 0 ? (fixedTotal / avgIncome) * 100 : null;
  const cats = CATEGORIES[ledger].despesa;

  const byCat = new Map<string, number>();
  for (const b of activeBills) byCat.set(b.category ?? "Sem categoria", (byCat.get(b.category ?? "Sem categoria") ?? 0) + b.amount);
  const catItems = [...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([c, value]) => ({ label: c, value }));

  const billCols = "@3xl:grid-cols-[2.25rem_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_6.5rem_5.25rem_13rem]";

  return (
    <>
      <FinanceHeader section="/financas/fixos" title="Gastos fixos" ledger={ledger} ym={ym} label={label} prev={prev} next={next} />

      {failed && (
        <div className="mb-5">
          <Callout tone="warn" icon={AlertTriangle} title="Não consegui carregar os gastos fixos">
            Atualize a página em instantes. Nada foi apagado.
          </Callout>
        </div>
      )}

      <Stats className="mb-5">
        <Stat label="Total por mês" value={formatMoney(fixedTotal)} hint={`${activeBills.length} ${activeBills.length === 1 ? "gasto ativo" : "gastos ativos"}`} />
        <Stat
          label={`Falta pagar em ${shortMonth(ym)}`}
          value={formatMoney(toPay)}
          tone={late ? "danger" : undefined}
          hint={late ? `${late} ${late === 1 ? "atrasado" : "atrasados"}` : `${inMonth.length - unpaid.length} de ${inMonth.length} pagos`}
        />
        <Stat label="Em um ano" value={formatMoney(fixedTotal * 12)} hint="se nada mudar" />
        <Stat
          label="Peso na renda"
          value={share === null ? "—" : `${Math.round(share)}%`}
          tone={share === null ? undefined : share > 70 ? "danger" : share > 50 ? "warn" : "ok"}
          hint={share === null ? "sem receitas nos últimos meses" : "da renda média de 3 meses"}
        />
      </Stats>

      <div className="@container grid gap-4 lg:gap-5">
        {/* ------------------------------ Gastos fixos ----------------------------- */}
        <Card
          eyebrow={`Livro ${LEDGERS[ledger]}, por dia de vencimento`}
          title="Todo mês"
          action={
            activeBills.some((b) => statuses.get(b.id)?.state === "aberto") ? (
              <form action={launchMonthBills}>
                <input type="hidden" name="ledger" value={ledger} />
                <input type="hidden" name="ym" value={ym} />
                <SubmitButton pendingText="Lançando…" className="text-sm font-semibold text-brand underline-offset-4 hover:underline" title={`Lançar como pendentes os gastos fixos de ${label}`}>
                  Lançar todos em {shortMonth(ym)}
                </SubmitButton>
              </form>
            ) : undefined
          }
        >
          {bills.length === 0 ? (
            <Empty>Cadastre aluguel, internet, plano de saúde, assinaturas… Eles aparecem todo mês sozinhos.</Empty>
          ) : (
            <>
              <SheetHead cols={billCols}>
                <span>Dia</span>
                <span>Gasto</span>
                <span>Categoria</span>
                <span>Meio</span>
                <span className="text-right">Valor</span>
                <span>Em {shortMonth(ym)}</span>
                <span className="text-right">Ações</span>
              </SheetHead>
              <ul className="divide-y divide-line">
                {bills.map((b) => {
                  const st = statuses.get(b.id)!;
                  return (
                    <li
                      key={b.id}
                      className={`group/row grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 text-sm ${billCols} ${b.active ? "" : "text-muted"}`}
                    >
                      <span className="grid size-9 place-items-center rounded-lg bg-surface-2 font-semibold">{String(b.due_day).padStart(2, "0")}</span>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{b.title}</p>
                        <p className="truncate text-xs text-muted @3xl:hidden">{[b.category, b.method].filter(Boolean).join(" · ")}</p>
                      </div>
                      <span className="hidden truncate text-muted @3xl:block">{b.category ?? "—"}</span>
                      <span className="hidden truncate text-muted @3xl:block">{b.method ?? "—"}</span>
                      <span className="text-right font-semibold tabular-nums">{formatMoney(b.amount)}</span>
                      <div className="col-span-full flex flex-wrap items-center justify-between gap-x-2 @3xl:contents">
                        <span>
                          <Badge tone={BILL_STATE[st.state].tone}>{BILL_STATE[st.state].label}</Badge>
                        </span>
                        <div className="ml-auto flex flex-wrap items-center justify-end">
                          {st.state === "aberto" && (
                            <form action={payBill} className="mr-1">
                              <input type="hidden" name="id" value={b.id} />
                              <input type="hidden" name="due_date" value={st.due} />
                              <SubmitButton pendingText="…" title={`Marcar ${b.title} como pago`} className={doneBtnCls}>
                                <Check size={14} aria-hidden /> Paguei
                              </SubmitButton>
                            </form>
                          )}
                          {st.state === "lancado" && st.txn && (
                            <form action={toggleTransactionStatus} className="mr-1">
                              <input type="hidden" name="id" value={st.txn.id} />
                              <input type="hidden" name="status" value="pendente" />
                              <SubmitButton pendingText="…" title={`Marcar ${b.title} como pago`} className={doneBtnCls}>
                                <Check size={14} aria-hidden /> Paguei
                              </SubmitButton>
                            </form>
                          )}
                          <EditToggle title={`Editar ${b.title}`} />
                          <form action={toggleBillActive}>
                            <input type="hidden" name="id" value={b.id} />
                            <input type="hidden" name="active" value={String(b.active)} />
                            <SubmitButton pendingText="" title={b.active ? `Pausar ${b.title}` : `Reativar ${b.title}`} className={iconBtnCls}>
                              {b.active ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
                            </SubmitButton>
                          </form>
                          <form action={deleteBill}>
                            <input type="hidden" name="id" value={b.id} />
                            <SubmitButton pendingText="" title={`Apagar ${b.title}`} className={`${iconBtnCls} -mr-2.5`}>
                              <Trash2 size={15} aria-hidden />
                            </SubmitButton>
                          </form>
                        </div>
                      </div>
                      <EditPanel>
                        <BillForm ledger={ledger} back={back} cats={cats} bill={b} />
                      </EditPanel>
                    </li>
                  );
                })}
              </ul>
              <SheetFoot cols={billCols}>
                <span className="@3xl:col-span-4">
                  Total por mês ({activeBills.length} {activeBills.length === 1 ? "ativo" : "ativos"})
                </span>
                <span className="text-right tabular-nums">{formatMoney(fixedTotal)}</span>
                <span className="hidden @3xl:col-span-2 @3xl:block" />
              </SheetFoot>
            </>
          )}
          <NewBlock label="Novo gasto fixo" open={bills.length === 0}>
            <BillForm ledger={ledger} back={back} cats={cats} />
          </NewBlock>
        </Card>

        {catItems.length > 1 && (
          <Card title="Por categoria" eyebrow="Quanto cada uma pesa no mês">
            <RankBars items={catItems} />
          </Card>
        )}
      </div>
    </>
  );
}

function BillForm({ ledger, back, cats, bill }: { ledger: string; back: string; cats: string[]; bill?: Bill }) {
  const sfx = bill?.id ?? "new";
  return (
    <form action={saveBill} className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.6fr)_8rem_6rem_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
      <input type="hidden" name="ledger" value={ledger} />
      <input type="hidden" name="back" value={back} />
      {bill && <input type="hidden" name="id" value={bill.id} />}
      <Field label="Gasto" className="col-span-2 lg:col-span-1">
        <input name="title" required defaultValue={bill?.title} placeholder="Ex.: Aluguel, internet, academia" className={inputCls} />
      </Field>
      <Field label="Valor (R$)">
        <input name="amount" required inputMode="decimal" defaultValue={bill ? String(bill.amount).replace(".", ",") : undefined} placeholder="0,00" className={inputCls} />
      </Field>
      <Field label="Vence dia">
        <input name="due_day" type="number" min={1} max={31} required defaultValue={bill?.due_day ?? 10} className={inputCls} />
      </Field>
      <Field label="Categoria">
        <input name="category" list={`bill-cats-${sfx}`} defaultValue={bill?.category ?? undefined} placeholder="Ex.: Moradia" className={inputCls} />
        <datalist id={`bill-cats-${sfx}`}>
          {cats.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>
      <Field label="Como paga">
        <input name="method" list={`bill-methods-${sfx}`} defaultValue={bill?.method ?? undefined} placeholder="Pix, boleto…" className={inputCls} />
        <datalist id={`bill-methods-${sfx}`}>
          {METHODS.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </Field>
      <SubmitButton className={`${btnCls} col-span-2 lg:col-span-1`}>{bill ? "Salvar" : "Adicionar"}</SubmitButton>
    </form>
  );
}
