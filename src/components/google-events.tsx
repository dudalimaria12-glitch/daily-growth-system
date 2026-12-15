import { ExternalLink, Video } from "lucide-react";
import type { GoogleEvent } from "@/lib/google/calendar";
import { timeOf } from "@/lib/dates";

/** Eventos vindos do Google Agenda (somente leitura; abrir no Google para editar). */
export function GoogleEventList({ events, className = "" }: { events: GoogleEvent[]; className?: string }) {
  if (events.length === 0) return null;
  return (
    <ul className={`grid gap-1 ${className}`} aria-label="Eventos do Google Agenda">
      {events.map((e) => (
        <li key={`${e.calendarId}:${e.id}`} className="flex items-center gap-2 rounded-xl bg-surface-2/70 px-2.5 py-1.5 text-sm">
          <span className="h-6 w-1 shrink-0 rounded-full" style={{ background: e.color ?? "var(--brand)" }} aria-hidden />
          <span className="w-20 shrink-0 text-xs text-muted tabular-nums">
            {e.allDay ? "dia todo" : `${timeOf(e.start)}${e.end ? `–${timeOf(e.end)}` : ""}`}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate">{e.title}</span>
            {(e.location || e.calendarName) && (
              <span className="block truncate text-[11px] text-muted">
                {[e.location, e.calendarName].filter(Boolean).join(" · ")}
              </span>
            )}
          </span>
          {e.meet && (
            <a href={e.meet} target="_blank" rel="noreferrer" className="rounded-lg p-1 text-brand hover:bg-surface" title="Entrar na chamada">
              <Video size={15} aria-hidden />
            </a>
          )}
          {e.link && (
            <a href={e.link} target="_blank" rel="noreferrer" className="rounded-lg p-1 text-muted hover:bg-surface hover:text-fg" title="Abrir no Google Agenda">
              <ExternalLink size={14} aria-hidden />
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

export function GoogleNotice({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="status" className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">
      Não consegui ler o Google Agenda agora ({error}).{" "}
      <a href="/configuracoes#google" className="font-semibold underline">Ver conexão</a>
    </p>
  );
}
