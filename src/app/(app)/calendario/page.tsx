import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { Card, iconBtnCls } from "@/components/ui";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { addDays, isValidMonth, monthInfo, shortDate, timeOf, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "Calendário" };

/** Link "adicionar ao Google Agenda" (abre o Google já preenchido, sem precisar de integração). */
function googleLink(t: Task) {
  const fmt = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  let dates: string;
  if (t.starts_at) {
    const end = t.ends_at ?? new Date(new Date(t.starts_at).getTime() + 60 * 60000).toISOString();
    dates = `${fmt(t.starts_at)}/${fmt(end)}`;
  } else {
    const d = t.due_date!;
    dates = `${d.replace(/-/g, "")}/${addDays(d, 1).replace(/-/g, "")}`;
  }
  const p = new URLSearchParams({ action: "TEMPLATE", text: t.title, dates, details: t.description ?? "Criado pelo Duda OS", ctz: "America/Fortaleza" });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

export default async function CalendarioPage({ searchParams }: PageProps<"/calendario">) {
  const sp = await searchParams;
  const today = todayISO();
  const ym = isValidMonth(sp.mes) ? sp.mes : today.slice(0, 7);
  const { first, last, label, prev, next } = monthInfo(ym);
  const { supabase } = await getDb();

  const [tasks, content, pickers] = await Promise.all([
    supabase
      .from("tasks")
      .select(TASK_COLS)
      .is("deleted_at", null)
      .neq("status", "arquivada")
      .gte("due_date", first)
      .lte("due_date", last)
      .order("starts_at", { ascending: true, nullsFirst: false }),
    supabase.from("content_items").select("id, title, publish_on").is("deleted_at", null).gte("publish_on", first).lte("publish_on", last),
    listPickers(),
  ]);
  const all = (tasks.data ?? []) as Task[];

  // Grade começando na segunda-feira.
  const firstWeekday = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const start = addDays(first, -firstWeekday);
  const cells: string[] = [];
  for (let d = start; d <= last || cells.length % 7 !== 0; d = addDays(d, 1)) cells.push(d);
  const upcoming = all.filter((t) => t.starts_at && t.due_date! >= today && t.status !== "concluida");

  return (
    <>
      <PageHeader
        eyebrow="Dia a dia"
        title="Calendário"
        subtitle={label.charAt(0).toUpperCase() + label.slice(1)}
        action={
          <div className="flex gap-1 text-sm">
            <Link href={`/calendario?mes=${prev}`} className="rounded-lg px-2 py-1 hover:bg-surface-2" aria-label="Mês anterior">←</Link>
            <Link href="/calendario" className="rounded-lg px-2 py-1 hover:bg-surface-2">Hoje</Link>
            <Link href={`/calendario?mes=${next}`} className="rounded-lg px-2 py-1 hover:bg-surface-2" aria-label="Próximo mês">→</Link>
          </div>
        }
      />
      <div className="grid gap-4">
        <Card title="Novo compromisso">
          <QuickTaskForm placeholder="Ex.: Consulta, plantão, reunião…" defaults={{ due_date: today }} pickers={pickers} withTime />
        </Card>

        <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
          <div className="grid grid-cols-7 border-b border-line text-center text-[11px] font-medium text-muted">
            {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => (
              <div key={d} className="py-1.5">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((d) => {
              const items = all.filter((t) => t.due_date === d);
              const posts = (content.data ?? []).filter((c) => c.publish_on === d);
              const inMonth = d.startsWith(ym);
              return (
                <Link
                  key={d}
                  href={`/semana?de=${d}`}
                  className={`min-h-20 border-b border-r border-line p-1 text-[11px] transition hover:bg-surface-2 ${inMonth ? "" : "opacity-40"}`}
                >
                  <span className={`mb-0.5 inline-grid size-5 place-items-center rounded-full ${d === today ? "bg-brand text-on-brand" : ""}`}>
                    {Number(d.slice(8))}
                  </span>
                  {items.slice(0, 3).map((t) => (
                    <p key={t.id} className={`truncate ${t.status === "concluida" ? "text-muted line-through" : t.starts_at ? "text-brand" : ""}`}>
                      {t.starts_at ? `${timeOf(t.starts_at)} ` : "• "}
                      {t.title}
                    </p>
                  ))}
                  {posts.slice(0, 1).map((p) => (
                    <p key={p.id} className="truncate text-muted">📱 {p.title}</p>
                  ))}
                  {items.length > 3 && <p className="text-muted">+{items.length - 3}</p>}
                </Link>
              );
            })}
          </div>
        </div>

        <Card title="Próximos compromissos com horário">
          {upcoming.length === 0 ? (
            <TaskList tasks={[]} empty="Nenhum compromisso com horário neste mês." />
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.map((t) => (
                <li key={t.id} className="flex items-center gap-2 py-2 text-sm">
                  <span className="w-24 shrink-0 text-xs text-muted">
                    {shortDate(t.due_date, true)} {timeOf(t.starts_at)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  <a href={googleLink(t)} target="_blank" rel="noreferrer" className={iconBtnCls} title="Adicionar ao Google Agenda">
                    <CalendarPlus size={16} aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">
            O botão <CalendarPlus size={12} className="inline" aria-hidden /> abre o Google Agenda já preenchido. A sincronização automática nos dois sentidos fica para a próxima etapa.
          </p>
        </Card>
      </div>
    </>
  );
}
