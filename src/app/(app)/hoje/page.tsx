import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, ChevronRight, Inbox, Landmark, Star } from "lucide-react";
import { HabitWeek } from "@/components/area-tools/habits";
import { DayArc, type ArcEvent } from "@/components/day-arc";
import { GoogleEventList, GoogleNotice } from "@/components/google-events";
import type { KitePanel } from "@/components/kite";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { Card, linkCls } from "@/components/ui";
import { monthTransactions, summarize } from "@/lib/data/finance";
import { formatMoney } from "@/lib/form";
import { requireUser } from "@/lib/auth";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { formatToday, greeting, monthInfo, timeOf, todayISO } from "@/lib/dates";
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

  // A vela: um gomo por prioridade do dia, primeiro as feitas.
  const top3Done = done.filter((t) => t.top3_on === today);
  const panels: KitePanel[] = [...top3Done.map(() => "feito" as const), ...top3.map(() => "escolhido" as const)].slice(0, 3);
  const chosen = top3.length + top3Done.length;

  const hourOf = (ts: string) => {
    const [h, m] = timeOf(ts).split(":").map(Number);
    return h + m / 60;
  };
  const events: ArcEvent[] = [
    ...[...tasks, ...done]
      .filter((t) => t.starts_at && t.due_date === today)
      .map((t) => {
        const start = hourOf(t.starts_at!);
        const end = t.ends_at ? hourOf(t.ends_at) : Math.min(start + 1, 24);
        // Plantão que vira a noite termina, no desenho, à meia-noite.
        return { id: t.id, title: t.title, start, end: end > start ? end : 24, done: t.status === "concluida" };
      }),
    // Eventos do Google com hora que começam hoje.
    ...googleOnly
      .filter((e) => e.start && e.date === today)
      .map((e) => {
        const start = hourOf(e.start!);
        const end = e.end && e.endDate === today ? hourOf(e.end) : 24;
        return { id: `g:${e.calendarId}:${e.id}`, title: e.title, start, end: end > start ? end : 24, done: false };
      }),
  ];

  const status =
    dayTotal === 0
      ? "Dia livre por enquanto. Que tal escolher o seu Top 3?"
      : `${done.length} de ${dayTotal} ${dayTotal === 1 ? "coisa do dia feita" : "coisas do dia feitas"}${late.length ? `, ${late.length} atrasada${late.length > 1 ? "s" : ""}` : ""}.`;
  return (
    <>
      {/* O painel do dia: a linha do tempo e a vela do Top 3. */}
      <div className="on-sea mb-4 -mx-4 -mt-6 grid gap-x-10 gap-y-5 bg-sea px-4 pt-5 pb-5 text-on-sea md:mx-0 md:mt-0 md:mb-5 md:rounded-3xl md:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <header className="min-w-0">
          <h1 className="font-display text-[1.75rem] leading-[1.08] font-extrabold tracking-[-0.02em] text-balance break-words md:text-[2.5rem]">
            {greeting()}, {user.name}.
          </h1>
          <p className="mt-1.5 max-w-[42ch] text-base text-pretty">
            <span className="text-on-sea-muted">{formatted.charAt(0).toUpperCase() + formatted.slice(1)}.</span> {status}
          </p>
        </header>
        <div className="min-w-0 self-center lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <DayArc now={hourOf(new Date().toISOString())} events={events} panels={panels} />
        </div>
        <section aria-labelledby="top3" className="min-w-0">
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <h2 id="top3" className="flex items-center gap-2 text-lg font-bold tracking-tight">
              <Star size={18} aria-hidden className="fill-kite-air text-kite-air" /> Top 3 do dia
            </h2>
            {chosen > 0 && (
              <p className="text-sm text-on-sea-muted">
                {top3Done.length} de {chosen} {chosen === 1 ? "feita" : "feitas"}
              </p>
            )}
          </div>
          <TaskList
            tasks={[...top3, ...top3Done]}
            pickers={pickers}
            onSea
            empty="Toque na estrela de uma tarefa para colocá-la no Top 3. Escolha no máximo três."
          />
          {chosen < 3 && (
            <div className="mt-3">
              <QuickTaskForm placeholder="Adicionar direto ao Top 3…" defaults={{ due_date: today, top3: true }} withDate={false} onSea />
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start lg:gap-5">
        <div className="grid min-w-0 gap-4 lg:gap-5">
          {(appointments.length > 0 || googleOnly.length > 0 || google.error) && (
            <Card title="Compromissos de hoje" action={<Link href="/calendario" className={`text-sm ${linkCls}`}>Calendário</Link>}>
              <GoogleNotice error={google.error} />
              <GoogleEventList events={googleOnly} />
              {appointments.length > 0 && <TaskList tasks={appointments} pickers={pickers} showDate={false} />}
            </Card>
          )}

          <Card title="Para hoje">
            <QuickTaskForm placeholder="O que precisa sair hoje?" defaults={{ due_date: today }} pickers={pickers} withTime />
            <div className="mt-3">
              <TaskList tasks={forToday} pickers={pickers} showDate={false} empty="Nenhuma tarefa marcada para hoje." />
            </div>
          </Card>

          {late.length > 0 && (
            <Card
              title={
                <span className="flex items-center gap-2">
                  <AlarmClock size={18} aria-hidden className="text-danger" /> Atrasadas ({late.length})
                </span>
              }
            >
              <TaskList tasks={late} pickers={pickers} />
            </Card>
          )}
        </div>

        <div className="grid min-w-0 gap-4 lg:gap-5">
          <Link href="/inbox" className="flex min-h-14 items-center gap-3 rounded-3xl bg-surface px-4 py-3 text-sm transition-colors hover:bg-brand-soft sm:px-5">
            <Inbox size={20} aria-hidden className="shrink-0 text-brand" />
            <span className="flex-1 font-semibold">
              {inboxCount === 0
                ? "Inbox em dia"
                : inboxCount === 1
                  ? "1 item na Inbox para organizar"
                  : `${inboxCount} itens na Inbox para organizar`}
            </span>
            <ChevronRight size={18} aria-hidden className="text-muted" />
          </Link>

          <Card
            title="Finanças pessoais"
            eyebrow="Neste mês"
            action={
              <Link href="/financas" className={`text-sm ${linkCls}`}>
                Abrir
              </Link>
            }
          >
            <dl className="grid gap-2 text-sm">
              <div className="flex flex-wrap justify-between gap-x-2">
                <dt className="text-muted">Entrou</dt>
                <dd className="ml-auto font-semibold text-income tabular-nums">{formatMoney(fin.income)}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-2">
                <dt className="text-muted">Saiu</dt>
                <dd className="ml-auto font-semibold tabular-nums">{formatMoney(fin.expense)}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 border-t border-line pt-2">
                <dt className="font-semibold">Saldo do mês</dt>
                <dd className={`ml-auto text-lg font-bold tracking-tight tabular-nums ${fin.result >= 0 ? "text-ok" : "text-danger"}`}>{formatMoney(fin.result)}</dd>
              </div>
              {(fin.pendingIn > 0 || fin.pendingOut > 0) && (
                <div className="flex flex-wrap justify-between gap-x-2 text-note">
                  <dt className="text-muted">Pendente</dt>
                  <dd className="ml-auto text-right tabular-nums">
                    +{formatMoney(fin.pendingIn)} · −{formatMoney(fin.pendingOut)}
                  </dd>
                </div>
              )}
            </dl>
            <Link href="/financas/impostos" className={`mt-2 inline-flex min-h-10 items-center gap-1.5 text-sm ${linkCls}`}>
              <Landmark size={16} aria-hidden /> Quanto separar para impostos?
            </Link>
          </Card>

          <HabitWeek compact title="Hábitos de hoje" />

          {done.length > 0 && (
            <Card title={`Feitas hoje (${done.length})`}>
              <TaskList tasks={done} showDate={false} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
