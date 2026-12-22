import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { addDays, localTimestamp, todayISO } from "@/lib/dates";

/** Dias da semana no formato RRULE, começando na segunda. */
export const WEEKDAYS = [
  ["MO", "seg"],
  ["TU", "ter"],
  ["WE", "qua"],
  ["TH", "qui"],
  ["FR", "sex"],
  ["SA", "sáb"],
  ["SU", "dom"],
] as const;

const JS_DAY: Record<string, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

export type Routine = {
  id: string;
  title: string;
  recurrence: string;
  area_id: string | null;
  start_time: string | null;
  end_time: string | null;
  notes: string | null;
  is_active: boolean;
  last_generated_on: string | null;
};

type Rule = { freq: "DAILY" | "WEEKLY" | "MONTHLY"; byDay: string[]; byMonthDay: number[]; interval: number };

/** Lê o subconjunto de RRULE que o Duda OS usa. */
export function parseRule(rrule: string): Rule | null {
  const parts = Object.fromEntries(
    rrule
      .replace(/^RRULE:/i, "")
      .split(";")
      .map((p) => p.split("=") as [string, string])
      .filter(([k, v]) => k && v)
      .map(([k, v]) => [k.toUpperCase(), v.toUpperCase()]),
  );
  const freq = parts.FREQ as Rule["freq"];
  if (!["DAILY", "WEEKLY", "MONTHLY"].includes(freq)) return null;
  return {
    freq,
    byDay: parts.BYDAY ? parts.BYDAY.split(",").filter((d: string) => d in JS_DAY) : [],
    byMonthDay: parts.BYMONTHDAY ? parts.BYMONTHDAY.split(",").map(Number).filter((n: number) => n >= 1 && n <= 31) : [],
    interval: Math.max(1, Number(parts.INTERVAL) || 1),
  };
}

export function occursOn(rule: Rule, day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  if (rule.freq === "DAILY") return true;
  if (rule.freq === "WEEKLY") {
    const days = rule.byDay.length ? rule.byDay : ["MO"];
    return days.some((k) => JS_DAY[k] === d.getUTCDay());
  }
  const dom = d.getUTCDate();
  const lastDom = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  const wanted = rule.byMonthDay.length ? rule.byMonthDay : [1];
  // "Dia 31" cai no último dia em meses mais curtos.
  return wanted.some((n) => n === dom || (n > lastDom && dom === lastDom));
}

/** Frase curta: "toda seg e qua às 07:00". */
export function describeRoutine(r: Pick<Routine, "recurrence" | "start_time">) {
  const rule = parseRule(r.recurrence);
  let text = "regra inválida";
  if (rule?.freq === "DAILY") text = "todo dia";
  if (rule?.freq === "WEEKLY") {
    const names = WEEKDAYS.filter(([k]) => rule.byDay.includes(k)).map(([, n]) => n);
    text = names.length === 7 ? "todo dia" : names.length === 5 && !rule.byDay.includes("SA") && !rule.byDay.includes("SU") ? "dias úteis" : `toda ${names.join(", ")}`;
  }
  if (rule?.freq === "MONTHLY") text = `todo dia ${rule.byMonthDay.join(", ") || 1} do mês`;
  return r.start_time ? `${text} às ${r.start_time.slice(0, 5)}` : text;
}

/** Quantos dias à frente as tarefas das rotinas ficam criadas. */
export const ROUTINE_HORIZON_DAYS = 14;

/**
 * Cria as tarefas das rotinas ativas até daqui a 14 dias. Roda ao abrir Hoje,
 * Semana e Calendário; o índice único (rotina, dia) evita duplicatas.
 * Uma tarefa apagada não volta, porque só gera dias depois do último gerado.
 */
export const ensureRoutineTasks = cache(async () => {
  try {
    const supabase = await createClient();
    const today = todayISO();
    const until = addDays(today, ROUTINE_HORIZON_DAYS);
    const { data } = await supabase
      .from("routines")
      .select("id, title, recurrence, area_id, start_time, end_time, notes, is_active, last_generated_on")
      .is("deleted_at", null)
      .eq("is_active", true)
      .or(`last_generated_on.is.null,last_generated_on.lt.${until}`);
    for (const r of (data ?? []) as Routine[]) {
      const rule = parseRule(r.recurrence);
      if (!rule) continue;
      const from = r.last_generated_on && r.last_generated_on >= today ? addDays(r.last_generated_on, 1) : today;
      const rows = [];
      for (let d = from; d <= until; d = addDays(d, 1)) {
        if (!occursOn(rule, d)) continue;
        const start = r.start_time?.slice(0, 5) ?? null;
        const end = r.end_time?.slice(0, 5) ?? null;
        rows.push({
          routine_id: r.id,
          title: r.title,
          description: r.notes,
          area_id: r.area_id,
          due_date: d,
          starts_at: start ? localTimestamp(d, start) : null,
          ends_at: start && end && end > start ? localTimestamp(d, end) : null,
        });
      }
      if (rows.length) {
        const { error } = await supabase.from("tasks").upsert(rows, { onConflict: "routine_id,due_date", ignoreDuplicates: true });
        if (error) {
          console.error("[rotinas] falha ao gerar", r.id, error.message);
          continue;
        }
      }
      await supabase.from("routines").update({ last_generated_on: until }).eq("id", r.id);
    }
  } catch (e) {
    console.error("[rotinas]", e instanceof Error ? e.message : e);
  }
});
