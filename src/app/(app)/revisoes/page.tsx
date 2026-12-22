import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, CalendarDays, ChevronDown, ChevronRight, FolderKanban, Inbox, Target, Trash2, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, Card, Empty, Field, iconBtnCls, inputCls, Tabs } from "@/components/ui";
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
      <PageHeader title="Revisões" subtitle="Rituais curtos para manter tudo em dia." />
      <Tabs current={kind} items={(Object.keys(KINDS) as Kind[]).map((k) => ({ value: k, label: KINDS[k], href: `/revisoes?tipo=${k}` }))} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-5">
        <Card title="Antes de começar" className="lg:col-start-2">
          <ul className="-my-1 divide-y divide-line text-sm">
            {[
              { href: "/inbox", icon: Inbox, text: `${inbox.count ?? 0} ${inbox.count === 1 ? "item" : "itens"} na Inbox` },
              { href: "/hoje", icon: AlarmClock, text: `${late.count ?? 0} ${late.count === 1 ? "tarefa atrasada" : "tarefas atrasadas"}` },
              { href: "/projetos", icon: FolderKanban, text: `${active.count ?? 0} ${active.count === 1 ? "projeto ativo" : "projetos ativos"}` },
              ...(kind !== "diaria"
                ? [
                    { href: "/metas", icon: Target, text: "Ver metas" },
                    { href: "/financas", icon: Wallet, text: "Ver finanças" },
                    { href: "/calendario", icon: CalendarDays, text: "Ver calendário" },
                  ]
                : []),
            ].map(({ href, icon: Icon, text }) => (
              <li key={href}>
                <Link href={href} className="group flex min-h-11 items-center gap-3 font-medium hover:text-brand">
                  <Icon size={18} aria-hidden className="shrink-0 text-brand" />
                  <span className="flex-1">{text}</span>
                  <ChevronRight size={18} aria-hidden className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title={`Revisão ${KINDS[kind].toLowerCase()}`}
          action={doneToday && kind === "diaria" ? <Badge tone="ok">já feita hoje</Badge> : undefined}
          className="lg:col-start-1 lg:row-span-2 lg:row-start-1"
        >
          <form action={saveReview} className="grid grid-cols-1 gap-4">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="back" value={`/revisoes?tipo=${kind}`} />
            {QUESTIONS[kind].map((q) => (
              <label key={q.key} className="grid grid-cols-1 gap-1.5 text-item font-medium text-pretty break-words">
                {q.label}
                <textarea name={`q_${q.key}`} rows={q.rows ?? 2} className={inputCls} />
              </label>
            ))}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <Field label="Data">
                <input type="date" name="review_date" defaultValue={today} max={addDays(today, 1)} className={`${inputCls} w-44! max-w-full`} />
              </Field>
              <SubmitButton className={btnCls}>Salvar revisão</SubmitButton>
            </div>
          </form>
        </Card>

        <Card title="Histórico" className="lg:col-start-2">
          {(history.data ?? []).length === 0 ? (
            <Empty>Nenhuma revisão {KINDS[kind].toLowerCase()} salva ainda.</Empty>
          ) : (
            <ul className="-my-1 divide-y divide-line">
              {(history.data ?? []).map((r) => (
                <li key={r.id} className="flex items-start gap-1 py-1">
                  <details className="group min-w-0 flex-1">
                    <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg text-sm font-semibold hover:text-brand">
                      <ChevronDown size={18} aria-hidden className="shrink-0 text-muted transition-transform group-open:rotate-180" />
                      {shortDate(r.review_date, true)}
                    </summary>
                    <dl className="grid gap-3 pt-1 pb-3 text-sm">
                      {Object.entries(r.answers as Record<string, string>).map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-muted">{labels[k] ?? k}</dt>
                          <dd className="whitespace-pre-wrap">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                  <form action={deleteReview} className="-mr-2.5">
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton pendingText="" title="Apagar revisão" className={iconBtnCls}>
                      <Trash2 size={15} aria-hidden />
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
