import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, Clapperboard } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { QuickTaskForm } from "@/components/tasks";
import { Card, Empty, iconBtnCls, PeriodNav } from "@/components/ui";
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
        title="Calendário"
        subtitle={label.charAt(0).toUpperCase() + label.slice(1)}
        action={
          <PeriodNav prev={`/calendario?mes=${prev}`} current="/calendario" next={`/calendario?mes=${next}`} unit={["Mês anterior", "Próximo mês"]} />
        }
      />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-5">
        <div className="overflow-hidden rounded-3xl bg-surface lg:col-span-2">
          <div className="grid grid-cols-7 bg-sea text-center text-xs font-medium text-on-sea">
            {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => (
              <div key={d} className="py-2.5">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-px bg-line">
            {cells.map((d) => {
              const items = all.filter((t) => t.due_date === d);
              const posts = (content.data ?? []).filter((c) => c.publish_on === d);
              const inMonth = d.startsWith(ym);
              return (
                <Link
                  key={d}
                  href={`/semana?de=${d}`}
                  aria-label={`${shortDate(d, true)}: ${items.length} ${items.length === 1 ? "tarefa" : "tarefas"}`}
                  className={`min-h-16 min-w-0 p-1 text-xs transition-colors -outline-offset-2 hover:bg-brand-soft md:min-h-24 md:p-1.5 ${inMonth ? "bg-surface" : "bg-bg text-muted"}`}
                >
                  <span className={`mb-1 grid size-6 place-items-center rounded-full ${d === today ? "bg-kite font-bold text-on-kite" : "font-medium"}`}>
                    {Number(d.slice(8))}
                  </span>
                  {items.length + posts.length > 0 && (
                    <span className="flex flex-wrap gap-1 px-1 md:hidden" aria-hidden>
                      {items.slice(0, 4).map((t) => (
                        <span key={t.id} className={`size-2 rounded-full ${t.status === "concluida" ? "bg-line" : t.starts_at && d >= today ? "bg-sun" : "bg-brand"}`} />
                      ))}
                      {posts.slice(0, 1).map((p) => (
                        <span key={p.id} className="size-2 rounded-[2px] bg-muted" />
                      ))}
                    </span>
                  )}
                  <span className="hidden grid-cols-[minmax(0,1fr)] gap-0.5 md:grid">
                    {items.slice(0, 3).map((t) => (
                      <span
                        key={t.id}
                        className={`truncate rounded leading-5 ${t.status === "concluida" ? "text-muted line-through" : t.starts_at ? (d < today ? "bg-surface-2 px-1.5 text-muted" : "bg-sun px-1.5 font-medium text-on-sun") : ""}`}
                      >
                        {t.starts_at ? `${timeOf(t.starts_at)} ` : ""}
                        {t.title}
                      </span>
                    ))}
                    {items.length > 3 && <span className="font-medium text-muted">mais {items.length - 3}</span>}
                    {posts.slice(0, 1).map((p) => (
                      <span key={p.id} className="flex items-center gap-1 text-muted">
                        <Clapperboard size={12} aria-hidden className="shrink-0" /> <span className="truncate">{p.title}</span>
                      </span>
                    ))}
                  </span>
                </Link>
              );
            })}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-2.5 text-xs text-muted md:hidden">
            <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-sun" /> com horário</li>
            <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand" /> tarefa</li>
            <li className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-muted" /> conteúdo</li>
          </ul>
        </div>

        <Card title="Novo compromisso">
          <QuickTaskForm placeholder="Ex.: Consulta, plantão, reunião…" defaults={{ due_date: today }} pickers={pickers} withTime expanded />
        </Card>

        <Card title="Próximos compromissos">
          {upcoming.length === 0 ? (
            <Empty>Nenhum compromisso com horário neste mês.</Empty>
          ) : (
            <ul className="-my-1 divide-y divide-line">
              {upcoming.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2">
                  <span className="w-13 shrink-0 rounded-md bg-sun py-0.5 text-center text-sm font-semibold text-on-sun">{timeOf(t.starts_at)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-pretty">{t.title}</span>
                    <span className="text-sm text-muted">{t.due_date === today ? "hoje" : shortDate(t.due_date, true)}</span>
                  </span>
                  <a href={googleLink(t)} target="_blank" rel="noreferrer" className={`${iconBtnCls} -mr-2.5`} title="Adicionar ao Google Agenda" aria-label={`Adicionar ao Google Agenda: ${t.title}`}>
                    <CalendarPlus size={18} aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm text-pretty text-muted">
            O botão <CalendarPlus size={14} className="inline" aria-hidden /> abre o Google Agenda já preenchido. A sincronização automática nos dois sentidos fica para a próxima etapa.
          </p>
        </Card>
      </div>
    </>
  );
}
