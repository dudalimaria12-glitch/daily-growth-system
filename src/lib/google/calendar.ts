import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { TIMEZONE } from "@/lib/dates";

/**
 * Integração com o Google Agenda (API oficial, OAuth 2.0).
 * Precisa de dois segredos no Worker da Cloudflare: GOOGLE_CLIENT_ID e
 * GOOGLE_CLIENT_SECRET (cliente OAuth "Aplicativo da Web" do Google Cloud,
 * com a Google Calendar API ativada e o endereço de retorno
 * https://<site>/integracoes/google/callback cadastrado).
 */

export const GOOGLE_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/calendar"];
const API = "https://www.googleapis.com/calendar/v3";

export function googleEnv() {
  const env: Record<string, string | undefined> = process.env;
  const id = env.GOOGLE_CLIENT_ID?.trim();
  const secret = env.GOOGLE_CLIENT_SECRET?.trim();
  return id && secret ? { id, secret } : null;
}

export type GoogleConnection = {
  id: string;
  user_id: string;
  google_email: string | null;
  refresh_token: string;
  access_token: string | null;
  access_expires_at: string | null;
  calendar_ids: string[];
  push_calendar_id: string;
  push_enabled: boolean;
};

export type GoogleEvent = {
  id: string;
  calendarId: string;
  calendarName: string;
  color: string | null;
  title: string;
  /** AAAA-MM-DD do início (no fuso da usuária). */
  date: string;
  /** Último dia (inclusive) para eventos de dia inteiro com vários dias. */
  endDate: string;
  start: string | null; // ISO, null = dia inteiro
  end: string | null;
  allDay: boolean;
  location: string | null;
  link: string | null;
  meet: string | null;
  /** Preenchido quando o evento foi criado pelo Duda OS a partir de uma tarefa. */
  taskId: string | null;
  /** Evento com hora que ainda não terminou (amarelo, pela Regra do Sol). */
  upcoming: boolean;
};

