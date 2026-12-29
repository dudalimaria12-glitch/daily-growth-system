"use server";

import { check, getDb } from "@/lib/db";
import { date, int, money, oneOf, required, str, uuid } from "@/lib/form";
import { todayISO } from "@/lib/dates";
import { keys, LEDGERS } from "@/lib/options";
import { DEBT_KINDS, dueDate } from "@/lib/finance/bills";
import { nowISO, refresh } from "./shared";

const ledgerOf = (fd: FormData) => oneOf(fd, "ledger", keys(LEDGERS)) ?? "pessoal";

function day(fd: FormData, name: string, fallback: number | null) {
  const d = int(fd, name);
  return d && d >= 1 && d <= 31 ? d : fallback;
}

/** Percentual digitado como "1,99" ou "1.99". */
function rate(fd: FormData) {
  const v = str(fd, "interest_rate", 12);
  if (!v) return null;
  const n = Number(v.replace("%", "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n < 1000 ? Math.round(n * 1000) / 1000 : null;
}

/* ----------------------------- Gastos fixos ----------------------------- */

export async function saveBill(fd: FormData) {
  const { supabase, user } = await getDb();
  const id = uuid(fd, "id");
  const amount = money(fd, "amount");
  if (!amount) throw new Error("Informe o valor da conta.");
  const row = {
    title: required(fd, "title", 120),
    amount,
    due_day: day(fd, "due_day", 10),
    category: str(fd, "category", 80),
    method: str(fd, "method", 80),
    notes: str(fd, "notes", 1000),
  };
  if (id) check(await supabase.from("fixed_bills").update(row).eq("id", id));
  else check(await supabase.from("fixed_bills").insert({ ...row, user_id: user.id, ledger: ledgerOf(fd) }));
  refresh(fd);
}

export async function toggleBillActive(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("fixed_bills").update({ active: fd.get("active") !== "true" }).eq("id", id));
  refresh();
}

export async function deleteBill(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("fixed_bills").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
}

/** Lança o pagamento da conta fixa no mês (pago ou como pendente). */
export async function payBill(fd: FormData) {
  const { supabase, user } = await getDb();
  const id = uuid(fd, "id");
  const due = date(fd, "due_date");
  if (!id || !due) return;
  const bill = check(
    await supabase.from("fixed_bills").select("ledger, title, amount, category, method").eq("id", id).single(),
  ) as { ledger: string; title: string; amount: number; category: string | null; method: string | null };
  const status = fd.get("status") === "pendente" ? "pendente" : "pago";
  check(
    await supabase.from("transactions").insert({
      user_id: user.id,
      ledger: bill.ledger,
      kind: "despesa",
      amount: money(fd, "amount") ?? Number(bill.amount),
      occurred_on: status === "pago" && due > todayISO() ? todayISO() : due,
      category: bill.category ?? "Contas fixas",
      description: bill.title,
      method: bill.method,
      status,
      is_recurring: true,
      bill_id: id,
    }),
  );
  refresh();
}

/** Lança como pendentes, de uma vez, todas as contas fixas do mês que ainda não têm lançamento. */
export async function launchMonthBills(fd: FormData) {
  const { supabase, user } = await getDb();
  const ledger = ledgerOf(fd);
  const ym = str(fd, "ym", 7);
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return;
  const [y, m] = ym.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const bills = check(
    await supabase
      .from("fixed_bills")
      .select("id, title, amount, due_day, category, method, starts_on")
      .eq("ledger", ledger)
      .eq("active", true)
      .is("deleted_at", null),
  ) as { id: string; title: string; amount: number; due_day: number; category: string | null; method: string | null; starts_on: string | null }[];
  const done = check(
    await supabase
      .from("transactions")
      .select("bill_id")
      .not("bill_id", "is", null)
      .is("deleted_at", null)
      .gte("occurred_on", `${ym}-01`)
      .lte("occurred_on", `${ym}-${String(lastDay).padStart(2, "0")}`),
  ) as { bill_id: string }[];
  const have = new Set(done.map((d) => d.bill_id));
  const rows = bills
    .filter((b) => !have.has(b.id) && (!b.starts_on || dueDate(ym, b.due_day) >= b.starts_on))
    .map((b) => ({
      user_id: user.id,
      ledger,
      kind: "despesa",
      amount: Number(b.amount),
      occurred_on: dueDate(ym, b.due_day),
      category: b.category ?? "Contas fixas",
      description: b.title,
      method: b.method,
      status: "pendente",
      is_recurring: true,
      bill_id: b.id,
    }));
  if (rows.length === 0) throw new Error("Todas as contas fixas deste mês já estão lançadas.");
  check(await supabase.from("transactions").insert(rows));
  refresh();
}

/* -------------------------------- Dívidas -------------------------------- */

export async function saveDebt(fd: FormData) {
  const { supabase, user } = await getDb();
  const id = uuid(fd, "id");
  const original = money(fd, "original_amount");
  const balance = money(fd, "balance") ?? original;
  if (!balance) throw new Error("Informe quanto falta pagar.");
  const total = int(fd, "installments_total");
  const paid = int(fd, "installments_paid");
  const row = {
    title: required(fd, "title", 120),
    kind: oneOf(fd, "kind", keys(DEBT_KINDS)) ?? "outro",
    creditor: str(fd, "creditor", 120),
    original_amount: original,
    balance,
    installment_amount: money(fd, "installment_amount"),
    installments_total: total && total > 0 && total <= 600 ? total : null,
    installments_paid: Math.max(0, Math.min(paid ?? 0, total ?? 600)),
    due_day: day(fd, "due_day", null),
    interest_rate: rate(fd),
    notes: str(fd, "notes", 1000),
    settled_at: null,
  };
  if (id) check(await supabase.from("debts").update(row).eq("id", id));
  else check(await supabase.from("debts").insert({ ...row, user_id: user.id, ledger: ledgerOf(fd) }));
  refresh(fd);
}

/** Registra o pagamento de uma parcela (ou de um valor avulso): lança a despesa e abate do saldo. */
export async function payDebt(fd: FormData) {
  const { supabase, user } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  const d = check(
    await supabase
      .from("debts")
      .select("ledger, title, balance, installment_amount, installments_total, installments_paid")
      .eq("id", id)
      .single(),
  ) as { ledger: string; title: string; balance: number; installment_amount: number | null; installments_total: number | null; installments_paid: number };
  const amount = money(fd, "amount") ?? (d.installment_amount ? Number(d.installment_amount) : null);
  if (!amount) throw new Error("Informe o valor pago.");
  const isInstallment = fd.get("extra") !== "1";
  const nextNumber = d.installments_paid + 1;
  const finished = isInstallment && !!d.installments_total && nextNumber >= d.installments_total;
  const balance = finished ? 0 : Math.max(0, Math.round((Number(d.balance) - amount) * 100) / 100);
  const today = todayISO();
  check(
    await supabase.from("transactions").insert({
      user_id: user.id,
      ledger: d.ledger,
      kind: "despesa",
      amount,
      occurred_on: date(fd, "paid_on") ?? today,
      category: "Dívidas e parcelas",
      description: isInstallment && d.installments_total ? `${d.title} (parcela ${nextNumber}/${d.installments_total})` : `${d.title}${isInstallment ? "" : " (amortização)"}`,
      status: "pago",
      debt_id: id,
    }),
  );
  check(
    await supabase
      .from("debts")
      .update({
        balance,
        installments_paid: isInstallment ? nextNumber : d.installments_paid,
        settled_at: balance <= 0 ? today : null,
      })
      .eq("id", id),
  );
  refresh();
}

export async function reopenDebt(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("debts").update({ settled_at: null }).eq("id", id));
  refresh();
}

export async function deleteDebt(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("debts").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
}
