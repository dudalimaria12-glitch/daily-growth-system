import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus, Sparkles, Trash2, Undo2 } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, btnKiteCls, btnSoftCls, Card, iconBtnCls, inputCls, Options } from "@/components/ui";
import { IDEA_CATEGORY, type IdeaCategory } from "@/lib/ideas/options";
import { captureInbox, deleteInbox, moveInbox, organizeInbox, processInbox, undoInbox } from "@/lib/actions/inbox";
import { listPickers } from "@/lib/data/common";
import { shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { INBOX_KIND, LEDGERS } from "@/lib/options";

export const metadata: Metadata = { title: "Inbox" };

type Item = { id: string; body: string; kind: keyof typeof INBOX_KIND | null; created_at: string };

const RESULT_LABEL: Record<string, string> = {
  tasks: "Tarefa",
  ideas: "Ideia",
  projects: "Projeto",
  goals: "Meta",
  library_items: "Biblioteca",
  transactions: "Despesa",
};

/** Para onde dá para mudar um item já organizado (despesa pede valor: use desfazer). */
const MOVE_TO = { tarefa: "Tarefa", ideia: "Ideia", projeto: "Projeto", meta: "Meta", biblioteca: "Biblioteca" };

const RESULT_HREF: Record<string, (id: string) => string> = {
  tasks: () => "/afazeres",
  ideas: () => "/ideias",
  projects: (id) => `/projetos/${id}`,
  goals: (id) => `/metas/${id}`,
  library_items: () => "/biblioteca",
  transactions: () => "/financas/lancamentos",
};

type Recent = { id: string; body: string; result_table: string | null; result_id: string | null; processed_at: string };
type Filed = { title: string; place: string | null; areaId: string | null };

/** Busca título e área do que cada item virou, para mostrar e ajustar. */
async function describeFiled(supabase: Awaited<ReturnType<typeof getDb>>["supabase"], recent: Recent[], areaName: Map<string, string>) {
  const byTable = new Map<string, string[]>();
  for (const r of recent) if (r.result_table && r.result_id) byTable.set(r.result_table, [...(byTable.get(r.result_table) ?? []), r.result_id]);
  const out = new Map<string, Filed>();
  await Promise.all(
    [...byTable].map(async ([table, ids]) => {
      const cols =
        table === "transactions" ? "id, description, ledger, category, amount" : table === "ideas" ? "id, title, category" : table === "library_items" ? "id, title, area_id" : "id, title, area_id";
      const { data } = await supabase.from(table).select(cols).in("id", ids).is("deleted_at", null);
      for (const row of (data ?? []) as unknown as Record<string, string | number | null>[]) {
        const id = String(row.id);
        if (table === "transactions") {
          const amount = Number(row.amount).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
          out.set(id, { title: String(row.description ?? ""), place: `${amount} · ${LEDGERS[row.ledger as keyof typeof LEDGERS] ?? row.ledger}${row.category ? ` · ${row.category}` : ""}`, areaId: null });
        } else if (table === "ideas") {
          out.set(id, { title: String(row.title), place: IDEA_CATEGORY[row.category as IdeaCategory] ?? null, areaId: null });
        } else {
          const areaId = (row.area_id as string | null) ?? null;
          out.set(id, { title: String(row.title), place: areaId ? (areaName.get(areaId) ?? null) : null, areaId });
        }
      }
    }),
  );
  return out;
}

const TARGETS = [
  { to: "tasks", label: "Tarefa" },
  { to: "projects", label: "Projeto" },
  { to: "goals", label: "Meta" },
  { to: "library_items", label: "Biblioteca" },
  { to: "archive", label: "Arquivar" },
];

export default async function InboxPage() {
  const { supabase } = await getDb();
  const [open, recent, pickers] = await Promise.all([
    supabase
      .from("inbox_items")
      .select("id, body, kind, created_at")
      .is("processed_at", null)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("inbox_items")
      .select("id, body, result_table, result_id, processed_at")
      .not("processed_at", "is", null)
      .is("deleted_at", null)
      .order("processed_at", { ascending: false })
      .limit(12),
    listPickers(),
  ]);
  const items = (open.data ?? []) as Item[];
  const recentItems = (recent.data ?? []) as Recent[];
  const areaName = new Map(pickers.areas.map((a) => [a.id, a.title]));
  const filed = await describeFiled(supabase, recentItems, areaName);

  return (
    <>
      <PageHeader title="Inbox" subtitle="Capture sem pensar. A IA já manda cada coisa para o lugar certo; se errar, é só mudar ali embaixo." />
      <div className="grid grid-cols-1 gap-4 lg:gap-5">
        <form action={captureInbox} className="on-sea grid grid-cols-1 gap-3 rounded-3xl bg-sea p-4 text-on-sea sm:p-5">
          <textarea name="body" required rows={2} placeholder="Ideia, tarefa, lembrete, contato, despesa…" className={inputCls} aria-label="Captura" />
          <div className="flex flex-wrap justify-between gap-2">
            <select name="kind" className={`${inputCls} w-auto!`} aria-label="Tipo (opcional)" defaultValue="">
              <Options map={INBOX_KIND} empty="Tipo (opcional)" />
            </select>
            <SubmitButton className={btnKiteCls} pendingText="Organizando…">Capturar</SubmitButton>
          </div>
        </form>

        {items.length === 0 ? (
          <EmptyState done title="Inbox zerada">
            Tudo organizado. O que surgir, capture aqui em cima.
          </EmptyState>
        ) : (
          <Card
            title={`Para organizar (${items.length})`}
            action={
              <form action={organizeInbox}>
                <input type="hidden" name="back" value="/inbox" />
                <SubmitButton className={btnSoftCls} pendingText="Organizando…">
                  <Sparkles size={16} aria-hidden /> Organizar com IA
                </SubmitButton>
              </form>
            }
          >
            <ul className="divide-y divide-line">
              {items.map((i) => (
                <li key={i.id} className="py-4 first:pt-1 last:pb-1">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium break-words whitespace-pre-wrap">{i.body}</p>
                      <p className="mt-0.5 text-sm text-muted">
                        {i.kind ? `${INBOX_KIND[i.kind]}, ` : ""}
                        {shortDate(i.created_at.slice(0, 10))}
                      </p>
                    </div>
                    <form action={deleteInbox} className="-mt-2 -mr-2.5">
                      <input type="hidden" name="id" value={i.id} />
                      <SubmitButton pendingText="" title="Apagar" className={iconBtnCls}>
                        <Trash2 size={15} aria-hidden />
                      </SubmitButton>
                    </form>
                  </div>
                  <form action={processInbox} className="mt-3 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={i.id} />
                    <div className="w-full sm:w-48">
                      <PickerSelect name="area_id" options={pickers.areas} empty="Área (opcional)" label="Área" />
                    </div>
                    {TARGETS.map((t) => (
                      <SubmitButton key={t.to} name="to" value={t.to} className={btnSoftCls} pendingText="">
                        {t.label}
                      </SubmitButton>
                    ))}
                  </form>
                  <details open={i.kind === "despesa"} className="group">
                    <summary className="mt-1 inline-flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded-lg pr-2 text-sm font-semibold text-brand">
                      <Plus size={16} aria-hidden className="transition-transform group-open:rotate-45" /> Registrar como despesa
                    </summary>
                    <form action={processInbox} className="flex flex-wrap items-center gap-2 pt-1">
                      <input type="hidden" name="id" value={i.id} />
                      <input type="hidden" name="to" value="transactions" />
                      <input name="amount" inputMode="decimal" placeholder="R$ 0,00" className={`${inputCls} w-32!`} aria-label="Valor" required />
                      <select name="ledger" className={`${inputCls} w-auto!`} aria-label="Livro" defaultValue="pessoal">
                        <Options map={LEDGERS} />
                      </select>
                      <SubmitButton className={btnCls} pendingText="">Registrar</SubmitButton>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {recentItems.length > 0 && (
          <Card title="Organizados recentemente">
            <ul className="-my-1 divide-y divide-line">
              {recentItems.map((r) => {
                const f = r.result_id ? filed.get(r.result_id) : undefined;
                const gone = r.result_table && r.result_id && !f;
                return (
                  <li key={r.id} className="py-3">
                    <div className="flex flex-col gap-x-3 gap-y-1 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium break-words">{f?.title || r.body.split("\n")[0]}</p>
                        {f?.title && f.title !== r.body.trim() && (
                          <p className="truncate text-sm text-muted" title={r.body}>“{r.body.split("\n")[0]}”</p>
                        )}
                      </div>
                      <span className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <Badge tone="brand">{r.result_table ? (RESULT_LABEL[r.result_table] ?? r.result_table) : "Arquivado"}</Badge>
                        {f?.place && <Badge>{f.place}</Badge>}
                        {gone && <Badge>apagado</Badge>}
                      </span>
                    </div>
                    {r.result_table && r.result_id && !gone && (
                      <details className="group mt-1">
                        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-3 text-sm font-semibold text-brand">
                          <span>Ajustar</span>
                          <Link href={RESULT_HREF[r.result_table]?.(r.result_id) ?? "/inbox"} className="inline-flex items-center gap-1 text-muted hover:text-brand">
                            Abrir <ArrowRight size={14} aria-hidden />
                          </Link>
                        </summary>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <form action={moveInbox} className="flex flex-wrap items-center gap-2">
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="back" value="/inbox" />
                            <select name="to" className={`${inputCls} w-auto!`} aria-label="Mudar para" defaultValue={r.result_table === "ideas" ? "ideia" : r.result_table === "projects" ? "projeto" : r.result_table === "goals" ? "meta" : r.result_table === "library_items" ? "biblioteca" : "tarefa"}>
                              <Options map={MOVE_TO} />
                            </select>
                            <div className="w-full sm:w-48">
                              <PickerSelect name="area_id" options={pickers.areas} empty="Sem área" label="Área" defaultValue={f?.areaId ?? undefined} />
                            </div>
                            <SubmitButton className={btnSoftCls} pendingText="">Mudar</SubmitButton>
                          </form>
                          <form action={undoInbox}>
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="back" value="/inbox" />
                            <SubmitButton className={btnSoftCls} pendingText="" title="Volta para a Inbox e tira o que foi criado">
                              <Undo2 size={15} aria-hidden /> Desfazer
                            </SubmitButton>
                          </form>
                        </div>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
