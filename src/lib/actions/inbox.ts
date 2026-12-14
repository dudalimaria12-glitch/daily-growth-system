"use server";

import { check, getDb } from "@/lib/db";
import { money, oneOf, required, uuid } from "@/lib/form";
import { keys, INBOX_KIND, LEDGERS } from "@/lib/options";
import { nowISO, refresh } from "./shared";

export async function captureInbox(fd: FormData) {
  const { supabase, user } = await getDb();
  check(
    await supabase.from("inbox_items").insert({
      user_id: user.id,
      body: required(fd, "body", 5000),
      kind: oneOf(fd, "kind", keys(INBOX_KIND)),
    }),
  );
  refresh(fd);
}

/** Converte um item da Inbox em tarefa, projeto, meta, nota ou lançamento. */
export async function processInbox(fd: FormData) {
  const { supabase, user } = await getDb();
  const id = uuid(fd, "id");
  const to = oneOf(fd, "to", ["tasks", "projects", "goals", "library_items", "transactions", "archive"] as const);
  if (!id || !to) return;
  const item = check(await supabase.from("inbox_items").select("id, body").eq("id", id).single()) as { id: string; body: string };
  const title = (item.body as string).split("\n")[0].slice(0, 300);
  let resultId: string | null = null;

  if (to !== "archive") {
    const rows: Record<string, Record<string, unknown>> = {
      tasks: { title, description: item.body !== title ? item.body : null, area_id: uuid(fd, "area_id") },
      projects: { title, notes: item.body !== title ? item.body : null, area_id: uuid(fd, "area_id") },
      goals: { title, why_it_matters: item.body !== title ? item.body : null, area_id: uuid(fd, "area_id") },
      library_items: { title, body: item.body, kind: /^https?:\/\//.test(title) ? "link" : "nota", url: /^https?:\/\/\S+$/.test(title) ? title : null },
      transactions: {
        description: title,
        kind: "despesa",
        amount: money(fd, "amount"),
        ledger: oneOf(fd, "ledger", keys(LEDGERS)) ?? "pessoal",
      },
    };
    if (to === "transactions" && !rows.transactions.amount) throw new Error("Informe o valor da despesa.");
    const created = check(
      await supabase.from(to).insert({ user_id: user.id, ...rows[to] }).select("id").single(),
    ) as { id: string };
    resultId = created.id as string;
  }

  check(
    await supabase
      .from("inbox_items")
      .update({ processed_at: nowISO(), result_table: to === "archive" ? null : to, result_id: resultId })
      .eq("id", id),
  );
  refresh();
}

export async function deleteInbox(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("inbox_items").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
}