export function authUrl(redirectUri: string, state: string) {
  const env = googleEnv()!;
  const p = new URLSearchParams({
    client_id: env.id,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p.toString()}`;
}

type TokenResponse = { access_token: string; expires_in: number; refresh_token?: string; id_token?: string; scope?: string; error?: string; error_description?: string };

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const env = googleEnv();
  if (!env) throw new Error("Google Agenda não configurado no servidor.");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.id, client_secret: env.secret, ...body }).toString(),
  });
  const json = (await res.json()) as TokenResponse;
  if (!res.ok || json.error) throw new GoogleError(json.error_description ?? json.error ?? `HTTP ${res.status}`, json.error);
  return json;
}

export class GoogleError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
  }
}

export async function exchangeCode(code: string, redirectUri: string) {
  const t = await tokenRequest({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });
  let email: string | null = null;
  if (t.id_token) {
    try {
      const payload = JSON.parse(atob(t.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      email = payload.email ?? null;
    } catch {
      /* sem e-mail, tudo bem */
    }
  }
  return { ...t, email };
}

export async function revoke(token: string) {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }).catch(() => null);
}

/** Conexão da usuária logada (ou null). Uma leitura por requisição. */
export const getConnection = cache(async (): Promise<GoogleConnection | null> => {
  if (!googleEnv()) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("google_connections").select("*").is("deleted_at", null).maybeSingle();
  return (data as GoogleConnection | null) ?? null;
});

/** Token de acesso válido (renova com o refresh_token quando vence). */
const accessToken = cache(async (): Promise<string | null> => {
  const conn = await getConnection();
  if (!conn) return null;
  if (conn.access_token && conn.access_expires_at && new Date(conn.access_expires_at).getTime() > Date.now() + 60_000) {
    return conn.access_token;
  }
  const t = await tokenRequest({ refresh_token: conn.refresh_token, grant_type: "refresh_token" });
  const supabase = await createClient();
  await supabase
    .from("google_connections")
    .update({ access_token: t.access_token, access_expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString() })
    .eq("id", conn.id);
  return t.access_token;
});

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken();
  if (!token) throw new GoogleError("Google Agenda não conectado.");
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = (json as { error?: { message?: string; status?: string } }).error;
    throw new GoogleError(err?.message ?? `HTTP ${res.status}`, String(res.status));
  }
  return json as T;
}

export type GoogleCalendar = { id: string; summary: string; primary?: boolean; backgroundColor?: string; accessRole: string };

export const listCalendars = cache(async (): Promise<GoogleCalendar[]> => {
  const r = await api<{ items: GoogleCalendar[] }>("/users/me/calendarList?minAccessRole=reader&maxResults=100");
  return (r.items ?? []).sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)) || a.summary.localeCompare(b.summary));
});

type RawEvent = {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  htmlLink?: string;
  hangoutLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  extendedProperties?: { private?: Record<string, string> };
};

function localDate(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

function prevDay(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Eventos das agendas escolhidas entre duas datas (AAAA-MM-DD, inclusive).
 * Eventos recorrentes já vêm expandidos. Nunca lança: em caso de erro devolve
 * a mensagem para a tela mostrar um aviso.
 */
export const listEvents = cache(async (from: string, to: string): Promise<{ events: GoogleEvent[]; error: string | null; connected: boolean }> => {
  const conn = await getConnection();
  if (!conn) return { events: [], error: null, connected: false };
  try {
    await pushPending();
    const calendars = await listCalendars().catch(() => [] as GoogleCalendar[]);
    const byId = new Map(calendars.map((c) => [c.id, c]));
    const primaryId = calendars.find((c) => c.primary)?.id;
    const ids = conn.calendar_ids.length ? conn.calendar_ids : ["primary"];
    const nowMs = Date.now();
    const timeMin = new Date(`${from}T00:00:00-03:00`).toISOString();
    const timeMax = new Date(`${to}T23:59:59-03:00`).toISOString();
    const lists = await Promise.all(
      ids.map(async (calId) => {
        const p = new URLSearchParams({ timeMin, timeMax, singleEvents: "true", orderBy: "startTime", maxResults: "250", timeZone: TIMEZONE });
        const r = await api<{ items: RawEvent[] }>(`/calendars/${encodeURIComponent(calId)}/events?${p.toString()}`);
        const cal = byId.get(calId) ?? (calId === "primary" && primaryId ? byId.get(primaryId) : undefined);
        return (r.items ?? [])
          .filter((e) => e.status !== "cancelled" && (e.start?.date || e.start?.dateTime))
          .map<GoogleEvent>((e) => {
            const allDay = Boolean(e.start?.date);
            const date = allDay ? e.start!.date! : localDate(e.start!.dateTime!);
            const endDate = allDay ? prevDay(e.end?.date ?? addOne(date)) : localDate(e.end?.dateTime ?? e.start!.dateTime!);
            return {
              id: e.id,
              calendarId: calId,
              calendarName: cal?.summary ?? "Google",
              color: cal?.backgroundColor ?? null,
              title: e.summary?.trim() || "(sem título)",
              date,
              endDate: endDate < date ? date : endDate,
              start: allDay ? null : e.start!.dateTime!,
              end: allDay ? null : (e.end?.dateTime ?? null),
              allDay,
              location: e.location ?? null,
              link: e.htmlLink ?? null,
              meet: e.hangoutLink ?? null,
              taskId: e.extendedProperties?.private?.dudaTaskId ?? null,
              upcoming: !allDay && new Date(e.end?.dateTime ?? e.start!.dateTime!).getTime() > nowMs,
            };
          });
      }),
    );
    const events = lists.flat().sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date));
    return { events, error: null, connected: true };
  } catch (e) {
    return { events: [], error: e instanceof Error ? e.message : "Erro ao ler o Google Agenda.", connected: true };
  }
});

function addOne(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Eventos que ocupam um dia (inclui eventos de vários dias). */
export function eventsOn(events: GoogleEvent[], day: string) {
  return events.filter((e) => e.date <= day && e.endDate >= day);
}

// -----------------------------------------------------------------------------
// Duda OS → Google: cada tarefa com data e horário vira um evento.
// -----------------------------------------------------------------------------

export type SyncableTask = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  due_date: string | null;
  starts_at: string | null;
  ends_at: string | null;
  calendar_event_id: string | null;
  routine_id?: string | null;
  deleted_at?: string | null;
};

function eventBody(t: SyncableTask) {
  const start = t.starts_at!;
  const end = t.ends_at ?? new Date(new Date(start).getTime() + 60 * 60000).toISOString();
  return {
    status: "confirmed",
    summary: t.status === "concluida" ? `✓ ${t.title}` : t.title,
    description: [t.description, "Criado pelo Duda OS"].filter(Boolean).join("\n\n"),
    start: { dateTime: start, timeZone: TIMEZONE },
    end: { dateTime: end, timeZone: TIMEZONE },
    extendedProperties: { private: { dudaTaskId: t.id } },
  };
}

/**
 * Cria, atualiza ou apaga o evento do Google ligado a uma tarefa.
 * Devolve o novo calendar_event_id (ou null quando não há evento).
 * Tarefas sem horário ou de rotinas não vão para o Google.
 */
export async function syncTaskToGoogle(t: SyncableTask): Promise<string | null | undefined> {
  const conn = await getConnection();
  if (!conn || !conn.push_enabled) return undefined;
  const cal = encodeURIComponent(conn.push_calendar_id || "primary");
  const wanted = Boolean(t.starts_at && t.due_date && !t.deleted_at && t.status !== "arquivada" && !t.routine_id);

  if (!wanted) {
    if (t.calendar_event_id) {
      await api(`/calendars/${cal}/events/${encodeURIComponent(t.calendar_event_id)}`, { method: "DELETE" }).catch(() => null);
      return null;
    }
    return undefined;
  }
  if (t.calendar_event_id) {
    try {
      await api(`/calendars/${cal}/events/${encodeURIComponent(t.calendar_event_id)}`, { method: "PATCH", body: JSON.stringify(eventBody(t)) });
      return t.calendar_event_id;
    } catch (e) {
      // Evento apagado no Google: cria de novo.
      if (!(e instanceof GoogleError && (e.code === "404" || e.code === "410"))) throw e;
    }
  }
  // Id fixo por tarefa: dois envios ao mesmo tempo caem no mesmo evento, em vez de criar dois.
  const eventId = t.id.replaceAll("-", "");
  try {
    await api(`/calendars/${cal}/events`, { method: "POST", body: JSON.stringify({ ...eventBody(t), id: eventId }) });
    return eventId;
  } catch (e) {
    if (!(e instanceof GoogleError && e.code === "409")) throw e;
  }
  try {
    await api(`/calendars/${cal}/events/${eventId}`, { method: "PATCH", body: JSON.stringify(eventBody(t)) });
    return eventId;
  } catch (e) {
    if (!(e instanceof GoogleError && (e.code === "404" || e.code === "410"))) throw e;
  }
  // O id ficou preso a um evento apagado de vez: cria com outro.
  const created = await api<{ id: string }>(`/calendars/${cal}/events`, { method: "POST", body: JSON.stringify(eventBody(t)) });
  return created.id;
}

/** Lê a tarefa, sincroniza com o Google e guarda o id do evento. Nunca lança. */
export async function pushTask(id: string) {
  try {
    if (!(await getConnection())) return;
    const supabase = await createClient();
    const { data } = await supabase
      .from("tasks")
      .select("id, title, description, status, due_date, starts_at, ends_at, calendar_event_id, routine_id, deleted_at, updated_at, google_sync_pending")
      .eq("id", id)
      .maybeSingle();
    if (!data) return;
    const eventId = await syncTaskToGoogle(data as SyncableTask);
    const link = eventId !== undefined && eventId !== data.calendar_event_id ? { calendar_event_id: eventId } : null;
    if (!link && !data.google_sync_pending) return;
    // Só dá a tarefa por enviada se ela não mudou durante o envio.
    const { data: saved } = await supabase
      .from("tasks")
      .update({ ...link, google_sync_pending: false })
      .eq("id", id)
      .eq("updated_at", data.updated_at)
      .select("id");
    if (!saved?.length && link) await supabase.from("tasks").update(link).eq("id", id);
  } catch (e) {
    console.error("[google] falha ao sincronizar tarefa", id, e instanceof Error ? e.message : e);
  }
}

/**
 * Leva ao Google o que o Muse mudou. Ele não tem acesso à conta Google, então o
 * banco só marca a tarefa e o envio acontece aqui, antes de ler os eventos
 * (senão o horário antigo do Google desfaria a mudança).
 */
async function pushPending() {
  const supabase = await createClient();
  const { data } = await supabase.from("tasks").select("id").eq("google_sync_pending", true).order("updated_at").limit(20);
  if (!data?.length) return;
  const ids = data.map((t) => t.id as string);
  await Promise.all(ids.map((id) => pushTask(id)));
  // As que falharam vão para o fim da fila (o gatilho renova updated_at), sem travar as outras.
  await supabase.from("tasks").update({ google_sync_pending: true }).in("id", ids).eq("google_sync_pending", true);
}

/**
 * Junta tarefas e eventos do Google: eventos criados pelo Duda OS não aparecem
 * duas vezes, e se o horário foi mudado no Google a tarefa é atualizada.
 */
export async function mergeWithTasks<T extends { id: string; due_date: string | null; starts_at: string | null; ends_at: string | null }>(
  tasks: T[],
  events: GoogleEvent[],
): Promise<{ tasks: T[]; googleOnly: GoogleEvent[] }> {
  const byTask = new Map(events.filter((e) => e.taskId).map((e) => [e.taskId!, e]));
  const changed: { id: string; due_date: string; starts_at: string; ends_at: string | null }[] = [];
  // O que ainda não chegou ao Google vale mais do que o horário antigo de lá.
  const linked = tasks.filter((t) => byTask.has(t.id)).map((t) => t.id);
  const pending = new Set<string>();
  if (linked.length) {
    const supabase = await createClient();
    const { data } = await supabase.from("tasks").select("id").in("id", linked).eq("google_sync_pending", true);
    for (const t of data ?? []) pending.add(t.id);
  }
  const merged = tasks.map((t) => {
    const ev = byTask.get(t.id);
    if (pending.has(t.id) || !ev || !ev.start || !t.starts_at) return t;
    const same = new Date(ev.start).getTime() === new Date(t.starts_at).getTime() && (!ev.end || !t.ends_at || new Date(ev.end).getTime() === new Date(t.ends_at).getTime());
    if (same) return t;
    const next = { id: t.id, due_date: ev.date, starts_at: ev.start, ends_at: ev.end };
    changed.push(next);
    return { ...t, ...next };
  });
  if (changed.length) {
    const supabase = await createClient();
    await Promise.all(changed.map((c) => supabase.from("tasks").update({ due_date: c.due_date, starts_at: c.starts_at, ends_at: c.ends_at }).eq("id", c.id).eq("google_sync_pending", false)));
  }
  // Eventos criados pelo Duda OS já aparecem como tarefa.
  const googleOnly = events.filter((e) => !e.taskId);
  return { tasks: merged, googleOnly };
}
