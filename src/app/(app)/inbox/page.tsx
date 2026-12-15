import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, btnGhostCls, Card, Empty, iconBtnCls, inputCls, Options } from "@/components/ui";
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
      <PageHeader eyebrow="Dia a dia" title="Inbox" subtitle="Capture sem pensar. Organize depois, na revisão." />
      <div className="grid gap-4">
        <Card>
          <form action={captureInbox} className="grid gap-2">
            <textarea name="body" required rows={2} placeholder="Ideia, tarefa, lembrete, contato, despesa…" className={inputCls} aria-label="Captura" />
            <div className="flex gap-2">
              <select name="kind" className={`${inputCls} w-auto!`} aria-label="Tipo (opcional)" defaultValue="">
                <Options map={INBOX_KIND} empty="Tipo (opcional)" />
              </select>
              <SubmitButton className={btnCls}>Capturar</SubmitButton>
            </div>
          </form>
        </Card>

        <Card title={`Para organizar (${items.length})`}>
          {items.length === 0 ? (
            <Empty>Inbox zerada. ✨</Empty>
          ) : (
            <ul className="grid gap-3">
              {items.map((i) => (
                <li key={i.id} className="rounded-xl border border-line p-3">
                  <div className="flex items-start gap-2">
                    <p className="min-w-0 flex-1 whitespace-pre-wrap text-sm">{i.body}</p>
                    {i.kind && <Badge tone="brand">{INBOX_KIND[i.kind]}</Badge>}
                    <span className="text-xs text-muted">{shortDate(i.created_at.slice(0, 10))}</span>
                    <form action={deleteInbox}>
                      <input type="hidden" name="id" value={i.id} />
                      <SubmitButton pendingText="" title="Apagar" className={iconBtnCls}>
                        <Trash2 size={14} aria-hidden />
                      </SubmitButton>
                    </form>
                  </div>
                  <form action={processInbox} className="mt-2 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={i.id} />
                    <div className="w-44">
                      <PickerSelect name="area_id" options={pickers.areas} empty="Área (opcional)" label="Área" />
                    </div>
                    <SubmitButton name="to" value="tasks" className={btnGhostCls} pendingText="">Tarefa</SubmitButton>
                    <SubmitButton name="to" value="projects" className={btnGhostCls} pendingText="">Projeto</SubmitButton>
                    <SubmitButton name="to" value="goals" className={btnGhostCls} pendingText="">Meta</SubmitButton>
                    <SubmitButton name="to" value="library_items" className={btnGhostCls} pendingText="">Biblioteca</SubmitButton>
                    <SubmitButton name="to" value="archive" className={btnGhostCls} pendingText="">Arquivar</SubmitButton>
                  </form>
                  <form action={processInbox} className="mt-2 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="to" value="transactions" />
                    <input name="amount" inputMode="decimal" placeholder="R$ 0,00" className={`${inputCls} w-28!`} aria-label="Valor" required />
                    <select name="ledger" className={`${inputCls} w-auto!`} aria-label="Livro" defaultValue="pessoal">
                      <Options map={LEDGERS} />
                    </select>
                    <SubmitButton className={btnGhostCls} pendingText="">Registrar como despesa</SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {(recent.data ?? []).length > 0 && (
          <Card title="Organizados recentemente">
            <ul className="grid gap-1 text-sm text-muted">
              {(recent.data ?? []).map((r) => (
                <li key={r.id} className="truncate">
                  {r.body.split("\n")[0]} · {r.result_table ? RESULT_LABEL[r.result_table] : "arquivado"}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
