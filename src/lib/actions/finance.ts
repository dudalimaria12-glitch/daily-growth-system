"use server";

import { check, getDb } from "@/lib/db";
import { bool, date, money, oneOf, required, str, uuid } from "@/lib/form";
import { todayISO } from "@/lib/dates";
import { keys, LEDGERS } from "@/lib/options";
import { REGIMES } from "@/lib/finance/tax";
import { nowISO, refresh } from "./shared";

export async function createTransaction(fd: FormData) {
  const { supabase, user } = await getDb();
  const amount = money(fd, "amount");
  if (!amount) throw new Error("Informe um valor maior que zero.");
  check(
    await supabase.from("transactions").insert({
      user_id: user.id,
      ledger: oneOf(fd, "ledger", keys(LEDGERS)) ?? "pessoal",
      kind: oneOf(fd, "kind", ["receita", "despesa"] as const) ?? "despesa",
      amount,
      occurred_on: date(fd, "occurred_on") ?? todayISO(),
      category: str(fd, "category", 80),
      description: str(fd, "description", 300),
      method: str(fd, "method", 80),
      status: oneOf(fd, "status", ["pago", "pendente"] as const) ?? "pago",
      is_recurring: bool(fd, "is_recurring"),
    }),
  );
  refresh(fd);
}

export async function toggleTransactionStatus(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  const paid = fd.get("status") === "pago";
  check(await supabase.from("transactions").update({ status: paid ? "pendente" : "pago" }).eq("id", id));
  refresh();
}

export async function deleteTransaction(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("transactions").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
}

/** Copia os lançamentos recorrentes do mês anterior para o mês informado. Contas fixas ficam de fora: já se repetem na tela Gastos fixos. */
export async function copyRecurring(fd: FormData) {
  const { supabase, user } = await getDb();
  const ledger = oneOf(fd, "ledger", keys(LEDGERS)) ?? "pessoal";
  const from = date(fd, "from_first");
  const to = date(fd, "from_last");
  const target = str(fd, "target_month", 7);
  if (!from || !to || !target || !/^\d{4}-\d{2}$/.test(target)) return;
  const rows = check(
    await supabase
      .from("transactions")
      .select("kind, amount, occurred_on, category, description, method")
      .eq("ledger", ledger)
      .eq("is_recurring", true)
      .is("bill_id", null)
      .is("deleted_at", null)
      .gte("occurred_on", from)
      .lte("occurred_on", to),
  ) as { kind: string; amount: number; occurred_on: string; category: string | null; description: string | null; method: string | null }[];
  if (rows.length === 0) throw new Error("Não há lançamentos recorrentes para copiar do mês anterior. O que está em Gastos fixos já se repete sozinho.");
  const [y, m] = target.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  check(
    await supabase.from("transactions").insert(
      rows.map((r) => ({
        ...r,
        user_id: user.id,
        ledger,
        is_recurring: true,
        status: "pendente",
        occurred_on: `${target}-${String(Math.min(Number(r.occurred_on.slice(8, 10)), lastDay)).padStart(2, "0")}`,
      })),
    ),
  );
  refresh();
}

export async function saveBudget(fd: FormData) {
  const { supabase, user } = await getDb();
  const ledger = oneOf(fd, "ledger", keys(LEDGERS)) ?? "pessoal";
  const category = required(fd, "category", 80);
  const amount = money(fd, "amount");
  if (!amount) throw new Error("Informe o valor do orçamento.");
  const existing = check(
    await supabase.from("budgets").select("id").eq("ledger", ledger).ilike("category", category).is("deleted_at", null),
  ) as { id: string }[];
  if (existing.length) {
    check(await supabase.from("budgets").update({ amount, category }).eq("id", existing[0].id));
  } else {
    check(await supabase.from("budgets").insert({ user_id: user.id, ledger, category, amount }));
  }
  refresh();
}

export async function deleteBudget(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("budgets").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
}

/** Salva o perfil financeiro (regime, dependentes, reserva…) nos metadados da conta. */
export async function saveFinanceProfile(fd: FormData) {
  const { supabase } = await getDb();
  const n = (name: string, max = 1e9) => {
    const v = name === "dependentes" ? (str(fd, name, 3) ?? "0") : str(fd, name, 30);
    if (v === null) return 0;
    const parsed = name === "dependentes" ? Number(v) : (money(fd, name) ?? 0);
    return Math.min(max, Math.max(0, Number.isFinite(parsed) ? parsed : 0));
  };
  const categorias = (str(fd, "categoriasTrabalho", 600) ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)
    .slice(0, 20);
  const profile = {
    regime: oneOf(fd, "regime", keys(REGIMES)) ?? "pf",
    dependentes: Math.round(n("dependentes", 10)),
    iss: n("iss", 5) / 100,
    issFixoPf: n("issFixoPf"),
    contador: n("contador"),
    livroCaixa: n("livroCaixa"),
    reservaAtual: n("reservaAtual"),
    reservaMeses: Math.max(1, Math.round(n("reservaMeses", 24))) || 6,
    categoriasTrabalho: categorias,
  };
  const { error } = await supabase.auth.updateUser({ data: { finance_profile: profile } });
  if (error) throw new Error(error.message);
  refresh(fd);
}
