/* Contas fixas, pendências e dívidas: regras puras (sem banco), usadas pela tela Contas. */

import { dateOf } from "@/lib/dates";

export const DEBT_KINDS = {
  cartao: "Cartão de crédito",
  emprestimo: "Empréstimo",
  financiamento: "Financiamento",
  parcelamento: "Parcelamento",
  pessoa: "Com alguém",
  outro: "Outra",
} as const;
export type DebtKind = keyof typeof DEBT_KINDS;

export type Bill = {
  id: string;
  title: string;
  amount: number;
  due_day: number;
  category: string | null;
  method: string | null;
  notes: string | null;
  active: boolean;
  /** Primeiro dia em que a conta vale; vazio = sempre valeu. */
  starts_on: string | null;
};

export type Debt = {
  id: string;
  title: string;
  kind: DebtKind;
  creditor: string | null;
  original_amount: number | null;
  balance: number;
  installment_amount: number | null;
  installments_total: number | null;
  installments_paid: number;
  due_day: number | null;
  interest_rate: number | null;
  notes: string | null;
  settled_at: string | null;
};

export type LinkedTxn = {
  id: string;
  kind: "receita" | "despesa";
  amount: number;
  occurred_on: string;
  description: string | null;
  category: string | null;
  status: "pago" | "pendente";
  bill_id: string | null;
  debt_id: string | null;
};

export type BillStatus = { state: "pago" | "lancado" | "aberto" | "pausado" | "futuro"; txn?: LinkedTxn; due: string };

