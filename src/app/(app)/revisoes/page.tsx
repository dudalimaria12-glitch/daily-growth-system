import type { Metadata } from "next";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { btnCls, Card, Disclosure, Empty, Field, iconBtnCls, inputCls, Tabs } from "@/components/ui";
import { deleteReview, saveReview } from "@/lib/actions/areas";
import { addDays, shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "Revisões" };

const KINDS = { diaria: "Diária", semanal: "Semanal", mensal: "Mensal", anual: "Anual" } as const;
type Kind = keyof typeof KINDS;

const QUESTIONS: Record<Kind, { key: string; label: string; rows?: number }[]> = {
  diaria: [
    { key: "inbox", label: "Processei a Inbox? O que entrou de importante?" },
    { key: "agenda", label: "O que tem na agenda hoje?" },
    { key: "top3", label: "Meu Top 3 de hoje" },
    { key: "energia", label: "Como está minha energia (e o que ajusto por isso)?" },
    { key: "gratidao", label: "Uma gratidão", rows: 1 },
  ],
  semanal: [
    { key: "vitorias", label: "O que deu certo esta semana?" },
    { key: "pendencias", label: "O que ficou para trás e por quê?" },
    { key: "projetos", label: "Como estão os projetos ativos? Qual o próximo passo de cada um?" },
    { key: "agenda", label: "Compromissos da próxima semana e capacidade real" },
    { key: "prioridades", label: "As 3 prioridades da próxima semana" },
  ],
  mensal: [
    { key: "metas", label: "Como avançaram as metas? Manter, ajustar, pausar ou concluir?" },
    { key: "financas", label: "Finanças: resultado do mês, o que chamou atenção?" },
    { key: "areas", label: "Progresso por área (estudos, Daily, Glow, agência, saúde, fé…)" },
    { key: "aprendizados", label: "Principais aprendizados" },
    { key: "foco", label: "Foco do próximo mês" },
  ],
  anual: [
    { key: "ano", label: "Como foi o ano, em poucas palavras?" },
    { key: "conquistas", label: "Conquistas de que me orgulho" },
    { key: "aprendizados", label: "O que aprendi" },
    { key: "deixar", label: "O que quero deixar para trás" },
    { key: "direcao", label: "Direção e metas para o próximo ciclo" },
  ],
};

export default async function RevisoesPage({ searchParams }: PageProps<"/revisoes">) {
  const sp = await searchParams;
  const kind: Kind = typeof sp.tipo === "string" && sp.tipo in KINDS ? (sp.tipo as Kind) : "diaria";
  const today = todayISO();
  const { supabase } = await getDb();

  const [history, inbox, late, active] = await Promise.all([
    supabase.from("reviews").select("id, kind, review_date, answers").eq("kind", kind).is("deleted_at", null).order("review_date", { ascending: false }).limit(20),
    supabase.from("inbox_items").select("id", { count: "exact", head: true }).is("processed_at", null).is("deleted_at", null),
    supabase.from("tasks").select("id", { count: "exact", head: true }).is("deleted_at", null).not("status", "in", "(concluida,arquivada)").lt("due_date", today),
    supabase.from("projects").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("status", "ativo"),
  ]);
  const doneToday = (history.data ?? []).some((r) => r.review_date === today);
  const labels = Object.fromEntries(QUESTIONS[kind].map((q) => [q.key, q.label]));

  return (
    <>
      <PageHeader eyebrow="Planejar" title="Revisões" subtitle="Rituais curtos para manter tudo em dia." />
      <Tabs current={kind} items={(Object.keys(KINDS) as Kind[]).map((k) => ({ value: k, label: KINDS[k], href: `/revisoes?tipo=${k}` }))} />
      <div className="grid gap-4">
        <Card title="Antes de começar">
          <ul className="grid gap-1 text-sm">
            <li>
              📥 <Link href="/inbox" className="text-brand">{inbox.count ?? 0} itens na Inbox</Link>
            </li>
            <li>
              ⏰ <Link href="/hoje" className="text-brand">{late.count ?? 0} tarefas atrasadas</Link>
            </li>
            <li>
              📁 <Link href="/projetos" className="text-brand">{active.count ?? 0} projetos ativos</Link>
            </li>
            {kind !== "diaria" && (
              <li>
                🎯 <Link href="/metas" className="text-brand">Ver metas</Link> · 💰 <Link href="/financas" className="text-brand">Ver finanças</Link> ·{" "}
                <Link href="/calendario" className="text-brand">📅 Calendário</Link>
              </li>
            )}
          </ul>
        </Card>

        <Card title={`Revisão ${KINDS[kind].toLowerCase()}${doneToday && kind === "diaria" ? " · já feita hoje ✓" : ""}`}>
          <form action={saveReview} className="grid gap-3">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="back" value={`/revisoes?tipo=${kind}`} />
            {QUESTIONS[kind].map((q) => (
              <Field key={q.key} label={q.label}>
                <textarea name={`q_${q.key}`} rows={q.rows ?? 2} className={inputCls} />
              </Field>
            ))}
            <Field label="Data">
              <input type="date" name="review_date" defaultValue={today} max={addDays(today, 1)} className={`${inputCls} w-auto!`} />
            </Field>
            <div>
              <SubmitButton className={btnCls}>Salvar revisão</SubmitButton>
            </div>
          </form>
        </Card>

        <Card title="Histórico">
          {(history.data ?? []).length === 0 ? (
            <Empty>Nenhuma revisão {KINDS[kind].toLowerCase()} salva ainda.</Empty>
          ) : (
            <div className="grid gap-2">
              {(history.data ?? []).map((r) => (
                <div key={r.id} className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <Disclosure summary={shortDate(r.review_date, true)}>
                      <dl className="grid gap-2 text-sm">
                        {Object.entries(r.answers as Record<string, string>).map(([k, v]) => (
                          <div key={k}>
                            <dt className="text-xs font-medium text-muted">{labels[k] ?? k}</dt>
                            <dd className="whitespace-pre-wrap">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </Disclosure>
                  </div>
                  <form action={deleteReview}>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton pendingText="" title="Apagar revisão" className={iconBtnCls}>
                      <Trash2 size={14} aria-hidden />
                    </SubmitButton>
                  </form>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
