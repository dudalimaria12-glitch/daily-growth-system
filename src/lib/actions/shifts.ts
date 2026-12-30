"use server";

import { getDb } from "@/lib/db";
import { MAX_SHIFTS, planShifts, SHIFT_CATEGORY, type ExistingShift, type PlannedShift, type ShiftEntry } from "@/lib/finance/shifts";
import { refresh } from "./shared";

type Db = Awaited<ReturnType<typeof getDb>>["supabase"];

const FAILED = "Não consegui falar com o banco agora. Tente de novo em instantes.";

/** O navegador manda os plantões já lidos do arquivo; aqui tudo é conferido de novo. */
function clean(input: unknown): ShiftEntry[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_SHIFTS) return null;
  const out: ShiftEntry[] = [];
  for (const r of input as Partial<ShiftEntry>[]) {
    const ok =
      typeof r?.description === "string" &&
      r.description.trim().length > 0 &&
      r.description.length <= 300 &&
      typeof r.amount === "number" &&
      r.amount > 0 &&
      r.amount < 1e9 &&
      typeof r.occurred_on === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(r.occurred_on) &&
      (r.status === "pago" || r.status === "pendente");
    if (!ok) return null;
    out.push({ description: r.description!.trim(), amount: Math.round(r.amount! * 100) / 100, occurred_on: r.occurred_on!, status: r.status!, payDateKnown: r.payDateKnown === true });
  }
  return out;
}

async function plan(supabase: Db, entries: ShiftEntry[]): Promise<PlannedShift[]> {
  const names = [...new Set(entries.map((e) => e.description))];
  const chunks: string[][] = [];
  for (let i = 0; i < names.length; i += 40) chunks.push(names.slice(i, i + 40));
  const found = await Promise.all(
    chunks.map((list) =>
      supabase
        .from("transactions")
        .select("id, description, amount, occurred_on, status")
        .eq("ledger", "pessoal")
        .eq("kind", "receita")
        .is("deleted_at", null)
        .in("description", list),
    ),
  );
  const existing: ExistingShift[] = [];
  for (const r of found) {
    if (r.error) throw new Error(r.error.message);
    existing.push(...((r.data ?? []) as ExistingShift[]).map((t) => ({ ...t, amount: Number(t.amount) })));
  }
  return planShifts(entries, existing);
}

/** Mostra o que vai acontecer, sem gravar nada. */
export async function previewShifts(input: ShiftEntry[]): Promise<{ plan?: PlannedShift[]; error?: string }> {
  const { supabase } = await getDb();
  const entries = clean(input);
  if (!entries) return { error: `Leio até ${MAX_SHIFTS} plantões por vez. Exporte um período menor.` };
  try {
    return { plan: await plan(supabase, entries) };
  } catch (e) {
    console.error("[plantoes] conferir", e);
    return { error: FAILED };
  }
}

/** Lança os plantões escolhidos como receitas do livro pessoal, sem repetir os que já existem. */
export async function importShifts(input: ShiftEntry[]): Promise<{ created?: number; updated?: number; error?: string }> {
  const { supabase, user } = await getDb();
  const entries = clean(input);
  if (!entries) return { error: "Escolha pelo menos um plantão." };
  let created = 0;
  let updated = 0;
  try {
    const planned = await plan(supabase, entries);
    const fresh = planned.filter((p) => p.action === "novo");
    if (fresh.length) {
      const { error } = await supabase.from("transactions").insert(
        fresh.map((p) => ({
          user_id: user.id,
          ledger: "pessoal",
          kind: "receita",
          category: SHIFT_CATEGORY,
          description: p.description,
          amount: p.amount,
          occurred_on: p.occurred_on,
          status: p.status,
        })),
      );
      if (error) throw new Error(error.message);
      created = fresh.length;
    }
    const changed = planned.filter((p) => p.action === "atualiza" && p.id);
    for (let i = 0; i < changed.length; i += 10) {
      const done = await Promise.all(
        changed.slice(i, i + 10).map((p) => supabase.from("transactions").update({ amount: p.amount, occurred_on: p.occurred_on, status: p.status }).eq("id", p.id!)),
      );
      const bad = done.find((d) => d.error);
      if (bad?.error) throw new Error(bad.error.message);
      updated += done.length;
    }
  } catch (e) {
    console.error("[plantoes] lançar", e);
    refresh();
    return { error: created || updated ? "Parou no meio. Escolha o arquivo de novo: o que já entrou não se repete." : FAILED };
  }
  refresh();
  return { created, updated };
}
