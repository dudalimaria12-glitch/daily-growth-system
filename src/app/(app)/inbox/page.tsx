import type { Metadata } from "next";
import { Plus, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { btnCls, btnKiteCls, btnSoftCls, Card, iconBtnCls, inputCls, Options } from "@/components/ui";
import { captureInbox, deleteInbox, processInbox } from "@/lib/actions/inbox";
import { listPickers } from "@/lib/data/common";
import { shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { INBOX_KIND, LEDGERS } from "@/lib/options";

export const metadata: Metadata = { title: "Inbox" };

type Item = { id: string; body: string; kind: keyof typeof INBOX_KIND | null; created_at: string };

const RESULT_LABEL: Record<string, string> = {
  tasks: "virou tarefa",
  projects: "virou projeto",
  goals: "virou meta",
  library_items: "foi para a biblioteca",
  transactions: "virou lançamento",
};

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
      .select("id, body, result_table, processed_at")
      .not("processed_at", "is", null)
      .is("deleted_at", null)
      .order("processed_at", { ascending: false })
      .limit(8),
    listPickers(),
  ]);
  const items = (open.data ?? []) as Item[];

  return (
    <>
      <PageHeader title="Inbox" subtitle="Capture sem pensar. Organize depois, na revisão." />
      <div className="grid grid-cols-1 gap-4 lg:gap-5">
        <form action={captureInbox} className="on-sea grid grid-cols-1 gap-3 rounded-3xl bg-sea p-4 text-on-sea sm:p-5">
          <textarea name="body" required rows={2} placeholder="Ideia, tarefa, lembrete, contato, despesa…" className={inputCls} aria-label="Captura" />
          <div className="flex flex-wrap justify-between gap-2">
            <select name="kind" className={`${inputCls} w-auto!`} aria-label="Tipo (opcional)" defaultValue="">
              <Options map={INBOX_KIND} empty="Tipo (opcional)" />
            </select>
            <SubmitButton className={btnKiteCls}>Capturar</SubmitButton>
          </div>
        </form>

        {items.length === 0 ? (
          <EmptyState done title="Inbox zerada">
            Tudo organizado. O que surgir, capture aqui em cima.
          </EmptyState>
        ) : (
          <Card title={`Para organizar (${items.length})`}>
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

        {(recent.data ?? []).length > 0 && (
          <Card title="Organizados recentemente">
            <ul className="-my-1 divide-y divide-line text-sm">
              {(recent.data ?? []).map((r) => (
                <li key={r.id} className="flex items-baseline justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">{r.body.split("\n")[0]}</span>
                  <span className="shrink-0 text-muted">{r.result_table ? RESULT_LABEL[r.result_table] : "arquivado"}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
