export const TIMEZONE = "America/Fortaleza";

export function formatToday(date = new Date()) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function greeting(date = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("pt-BR", { timeZone: TIMEZONE, hour: "numeric", hourCycle: "h23" }).format(date),
  );
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

/** Segunda a domingo da semana atual, no fuso da usuária. */
export function currentWeekDays(date = new Date()) {
  const local = new Date(date.toLocaleString("en-US", { timeZone: TIMEZONE }));
  const day = (local.getDay() + 6) % 7; // 0 = segunda
  const monday = new Date(local);
  monday.setDate(local.getDate() - day);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {
      key: d.toISOString().slice(0, 10),
      weekday: new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(d).replace(".", ""),
      day: d.getDate(),
      isToday: i === day,
    };
  });
}

/** Data de hoje (AAAA-MM-DD) no fuso da usuária. */
export function todayISO(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Soma dias a uma data AAAA-MM-DD. */
export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Segunda-feira da semana de uma data AAAA-MM-DD. */
export function mondayOf(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7;
  return addDays(iso, -offset);
}

/** "12 dez" ou "sex, 12 dez". */
export function shortDate(iso: string | null | undefined, withWeekday = false) {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(withWeekday ? { weekday: "short" } : {}),
  })
    .format(d)
    .replace(/\./g, "");
}

/** Prazo: igual a shortDate, com o ano quando está a mais de seis meses ("17 de nov de 2027"). */
export function deadline(iso: string, today = todayISO()) {
  const days = Math.abs(Date.parse(iso.slice(0, 10)) - Date.parse(today)) / 86_400_000;
  return days > 183 ? `${shortDate(iso)} de ${iso.slice(0, 4)}` : shortDate(iso);
}

/** Hora local (HH:MM) de um timestamp. */
export function timeOf(ts: string | null | undefined) {
  if (!ts) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(ts));
}

/** Data local (AAAA-MM-DD) de um timestamp. */
export function dateOf(ts: string) {
  return todayISO(new Date(ts));
}

/** Monta um timestamp com o fuso de Fortaleza (UTC-3, sem horário de verão). */
export function localTimestamp(date: string, time: string) {
  return `${date}T${time.length === 5 ? `${time}:00` : time}-03:00`;
}

/** Mês AAAA-MM: primeiro dia, último dia e nome. */
export function monthInfo(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const first = `${ym}-01`;
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const label = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" }).format(
    new Date(`${first}T12:00:00Z`),
  );
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  return { first, last, label, prev, next };
}

export function isValidMonth(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
}
