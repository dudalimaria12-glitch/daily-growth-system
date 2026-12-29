import "server-only";
import { isValidMonth, monthInfo, todayISO } from "@/lib/dates";
import { LEDGERS } from "@/lib/options";
import { monthTransactions, summarize, type Txn } from "@/lib/data/finance";
import type { FinanceProfile } from "./profile";
import { compareRegimes } from "./tax";

export type Ledger = keyof typeof LEDGERS;

/** Lê livro e mês da URL das telas de Finanças. */
export function financeParams(sp: Record<string, string | string[] | undefined>) {
  const ledger = (typeof sp.livro === "string" && sp.livro in LEDGERS ? sp.livro : "pessoal") as Ledger;
  const today = todayISO();
  const ym = isValidMonth(sp.mes) ? sp.mes : today.slice(0, 7);
  return { ledger, ym, today, info: monthInfo(ym) };
}

/** Os últimos `n` meses terminando em `ym` (mais antigo primeiro). */
export function lastMonths(ym: string, n: number) {
  const out: string[] = [ym];
  for (let i = 1; i < n; i++) out.unshift(monthInfo(out[0]).prev);
  return out;
}

const SHORT = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
export const shortMonth = (ym: string) => SHORT.format(new Date(`${ym}-15T12:00:00Z`)).replace(".", "");

/** Lançamentos de vários meses de uma vez, agrupados por mês. */
export async function monthlySeries(ym: string, n: number, ledgers: Ledger[]) {
  const months = lastMonths(ym, n);
  const rows = await monthTransactions(`${months[0]}-01`, monthInfo(ym).last, ledgers);
  const byMonth = new Map<string, Txn[]>(months.map((m) => [m, []]));
  for (const r of rows) byMonth.get(r.occurred_on.slice(0, 7))?.push(r);
  return { months, rows, byMonth };
}

/** Receita do trabalho médico (base dos impostos) num conjunto de lançamentos. */
export function workIncome(rows: Pick<Txn, "kind" | "ledger" | "category" | "amount">[], profile: FinanceProfile) {
  const cats = new Set(profile.categoriasTrabalho.map((c) => c.toLowerCase()));
  return rows
    .filter((r) => r.kind === "receita" && r.ledger === "pessoal" && cats.has((r.category ?? "").toLowerCase()))
    .reduce((s, r) => s + r.amount, 0);
}

/** Imposto estimado no regime escolhido para uma receita mensal. */
export function estimateTax(bruto: number, profile: FinanceProfile) {
  if (bruto <= 0) return null;
  const all = compareRegimes({ bruto, ...profile });
  return all.find((r) => r.id === profile.regime) ?? all[0];
}

export { summarize };
