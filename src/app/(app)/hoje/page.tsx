import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, ArrowRight, CalendarCheck, Inbox, Landmark, Star, Wallet } from "lucide-react";
import { HabitWeek } from "@/components/area-tools/habits";
import { GoogleEventList, GoogleNotice } from "@/components/google-events";
import { PageHeader } from "@/components/page-header";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { Card, Stat } from "@/components/ui";
import { monthTransactions, summarize } from "@/lib/data/finance";
import { formatMoney } from "@/lib/form";
import { requireUser } from "@/lib/auth";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { formatToday, greeting, monthInfo, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { listEvents, mergeWithTasks } from "@/lib/google/calendar";
import { ensureRoutineTasks } from "@/lib/routines";

export const metadata: Metadata = { title: "Hoje" };

export default async function HojePage() {
  const user = await requireUser();
  const { supabase } = await getDb();
  const today = todayISO();
  const formatted = formatToday();

  const month = monthInfo(today.slice(0, 7));
  await ensureRoutineTasks();
  const [open, doneToday, inbox, pickers, money, google] = await Promise.all([
    supabase
      .from("tasks")
      .select(TASK_COLS)
      .is("deleted_at", null)
      .not("status", "in", "(concluida,arquivada,inbox)")
      .or(`due_date.lte.${today},top3_on.eq.${today}`)
      .order("starts_at", { ascending: true, nullsFirst: false })
      .order("priority")
      .order("due_date"),
    supabase
      .from("tasks")
      .select(TASK_COLS)
      .is("deleted_at", null)
      .eq("status", "concluida")
      .gte("completed_at", `${today}T00:00:00-03:00`)
      .order("completed_at", { ascending: false }),
    supabase.from("inbox_items").select("id", { count: "exact", head: true }).is("processed_at", null).is("deleted_at", null),
    listPickers(),
    monthTransactions(month.first, month.last, ["pessoal"]),
    listEvents(today, today),
  ]);
  const fin = summarize(money);

  const { tasks, googleOnly } = await mergeWithTasks((open.data ?? []) as Task[], google.events);
  const top3 = tasks.filter((t) => t.top3_on === today);
  const appointments = tasks.filter((t) => t.starts_at && t.due_date === today && t.top3_on !== today);
  const late = tasks.filter((t) => t.due_date && t.due_date < today && t.top3_on !== today);
  const forToday = tasks.filter((t) => t.due_date === today && !t.starts_at && t.top3_on !== today);
  const inboxCount = inbox.count ?? 0;

  const done = (doneToday.data ?? []) as Task[];
  const dayTotal = top3.length + appointments.length + forToday.length + done.length;
  const agendaCount = appointments.length + googleOnly.length;

  return (
    <>
      <PageHeader
        eyebrow={formatted.charAt(0).toUpperCase() + formatted.slice(1)}
        title={`${greeting()}, ${user.name}.`}
        subtitle={
          dayTotal === 0
            ? "Dia livre por enquanto. Que tal escolher o seu Top 3?"
            : `${done.length} de ${dayTotal} coisas do dia feitas${late.length ? ` · ${late.length} atrasada${late.length > 1 ? "s" : ""}` : ""}.`
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Top 3" value={`${top3.length}/3`} icon={Star} hint="prioridades do dia" />
        <Stat label="Compromissos" value={String(agendaCount)} icon={CalendarCheck} hint={google.connected ? "hoje, com o Google" : "com horário hoje"} href="/calendario" />
        <Stat label="Inbox" value={String(inboxCount)} icon={Inbox} hint={inboxCount ? "para organizar" : "tudo organizado"} tone={inboxCount ? "brand" : undefined} href="/inbox" />
        <Stat label="Saldo do mês" value={formatMoney(fin.result)} icon={Wallet} tone={fin.result >= 0 ? "ok" : "danger"} hint="finanças pessoais" href="/financas" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
        <div className="grid gap-5">
          <Card className="bg-gradient-to-br from-brand-soft/70 to-surface">
            <QuickTaskForm placeholder="O que precisa sair hoje?" defaults={{ due_date: today }} pickers={pickers} withTime />
          </Card>

          <Card eyebrow="Foco" title={`Top 3 do dia (${top3.length}/3)`}>
            <TaskList
              tasks={top3}
              pickers={pickers}
              empty="Toque na estrela de uma tarefa para colocá-la no Top 3. Escolha no máximo três."
            />
            {top3.length < 3 && (
              <div className="mt-3">
                <QuickTaskForm placeholder="Adicionar direto ao Top 3…" defaults={{ due_date: today, top3: true }} withDate={false} />
              </div>
            )}
          </Card>

          {(agendaCount > 0 || google.error) && (
            <Card eyebrow="Agenda" title="Compromissos de hoje">
              <GoogleNotice error={google.error} />
              <GoogleEventList events={googleOnly} className={appointments.length ? "mb-2" : ""} />
              {appointments.length > 0 && <TaskList tasks={appointments} pickers={pickers} showDate={false} />}
            </Card>
          )}

          <Card eyebrow="Tarefas" title="Para hoje">
            <TaskList tasks={forToday} pickers={pickers} showDate={false} empty="Nenhuma tarefa marcada para hoje." />
          </Card>

          {late.length > 0 && (
            <Card eyebrow="Atenção" title={<span className="flex items-center gap-2"><AlarmClock size={16} aria-hidden className="text-danger" /> Atrasadas ({late.length})</span>}>
              <TaskList tasks={late} pickers={pickers} />
            </Card>
          )}
        </div>

        <div className="grid gap-5">
          {inboxCount > 0 && (
            <Link href="/inbox" className="group flex items-center gap-3 rounded-3xl bg-fg px-5 py-4 text-sm text-bg shadow-card">
              <Inbox size={18} aria-hidden />
              <span className="flex-1 font-medium">
                {inboxCount === 1 ? "1 item na Inbox para organizar" : `${inboxCount} itens na Inbox para organizar`}
              </span>
              <ArrowRight size={16} aria-hidden className="transition group-hover:translate-x-0.5" />
            </Link>
          )}

          <Card
            eyebrow="Dinheiro do mês"
            title="Finanças pessoais"
            action={
              <Link href="/financas" className="text-xs font-semibold text-brand">
                Abrir →
              </Link>
            }
          >
            <dl className="grid gap-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Entrou</dt>
                <dd className="font-semibold text-income tabular-nums">{formatMoney(fin.income)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Saiu</dt>
                <dd className="font-semibold tabular-nums">{formatMoney(fin.expense)}</dd>
              </div>
              {(fin.pendingIn > 0 || fin.pendingOut > 0) && (
                <div className="flex justify-between gap-2 border-t border-line pt-2 text-xs">
                  <dt className="text-muted">Pendente</dt>
                  <dd className="tabular-nums">
                    +{formatMoney(fin.pendingIn)} · −{formatMoney(fin.pendingOut)}
                  </dd>
                </div>
              )}
            </dl>
            <Link href="/financas/impostos" className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-brand">
              <Landmark size={14} aria-hidden /> Quanto separar para impostos?
            </Link>
          </Card>

          <HabitWeek compact title="Hábitos de hoje" />

          {done.length > 0 && (
            <Card eyebrow="Concluídas" title={`Feitas hoje (${done.length})`}>
              <TaskList tasks={done} showDate={false} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
