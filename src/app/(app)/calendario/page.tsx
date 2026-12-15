import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { GoogleEventList, GoogleNotice } from "@/components/google-events";
import { PageHeader } from "@/components/page-header";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { Card, iconBtnCls } from "@/components/ui";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { addDays, isValidMonth, monthInfo, shortDate, timeOf, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { eventsOn, listEvents, mergeWithTasks } from "@/lib/google/calendar";
import { ensureRoutineTasks } from "@/lib/routines";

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
  await ensureRoutineTasks();

  // Grade começando na segunda-feira.
  const firstWeekday = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const start = addDays(first, -firstWeekday);
  const cells: string[] = [];
  for (let d = start; d <= last || cells.length % 7 !== 0; d = addDays(d, 1)) cells.push(d);

  const [tasks, content, pickers, google] = await Promise.all([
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
    listEvents(cells[0], cells[cells.length - 1]),
  ]);
  const { tasks: all, googleOnly } = await mergeWithTasks((tasks.data ?? []) as Task[], google.events);
  const upcomingGoogle = googleOnly.filter((e) => e.endDate >= today && e.date.startsWith(ym)).slice(0, 30);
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
        <GoogleNotice error={google.error} />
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
              const events = eventsOn(googleOnly, d);
              const more = items.length + events.length - 3;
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
                  {events.slice(0, 3).map((e) => (
                    <p key={`${e.calendarId}:${e.id}`} className="truncate rounded px-0.5" style={{ background: `color-mix(in srgb, ${e.color ?? "var(--brand)"} 18%, transparent)` }}>
                      {e.allDay ? "" : `${timeOf(e.start)} `}
                      {e.title}
                    </p>
                  ))}
                  {items.slice(0, Math.max(0, 3 - events.length)).map((t) => (
                    <p key={t.id} className={`truncate ${t.status === "concluida" ? "text-muted line-through" : t.starts_at ? "text-brand" : ""}`}>
                      {t.starts_at ? `${timeOf(t.starts_at)} ` : "• "}
                      {t.title}
                    </p>
                  ))}
                  {posts.slice(0, 1).map((p) => (
                    <p key={p.id} className="truncate text-muted">📱 {p.title}</p>
                  ))}
                  {more > 0 && <p className="text-muted">+{more}</p>}
                </Link>
              );
            })}
          </div>
        </div>

        {upcomingGoogle.length > 0 && (
          <Card eyebrow="Google Agenda" title="Próximos eventos do mês">
            <ul className="grid gap-3">
              {[...new Set(upcomingGoogle.map((e) => e.date))].map((d) => (
                <li key={d}>
                  <p className="mb-1 text-xs font-semibold text-muted">{shortDate(d, true)}{d === today ? " · hoje" : ""}</p>
                  <GoogleEventList events={upcomingGoogle.filter((e) => e.date === d)} />
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card title="Próximos compromissos do Duda OS">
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
                  {google.connected ? (
                    t.calendar_event_id && <span className="text-[11px] text-muted" title="Sincronizado com o Google Agenda">no Google ✓</span>
                  ) : (
                  <a href={googleLink(t)} target="_blank" rel="noreferrer" className={iconBtnCls} title="Adicionar ao Google Agenda">
                    <CalendarPlus size={16} aria-hidden />
                  </a>
                  )}
                </li>
              ))}
            </ul>
          )}
          {google.connected ? (
            <p className="mt-3 text-xs text-muted">Compromissos com horário criados aqui vão sozinhos para o seu Google Agenda.</p>
          ) : (
            <p className="mt-3 text-xs text-muted">
              O botão <CalendarPlus size={12} className="inline" aria-hidden /> abre o Google Agenda já preenchido.{" "}
              <Link href="/configuracoes#google" className="font-semibold text-brand">Conecte o Google Agenda</Link> para ver seus eventos aqui e sincronizar sozinho.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
