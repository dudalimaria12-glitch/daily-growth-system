"use server";

import { check, getDb } from "@/lib/db";
import { money, oneOf, required, uuid } from "@/lib/form";
import { keys, INBOX_KIND, LEDGERS } from "@/lib/options";
import { todayISO } from "@/lib/dates";
import { decideInbox, INBOX_DESTINATIONS, type InboxDecision } from "@/lib/inbox/ai";
import { areaIdsByTemplate, fileInboxItem } from "@/lib/inbox/file";
import { nowISO, refresh } from "./shared";

type Db = Awaited<ReturnType<typeof getDb>>["supabase"];
type Pending = { id: string; body: string; kind: string | null };

/** Pede para a IA organizar os itens; o que falhar fica na Inbox para ela decidir. */
async function autoOrganize(supabase: Db, userId: string, items: Pending[]) {
  if (items.length === 0) return 0;
  const today = todayISO();
  const areas = await areaIdsByTemplate(supabase);
  let done = 0;
  // Poucos por vez, para não estourar o tempo do servidor.
  for (const item of items.slice(0, 10)) {
    try {
      const decision = await decideInbox(item.body, today, item.kind ? INBOX_KIND[item.kind as keyof typeof INBOX_KIND] : null);
      if (!decision) continue;
      await fileInboxItem(supabase, userId, item, decision, areas);
      done++;
    } catch (e) {
      console.error("inbox auto", e);
    }
  }
  return done;
}

export async function captureInbox(fd: FormData) {
  const { supabase, user } = await getDb();
  const item = check(
    await supabase
      .from("inbox_items")
      .insert({
        user_id: user.id,
        body: required(fd, "body", 5000),
        kind: oneOf(fd, "kind", keys(INBOX_KIND)),
      })
      .select("id, body, kind")
      .single(),
  ) as Pending;
  await autoOrganize(supabase, user.id, [item]);
  refresh(fd);
}

/** Botão "Organizar com IA": organiza tudo o que ainda está pendente. */
export async function organizeInbox(fd: FormData) {
  const { supabase, user } = await getDb();
  const items = check(
    await supabase
      .from("inbox_items")
      .select("id, body, kind")
      .is("processed_at", null)
      .is("deleted_at", null)
      .order("created_at")
      .limit(10),
  ) as Pending[];
  await autoOrganize(supabase, user.id, items);
  refresh(fd);
}

/** Tira o registro criado (vai para a lixeira) e devolve o item para a Inbox. */
async function unfile(supabase: Db, id: string) {
  const item = check(
    await supabase.from("inbox_items").select("id, body, result_table, result_id").eq("id", id).single(),
  ) as { id: string; body: string; result_table: string | null; result_id: string | null };
  let title: string | null = null;
  if (item.result_table && item.result_id) {
    const col = item.result_table === "transactions" ? "description" : "title";
    const { data } = await supabase.from(item.result_table).select(col).eq("id", item.result_id).maybeSingle();
    title = ((data as Record<string, string | null> | null)?.[col] as string | null) ?? null;
    check(await supabase.from(item.result_table).update({ deleted_at: nowISO() }).eq("id", item.result_id));
  }
  check(await supabase.from("inbox_items").update({ processed_at: null, result_table: null, result_id: null }).eq("id", id));
  return { item, title };
}

export async function undoInbox(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  await unfile(supabase, id);
  refresh(fd);
}

/** "Mudar": leva o item já organizado para outro lugar ou outra área. */
export async function moveInbox(fd: FormData) {
  const { supabase, user } = await getDb();
  const id = uuid(fd, "id");
  const to = oneOf(fd, "to", INBOX_DESTINATIONS);
  if (!id || !to) return;
  if (to === "despesa") throw new Error("Para virar despesa, desfaça e use \"Registrar como despesa\" com o valor.");
  const { item, title } = await unfile(supabase, id);
  const firstLine = item.body.split("\n")[0].slice(0, 300);
  const decision: InboxDecision = {
    destination: to,
    title: title ?? firstLine,
    details: item.body.trim() !== (title ?? firstLine) ? item.body : null,
    category: "outro",
    priority: 2,
    due_date: null,
    time: null,
    amount: null,
    ledger: "pessoal",
    expense_category: null,
  };
  await fileInboxItem(supabase, user.id, item, decision, new Map(), uuid(fd, "area_id"));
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
