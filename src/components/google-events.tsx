import { CalendarDays, ExternalLink, Video } from "lucide-react";
import type { GoogleEvent } from "@/lib/google/calendar";
import { timeOf } from "@/lib/dates";
import { Badge, iconBtnCls, linkCls } from "./ui";

/** Eventos vindos do Google Agenda (somente leitura; abrir no Google para editar). */
export function GoogleEventList({ events, className = "" }: { events: GoogleEvent[]; className?: string }) {
  if (events.length === 0) return null;
  return (
    <ul className={`divide-y divide-line ${className}`} aria-label="Eventos do Google Agenda">
      {events.map((e) => {
        return (
          <li key={`${e.calendarId}:${e.id}`} className="flex items-center gap-2 py-2">
            <CalendarDays size={18} aria-hidden className="shrink-0 text-muted" />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 text-item leading-snug font-medium break-words">{e.title}</span>
                <Badge tone={e.upcoming ? "sun" : "muted"}>{e.allDay ? "dia todo" : `${timeOf(e.start)}${e.end ? ` às ${timeOf(e.end)}` : ""}`}</Badge>
              </p>
              <p className="text-note text-muted">{[e.location, `Google · ${e.calendarName}`].filter(Boolean).join(" · ")}</p>
            </div>
            {e.meet && (
              <a href={e.meet} target="_blank" rel="noreferrer" className={iconBtnCls} aria-label={`Entrar na chamada: ${e.title}`} title="Entrar na chamada">
                <Video size={17} aria-hidden />
              </a>
            )}
            {e.link && (
              <a href={e.link} target="_blank" rel="noreferrer" className={iconBtnCls} aria-label={`Abrir no Google Agenda: ${e.title}`} title="Abrir no Google Agenda">
                <ExternalLink size={16} aria-hidden />
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function GoogleNotice({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="status" className="mb-3 rounded-xl bg-danger-soft px-3 py-2 text-note text-danger">
      Não consegui ler o Google Agenda agora ({error}).{" "}
      <a href="/configuracoes#google" className={linkCls}>Ver conexão</a>
    </p>
  );
}
