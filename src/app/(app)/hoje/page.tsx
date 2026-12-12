import type { Metadata } from "next";
import Link from "next/link";
import { Inbox } from "lucide-react";
import { HabitWeek } from "@/components/area-tools/habits";
import { PageHeader } from "@/components/page-header";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { Card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { formatToday, greeting, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "Hoje" };

export default async function HojePage() {
  const user = await requireUser();
  const { supabase } = await getDb();
  const today = todayISO();
  const formatted = formatToday();

  const [open, doneToday, inbox, pickers] = await Promise.all([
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
  ]);

  const tasks = (open.data ?? []) as Task[];
  const top3 = tasks.filter((t) => t.top3_on === today);
  const appointments = tasks.filter((t) => t.starts_at && t.due_date === today && t.top3_on !== today);
  const late = tasks.filter((t) => t.due_date && t.due_date < today && t.top3_on !== today);
  const forToday = tasks.filter((t) => t.due_date === today && !t.starts_at && t.top3_on !== today);
  const inboxCount = inbox.count ?? 0;

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.name}`}
        subtitle={formatted.charAt(0).toUpperCase() + formatted.slice(1)}
      />
      <div className="grid gap-4">
        <Card>
          <QuickTaskForm placeholder="O que precisa sair hoje?" defaults={{ due_date: today }} pickers={pickers} withTime />
        </Card>

        {inboxCount > 0 && (
          <Link href="/inbox" className="flex items-center gap-3 rounded-2xl border border-line bg-brand-soft px-4 py-3 text-sm text-brand">
            <Inbox size={18} aria-hidden />
            {inboxCount === 1 ? "1 item na Inbox para organizar" : `${inboxCount} itens na Inbox para organizar`}
          </Link>
        )}

        <Card title={`⭐ Top 3 do dia (${top3.length}/3)`}>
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

        {appointments.length > 0 && (
          <Card title="Compromissos de hoje">
            <TaskList tasks={appointments} pickers={pickers} showDate={false} />
          </Card>
        )}

        <Card title="Para hoje">
          <TaskList tasks={forToday} pickers={pickers} showDate={false} empty="Nenhuma tarefa marcada para hoje." />
        </Card>

        {late.length > 0 && (
          <Card title={`Atrasadas (${late.length})`}>
            <TaskList tasks={late} pickers={pickers} />
          </Card>
        )}

        <HabitWeek compact title="Hábitos de hoje" />

        {(doneToday.data ?? []).length > 0 && (
          <Card title={`Feitas hoje (${(doneToday.data ?? []).length}) 🎉`}>
            <TaskList tasks={(doneToday.data ?? []) as Task[]} showDate={false} />
          </Card>
        )}
      </div>
    </>
  );
}
