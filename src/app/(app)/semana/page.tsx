import type { Metadata } from "next";
import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { GoogleEventList, GoogleNotice } from "@/components/google-events";
import { Kite, type KitePanel } from "@/components/kite";
import { PageHeader } from "@/components/page-header";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { Card, Empty, PeriodNav } from "@/components/ui";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { addDays, mondayOf, shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { eventsOn, listEvents, mergeWithTasks } from "@/lib/google/calendar";
import { ensureRoutineTasks } from "@/lib/routines";

export const metadata: Metadata = { title: "Semana" };

export default async function SemanaPage({ searchParams }: PageProps<"/semana">) {
  const sp = await searchParams;
  const today = todayISO();
  const base = typeof sp.de === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.de) ? mondayOf(sp.de) : mondayOf(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(base, i));
  const { supabase } = await getDb();
  await ensureRoutineTasks();

  const [tasks, noDate, projects, content, pickers, google] = await Promise.all([
    supabase
      .from("tasks")
      .select(TASK_COLS)
      .is("deleted_at", null)
      .neq("status", "arquivada")
      .gte("due_date", days[0])
      .lte("due_date", days[6])
      .order("starts_at", { ascending: true, nullsFirst: false })
      .order("priority"),
    supabase
      .from("tasks")
      .select(TASK_COLS)
      .is("deleted_at", null)
      .is("due_date", null)
      .not("status", "in", "(concluida,arquivada)")
      .order("priority")
      .order("created_at", { ascending: false })
      .limit(30),
    supabase.from("projects").select("id, title, due_date").is("deleted_at", null).eq("status", "ativo").order("due_date", { nullsFirst: false }),
    supabase
      .from("content_items")
      .select("id, title, publish_on, status, context")
      .is("deleted_at", null)
      .gte("publish_on", days[0])
      .lte("publish_on", days[6]),
    listPickers(),
    listEvents(days[0], days[6]),
  ]);
  const { tasks: all, googleOnly } = await mergeWithTasks((tasks.data ?? []) as Task[], google.events);
  const open = all.filter((t) => t.status !== "concluida");
  const doneCount = all.length - open.length;
  const minutes = open.reduce((s, t) => {
    if (t.starts_at && t.ends_at) return s + (new Date(t.ends_at).getTime() - new Date(t.starts_at).getTime()) / 60000;
    return s;
  }, 0);

  return (
    <>
      <PageHeader
        title={days.includes(today) ? "Esta semana" : `Semana de ${shortDate(days[0])}`}
        subtitle={`${shortDate(days[0])} a ${shortDate(days[6])} · ${open.length} ${open.length === 1 ? "aberta" : "abertas"} · ${doneCount} ${doneCount === 1 ? "feita" : "feitas"}${minutes ? ` · ${Math.round(minutes / 60)}h com horário` : ""}`}
        action={
          <PeriodNav
            prev={`/semana?de=${addDays(base, -7)}`}
            current="/semana"
            next={`/semana?de=${addDays(base, 7)}`}
            unit={["Semana anterior", "Próxima semana"]}
          />
        }
      />
      <nav aria-label="Dias da semana" className="on-sea mb-4 grid grid-cols-7 gap-1 rounded-3xl bg-sea p-2 text-on-sea sm:p-3 xl:mb-5">
        {days.map((d) => {
          const list = all.filter((t) => t.due_date === d);
          const left = list.filter((t) => t.status !== "concluida").length;
          const picks = all.filter((t) => t.top3_on === d);
          const panels: KitePanel[] = [
            ...picks.filter((t) => t.status === "concluida").map(() => "feito" as const),
            ...picks.filter((t) => t.status !== "concluida").map(() => "escolhido" as const),
          ];
          const [weekday, date] = shortDate(d, true).split(", ");
          return (
            <a
              key={d}
              href={`#dia-${d}`}
              aria-label={`${shortDate(d, true)}${d === today ? ", hoje" : ""}: ${left} ${left === 1 ? "tarefa aberta" : "tarefas abertas"}, ${picks.length} no Top 3`}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-0.5 py-2.5 transition-colors ${d === today ? "bg-on-sea text-[#05403e]" : "hover:bg-sea-2"}`}
            >
              <span className={`text-xs ${d === today ? "font-semibold" : "text-on-sea-muted"}`}>{weekday}</span>
              <span className="text-lg leading-none font-bold sm:text-xl">{date.split(" ")[0]}</span>
              <Kite flat panels={panels} className={`mt-1 w-9 sm:w-11 ${d === today ? "text-[#d81e63]" : "text-kite-air"}`} />
              <span className={`text-xs ${d === today ? "font-medium" : "text-on-sea-muted"}`}>{left || (list.length ? "feito" : "livre")}</span>
            </a>
          );
        })}
      </nav>

      <GoogleNotice error={google.error} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] xl:grid-rows-[auto_auto_1fr] xl:items-start xl:gap-5">
        <Card className="xl:col-start-2">
          <QuickTaskForm placeholder="Planejar tarefa para a semana…" defaults={{ due_date: days.includes(today) ? today : days[0] }} pickers={pickers} withTime />
        </Card>

        <ol className="min-w-0 divide-y divide-line overflow-hidden rounded-3xl bg-surface xl:col-start-1 xl:row-span-3 xl:row-start-1">
          {days.map((d) => {
            const list = all.filter((t) => t.due_date === d);
            const posts = (content.data ?? []).filter((c) => c.publish_on === d);
            const events = eventsOn(googleOnly, d);
            const isToday = d === today;
            const [weekday, date] = shortDate(d, true).split(", ");
            return (
              <li
                key={d}
                id={`dia-${d}`}
                aria-current={isToday ? "date" : undefined}
                className={`grid scroll-mt-20 grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 px-4 py-3 sm:grid-cols-[3.75rem_minmax(0,1fr)] sm:px-5 sm:py-4 ${isToday ? "bg-brand-soft/55" : ""}`}
              >
                <h2 className={`pt-1.5 leading-none ${d < today ? "text-muted" : isToday ? "text-brand" : ""}`}>
                  <span className={`block text-xs ${isToday ? "font-bold" : "font-medium text-muted"}`} style={{ fontStretch: "100%" }}>
                    {isToday ? "hoje" : weekday}
                  </span>
                  <span className="mt-1 block text-2xl font-extrabold tracking-tight">{date.split(" ")[0]}</span>
                  <span className="sr-only">{date.slice(date.indexOf(" "))}</span>
                </h2>
                <div className="min-w-0">
                  {posts.length > 0 && (
                    <ul className="grid gap-1 pt-2 pb-1 text-sm">
                      {posts.map((p) => (
                        <li key={p.id} className="flex items-center gap-3 text-muted">
                          <span className="grid w-6 shrink-0 place-items-center">
                            <Clapperboard size={16} aria-hidden />
                          </span>
                          <span className="min-w-0">
                            Publicar: <span className="font-medium text-fg">{p.title}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <GoogleEventList events={events} />
                  {list.length > 0 ? (
                    <TaskList tasks={list} pickers={pickers} showDate={false} />
                  ) : (
                    posts.length === 0 && events.length === 0 && <p className="flex min-h-12 items-center text-sm text-muted">Livre</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <Card title="Sem data" className="xl:col-start-2">
          <TaskList tasks={(noDate.data ?? []) as Task[]} pickers={pickers} empty="Nenhuma tarefa sem data." />
        </Card>

        <Card title="Projetos ativos" className="xl:col-start-2">
          {(projects.data ?? []).length === 0 ? (
            <Empty>Nenhum projeto ativo.</Empty>
          ) : (
            <ul className="-my-1 divide-y divide-line text-sm">
              {(projects.data ?? []).map((p) => (
                <li key={p.id}>
                  <Link href={`/projetos/${p.id}`} className="flex min-h-11 items-center justify-between gap-2 font-medium hover:text-brand">
                    <span>{p.title}</span>
                    {p.due_date && <span className="shrink-0 text-xs text-muted">{shortDate(p.due_date)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
