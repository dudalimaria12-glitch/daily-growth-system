import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, CalendarClock, Check, ChevronDown, CreditCard, Landmark, Pause, Pencil, Play, Plus, Scale, Trash2, TrendingDown } from "lucide-react";
import { FinanceHeader } from "@/components/finance-header";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, Callout, Card, Empty, Field, iconBtnCls, inputCls, Progress, Stat, Stats, type Tone } from "@/components/ui";
import { deleteBill, deleteDebt, launchMonthBills, payBill, payDebt, reopenDebt, saveBill, saveDebt, toggleBillActive } from "@/lib/actions/bills";
import { toggleTransactionStatus } from "@/lib/actions/finance";
import { monthTransactions } from "@/lib/data/finance";
import { monthInfo, shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import {
  billStatus,
  DEBT_KINDS,
  debtForecast,
  debtPaidThisMonth,
  debtProgress,
  dueItems,
  type Bill,
  type BillStatus,
  type Debt,
  type DueItem,
  type LinkedTxn,
} from "@/lib/finance/bills";
import { CATEGORIES } from "@/lib/finance/categories";
import { financeParams, lastMonths, shortMonth } from "@/lib/finance/view";
import { formatMoney } from "@/lib/form";
import { LEDGERS } from "@/lib/options";

export const metadata: Metadata = { title: "Contas e dívidas · Finanças" };

const METHODS = ["Pix", "Débito automático", "Boleto", "Cartão de crédito", "Cartão de débito", "Dinheiro", "Transferência"];
const TXN_COLS = "id, kind, amount, occurred_on, description, category, status, bill_id, debt_id";

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** Botão curto de "já resolvi" no fim de cada linha. */
const doneBtnCls =
  "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-brand-soft px-2.5 text-sm font-semibold text-brand transition-colors hover:bg-brand hover:text-on-brand disabled:opacity-55";

/** Cabeçalho de "planilha": só aparece quando as colunas cabem; no celular cada linha vira um cartão. */
function SheetHead({ cols, children }: { cols: string; children: ReactNode }) {
  return <div className={`hidden gap-3 border-b border-line pb-2 text-xs font-semibold text-muted @3xl:grid ${cols}`}>{children}</div>;
}

function SheetFoot({ cols, children }: { cols: string; children: ReactNode }) {
  return <div className={`flex flex-wrap items-center justify-between gap-3 border-t border-field pt-3 text-sm font-bold @3xl:grid ${cols}`}>{children}</div>;
}

/** Lápis que abre o painel de edição embaixo da linha (a linha precisa de "group/row"). */
function EditToggle({ title, label }: { title: string; label?: string }) {
  return (
    <details className="edit-toggle">
      <summary
        title={title}
        aria-label={title}
        className="flex min-h-[40px] min-w-[40px] cursor-pointer list-none items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-fg in-open:bg-brand-soft in-open:text-brand"
      >
        <Pencil size={15} aria-hidden />
        {label && <span className="@3xl:hidden">{label}</span>}
      </summary>
    </details>
  );
}

function EditPanel({ children }: { children: ReactNode }) {
  return <div className="col-span-full mt-1 mb-2 hidden rounded-xl bg-bg p-3 group-has-[.edit-toggle[open]]/row:block sm:p-4">{children}</div>;
}

function NewBlock({ label, open, children }: { label: string; open: boolean; children: ReactNode }) {
  return (
    <details className="group mt-4 border-t border-line pt-3" open={open}>
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-brand marker:hidden">
        <Plus size={18} aria-hidden className="transition-transform group-open:rotate-45" />
        {label}
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

const SOURCE: Record<DueItem["source"], { label: string; tone: Tone }> = {
  fixo: { label: "Fixo", tone: "brand" },
  divida: { label: "Dívida", tone: "warn" },
  lancamento: { label: "Avulso", tone: "muted" },
};

const BILL_STATE: Record<BillStatus["state"], { label: string; tone: Tone }> = {
  pago: { label: "pago", tone: "ok" },
  lancado: { label: "pendente", tone: "warn" },
  aberto: { label: "a pagar", tone: "warn" },
  pausado: { label: "pausado", tone: "muted" },
  futuro: { label: "ainda não", tone: "muted" },
};

export default async function ContasPage({ searchParams }: PageProps<"/financas/contas">) {
  const { ledger, ym, today, info } = financeParams(await searchParams);
  const { first, last, label, prev, next } = info;
  const { supabase } = await getDb();
  const back = `/financas/contas?${new URLSearchParams({ livro: ledger, mes: ym }).toString()}`;
  const months = lastMonths(prev, 3);

  const [billsRes, debtsRes, monthRes, pendingRes, history] = await Promise.all([
    supabase.from("fixed_bills").select("id, title, amount, due_day, category, method, notes, active, starts_on").eq("ledger", ledger).is("deleted_at", null).order("due_day").order("title"),
    supabase
      .from("debts")
      .select("id, title, kind, creditor, original_amount, balance, installment_amount, installments_total, installments_paid, due_day, interest_rate, notes, settled_at")
      .eq("ledger", ledger)
      .is("deleted_at", null)
      .order("settled_at", { nullsFirst: true })
      .order("interest_rate", { ascending: false, nullsFirst: false })
      .order("balance", { ascending: false }),
    supabase.from("transactions").select(TXN_COLS).eq("ledger", ledger).is("deleted_at", null).gte("occurred_on", first).lte("occurred_on", last),
    supabase.from("transactions").select(TXN_COLS).eq("ledger", ledger).eq("status", "pendente").is("deleted_at", null).lte("occurred_on", last).order("occurred_on").limit(200),
    monthTransactions(`${months[0]}-01`, monthInfo(prev).last, [ledger]),
  ]);

  const needsSetup = !!(billsRes.error || debtsRes.error || monthRes.error);
  const bills: Bill[] = ((billsRes.data ?? []) as Bill[]).map((b) => ({ ...b, amount: Number(b.amount) }));
  const debtsAll: Debt[] = ((debtsRes.data ?? []) as Debt[]).map((d) => ({
    ...d,
    balance: Number(d.balance),
    original_amount: num(d.original_amount),
    installment_amount: num(d.installment_amount),
    interest_rate: num(d.interest_rate),
  }));
  const toTxn = (t: LinkedTxn) => ({ ...t, amount: Number(t.amount) });
  const monthTxns = ((monthRes.data ?? []) as LinkedTxn[]).map(toTxn);
  const pending = ((pendingRes.data ?? []) as LinkedTxn[]).map(toTxn);

  const debts = debtsAll.filter((d) => !d.settled_at);
  const settled = debtsAll.filter((d) => d.settled_at);
  const activeBills = bills.filter((b) => b.active);
  const statuses = new Map(bills.map((b) => [b.id, billStatus(b, ym, monthTxns)]));

  const items = dueItems({ ym, bills: activeBills, debts, monthTxns, pending });
  const toPay = items.filter((i) => i.kind === "despesa");
  const toReceive = items.filter((i) => i.kind === "receita");
  const overdue = toPay.filter((i) => i.due < today);
  const fixedTotal = activeBills.reduce((s, b) => s + b.amount, 0);
  const fixedPaid = activeBills.filter((b) => statuses.get(b.id)?.state === "pago").length;
  const debtTotal = debts.reduce((s, d) => s + d.balance, 0);
  const installmentsMonth = debts.reduce((s, d) => s + (d.installment_amount ?? 0), 0);
  const avgIncome = history.filter((t) => t.kind === "receita" && t.status === "pago").reduce((s, t) => s + t.amount, 0) / months.length;
  const committed = avgIncome > 0 ? ((fixedTotal + installmentsMonth) / avgIncome) * 100 : null;
  const priority = debts.filter((d) => (d.interest_rate ?? 0) > 0).sort((a, b) => (b.interest_rate ?? 0) - (a.interest_rate ?? 0))[0];
  const cats = CATEGORIES[ledger].despesa;

  const billCols = "@3xl:grid-cols-[2.25rem_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_6.5rem_5.25rem_13rem]";
  const dueCols = "@3xl:grid-cols-[5.5rem_minmax(0,1.8fr)_5.5rem_7rem_6.5rem]";
  const debtCols = "@3xl:grid-cols-[minmax(0,1.4fr)_6.5rem_6.5rem_minmax(0,1.1fr)_3.25rem_15.5rem]";

  return (
    <>
      <FinanceHeader section="/financas/contas" title="Contas e dívidas" ledger={ledger} ym={ym} label={label} prev={prev} next={next} />

      {needsSetup && (
        <div className="mb-5">
          <Callout tone="warn" icon={AlertTriangle} title="Falta criar as tabelas de contas fixas e dívidas no banco">
            Rode o arquivo <code>supabase/migrations/20261219000000_contas_dividas.sql</code> no SQL Editor do Supabase. Depois disso esta tela funciona sozinha.
          </Callout>
        </div>
      )}

      <Stats className="mb-5">
        <Stat label="Gastos fixos" value={formatMoney(fixedTotal)} hint={activeBills.length ? `${fixedPaid} de ${activeBills.length} pagos em ${shortMonth(ym)}` : "nenhum cadastrado"} />
        <Stat
          label="A pagar no mês"
          value={formatMoney(toPay.reduce((s, i) => s + i.amount, 0))}
          icon={CalendarClock}
          tone={overdue.length ? "danger" : undefined}
          hint={overdue.length ? `${overdue.length} ${overdue.length === 1 ? "atrasado" : "atrasados"}` : `${toPay.length} ${toPay.length === 1 ? "pagamento" : "pagamentos"}`}
        />
        <Stat label="Dívidas" value={formatMoney(debtTotal)} tone={debtTotal > 0 ? "warn" : undefined} hint={installmentsMonth ? `${formatMoney(installmentsMonth)}/mês em parcelas` : `${debts.length} em aberto`} />
        <Stat
          label="Renda comprometida"
          value={committed === null ? "—" : `${Math.round(committed)}%`}
          tone={committed === null ? undefined : committed > 70 ? "danger" : committed > 50 ? "warn" : "ok"}
          hint={committed === null ? "sem receitas nos últimos meses" : "fixos + parcelas ÷ renda média"}
        />
      </Stats>

      {(overdue.length > 0 || priority || (committed !== null && committed > 50)) && (
        <div className="mb-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {overdue.length > 0 && (
            <Callout tone="danger" icon={AlertTriangle} title={`${formatMoney(overdue.reduce((s, i) => s + i.amount, 0))} em atraso`}>
              {overdue
                .slice(0, 3)
                .map((i) => `${i.title} (${shortDate(i.due)})`)
                .join(", ")}
              {overdue.length > 3 ? ` e mais ${overdue.length - 3}` : ""}. Pague esses primeiro para não acumular multa e juros.
            </Callout>
          )}
          {priority && (
            <Callout icon={TrendingDown} title={`Sobrou dinheiro? Adiante "${priority.title}"`}>
              É a dívida com o juro mais alto ({String(priority.interest_rate).replace(".", ",")}% ao mês). Pagar a mais nela primeiro é o que mais economiza.
            </Callout>
          )}
          {committed !== null && committed > 50 && (
            <Callout tone="warn" icon={Scale} title={`${Math.round(committed)}% da renda já sai em fixos e parcelas`}>
              O ideal é ficar abaixo de 50%, para sobrar espaço para lazer, imprevistos e reserva. Média de receitas de {months.map(shortMonth).join(", ")}: {formatMoney(avgIncome)}.
            </Callout>
          )}
        </div>
      )}

      <div className="@container grid gap-4 lg:gap-5">
        {/* ------------------------- Pagamentos pendentes ------------------------- */}
        <Card
          eyebrow={`Até o fim de ${label}`}
          title="Pagamentos pendentes"
          action={
            <Link href={`/financas/lancamentos?livro=${ledger}&mes=${ym}`} className="text-sm font-semibold text-brand underline-offset-4 hover:underline">
              Ver lançamentos
            </Link>
          }
        >
          {toPay.length === 0 ? (
            <Empty>Nada pendente até o fim do mês. Tudo em dia!</Empty>
          ) : (
            <>
              <SheetHead cols={dueCols}>
                <span>Vence</span>
                <span>Descrição</span>
                <span>Tipo</span>
                <span className="text-right">Valor</span>
                <span className="text-right">Ação</span>
              </SheetHead>
              <ul className="divide-y divide-line">
                {toPay.map((i) => (
                  <DueRow key={i.key} item={i} today={today} cols={dueCols} />
                ))}
              </ul>
              <SheetFoot cols={dueCols}>
                <span className="@3xl:col-span-3">Total a pagar</span>
                <span className="text-right tabular-nums">{formatMoney(toPay.reduce((s, i) => s + i.amount, 0))}</span>
                <span className="hidden @3xl:block" />
              </SheetFoot>
            </>
          )}
          {toReceive.length > 0 && (
            <div className="mt-7">
              <h3 className="mb-1 flex flex-wrap items-baseline gap-x-2 font-bold">
                A receber <span className="text-sm font-medium text-muted tabular-nums">{formatMoney(toReceive.reduce((s, i) => s + i.amount, 0))}</span>
              </h3>
              <ul className="divide-y divide-line">
                {toReceive.map((i) => (
                  <DueRow key={i.key} item={i} today={today} cols={dueCols} />
                ))}
              </ul>
            </div>
          )}
        </Card>

        {/* ------------------------------ Gastos fixos ----------------------------- */}
        <Card
          eyebrow={`${LEDGERS[ledger]} · todo mês`}
          title="Gastos fixos"
          action={
            activeBills.some((b) => statuses.get(b.id)?.state === "aberto") ? (
              <form action={launchMonthBills}>
                <input type="hidden" name="ledger" value={ledger} />
                <input type="hidden" name="ym" value={ym} />
                <SubmitButton pendingText="Lançando…" className="text-sm font-semibold text-brand underline-offset-4 hover:underline" title={`Lançar como pendentes as contas fixas de ${label}`}>
                  Lançar todas em {shortMonth(ym)}
                </SubmitButton>
              </form>
            ) : undefined
          }
        >
          {bills.length === 0 ? (
            <Empty>Cadastre aluguel, internet, plano de saúde, assinaturas… Elas aparecem todo mês sozinhas.</Empty>
          ) : (
            <>
              <SheetHead cols={billCols}>
                <span>Dia</span>
                <span>Conta</span>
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
                  Total por mês ({activeBills.length} {activeBills.length === 1 ? "ativa" : "ativas"})
                </span>
                <span className="text-right tabular-nums">{formatMoney(fixedTotal)}</span>
                <span className="hidden @3xl:col-span-2 @3xl:block" />
              </SheetFoot>
            </>
          )}
          <NewBlock label="Nova conta fixa" open={bills.length === 0}>
            <BillForm ledger={ledger} back={back} cats={cats} />
          </NewBlock>
        </Card>

        {/* -------------------------------- Dívidas -------------------------------- */}
        <Card eyebrow={`${debts.length} em aberto`} title="Dívidas">
          {debts.length === 0 ? (
            <Empty>Nenhuma dívida em aberto. Cartão parcelado, empréstimo, financiamento ou dinheiro emprestado entram aqui.</Empty>
          ) : (
            <>
              <SheetHead cols={debtCols}>
                <span>Dívida</span>
                <span className="text-right">Falta pagar</span>
                <span className="text-right">Parcela</span>
                <span>Progresso</span>
                <span className="text-right">Juros</span>
                <span className="text-right">Ações</span>
              </SheetHead>
              <ul className="divide-y divide-line">
                {debts.map((d) => {
                  const f = debtForecast(d, ym);
                  const paidNow = debtPaidThisMonth(d, monthTxns);
                  return (
                    <li key={d.id} className={`group/row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-3 text-sm ${debtCols}`}>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 font-medium">
                          {d.kind === "cartao" ? <CreditCard size={15} className="shrink-0 text-muted" aria-hidden /> : <Landmark size={15} className="shrink-0 text-muted" aria-hidden />}
                          <span className="truncate">{d.title}</span>
                        </p>
                        <p className="truncate text-xs text-muted">
                          {[DEBT_KINDS[d.kind], d.creditor, d.due_day ? `vence dia ${d.due_day}` : null].filter(Boolean).join(" · ")}
                          {d.interest_rate ? <span className="@3xl:hidden"> · juros de {String(d.interest_rate).replace(".", ",")}%</span> : null}
                        </p>
                      </div>
                      <span className="text-right font-semibold tabular-nums">{formatMoney(d.balance)}</span>
                      <span className="hidden text-right tabular-nums @3xl:block">{d.installment_amount ? formatMoney(d.installment_amount) : "—"}</span>
                      <div className="col-span-full min-w-0 @3xl:col-span-1">
                        <Progress value={debtProgress(d)} tone="ok" />
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {d.installments_total ? `${d.installments_paid}/${d.installments_total} parcelas` : d.installment_amount ? `${formatMoney(d.installment_amount)}/mês` : "sem parcela fixa"}
                          {f.endYm ? ` · quita em ${shortMonth(f.endYm)}/${f.endYm.slice(2, 4)}` : ""}
                        </p>
                      </div>
                      <span className="hidden text-right text-muted tabular-nums @3xl:block">{d.interest_rate ? `${String(d.interest_rate).replace(".", ",")}%` : "—"}</span>
                      <div className="col-span-full flex flex-wrap items-center justify-end @3xl:col-span-1">
                        {paidNow && <span className="mr-1"><Badge tone="ok">pago em {shortMonth(ym)}</Badge></span>}
                        <form action={payDebt} className="mr-1 flex items-center gap-1">
                          <input type="hidden" name="id" value={d.id} />
                          {!d.installment_amount && <input name="amount" required inputMode="decimal" placeholder="R$" aria-label={`Valor pago de ${d.title}`} className={`${inputCls} min-h-10! w-20! py-1!`} />}
                          <SubmitButton pendingText="…" title={`Registrar pagamento de ${d.title}`} className={doneBtnCls}>
                            <Check size={14} aria-hidden /> {d.installment_amount ? "Paguei parcela" : "Paguei"}
                          </SubmitButton>
                        </form>
                        <EditToggle title={`Editar ou pagar a mais: ${d.title}`} label="Pagar a mais" />
                        <form action={deleteDebt}>
                          <input type="hidden" name="id" value={d.id} />
                          <SubmitButton pendingText="" title={`Apagar ${d.title}`} className={`${iconBtnCls} -mr-2.5`}>
                            <Trash2 size={15} aria-hidden />
                          </SubmitButton>
                        </form>
                      </div>
                      <EditPanel>
                        <div className="grid gap-5">
                          <form action={payDebt} className="flex flex-wrap items-end gap-2">
                            <input type="hidden" name="id" value={d.id} />
                            <input type="hidden" name="extra" value="1" />
                            <Field label="Pagar um valor a mais (amortizar)">
                              <input name="amount" required inputMode="decimal" placeholder="0,00" className={`${inputCls} w-32!`} />
                            </Field>
                            <SubmitButton className={btnCls}>Abater do saldo</SubmitButton>
                          </form>
                          <DebtForm ledger={ledger} back={back} debt={d} />
                        </div>
                      </EditPanel>
                    </li>
                  );
                })}
              </ul>
              <SheetFoot cols={debtCols}>
                <span>Total</span>
                <span className="text-right tabular-nums">{formatMoney(debtTotal)}</span>
                <span className="hidden text-right tabular-nums @3xl:block">{installmentsMonth ? formatMoney(installmentsMonth) : ""}</span>
                <span className="hidden @3xl:col-span-3 @3xl:block" />
              </SheetFoot>
            </>
          )}
          <NewBlock label="Nova dívida" open={debtsAll.length === 0}>
            <DebtForm ledger={ledger} back={back} />
          </NewBlock>
          {settled.length > 0 && (
            <details className="group border-t border-line pt-1">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-muted hover:text-fg">
                <ChevronDown size={18} aria-hidden className="transition-transform group-open:rotate-180" /> Quitadas ({settled.length})
              </summary>
              <ul className="divide-y divide-line">
                {settled.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{d.title}</span>
                      <span className="text-xs text-muted">quitada em {shortDate(d.settled_at)}</span>
                    </span>
                    {d.original_amount && <span className="tabular-nums text-muted">{formatMoney(d.original_amount)}</span>}
                    <form action={reopenDebt}>
                      <input type="hidden" name="id" value={d.id} />
                      <SubmitButton pendingText="" className="text-sm font-semibold text-brand underline-offset-4 hover:underline">
                        Reabrir
                      </SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Card>
      </div>
    </>
  );
}

function DueRow({ item: i, today, cols }: { item: DueItem; today: string; cols: string }) {
  const late = i.kind === "despesa" && i.due < today;
  const when = late ? "atrasado" : i.due === today ? "hoje" : null;
  const label = i.kind === "receita" ? "Recebi" : "Paguei";
  return (
    <li className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2 text-sm ${cols}`}>
      <span className={`order-3 @3xl:order-none ${late ? "font-semibold text-danger" : when ? "font-semibold text-warn" : "text-muted @3xl:text-fg"}`}>
        {shortDate(i.due)}
        {when && (
          <>
            <span className="@3xl:hidden">, </span>
            <span className="@3xl:block @3xl:text-xs">{when}</span>
          </>
        )}
      </span>
      <div className="order-1 min-w-0 @3xl:order-none">
        <p className="truncate font-medium">{i.title}</p>
        {i.detail && <p className="truncate text-xs text-muted">{i.detail}</p>}
      </div>
      <span className="hidden @3xl:block">
        <Badge tone={SOURCE[i.source].tone}>{SOURCE[i.source].label}</Badge>
      </span>
      <span className={`order-2 text-right font-semibold tabular-nums @3xl:order-none ${i.kind === "receita" ? "text-income" : ""}`}>{formatMoney(i.amount)}</span>
      <div className="order-4 flex justify-end @3xl:order-none">
        {i.txnId && (
          <form action={toggleTransactionStatus}>
            <input type="hidden" name="id" value={i.txnId} />
            <input type="hidden" name="status" value="pendente" />
            <SubmitButton pendingText="…" title={`${label}: ${i.title}`} className={doneBtnCls}>
              <Check size={14} aria-hidden /> {label}
            </SubmitButton>
          </form>
        )}
        {i.billId && (
          <form action={payBill}>
            <input type="hidden" name="id" value={i.billId} />
            <input type="hidden" name="due_date" value={i.due} />
            <SubmitButton pendingText="…" title={`Paguei: ${i.title}`} className={doneBtnCls}>
              <Check size={14} aria-hidden /> Paguei
            </SubmitButton>
          </form>
        )}
        {i.debtId && (
          <form action={payDebt}>
            <input type="hidden" name="id" value={i.debtId} />
            <SubmitButton pendingText="…" title={`Paguei a parcela: ${i.title}`} className={doneBtnCls}>
              <Check size={14} aria-hidden /> Paguei
            </SubmitButton>
          </form>
        )}
      </div>
    </li>
  );
}

function BillForm({ ledger, back, cats, bill }: { ledger: string; back: string; cats: string[]; bill?: Bill }) {
  const sfx = bill?.id ?? "new";
  return (
    <form action={saveBill} className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.6fr)_8rem_6rem_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
      <input type="hidden" name="ledger" value={ledger} />
      <input type="hidden" name="back" value={back} />
      {bill && <input type="hidden" name="id" value={bill.id} />}
      <Field label="Conta" className="col-span-2 lg:col-span-1">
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

function DebtForm({ ledger, back, debt }: { ledger: string; back: string; debt?: Debt }) {
  const br = (n: number | null | undefined) => (n === null || n === undefined ? undefined : String(n).replace(".", ","));
  return (
    <form action={saveDebt} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <input type="hidden" name="ledger" value={ledger} />
      <input type="hidden" name="back" value={back} />
      {debt && <input type="hidden" name="id" value={debt.id} />}
      <Field label="Dívida" className="col-span-2">
        <input name="title" required defaultValue={debt?.title} placeholder="Ex.: Notebook parcelado" className={inputCls} />
      </Field>
      <Field label="Tipo">
        <select name="kind" defaultValue={debt?.kind ?? "parcelamento"} className={inputCls}>
          {Object.entries(DEBT_KINDS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Com quem">
        <input name="creditor" defaultValue={debt?.creditor ?? undefined} placeholder="Banco, loja, pessoa" className={inputCls} />
      </Field>
      <Field label="Valor total (R$)" hint="Quanto era no começo">
        <input name="original_amount" inputMode="decimal" defaultValue={br(debt?.original_amount)} placeholder="0,00" className={inputCls} />
      </Field>
      <Field label="Falta pagar (R$)" hint="Se vazio, usa o valor total">
        <input name="balance" inputMode="decimal" defaultValue={br(debt?.balance)} placeholder="0,00" className={inputCls} />
      </Field>
      <Field label="Parcela (R$)">
        <input name="installment_amount" inputMode="decimal" defaultValue={br(debt?.installment_amount)} placeholder="0,00" className={inputCls} />
      </Field>
      <Field label="Vence dia">
        <input name="due_day" type="number" min={1} max={31} defaultValue={debt?.due_day ?? undefined} className={inputCls} />
      </Field>
      <Field label="Nº de parcelas">
        <input name="installments_total" type="number" min={1} max={600} defaultValue={debt?.installments_total ?? undefined} placeholder="Ex.: 12" className={inputCls} />
      </Field>
      <Field label="Já pagas">
        <input name="installments_paid" type="number" min={0} max={600} defaultValue={debt?.installments_paid ?? 0} className={inputCls} />
      </Field>
      <Field label="Juros (% ao mês)" hint="Opcional">
        <input name="interest_rate" inputMode="decimal" defaultValue={br(debt?.interest_rate)} placeholder="Ex.: 2,5" className={inputCls} />
      </Field>
      <div className="col-span-2 flex items-end lg:col-span-1">
        <SubmitButton className={`${btnCls} w-full`}>{debt ? "Salvar" : "Adicionar dívida"}</SubmitButton>
      </div>
    </form>
  );
}