/** Data de vencimento num mês, respeitando meses curtos (dia 31 em fevereiro vira 28/29). */
export function dueDate(ym: string, day: number) {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${ym}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

/** Situação de cada conta fixa no mês: paga, lançada como pendente ou em aberto. */
export function billStatus(bill: Bill, ym: string, monthTxns: LinkedTxn[]): BillStatus {
  const due = dueDate(ym, bill.due_day);
  const mine = monthTxns.filter((t) => t.bill_id === bill.id);
  const paid = mine.find((t) => t.status === "pago");
  if (paid) return { state: "pago", txn: paid, due };
  if (mine[0]) return { state: "lancado", txn: mine[0], due };
  if (!bill.active) return { state: "pausado", due };
  return { state: bill.starts_on && due < bill.starts_on ? "futuro" : "aberto", due };
}

/** A parcela da dívida já foi paga neste mês? */
export function debtPaidThisMonth(debt: Debt, monthTxns: LinkedTxn[]) {
  return monthTxns.some((t) => t.debt_id === debt.id && t.status === "pago");
}

/**
 * Gastos fixos que valem no mês e ainda não viraram lançamento: o que falta sair.
 * Sem data de início, a conta vale a partir do mês em que foi cadastrada (a mesma
 * regra do resumo do Muse), para não inventar gasto em meses antigos.
 */
export function openBills(
  bills: (Pick<Bill, "id" | "title" | "amount" | "due_day" | "category" | "active" | "starts_on"> & { created_at: string })[],
  ym: string,
  monthTxns: { bill_id: string | null }[],
) {
  const launched = new Set(monthTxns.map((t) => t.bill_id));
  return bills
    .map((b) => ({ ...b, due: dueDate(ym, b.due_day) }))
    .filter((b) => b.active && !launched.has(b.id) && (b.starts_on ? b.due >= b.starts_on : ym >= dateOf(b.created_at).slice(0, 7)));
}

/** Parcelas de dívidas que ainda saem no mês. Só do mês atual em diante: o passado é o que foi lançado. */
export function openInstallments(
  debts: Pick<Debt, "id" | "title" | "balance" | "installment_amount" | "installments_total" | "installments_paid" | "due_day">[],
  ym: string,
  thisYm: string,
  monthTxns: { debt_id: string | null }[],
) {
  if (ym < thisYm) return [];
  const launched = new Set(monthTxns.map((t) => t.debt_id));
  return debts.flatMap((d) => {
    if (!d.due_day || !d.installment_amount || launched.has(d.id)) return [];
    const { endYm } = debtForecast(d, thisYm);
    if (endYm && ym > endYm) return [];
    return [{ id: d.id, title: d.title, amount: Math.min(d.installment_amount, d.balance || d.installment_amount), due: dueDate(ym, d.due_day) }];
  });
}

export type DueItem = {
  key: string;
  source: "fixo" | "divida" | "lancamento";
  title: string;
  detail: string | null;
  amount: number;
  due: string;
  kind: "receita" | "despesa";
  /** Lançamento pendente já existente (basta marcar como pago). */
  txnId?: string;
  billId?: string;
  debtId?: string;
};

/**
 * Tudo o que falta pagar (ou receber) até o fim do mês: lançamentos pendentes,
 * contas fixas ainda sem lançamento e parcelas de dívidas do mês.
 */
export function dueItems({
  ym,
  bills,
  debts,
  monthTxns,
  pending,
}: {
  ym: string;
  bills: Bill[];
  debts: Debt[];
  monthTxns: LinkedTxn[];
  pending: LinkedTxn[];
}): DueItem[] {
  const out: DueItem[] = [];
  const billById = new Map(bills.map((b) => [b.id, b]));
  const debtById = new Map(debts.map((d) => [d.id, d]));
  for (const t of pending) {
    const bill = t.bill_id ? billById.get(t.bill_id) : undefined;
    const debt = t.debt_id ? debtById.get(t.debt_id) : undefined;
    out.push({
      key: `t-${t.id}`,
      source: bill ? "fixo" : debt ? "divida" : "lancamento",
      title: t.description ?? t.category ?? (t.kind === "receita" ? "Receita" : "Despesa"),
      detail: t.category,
      amount: t.amount,
      due: t.occurred_on,
      kind: t.kind,
      txnId: t.id,
    });
  }
  for (const b of bills) {
    if (billStatus(b, ym, monthTxns).state !== "aberto") continue;
    out.push({ key: `b-${b.id}`, source: "fixo", title: b.title, detail: b.category, amount: b.amount, due: dueDate(ym, b.due_day), kind: "despesa", billId: b.id });
  }
  for (const d of debts) {
    if (d.settled_at || !d.due_day || !d.installment_amount || debtPaidThisMonth(d, monthTxns)) continue;
    const n = d.installments_total ? ` · parcela ${d.installments_paid + 1}/${d.installments_total}` : "";
    out.push({
      key: `d-${d.id}`,
      source: "divida",
      title: d.title,
      detail: `${DEBT_KINDS[d.kind]}${n}`,
      amount: Math.min(d.installment_amount, d.balance || d.installment_amount),
      due: dueDate(ym, d.due_day),
      kind: "despesa",
      debtId: d.id,
    });
  }
  return out.sort((a, b) => a.due.localeCompare(b.due) || b.amount - a.amount);
}

/** Parcelas que faltam e mês previsto de quitação. */
export function debtForecast(d: Pick<Debt, "balance" | "installment_amount" | "installments_total" | "installments_paid">, ym: string) {
  let left: number | null = null;
  if (d.installments_total) left = Math.max(0, d.installments_total - d.installments_paid);
  else if (d.installment_amount && d.balance > 0) left = Math.ceil(d.balance / d.installment_amount);
  if (left === null || left === 0 || left > 600) return { left, endYm: null as string | null };
  const [y, m] = ym.split("-").map(Number);
  const end = new Date(Date.UTC(y, m - 1 + left - 1, 1)).toISOString().slice(0, 7);
  return { left, endYm: end };
}

/** Quanto da dívida original já foi pago (0 a 100). */
export function debtProgress(d: Debt) {
  if (d.installments_total) return (d.installments_paid / d.installments_total) * 100;
  if (d.original_amount && d.original_amount > 0) return ((d.original_amount - d.balance) / d.original_amount) * 100;
  return 0;
}
