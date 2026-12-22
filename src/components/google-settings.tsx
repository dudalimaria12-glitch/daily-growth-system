import { CalendarCheck2, Link2Off, RefreshCw } from "lucide-react";
import { disconnectGoogle, pushUpcomingTasks, saveGoogleSettings } from "@/lib/actions/google";
import { getConnection, googleEnv, listCalendars, type GoogleCalendar } from "@/lib/google/calendar";
import { SubmitButton } from "./submit-button";
import { btnCls, btnSoftCls, Field, inputCls, linkCls } from "./ui";

const STATUS: Record<string, [string, boolean]> = {
  ok: ["Google Agenda conectado. Seus eventos já aparecem em Hoje, Semana e Calendário.", true],
  salvo: ["Preferências do Google Agenda salvas.", true],
  desconectado: ["Google Agenda desconectado.", true],
  "sem-config": ["A integração ainda não foi ativada no servidor.", false],
  erro: ["Não foi possível conectar ao Google Agenda.", false],
};

export async function GoogleSettings({ status, detail, sent }: { status?: string; detail?: string | null; sent?: string }) {
  const msg = status === "enviados" ? [`${sent ?? 0} compromisso(s) enviados ao Google Agenda.`, true] as const : status ? STATUS[status] : undefined;
  const banner = msg && (
    <p role="status" className={`mb-3 rounded-xl px-3 py-2 text-sm ${msg[1] ? "bg-brand-soft text-brand" : "bg-danger-soft text-danger"}`}>
      {msg[0]}
      {detail && <span className="block text-note">{detail}</span>}
    </p>
  );

  if (!googleEnv()) {
    return (
      <>
        {banner}
        <p className="max-w-[58ch] text-sm text-pretty text-muted">
          A sincronização com o Google Agenda está pronta no app, mas falta ativar a chave do Google no servidor
          (segredos GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET na Cloudflare). Enquanto isso, cada compromisso tem um botão
          para abrir o Google Agenda já preenchido.
        </p>
      </>
    );
  }

  const conn = await getConnection();
  if (!conn) {
    return (
      <>
        {banner}
        <p className="mb-3 max-w-[58ch] text-sm text-pretty text-muted">
          Conecte sua conta do Google para ver seus eventos dentro do Duda OS e mandar para o Google os compromissos com
          horário que você cria aqui. Se o Google mostrar o aviso &ldquo;app não verificado&rdquo;, toque em
          &ldquo;Avançado&rdquo; e continue: o app é só seu.
        </p>
        <a href="/integracoes/google/conectar" className={btnCls}>
          <CalendarCheck2 size={16} aria-hidden /> Conectar Google Agenda
        </a>
      </>
    );
  }

  let calendars: GoogleCalendar[] = [];
  let calError: string | null = null;
  try {
    calendars = await listCalendars();
  } catch (e) {
    calError = e instanceof Error ? e.message : "erro";
  }
  const primary = calendars.find((c) => c.primary)?.id;
  const shown = new Set(conn.calendar_ids.map((id) => (id === "primary" && primary ? primary : id)));
  const pushId = conn.push_calendar_id === "primary" && primary ? primary : conn.push_calendar_id;

  return (
    <>
      {banner}
      <p className="mb-3 text-sm">
        Conectado como <strong>{conn.google_email ?? "conta Google"}</strong>.
      </p>
      {calError ? (
        <p className="mb-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          O Google recusou o acesso ({calError}). Conecte de novo.{" "}
          <a href="/integracoes/google/conectar" className={linkCls}>Reconectar</a>
        </p>
      ) : (
        <form action={saveGoogleSettings} className="grid gap-3">
          <fieldset className="grid gap-1.5">
            <legend className="mb-1 text-note font-medium text-muted">Agendas que aparecem no Duda OS</legend>
            {calendars.map((c) => (
              <label key={c.id} className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" name="calendar_ids" value={c.id} defaultChecked={shown.has(c.id)} className="size-5 accent-brand" />
                <span className="text-item">{c.summary}</span>
                {c.primary && <span className="text-note text-muted">principal</span>}
              </label>
            ))}
          </fieldset>
          <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" name="push_enabled" defaultChecked={conn.push_enabled} className="size-5 shrink-0 accent-brand" />
            Mandar para o Google os compromissos com horário criados no Duda OS
          </label>
          <Field label="Agenda que recebe os compromissos do Duda OS">
            <select name="push_calendar_id" defaultValue={pushId} className={inputCls}>
              {calendars
                .filter((c) => c.accessRole === "owner" || c.accessRole === "writer")
                .map((c) => (
                  <option key={c.id} value={c.id}>{c.summary}</option>
                ))}
            </select>
          </Field>
          <div>
            <SubmitButton className={btnCls}>Salvar preferências</SubmitButton>
          </div>
        </form>
      )}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <form action={pushUpcomingTasks}>
          <SubmitButton className={btnSoftCls} pendingText="Enviando…">
            <RefreshCw size={15} aria-hidden /> Enviar compromissos futuros ao Google
          </SubmitButton>
        </form>
        <form action={disconnectGoogle}>
          <SubmitButton className={btnSoftCls} pendingText="…">
            <Link2Off size={15} aria-hidden /> Desconectar
          </SubmitButton>
        </form>
      </div>
      <p className="mt-3 max-w-[58ch] text-note text-pretty text-muted">
        Como funciona: eventos do Google aparecem em Hoje, Semana e Calendário. Compromissos com horário criados aqui
        viram eventos no Google; se você mudar o horário no Google, o Duda OS acompanha. Tarefas sem horário e rotinas
        ficam só no Duda OS.
      </p>
    </>
  );
}
