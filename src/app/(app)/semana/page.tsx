import type { Metadata } from "next";
import Link from "next/link";
import { GoogleEventList, GoogleNotice } from "@/components/google-events";
import { PageHeader } from "@/components/page-header";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { Badge, Card, Empty } from "@/components/ui";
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
        eyebrow="Dia a dia"
        title="Esta semana"
        subtitle={`${shortDate(days[0])} a ${shortDate(days[6])} · ${open.length} abertas · ${doneCount} feitas${minutes ? ` · ${Math.round(minutes / 60)}h com horário` : ""}`}
        action={
          <div className="flex gap-1 text-sm">
            <Link href={`/semana?de=${addDays(base, -7)}`} className="rounded-lg px-2 py-1 hover:bg-surface-2" aria-label="Semana anterior">←</Link>
            <Link href="/semana" className="rounded-lg px-2 py-1 hover:bg-surface-2">Hoje</Link>
            <Link href={`/semana?de=${addDays(base, 7)}`} className="rounded-lg px-2 py-1 hover:bg-surface-2" aria-label="Próxima semana">→</Link>
          </div>
        }
      />
      <div className="grid gap-4">
        <GoogleNotice error={google.error} />
        <Card>
          <QuickTaskForm placeholder="Planejar tarefa para a semana…" defaults={{ due_date: days.includes(today) ? today : days[0] }} pickers={pickers} withTime />
        </Card>

        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {days.map((d) => {
          const list = all.filter((t) => t.due_date === d);
          const posts = (content.data ?? []).filter((c) => c.publish_on === d);
          const events = eventsOn(googleOnly, d);
          return (
            <Card
              key={d}
              className={d === today ? "border-brand/40 lg:col-span-2" : ""}
              title={
                <span className={d === today ? "text-brand" : ""}>
                  {shortDate(d, true)}
                  {d === today ? " · hoje" : ""}
                </span>
              }
              action={<span className="text-xs text-muted">{list.filter((t) => t.status !== "concluida").length} abertas</span>}
            >
              {posts.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1">
                  {posts.map((p) => (
                    <Badge key={p.id} tone="brand">📱 {p.title}</Badge>
                  ))}
                </div>
              )}
              <GoogleEventList events={events} className={list.length ? "mb-2" : ""} />
              {(list.length > 0 || events.length === 0) && <TaskList tasks={list} pickers={pickers} showDate={false} empty="Livre." />}
            </Card>
          );
        })}
        </div>

        <Card title="Projetos ativos">
          {(projects.data ?? []).length === 0 ? (
            <Empty>Nenhum projeto ativo.</Empty>
          ) : (
            <ul className="grid gap-1 text-sm">
              {(projects.data ?? []).map((p) => (
                <li key={p.id}>
                  <Link href={`/projetos/${p.id}`} className="flex justify-between gap-2 hover:text-brand">
                    <span>{p.title}</span>
                    {p.due_date && <span className="text-xs text-muted">{shortDate(p.due_date)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Sem data (próximas)">
          <TaskList tasks={(noDate.data ?? []) as Task[]} pickers={pickers} empty="Nenhuma tarefa sem data." />
        </Card>
      </div>
    </>
  );
}
