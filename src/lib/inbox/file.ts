import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { localTimestamp, todayISO } from "@/lib/dates";
import { CATEGORY_TO_AREA_TEMPLATE } from "@/lib/ideas/options";
import type { InboxDecision, InboxDestination } from "./ai";

type Db = Awaited<ReturnType<typeof createClient>>;

/** Destino da Inbox → tabela do banco. */
export const DESTINATION_TABLE: Record<InboxDestination, string> = {
  tarefa: "tasks",
  ideia: "ideas",
  projeto: "projects",
  meta: "goals",
  biblioteca: "library_items",
  despesa: "transactions",
};

/** Primeira área de "Minha vida" de cada modelo (areas.template). */
export async function areaIdsByTemplate(supabase: Db) {
  const { data } = await supabase.from("areas").select("id, template").is("deleted_at", null).order("position");
  const map = new Map<string, string>();
  for (const a of (data ?? []) as { id: string; template: string | null }[]) {
    if (a.template && !map.has(a.template)) map.set(a.template, a.id);
  }
  return map;
}

/**
 * Cria o registro no lugar certo e marca o item da Inbox como organizado.
 * `areaId` explícito (escolhido por ela) vence a área sugerida pela IA.
 */
export async function fileInboxItem(
  supabase: Db,
  userId: string,
  item: { id: string; body: string },
  d: InboxDecision,
  areas: Map<string, string>,
  areaId?: string | null,
) {
  const template = CATEGORY_TO_AREA_TEMPLATE[d.category];
  const area = areaId !== undefined ? areaId : template ? (areas.get(template) ?? null) : null;
  const url = item.body.match(/https?:\/\/\S+/)?.[0] ?? null;

  const rows: Record<InboxDestination, Record<string, unknown>> = {
    tarefa: {
      title: d.title,
      description: d.details,
      priority: d.priority,
      due_date: d.due_date,
      starts_at: d.due_date && d.time ? localTimestamp(d.due_date, d.time) : null,
      area_id: area,
    },
    ideia: {
      title: d.title.slice(0, 200),
      summary: d.details ?? (item.body !== d.title ? item.body : null),
      category: d.category,
      kind: "ideia",
      source: "texto",
      transcript: item.body,
    },
    projeto: { title: d.title, notes: d.details, due_date: d.due_date, area_id: area },
    meta: { title: d.title, why_it_matters: d.details, due_date: d.due_date, area_id: area },
    biblioteca: {
      title: d.title,
      body: d.details ?? item.body,
      kind: url ? "link" : /\bcurso/i.test(d.title) ? "curso" : /\blivro/i.test(d.title) ? "livro" : "nota",
      url,
      area_id: area,
    },
    despesa: {
      description: d.title,
      kind: "despesa",
      amount: d.amount,
      ledger: d.ledger,
      category: d.expense_category,
      occurred_on: d.due_date && d.due_date <= todayISO() ? d.due_date : todayISO(),
    },
  };

  const table = DESTINATION_TABLE[d.destination];
  const { data, error } = await supabase
    .from(table)
    .insert({ user_id: userId, ...rows[d.destination] })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { error: e2 } = await supabase
    .from("inbox_items")
    .update({ processed_at: new Date().toISOString(), result_table: table, result_id: (data as { id: string }).id })
    .eq("id", item.id);
  if (e2) throw new Error(e2.message);
}
