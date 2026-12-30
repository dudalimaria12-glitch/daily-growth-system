import "server-only";
import { getDb } from "@/lib/db";

export type Txn = {
  id: string;
  ledger: string;
  kind: "receita" | "despesa";
  amount: number;
  occurred_on: string;
  category: string | null;
  description: string | null;
  method: string | null;
  status: "pago" | "pendente";
  is_recurring: boolean;
  /** Gasto fixo que gerou o lançamento. */
  bill_id: string | null;
  /** Dívida que este pagamento abateu. */
  debt_id: string | null;
};

export async function monthTransactions(first: string, last: string, ledgers?: string[]) {
  const { supabase } = await getDb();
  let q = supabase
    .from("transactions")
    .select("id, ledger, kind, amount, occurred_on, category, description, method, status, is_recurring, bill_id, debt_id")
    .is("deleted_at", null)
    .gte("occurred_on", first)
    .lte("occurred_on", last)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (ledgers) q = q.in("ledger", ledgers);
  const rows = ((await q).data ?? []) as Txn[];
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
}

export function summarize(rows: Txn[]) {
  let income = 0,
    expense = 0,
    pendingIn = 0,
    pendingOut = 0;
  for (const r of rows) {
    if (r.kind === "receita") {
      if (r.status === "pago") income += r.amount;
      else pendingIn += r.amount;
    } else {
      if (r.status === "pago") expense += r.amount;
      else pendingOut += r.amount;
    }
  }
  return { income, expense, result: income - expense, pendingIn, pendingOut };
}
